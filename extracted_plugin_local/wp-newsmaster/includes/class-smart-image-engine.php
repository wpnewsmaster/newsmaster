<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Smart Image Engine
 *
 * Multi-source candidate collection, candidate scoring & ranking,
 * and candidate validation authority for WP NewsMaster featured image selection.
 *
 * Operates purely in PHP without external AI/Gemini API calls.
 */
class Smart_Image_Engine {

    /**
     * Check if Smart Image Engine is enabled in settings.
     *
     * @param array|null $settings Plugin settings array.
     * @return bool True if enabled, false otherwise.
     */
    public static function is_enabled( $settings = null ) {
        if ( null === $settings ) {
            $settings = get_option( 'ainap_settings', [] );
        }
        return ! isset( $settings['smart_image_engine'] ) || $settings['smart_image_engine'] === 'yes';
    }

    /**
     * Main entry point to select the best high-resolution image URL.
     *
     * @param array $item Article data array from RSS/Fetcher.
     * @param array $settings Plugin settings.
     * @return string|false Best image URL if found & validated, or false.
     */
    public static function process( $item, $settings ) {
        if ( ! self::is_enabled( $settings ) ) {
            return false;
        }

        // 1. Collect candidates
        $candidates = self::collect_candidates( $item, $settings );
        if ( empty( $candidates ) ) {
            Logger::log( sprintf( 'Smart Image Engine: No candidates collected for article "%s"', isset( $item['title'] ) ? $item['title'] : '' ), 'debug' );
            return false;
        }

        Logger::log( sprintf( 'Smart Image Engine: Collected %d candidates for article "%s"', count( $candidates ), isset( $item['title'] ) ? $item['title'] : '' ), 'debug' );

        // 2. Rank candidates
        $ranked = self::rank_candidates( $candidates );
        if ( empty( $ranked ) ) {
            Logger::log( sprintf( 'Smart Image Engine: Ranking returned zero valid scored candidates for article "%s"', isset( $item['title'] ) ? $item['title'] : '' ), 'debug' );
            return false;
        }

        foreach ( $ranked as $index => $cand ) {
            $c_url   = isset( $cand['url'] ) ? $cand['url'] : '';
            $c_src   = isset( $cand['source'] ) ? $cand['source'] : 'unknown';
            $c_score = isset( $cand['score'] ) ? $cand['score'] : 0;
            Logger::log( sprintf( 'Smart Image Engine [Rank #%d]: Score=%d | Source=%s | URL=%s', $index + 1, $c_score, $c_src, $c_url ), 'debug' );
        }

        // 3. Validate winning candidates
        foreach ( $ranked as $candidate ) {
            $url = is_array( $candidate ) ? ( isset( $candidate['url'] ) ? $candidate['url'] : '' ) : (string) $candidate;
            if ( ! empty( $url ) && self::validate_candidate( $url ) ) {
                Logger::log( sprintf( 'Smart Image Engine: Selected winner URL=%s (Score=%d, Source=%s)', $url, isset( $candidate['score'] ) ? $candidate['score'] : 0, isset( $candidate['source'] ) ? $candidate['source'] : '' ), 'info' );
                return $url;
            }
        }

        Logger::log( sprintf( 'Smart Image Engine: All collected candidates failed validation for article "%s"', isset( $item['title'] ) ? $item['title'] : '' ), 'warning' );
        return false;
    }

