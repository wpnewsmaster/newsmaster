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
    
    private static $cache = ['hashes' => [], 'guids' => []];

    /**
     * Populate cache from database with performance instrumentation
     */
    public static function populate_duplicate_cache( $trace_id = '' ) {
        global $wpdb;
        $start_time = microtime( true );
        Logger::log( sprintf( '[Trace ID: %s] Duplicate Cache Build: Loading existing URLs, Link Hashes, and GUIDs from database...', $trace_id ), 'info', $trace_id );
        
        self::$cache = ['hashes' => [], 'guids' => []];
        $results = $wpdb->get_results( "SELECT meta_key, meta_value FROM {$wpdb->postmeta} WHERE meta_key IN ('_ainap_source_link_hash', '_ainap_source_guid')" );
        if ( is_array( $results ) ) {
            foreach ( $results as $row ) {
                if ( $row->meta_key === '_ainap_source_link_hash' ) {
                    self::$cache['hashes'][$row->meta_value] = true;
                } elseif ( $row->meta_key === '_ainap_source_guid' ) {
                    self::$cache['guids'][$row->meta_value] = true;
                }
            }
        }
        $duration = microtime( true ) - $start_time;
        Logger::log( sprintf( 
            '[Trace ID: %s] Duplicate Cache Ready: Pre-loaded %d link hashes and %d GUIDs in %.4f seconds.', 
            $trace_id, 
            count(self::$cache['hashes']), 
            count(self::$cache['guids']),
            $duration
        ), 'success', $trace_id );
        
        return [
            'duration' => $duration,
            'hashes'   => count(self::$cache['hashes']),
            'guids'    => count(self::$cache['guids']),
        ];
    }

    /**
     * Clear the duplicate cache in-memory
     */
    public static function destroy_duplicate_cache( $trace_id = '' ) {
        self::$cache = ['hashes' => [], 'guids' => []];
        Logger::log( sprintf( '[Trace ID: %s] Duplicate Cache Destroy: Cleared in-memory cache to free resources.', $trace_id ), 'info', $trace_id );
    }

    /**
     * Checks if source item is already published to prevent duplicates
     */
    public static function is_duplicate( $link, $guid = '', $title = '', $trace_id = '' ) {
        // 0. Primary check on Canonical URL / Link Hash
        $hash = md5( $link );
        
        if ( isset( self::$cache['hashes'][$hash] ) ) {
            Logger::log( sprintf( '[Trace ID: %s] Duplicate Cache Hit: Found existing post matching Link Hash "%s" ("%s"). Skipping db queries.', $trace_id, $hash, esc_html($title) ), 'warning', $trace_id );
            return true;
        }

        // Secondary check on GUID if provided
        if ( ! empty( $guid ) && isset( self::$cache['guids'][sanitize_text_field( $guid )] ) ) {
            Logger::log( sprintf( '[Trace ID: %s] Duplicate Cache Hit: Found existing post matching GUID "%s" ("%s"). Skipping db queries.', $trace_id, esc_html($guid), esc_html($title) ), 'warning', $trace_id );
            return true;
        }

        // Cache Miss
        Logger::log( sprintf( '[Trace ID: %s] Duplicate Cache Miss: No existing post matches Link Hash "%s" or GUID "%s". Checking fallback database query.', $trace_id, $hash, esc_html($guid) ), 'info', $trace_id );

        // --- Database fallback if cache is empty (though it should be pre-populated) ---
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
            self::$cache['hashes'][$hash] = true;
            Logger::log( sprintf( '[Trace ID: %s] Database Fallback Match: Link Hash found in WP_Query. Added to Cache.', $trace_id ), 'warning', $trace_id );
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
                self::$cache['guids'][sanitize_text_field( $guid )] = true;
                Logger::log( sprintf( '[Trace ID: %s] Database Fallback Match: GUID found in WP_Query. Added to Cache.', $trace_id ), 'warning', $trace_id );
                return true;
            }
        }

        // Tertiary check on the post title itself or original title meta
        if ( ! empty( $title ) ) {
            if ( self::is_semantic_duplicate( $title, '', $trace_id ) ) {
                return true;
            }
        }

        return false;
    }

    /**
     * Performs a semantic/fuzzy title similarity check against recently published posts.
     * Can be used for original titles (pre-rewrite) or AI-rewritten titles (post-rewrite).
     */
    /**
     * Performs a semantic/fuzzy title and content similarity check against recently published posts.
     */
    public static function is_semantic_duplicate( $title, $content = '', $trace_id = '' ) {
        if ( empty( $title ) && empty( $content ) ) {
            return false;
        }

        $start_time = microtime(true);
        Logger::trace($trace_id, 'Duplicate check started', ['title' => $title]);

        $recent_args = [
            'post_type'      => 'post',
            'post_status'    => [ 'publish', 'draft', 'pending', 'private' ],
            'posts_per_page' => 10, // Optimized window for performance
            'orderby'        => 'date',
            'order'          => 'DESC',
            'fields'         => 'ids',
        ];
        
        $recent_query = new \WP_Query( $recent_args );
        $duplicate_found = false;

        if ( $recent_query->have_posts() ) {
            foreach ( $recent_query->posts as $p_id ) {
                // Check title similarity
                $pub_title = get_the_title( $p_id );
                if ( ! empty( $pub_title ) ) {
                    $metrics = self::calculate_title_similarity( $title, $pub_title );
                    
                    // Lowered thresholds for more aggressive detection
                    if ( $metrics['jaccard'] >= 0.35 || $metrics['containment'] >= 0.60 ) {
                        Logger::trace($trace_id, 'Duplicate detected', ['existing_id' => $p_id, 'metrics' => $metrics]);
                        $duplicate_found = true;
                        break;
                    }
                }
                
                // Check content similarity if provided
                if ( ! empty( $content ) ) {
                    $pub_content = get_post_field( 'post_content', $p_id );
                    $content_metrics = self::calculate_title_similarity( $content, $pub_content ); // Reuse similarity logic for simplicity
                    
                    if ( $content_metrics['jaccard'] >= 0.30 ) {
                        Logger::trace($trace_id, 'Duplicate detected', ['existing_id' => $p_id, 'content_metrics' => $content_metrics]);
                        $duplicate_found = true;
                        break;
                    }
                }
            }
        }
        
        $execution_time = microtime(true) - $start_time;
        Logger::trace($trace_id, 'Duplicate check finished', ['found' => $duplicate_found, 'execution_time' => $execution_time]);
        
        return $duplicate_found;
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
     * Generates a unique translation group ID with high collision resistance
     */
    public static function generate_translation_group_id() {
        return 'TG-' . wp_generate_uuid4();
    }

    /**
     * Orchestrates the publication of an article across multiple languages.
     * Centralizes the logic for AI rewriting, image processing, and database insertion.
     * 
     * @param array  $item      Source item data (title, link, content, etc.)
     * @param array  $settings  Plugin settings
     * @param string $api_key   Active Gemini API key
     * @return array            Summary of results [ 'published' => X, 'failed' => Y, 'duplicates' => Z ]
     */
    public static function publish_multilingual_article( $item, $settings, $api_key, $trace_id = '' ) {
        $results = [
            'published' => 0,
            'failed'    => 0,
            'duplicates'=> 0,
            'errors'    => [
                'rss_parse' => 0,
                'freshness' => 0,
                'duplicate' => 0,
                'image'     => 0,
                'gemini'    => 0,
                'translation' => 0,
                'seo'       => 0,
                'database'  => 0,
                'permission' => 0,
                'unknown'   => 0,
            ],
            'error_details' => [], // Add error details here
            'timings'   => [
                'rss_fetch' => 0.0,
                'date_parsing' => 0.0,
                'duplicate_check' => 0.0,
                'ai_rewrite' => 0.0,
                'image_download' => 0.0,
                'image_validation' => 0.0,
                'seo'       => 0.0,
                'database_insert' => 0.0,
                'translation' => 0.0,
            ],
        ];
        
        $is_licensed = License_Manager::is_activated();
        $post_status = isset( $settings['post_status'] ) ? $settings['post_status'] : 'draft';
        $author_id   = isset( $settings['author_id'] ) ? intval( $settings['author_id'] ) : 1;
        
        // 1. Determine target languages based on new UI settings
        $target_langs = [];
        $mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

        if ( $mode === 'multi' && $is_licensed ) {
            // Start with Primary Language
            $target_langs[] = $primary_lang;
            
            // Add secondary languages from the multi-select
            $multi_langs = isset( $settings['target_langs_multi'] ) && is_array( $settings['target_langs_multi'] ) ? $settings['target_langs_multi'] : [];
            foreach ( $multi_langs as $lang ) {
                if ( $lang !== $primary_lang && ! in_array( $lang, $target_langs ) ) {
                    $target_langs[] = $lang;
                }
            }
        } else {
            // Single Language Mode or Free Tier (Free tier only allows one language)
            $target_langs[] = isset( $settings['target_lang_single'] ) ? $settings['target_lang_single'] : 'same';
        }

        // 0. Hard duplicate check (Canonical URL/GUID) before processing any language
        $dup_start = microtime( true );
        $is_dup = self::is_duplicate( $item['link'], $item['guid'], $item['title'], $trace_id );
        $results['timings']['duplicate_check'] += ( microtime( true ) - $dup_start );

        if ( $is_dup ) {
            Logger::log_pipeline_failure([
                'stage'  => 'Duplicate Detection',
                'reason' => 'Rejected: Duplicate item found (Link/GUID match).',
                'file'   => __FILE__,
                'method' => 'publish_multilingual_article()',
                'line'   => __LINE__,
                'trace'  => $trace_id,
                'execution_time' => number_format(( microtime( true ) - $dup_start ), 4)
            ]);
            $results['duplicates']++;
            $results['errors']['duplicate']++;
            $results['error_details'][] = [
                'stage' => 'Duplicate Detection',
                'reason' => 'Duplicate item found (Link/GUID match).'
            ];
            return $results;
        }

        // Generate the central Translation Group ID
        $translation_group_id = self::generate_translation_group_id();
        Logger::log( sprintf( 'Translation Group created: %s', $translation_group_id ), 'success', $trace_id );
        $iteration = 0;

        foreach ( $target_langs as $t_lang ) {
            $iteration++;
            // The first post in the loop is the primary post (Root URL)
            $is_primary_post = ( $iteration === 1 ) ? 'yes' : 'no';

            // 2. Localized AI Rewriting
            $tone = isset( $settings['rewrite_tone'] ) ? $settings['rewrite_tone'] : 'standard';
            
            // Collect existing categories to help AI categorization
            $wp_cats = get_categories( [ 'hide_empty' => false ] );
            $existing_cat_names = [];
            if ( is_array( $wp_cats ) ) {
                foreach ( $wp_cats as $cat ) {
                    $existing_cat_names[] = $cat->name;
                }
            }

            Logger::log( sprintf( 'AI Rewrite Started [Trace: %s] for target: %s', $trace_id, $t_lang ), 'info', $trace_id );

            $ai_start = microtime( true );
            $rewritten = Gemini_Translator::rewrite_article( $item['title'], $item['description'], $item['content'], $api_key, $tone, $existing_cat_names, $t_lang, $trace_id );
            $ai_duration = microtime( true ) - $ai_start;

            if ( $t_lang !== 'same' ) {
                $results['timings']['translation'] += $ai_duration;
            } else {
                $results['timings']['ai_rewrite'] += $ai_duration;
            }

            if ( is_wp_error( $rewritten ) ) {
                $stage_name = ( $t_lang !== 'same' ) ? 'Translation' : 'Gemini Rewrite';
                Logger::log_pipeline_failure([
                    'stage'  => $stage_name,
                    'reason' => $rewritten->get_error_message(),
                    'file'   => __FILE__,
                    'method' => 'process_feed()',
                    'line'   => __LINE__,
                    'trace'  => $trace_id,
                    'execution_time' => number_format($ai_duration, 4)
                ]);
                $results['failed']++;
                $results['errors']['gemini']++;
                $results['error_details'][] = [
                    'stage' => $stage_name,
                    'reason' => $rewritten->get_error_message()
                ];
                continue;
            }

            Logger::log( sprintf( 'AI Rewrite Completed [Trace: %s] for target: %s', $trace_id, $t_lang ), 'success', $trace_id );
            if ( $t_lang !== 'same' ) {
                Logger::log( sprintf( 'Stage [translation] completed successfully for target language: %s', $t_lang ), 'success', $trace_id );
            }

            // 3. Post-AI Validations
            Logger::log( sprintf( 'AI Response for "%s": %s', esc_html( $item['title'] ), wp_json_encode($rewritten) ), 'info', $trace_id );
            if ( isset( $rewritten['is_historical'] ) && $rewritten['is_historical'] === true ) {
                Logger::log_pipeline_failure([
                    'stage'  => 'Freshness Validation',
                    'reason' => 'Article rejected by AI as outdated context.',
                    'file'   => __FILE__,
                    'method' => 'process_feed()',
                    'line'   => __LINE__,
                    'trace'  => $trace_id
                ]);
                $results['failed']++;
                $results['errors']['freshness']++;
                $results['error_details'][] = [
                    'stage' => 'Freshness Validation',
                    'reason' => 'Article rejected by AI as outdated context.'
                ];
                continue;
            }

            $sem_dup_start = microtime( true );
            $is_sem_dup = self::is_semantic_duplicate( $rewritten['title'], $rewritten['summary'], $trace_id );
            $sem_dup_duration = microtime( true ) - $sem_dup_start;
            $results['timings']['duplicate_check'] += $sem_dup_duration;

            if ( $is_sem_dup ) {
                Logger::log_pipeline_failure([
                    'stage'  => 'Duplicate Detection',
                    'reason' => 'Rewritten title matches existing post (Semantic Duplicate).',
                    'file'   => __FILE__,
                    'method' => 'process_feed()',
                    'line'   => __LINE__,
                    'trace'  => $trace_id,
                    'execution_time' => number_format($sem_dup_duration, 4)
                ]);
                $results['duplicates']++;
                $results['errors']['duplicate']++;
                $results['error_details'][] = [
                    'stage' => 'Duplicate Detection',
                    'reason' => 'Rewritten title matches existing post (Semantic Duplicate).'
                ];
                continue;
            }

            // 4. Image Handling Logic
            $img_start = microtime( true );
            $image_url = '';

            // Check Smart Image Engine first
            if ( class_exists( '\\AINAP\\Includes\\Smart_Image_Engine' ) && Smart_Image_Engine::is_enabled( $settings ) ) {
                $smart_url = Smart_Image_Engine::process( $item, $settings );
                if ( ! empty( $smart_url ) ) {
                    $image_url = $smart_url;
                    Logger::log( sprintf( 'Image pipeline [Trace: %s] for "%s": Smart Image Engine selected=%s', $trace_id, $item['title'], $image_url ), 'debug', $trace_id );
                }
            }

            // Fallback to standard RSS image / Scraped OG image if Smart Image Engine did not return a valid candidate
            if ( empty( $image_url ) ) {
                $image_url = ! empty( $item['image'] ) ? $item['image'] : '';
                Logger::log( sprintf( 'Image pipeline [Trace: %s] for "%s": Fallback check, RSS Image=%s', $trace_id, $item['title'], $image_url ), 'debug', $trace_id );

                if ( empty( $image_url ) && ( ! isset( $settings['auto_extract_source_image'] ) || $settings['auto_extract_source_image'] === 'yes' ) ) {
                    $scraped = Rss_Fetcher::scrape_og_image( $item['link'] );
                    if ( ! empty( $scraped ) ) {
                        $image_url = $scraped;
                        Logger::log( sprintf( 'Image pipeline [Trace: %s]: Scraped OG Image=%s', $trace_id, $image_url ), 'debug', $trace_id );
                    }
                }
            }

            $current_post_status = $post_status;
            
            // If image is missing, we decide status and fallback strategy
            if ( empty( $image_url ) ) {
                if ( isset( $settings['draft_if_no_image'] ) && $settings['draft_if_no_image'] === 'yes' ) {
                    $current_post_status = 'draft';
                    Logger::log( sprintf( 'No image found for article "%s", forcing draft status.', esc_html( $item['title'] ) ), 'info', $trace_id );
                } else {
                    $global_fallback = isset( $settings['global_fallback_image'] ) ? trim( $settings['global_fallback_image'] ) : '';
                    $image_url = ! empty( $global_fallback ) ? $global_fallback : Rss_Fetcher::get_smart_fallback_image( $item['title'] );
                    Logger::log( sprintf( 'No image found for article "%s", using fallback image: %s', esc_html( $item['title'] ), $image_url ), 'info', $trace_id );
                }
            }
            
            $results['timings']['image_download'] += ( microtime( true ) - $img_start );

            // 5. Final Publication via DB Insert
            $post_args = [
                'title'             => $rewritten['title'],
                'content'           => $rewritten['summary'],
                'original_title'    => $item['title'],
                'original_url'      => $item['link'],
                'guid'              => $item['guid'] . ($t_lang !== 'same' ? '-' . $t_lang : ''),
                'status'            => $current_post_status,
                'author_id'         => $author_id,
                'categories'        => $rewritten['categories'],
                'tags'              => $rewritten['tags'],
                'image_url'         => $image_url,
                'seo_title'         => isset($rewritten['seo_title']) ? $rewritten['seo_title'] : '',
                'meta_description'  => isset($rewritten['meta_description']) ? $rewritten['meta_description'] : '',
                'focus_keyword'     => isset($rewritten['focus_keyword']) ? $rewritten['focus_keyword'] : '',
                'target_lang'       => $t_lang,
                'translation_group' => $translation_group_id,
                'is_primary'        => $is_primary_post,
                'published_at'      => isset($item['published_at']) ? $item['published_at'] : '',
            ];

            Logger::log( sprintf( 'wp_insert_post started [Trace: %s] for target language %s', $trace_id, $t_lang ), 'info', $trace_id );

            $db_start = microtime( true );
            $post_id = self::publish( $post_args, $trace_id );
            $results['timings']['database_insert'] += ( microtime( true ) - $db_start );

            if ( ! is_wp_error( $post_id ) ) {
                $results['published']++;
                License_Manager::increment_published_count();
                Logger::log( sprintf( 'Publishing Finished [Trace: %s] for article ID: %d', $trace_id, $post_id ), 'success', $trace_id );
            } else {
                $results['failed']++;
                $results['errors']['database']++;
                Logger::log_pipeline_failure([
                    'stage'  => 'wp_insert_post',
                    'reason' => $post_id->get_error_message(),
                    'file'   => __FILE__,
                    'method' => 'publish()',
                    'line'   => __LINE__,
                    'trace'  => $trace_id
                ]);
                $results['error_details'][] = [
                    'stage' => 'wp_insert_post',
                    'reason' => $post_id->get_error_message()
                ];
            }
        }

        return $results;
    }

    /**
     * Insert post into WordPress
     * Returns post ID on success or WP_Error on failure
     */
    public static function publish( $args, $trace_id = '' ) {
        // --- GLOBAL LICENSE AND QUOTA PROTECTION ---
        if ( ! License_Manager::can_publish() ) {
            $license_data = License_Manager::get_license_data();
            $is_trial = strpos( $license_data['type'], 'Trial' ) !== false;
            $msg = $is_trial 
                ? __( 'Publishing failed: Trial limit reached or license expired. Please upgrade your license.', 'ai-news-auto-publisher' )
                : __( 'Publishing failed: License limit reached or license expired. Please upgrade your license.', 'ai-news-auto-publisher' );
            return new WP_Error( 'license_limit_reached', $msg );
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
        $is_primary = isset($args['is_primary']) && $args['is_primary'] === 'yes';
        $slug_base = sanitize_title($args['title']);
        if ($target_lang !== 'same' && ! $is_primary) {
            $slug_base .= '-' . $target_lang;
        }
        $post_data['post_name'] = wp_unique_post_slug( $slug_base, 0, $args['status'], 'post', 0 );

        $post_id = wp_insert_post( $post_data, true );

        if ( is_wp_error( $post_id ) ) {
            return $post_id;
        }

        Logger::log( sprintf( 'Stage [wp_insert_post] completed successfully for Post ID: %d', $post_id ), 'success', $trace_id );

        Logger::trace( $trace_id, sprintf( '%s created (ID: %d, Lang: %s)', $is_primary ? 'Primary Post' : 'Secondary Post', $post_id, $target_lang ) );

        // Increment global license counter
        License_Manager::increment_published_count();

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
        
        // --- NEW MULTILINGUAL ARCHITECTURE METADATA ---
        if ( ! empty( $args['translation_group'] ) ) {
            update_post_meta( $post_id, '_ainap_translation_group', sanitize_text_field( $args['translation_group'] ) );
        }
        if ( ! empty( $args['is_primary'] ) ) {
            update_post_meta( $post_id, '_ainap_is_primary', sanitize_text_field( $args['is_primary'] ) );
        }
        // --- END NEW METADATA ---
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

        Logger::log( sprintf( 'Stage [SEO] completed successfully: On-page tags, titles, metadesc, and focus keywords generated and saved for Post ID: %d', $post_id ), 'success', $trace_id );

        // Image is registered in '_ainap_source_image_url' and handled dynamically via filters.
        // Additionally, if the "Attach RSS Images" (image_fallback) setting is enabled, we download and attach it physically.
        if ( ! empty( $args['image_url'] ) && isset( $settings['image_fallback'] ) && $settings['image_fallback'] === 'yes' ) {
            self::attach_featured_image( $post_id, $args['image_url'], $trace_id );
        }

        return $post_id;
    }

    /**
     * Download image securely using wp_remote_get with Referer hotlink bypass and attach as featured
     */
    public static function attach_featured_image( $post_id, $image_url, $trace_id = '' ) {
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
                // If customized headers download fail, try download_url as a backup
                $temp_file = download_url( $src );
                if ( is_wp_error( $temp_file ) ) {
                    Logger::log_pipeline_failure([
                        'stage'     => 'Image Download',
                        'reason'    => $temp_file->get_error_message(),
                        'image_url' => esc_url($src),
                        'fallback'  => 'No Image Assigned',
                        'file'      => __FILE__,
                        'method'    => 'attach_featured_image()',
                        'line'      => __LINE__,
                        'trace'     => $trace_id
                    ]);
                    return;
                }
                $file_path = $temp_file;
            } else {
                $body = wp_remote_retrieve_body( $response );
                if ( empty( $body ) ) {
                    Logger::log_pipeline_failure([
                        'stage'     => 'Image Download',
                        'reason'    => 'Downloaded featured image body is empty.',
                        'image_url' => esc_url($src),
                        'fallback'  => 'No Image Assigned',
                        'file'      => __FILE__,
                        'method'    => 'attach_featured_image()',
                        'line'      => __LINE__,
                        'trace'     => $trace_id
                    ]);
                    return;
                }

                // Save to a temporary file via standard WordPress uploads directory (secure & clean)
                $upload_dir = wp_upload_dir();
                $file_path = $upload_dir['path'] . '/' . wp_unique_filename( $upload_dir['path'], $filename );
                if ( false === @file_put_contents( $file_path, $body ) ) {
                    Logger::log_pipeline_failure([
                        'stage'     => 'Image Download',
                        'reason'    => 'Failed to write downloaded image data to local file.',
                        'image_url' => esc_url($src),
                        'fallback'  => 'No Image Assigned',
                        'file'      => __FILE__,
                        'method'    => 'attach_featured_image()',
                        'line'      => __LINE__,
                        'trace'     => $trace_id
                    ]);
                    return;
                }
            }

            // Prepare file array for media_handle_sideload
            $file_array = [
                'name'     => $filename,
                'tmp_name' => $file_path,
            ];

            // Safely sideload and register the media attachment
            $attachment_id = media_handle_sideload( $file_array, $post_id, $desc );

            if ( \is_wp_error( $attachment_id ) ) {
                @unlink( $file_path );
                Logger::log_pipeline_failure([
                    'stage'     => 'Media Attach',
                    'reason'    => $attachment_id->get_error_message(),
                    'image_url' => esc_url($src),
                    'fallback'  => 'No Image Assigned',
                    'file'      => __FILE__,
                    'method'    => 'attach_featured_image()',
                    'line'      => __LINE__,
                    'trace'     => $trace_id
                ]);
            } else {
                // Stage 2: Image SEO (Image ALT Tag & Image Title)
                $settings = get_option( 'ainap_settings', [] );
                $seo_alt_enabled   = ! isset( $settings['seo_image_alt'] ) || $settings['seo_image_alt'] === 'yes';
                $seo_title_enabled = ! isset( $settings['seo_image_title'] ) || $settings['seo_image_title'] === 'yes';

                $post_title = get_the_title( $post_id );

                // Save Image ALT Tag if toggle enabled
                if ( $seo_alt_enabled && ! empty( $post_title ) ) {
                    update_post_meta( $attachment_id, '_wp_attachment_image_alt', sanitize_text_field( $post_title ) );
                    Logger::log( sprintf( 'Image ALT tag saved for attachment ID %d: "%s"', $attachment_id, esc_html( $post_title ) ), 'info', $trace_id );
                }

                // Save Image Title if toggle enabled
                if ( $seo_title_enabled && ! empty( $post_title ) ) {
                    wp_update_post( [
                        'ID'         => $attachment_id,
                        'post_title' => sanitize_text_field( $post_title ),
                    ] );
                    Logger::log( sprintf( 'Image Title saved for attachment ID %d: "%s"', $attachment_id, esc_html( $post_title ) ), 'info', $trace_id );
                }

                // Set Featured Image
                set_post_thumbnail( $post_id, $attachment_id );
                Logger::log( sprintf( __( 'Successfully sideloaded and attached Featured Image ID: %d', 'ai-news-auto-publisher' ), $attachment_id ), 'success' );
                Logger::log( sprintf( 'Stage [image download] completed successfully. Attached Image ID: %d', $attachment_id ), 'success', $trace_id );
            }

        } catch ( \Throwable $t ) {
            Logger::log_pipeline_failure([
                'stage'  => 'Image Download Exception',
                'reason' => $t->getMessage(),
                'file'   => __FILE__,
                'method' => 'attach_featured_image()',
                'line'   => __LINE__,
                'trace'  => $trace_id
            ]);
        }
    }
}
