<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Handles WordPress database post creation, categories, tags, and media attachments
 */
class Post_Publisher {
    
    /**
     * Checks if source item is already published to prevent duplicates
     */
    public static function is_duplicate( $link, $guid = '', $title = '' ) {
        // Hash the link or guid to search securely
        $hash = md5( $link );
        
        $args = [
            'post_type'      => 'post',
            'post_status'    => [ 'publish', 'draft', 'pending', 'private' ],
            'meta_key'       => '_ainap_source_link_hash',
            'meta_value'     => $hash,
            'posts_per_page' => 1,
            'fields'         => 'ids',
        ];

        $query = new \WP_Query( $args );
        
        if ( $query->have_posts() ) {
            return true;
        }

        // Secondary check on GUID if provided
        if ( ! empty( $guid ) ) {
            $guid_args = [
                'post_type'      => 'post',
                'post_status'    => [ 'publish', 'draft', 'pending', 'private' ],
                'meta_key'       => '_ainap_source_guid',
                'meta_value'     => sanitize_text_field( $guid ),
                'posts_per_page' => 1,
                'fields'         => 'ids',
            ];
            $guid_query = new \WP_Query( $guid_args );
            if ( $guid_query->have_posts() ) {
                return true;
            }
        }

        // Tertiary check on the post title itself or original title meta
        if ( ! empty( $title ) ) {
            $clean_title = sanitize_text_field( $title );
            
            // Check direct title match (case-insensitive in database default)
            $title_args = [
                'post_type'      => 'post',
                'post_status'    => [ 'publish', 'draft', 'pending', 'private' ],
                'title'          => $clean_title,
                'posts_per_page' => 1,
                'fields'         => 'ids',
            ];
            $title_query = new \WP_Query( $title_args );
            if ( $title_query->have_posts() ) {
                return true;
            }

            // Also check saved original title meta field
            $meta_title_args = [
                'post_type'      => 'post',
                'post_status'    => [ 'publish', 'draft', 'pending', 'private' ],
                'meta_key'       => '_ainap_original_title',
                'meta_value'     => $clean_title,
                'posts_per_page' => 1,
                'fields'         => 'ids',
            ];
            $meta_title_query = new \WP_Query( $meta_title_args );
            if ( $meta_title_query->have_posts() ) {
                return true;
            }

            // Quaternary check: Semantic/Fuzzy title similarity check against recently published posts to prevent different news sources from rewriting the same story.
            $recent_args = [
                'post_type'      => 'post',
                'post_status'    => [ 'publish', 'draft', 'pending', 'private' ],
                'posts_per_page' => 30,
                'orderby'        => 'date',
                'order'          => 'DESC',
                'fields'         => 'ids',
            ];
            $recent_query = new \WP_Query( $recent_args );
            if ( $recent_query->have_posts() ) {
                foreach ( $recent_query->posts as $p_id ) {
                    // Check against original title if available
                    $orig_title = get_post_meta( $p_id, '_ainap_original_title', true );
                    if ( ! empty( $orig_title ) ) {
                        $metrics = self::calculate_title_similarity( $title, $orig_title );
                        if ( $metrics['jaccard'] >= 0.48 || ( $metrics['jaccard'] >= 0.38 && $metrics['containment'] >= 0.75 ) ) {
                            Logger::log( sprintf( 'Semantic duplicate detected! New title "%s" matches existing original title "%s" (Jaccard: %d%%, Containment: %d%%)', $title, $orig_title, round( $metrics['jaccard'] * 100 ), round( $metrics['containment'] * 100 ) ), 'info' );
                            return true;
                        }
                    }
                    // Also check against published Bengali title (translated/rewritten title)
                    $pub_title = get_the_title( $p_id );
                    if ( ! empty( $pub_title ) ) {
                        $metrics = self::calculate_title_similarity( $title, $pub_title );
                        if ( $metrics['jaccard'] >= 0.48 || ( $metrics['jaccard'] >= 0.38 && $metrics['containment'] >= 0.75 ) ) {
                            Logger::log( sprintf( 'Semantic duplicate detected! New title "%s" matches existing published title "%s" (Jaccard: %d%%, Containment: %d%%)', $title, $pub_title, round( $metrics['jaccard'] * 100 ), round( $metrics['containment'] * 100 ) ), 'info' );
                            return true;
                        }
                    }
                }
            }
        }

        return false;
    }