    /**
     * Collect image candidates from all available sources.
     *
     * Sources scanned:
     * 1. RSS primary image ($item['image'])
     * 2. RSS description & content HTML <img> tags
     * 3. Article page scraping:
     *    - og:image / og:image:secure_url
     *    - twitter:image
     *    - <link rel="image_src">
     *    - <meta name="thumbnail">
     *    - JSON-LD structured data (image / thumbnailUrl / primaryImageOfPage)
     *    - HTML <img> tags, srcset, data-src
     *
     * @param array $item Article data array.
     * @param array $settings Plugin settings.
     * @return array Array of candidate associative arrays.
     */
    public static function collect_candidates( $item, $settings ) {
        $candidates = [];
        $seen_urls  = [];

        $article_link = ! empty( $item['link'] ) ? esc_url_raw( $item['link'] ) : '';

        // Helper to safely append a candidate if unique and valid
        $add_candidate = function( $raw_url, $source, $width = null, $height = null ) use ( &$candidates, &$seen_urls, $article_link ) {
            if ( empty( $raw_url ) || ! is_string( $raw_url ) ) {
                return;
            }

            $resolved_url = ! empty( $article_link ) ? self::resolve_relative_url( $raw_url, $article_link ) : $raw_url;
            $clean_url    = esc_url_raw( trim( $resolved_url ) );

            if ( empty( $clean_url ) || ! filter_var( $clean_url, FILTER_VALIDATE_URL ) ) {
                return;
            }

            // Check against Rss_Fetcher allowed filter if available
            if ( class_exists( '\\AINAP\\Includes\\Rss_Fetcher' ) && ! Rss_Fetcher::is_allowed_image( $clean_url ) ) {
                return;
            }

            if ( isset( $seen_urls[ $clean_url ] ) ) {
                return;
            }

            $seen_urls[ $clean_url ] = true;

            $candidates[] = [
                'url'    => $clean_url,
                'source' => $source,
                'width'  => ( null !== $width ) ? intval( $width ) : null,
                'height' => ( null !== $height ) ? intval( $height ) : null,
            ];
        };

        // 1. RSS Primary Image
        if ( ! empty( $item['image'] ) ) {
            $add_candidate( $item['image'], 'rss_primary' );
        }

        // 2. RSS Content / Description HTML <img> tags
        $rss_html = '';
        if ( ! empty( $item['content'] ) ) {
            $rss_html .= ' ' . $item['content'];
        }
        if ( ! empty( $item['description'] ) ) {
            $rss_html .= ' ' . $item['description'];
        }

        if ( ! empty( $rss_html ) ) {
            if ( preg_match_all( '/<img[^>]+>/i', $rss_html, $matches ) ) {
                foreach ( $matches[0] as $img_tag ) {
                    if ( preg_match( '/src=[\'"]([^\'"]+)[\'"]/i', $img_tag, $m ) ) {
                        $add_candidate( $m[1], 'rss_content' );
                    }
                    if ( preg_match( '/srcset=[\'"]([^\'"]+)[\'"]/i', $img_tag, $m ) ) {
                        $srcset_urls = self::parse_srcset( $m[1], $article_link );
                        foreach ( $srcset_urls as $s_url ) {
                            $add_candidate( $s_url, 'rss_content_srcset' );
                        }
                    }
                }
            }
        }

        // 3. HTML Page Scraping (OG, Twitter, JSON-LD, body <img>)
        if ( ! empty( $article_link ) && ( ! isset( $settings['auto_extract_source_image'] ) || $settings['auto_extract_source_image'] === 'yes' ) ) {
            $html_body = isset( $item['html'] ) && ! empty( $item['html'] ) ? $item['html'] : '';

            // Retrieve cached HTML or fetch via Rss_Fetcher::fetch_article_html if not already provided
            if ( empty( $html_body ) && class_exists( '\\AINAP\\Includes\\Rss_Fetcher' ) ) {
                $html_body = Rss_Fetcher::fetch_article_html( $article_link );
            }

            if ( ! empty( $html_body ) ) {
                // a. OpenGraph / Meta OpenGraph
                if ( preg_match_all( '/<meta[^>]+(?:property|name)=[\'"](?:og:image|og:image:secure_url)[\'"][^>]+content=[\'"]([^\'"]+)[\'"]/i', $html_body, $matches ) ||
                     preg_match_all( '/<meta[^>]+content=[\'"]([^\'"]+)[\'"][^>]+(?:property|name)=[\'"](?:og:image|og:image:secure_url)[\'"]/i', $html_body, $matches ) ) {
                    foreach ( $matches[1] as $og_url ) {
                        $add_candidate( $og_url, 'og_image' );
                    }
                }

                // b. Twitter Image
                if ( preg_match_all( '/<meta[^>]+(?:property|name)=[\'"]twitter:image[\'"][^>]+content=[\'"]([^\'"]+)[\'"]/i', $html_body, $matches ) ||
                     preg_match_all( '/<meta[^>]+content=[\'"]([^\'"]+)[\'"][^>]+(?:property|name)=[\'"]twitter:image[\'"]/i', $html_body, $matches ) ) {
                    foreach ( $matches[1] as $tw_url ) {
                        $add_candidate( $tw_url, 'twitter_image' );
                    }
                }

                // c. Link rel="image_src"
                if ( preg_match_all( '/<link[^>]+rel=[\'"]image_src[\'"][^>]+href=[\'"]([^\'"]+)[\'"]/i', $html_body, $matches ) ) {
                    foreach ( $matches[1] as $link_url ) {
                        $add_candidate( $link_url, 'link_image_src' );
                    }
                }

                // d. Meta thumbnail
                if ( preg_match_all( '/<meta[^>]+name=[\'"]thumbnail[\'"][^>]+content=[\'"]([^\'"]+)[\'"]/i', $html_body, $matches ) ) {
                    foreach ( $matches[1] as $thumb_url ) {
                        $add_candidate( $thumb_url, 'meta_thumbnail' );
                    }
                }

                // e. JSON-LD Structured Data
                if ( preg_match_all( '/<script[^>]+type=[\'"]application\/ld\+json[\'"][^>]*>(.*?)<\/script>/is', $html_body, $matches ) ) {
                    foreach ( $matches[1] as $json_str ) {
                        $json_data = json_decode( trim( $json_str ), true );
                        if ( $json_data ) {
                            $json_urls = self::extract_images_from_json_ld( $json_data, $article_link );
                            foreach ( $json_urls as $j_url ) {
                                $add_candidate( $j_url, 'json_ld' );
                            }
                        }
                    }
                }

                // f. Article Page <img> Tags & srcset
                if ( preg_match_all( '/<img[^>]+>/i', $html_body, $matches ) ) {
                    foreach ( $matches[0] as $img_tag ) {
                        $w = null;
                        $h = null;
                        if ( preg_match( '/width=[\'"]?(\d+)[\'"]?/i', $img_tag, $m ) ) {
                            $w = intval( $m[1] );
                        }
                        if ( preg_match( '/height=[\'"]?(\d+)[\'"]?/i', $img_tag, $m ) ) {
                            $h = intval( $m[1] );
                        }

                        // Check src, data-src, data-original
                        if ( preg_match( '/(?:src|data-src|data-original)=[\'"]([^\'"]+)[\'"]/i', $img_tag, $m ) ) {
                            $add_candidate( $m[1], 'html_img', $w, $h );
                        }

                        // Check srcset
                        if ( preg_match( '/srcset=[\'"]([^\'"]+)[\'"]/i', $img_tag, $m ) ) {
                            $srcset_urls = self::parse_srcset( $m[1], $article_link );
                            foreach ( $srcset_urls as $s_url ) {
                                $add_candidate( $s_url, 'html_srcset', $w, $h );
                            }
                        }
                    }
                }
            }
        }

        return $candidates;
    }

