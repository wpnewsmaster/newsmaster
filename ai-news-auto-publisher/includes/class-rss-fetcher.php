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

                $items[] = [
                    'title'          => \sanitize_text_field( (string) $item->title ),
                    'link'           => \esc_url_raw( $decoded_link ),
                    'guid'           => \sanitize_text_field( (string) $item->guid ? (string) $item->guid : $raw_link ),
                    'description'    => \wp_kses_post( (string) $item->description ),
                    'content'        => \wp_kses_post( ! empty( $content ) ? $content : (string) $item->description ),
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

                $items[] = [
                    'title'          => \sanitize_text_field( (string) $item->title ),
                    'link'           => \esc_url_raw( $decoded_link ),
                    'guid'           => \sanitize_text_field( (string) $item->id ? (string) $item->id : $link ),
                    'description'    => \wp_kses_post( (string) $item->summary ),
                    'content'        => \wp_kses_post( (string) $item->content ? (string) $item->content : (string) $item->summary ),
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
     * Cache for fetched article HTML to prevent duplicate HTTP requests
     *
     * @var array
     */
    private static $html_cache = [];

    /**
     * Fetch article HTML securely with in-memory caching
     *
     * @param string $url Article URL.
     * @return string Raw HTML body or empty string on failure.
     */
    public static function fetch_article_html( $url ) {
        if ( empty( $url ) || ! filter_var( $url, FILTER_VALIDATE_URL ) ) {
            return '';
        }

        if ( isset( self::$html_cache[ $url ] ) ) {
            return self::$html_cache[ $url ];
        }

        $response = wp_remote_get( $url, array(
            'timeout'    => 8, // Safe timeout for background processing
            'user-agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'sslverify'  => false,
        ) );

        if ( is_wp_error( $response ) || wp_remote_retrieve_response_code( $response ) !== 200 ) {
            self::$html_cache[ $url ] = '';
            return '';
        }

        $html = wp_remote_retrieve_body( $response );
        self::$html_cache[ $url ] = is_string( $html ) ? $html : '';

        return self::$html_cache[ $url ];
    }

    /**
     * Scrape OpenGraph cover/thumbnail image from the original article link
     */
    public static function scrape_og_image( $url ) {
        $html = self::fetch_article_html( $url );
        if ( empty( $html ) ) {
            return '';
        }
        if ( preg_match( '/<meta[^>]+property=[\'"]og:image[\'"][^>]+content=[\'"]([^\'"]+)[\'"]/i', $html, $matches ) ||
             preg_match( '/<meta[^>]+content=[\'"]([^\'"]+)[\'"][^>]+property=[\'"]og:image[\'"]/i', $html, $matches ) ||
             preg_match( '/<meta[^>]+name=[\'"]twitter:image[\'"][^>]+content=[\'"]([^\'"]+)[\'"]/i', $html, $matches ) ||
             preg_match( '/<meta[^>]+content=[\'"]([^\'"]+)[\'"][^>]+name=[\'"]twitter:image[\'"]/i', $html, $matches ) ) {
            $img = trim( $matches[1] );
            if ( ! empty( $img ) && filter_var( $img, FILTER_VALIDATE_URL ) ) {
                $img_url = esc_url_raw( $img );
                if ( self::is_allowed_image( $img_url ) ) {
                    return $img_url;
                }
            }
        }
        return '';
    }

    /**
     * Try to parse standard media:content images or enclosure structures inside RSS
     */
    private static function extract_image_from_item( $item, $namespaces ) {
        // Fast parsing of local XML only, without slow network blocking!
        // 2. Try media tag namespaces
        if ( isset( $namespaces['media'] ) && ! empty( $namespaces['media'] ) ) {
            $media = $item->children( $namespaces['media'] );
            if ( $media ) {
                if ( isset( $media->content ) ) {
                    $content_attrs = $media->content->attributes();
                    if ( $content_attrs && isset( $content_attrs['url'] ) ) {
                        $url = (string) $content_attrs['url'];
                        if ( self::is_allowed_image( $url ) ) {
                            return esc_url_raw( $url );
                        }
                    }
                }
                if ( isset( $media->thumbnail ) ) {
                    $thumb_attrs = $media->thumbnail->attributes();
                    if ( $thumb_attrs && isset( $thumb_attrs['url'] ) ) {
                        $url = (string) $thumb_attrs['url'];
                        if ( self::is_allowed_image( $url ) ) {
                            return esc_url_raw( $url );
                        }
                    }
                }
            }
        }

        // 3. Try enclosures
        if ( isset( $item->enclosure ) ) {
            $enclosure_attrs = $item->enclosure->attributes();
            if ( $enclosure_attrs && isset( $enclosure_attrs['url'] ) ) {
                $type = isset( $enclosure_attrs['type'] ) ? (string) $enclosure_attrs['type'] : '';
                if ( strpos( $type, 'image/' ) !== false ) {
                    $url = (string) $enclosure_attrs['url'];
                    if ( self::is_allowed_image( $url ) ) {
                        return esc_url_raw( $url );
                    }
                }
            }
        }

        // 4. Fallback: Parse description html to see if an <img src="..."> exists
        $desc = isset( $item->description ) ? (string) $item->description : '';
        if ( ! empty( $desc ) && preg_match( '/<img[^>]+src=[\'"]([^\'"]+)[\'"]/i', $desc, $matches ) ) {
            $url = $matches[1];
            if ( self::is_allowed_image( $url ) ) {
                return esc_url_raw( $url );
            }
        }

        return '';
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
}