    /**
     * Calculates the token similarity between two titles using Jaccard and containment metrics
     */
    public static function calculate_title_similarity( $title1, $title2 ) {
        // Lowercase and decode HTML entities
        $t1 = mb_strtolower( html_entity_decode( $title1, ENT_QUOTES, 'UTF-8' ), 'UTF-8' );
        $t2 = mb_strtolower( html_entity_decode( $title2, ENT_QUOTES, 'UTF-8' ), 'UTF-8' );
        
        // Normalize Unicode (FORM C) to resolve composable character representation differences (e.g. nukta-based rra ড় vs composite rra)
        if ( class_exists( '\Normalizer' ) ) {
            $t1 = \Normalizer::normalize( $t1, \Normalizer::FORM_C );
            $t2 = \Normalizer::normalize( $t2, \Normalizer::FORM_C );
        }
        
        // Remove common Bangladeshi media/publisher branding/agency names from end or beginning of titles
        $branding_patterns = [
            '/\s*[-|•।:\/]+\s*(প্রথম আলো|prothom alo|কালের কণ্ঠ|kaler kantho|যুগান্তর|jugantor|সমকাল|samakal|বিডিনিউজ|bdnews24|ইত্তেফাক|ittefaq|banglanews24|বাংলানিউজ|নয়া দিগন্ত|noya diganto|বাংলাদেশ প্রতিদিন|bd pratidin|ডেইলি স্টার|daily star|ঢাকা পোস্ট|dhaka post|যমুনা টিভি|jamuna tv|время новостей|সময় সংবাদ|somoy news)/ui',
            '/^(প্রথম আলো|prothom alo|কালের কণ্ঠ|kaler kantho|যুগান্তর|jugantor|সমকাল|samakal|বিডিনিউজ|bdnews24|ইত্তেফাক|ittefaq|banglanews24|বাংলানিউজ|নয়া দিগন্ত|noya diganto|বাংলাদেশ প্রতিদিন|bd pratidin|ডেইলি স্টার|daily star|ঢাকা পোস্ট|dhaka post|যমুনা টিভি|jamuna tv|время новостей|সময় সংবাদ|somoy news)\s*[-|•।:\/]+\s*/ui'
        ];
        $t1 = preg_replace( $branding_patterns, '', $t1 );
        $t2 = preg_replace( $branding_patterns, '', $t2 );

        // Extract numbers and perform a Numeric Compatibility Failsafe Check
        $t1_nums = self::extract_normalized_numbers( $t1 );
        $t2_nums = self::extract_normalized_numbers( $t2 );
        if ( ! empty( $t1_nums ) && ! empty( $t2_nums ) ) {
            $common_nums = array_intersect( $t1_nums, $t2_nums );
            // If both titles contain numbers but don't share at least one common number, they cannot be duplicates
            if ( empty( $common_nums ) ) {
                return [ 'jaccard' => 0, 'containment' => 0 ];
            }
        }
        
        // Clean up non-letter and non-numeric characters using proper Unicode properties
        $t1 = preg_replace( '/[^\p{L}\p{N}\s]/u', ' ', $t1 );
        $t2 = preg_replace( '/[^\p{L}\p{N}\s]/u', ' ', $t2 );
        
        $words1 = array_filter( explode( ' ', $t1 ) );
        $words2 = array_filter( explode( ' ', $t2 ) );
        
        // Comprehensive Bengali and English Stop Words (Grammar Particles, Pronouns, Copulas)
        $stop_words = [
            // English Stop Words
            'the', 'is', 'in', 'and', 'to', 'of', 'for', 'on', 'with', 'a', 'an', 'at', 'by', 'from', 'up', 'about', 'over', 'after', 'before', 'out', 'into', 'under', 'again', 'then', 'once', 'this', 'that', 'these', 'those', 'it', 'its', 'they', 'them', 'their', 'who', 'whom', 'which', 'what', 'why', 'how', 'where', 'when',
            // Bengali Stop Words
            'এবং', 'ও', 'কিন্তু', 'আর', 'কিংবা', 'চেয়ে', 'থেকে', 'হতে', 'করতে', 'করে', 'হয়ে', 'জন্য', 'সাথে', 'দ্বারা', 'প্রতি', 'নিয়ে', 'মাধ্যমে', 'এই', 'সেই', 'তা', 'তারা', 'তিনি', 'সে', 'আমি', 'তুমি', 'আমরা', 'তোমরা', 'নিজে', 'কি', 'কী', 'কেন', 'কীভাবে', 'কোথায়', 'কখন', 'কোন', 'কোনো', 'সব', 'অনেক', 'কিছু', 'এক', 'একটি', 'একটা', 'হয়', 'ছিল', 'হবে', 'হচ্ছে', 'হয়েছিল', 'করছেন', 'করছে', 'করলো', 'দিল', 'দিলো', 'গেল', 'পেল', 'জানালেন', 'বললেন', 'যে', 'যা', 'তাঁরা', 'তাঁর', 'তার', 'কাকে', 'কার', 'আমাদের', 'তোমাদের', 'তাদের', 'নিজের', 'নিজেদের', 'আমার', 'তোমার', 'উচিৎ', 'учит', 'তখন', 'এখন', 'তখনই', 'এখনই', 'আজ', 'কাল', 'গতকাল', 'আগামীকাল', 'পরশু', 'সবাই', 'সবাইকে', 'সবাইর', 'মতো', 'মত', 'মতই', 'মতোই', 'মতোন', 'অবশ্যই', 'হঠাৎ', 'হতো', 'হতেন', 'ছিলো', 'ছিলেন', 'থাকে', 'থাকবে', 'থাকেন', 'থাকলে', 'হলেও', 'নয়', 'নয়', 'হলো', 'হল'
        ];
        
        // Filter stop words, short tokens, and apply lightweight stemming
        $words1_clean = [];
        foreach ( $words1 as $w ) {
            if ( ! in_array( $w, $stop_words ) ) {
                $stemmed = self::stem_bangla_word( $w );
                if ( mb_strlen( $stemmed, 'UTF-8' ) >= 2 || is_numeric( $stemmed ) ) {
                    $words1_clean[] = $stemmed;
                }
            }
        }
        
        $words2_clean = [];
        foreach ( $words2 as $w ) {
            if ( ! in_array( $w, $stop_words ) ) {
                $stemmed = self::stem_bangla_word( $w );
                if ( mb_strlen( $stemmed, 'UTF-8' ) >= 2 || is_numeric( $stemmed ) ) {
                    $words2_clean[] = $stemmed;
                }
            }
        }
        
        if ( empty( $words1_clean ) || empty( $words2_clean ) ) {
            return [ 'jaccard' => 0, 'containment' => 0 ];
        }
        
        $intersection = array_intersect( $words1_clean, $words2_clean );
        $union = array_unique( array_merge( $words1_clean, $words2_clean ) );
        
        $jaccard = count( $intersection ) / count( $union );
        
        $min_count = min( count( $words1_clean ), count( $words2_clean ) );
        $containment = $min_count > 0 ? count( $intersection ) / $min_count : 0;
        
        return [
            'jaccard'     => $jaccard,
            'containment' => $containment,
        ];
    }

