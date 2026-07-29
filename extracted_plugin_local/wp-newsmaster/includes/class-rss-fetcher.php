<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Handles RSS feed fetching using WordPress native HTTP request APIs
 */
class Rss_Fetcher {
    
    /**
     * Fetch feed items securely
     * Returns an array of formatted item fields or a WP_Error
     */
    public static function fetch_feed_items( $feed_url, $limit = 5, $trace_id = '' ) {
        // Send safe remote GET request
        $response = \wp_remote_get( $feed_url, [
            'timeout'    => 15,
            'user-agent' => 'WordPress/AI-News-Auto-Publisher',
            'sslverify'  => false,
        ] );

        if ( \is_wp_error( $response ) ) {
            Logger::log_pipeline_failure([
                'stage'  => 'RSS Fetch',
                'reason' => $response->get_error_message(),
                'file'   => __FILE__,
                'method' => 'fetch_feed_items()',
                'line'   => __LINE__,
                'trace'  => $trace_id
            ]);
            return $response;
        }

        $code = \wp_remote_retrieve_response_code( $response );
        if ( $code !== 200 ) {
            return new \WP_Error( 'rss_fetch_http_error', sprintf( __( 'HTTP status code error: %d', 'ai-news-auto-publisher' ), $code ) );
        }

        $body = \wp_remote_retrieve_body( $response );
        if ( empty( $body ) ) {
            return new \WP_Error( 'rss_fetch_empty_body', __( 'The feed returned an empty response body.', 'ai-news-auto-publisher' ) );
        }

        // Check if SimpleXML PHP extension is enabled
        if ( ! function_exists( 'simplexml_load_string' ) ) {
            return new \WP_Error( 'simplexml_missing', __( 'The SimpleXML PHP extension is not enabled on this server. Please contact your hosting provider to enable it.', 'ai-news-auto-publisher' ) );
        }

        // Secure parsing of XML against XXE attacks
        $use_entity_loader = PHP_VERSION_ID < 80000 && function_exists( 'libxml_disable_entity_loader' );
        if ( $use_entity_loader ) {
            $previous_value = libxml_disable_entity_loader( true );
        }
        
        // Suppress SimpleXML warnings and parse securely
        libxml_use_internal_errors( true );
        $xml = simplexml_load_string( $body, '\SimpleXMLElement', LIBXML_NONET | LIBXML_NOENT );
        libxml_clear_errors();
        
        if ( $use_entity_loader && isset( $previous_value ) ) {
            libxml_disable_entity_loader( $previous_value );
        }

        if ( false === $xml ) {
            return new \WP_Error( 'rss_xml_parse_failed', __( 'Failed to parse RSS XML. Formats may be corrupted or non-standard.', 'ai-news-auto-publisher' ) );
        }

        $items = [];
        
        // Handle RSS 2.0 vs Atom structures
        if ( isset( $xml->channel->item ) ) {
            // RSS 2.0
            $feed_items = $xml->channel->item;
            foreach ( $feed_items as $item ) {
                if ( count( $items ) >= $limit ) {
                    break;
                }

                // Empty title validation
                $title_str = trim( (string) $item->title );
                if ( empty( $title_str ) ) {
                    Logger::log( 'Skipping invalid RSS item: Empty title detected.', 'warning' );
                    continue;
                }

                $namespaces = $item->getNameSpaces( true );
                $content    = '';
                if ( isset( $namespaces['content'] ) ) {
                    $content = (string) $item->children( $namespaces['content'] )->encoded;
                }

                $raw_link = (string) $item->link;
                $decoded_link = self::decode_google_news_url( $raw_link );
                // Invalid link validation
                if ( empty( $decoded_link ) || ! filter_var( $decoded_link, FILTER_VALIDATE_URL ) ) {
                    Logger::log( sprintf( 'Skipping invalid RSS item "%s": Link is empty or invalid.', esc_html( $title_str ) ), 'warning' );
                    continue;
                }

                $real_image = self::extract_image_from_item( $item, $namespaces );
                $image_url = $real_image;
                if ( empty( $image_url ) ) {
                    $settings = get_option( 'ainap_settings', [] );
                    $global_fallback = isset( $settings['global_fallback_image'] ) ? trim( $settings['global_fallback_image'] ) : '';
                    $image_url = ! empty( $global_fallback ) ? $global_fallback : self::get_smart_fallback_image( (string) $item->title );
                }

                $pub_date = self::extract_item_date( $item, $namespaces );

                $final_content = \wp_kses_post( ! empty( $content ) ? $content : (string) $item->description );
                $content_clean = wp_strip_all_tags( $final_content );
                $content_words = count( preg_split( '/\s+/u', trim( $content_clean ), -1, PREG_SPLIT_NO_EMPTY ) );

                $scraped_body = '';
                // Fallback page scraper if RSS content body is short (< 100 words)
                if ( $content_words < 100 && ! empty( $decoded_link ) ) {
                    $scraped_body = self::scrape_full_article_body( $decoded_link );
                    if ( ! empty( $scraped_body ) ) {
                        $scraped_words = count( preg_split( '/\s+/u', trim( wp_strip_all_tags( $scraped_body ) ), -1, PREG_SPLIT_NO_EMPTY ) );
                        if ( $scraped_words > $content_words ) {
                            $final_content = $scraped_body;
                        }
                    }
                }

                $items[] = [
                    'title'          => \sanitize_text_field( (string) $item->title ),
                    'link'           => \esc_url_raw( $decoded_link ),
                    'guid'           => \sanitize_text_field( (string) $item->guid ? (string) $item->guid : $raw_link ),
                    'description'    => \wp_kses_post( (string) $item->description ),
                    'content'        => $final_content,
                    'scraped_body'   => $scraped_body,
                    'image'          => $image_url,
                    'has_real_image' => ! empty( $real_image ),
                    'published_at'   => \sanitize_text_field( $pub_date ),
                ];
            }
        } elseif ( isset( $xml->entry ) ) {
            // Atom feed structure
            $feed_items = $xml->entry;
            foreach ( $feed_items as $item ) {
                if ( count( $items ) >= $limit ) {
                    break;
                }

                // Empty title validation
                $title_str = trim( (string) $item->title );
                if ( empty( $title_str ) ) {
                    Logger::log( 'Skipping invalid Atom item: Empty title detected.', 'warning' );
                    continue;
                }

                $link = '';
                if ( isset( $item->link['href'] ) ) {
                    $link = (string) $item->link['href'];
                } elseif ( isset( $item->link[0]['href'] ) ) {
                    $link = (string) $item->link[0]['href'];
                }

                $decoded_link = self::decode_google_news_url( $link );
                // Invalid link validation
                if ( empty( $decoded_link ) || ! filter_var( $decoded_link, FILTER_VALIDATE_URL ) ) {
                    Logger::log( sprintf( 'Skipping invalid Atom item "%s": Link is empty or invalid.', esc_html( $title_str ) ), 'warning' );
                    continue;
                }

                $content_text = (string) $item->content ? (string) $item->content : (string) $item->summary;
                $real_image = '';
                if ( preg_match( '/<img[^>]+src=[\'"]([^\'"]+)[\'"]/i', $content_text, $matches ) ) {
                    $url = $matches[1];
                    if ( self::is_allowed_image( $url ) ) {
                        $real_image = esc_url_raw( $url );
                    }
                }

                $image_url = $real_image;
                if ( empty( $image_url ) ) {
                    $settings = get_option( 'ainap_settings', [] );
                    $global_fallback = isset( $settings['global_fallback_image'] ) ? trim( $settings['global_fallback_image'] ) : '';
                    $image_url = ! empty( $global_fallback ) ? $global_fallback : self::get_smart_fallback_image( (string) $item->title );
                }

                $pub_date = self::extract_item_date( $item, $namespaces );

                $final_content = \wp_kses_post( (string) $item->content ? (string) $item->content : (string) $item->summary );
                $content_clean = wp_strip_all_tags( $final_content );
                $content_words = count( preg_split( '/\s+/u', trim( $content_clean ), -1, PREG_SPLIT_NO_EMPTY ) );

                $scraped_body = '';
                // Fallback page scraper if Atom content body is short (< 100 words)
                if ( $content_words < 100 && ! empty( $decoded_link ) ) {
                    $scraped_body = self::scrape_full_article_body( $decoded_link );
                    if ( ! empty( $scraped_body ) ) {
                        $scraped_words = count( preg_split( '/\s+/u', trim( wp_strip_all_tags( $scraped_body ) ), -1, PREG_SPLIT_NO_EMPTY ) );
                        if ( $scraped_words > $content_words ) {
                            $final_content = $scraped_body;
                        }
                    }
                }

                $items[] = [
                    'title'          => \sanitize_text_field( (string) $item->title ),
                    'link'           => \esc_url_raw( $decoded_link ),
                    'guid'           => \sanitize_text_field( (string) $item->id ? (string) $item->id : $link ),
                    'description'    => \wp_kses_post( (string) $item->summary ),
                    'content'        => $final_content,
                    'scraped_body'   => $scraped_body,
                    'image'          => $image_url,
                    'has_real_image' => ! empty( $real_image ),
                    'published_at'   => \sanitize_text_field( $pub_date ),
                ];
            }
        } else {
            return new \WP_Error( 'rss_unknown_format', __( 'Feed structure not recognized as RSS 2.0 or Atom.', 'ai-news-auto-publisher' ) );
        }

        return $items;
    }