    /**
     * Resolve relative URL to absolute URL against a base URL.
     *
     * @param string $relative_url Relative or absolute URL.
     * @param string $base_url Base URL of the page.
     * @return string Absolute URL.
     */
    public static function resolve_relative_url( $relative_url, $base_url ) {
        $relative_url = trim( $relative_url );
        if ( empty( $relative_url ) ) {
            return '';
        }

        if ( preg_match( '/^https?:\/\//i', $relative_url ) ) {
            return $relative_url;
        }

        if ( strpos( $relative_url, '//' ) === 0 ) {
            $scheme = parse_url( $base_url, PHP_URL_SCHEME );
            return ( $scheme ? $scheme : 'https' ) . ':' . $relative_url;
        }

        $parsed_base = parse_url( $base_url );
        if ( ! isset( $parsed_base['host'] ) ) {
            return $relative_url;
        }

        $scheme = isset( $parsed_base['scheme'] ) ? $parsed_base['scheme'] : 'https';
        $host   = $parsed_base['host'];
        $port   = isset( $parsed_base['port'] ) ? ':' . $parsed_base['port'] : '';

        if ( strpos( $relative_url, '/' ) === 0 ) {
            return $scheme . '://' . $host . $port . $relative_url;
        }

        $base_path = isset( $parsed_base['path'] ) ? $parsed_base['path'] : '/';
        $dir       = dirname( $base_path );
        if ( $dir === '\\' || $dir === '.' ) {
            $dir = '/';
        } else {
            $dir = rtrim( $dir, '/' ) . '/';
        }

        return $scheme . '://' . $host . $port . $dir . $relative_url;
    }