    /**
     * Extracts and normalizes numbers from Bengali text to English digits for cross-comparison
     */
    public static function extract_normalized_numbers( $text ) {
        $bn_digits = [ '০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯' ];
        $en_digits = [ '0', '1', '2', '3', '4', '5', '6', '7', '8', '9' ];
        
        $normalized = str_replace( $bn_digits, $en_digits, $text );
        preg_match_all( '/\d+/u', $normalized, $matches );
        
        return ! empty( $matches[0] ) ? $matches[0] : [];
    }

    /**
     * Lightweight Bengali suffix stripper (stemmer) to extract root words
     */
    public static function stem_bangla_word( $word ) {
        $len = mb_strlen( $word, 'UTF-8' );
        if ( $len <= 3 ) {
            return $word;
        }
        
        // Grammatical inflections and suffixes ordered by length (longest first)
        $suffixes = [
            'নিজেদের', 'গুলোর', 'গুলির', 'গুলোকে', 'গুলিকে',
            'দেরকে', 'গুলোতে', 'গুলিতে',
            'দের', 'গুলো', 'গুলি', 'টিকে', 'টাকে', 'কার',
            'ের', 'কে', 'তে', 'রা', 'টা', 'টি', 'য়', 'ে'
        ];
        
        foreach ( $suffixes as $suffix ) {
            $s_len = mb_strlen( $suffix, 'UTF-8' );
            if ( $len - $s_len >= 2 ) { // Keep at least 2 characters of root
                if ( mb_substr( $word, -$s_len, null, 'UTF-8' ) === $suffix ) {
                    return mb_substr( $word, 0, $len - $s_len, 'UTF-8' );
                }
            }
        }
        
        return $word;
    }