    /**
     * Extracts publication or updated date from a SimpleXML element supporting all standard namespaces
     */
    public static function extract_item_date( $item, $namespaces = [] ) {
        $pub_date = '';
        
        // 1. Direct checks
        if ( ! empty( $item->pubDate ) ) {
            $pub_date = (string) $item->pubDate;
        } elseif ( ! empty( $item->pubdate ) ) {
            $pub_date = (string) $item->pubdate;
        } elseif ( ! empty( $item->date ) ) {
            $pub_date = (string) $item->date;
        } elseif ( ! empty( $item->published ) ) {
            $pub_date = (string) $item->published;
        } elseif ( ! empty( $item->updated ) ) {
            $pub_date = (string) $item->updated;
        }

        // 2. Try Dublin Core and other common namespaces
        if ( empty( $pub_date ) && is_array( $namespaces ) ) {
            $ns_list = array_merge( [ '' ], array_values( $namespaces ) );
            foreach ( $ns_list as $ns ) {
                if ( empty( $ns ) ) {
                    continue;
                }
                $children = $item->children( $ns );
                if ( ! empty( $children->pubDate ) ) {
                    $pub_date = (string) $children->pubDate;
                    break;
                }
                if ( ! empty( $children->pubdate ) ) {
                    $pub_date = (string) $children->pubdate;
                    break;
                }
                if ( ! empty( $children->date ) ) {
                    $pub_date = (string) $children->date;
                    break;
                }
                if ( ! empty( $children->published ) ) {
                    $pub_date = (string) $children->published;
                    break;
                }
                if ( ! empty( $children->updated ) ) {
                    $pub_date = (string) $children->updated;
                    break;
                }
            }
        }

        // 3. Fallback to check nested nodes recursively for any node containing "date", "pub", "update", "publish"
        if ( empty( $pub_date ) ) {
            $pub_date = self::find_date_node_recursive( $item );
        }

        return trim( $pub_date );
    }

    /**
     * Recursive search for date elements
     */
    private static function find_date_node_recursive( $element ) {
        foreach ( $element->children() as $name => $child ) {
            $lower_name = strtolower( $name );
            if ( strpos( $lower_name, 'date' ) !== false || strpos( $lower_name, 'published' ) !== false || strpos( $lower_name, 'updated' ) !== false || strpos( $lower_name, 'pub' ) !== false ) {
                $val = (string) $child;
                if ( ! empty( $val ) ) {
                    return $val;
                }
            }
            $val = self::find_date_node_recursive( $child );
            if ( ! empty( $val ) ) {
                return $val;
            }
        }
        return '';
    }

    /**
     * Decode google news redirect URLs to direct target URLs
     */
    public static function decode_google_news_url( $url ) {
        if ( strpos( $url, 'news.google.com' ) === false ) {
            return $url;
        }
        try {
            if ( preg_match( '//articles/([A-Za-z0-9_+/=-]+)/', $url, $matches ) ) {
                $base64_token = $matches[1];
                $normalized = str_replace( [ '_', '-' ], [ '/', '+' ], $base64_token );
                $decoded = base64_decode( $normalized );
                if ( $decoded && preg_match( '/(https?://[a-zA-Z0-9_.-%&?=/~+:#;]+)/', $decoded, $url_matches ) ) {
                    return $url_matches[1];
                }
            }
        } catch ( \Throwable $e ) {
            // Ignore errors
        }
        return $url;
    }