    /**
     * Extract image URLs from a srcset attribute string.
     *
     * @param string $srcset Srcset attribute string.
     * @param string $base_url Article base URL.
     * @return array List of image URLs extracted from srcset.
     */
    public static function parse_srcset( $srcset, $base_url = '' ) {
        $urls = [];
        if ( empty( $srcset ) ) {
            return $urls;
        }

        $entries = explode( ',', $srcset );
        foreach ( $entries as $entry ) {
            $parts = array_values( array_filter( explode( ' ', trim( $entry ) ) ) );
            if ( ! empty( $parts[0] ) ) {
                $raw_url = $parts[0];
                $url     = ! empty( $base_url ) ? self::resolve_relative_url( $raw_url, $base_url ) : $raw_url;
                if ( filter_var( $url, FILTER_VALIDATE_URL ) ) {
                    $urls[] = esc_url_raw( $url );
                }
            }
        }

        return $urls;
    }

    /**
     * Recursively search JSON-LD array/object for image/thumbnail URLs.
     *
     * @param mixed $data Decoded JSON-LD structure.
     * @param string $base_url Base URL for relative resolution.
     * @return array Extracted image URLs.
     */
    public static function extract_images_from_json_ld( $data, $base_url = '' ) {
        $urls = [];
        if ( is_string( $data ) ) {
            if ( preg_match( '/^https?:\/\//i', $data ) || ( ! empty( $base_url ) && strpos( $data, '/' ) === 0 ) ) {
                $resolved = ! empty( $base_url ) ? self::resolve_relative_url( $data, $base_url ) : $data;
                if ( filter_var( $resolved, FILTER_VALIDATE_URL ) ) {
                    $urls[] = esc_url_raw( $resolved );
                }
            }
            return $urls;
        }

        if ( is_array( $data ) ) {
            foreach ( $data as $key => $value ) {
                $key_lower = is_string( $key ) ? strtolower( $key ) : '';
                if ( in_array( $key_lower, [ 'image', 'thumbnailurl', 'thumbnail', 'primaryimageofpage' ], true ) ) {
                    if ( is_string( $value ) ) {
                        $urls = array_merge( $urls, self::extract_images_from_json_ld( $value, $base_url ) );
                    } elseif ( is_array( $value ) ) {
                        if ( isset( $value['url'] ) && is_string( $value['url'] ) ) {
                            $urls = array_merge( $urls, self::extract_images_from_json_ld( $value['url'], $base_url ) );
                        } else {
                            foreach ( $value as $sub ) {
                                $urls = array_merge( $urls, self::extract_images_from_json_ld( $sub, $base_url ) );
                            }
                        }
                    }
                } else {
                    $urls = array_merge( $urls, self::extract_images_from_json_ld( $value, $base_url ) );
                }
            }
        }

        return $urls;
    }