    /**
     * Insert post into WordPress
     * Returns post ID on success or WP_Error on failure
     */
    public static function publish( $args ) {
        // --- GLOBAL LICENSE AND QUOTA PROTECTION ---
        if ( ! License_Manager::can_publish() ) {
            return new WP_Error( 'license_limit_reached', __( 'Publishing failed: Trial limit reached or license expired. Please upgrade your license.', 'ai-news-auto-publisher' ) );
        }

        $settings = get_option( 'ainap_settings', [] );
        
        // 1. Resolve Category IDs STRICTLY from existing categories (by name or slug)
        $category_ids = [];
        if ( ! empty( $args['categories'] ) ) {
            foreach ( $args['categories'] as $cat_name ) {
                // Try to find the category by exact name
                $term = get_term_by( 'name', $cat_name, 'category' );
                if ( ! $term ) {
                    // Try by slug
                    $term = get_term_by( 'slug', sanitize_title( $cat_name ), 'category' );
                }
                if ( $term ) {
                    $category_ids[] = $term->term_id;
                }
            }
        }

        // Fallback default category if empty
        if ( empty( $category_ids ) ) {
            $category_ids[] = isset( $settings['default_category'] ) ? intval( $settings['default_category'] ) : 1;
        }

        $final_content = $args['content'];

        // 2. Draft Post insertion args
        $post_data = [
            'post_title'    => $args['title'],
            'post_content'  => $final_content,
            'post_status'   => $args['status'],
            'post_author'   => $args['author_id'],
            'post_category' => $category_ids,
        ];

        // Generate language-specific slug to prevent conflicts and improve SEO
        $target_lang = isset($args['target_lang']) ? $args['target_lang'] : 'same';
        $slug_base = sanitize_title($args['title']);
        if ($target_lang !== 'same') {
            $slug_base .= '-' . $target_lang;
        }
        $post_data['post_name'] = wp_unique_post_slug( $slug_base, 0, $args['status'], 'post', 0 );

        $post_id = wp_insert_post( $post_data, true );

        if ( is_wp_error( $post_id ) ) {
            return $post_id;
        }

        // 3. Save reference metadata to block future duplicate parsing
        update_post_meta( $post_id, '_ainap_source_link_hash', md5( $args['original_url'] ) );
        update_post_meta( $post_id, '_ainap_source_link', esc_url_raw( $args['original_url'] ) );
        
        // Save Language Metadata for integration with WPML/Polylang/Filters
        $lang_map = [
            'bn' => 'Bengali', 'en' => 'English', 'hi' => 'Hindi', 'ur' => 'Urdu', 'ar' => 'Arabic',
            'es' => 'Spanish', 'fr' => 'French', 'de' => 'German', 'it' => 'Italian', 'pt' => 'Portuguese',
            'nl' => 'Dutch', 'ru' => 'Russian', 'tr' => 'Turkish', 'ja' => 'Japanese', 'ko' => 'Korean',
            'zh-cn' => 'Chinese Simplified', 'zh-tw' => 'Chinese Traditional', 'vi' => 'Vietnamese',
            'th' => 'Thai', 'id' => 'Indonesian', 'ms' => 'Malay', 'pl' => 'Polish', 'ro' => 'Romanian',
            'el' => 'Greek', 'he' => 'Hebrew', 'fa' => 'Persian', 'sv' => 'Swedish', 'no' => 'Norwegian',
            'da' => 'Danish', 'fi' => 'Finnish', 'cs' => 'Czech', 'hu' => 'Hungarian', 'sk' => 'Slovak',
            'sl' => 'Slovenian', 'hr' => 'Croatian', 'sr' => 'Serbian', 'bg' => 'Bulgarian', 'uk' => 'Ukrainian',
            'lt' => 'Lithuanian', 'lv' => 'Latvian', 'et' => 'Estonian',
        ];
        
        update_post_meta( $post_id, '_ainap_post_language', $target_lang );
        update_post_meta( $post_id, '_ainap_post_language_name', isset($lang_map[$target_lang]) ? $lang_map[$target_lang] : 'Detected' );
        if ( ! empty( $args['guid'] ) ) {
            update_post_meta( $post_id, '_ainap_source_guid', sanitize_text_field( $args['guid'] ) );
        }
        if ( ! empty( $args['image_url'] ) ) {
            update_post_meta( $post_id, '_ainap_source_image_url', esc_url_raw( $args['image_url'] ) );
        }
        if ( ! empty( $args['original_title'] ) ) {
            update_post_meta( $post_id, '_ainap_original_title', sanitize_text_field( $args['original_title'] ) );
        }
        if ( ! empty( $args['published_at'] ) ) {
            update_post_meta( $post_id, '_ainap_source_published_at', sanitize_text_field( $args['published_at'] ) );
        }

        // Save On-Page SEO Custom Fields (Yoast SEO and Rank Math compatibility)
        $seo_title = ! empty( $args['seo_title'] ) ? $args['seo_title'] : $args['title'];
        $meta_desc = ! empty( $args['meta_description'] ) ? $args['meta_description'] : wp_strip_all_tags( wp_trim_words( $args['content'], 35 ) );
        $focus_kw  = ! empty( $args['focus_keyword'] ) ? $args['focus_keyword'] : ( ! empty( $args['tags'] ) ? ( is_array( $args['tags'] ) ? implode( ', ', array_slice( $args['tags'], 0, 1 ) ) : $args['tags'] ) : 'খবর' );

        update_post_meta( $post_id, '_yoast_wpseo_title', sanitize_text_field( $seo_title ) );
        update_post_meta( $post_id, 'rank_math_title', sanitize_text_field( $seo_title ) );

        update_post_meta( $post_id, '_yoast_wpseo_metadesc', sanitize_textarea_field( $meta_desc ) );
        update_post_meta( $post_id, 'rank_math_description', sanitize_textarea_field( $meta_desc ) );

        update_post_meta( $post_id, '_yoast_wpseo_focuskw', sanitize_text_field( $focus_kw ) );
        update_post_meta( $post_id, 'rank_math_focus_keyword', sanitize_text_field( $focus_kw ) );

        if ( class_exists( '\\WPSEO_Meta' ) ) {
            try {
                \WPSEO_Meta::set_value( 'title', sanitize_text_field( $seo_title ), $post_id );
                \WPSEO_Meta::set_value( 'metadesc', sanitize_textarea_field( $meta_desc ), $post_id );
                \WPSEO_Meta::set_value( 'focuskw', sanitize_text_field( $focus_kw ), $post_id );
            } catch ( \Exception $e ) {
                // Ignore Yoast legacy setter issues
            }
        }

        // Clear Yoast Indexable database cache so Yoast is forced to load our new meta values instantly
        global $wpdb;
        $yoast_table = $wpdb->prefix . 'yoast_indexable';
        if ( $wpdb->get_var( $wpdb->prepare( "SHOW TABLES LIKE %s", $yoast_table ) ) === $yoast_table ) {
            $wpdb->delete( $yoast_table, [ 'object_id' => $post_id, 'object_type' => 'post' ] );
        }

        // Force Yoast indexable refresh if Yoast is active via OOP repository
        if ( function_exists( 'YoastSEO' ) ) {
            try {
                $indexable_repository = \YoastSEO()->classes->get( 'Yoast\\WP\\SEO\\Repositories\\Indexable_Repository' );
                if ( $indexable_repository ) {
                    $indexable_repository->find_by_id_and_type( $post_id, 'post' );
                }
            } catch ( \Exception $e ) {
                // Ignore Yoast internal errors
            }
        }

        // 4. Assign Tags
        if ( isset( $settings['auto_tags'] ) && $settings['auto_tags'] === 'yes' && ! empty( $args['tags'] ) ) {
            wp_set_post_tags( $post_id, $args['tags'], false );
        }

        // Image is registered in '_ainap_source_image_url' and handled dynamically via filters.
        // Additionally, if the "Attach RSS Images" (image_fallback) setting is enabled, we download and attach it physically.
        if ( ! empty( $args['image_url'] ) && isset( $settings['image_fallback'] ) && $settings['image_fallback'] === 'yes' ) {
            self::attach_featured_image( $post_id, $args['image_url'] );
        }

        return $post_id;
    }