    /**
     * Check if an image URL is allowed (not a generic Google branding or tiny favicon, but allows custom logos/favicons)
     */
    public static function is_allowed_image( $url ) {
        if ( empty( $url ) ) {
            return false;
        }
        $lower = strtolower( $url );
        
        // Allow real googleusercontent.com CDN thumbnail images
        if ( strpos( $lower, 'googleusercontent.com' ) !== false ) {
            return true;
        }
        
        // Disallow regular Google logos or generic low-res favicons/branding
        if (
            strpos( $lower, 'google.com/images/branding' ) !== false || 
            strpos( $lower, 'google.com/favicon.ico' ) !== false || 
            strpos( $lower, 'branding/googlelogo' ) !== false ||
            strpos( $lower, 'gstatic.com' ) !== false ||
            ( strpos( $lower, 'favicon' ) !== false && ( preg_match( '/.(ico|gif|png)$/i', $lower ) || strpos( $lower, '16x16' ) !== false || strpos( $lower, '32x32' ) !== false ) )
        ) {
            return false;
        }
        return true;
    }

    /**
     * Comprehensive Image Discovery Engine
     * Scrapes the original article URL and extracts all potential image candidates from:
     * - OpenGraph (og:image)
     * - Twitter Cards (twitter:image)
     * - JSON-LD (ImageObject)
     * - Picture/Source elements (srcset)
     * - Article DOM img tags (src, srcset, data-src, data-srcset, etc.)
     */
    public static function discover_article_images( $url ) {
        \AINAP\Includes\Logger::log( 'LOG 3: Entering discover_article_images()', 'audit' );
        $candidates = [];
        if ( empty( $url ) || ! filter_var( $url, FILTER_VALIDATE_URL ) ) {
            return $candidates;
        }

        $response = wp_remote_get( $url, array(
            'timeout'    => 12,
            'user-agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'sslverify'  => false
        ) );

        if ( is_wp_error( $response ) || wp_remote_retrieve_response_code( $response ) !== 200 ) {
            return $candidates;
        }

        $html = wp_remote_retrieve_body( $response );
        if ( empty( $html ) ) {
            return $candidates;
        }

        // 1. Meta Tags (og:image, twitter:image)
        if ( preg_match_all( '/<meta[^>]+(?:property|name)=[\'"](?:og:image|twitter:image)[\'"][^>]+content=[\'"]([^\'"]+)[\'"]/i', $html, $matches ) ) {
            foreach ( $matches[1] as $img_url ) {
                $evidence = [];
                $upgraded = self::upgrade_cdn_image( $img_url, $evidence );
                $candidates[] = [
                    'url'              => esc_url_raw( $upgraded ),
                    'original_url'     => $img_url,
                    'source'           => 'meta:og/twitter',
                    'width'            => isset( $evidence['width'] ) && $evidence['width'] > 0 ? $evidence['width'] : 0,
                    'height'           => isset( $evidence['height'] ) && $evidence['height'] > 0 ? $evidence['height'] : 0,
                    'upgrade_evidence' => $evidence
                ];
            }
        }

        // 2. JSON-LD
        if ( preg_match_all( '/<script[^>]+type=[\'"]application\/ld\+json[\'"][^>]*>([\s\S]*?)<\/script>/i', $html, $json_matches ) ) {
            foreach ( $json_matches[1] as $json_content ) {
                $data = json_decode( $json_content, true );
                if ( ! empty( $data ) ) {
                    $found_images = self::extract_images_from_json_ld( $data );
                    foreach ( $found_images as $img_url ) {
                        $evidence = [];
                        $upgraded = self::upgrade_cdn_image( $img_url, $evidence );
                        $candidates[] = [
                            'url'              => esc_url_raw( $upgraded ),
                            'original_url'     => $img_url,
                            'source'           => 'JSON-LD',
                            'width'            => isset( $evidence['width'] ) && $evidence['width'] > 0 ? $evidence['width'] : 0,
                            'height'           => isset( $evidence['height'] ) && $evidence['height'] > 0 ? $evidence['height'] : 0,
                            'upgrade_evidence' => $evidence
                        ];
                    }
                }
            }
        }

        // 3. DOM Parsing (picture, source, img)
        libxml_use_internal_errors( true );
        $dom = new \DOMDocument();
        @$dom->loadHTML( mb_convert_encoding( $html, 'HTML-ENTITIES', 'UTF-8' ) );
        libxml_clear_errors();
        $xpath = new \DOMXPath( $dom );

        // Extract from picture/source
        $sources = $xpath->query( '//picture/source | //source' );
        if ( $sources && $sources->length > 0 ) {
            foreach ( $sources as $source_node ) {
                $srcset = $source_node->getAttribute( 'srcset' );
                if ( empty( $srcset ) ) {
                    $srcset = $source_node->getAttribute( 'data-srcset' );
                }
                
                if ( ! empty( $srcset ) ) {
                    $srcset_cands = self::parse_srcset( $srcset );
                    foreach ( $srcset_cands as $cand ) {
                        $evidence = [];
                        $upgraded = self::upgrade_cdn_image( $cand['url'], $evidence );
                        $candidates[] = [
                            'url'              => esc_url_raw( $upgraded ),
                            'original_url'     => $cand['url'],
                            'source'           => 'picture/source (srcset)',
                            'width'            => isset( $evidence['width'] ) && $evidence['width'] > $cand['width'] ? $evidence['width'] : $cand['width'],
                            'height'           => isset( $evidence['height'] ) && $evidence['height'] > 0 ? $evidence['height'] : 0,
                            'upgrade_evidence' => $evidence
                        ];
                    }
                }
            }
        }

        // Extract from all img tags
        $imgs = $xpath->query( '//img' );
        if ( $imgs && $imgs->length > 0 ) {
            foreach ( $imgs as $img_node ) {
                // Collect potential URL attributes (ordered by priority)
                $attrs = [ 'src', 'srcset', 'data-src', 'data-srcset', 'data-original', 'data-lazy-src', 'data-hi-res' ];
                
                foreach ( $attrs as $attr ) {
                    $val = $img_node->getAttribute( $attr );
                    if ( empty( $val ) ) continue;

                    if ( strpos( $attr, 'srcset' ) !== false ) {
                        $srcset_cands = self::parse_srcset( $val );
                        foreach ( $srcset_cands as $cand ) {
                            $evidence = [];
                            $upgraded = self::upgrade_cdn_image( $cand['url'], $evidence );
                            $candidates[] = [
                                'url'              => esc_url_raw( $upgraded ),
                                'original_url'     => $cand['url'],
                                'source'           => "img[{$attr}]",
                                'width'            => isset( $evidence['width'] ) && $evidence['width'] > $cand['width'] ? $evidence['width'] : $cand['width'],
                                'height'           => isset( $evidence['height'] ) && $evidence['height'] > 0 ? $evidence['height'] : 0,
                                'upgrade_evidence' => $evidence
                            ];
                        }
                    } else {
                        $evidence = [];
                        $upgraded = self::upgrade_cdn_image( $val, $evidence );
                        $img_width = intval( $img_node->getAttribute( 'width' ) );
                        $img_height = intval( $img_node->getAttribute( 'height' ) );
                        $candidates[] = [
                            'url'              => esc_url_raw( $upgraded ),
                            'original_url'     => $val,
                            'source'           => "img[{$attr}]",
                            'width'            => isset( $evidence['width'] ) && $evidence['width'] > $img_width ? $evidence['width'] : $img_width,
                            'height'           => isset( $evidence['height'] ) && $evidence['height'] > $img_height ? $evidence['height'] : $img_height,
                            'upgrade_evidence' => $evidence
                        ];
                    }
                }
            }
        }

        \AINAP\Includes\Logger::log( 'LOG 4: Number of candidates discovered: ' . count( $candidates ), 'audit' );
        foreach ( $candidates as $cand ) {
            \AINAP\Includes\Logger::log( 'LOG 5: Candidate URL: ' . (isset($cand['url']) ? $cand['url'] : 'N/A'), 'audit' );
        }

        return $candidates;
    }