    /**
     * Rank candidates using objective standards and deterministic PHP scoring.
     *
     * @param array $candidates Array of candidate associative arrays.
     * @return array Ranked candidates array sorted descending by score.
     */
    public static function rank_candidates( array $candidates ) {
        if ( empty( $candidates ) ) {
            return [];
        }

        $scored = [];
        foreach ( $candidates as $candidate ) {
            if ( ! is_array( $candidate ) || empty( $candidate['url'] ) ) {
                continue;
            }

            $score              = self::score_candidate( $candidate );
            $candidate['score'] = $score;
            $scored[]           = $candidate;
        }

        if ( empty( $scored ) ) {
            return [];
        }

        // Sort descending by score
        usort( $scored, function( $a, $b ) {
            if ( $a['score'] === $b['score'] ) {
                return 0;
            }
            return ( $a['score'] > $b['score'] ) ? -1 : 1;
        } );

        return $scored;
    }

    /**
     * Calculate relative confidence score for an image candidate.
     *
     * Scoring components:
     * - Source Priority (og:image, twitter, json-ld, rss_primary, etc.)
     * - Dimensions & Aspect Ratio (width, height, ratio)
     * - URL Keywords & Dimension Descriptors (1200x630, hero, cover vs. avatar, logo, icon)
     * - File Format (.jpg, .webp vs. .gif, .svg)
     *
     * Pure PHP logic with zero HTTP/network calls.
     *
     * @param array $candidate Candidate data array.
     * @return int Calculated integer score.
     */
    public static function score_candidate( array $candidate ) {
        $score  = 0;
        $url    = isset( $candidate['url'] ) ? $candidate['url'] : '';
        $source = isset( $candidate['source'] ) ? $candidate['source'] : '';
        $width  = isset( $candidate['width'] ) && null !== $candidate['width'] ? intval( $candidate['width'] ) : null;
        $height = isset( $candidate['height'] ) && null !== $candidate['height'] ? intval( $candidate['height'] ) : null;

        // 1. Source Priority Weights
        switch ( $source ) {
            case 'og_image':
                $score += 90;
                break;
            case 'twitter_image':
                $score += 85;
                break;
            case 'json_ld':
                $score += 85;
                break;
            case 'rss_primary':
                $score += 80;
                break;
            case 'link_image_src':
                $score += 75;
                break;
            case 'meta_thumbnail':
                $score += 70;
                break;
            case 'html_srcset':
                $score += 65;
                break;
            case 'rss_content_srcset':
                $score += 60;
                break;
            case 'html_img':
                $score += 50;
                break;
            case 'rss_content':
                $score += 45;
                break;
            default:
                $score += 40;
                break;
        }

        // 2. Explicit Dimensions & Aspect Ratio (if available in candidate metadata)
        if ( null !== $width && $width > 0 ) {
            if ( $width >= 1200 ) {
                $score += 30;
            } elseif ( $width >= 800 ) {
                $score += 20;
            } elseif ( $width >= 600 ) {
                $score += 15;
            } elseif ( $width < 300 ) {
                $score -= 40;
            } elseif ( $width < 150 ) {
                $score -= 80;
            }

            if ( null !== $height && $height > 0 ) {
                $ratio = $width / $height;
                // Landscape aspect ratio (approx 16:9 or 3:2 hero standard)
                if ( $ratio >= 1.25 && $ratio <= 1.91 ) {
                    $score += 20;
                } elseif ( $ratio >= 0.9 && $ratio < 1.25 ) {
                    $score += 5;
                } elseif ( $ratio < 0.6 || $ratio > 2.5 ) {
                    $score -= 25; // Extreme banner/stripe
                }
            }
        }

        // 3. URL Keyword & Pattern Analysis
        $url_lower = strtolower( $url );
        $path      = wp_parse_url( $url_lower, PHP_URL_PATH );
        $path      = $path ? $path : $url_lower;

        // High Quality Keywords / Dimension Descriptors in URL
        $positive_keywords = [
            'hero', 'featured', 'cover', 'headline', 'lead', 'large', 'full',
            '1200x', '1080', '1920x', '800x600', 'og-image', 'twitter-image', 'social', 'main'
        ];
        foreach ( $positive_keywords as $keyword ) {
            if ( strpos( $url_lower, $keyword ) !== false ) {
                $score += 15;
                break; // Limit cumulative keyword bonus
            }
        }

        // Low Quality / Unwanted Image Keywords
        $negative_keywords = [
            'avatar', 'logo', 'icon', 'favicon', 'sprite', 'badge', 'button',
            'widget', 'ad-', 'advertisement', 'pixel', 'spacer', 'tracking',
            'spinner', 'loader', 'placeholder', 'gravatar', 'profile', 'thumb_',
            'thumbnail', '150x150', '100x100', '64x64', '32x32', '16x16', '50x50'
        ];
        foreach ( $negative_keywords as $keyword ) {
            if ( strpos( $url_lower, $keyword ) !== false ) {
                $score -= 50;
                break;
            }
        }

        // 4. File Extension / Format Scoring
        $ext = strtolower( pathinfo( $path, PATHINFO_EXTENSION ) );
        if ( in_array( $ext, [ 'jpg', 'jpeg', 'webp' ], true ) ) {
            $score += 10;
        } elseif ( $ext === 'png' ) {
            $score += 5;
        } elseif ( in_array( $ext, [ 'gif', 'svg', 'ico' ], true ) ) {
            $score -= 100;
        }

        return $score;
    }