    /**
     * Download image securely using wp_remote_get with Referer hotlink bypass and attach as featured
     */
    public static function attach_featured_image( $post_id, $image_url ) {
        if ( empty( $image_url ) ) {
            return;
        }

        try {
            // Required wordpress administrative media functions
            require_once( ABSPATH . 'wp-admin/includes/image.php' );
            require_once( ABSPATH . 'wp-admin/includes/file.php' );
            require_once( ABSPATH . 'wp-admin/includes/media.php' );

            $src = esc_url_raw( $image_url );
            $desc = sprintf( __( 'Featured image for post %d', 'ai-news-auto-publisher' ), $post_id );

            // Extract filename from URL
            $filename = basename( $src );
            if ( strpos( $filename, '?' ) !== false ) {
                $filename = strtok( $filename, '?' );
            }
            $ext = pathinfo( $filename, PATHINFO_EXTENSION );
            if ( empty( $ext ) || ! in_array( strtolower( $ext ), [ 'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg' ] ) ) {
                $filename .= '.jpg';
            }

            // Download using wp_remote_get with Referer of the source host to bypass hotlink protections
            $parsed_url = parse_url( $src );
            $host = isset( $parsed_url['host'] ) ? $parsed_url['host'] : '';
            $referer = ! empty( $host ) ? 'https://' . $host : '';

            $response = wp_remote_get( $src, [
                'sslverify'  => false,
                'timeout'    => 30,
                'user-agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
                'headers'    => [
                    'Referer' => $referer,
                    'Accept'  => 'image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
                ]
            ] );

            if ( is_wp_error( $response ) || wp_remote_retrieve_response_code( $response ) !== 200 ) {
                Logger::log( __( 'Featured image download failed.', 'ai-news-auto-publisher' ), 'warning' );
                return;
            }

            $body = wp_remote_retrieve_body( $response );
            $upload_dir = wp_upload_dir();
            $file_path = $upload_dir['path'] . '/' . wp_unique_filename( $upload_dir['path'], $filename );
            @file_put_contents( $file_path, $body );

            $file_array = [
                'name'     => $filename,
                'tmp_name' => $file_path,
            ];

            $attachment_id = media_handle_sideload( $file_array, $post_id, $desc );

            if ( ! is_wp_error( $attachment_id ) ) {
                set_post_thumbnail( $post_id, $attachment_id );
            }
        } catch ( \Exception $e ) {
            Logger::log( 'Error in attach_featured_image: ' . $e->getMessage(), 'error' );
        }
    }
}