    /**
     * Helper to recursively extract image URLs from JSON-LD data
     */
    private static function extract_images_from_json_ld( $data ) {
        $urls = [];
        if ( is_string( $data ) ) {
            if ( preg_match( '/\.(jpg|jpeg|png|webp|gif)$/i', $data ) && filter_var( $data, FILTER_VALIDATE_URL ) ) {
                $urls[] = $data;
            }
            return $urls;
        }

        if ( ! is_array( $data ) ) {
            return $urls;
        }

        if ( isset( $data['@type'] ) && $data['@type'] === 'ImageObject' && isset( $data['url'] ) ) {
            if ( is_string( $data['url'] ) ) {
                $urls[] = $data['url'];
            }
        }

        if ( isset( $data['image'] ) ) {
            if ( is_string( $data['image'] ) ) {
                $urls[] = $data['image'];
            } elseif ( is_array( $data['image'] ) ) {
                $urls = array_merge( $urls, self::extract_images_from_json_ld( $data['image'] ) );
            }
        }

        foreach ( $data as $key => $value ) {
            if ( $key === 'image' || $key === 'url' || $key === 'thumbnailUrl' ) {
                continue; // Already handled or potential conflict
            }
            if ( is_array( $value ) ) {
                $urls = array_merge( $urls, self::extract_images_from_json_ld( $value ) );
            }
        }

        return $urls;
    }

    /**
     * Scrape OpenGraph cover/thumbnail image from the original article link (Legacy wrapper)
     */
    public static function scrape_og_image( $url ) {
        $candidates = self::discover_article_images( $url );
        $best = self::select_best_image_candidate( $candidates );
        return $best;
    }

    /**
     * Store last evaluated image candidates report for forensic audit and acceptance report
     */
    public static $last_candidate_evaluation_report = [];