    /**
     * Validate candidate URL prior to passing to downloader.
     *
     * Performs strict string, URL format, extension, pattern, and allowed domain checks
     * to ensure the candidate is a genuine, high-quality article image without network overhead.
     *
     * @param string $candidate_url Image URL.
     * @return bool True if valid image candidate URL, false otherwise.
     */
    public static function validate_candidate( $candidate_url ) {
        if ( empty( $candidate_url ) || ! is_string( $candidate_url ) ) {
            return false;
        }

        $candidate_url = trim( $candidate_url );

        if ( ! filter_var( $candidate_url, FILTER_VALIDATE_URL ) ) {
            return false;
        }

        $scheme = strtolower( (string) wp_parse_url( $candidate_url, PHP_URL_SCHEME ) );
        if ( ! in_array( $scheme, [ 'http', 'https' ], true ) ) {
            return false;
        }

        // Extension check
        $path = wp_parse_url( $candidate_url, PHP_URL_PATH );
        if ( $path ) {
            $ext = strtolower( pathinfo( $path, PATHINFO_EXTENSION ) );
            $disallowed_exts = [ 'svg', 'gif', 'ico', 'bmp', 'tiff', 'tif', 'php', 'js', 'html', 'htm', 'css', 'json', 'exe', 'zip', 'rar', 'pdf' ];
            if ( in_array( $ext, $disallowed_exts, true ) ) {
                return false;
            }
        }

        // Tracking / pixel / icon keyword filter
        $url_lower = strtolower( $candidate_url );
        $blocked_patterns = [
            'avatar', 'gravatar', 'profile', 'logo', 'favicon', 'sprite',
            'badge', 'button', 'widget', 'ad-', 'advertisement', 'pixel',
            'spacer', 'tracking', 'spinner', 'loader', 'placeholder',
            '1x1', 'blank.gif', 'data:image'
        ];
        foreach ( $blocked_patterns as $pattern ) {
            if ( strpos( $url_lower, $pattern ) !== false ) {
                return false;
            }
        }

        // Filter against Rss_Fetcher allowed filter if available
        if ( class_exists( '\\AINAP\\Includes\\Rss_Fetcher' ) && ! Rss_Fetcher::is_allowed_image( $candidate_url ) ) {
            return false;
        }

        return true;
    }
}