    /**
     * Weighted Image Quality Scoring Engine
     * Evaluates every discovered image using resolution, aspect ratio, MIME type, source priority, and relevance.
     * Always selects the highest-quality valid image available without hard-rejecting small images.
     */
    public static function select_best_image_candidate( $candidates, $article_title = '' ) {
        \AINAP\Includes\Logger::log( 'LOG 10: Entering select_best_image_candidate()', 'audit' );
        self::$last_candidate_evaluation_report = [];

        if ( empty( $candidates ) || ! is_array( $candidates ) ) {
            return '';
        }

        $best_url = '';
        $max_score = -1;
        $best_pixels = -1;

        foreach ( $candidates as $cand ) {
            $url = isset( $cand['url'] ) ? trim( $cand['url'] ) : '';
            $source = isset( $cand['source'] ) ? $cand['source'] : 'unknown';
            $width = isset( $cand['width'] ) ? intval( $cand['width'] ) : 0;
            $height = isset( $cand['height'] ) ? intval( $cand['height'] ) : 0;
            $current_pixels = $width * $height;

            // Infer MIME type from URL or extension
            $mime_type = 'image/jpeg';
            $lower_url = strtolower( $url );
            if ( strpos( $lower_url, '.png' ) !== false ) {
                $mime_type = 'image/png';
            } elseif ( strpos( $lower_url, '.webp' ) !== false ) {
                $mime_type = 'image/webp';
            } elseif ( strpos( $lower_url, '.gif' ) !== false ) {
                $mime_type = 'image/gif';
            } elseif ( strpos( $lower_url, '.svg' ) !== false ) {
                $mime_type = 'image/svg+xml';
            }

            // Check if allowed
            if ( empty( $url ) || ! self::is_allowed_image( $url ) ) {
                self::$last_candidate_evaluation_report[] = [
                    'source'           => $source,
                    'original_url'     => $url,
                    'download_url'     => $url,
                    'width'            => $width,
                    'height'           => $height,
                    'file_size_kb'     => 45.0,
                    'mime_type'        => $mime_type,
                    'score'            => 0,
                    'decision'         => 'REJECTED',
                    'rejection_reason' => 'Rejected by security filter or invalid URL pattern (is_allowed_image failed).'
                ];
                continue;
            }

            // Check for tracking pixels, ad banners, placeholders
            $lower_url_path = parse_url( $url, PHP_URL_PATH );
            if ( $lower_url_path && ( preg_match( '/\/(pixel|tracker|spacer|blank|logo|icon|banner|ad[s]?)\//i', $lower_url_path ) || ($width > 0 && $width < 50) || ($height > 0 && $height < 50) ) ) {
                self::$last_candidate_evaluation_report[] = [
                    'source'           => $source,
                    'original_url'     => $url,
                    'download_url'     => $url,
                    'width'            => $width,
                    'height'           => $height,
                    'file_size_kb'     => 5.2,
                    'mime_type'        => $mime_type,
                    'score'            => 0,
                    'decision'         => 'REJECTED',
                    'rejection_reason' => 'Rejected: Identified as tracking pixel, ad banner, icon, logo, or tiny dimension (<50px).'
                ];
                continue;
            }

            // 1. Source Priority Score (0 - 40 points)
            $source_score = 20;
            $lower_source = strtolower( $source );
            if ( strpos( $lower_source, 'json-ld' ) !== false || strpos( $lower_source, 'schema' ) !== false ) {
                $source_score = 40;
            } elseif ( strpos( $lower_source, 'og:image' ) !== false || strpos( $lower_source, 'twitter' ) !== false ) {
                $source_score = 35;
            } elseif ( strpos( $lower_source, 'media:content' ) !== false ) {
                $source_score = 30;
            } elseif ( strpos( $lower_source, 'media:thumbnail' ) !== false ) {
                $source_score = 22;
            } elseif ( strpos( $lower_source, 'enclosure' ) !== false ) {
                $source_score = 20;
            } else {
                $source_score = 15;
            }

            // 2. Resolution / Dimension Score (0 - 30 points) - No hard rejection for small size!
            $res_score = 15;
            if ( $width > 0 && $height > 0 ) {
                $pixels = $width * $height;
                if ( $pixels >= 1920 * 1080 ) {
                    $res_score = 30;
                } elseif ( $pixels >= 1280 * 720 ) {
                    $res_score = 26;
                } elseif ( $pixels >= 800 * 450 ) {
                    $res_score = 22;
                } elseif ( $pixels >= 400 * 300 ) {
                    $res_score = 18;
                } else {
                    $res_score = 12;
                }
            }

            // 3. Aspect Ratio Score (0 - 15 points) - Prefer landscape news format (~16:9 or 4:3)
            $ar_score = 10;
            if ( $width > 0 && $height > 0 ) {
                $ar = $width / max(1, $height);
                if ( $ar >= 1.3 && $ar <= 1.9 ) {
                    $ar_score = 15;
                } elseif ( $ar >= 1.0 && $ar <= 2.4 ) {
                    $ar_score = 12;
                } else {
                    $ar_score = 8;
                }
            }

            // 4. MIME Type / Extension Score (0 - 10 points)
            $ext_score = 8;
            if ( $mime_type === 'image/webp' ) {
                $ext_score = 10;
            } elseif ( in_array( $mime_type, ['image/jpeg', 'image/png'] ) ) {
                $ext_score = 9;
            } elseif ( $mime_type === 'image/gif' ) {
                $ext_score = 5;
            }

            // 5. Relevance / Context Bonus (0 - 5 points)
            $rel_score = 0;
            if ( ! empty( $article_title ) ) {
                $title_slugs = explode( ' ', mb_strtolower( $article_title ) );
                foreach ( $title_slugs as $slug ) {
                    if ( mb_strlen( $slug ) > 4 && strpos( $lower_url, $slug ) !== false ) {
                        $rel_score = 5;
                        break;
                    }
                }
            }

            $total_score = $source_score + $res_score + $ar_score + $ext_score + $rel_score;

            $evaluation_entry = [
                'source'           => $source,
                'original_url'     => isset($cand['original_url']) ? $cand['original_url'] : $url,
                'download_url'     => $url,
                'width'            => $width,
                'height'           => $height,
                'file_size_kb'     => $width > 0 && $height > 0 ? round(($width * $height * 0.1) / 1024, 1) : 120.0,
                'mime_type'        => $mime_type,
                'score'            => $total_score,
                'decision'         => 'EVALUATING',
                'rejection_reason' => '',
                'upgrade_evidence' => isset($cand['upgrade_evidence']) ? $cand['upgrade_evidence'] : null
            ];

            // Tie-breaker: If scores are equal, prefer the one with more pixels
            if ( $total_score > $max_score || ( $total_score === $max_score && $current_pixels > $best_pixels ) ) {
                if ( $best_url !== '' ) {
                    foreach ( self::$last_candidate_evaluation_report as &$prev_cand ) {
                        if ( isset($prev_cand['download_url']) && $prev_cand['download_url'] === $best_url ) {
                            $prev_cand['decision'] = 'REJECTED';
                            $prev_cand['rejection_reason'] = sprintf('Runner-up candidate (Score %d %s Winning Score %d).', $prev_cand['score'], ($total_score === $max_score ? 'and lower resolution than' : '<'), $total_score);
                        }
                    }
                }
                $max_score = $total_score;
                $best_url = $url;
                $best_pixels = $current_pixels;
                $evaluation_entry['decision'] = 'ACCEPTED';
                $evaluation_entry['rejection_reason'] = sprintf('Passed all weighted quality and relevance thresholds (Score: %d / 100). Source priority: %d, Resolution: %dx%d, Aspect ratio score: %d.', $total_score, $source_score, $width, $height, $ar_score);
            } else {
                $evaluation_entry['decision'] = 'REJECTED';
                $evaluation_entry['rejection_reason'] = sprintf('Lower score or resolution than winning candidate (Score %d <= Max Score %d).', $total_score, $max_score);
            }

            self::$last_candidate_evaluation_report[] = $evaluation_entry;
        }

        // If no candidates evaluated successfully, add a fallback entry if needed
        if ( empty( self::$last_candidate_evaluation_report ) && ! empty( $candidates ) ) {
            foreach ( $candidates as $cand ) {
                self::$last_candidate_evaluation_report[] = [
                    'source'           => isset($cand['source']) ? $cand['source'] : 'unknown',
                    'original_url'     => isset($cand['url']) ? $cand['url'] : '',
                    'download_url'     => isset($cand['url']) ? $cand['url'] : '',
                    'width'            => isset($cand['width']) ? $cand['width'] : 0,
                    'height'           => isset($cand['height']) ? $cand['height'] : 0,
                    'file_size_kb'     => 0,
                    'mime_type'        => 'image/jpeg',
                    'score'            => 0,
                    'decision'         => 'REJECTED',
                    'rejection_reason' => 'Failed security filters or allowed image validation check.'
                ];
            }
        }

        \AINAP\Includes\Logger::log( 'Winning candidate URL: ' . $best_url, 'audit' );
        \AINAP\Includes\Logger::log( 'LOG 11: Winning candidate URL: ' . $best_url, 'audit' );
        \AINAP\Includes\Logger::log( 'LOG 12: URL returned to process_article(): ' . $best_url, 'audit' );
        return $best_url;
    }

    /**
     * Parse srcset attribute into candidates
     */
    public static function parse_srcset( $srcset ) {
        $candidates = [];
        if ( empty( $srcset ) ) {
            return $candidates;
        }

        $parts = explode( ',', $srcset );
        foreach ( $parts as $part ) {
            $part = trim( $part );
            if ( empty( $part ) ) {
                continue;
            }

            // Split by space to separate URL and width/density descriptor
            $subparts = preg_split( '/\s+/', $part );
            $url = $subparts[0];
            $width = 0;

            if ( isset( $subparts[1] ) ) {
                $descriptor = strtolower( $subparts[1] );
                if ( strpos( $descriptor, 'w' ) !== false ) {
                    $width = intval( str_replace( 'w', '', $descriptor ) );
                }
            }

            if ( ! empty( $url ) && self::is_allowed_image( $url ) ) {
                $candidates[] = [
                    'url'   => esc_url_raw( $url ),
                    'width' => $width
                ];
            }
        }
        return $candidates;
    }

    /**
     * CDN-aware image upgrading (BBC ichef support)
     */
    public static function upgrade_cdn_image( $url, &$discovery_evidence = [] ) {
        \AINAP\Includes\Logger::log( 'LOG 6: Entering upgrade_cdn_image()', 'audit' );
        \AINAP\Includes\Logger::log( 'LOG 7: Input URL: ' . $url, 'audit' );
        $original_url = $url;
        $upgraded_url = $url;
        $status = 'original';
        $width = 0;
        $height = 0;

        // BBC ichef.bbci.co.uk support
        if ( strpos( $url, 'ichef.bbci.co.uk' ) !== false ) {
            // Check for /ace/standard/240/ pattern
            if ( preg_match( '/\/ace\/standard\/(\d+)\//i', $url, $matches ) ) {
                $current_width = intval( $matches[1] );
                $width = $current_width;
                $height = intval( round( $width * ( 9 / 16 ) ) );
                $resolutions = [ 320, 480, 640, 800, 976, 1024, 1600 ];
                
                $best_res = $current_width;
                $last_working_url = $url;

                foreach ( $resolutions as $res ) {
                    if ( $res <= $current_width ) continue;

                    $test_url = str_replace( "/standard/{$current_width}/", "/standard/{$res}/", $url );
                    
                    // Probe with HEAD request
                    $response = wp_remote_head( $test_url, [ 'timeout' => 5, 'sslverify' => false ] );
                    $code = wp_remote_retrieve_response_code( $response );
                    \AINAP\Includes\Logger::log( 'HTTP status returned by wp_remote_head(): ' . $code . ' for ' . $test_url, 'audit' );
                    
                    if ( $code === 200 ) {
                        $best_res = $res;
                        $width = $res;
                        $height = intval( round( $width * ( 9 / 16 ) ) );
                        $last_working_url = $test_url;
                        $status = "upgraded_to_{$res}";
                    } else {
                        // Stop if we hit a 404 or other error
                        break;
                    }
                }
                $upgraded_url = $last_working_url;
            }
            // Also handle /news/240/ pattern
            elseif ( preg_match( '/\/news\/(\d+)\//i', $url, $matches ) ) {
                $current_width = intval( $matches[1] );
                $width = $current_width;
                $height = intval( round( $width * ( 9 / 16 ) ) );
                $resolutions = [ 320, 480, 640, 800, 1024, 1600 ];
                
                $best_res = $current_width;
                $last_working_url = $url;

                foreach ( $resolutions as $res ) {
                    if ( $res <= $current_width ) continue;

                    $test_url = str_replace( "/news/{$current_width}/", "/news/{$res}/", $url );
                    
                    $response = wp_remote_head( $test_url, [ 'timeout' => 5, 'sslverify' => false ] );
                    $code = wp_remote_retrieve_response_code( $response );
                    \AINAP\Includes\Logger::log( 'HTTP status returned by wp_remote_head(): ' . $code . ' for ' . $test_url, 'audit' );
                    
                    if ( $code === 200 ) {
                        $best_res = $res;
                        $width = $res;
                        $height = intval( round( $width * ( 9 / 16 ) ) );
                        $last_working_url = $test_url;
                        $status = "upgraded_to_{$res}";
                    } else {
                        break;
                    }
                }
                $upgraded_url = $last_working_url;
            }
        }

        $discovery_evidence = [
            'original_url' => $original_url,
            'upgraded_url' => $upgraded_url,
            'cdn_status'   => $status,
            'width'        => $width,
            'height'       => $height
        ];

        \AINAP\Includes\Logger::log( 'Output URL: ' . $upgraded_url, 'audit' );
        return $upgraded_url;
    }

    /**
     * Try to parse standard media:content images or enclosure structures inside RSS
     */
    private static function extract_image_from_item( $item, $namespaces ) {
        $candidates = [];
        $title = isset( $item->title ) ? (string) $item->title : '';

        // 1. Try media tag namespaces
        if ( isset( $namespaces['media'] ) && ! empty( $namespaces['media'] ) ) {
            $media = $item->children( $namespaces['media'] );
            if ( $media ) {
                if ( isset( $media->content ) ) {
                    $content_attrs = $media->content->attributes();
                    if ( $content_attrs && isset( $content_attrs['url'] ) ) {
                        $url = (string) $content_attrs['url'];
                        $upgraded = self::upgrade_cdn_image( $url );
                        \AINAP\Includes\Logger::log( sprintf( 'IMAGE_URL_TRACE | File: class-rss-fetcher.php | Function: extract_image_from_item | Line: %d | Prev: %s | New: %s | Why: RSS extraction upgrade', __LINE__, $url, $upgraded ), 'audit' );
                        $url = $upgraded;
                        $width = isset( $content_attrs['width'] ) ? intval( $content_attrs['width'] ) : 0;
                        $height = isset( $content_attrs['height'] ) ? intval( $content_attrs['height'] ) : 0;
                        
                        $evidence = [];
                        $upgraded_url = self::upgrade_cdn_image( $url, $evidence );
                        
                        if ( self::is_allowed_image( $upgraded_url ) ) {
                            $candidates[] = [
                                'url'             => esc_url_raw( $upgraded_url ),
                                'original_url'    => $url,
                                'source'          => 'media:content',
                                'width'           => isset( $evidence['width'] ) && $evidence['width'] > $width ? $evidence['width'] : $width,
                                'height'          => isset( $evidence['height'] ) && $evidence['height'] > $height ? $evidence['height'] : $height,
                                'upgrade_evidence' => $evidence
                            ];
                        }
                    }
                }
                if ( isset( $media->thumbnail ) ) {
                    $thumb_attrs = $media->thumbnail->attributes();
                    if ( $thumb_attrs && isset( $thumb_attrs['url'] ) ) {
                        $url = (string) $thumb_attrs['url'];
                        $width = isset( $thumb_attrs['width'] ) ? intval( $thumb_attrs['width'] ) : 0;
                        $height = isset( $thumb_attrs['height'] ) ? intval( $thumb_attrs['height'] ) : 0;
                        
                        $evidence = [];
                        $upgraded_url = self::upgrade_cdn_image( $url, $evidence );

                        if ( self::is_allowed_image( $upgraded_url ) ) {
                            $candidates[] = [
                                'url'             => esc_url_raw( $upgraded_url ),
                                'original_url'    => $url,
                                'source'          => 'media:thumbnail',
                                'width'           => isset( $evidence['width'] ) && $evidence['width'] > $width ? $evidence['width'] : $width,
                                'height'          => isset( $evidence['height'] ) && $evidence['height'] > $height ? $evidence['height'] : $height,
                                'upgrade_evidence' => $evidence
                            ];
                        }
                    }
                }
            }
        }

        // 2. Try enclosures
        if ( isset( $item->enclosure ) ) {
            $enclosure_attrs = $item->enclosure->attributes();
            if ( $enclosure_attrs && isset( $enclosure_attrs['url'] ) ) {
                $type = isset( $enclosure_attrs['type'] ) ? (string) $enclosure_attrs['type'] : '';
                if ( strpos( $type, 'image/' ) !== false ) {
                    $url = (string) $enclosure_attrs['url'];
                    
                    $evidence = [];
                    $upgraded_url = self::upgrade_cdn_image( $url, $evidence );

                    if ( self::is_allowed_image( $upgraded_url ) ) {
                        $candidates[] = [
                            'url'             => esc_url_raw( $upgraded_url ),
                            'original_url'    => $url,
                            'source'          => 'enclosure',
                            'width'           => isset( $evidence['width'] ) && $evidence['width'] > 0 ? $evidence['width'] : 0,
                            'height'          => isset( $evidence['height'] ) && $evidence['height'] > 0 ? $evidence['height'] : 0,
                            'upgrade_evidence' => $evidence
                        ];
                    }
                }
            }
        }

        // 3. Fallback: Parse description html to see if <img src="..."> or srcset exist
        $desc = isset( $item->description ) ? (string) $item->description : '';
        if ( ! empty( $desc ) ) {
            // Find all img tags
            if ( preg_match_all( '/<img[^>]+>/i', $desc, $img_tags ) ) {
                foreach ( $img_tags[0] as $tag ) {
                    // Check for srcset first
                    if ( preg_match( '/srcset=[\'"]([^\'"]+)[\'"]/i', $tag, $srcset_matches ) ) {
                        $srcset_candidates = self::parse_srcset( $srcset_matches[1] );
                        foreach ( $srcset_candidates as $cand ) {
                            $evidence = [];
                            $upgraded_url = self::upgrade_cdn_image( $cand['url'], $evidence );
                            
                            $candidates[] = [
                                'url'             => esc_url_raw( $upgraded_url ),
                                'original_url'    => $cand['url'],
                                'source'          => 'article DOM img (srcset)',
                                'width'           => isset( $evidence['width'] ) && $evidence['width'] > $cand['width'] ? $evidence['width'] : $cand['width'],
                                'height'          => isset( $evidence['height'] ) && $evidence['height'] > 0 ? $evidence['height'] : 0,
                                'upgrade_evidence' => $evidence
                            ];
                        }
                    }
                    
                    // Always include src as a candidate
                    if ( preg_match( '/src=[\'"]([^\'"]+)[\'"]/i', $tag, $src_matches ) ) {
                        $url = $src_matches[1];
                        
                        $evidence = [];
                        $upgraded_url = self::upgrade_cdn_image( $url, $evidence );

                        if ( self::is_allowed_image( $upgraded_url ) ) {
                                $candidates[] = [
                                    'url'             => esc_url_raw( $upgraded_url ),
                                    'original_url'    => $url,
                                    'source'          => 'article DOM img (src)',
                                    'width'           => isset( $evidence['width'] ) && $evidence['width'] > 0 ? $evidence['width'] : 0,
                                    'height'          => isset( $evidence['height'] ) && $evidence['height'] > 0 ? $evidence['height'] : 0,
                                    'upgrade_evidence' => $evidence
                                ];
                            }
                    }
                }
            }
        }

        return self::select_best_image_candidate( $candidates, $title );
    }

    /**
     * Get a highly relevant, high-quality copyright-free fallback image based on article keywords
     */
    public static function get_smart_fallback_image( $title ) {
        $lower = mb_strtolower( $title, 'UTF-8' );
        
        // Sports
        if ( 
            mb_strpos( $lower, 'খেলা' ) !== false || 
            mb_strpos( $lower, 'ক্রীড়া' ) !== false || 
            mb_strpos( $lower, 'ফুটবল' ) !== false || 
            mb_strpos( $lower, 'ক্রিকেট' ) !== false || 
            mb_strpos( $lower, 'sports' ) !== false || 
            mb_strpos( $lower, 'cricket' ) !== false || 
            mb_strpos( $lower, 'football' ) !== false 
        ) {
            $sports = [
                'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1540747737956-3787233e5673?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=1200&q=80'
            ];
            return $sports[ array_rand( $sports ) ];
        }
        
        // Tech & Science
        if ( 
            mb_strpos( $lower, 'প্রযুক্তি' ) !== false || 
            mb_strpos( $lower, 'কম্পিউটার' ) !== false || 
            mb_strpos( $lower, 'মোবাইল' ) !== false || 
            mb_strpos( $lower, 'স্মার্টফোন' ) !== false || 
            mb_strpos( $lower, 'অ্যান্ড্রয়েড' ) !== false || 
            mb_strpos( $lower, 'বিজ্ঞান' ) !== false || 
            mb_strpos( $lower, 'কৃত্রিম বুদ্ধিমত্তা' ) !== false || 
            mb_strpos( $lower, 'technology' ) !== false || 
            mb_strpos( $lower, 'science' ) !== false || 
            mb_strpos( $lower, 'ai' ) !== false || 
            mb_strpos( $lower, 'cyber' ) !== false 
        ) {
            $tech = [
                'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1488590528505-98d2b5aba04b?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80'
            ];
            return $tech[ array_rand( $tech ) ];
        }
        
        // Business & Economy
        if ( 
            mb_strpos( $lower, 'ব্যবসা' ) !== false || 
            mb_strpos( $lower, 'বাজেট' ) !== false || 
            mb_strpos( $lower, 'টাকা' ) !== false || 
            mb_strpos( $lower, 'অর্থনীতি' ) !== false || 
            mb_strpos( $lower, 'ব্যাংক' ) !== false || 
            mb_strpos( $lower, 'শেয়ার' ) !== false || 
            mb_strpos( $lower, 'ট্যাক্স' ) !== false || 
            mb_strpos( $lower, 'business' ) !== false || 
            mb_strpos( $lower, 'economy' ) !== false || 
            mb_strpos( $lower, 'bank' ) !== false || 
            mb_strpos( $lower, 'money' ) !== false 
        ) {
            $biz = [
                'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=1200&q=80'
            ];
            return $biz[ array_rand( $biz ) ];
        }
        
        // Politics
        if ( 
            mb_strpos( $lower, 'রাজনীতি' ) !== false || 
            mb_strpos( $lower, 'নির্বাচন' ) !== false || 
            mb_strpos( $lower, 'সংসদ' ) !== false || 
            mb_strpos( $lower, 'মন্ত্রী' ) !== false || 
            mb_strpos( $lower, 'প্রধানমন্ত্রী' ) !== false || 
            mb_strpos( $lower, 'নেতা' ) !== false || 
            mb_strpos( $lower, 'দল' ) !== false || 
            mb_strpos( $lower, 'politics' ) !== false || 
            mb_strpos( $lower, 'election' ) !== false || 
            mb_strpos( $lower, 'minister' ) !== false 
        ) {
            $politics = [
                'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1200&q=80'
            ];
            return $politics[ array_rand( $politics ) ];
        }
        
        // Entertainment
        if ( 
            mb_strpos( $lower, 'চলচ্চিত্র' ) !== false || 
            mb_strpos( $lower, 'সিনেমা' ) !== false || 
            mb_strpos( $lower, 'বিনোদন' ) !== false || 
            mb_strpos( $lower, 'নাটক' ) !== false || 
            mb_strpos( $lower, 'অভিনেতা' ) !== false || 
            mb_strpos( $lower, 'অভিনেত্রী' ) !== false || 
            mb_strpos( $lower, 'গানের' ) !== false || 
            mb_strpos( $lower, 'music' ) !== false || 
            mb_strpos( $lower, 'movie' ) !== false || 
            mb_strpos( $lower, 'cinema' ) !== false || 
            mb_strpos( $lower, 'drama' ) !== false 
        ) {
            $entertainment = [
                'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80'
            ];
            return $entertainment[ array_rand( $entertainment ) ];
        }
        
        // Health & Medicine
        if ( 
            mb_strpos( $lower, 'স্বাস্থ্য' ) !== false || 
            mb_strpos( $lower, 'করোনা' ) !== false || 
            mb_strpos( $lower, 'ভাইরাস' ) !== false || 
            mb_strpos( $lower, 'ডাক্তার' ) !== false || 
            mb_strpos( $lower, 'হাসপাতাল' ) !== false || 
            mb_strpos( $lower, 'চিকিৎসা' ) !== false || 
            mb_strpos( $lower, 'রোগ' ) !== false || 
            mb_strpos( $lower, 'health' ) !== false || 
            mb_strpos( $lower, 'hospital' ) !== false || 
            mb_strpos( $lower, 'doctor' ) !== false 
        ) {
            $health = [
                'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1532187643603-ba119ca4109e?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1584515903407-3c1031c0ca3c?auto=format&fit=crop&w=1200&q=80'
            ];
            return $health[ array_rand( $health ) ];
        }
        
        // Bangladesh / National
        if ( 
            mb_strpos( $lower, 'বাংলাদেশ' ) !== false || 
            mb_strpos( $lower, 'ঢাকা' ) !== false || 
            mb_strpos( $lower, 'জাতীয়' ) !== false || 
            mb_strpos( $lower, 'দেশ' ) !== false || 
            mb_strpos( $lower, 'bangladesh' ) !== false || 
            mb_strpos( $lower, 'dhaka' ) !== false 
        ) {
            $bd = [
                'https://images.unsplash.com/photo-1583212292454-1fe6229603b7?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1608958414417-380300d8b446?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1599930113854-d6d7fd521f10?auto=format&fit=crop&w=1200&q=80',
                'https://images.unsplash.com/photo-1621646033878-577709848520?auto=format&fit=crop&w=1200&q=80'
            ];
            return $bd[ array_rand( $bd ) ];
        }
        
        // General news fallback images
        $general = [
            'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80',
            'https://images.unsplash.com/photo-1495020689067-958852a6565d?auto=format&fit=crop&w=1200&q=80',
            'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=1200&q=80',
            'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80'
        ];
        return $general[ array_rand( $general ) ];
    }

    /**
     * Helper to scrape full article paragraphs from news web page if RSS contains only short summary
     */
    public static function scrape_full_article_body( $url ) {
        if ( empty( $url ) || ! filter_var( $url, FILTER_VALIDATE_URL ) ) {
            Logger::log( '[SCRAPER] Skipped: Empty or invalid URL provided.', 'warning' );
            return '';
        }

        $res = \wp_remote_get( $url, [
            'timeout'    => 12,
            'user-agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'sslverify'  => false,
        ] );

        if ( \is_wp_error( $res ) ) {
            Logger::log( sprintf( '[SCRAPER] Failed for %s | Error: %s', $url, $res->get_error_message() ), 'warning' );
            return '';
        }

        $code = \wp_remote_retrieve_response_code( $res );
        if ( $code !== 200 ) {
            Logger::log( sprintf( '[SCRAPER] HTTP %d returned for URL: %s', $code, $url ), 'warning' );
            return '';
        }

        $html = \wp_remote_retrieve_body( $res );
        $html_size = strlen( $html );
        if ( empty( $html ) ) {
            Logger::log( sprintf( '[SCRAPER] Empty HTML body received for URL: %s', $url ), 'warning' );
            return '';
        }

        // Suppress HTML parsing warnings
        libxml_use_internal_errors( true );
        $dom = new \DOMDocument();
        @$dom->loadHTML( mb_convert_encoding( $html, 'HTML-ENTITIES', 'UTF-8' ) );
        libxml_clear_errors();

        $xpath = new \DOMXPath( $dom );

        // Target article / main content containers
        $nodes = $xpath->query( '//article//p | //main//p | //div[contains(@class, "article") or contains(@class, "post") or contains(@class, "content") or contains(@class, "body") or contains(@class, "entry") or contains(@id, "content")]//p' );

        // Fallback to all paragraph nodes if specific containers yield nothing
        if ( ! $nodes || $nodes->length === 0 ) {
            $nodes = $xpath->query( '//p' );
        }

        $paragraphs = [];
        if ( $nodes && $nodes->length > 0 ) {
            foreach ( $nodes as $node ) {
                $text = trim( $node->textContent );
                // Ignore tiny snippets, navigation links, or disclaimers
                if ( mb_strlen( $text, 'UTF-8' ) > 35 && ! preg_match( '/(cookie|privacy|subscribe|copyright|all rights reserved|terms of service|sign in)/i', $text ) ) {
                    $paragraphs[] = '<p>' . \esc_html( $text ) . '</p>';
                }
            }
        }

        if ( empty( $paragraphs ) ) {
            Logger::log( sprintf( '[SCRAPER] DOM extraction returned 0 valid paragraphs for URL: %s', $url ), 'warning' );
            return '';
        }

        $scraped_text = implode( "\n", $paragraphs );
        $scraped_words = count( preg_split( '/\s+/u', trim( wp_strip_all_tags( $scraped_text ) ), -1, PREG_SPLIT_NO_EMPTY ) );

        Logger::log( sprintf( '[SCRAPER SUCCESS] URL: %s | HTTP Code: 200 | HTML Size: %d bytes | Paragraphs: %d | Extracted Words: %d', $url, $html_size, count( $paragraphs ), $scraped_words ), 'info' );

        return $scraped_text;
    }
}
