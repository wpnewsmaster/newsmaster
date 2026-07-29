<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Core Plugin Bootstrapper
 * Singleton pattern
 */
class Plugin {
    
    private static $instance = null;
    private $settings_handler = null;
    private $is_prefixing_url = false;
    private $is_filtering_posts = false;
    private $is_filtering_post_link = false;
    private $is_translating_gettext = false;
    public static $http_request_count = 0;
    
    /**
     * Get instance of this class
     */
    public static function get_instance() {
        if ( null === self::$instance ) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    /**
     * Constructor - registers hooks and filters
     */
    private function __construct() {
        // Track and protect all external requests
        add_filter( 'pre_http_request', function( $preempt, $parsed_args, $url ) {
            // Check if we are loading our plugin's admin settings page
            if ( is_admin() && isset( $_GET['page'] ) && $_GET['page'] === 'ai-news-auto-publisher' ) {
                // If it is a force check triggered explicitly by the user, allow it and increment count
                if ( isset( $_GET['force_update_check'] ) ) {
                    self::$http_request_count++;
                    return $preempt;
                }
                // Otherwise block to ensure 0 external requests on page load
                Logger::log( sprintf( 'Blocked external request on page load: %s', $url ), 'warning' );
                return new \WP_Error( 'blocked_on_page_load', 'External requests are strictly disabled during dashboard page load.' );
            }
            
            self::$http_request_count++;
            return $preempt;
        }, 10, 3 );

        // Initialize admin settings dashboard
        if ( is_admin() ) {
            $this->settings_handler = new Admin_Settings();
            add_action( 'add_meta_boxes', [ $this, 'add_source_image_meta_box' ] );
            add_action( 'save_post', [ $this, 'save_source_image_meta' ] );
        }
        
        // Listen to WP-Cron events
        add_action( 'ainap_cron_fetch_news_event', [ $this, 'run_news_publishing_process' ] );
        add_action( 'ainap_cron_process_queue_event', [ Queue_Manager::class, 'process_queue_batch' ] );

        // Listen to external/centralized cron GET requests
        add_action( 'init', [ $this, 'check_external_cron_trigger' ] );

        // Fallback AJAX Cron trigger for users without cPanel system crontab
        add_action( 'wp_ajax_ainap_force_background_cron', [ $this, 'ajax_force_background_cron' ] );
        add_action( 'wp_ajax_nopriv_ainap_force_background_cron', [ $this, 'ajax_force_background_cron' ] );

        // Inject background cron pinger script on front-end and admin panel
        add_action( 'wp_footer', [ $this, 'inject_async_cron_trigger' ] );
        add_action( 'wp_footer', [ $this, 'inject_frontend_language_switcher' ] );
        add_action( 'admin_footer', [ $this, 'inject_async_cron_trigger' ] );

        // AJAX proxy endpoints for CORS bypass on Canvas/PhotoCards
        add_action( 'wp_ajax_ainap_proxy_image', [ $this, 'ajax_proxy_image' ] );
        add_action( 'wp_ajax_nopriv_ainap_proxy_image', [ $this, 'ajax_proxy_image' ] );

        // Filter to use external image URL directly as the Featured Image
        add_filter( 'get_post_metadata', [ $this, 'filter_get_post_metadata_for_thumbnail' ], 10, 4 );
        add_filter( 'wp_get_attachment_image_src', [ $this, 'filter_wp_get_attachment_image_src' ], 10, 4 );
        add_filter( 'wp_get_attachment_url', [ $this, 'filter_wp_get_attachment_url' ], 10, 2 );
        add_filter( 'image_downsize', [ $this, 'filter_image_downsize' ], 10, 3 );
        add_filter( 'post_thumbnail_html', [ $this, 'filter_post_thumbnail_html' ], 10, 5 );
        add_filter( 'post_thumbnail_url', [ $this, 'filter_post_thumbnail_url' ], 10, 2 );
        add_filter( 'has_post_thumbnail', [ $this, 'filter_has_post_thumbnail' ], 10, 3 );
        add_filter( 'get_post', [ $this, 'filter_get_post' ], 10, 2 );
        add_filter( 'wp_get_attachment_metadata', [ $this, 'filter_wp_get_attachment_metadata' ], 10, 2 );
        add_filter( 'get_attached_file', [ $this, 'filter_get_attached_file' ], 10, 2 );
        
        // Add custom hourly intervals or filter schedules if needed (defaults to hourly)
        add_filter( 'cron_schedules', [ $this, 'add_cron_intervals' ] );

        // Ensure it is scheduled at the configured interval dynamically
        $settings = get_option( 'ainap_settings', [] );
        $interval = isset( $settings['cron_interval'] ) && ! empty( $settings['cron_interval'] ) ? $settings['cron_interval'] : 'thirty_minutes';

        if ( function_exists( 'wp_next_scheduled' ) ) {
            $timestamp = wp_next_scheduled( 'ainap_cron_fetch_news_event' );
            if ( $timestamp ) {
                $schedule = wp_get_schedule( 'ainap_cron_fetch_news_event' );
                if ( $interval !== $schedule ) {
                    wp_clear_scheduled_hook( 'ainap_cron_fetch_news_event' );
                    wp_schedule_event( time(), $interval, 'ainap_cron_fetch_news_event' );
                }
            } else {
                wp_schedule_event( time(), $interval, 'ainap_cron_fetch_news_event' );
            }

            if ( ! wp_next_scheduled( 'ainap_cron_process_queue_event' ) ) {
                wp_schedule_event( time(), 'five_minutes', 'ainap_cron_process_queue_event' );
            }
        }

        // Sitemap XML feed & IndexNow verification
        add_action( 'init', [ $this, 'register_xml_news_sitemap' ] );
        add_action( 'init', [ $this, 'register_indexnow_key_verification' ] );

        // Multilingual Architecture Hooks
        add_action( 'init', [ $this, 'register_multilingual_rewrite_rules' ] );
        add_action( 'parse_request', [ $this, 'handle_multilingual_request' ] );
        add_action( 'init', [ $this, 'maybe_flush_rewrites' ], 99 );
        add_filter( 'query_vars', [ $this, 'register_multilingual_query_vars' ] );
        add_filter( 'post_link', [ $this, 'filter_post_link_by_language' ], 10, 2 );
        add_action( 'pre_get_posts', [ $this, 'filter_posts_by_language' ] );
        add_shortcode( 'ainap_language_switcher', [ $this, 'render_language_switcher_shortcode' ] );
        add_action( 'wp_head', [ $this, 'inject_hreflang_tags' ] );
        add_filter( 'the_content', [ $this, 'auto_inject_language_switcher' ] );

        // UI/UX enhancement hooks
        add_filter( 'home_url', [ $this, 'prefix_home_url_with_language' ], 10, 4 );
        add_filter( 'term_link', [ $this, 'prefix_url_with_current_language' ], 10, 3 );
        add_filter( 'get_pagenum_link', [ $this, 'prefix_url_with_current_language' ], 10, 1 );
        add_filter( 'wp_nav_menu_objects', [ $this, 'filter_nav_menu_links' ], 10, 2 );
        add_filter( 'get_search_form', [ $this, 'filter_search_form_language' ], 10, 1 );
        add_filter( 'wp_nav_menu_args', [ $this, 'filter_nav_menu_args_by_language' ], 10, 1 );
        add_filter( 'wp_get_nav_menu_items', [ $this, 'filter_nav_menu_items' ], 10, 3 );
        add_filter( 'get_term', [ $this, 'filter_get_term' ], 10, 2 );
        add_filter( 'get_the_terms', [ $this, 'filter_get_the_terms' ], 10, 3 );
        add_filter( 'widget_title', [ $this, 'filter_widget_title' ], 10, 1 );
        add_filter( 'gettext', [ $this, 'filter_gettext' ], 10, 3 );
        add_filter( 'gettext_with_context', [ $this, 'filter_gettext_with_context' ], 10, 4 );

        // Admin dashboard usability hooks
        add_action( 'restrict_manage_posts', [ $this, 'add_admin_posts_language_filter' ] );
        add_action( 'pre_get_posts', [ $this, 'filter_admin_posts_by_language' ] );
        add_filter( 'manage_post_posts_columns', [ $this, 'add_post_language_column' ] );
        add_action( 'manage_post_posts_custom_column', [ $this, 'display_post_language_column' ], 10, 2 );
        add_filter( 'post_row_actions', [ $this, 'filter_post_row_actions' ], 10, 2 );

        // Auto-ping and Instant Google/IndexNow Indexing
        add_action( 'transition_post_status', [ $this, 'handle_indexing_on_status_transition' ], 10, 3 );
    }

    /**
     * Google News XML sitemap route handler
     */
    public function register_xml_news_sitemap() {
        $settings = get_option( 'ainap_settings', [] );
        if ( isset( $settings['xml_sitemap'] ) && $settings['xml_sitemap'] === 'no' ) {
            return;
        }

        if ( isset( $_GET['ainap_sitemap'] ) || preg_match( '/\/news-sitemap\.xml$/i', $_SERVER['REQUEST_URI'] ) ) {
            header( 'Content-Type: application/xml; charset=utf-8' );
            echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
            echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">' . "\n";

            $posts = get_posts( [
                'post_type'      => 'post',
                'post_status'    => 'publish',
                'posts_per_page' => 500,
            ] );

            foreach ( $posts as $post ) {
                $url = get_permalink( $post->ID );
                $date = get_the_modified_date( 'c', $post->ID );
                $title = esc_html( $post->post_title );
                $lang_code = get_post_meta( $post->ID, '_ainap_post_language', true );
                if ( empty( $lang_code ) || $lang_code === 'same' ) {
                    $lang_code = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
                }

                echo '  <url>' . "\n";
                echo '    <loc>' . esc_url( $url ) . '</loc>' . "\n";
                echo '    <lastmod>' . $date . '</lastmod>' . "\n";
                echo '    <news:news>' . "\n";
                echo '      <news:publication>' . "\n";
                echo '        <news:name>' . esc_html( get_bloginfo( 'name' ) ) . '</news:name>' . "\n";
                echo '        <news:language>' . esc_html( $lang_code ) . '</news:language>' . "\n";
                echo '      </news:publication>' . "\n";
                echo '      <news:publication_date>' . $date . '</news:publication_date>' . "\n";
                echo '      <news:title>' . $title . '</news:title>' . "\n";
                echo '    </news:news>' . "\n";
                echo '  </url>' . "\n";
            }
            echo '</urlset>';
            exit;
        }
    }

    /**
     * IndexNow ownership verification route
     */
    public function register_indexnow_key_verification() {
        $key = get_option( 'ainap_indexnow_key', '' );
        if ( empty( $key ) ) {
            return;
        }

        if ( preg_match( '/\/' . preg_quote( $key, '/' ) . '\.txt$/i', $_SERVER['REQUEST_URI'] ) ) {
            header( 'Content-Type: text/plain; charset=utf-8' );
            echo esc_html( $key );
            exit;
        }
    }

    /**
     * Dispatch instant indexing request when a news article transitions to published
     */
    public function handle_indexing_on_status_transition( $new_status, $old_status, $post ) {
        if ( $new_status === 'publish' && $old_status !== 'publish' && $post->post_type === 'post' ) {
            $is_plugin_post = get_post_meta( $post->ID, '_ainap_source_link_hash', true );
            if ( ! empty( $is_plugin_post ) ) {
                Instant_Indexer::trigger_indexing_for_post( $post->ID );
            }
        }
    }

    /**
     * Add Custom Cron Intervals
     */
    public function add_cron_intervals( $schedules ) {
        $schedules['one_minute'] = [
            'interval' => 60,
            'display'  => esc_html__( 'Every 1 Minute', 'ai-news-auto-publisher' ),
        ];
        $schedules['five_minutes'] = [
            'interval' => 5 * MINUTE_IN_SECONDS,
            'display'  => esc_html__( 'Every 5 Minutes', 'ai-news-auto-publisher' ),
        ];
        $schedules['fifteen_minutes'] = [
            'interval' => 15 * MINUTE_IN_SECONDS,
            'display'  => esc_html__( 'Every 15 Minutes', 'ai-news-auto-publisher' ),
        ];
        $schedules['thirty_minutes'] = [
            'interval' => 30 * MINUTE_IN_SECONDS,
            'display'  => esc_html__( 'Every 30 Minutes', 'ai-news-auto-publisher' ),
        ];
        $schedules['one_hour'] = [
            'interval' => HOUR_IN_SECONDS,
            'display'  => esc_html__( 'Every 1 Hour', 'ai-news-auto-publisher' ),
        ];
        $schedules['two_hours'] = [
            'interval' => 2 * HOUR_IN_SECONDS,
            'display'  => esc_html__( 'Every 2 Hours', 'ai-news-auto-publisher' ),
        ];
        $schedules['daily'] = [
            'interval' => DAY_IN_SECONDS,
            'display'  => esc_html__( 'Every 24 Hours', 'ai-news-auto-publisher' ),
        ];
        return $schedules;
    }

    /**
     * Core Execution pipeline (WP-Cron or Manual trigger)
     * Fetches RSS -> rewrites via Gemini -> publishes posts -> logs results
     */
    public function run_news_publishing_process() {
        @set_time_limit( 300 );
        $trace_id = 'AINAP-' . strtoupper( wp_generate_password( 6, false, false ) );
        $sync_start_time = microtime( true );
        
        // Populate duplicate cache for optimization
        Post_Publisher::populate_duplicate_cache( $trace_id );
        
        Logger::log( sprintf( __( '[Trace ID: %s] Initiating scheduled news publishing process.', 'ai-news-auto-publisher' ), $trace_id ), 'info', $trace_id );
        
        $is_licensed = License_Manager::is_activated();
        if ( ! $is_licensed ) {
            // Check how many free posts were published in the last 24 hours
            $free_published = get_option( 'ainap_free_published_timestamps', [] );
            $now = time();
            // Filter out timestamps older than 24 hours
            $free_published = array_filter( $free_published, function( $timestamp ) use ( $now ) {
                return ( $now - $timestamp ) < 86400;
            } );
            update_option( 'ainap_free_published_timestamps', $free_published );

            if ( count( $free_published ) >= 3 ) {
                Logger::log( __( 'WP-Cron Free Tier Limit: You have reached the limit of 3 published articles per 24 hours on the Free Trial. Please upgrade to a Premium Membership to unlock unlimited auto-publishing.', 'ai-news-auto-publisher' ), 'warning', $trace_id );
                Post_Publisher::destroy_duplicate_cache( $trace_id );
                return false;
            }
            Logger::log( sprintf( __( 'Running on Free Trial Tier. Automated publications in last 24h: %d/3.', 'ai-news-auto-publisher' ), count( $free_published ) ), 'info', $trace_id );
        }

        $settings = get_option( 'ainap_settings', [] );
        $api_key  = isset( $settings['api_key'] ) ? trim( $settings['api_key'] ) : '';
        
        // If API key is empty or a simulated placeholder, attempt to dynamically fetch the active recommended key from the update server
        if ( empty( $api_key ) || strpos( $api_key, 'AIzaSySimulated' ) === 0 || $api_key === '••••••••••••••••' ) {
            $server_url = !empty($settings['update_server']) ? $settings['update_server'] : AINAP_UPDATE_SERVER_URL;
            $plugin_folder = basename( dirname( __FILE__ ) );
            if ( $plugin_folder === 'includes' || $plugin_folder === 'templates' ) {
                $plugin_folder = basename( dirname( dirname( __FILE__ ) ) );
            }
            $update_check_url = rtrim($server_url, '/') . '/api/plugin-update/check?current_version=' . AINAP_VERSION . '&folder=' . urlencode( $plugin_folder );
            $check_response = wp_remote_get( $update_check_url, [ 'timeout' => 8, 'sslverify' => false ] );
            if ( ! is_wp_error( $check_response ) && wp_remote_retrieve_response_code( $check_response ) === 200 ) {
                $body = wp_remote_retrieve_body( $check_response );
                $update_info = json_decode( $body, true );
                if ( is_array( $update_info ) && ! empty( $update_info['recommended_api_key'] ) ) {
                    $api_key = trim( $update_info['recommended_api_key'] );
                    $settings['api_key'] = $api_key;
                    if ( ! empty( $update_info['recommended_model'] ) ) {
                        $settings['gemini_model'] = trim( $update_info['recommended_model'] );
                    }
                    update_option( 'ainap_settings', $settings );
                    Logger::log( __( 'Dynamic fallback to recommended Gemini API Key succeeded.', 'ai-news-auto-publisher' ), 'info', $trace_id );
                }
            }
        }

        // Allow continuing if there are keys in the Key Pool, even if legacy API key is empty
        $healthy_keys = Key_Pool_Manager::get_healthy_keys();
        if ( empty( $api_key ) && empty( $healthy_keys ) ) {
            Logger::log( __( 'Process aborted: Gemini API Key is missing. Configure it in plugin settings.', 'ai-news-auto-publisher' ), 'error', $trace_id );
            Post_Publisher::destroy_duplicate_cache( $trace_id );
            return false;
        }

        $feeds_str = isset( $settings['rss_feeds'] ) ? $settings['rss_feeds'] : '';
        $feeds     = array_filter( array_map( 'trim', explode( "\n", $feeds_str ) ) );
        
        if ( empty( $feeds ) ) {
            Logger::log( __( 'Process aborted: No RSS feed URLs defined.', 'ai-news-auto-publisher' ), 'warning', $trace_id );
            Post_Publisher::destroy_duplicate_cache( $trace_id );
            return false;
        }

        $max_items   = isset( $settings['max_items_run'] ) ? intval( $settings['max_items_run'] ) : 5;
        $post_status = isset( $settings['post_status'] ) ? $settings['post_status'] : 'draft';
        $author_id   = isset( $settings['author_id'] ) ? intval( $settings['author_id'] ) : 1;
        
        // License and Quota Check
        if ( Quota_Manager::is_blocked() ) {
            Logger::log( __( 'Gemini Quota Block Active. Terminating scheduled news publishing process and deferring articles.', 'ai-news-auto-publisher' ), 'warning', $trace_id );
            Post_Publisher::destroy_duplicate_cache( $trace_id );
            return false;
        }
                if ( ! License_Manager::can_publish() ) {
            $remaining = License_Manager::get_remaining_trial_articles();
            if ( $remaining <= 0 ) {
                Logger::log( __( 'Your 3-Day Trial has reached the maximum publishing limit (30 articles). Upgrade your license to continue publishing.', 'ai-news-auto-publisher' ), 'error', $trace_id );
            } else {
                Logger::log( __( 'Insufficient license quota to continue publishing.', 'ai-news-auto-publisher' ), 'error', $trace_id );
            }
            Post_Publisher::destroy_duplicate_cache( $trace_id );
            return false;
        }

        $total_fetched            = 0;
        $total_published          = 0;
        $total_articles_published = 0;
        $total_duplicates         = 0;
        $total_failed             = 0;

        $errors_count = [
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
        ];

        $stage_timings = [
            'rss_fetch'        => 0.0,
            'date_parsing'     => 0.0,
            'duplicate_check'  => 0.0,
            'ai_rewrite'       => 0.0,
            'image_download'   => 0.0,
            'image_validation' => 0.0,
            'seo'              => 0.0,
            'database_insert'  => 0.0,
            'translation'      => 0.0,
        ];
        $stage_max_timings = [
            'rss_fetch'        => 0.0,
            'date_parsing'     => 0.0,
            'duplicate_check'  => 0.0,
            'ai_rewrite'       => 0.0,
            'image_download'   => 0.0,
            'image_validation' => 0.0,
            'seo'              => 0.0,
            'database_insert'  => 0.0,
            'translation'      => 0.0,
        ];

        foreach ( $feeds as $feed_url ) {
            Logger::log( sprintf( __( '[Trace ID: %s] Fetching feed: %s', 'ai-news-auto-publisher' ), $trace_id, esc_url( $feed_url ) ), 'info', $trace_id );
            
            $rss_start = microtime( true );
            $items = Rss_Fetcher::fetch_feed_items( $feed_url, 500, $trace_id );
            $rss_dur = microtime( true ) - $rss_start;

            $stage_timings['rss_fetch'] += $rss_dur;
            if ( $rss_dur > $stage_max_timings['rss_fetch'] ) {
                $stage_max_timings['rss_fetch'] = $rss_dur;
            }
            
            if ( is_wp_error( $items ) ) {
                Logger::log_pipeline_failure([
                    'stage'  => 'RSS Parse',
                    'reason' => $items->get_error_message(),
                    'file'   => __FILE__,
                    'method' => 'cron_worker()',
                    'line'   => __LINE__,
                    'trace'  => $trace_id,
                    'execution_time' => number_format($rss_dur, 4)
                ]);
                $errors_count['rss_parse']++;
                continue;
            }

            if ( is_array( $items ) ) {
                // Sort items to prioritize those with real source/RSS images
                usort( $items, function( $a, $b ) {
                    $a_has = isset( $a['has_real_image'] ) && $a['has_real_image'];
                    $b_has = isset( $b['has_real_image'] ) && $b['has_real_image'];
                    if ( $a_has === $b_has ) {
                        return 0;
                    }
                    return $a_has ? -1 : 1;
                } );
            }

            $total_fetched += count( $items );

            if ( $total_articles_published >= $max_items ) {
                break;
            }

            foreach ( $items as $item ) {
                if ( $total_articles_published >= $max_items ) {
                    break 2;
                }

                if ( Quota_Manager::is_blocked() ) {
                    Logger::log( __( 'Gemini Quota Block Active. Terminating scheduled news publishing process and deferring articles.', 'ai-news-auto-publisher' ), 'warning', $trace_id );
                    break 2;
                }

                // Global License Quota Check (Per Article)
                if ( ! License_Manager::can_publish() ) {
                    Logger::log( __( 'Trial limit reached during process. Stopping.', 'ai-news-auto-publisher' ), 'warning', $trace_id );
                    break 2;
                }

                if ( ! $is_licensed ) {
                    $free_published = get_option( 'ainap_free_published_timestamps', [] );
                    $now = time();
                    $free_published = array_filter( $free_published, function( $timestamp ) use ( $now ) {
                        return ( $now - $timestamp ) < 86400;
                    } );
                    if ( count( $free_published ) >= 3 ) {
                        Logger::log( __( 'WP-Cron Free Tier Limit: Daily limit of 3 articles per 24 hours reached. Skipping remaining feed entries.', 'ai-news-auto-publisher' ), 'warning', $trace_id );
                        break 2;
                    }
                }

                // Generate individual immutable article Trace ID
                $item_trace_id = 'AINAP-' . strtoupper( wp_generate_password( 6, false, false ) );

                Logger::log( sprintf( '[Trace ID: %s] Starting processing pipeline for article: "%s"', $item_trace_id, esc_html($item['title']) ), 'info', $item_trace_id );
                Logger::log( sprintf( '[Trace ID: %s] RSS Fetch Started', $item_trace_id ), 'info', $item_trace_id );
                Logger::log( sprintf( '[Trace ID: %s] RSS Parsed', $item_trace_id ), 'success', $item_trace_id );

                // 1. Unified Date Parsing Metric
                $date_start = microtime( true );
                $published_at = isset( $item['published_at'] ) ? trim( $item['published_at'] ) : '';
                $date_dur = microtime( true ) - $date_start;
                
                $stage_timings['date_parsing'] += $date_dur;
                if ( $date_dur > $stage_max_timings['date_parsing'] ) {
                    $stage_max_timings['date_parsing'] = $date_dur;
                }

                Logger::log( sprintf( '[Trace ID: %s] Publication Date Parsed: "%s"', $item_trace_id, $published_at ), 'info', $item_trace_id );

                // Check duplicate first before sending to Gemini API
                $dup_start = microtime( true );
                $is_dup = Post_Publisher::is_duplicate( $item['link'], $item['guid'], $item['title'], $item_trace_id );
                $dup_dur = microtime( true ) - $dup_start;
                
                $stage_timings['duplicate_check'] += $dup_dur;
                if ( $dup_dur > $stage_max_timings['duplicate_check'] ) {
                    $stage_max_timings['duplicate_check'] = $dup_dur;
                }

                if ( $is_dup ) {
                    $total_duplicates++;
                    $errors_count['duplicate']++;
                    
                    Logger::log( sprintf( 
                        'Feed: %s | Article: "%s" | PubDate: %s | Normalized: %s | Current: %s | Exit Stage: Duplicate Check | Exit Reason: Already published/Duplicate in cache', 
                        esc_url($feed_url),
                        esc_html($item['title']),
                        $published_at,
                        !empty($published_at) ? date('Y-m-d H:i:s', strtotime($published_at)) : 'N/A',
                        date('Y-m-d H:i:s', time())
                    ), 'warning', $item_trace_id );
                    continue;
                }

                // --- MANDATORY FRESHNESS AND SAFETY VALIDATION ---
                Logger::log( sprintf( '[Trace ID: %s] Freshness Validation Started', $item_trace_id ), 'info', $item_trace_id );
                $freshness_hours = isset( $settings['freshness_window_hours'] ) ? intval( $settings['freshness_window_hours'] ) : 24;
                $allowed_window_seconds = $freshness_hours * HOUR_IN_SECONDS;
                
                $skip_freshness = false;
                if ( empty( $published_at ) ) {
                    Logger::log( sprintf( '[Trace ID: %s] Missing Publication Date. Freshness Check Skipped.', $item_trace_id ), 'warning', $item_trace_id );
                    $skip_freshness = true;
                } else {
                    $pub_timestamp = strtotime( $published_at );
                    if ( false === $pub_timestamp || $pub_timestamp <= 0 ) {
                        Logger::log( sprintf( '[Trace ID: %s] Missing Publication Date (Invalid format: "%s"). Freshness Check Skipped.', $item_trace_id, esc_html($published_at) ), 'warning', $item_trace_id );
                        $skip_freshness = true;
                    }
                }

                if ( ! $skip_freshness ) {
                    $current_time = time();
                    $time_diff = $current_time - $pub_timestamp;

                    // Future pubDate checks
                    if ( $time_diff < -300 ) { // More than 5 minutes in the future
                        Logger::log( sprintf( 
                            'Feed: %s | Article: "%s" | PubDate: %s | Normalized: %s | Current: %s | Exit Stage: Freshness Validation | Exit Reason: Future publication date', 
                            esc_url($feed_url),
                            esc_html($item['title']),
                            $published_at,
                            date('Y-m-d H:i:s', $pub_timestamp),
                            date('Y-m-d H:i:s', $current_time)
                        ), 'error', $item_trace_id );
                        $total_failed++;
                        $errors_count['freshness']++;
                        continue;
                    }

                    // Safety validation keywords for time-sensitive information
                    $time_sensitive_keywords = [
                        'president', 'prime minister', 'minister', 'ceo', 'election', 'elections', 'vote', 'votes',
                        'politics', 'political', 'sports', 'football', 'cricket', 'transfer', 'cup', 'versus', 'vs',
                        'score', 'disaster', 'death', 'deaths', 'killed', 'died', 'dead', 'flood', 'earthquake',
                        'storm', 'accident', 'government', 'parliament', 'official', 'officials', 'police', 'court',
                        'judge', 'arrest', 'arrested', 'breaking', 'announcement', 'chief', 'leader', 'leaders',
                        'প্রধানমন্ত্রী', 'রাষ্ট্রপতি', 'মন্ত্রী', 'সিইও', 'নির্বাচন', 'ভোট', 'রাজনীতি', 'খেলা',
                        'ফুটবল', 'ক্রিকেট', 'বদল', 'স্কোর', 'কাপ', 'দুর্যোগ', 'মৃত্যু', 'মারা', 'নিহত', 'বন্যা',
                        'ভূমিকম্প', 'ঝড়', 'দুর্ঘটনা', 'সরকার', 'সংসদ', 'কর্মকর্তা', 'নেতা', 'প্রধান', 'চুক্তি',
                        'গ্রেপ্তার', 'আদালত', 'পুলিশ', 'ব্রেকিং', 'ঘোষণা'
                    ];

                    $text_to_check = strtolower( $item['title'] . ' ' . $item['description'] . ' ' . $item['content'] );
                    $is_time_sensitive = false;
                    foreach ( $time_sensitive_keywords as $keyword ) {
                        if ( strpos( $text_to_check, $keyword ) !== false ) {
                            $is_time_sensitive = true;
                            break;
                        }
                    }

                    if ( $is_time_sensitive ) {
                        // Fix: Increase freshness window tolerance, allow slightly older articles if they are breaking news
                        $max_freshness = $allowed_window_seconds + 3600; // Allow 1 hour extra
                        
                        if ( $time_diff > $max_freshness || $time_diff < -1800 ) {
                            Logger::log( sprintf( 
                                'Feed: %s | Article: "%s" | PubDate: %s | Normalized: %s | Current: %s | Exit Stage: Freshness Validation | Exit Reason: Time-sensitive article exceeds freshness window (%d seconds)', 
                                esc_url($feed_url),
                                esc_html($item['title']),
                                $published_at,
                                date('Y-m-d H:i:s', $pub_timestamp),
                                date('Y-m-d H:i:s', $current_time),
                                $time_diff
                            ), 'error', $item_trace_id );
                            $total_failed++;
                            $errors_count['freshness']++;
                            continue;
                        }
                    }

                    // Ignore every RSS item older than the configured freshness window.
                    if ( $time_diff > $allowed_window_seconds ) {
                        Logger::log( sprintf( 
                            'Feed: %s | Article: "%s" | PubDate: %s | Normalized: %s | Current: %s | Exit Stage: Freshness Validation | Exit Reason: Article is older than configured freshness window (%d seconds)', 
                            esc_url($feed_url),
                            esc_html($item['title']),
                            $published_at,
                            date('Y-m-d H:i:s', $pub_timestamp),
                            date('Y-m-d H:i:s', $current_time),
                            $time_diff
                        ), 'error', $item_trace_id );
                        $total_failed++;
                        $errors_count['freshness']++;
                        continue;
                    }
                }

                Logger::log( sprintf( '[Trace ID: %s] Freshness Passed', $item_trace_id ), 'success', $item_trace_id );

                // --- CANDIDATE FILTERING ---
                $src_content_clean = wp_strip_all_tags( ! empty( $item['content'] ) ? $item['content'] : $item['description'] );
                $src_words_arr = preg_split( '/\s+/u', trim( $src_content_clean ), -1, PREG_SPLIT_NO_EMPTY );
                $src_words = is_array( $src_words_arr ) ? count( $src_words_arr ) : 0;
                if ( $src_words < 20 ) {
                    Logger::log( sprintf( 'Feed: %s | Article: "%s" | Exit Stage: Content Depth Validation | Exit Reason: Source article is too short (%d words).', esc_url($feed_url), esc_html($item['title']), $src_words ), 'warning', $item_trace_id );
                    $total_failed++;
                    continue;
                }
                if ( empty( $item['has_real_image'] ) && empty( $item['image'] ) ) {
                    Logger::log( sprintf( 'Feed: %s | Article: "%s" | Exit Stage: Image Validation | Exit Reason: No valid featured image found in feed.', esc_url($feed_url), esc_html($item['title']) ), 'warning', $item_trace_id );
                    $total_failed++;
                    continue;
                }


                Logger::log( sprintf( __( 'Staging item into local DB queue: "%s"', 'ai-news-auto-publisher' ), esc_html( $item['title'] ) ), 'info', $item_trace_id );

                // 1. Stage raw item into Queue Table
                $queue_id = Queue_Manager::enqueue_item( $item, $feed_url, $item_trace_id );

                // 2. Run Queue Worker to process queued items
                $worker_batch = Queue_Manager::process_queue_batch( 5 );

                $total_published  += isset( $worker_batch['published'] ) ? $worker_batch['published'] : 0;
                $total_duplicates += isset( $worker_batch['duplicates'] ) ? $worker_batch['duplicates'] : 0;
                $total_failed     += isset( $worker_batch['failed'] ) ? $worker_batch['failed'] : 0;
                $total_deferred   = isset( $worker_batch['deferred'] ) ? ( isset( $total_deferred ) ? $total_deferred + $worker_batch['deferred'] : $worker_batch['deferred'] ) : ( isset( $total_deferred ) ? $total_deferred : 0 );

                if ( isset( $worker_batch['deferred'] ) && $worker_batch['deferred'] > 0 ) {
                    Logger::log( sprintf( '[Trace ID: %s] Gemini quota exceeded (429). Item safely held in queue for automatic retry. Pausing feed loop.', $item_trace_id ), 'warning', $trace_id );
                    break 2;
                }
            }
        }

        // Destroy duplicate cache
        Post_Publisher::destroy_duplicate_cache( $trace_id );

        $total_duration = microtime( true ) - $sync_start_time;
        $memory_usage = memory_get_usage( true );
        $peak_memory = memory_get_peak_usage( true );

        // Logging complete performance benchmark profiler
        Logger::log( sprintf( '[Trace ID: %s] === PERFORMANCE BENCHMARK PROFILER ===', $trace_id ), 'info', $trace_id );
        Logger::log( sprintf( '[Trace ID: %s] Peak Memory Usage: %.2f MB | Current Memory: %.2f MB', $trace_id, $peak_memory / 1024 / 1024, $memory_usage / 1024 / 1024 ), 'info', $trace_id );
        foreach ( $stage_timings as $stage => $accumulated ) {
            $avg = ($total_fetched > 0) ? ($accumulated / $total_fetched) : 0;
            Logger::log( sprintf( 
                '[Trace ID: %s] Stage: %s | Avg Execution Time: %.4fs | Peak Execution Time: %.4fs', 
                $trace_id, 
                strtoupper(str_replace('_', ' ', $stage)), 
                $avg, 
                $stage_max_timings[$stage] 
            ), 'info', $trace_id );
        }
        Logger::log( sprintf( '[Trace ID: %s] Total Process Sync Duration: %.4fs', $trace_id, $total_duration ), 'info', $trace_id );

        // Logging complete error categorization summary
        $total_errors_sum = array_sum( $errors_count );
        Logger::log( sprintf( '[Trace ID: %s] === DETAILED ERROR CATEGORIZATION ===', $trace_id ), 'info', $trace_id );
        foreach ( $errors_count as $cat => $count ) {
            $percentage = ($total_errors_sum > 0) ? (($count / $total_errors_sum) * 100) : 0;
            Logger::log( sprintf( 
                '[Trace ID: %s] Error Category: %s | Count: %d | Percentage: %.1f%%', 
                $trace_id, 
                strtoupper($cat), 
                $count, 
                $percentage 
            ), 'info', $trace_id );
        }

        $failed_count = $errors_count['gemini'] + $errors_count['image'] + $errors_count['database'] + (isset($errors_count['google_index']) ? $errors_count['google_index'] : 0);
        $skipped_count = $errors_count['duplicate'] + $errors_count['freshness'];
        $deferred_count = isset($total_deferred) ? $total_deferred : 0;

        $pipeline_summary = "Pipeline Summary\n\n";
        $pipeline_summary .= "Processed:\n" . $total_fetched . "\n\n";
        $pipeline_summary .= "Published:\n" . $total_published . "\n\n";
        $pipeline_summary .= "Failed:\n" . $failed_count . "\n\n";
        $pipeline_summary .= "Skipped:\n" . $skipped_count . "\n\n";
        $pipeline_summary .= "Deferred:\n" . $deferred_count . "\n\n";
        $pipeline_summary .= "Duplicate:\n" . $errors_count['duplicate'] . "\n\n";
        $pipeline_summary .= "Freshness Skip:\n" . $errors_count['freshness'] . "\n\n";
        $pipeline_summary .= "Gemini Failed:\n" . $errors_count['gemini'] . "\n\n";
        $pipeline_summary .= "Image Failed:\n" . $errors_count['image'] . "\n\n";
        $pipeline_summary .= "Database Failed:\n" . $errors_count['database'] . "\n\n";
        
        $google_failed = isset($errors_count['google_index']) ? $errors_count['google_index'] : 0;
        $pipeline_summary .= "Google Index Failed:\n" . $google_failed;

        Logger::log( $pipeline_summary, 'info', $trace_id );

        // Update production metrics with performance data
        $metrics = get_option( 'ainap_production_metrics', [] );
        $metrics['rss_fetch_time_sum'] = (isset($metrics['rss_fetch_time_sum']) ? $metrics['rss_fetch_time_sum'] : 0) + $stage_timings['rss_fetch'];
        $metrics['gemini_time_sum'] = (isset($metrics['gemini_time_sum']) ? $metrics['gemini_time_sum'] : 0) + $stage_timings['ai_rewrite'];
        $metrics['image_time_sum'] = (isset($metrics['image_time_sum']) ? $metrics['image_time_sum'] : 0) + $stage_timings['image_download'];
        $metrics['db_time_sum'] = (isset($metrics['db_time_sum']) ? $metrics['db_time_sum'] : 0) + $stage_timings['database_insert'];
        $metrics['publish_count'] = (isset($metrics['publish_count']) ? $metrics['publish_count'] : 0) + $total_published;
        
        if ($total_published > 0) {
            $metrics['last_success_publish'] = date('Y-m-d H:i:s');
        }
        if ($total_failed > 0) {
            $metrics['last_failed_publish'] = date('Y-m-d H:i:s');
        }
        update_option( 'ainap_production_metrics', $metrics );

        return [
            'fetched'    => $total_fetched,
            'duplicates' => $total_duplicates,
            'published'  => $total_published,
            'failed'     => $total_failed,
        ];
    }

    /**
     * Add original source image URL meta box to the Post Edit sidebar
     */
    public function add_source_image_meta_box() {
        add_meta_box(
            'ainap_source_image_box',
            esc_html__( 'Original Source Image URL', 'ai-news-auto-publisher' ),
            [ $this, 'render_source_image_meta_box' ],
            'post',
            'side',
            'low'
        );
    }

    /**
     * Render original source image URL meta box
     */
    public function render_source_image_meta_box( $post ) {
        $value = get_post_meta( $post->ID, '_ainap_source_image_url', true );
        wp_nonce_field( 'ainap_save_source_image_action', 'ainap_source_image_nonce' );
        ?>
        <div class="ainap-meta-box-container" style="padding: 5px 0;">
            <p style="margin: 0 0 8px 0; font-weight: 500; font-size: 13px; color: #1d2327;">
                <?php esc_html_e( 'Source Image Link:', 'ai-news-auto-publisher' ); ?>
            </p>
            <input type="url" 
                   id="ainap_source_image_url" 
                   name="ainap_source_image_url" 
                   value="<?php echo esc_url( $value ); ?>" 
                   style="width: 100%; font-family: monospace; font-size: 11px; padding: 6px; border: 1px solid #8c8f94; border-radius: 4px; box-shadow: inset 0 1px 2px rgba(0,0,0,.07);" 
                   placeholder="https://example.com/image.jpg" />
            <p class="description" style="margin: 6px 0 10px 0; font-size: 11px; line-height: 1.4; color: #646970;">
                <?php esc_html_e( 'This holds the thumbnail image URL auto-scraped from the original news source.', 'ai-news-auto-publisher' ); ?>
            </p>
            <?php if ( ! empty( $value ) ) : ?>
                <div class="ainap-meta-box-preview" style="background: #f0f0f1; border: 1px solid #c3c4c7; padding: 6px; border-radius: 4px; text-align: center;">
                    <img src="<?php echo esc_url( $value ); ?>" style="max-width: 100%; max-height: 150px; height: auto; display: block; margin: 0 auto; border-radius: 2px;" alt="" />
                </div>
            <?php endif; ?>
        </div>
        <?php
    }

    /**
     * Save original source image URL meta box value
     */
    public function save_source_image_meta( $post_id ) {
        // Prevent revisions and other post types
        if ( wp_is_post_revision( $post_id ) ) {
            return;
        }
        if ( get_post_type( $post_id ) !== 'post' ) {
            return;
        }

        if ( ! isset( $_POST['ainap_source_image_nonce'] ) || ! wp_verify_nonce( $_POST['ainap_source_image_nonce'], 'ainap_save_source_image_action' ) ) {
            return;
        }
        if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) {
            return;
        }
        if ( ! current_user_can( 'edit_post', $post_id ) ) {
            return;
        }
        if ( isset( $_POST['ainap_source_image_url'] ) ) {
            $new_url = esc_url_raw( $_POST['ainap_source_image_url'] );
            update_post_meta( $post_id, '_ainap_source_image_url', $new_url );
            delete_transient( 'ainap_img_proxy_' . $post_id );
        }
    }

    /**
     * Get local CORS-friendly proxy image URL for a post.
     */
    public function get_proxy_image_url( $post_id ) {
        return admin_url( 'admin-ajax.php?action=ainap_proxy_image&post_id=' . $post_id );
    }

    /**
     * Fallback AJAX-triggered cron routine for users without server-level crontabs.
     * Prevents overlapping executions by establishing a lightweight 5-minute transient lock.
     */
    public function ajax_force_background_cron() {
        $last_run = get_transient( 'ainap_cron_lock' );
        if ( $last_run ) {
            wp_send_json_success( [ 'status' => 'locked', 'msg' => 'Lock active. Please wait.' ] );
        }
        
        // Lock for 5 minutes (300 seconds) to prevent server strain
        set_transient( 'ainap_cron_lock', time(), 300 );
        
        // Process news fetching and publishing safely in the background
        $result = $this->run_news_publishing_process();
        
        wp_send_json_success( [ 'status' => 'success', 'result' => $result ] );
    }

    /**
     * Listen for external/central GET requests to trigger publishing process safely.
     * Prevents overlapping executions by establishing a lightweight 5-minute transient lock.
     */
    public function check_external_cron_trigger() {
        if ( isset( $_GET['ainap_cron_trigger'] ) && $_GET['ainap_cron_trigger'] === '1' ) {
            $token = isset( $_GET['token'] ) ? sanitize_text_field( $_GET['token'] ) : '';
            $settings = get_option( 'ainap_settings', [] );
            $saved_token = isset( $settings['cron_token'] ) ? $settings['cron_token'] : '';
            
            if ( empty( $saved_token ) ) {
                $saved_token = wp_generate_password( 24, false );
                $settings['cron_token'] = $saved_token;
                update_option( 'ainap_settings', $settings );
            }
            
            if ( ! empty( $token ) && hash_equals( $saved_token, $token ) ) {
                $last_run = get_transient( 'ainap_cron_lock' );
                if ( $last_run ) {
                    status_header( 200 );
                    echo 'LOCKED: A task was recently executed. Please wait before triggering again.';
                    exit;
                }
                
                // Set transient lock for 5 minutes
                set_transient( 'ainap_cron_lock', time(), 300 );
                
                // Process news publishing securely
                $result = $this->run_news_publishing_process();
                
                status_header( 200 );
                echo 'SUCCESS: News auto-publisher cron trigger processed. Output: ' . wp_json_encode( $result );
                exit;
            } else {
                status_header( 403 );
                echo 'FORBIDDEN: Invalid or missing cron security token.';
                exit;
            }
        }
    }

    /**
     * Inject a non-blocking asynchronous script to trigger publishing automatically.
     * Guarantees 100% background execution without requiring server-side cron configurations.
     */
    public function inject_async_cron_trigger() {
        if ( is_admin() && ( defined( 'DOING_AJAX' ) && DOING_AJAX ) ) {
            return;
        }
        ?>
        <script type="text/javascript">
        (function() {
            if (window.fetch) {
                // Background trigger of WP pseudo-cron
                fetch('<?php echo esc_url_raw( site_url( 'wp-cron.php?doing_wp_cron=' . time() ) ); ?>', { 
                    method: 'POST', 
                    mode: 'no-cors',
                    credentials: 'omit',
                    keepalive: true 
                }).catch(function(){});
                
                // Directly trigger the automated feed publisher 15% of the time on administration panel actions
                <?php if ( is_admin() ) : ?>
                if ( Math.random() < 0.15 ) {
                    fetch('<?php echo esc_url_raw( admin_url( 'admin-ajax.php?action=ainap_force_background_cron' ) ); ?>', { 
                        method: 'POST',
                        keepalive: true 
                    }).catch(function(){});
                }
                <?php endif; ?>
            }
        })();
        </script>
        <?php
    }

    /**
     * Securely proxy external hotlinked images to circumvent CORS restrictions (canvas/PhotoCards) 
     * and bypass hotlink protections. Cache image binaries via transients for speed.
     */
    public function ajax_proxy_image() {
        $post_id = isset( $_GET['post_id'] ) ? intval( $_GET['post_id'] ) : 0;
        if ( ! $post_id ) {
            status_header( 400 );
            wp_die( 'Missing post_id' );
        }

        $image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
        if ( empty( $image_url ) ) {
            status_header( 404 );
            wp_die( 'Image not found' );
        }

        // Clean output buffers to guarantee binary stream purity
        $ob_level = ob_get_level();
        for ( $i = 0; $i < $ob_level; $i++ ) {
            @ob_end_clean();
        }

        // Output correct CORS headers to allow browser's Canvas/PhotoCard loading
        header( 'Access-Control-Allow-Origin: *' );
        header( 'Access-Control-Allow-Methods: GET, OPTIONS' );
        header( 'Access-Control-Allow-Headers: X-Requested-With, Content-Type, Origin' );
        
        if ( $_SERVER['REQUEST_METHOD'] === 'OPTIONS' ) {
            exit;
        }

        // Retrieve from 12-hour transient cache if available
        $transient_key = 'ainap_img_proxy_' . $post_id;
        $cached_data = get_transient( $transient_key );

        if ( $cached_data && is_array( $cached_data ) && isset( $cached_data['body'] ) ) {
            $body = $cached_data['body'];
            $content_type = $cached_data['content_type'];
        } else {
            $response = wp_remote_get( $image_url, [
                'timeout' => 15,
                'sslverify' => false,
                'headers' => [
                    'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                    'Referer' => parse_url( $image_url, PHP_URL_HOST )
                ]
            ] );

            if ( is_wp_error( $response ) ) {
                // Fallback to curl
                if ( function_exists( 'curl_init' ) ) {
                    $ch = curl_init();
                    curl_setopt( $ch, CURLOPT_URL, $image_url );
                    curl_setopt( $ch, CURLOPT_RETURNTRANSFER, true );
                    curl_setopt( $ch, CURLOPT_SSL_VERIFYPEER, false );
                    curl_setopt( $ch, CURLOPT_TIMEOUT, 15 );
                    curl_setopt( $ch, CURLOPT_USERAGENT, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' );
                    $body = curl_exec( $ch );
                    $content_type = curl_getinfo( $ch, CURLINFO_CONTENT_TYPE );
                    curl_close( $ch );
                } else {
                    $body = @file_get_contents( $image_url );
                    $content_type = 'image/jpeg';
                }
            } else {
                $code = wp_remote_retrieve_response_code( $response );
                if ( 200 === $code ) {
                    $body = wp_remote_retrieve_body( $response );
                    $content_type = wp_remote_retrieve_header( $response, 'content-type' );
                } else {
                    $body = '';
                    $content_type = '';
                }
            }

            if ( ! empty( $body ) ) {
                set_transient( $transient_key, [
                    'body' => $body,
                    'content_type' => $content_type
                ], 12 * HOUR_IN_SECONDS );
            }
        }

        if ( empty( $body ) ) {
            status_header( 404 );
            wp_die( 'Failed to fetch external image data' );
        }

        if ( ! empty( $content_type ) ) {
            header( 'Content-Type: ' . $content_type );
        } else {
            header( 'Content-Type: image/jpeg' );
        }
        header( 'Cache-Control: public, max-age=86400' ); // 24-hour client cache
        echo $body;
        exit;
    }

    /**
     * Filter post metadata to return a dummy ID for '_thumbnail_id' when an external source image URL is present.
     * Also handles dynamic metadata for our dummy attachments (such as _wp_attachment_metadata and _wp_attached_file)
     * so that themes/plugins like PhotoCard or slider plugins can retrieve dimensions and file paths directly.
     */
    public function filter_get_post_metadata_for_thumbnail( $value, $object_id, $meta_key, $single ) {
        if ( is_object( $object_id ) ) {
            if ( isset( $object_id->ID ) ) {
                $object_id = $object_id->ID;
            } else {
                return $value;
            }
        }
        $object_id = intval( $object_id );

        if ( '_thumbnail_id' === $meta_key ) {
            global $wpdb;
            $real_thumbnail_id = $wpdb->get_var( $wpdb->prepare(
                "SELECT meta_value FROM $wpdb->postmeta WHERE post_id = %d AND meta_key = '_thumbnail_id'",
                $object_id
            ) );
            if ( ! empty( $real_thumbnail_id ) ) {
                return $real_thumbnail_id;
            }

            $source_image_url = get_post_meta( $object_id, '_ainap_source_image_url', true );
            if ( ! empty( $source_image_url ) ) {
                return 100000000 + $object_id; // Return dynamic dummy attachment ID encoding the post ID
            }
        }

        // Intercept metadata queries on our dynamic dummy attachment IDs!
        if ( $object_id > 100000000 ) {
            $parent_post_id = $object_id - 100000000;
            $source_image_url = get_post_meta( $parent_post_id, '_ainap_source_image_url', true );
            if ( ! empty( $source_image_url ) ) {
                $proxy_url = $this->get_proxy_image_url( $parent_post_id );
                if ( '_wp_attachment_metadata' === $meta_key ) {
                    $meta = [
                        'width' => 1200,
                        'height' => 675,
                        'file' => $proxy_url,
                        'sizes' => [
                            'thumbnail' => [ 'file' => $proxy_url, 'width' => 150, 'height' => 150, 'mime-type' => 'image/jpeg' ],
                            'medium' => [ 'file' => $proxy_url, 'width' => 300, 'height' => 200, 'mime-type' => 'image/jpeg' ],
                            'large' => [ 'file' => $proxy_url, 'width' => 800, 'height' => 600, 'mime-type' => 'image/jpeg' ],
                            'full' => [ 'file' => $proxy_url, 'width' => 1200, 'height' => 675, 'mime-type' => 'image/jpeg' ],
                        ]
                    ];
                    return $single ? $meta : [ $meta ];
                }
                if ( '_wp_attached_file' === $meta_key ) {
                    return $single ? $proxy_url : [ $proxy_url ];
                }
                if ( '_wp_attachment_image_alt' === $meta_key ) {
                    $alt = get_the_title( $parent_post_id );
                    return $single ? $alt : [ $alt ];
                }
            }
        }

        return $value;
    }

    /**
     * Filter get_post to mock a WP_Post object for our dynamic dummy attachment ID.
     * This guarantees that functions expecting a valid attachment post type will succeed seamlessly.
     */
    public function filter_get_post( $_post, $post_id ) {
        if ( is_object( $post_id ) ) {
            if ( isset( $post_id->ID ) ) {
                $post_id = $post_id->ID;
            } else {
                return $_post;
            }
        }
        $post_id = intval( $post_id );
        if ( $post_id > 100000000 ) {
            $parent_post_id = $post_id - 100000000;
            $source_image_url = get_post_meta( $parent_post_id, '_ainap_source_image_url', true );
            if ( ! empty( $source_image_url ) ) {
                $proxy_url = $this->get_proxy_image_url( $parent_post_id );
                $mock = new \stdClass();
                $mock->ID = $post_id;
                $mock->post_author = 1;
                $mock->post_date = current_time( 'mysql' );
                $mock->post_date_gmt = current_time( 'mysql', 1 );
                $mock->post_content = '';
                $mock->post_title = get_the_title( $parent_post_id );
                $mock->post_excerpt = '';
                $mock->post_status = 'inherit';
                $mock->comment_status = 'open';
                $mock->ping_status = 'closed';
                $mock->post_password = '';
                $mock->post_name = 'dynamic-attachment-' . $post_id;
                $mock->to_ping = '';
                $mock->pinged = '';
                $mock->post_modified = current_time( 'mysql' );
                $mock->post_modified_gmt = current_time( 'mysql', 1 );
                $mock->post_content_filtered = '';
                $mock->post_parent = $parent_post_id;
                $mock->guid = $proxy_url;
                $mock->menu_order = 0;
                $mock->post_type = 'attachment';
                $mock->post_mime_type = 'image/jpeg';
                $mock->comment_count = 0;
                $mock->filter = 'raw';
                
                if ( class_exists( '\WP_Post' ) ) {
                    return new \WP_Post( $mock );
                }
                return $mock;
            }
        }
        return $_post;
    }

    /**
     * Filter wp_get_attachment_metadata to provide standard dimensions and sizing arrays dynamically.
     */
    public function filter_wp_get_attachment_metadata( $data, $attachment_id ) {
        $attachment_id = intval( $attachment_id );
        if ( $attachment_id > 100000000 ) {
            $post_id = $attachment_id - 100000000;
            $source_image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
            if ( ! empty( $source_image_url ) ) {
                $proxy_url = $this->get_proxy_image_url( $post_id );
                return [
                    'width' => 1200,
                    'height' => 675,
                    'file' => $proxy_url,
                    'sizes' => [
                        'thumbnail' => [ 'file' => $proxy_url, 'width' => 150, 'height' => 150, 'mime-type' => 'image/jpeg' ],
                        'medium' => [ 'file' => $proxy_url, 'width' => 300, 'height' => 200, 'mime-type' => 'image/jpeg' ],
                        'large' => [ 'file' => $proxy_url, 'width' => 800, 'height' => 600, 'mime-type' => 'image/jpeg' ],
                        'full' => [ 'file' => $proxy_url, 'width' => 1200, 'height' => 675, 'mime-type' => 'image/jpeg' ],
                    ]
                ];
            }
        }
        return $data;
    }

    /**
     * Filter attachment image source to return the local proxy image URL for our dummy ID.
     */
    public function filter_wp_get_attachment_image_src( $image, $attachment_id, $size, $icon ) {
        $attachment_id = intval( $attachment_id );
        if ( $attachment_id > 100000000 ) {
            $post_id = $attachment_id - 100000000;
            $source_image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
            if ( ! empty( $source_image_url ) ) {
                return [ $this->get_proxy_image_url( $post_id ), 1200, 675, false ];
            }
        }
        if ( 99999999 === $attachment_id ) {
            global $post;
            $post_id = is_object( $post ) ? $post->ID : 0;
            if ( $post_id > 0 ) {
                $source_image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
                if ( ! empty( $source_image_url ) ) {
                    return [ $this->get_proxy_image_url( $post_id ), 1200, 675, false ];
                }
            }
        }
        return $image;
    }

    /**
     * Filter attachment URL to support dynamic dummy IDs with our local proxy
     */
    public function filter_wp_get_attachment_url( $url, $attachment_id ) {
        $attachment_id = intval( $attachment_id );
        if ( $attachment_id > 100000000 ) {
            $post_id = $attachment_id - 100000000;
            $source_image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
            if ( ! empty( $source_image_url ) ) {
                return $this->get_proxy_image_url( $post_id );
            }
        }
        if ( 99999999 === $attachment_id ) {
            global $post;
            $post_id = is_object( $post ) ? $post->ID : 0;
            if ( $post_id > 0 ) {
                $source_image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
                if ( ! empty( $source_image_url ) ) {
                    return $this->get_proxy_image_url( $post_id );
                }
            }
        }
        return $url;
    }

    /**
     * Filter image_downsize to bypass DB query and return correct local proxy URL for dummy ID
     */
    public function filter_image_downsize( $downsize, $attachment_id, $size ) {
        $attachment_id = intval( $attachment_id );
        if ( $attachment_id > 100000000 ) {
            $post_id = $attachment_id - 100000000;
            $source_image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
            if ( ! empty( $source_image_url ) ) {
                return [ $this->get_proxy_image_url( $post_id ), 1200, 675, false ];
            }
        }
        if ( 99999999 === $attachment_id ) {
            global $post;
            $post_id = is_object( $post ) ? $post->ID : 0;
            if ( $post_id > 0 ) {
                $source_image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
                if ( ! empty( $source_image_url ) ) {
                    return [ $this->get_proxy_image_url( $post_id ), 1200, 675, false ];
                }
            }
        }
        return $downsize;
    }

    /**
     * Filter post thumbnail HTML to render our local proxy image URL securely with CORS and bypass hotlinking.
     */
    public function filter_post_thumbnail_html( $html, $post_id, $post_thumbnail_id, $size, $attr ) {
        $source_image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
        if ( ! empty( $source_image_url ) ) {
            $title = get_the_title( $post_id );
            $proxy_url = $this->get_proxy_image_url( $post_id );
            return sprintf(
                '<img src="%s" class="wp-post-image ainap-external-thumb" alt="%s" referrerpolicy="no-referrer" style="max-width:100%%; height:auto; object-fit:cover;" />',
                esc_url( $proxy_url ),
                esc_attr( $title )
            );
        }
        return $html;
    }

    /**
     * Filter get_the_post_thumbnail_url to return our local proxy URL.
     */
    public function filter_post_thumbnail_url( $url, $post ) {
        $post_id = is_object( $post ) ? $post->ID : intval( $post );
        if ( $post_id > 0 ) {
            $source_image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
            if ( ! empty( $source_image_url ) ) {
                return $this->get_proxy_image_url( $post_id );
            }
        }
        return $url;
    }

    /**
     * Filter has_post_thumbnail to return true if there is an external source image URL.
     */
    public function filter_has_post_thumbnail( $has_thumbnail, $post, $thumbnail_id ) {
        $post_id = is_object( $post ) ? $post->ID : intval( $post );
        if ( $post_id > 0 ) {
            $source_image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
            if ( ! empty( $source_image_url ) ) {
                return true;
            }
        }
        return $has_thumbnail;
    }

    /**
     * Filter get_attached_file to return our local proxy URL for dynamic dummy attachments.
     */
    public function filter_get_attached_file( $file, $attachment_id ) {
        $attachment_id = intval( $attachment_id );
        if ( $attachment_id > 100000000 ) {
            $post_id = $attachment_id - 100000000;
            $source_image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
            if ( ! empty( $source_image_url ) ) {
                return $this->get_proxy_image_url( $post_id );
            }
        }
        return $file;
    }

    /**
     * Flush rewrite rules if requested via transient
     */
    public function maybe_flush_rewrites() {
        if ( get_transient( 'ainap_flush_rewrites' ) ) {
            delete_transient( 'ainap_flush_rewrites' );
            flush_rewrite_rules();
        }
    }

    /**
     * Register custom rewrite rules for language prefixes
     */
    public function register_multilingual_rewrite_rules() {
        $settings = get_option( 'ainap_settings', [] );
        $mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        
        if ( $mode !== 'multi' ) {
            return;
        }

        add_rewrite_tag( '%ainap_lang%', '([a-z]{2}(-[a-z]{2})?)' );

        $default_langs = ['bn', 'en', 'hi', 'ur', 'ar', 'es', 'fr', 'de', 'it', 'pt', 'id', 'ms', 'vi', 'zh-cn', 'tr', 'ru', 'eu'];
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        $multi_langs = isset( $settings['target_langs_multi'] ) && is_array( $settings['target_langs_multi'] ) ? $settings['target_langs_multi'] : [];
        
        $langs = array_unique( array_merge( $default_langs, [ $primary_lang ], $multi_langs ) );
        
        foreach ( $langs as $lang ) {
            if ( $lang === $primary_lang ) {
                continue; // Primary language doesn't have a prefix on URLs
            }
            // 1. Search archives with page
            add_rewrite_rule( '^' . $lang . '/search/([^/]+)/page/([0-9]+)/?$', 'index.php?s=$matches[1]&paged=$matches[2]&ainap_lang=' . $lang, 'top' );
            // 2. Search archives
            add_rewrite_rule( '^' . $lang . '/search/([^/]+)/?$', 'index.php?s=$matches[1]&ainap_lang=' . $lang, 'top' );

            // 3. Category with page
            add_rewrite_rule( '^' . $lang . '/category/([^/]+)/page/([0-9]+)/?$', 'index.php?category_name=$matches[1]&paged=$matches[2]&ainap_lang=' . $lang, 'top' );
            // 4. Category
            add_rewrite_rule( '^' . $lang . '/category/([^/]+)/?$', 'index.php?category_name=$matches[1]&ainap_lang=' . $lang, 'top' );

            // 5. Tag with page
            add_rewrite_rule( '^' . $lang . '/tag/([^/]+)/page/([0-9]+)/?$', 'index.php?tag=$matches[1]&paged=$matches[2]&ainap_lang=' . $lang, 'top' );
            // 6. Tag
            add_rewrite_rule( '^' . $lang . '/tag/([^/]+)/?$', 'index.php?tag=$matches[1]&ainap_lang=' . $lang, 'top' );

            // 7. Year/Month/Postname (custom permalink structure)
            add_rewrite_rule( '^' . $lang . '/([0-9]{4})/([0-9]{2})/([^/]+)/?$', 'index.php?name=$matches[3]&ainap_lang=' . $lang, 'top' );

            // 8. Numeric structures
            add_rewrite_rule( '^' . $lang . '/archives/([0-9]+)/?$', 'index.php?p=$matches[1]&ainap_lang=' . $lang, 'top' );
            add_rewrite_rule( '^' . $lang . '/([0-9]+)/?$', 'index.php?p=$matches[1]&ainap_lang=' . $lang, 'top' );

            // 9. Homepage with page
            add_rewrite_rule( '^' . $lang . '/page/([0-9]+)/?$', 'index.php?paged=$matches[1]&ainap_lang=' . $lang, 'top' );
            // 10. Homepage for language
            add_rewrite_rule( '^' . $lang . '/?$', 'index.php?ainap_lang=' . $lang, 'top' );

            // 11. Singular post/page with page (for pagination)
            add_rewrite_rule( '^' . $lang . '/([^/]+)/page/([0-9]+)/?$', 'index.php?name=$matches[1]&paged=$matches[2]&ainap_lang=' . $lang, 'top' );
            // 12. Singular post/page
            add_rewrite_rule( '^' . $lang . '/(.+?)/?$', 'index.php?name=$matches[1]&ainap_lang=' . $lang, 'top' );
        }
    }

    /**
     * Handle multilingual requests by detecting and stripping the language prefix
     * This allows the plugin to work with ANY WordPress permalink structure.
     */
    public function handle_multilingual_request( $wp ) {
        $settings = get_option( 'ainap_settings', [] );
        $mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        
        if ( $mode !== 'multi' ) {
            return;
        }

        $request = $wp->request;
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        $target_langs = isset( $settings['target_langs_multi'] ) ? (array)$settings['target_langs_multi'] : [];
        
        $allowed_langs = array_unique( array_merge( [ $primary_lang ], $target_langs ) );

        // Match /en/path/to/post
        if ( preg_match( '/^([a-z]{2}(-[a-z]{2})?)\/(.*)$/i', $request, $matches ) ) {
            $lang = strtolower( $matches[1] );
            $rest = $matches[3];
            
            if ( in_array( $lang, $allowed_langs ) && $lang !== $primary_lang ) {
                $wp->query_vars['ainap_lang'] = $lang;
                $wp->request = $rest;
            }
        } 
        // Match /en/ (homepage for secondary language)
        elseif ( preg_match( '/^([a-z]{2}(-[a-z]{2})?)$/i', $request, $matches ) ) {
            $lang = strtolower( $matches[1] );
            if ( in_array( $lang, $allowed_langs ) && $lang !== $primary_lang ) {
                $wp->query_vars['ainap_lang'] = $lang;
                $wp->request = '';
            }
        }
    }

    /**
     * Helper to get current language of the frontend request reliably
     */
    public function get_current_request_language() {
        $settings = get_option( 'ainap_settings', [] );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        
        if ( is_admin() ) {
            return $primary_lang;
        }

        // Check if ainap_lang query var is set
        global $wp_query;
        if ( isset( $wp_query ) && function_exists( 'get_query_var' ) ) {
            $lang = get_query_var( 'ainap_lang' );
            if ( ! empty( $lang ) ) {
                return $lang;
            }
        }

        // Also check if we can parse the URI directly as fallback
        if ( isset( $_SERVER['REQUEST_URI'] ) ) {
            $request_uri = $_SERVER['REQUEST_URI'];
            // Remove home url subdirectory if present
            $home_path = parse_url( get_option( 'home' ), PHP_URL_PATH );
            if ( $home_path && $home_path !== '/' ) {
                $request_uri = substr( $request_uri, strlen( $home_path ) );
            }
            $request_uri = ltrim( $request_uri, '/' );
            
            if ( preg_match( '/^([a-z]{2}(-[a-z]{2})?)(\/|$)/i', $request_uri, $matches ) ) {
                $lang = strtolower( $matches[1] );
                $target_langs = isset( $settings['target_langs_multi'] ) ? (array)$settings['target_langs_multi'] : [];
                $allowed_langs = array_unique( array_merge( [ $primary_lang ], $target_langs ) );
                if ( in_array( $lang, $allowed_langs ) && $lang !== $primary_lang ) {
                    return $lang;
                }
            }
        }

        return $primary_lang;
    }

    /**
     * Filter post permalinks to include language prefix if necessary and prevent leakage
     */
    public function filter_post_link_by_language( $url, $post ) {
        if ( is_admin() ) {
            return $url;
        }

        if ( $this->is_filtering_post_link ) {
            return $url;
        }

        $post_obj = is_object( $post ) ? $post : get_post( $post );
        if ( ! $post_obj || $post_obj->post_type !== 'post' ) {
            return $url;
        }

        $settings = get_option( 'ainap_settings', [] );
        $mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        
        if ( $mode !== 'multi' ) {
            return $url;
        }

        $current_lang = $this->get_current_request_language();
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

        $post_id = $post_obj->ID;
        $post_lang = get_post_meta( $post_id, '_ainap_post_language', true );
        if ( empty( $post_lang ) || $post_lang === 'same' ) {
            $post_lang = $primary_lang;
        }

        // If the current request language is different from the post's language, 
        // try to find the translation of this post in the current request language!
        if ( $current_lang !== $post_lang ) {
            $group_id = get_post_meta( $post_id, '_ainap_translation_group', true );
            if ( ! empty( $group_id ) ) {
                $this->is_filtering_post_link = true;
                $old_filtering_posts = $this->is_filtering_posts;
                $this->is_filtering_posts = true;

                $translated_posts = get_posts( [
                    'post_type'      => 'post',
                    'posts_per_page' => 1,
                    'fields'         => 'ids',
                    'meta_query'     => [
                        [
                            'key'   => '_ainap_translation_group',
                            'value' => $group_id,
                        ],
                        [
                            'key'   => '_ainap_post_language',
                            'value' => $current_lang,
                        ],
                    ],
                ] );
                if ( ! empty( $translated_posts ) ) {
                    // We found the translation! Use its permalink instead
                    $translated_id = $translated_posts[0];
                    $url = get_permalink( $translated_id );
                    $post_lang = $current_lang;
                }

                $this->is_filtering_posts = $old_filtering_posts;
                $this->is_filtering_post_link = false;
            }
        }

        // Now, format the URL with the language prefix if it's a secondary language
        if ( $post_lang === $primary_lang ) {
            return $url;
        }

        // Secondary language: Add prefix to the relative path
        $home_url = home_url( '/' );
        $relative_path = str_replace( $home_url, '', $url );
        $relative_path = ltrim( $relative_path, '/' );

        // If the relative path already starts with the language prefix, don't duplicate it
        if ( preg_match( '/^' . preg_quote( $post_lang, '/' ) . '(\/|$)/i', $relative_path ) ) {
            return $url;
        }

        return user_trailingslashit( $home_url . $post_lang . '/' . $relative_path );
    }

    /**
     * Register custom query variable for language detection on frontend
     */
    public function register_multilingual_query_vars( $vars ) {
        $vars[] = 'ainap_lang';
        return $vars;
    }

    /**
     * Filter posts by language on the homepage and other archives
     */
    public function filter_posts_by_language( $query ) {
        if ( is_admin() ) {
            return;
        }

        if ( $this->is_filtering_posts ) {
            return;
        }

        $settings = get_option( 'ainap_settings', [] );
        $lang_mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        if ( $lang_mode !== 'multi' ) {
            return;
        }

        // We only want to filter post queries
        $post_types = $query->get( 'post_type' );
        if ( ! empty( $post_types ) ) {
            if ( is_array( $post_types ) ) {
                if ( ! in_array( 'post', $post_types ) ) {
                    return;
                }
            } elseif ( $post_types !== 'post' ) {
                return;
            }
        }

        $current_lang = $this->get_current_request_language();
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

        $meta_query = $query->get( 'meta_query' );
        if ( ! is_array( $meta_query ) ) {
            $meta_query = [];
        }

        // Remove any existing _ainap_post_language filters from the query to prevent conflicts
        foreach ( $meta_query as $key => $sub_query ) {
            if ( is_array( $sub_query ) ) {
                if ( isset( $sub_query['key'] ) && $sub_query['key'] === '_ainap_post_language' ) {
                    unset( $meta_query[$key] );
                }
                if ( isset( $sub_query['relation'] ) ) {
                    foreach ( $sub_query as $sub_key => $nested ) {
                        if ( is_array( $nested ) && isset( $nested['key'] ) && $nested['key'] === '_ainap_post_language' ) {
                            unset( $meta_query[$key][$sub_key] );
                        }
                    }
                }
            }
        }

        if ( $current_lang === $primary_lang ) {
            // Default Root URL or Primary Lang: Show posts matching Primary Language OR legacy posts without language meta
            $meta_query[] = [
                'relation' => 'OR',
                [
                    'key'     => '_ainap_post_language',
                    'value'   => $primary_lang,
                    'compare' => '='
                ],
                [
                    'key'     => '_ainap_post_language',
                    'compare' => 'NOT EXISTS'
                ],
                [
                    'key'     => '_ainap_post_language',
                    'value'   => 'same',
                    'compare' => '='
                ]
            ];
        } else {
            // Show posts for the specific language prefix /xx/
            $meta_query[] = [
                'key'     => '_ainap_post_language',
                'value'   => sanitize_text_field( $current_lang ),
                'compare' => '='
            ];
        }

        $query->set( 'meta_query', $meta_query );

        // Resolve singular post or page translation request dynamically
        $current_lang_var = get_query_var( 'ainap_lang' );
        if ( ! empty( $current_lang_var ) && ( $query->is_singular() || $query->get( 'p' ) || $query->get( 'name' ) || $query->get( 'pagename' ) || $query->get( 'page_id' ) ) ) {
            $p = $query->get( 'p' );
            $name = $query->get( 'name' );
            $pagename = $query->get( 'pagename' );
            $page_id = $query->get( 'page_id' );
            $post_id = 0;

            if ( ! empty( $p ) ) {
                $post_id = intval( $p );
            } elseif ( ! empty( $page_id ) ) {
                $post_id = intval( $page_id );
            } elseif ( ! empty( $name ) ) {
                global $wpdb;
                $post_id = $wpdb->get_var( $wpdb->prepare( "SELECT ID FROM $wpdb->posts WHERE post_name = %s AND post_type IN ('post', 'page')", $name ) );
            } elseif ( ! empty( $pagename ) ) {
                global $wpdb;
                $parts = explode( '/', $pagename );
                $slug = end( $parts );
                $post_id = $wpdb->get_var( $wpdb->prepare( "SELECT ID FROM $wpdb->posts WHERE post_name = %s AND post_type = 'page'", $slug ) );
            }

            if ( $post_id ) {
                $post_obj = get_post( $post_id );
                $post_type = $post_obj->post_type;
                $post_lang = get_post_meta( $post_id, '_ainap_post_language', true );
                if ( empty( $post_lang ) ) {
                    $post_lang = $primary_lang;
                }
                if ( $post_lang !== $current_lang_var ) {
                    $group_id = get_post_meta( $post_id, '_ainap_translation_group', true );
                    if ( ! empty( $group_id ) ) {
                        $this->is_filtering_posts = true;
                        $translated_post_ids = get_posts( [
                            'post_type'      => $post_type,
                            'posts_per_page' => 1,
                            'fields'         => 'ids',
                            'meta_query'     => [
                                [
                                    'key'   => '_ainap_translation_group',
                                    'value' => $group_id,
                                ],
                                [
                                    'key'   => '_ainap_post_language',
                                    'value' => $current_lang_var,
                                ],
                            ],
                        ] );
                        $this->is_filtering_posts = false;
                        if ( ! empty( $translated_post_ids ) ) {
                            $translated_post_id = $translated_post_ids[0];
                            if ( $post_type === 'page' ) {
                                if ( ! empty( $page_id ) ) {
                                    $query->set( 'page_id', $translated_post_id );
                                } else {
                                    $translated_post = get_post( $translated_post_id );
                                    $query->set( 'pagename', $translated_post->post_name );
                                    $query->set( 'name', $translated_post->post_name );
                                }
                            } else {
                                if ( ! empty( $p ) ) {
                                    $query->set( 'p', $translated_post_id );
                                } else {
                                    $translated_post = get_post( $translated_post_id );
                                    $query->set( 'name', $translated_post->post_name );
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    /**
     * Automatically inject the language switcher into singular post content
     */
    public function auto_inject_language_switcher( $content ) {
        if ( is_singular() && in_the_loop() && is_main_query() ) {
            $switcher = $this->render_language_switcher_shortcode();
            $content .= $switcher;
        }
        return $content;
    }

    /**
     * Inject a floating language switcher on the frontend if multi-language mode is active
     */
    public function inject_frontend_language_switcher() {
        if ( is_admin() ) return;
        
        $settings = get_option( 'ainap_settings', [] );
        $mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        if ( $mode !== 'multi' ) return;

        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        $target_langs = isset( $settings['target_langs_multi'] ) && is_array( $settings['target_langs_multi'] ) ? $settings['target_langs_multi'] : [];
        $allowed_langs = array_unique( array_merge( [ $primary_lang ], $target_langs ) );
        
        $current_lang = $this->get_current_request_language();

        $lang_names = [
            'bn' => 'বাংলা', 'en' => 'English', 'hi' => 'हिन्दी', 'ur' => 'اردو', 'ar' => 'العربية',
            'es' => 'Español', 'fr' => 'Français', 'de' => 'Deutsch', 'it' => 'Italiano', 'pt' => 'Português',
            'nl' => 'Nederlands', 'ru' => 'Русский', 'tr' => 'Türkçe', 'ja' => '日本語', 'ko' => '한국어',
            'zh-cn' => '简体中文', 'zh-tw' => '繁體中文', 'vi' => 'Tiếng Việt', 'th' => 'ไทย',
            'id' => 'Bahasa Indonesia', 'ms' => 'Bahasa Melayu', 'pl' => 'Polski', 'ro' => 'Română',
            'el' => 'Ελληνικά', 'he' => 'עברית', 'fa' => 'ফারসি', 'sv' => 'Svenska', 'no' => 'Norsk',
            'da' => 'Dansk', 'fi' => 'Suomi', 'cs' => 'Čeština', 'hu' => 'Magyar', 'sk' => 'Slovenčina',
            'sl' => 'Slovenščina', 'hr' => 'Hrvatski', 'sr' => 'Српски', 'bg' => 'Български', 'uk' => 'Українська',
            'lt' => 'Lietuvių', 'lv' => 'Latviešu', 'et' => 'Eesti', 'eu' => 'Euskara'
        ];

        $links = [];
        $is_singular_post = is_singular( 'post' );
        $post_id = $is_singular_post ? get_the_ID() : 0;
        $group_id = $is_singular_post ? get_post_meta( $post_id, '_ainap_translation_group', true ) : '';

        foreach ( $allowed_langs as $lang ) {
            $name = isset( $lang_names[$lang] ) ? $lang_names[$lang] : strtoupper( $lang );
            $is_current = ( $lang === $current_lang );
            $link = '';

            if ( $is_singular_post && ! empty( $group_id ) ) {
                $translated_posts = get_posts( [
                    'post_type'      => 'post',
                    'posts_per_page' => 1,
                    'fields'         => 'ids',
                    'meta_query'     => [
                        [
                            'key'   => '_ainap_translation_group',
                            'value' => $group_id,
                        ],
                        [
                            'key'   => '_ainap_post_language',
                            'value' => $lang,
                        ],
                    ],
                ] );
                if ( ! empty( $translated_posts ) ) {
                    $link = get_permalink( $translated_posts[0] );
                } else {
                    $link = $this->get_translated_url_for_current_request( $lang );
                }
            } else {
                $link = $this->get_translated_url_for_current_request( $lang );
            }

            if ( ! empty( $link ) ) {
                $links[] = [
                    'code'       => $lang,
                    'name'       => $name,
                    'link'       => $link,
                    'is_current' => $is_current
                ];
            }
        }

        if ( count( $links ) <= 1 ) {
            return;
        }

        $current_lang_name = isset($lang_names[$current_lang]) ? $lang_names[$current_lang] : strtoupper($current_lang);
        ?>
        <!-- Premium Language Switcher Injected by WP NewsMaster -->
        <div id="ainap-premium-switcher" class="ainap-switcher-container">
            <!-- Desktop Trigger -->
            <button class="ainap-desktop-trigger" onclick="document.getElementById('ainap-premium-switcher').classList.toggle('is-open'); event.stopPropagation();">
                <span class="ainap-globe-icon">🌐</span>
                <span class="ainap-current-lang"><?php echo esc_html($current_lang_name); ?></span>
                <span class="ainap-arrow-icon">▼</span>
            </button>

            <!-- Desktop Dropdown -->
            <div class="ainap-dropdown-menu">
                <?php foreach ( $links as $item ) : ?>
                    <a href="<?php echo esc_url($item['link']); ?>" class="ainap-dropdown-item <?php echo $item['is_current'] ? 'is-active' : ''; ?>" onclick="ainapShowLoader(event, '<?php echo esc_url($item['link']); ?>')">
                        <span class="ainap-item-name"><?php echo esc_html($item['name']); ?></span>
                        <?php if ($item['is_current']) : ?>
                            <span class="ainap-check-icon">✓</span>
                        <?php endif; ?>
                    </a>
                <?php endforeach; ?>
            </div>

            <!-- Mobile Trigger (only globe) -->
            <button class="ainap-mobile-trigger" onclick="document.getElementById('ainap-mobile-sheet').classList.add('is-open'); event.stopPropagation();">
                <span class="ainap-globe-icon-large">🌐</span>
            </button>
        </div>

        <!-- Mobile Bottom Sheet / Modal -->
        <div id="ainap-mobile-sheet" class="ainap-sheet-overlay" onclick="document.getElementById('ainap-mobile-sheet').classList.remove('is-open');">
            <div class="ainap-sheet-content" onclick="event.stopPropagation();">
                <div class="ainap-sheet-header">
                    <h3><?php echo esc_html__('Select Language', 'ai-news-auto-publisher'); ?></h3>
                    <button class="ainap-sheet-close" onclick="document.getElementById('ainap-mobile-sheet').classList.remove('is-open');">&times;</button>
                </div>
                <div class="ainap-sheet-list">
                    <?php foreach ( $links as $item ) : ?>
                        <a href="<?php echo esc_url($item['link']); ?>" class="ainap-sheet-item <?php echo $item['is_current'] ? 'is-active' : ''; ?>" onclick="ainapShowLoader(event, '<?php echo esc_url($item['link']); ?>')">
                            <span class="ainap-item-name"><?php echo esc_html($item['name']); ?></span>
                            <?php if ($item['is_current']) : ?>
                                <span class="ainap-check-icon">✓</span>
                            <?php endif; ?>
                        </a>
                    <?php endforeach; ?>
                </div>
                <button class="ainap-sheet-cancel-btn" onclick="document.getElementById('ainap-mobile-sheet').classList.remove('is-open');"><?php echo esc_html__('Close', 'ai-news-auto-publisher'); ?></button>
            </div>
        </div>

        <!-- Fullscreen Premium Loader Overlay -->
        <div id="ainap-loader-overlay" class="ainap-loader-hide">
            <div class="ainap-loader-box">
                <div class="ainap-spinner"></div>
                <p><?php echo esc_html__('Loading...', 'ai-news-auto-publisher'); ?></p>
            </div>
        </div>

        <style>
        /* Styles for Premium Language Switcher */
        .ainap-switcher-container {
            position: fixed;
            bottom: 24px;
            right: 24px;
            z-index: 999998;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif;
            font-size: 14px;
        }
        .ainap-desktop-trigger {
            display: flex;
            align-items: center;
            gap: 8px;
            background: #ffffff;
            color: #1e293b;
            border: 1px solid #e2e8f0;
            padding: 8px 16px;
            border-radius: 9999px;
            box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
            cursor: pointer;
            font-weight: 500;
            transition: all 0.2s ease;
            outline: none;
        }
        .ainap-desktop-trigger:hover {
            border-color: #cbd5e1;
            box-shadow: 0 6px 16px rgba(15, 23, 42, 0.12);
            transform: translateY(-1px);
        }
        .ainap-arrow-icon {
            font-size: 10px;
            color: #64748b;
            transition: transform 0.2s ease;
        }
        .ainap-switcher-container.is-open .ainap-arrow-icon {
            transform: rotate(180deg);
        }
        .ainap-dropdown-menu {
            position: absolute;
            bottom: calc(100% + 8px);
            right: 0;
            width: 180px;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 12px;
            box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.12);
            padding: 6px;
            display: flex;
            flex-direction: column;
            gap: 2px;
            opacity: 0;
            visibility: hidden;
            transform: translateY(10px);
            transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .ainap-switcher-container.is-open .ainap-dropdown-menu {
            opacity: 1;
            visibility: visible;
            transform: translateY(0);
        }
        .ainap-dropdown-item {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 8px 12px;
            color: #334155;
            text-decoration: none;
            border-radius: 8px;
            font-weight: 500;
            transition: all 0.15s ease;
        }
        .ainap-dropdown-item:hover {
            background: #f1f5f9;
            color: #0f172a;
        }
        .ainap-dropdown-item.is-active {
            background: #eff6ff;
            color: #2563eb;
            cursor: default;
        }
        .ainap-check-icon {
            color: #2563eb;
            font-weight: bold;
        }
        /* Mobile Trigger */
        .ainap-mobile-trigger {
            display: none;
            align-items: center;
            justify-content: center;
            width: 48px;
            height: 48px;
            background: #2563eb;
            color: #ffffff;
            border: none;
            border-radius: 50%;
            box-shadow: 0 4px 14px rgba(37, 99, 235, 0.4);
            cursor: pointer;
            transition: all 0.2s ease;
            outline: none;
        }
        .ainap-mobile-trigger:hover {
            background: #1d4ed8;
            transform: scale(1.05);
        }
        .ainap-globe-icon-large {
            font-size: 20px;
        }
        /* Bottom Sheet Mobile Overlay */
        .ainap-sheet-overlay {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(15, 23, 42, 0.4);
            backdrop-filter: blur(4px);
            z-index: 999999;
            display: flex;
            align-items: flex-end;
            opacity: 0;
            visibility: hidden;
            transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .ainap-sheet-overlay.is-open {
            opacity: 1;
            visibility: visible;
        }
        .ainap-sheet-content {
            width: 100%;
            background: #ffffff;
            border-radius: 20px 20px 0 0;
            box-shadow: 0 -10px 25px rgba(0, 0, 0, 0.1);
            padding: 24px;
            box-sizing: border-box;
            transform: translateY(100%);
            transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif;
        }
        .ainap-sheet-overlay.is-open .ainap-sheet-content {
            transform: translateY(0);
        }
        .ainap-sheet-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 20px;
            border-bottom: 1px solid #f1f5f9;
            padding-bottom: 12px;
        }
        .ainap-sheet-header h3 {
            margin: 0;
            font-size: 18px;
            font-weight: 700;
            color: #0f172a;
        }
        .ainap-sheet-close {
            background: #f1f5f9;
            border: none;
            color: #64748b;
            font-size: 24px;
            width: 32px;
            height: 32px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: all 0.15s ease;
        }
        .ainap-sheet-close:hover {
            background: #e2e8f0;
            color: #0f172a;
        }
        .ainap-sheet-list {
            display: flex;
            flex-direction: column;
            gap: 8px;
            max-height: 50vh;
            overflow-y: auto;
            margin-bottom: 20px;
        }
        .ainap-sheet-item {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 14px 16px;
            color: #334155;
            text-decoration: none;
            background: #f8fafc;
            border-radius: 12px;
            font-weight: 600;
            font-size: 15px;
            transition: all 0.15s ease;
            box-sizing: border-box;
        }
        .ainap-sheet-item:hover, .ainap-sheet-item:active {
            background: #f1f5f9;
            color: #0f172a;
        }
        .ainap-sheet-item.is-active {
            background: #eff6ff;
            color: #2563eb;
        }
        .ainap-sheet-cancel-btn {
            width: 100%;
            background: #f1f5f9;
            color: #475569;
            border: none;
            padding: 14px;
            border-radius: 12px;
            font-weight: 600;
            font-size: 15px;
            cursor: pointer;
            transition: all 0.15s ease;
        }
        .ainap-sheet-cancel-btn:hover {
            background: #e2e8f0;
            color: #0f172a;
        }

        /* Fullscreen Loader Styles */
        #ainap-loader-overlay {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(255, 255, 255, 0.85);
            backdrop-filter: blur(4px);
            z-index: 9999999;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: opacity 0.25s ease;
        }
        .ainap-loader-hide {
            opacity: 0;
            pointer-events: none;
            visibility: hidden;
        }
        .ainap-loader-show {
            opacity: 1;
            pointer-events: auto;
            visibility: visible;
        }
        .ainap-loader-box {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 16px;
            padding: 24px 40px;
            box-shadow: 0 10px 25px rgba(0,0,0,0.05);
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 16px;
        }
        .ainap-spinner {
            width: 32px;
            height: 32px;
            border: 3px solid #e2e8f0;
            border-top: 3px solid #2563eb;
            border-radius: 50%;
            animation: ainap-spin 0.8s linear infinite;
        }
        .ainap-loader-box p {
            margin: 0;
            font-family: -apple-system, sans-serif;
            font-size: 14px;
            font-weight: 600;
            color: #475569;
        }
        @keyframes ainap-spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }

        /* Responsive Breakpoint (Mobile Viewport < 768px) */
        @media (max-width: 767px) {
            .ainap-desktop-trigger, .ainap-dropdown-menu {
                display: none !important;
            }
            .ainap-mobile-trigger {
                display: flex !important;
            }
            .ainap-switcher-container {
                bottom: 20px;
                right: 20px;
            }
        }
        </style>

        <script>
        // Dismiss desktop dropdown on outside click
        document.addEventListener('click', function(event) {
            var switcher = document.getElementById('ainap-premium-switcher');
            if (switcher && !switcher.contains(event.target)) {
                switcher.classList.remove('is-open');
            }
        });

        // Beautiful smooth loader function
        function ainapShowLoader(event, targetUrl) {
            var currentUrl = window.location.href.split('#')[0];
            var cleanTarget = targetUrl.split('#')[0];
            
            // Only trigger loading animation if we are actually navigating to a new page
            if (currentUrl !== cleanTarget) {
                event.preventDefault();
                
                // Show loader with class
                var loader = document.getElementById('ainap-loader-overlay');
                if (loader) {
                    loader.classList.remove('ainap-loader-hide');
                    loader.classList.add('ainap-loader-show');
                }
                
                // Close any open components
                var switcher = document.getElementById('ainap-premium-switcher');
                if (switcher) switcher.classList.remove('is-open');
                var sheet = document.getElementById('ainap-mobile-sheet');
                if (sheet) sheet.classList.remove('is-open');
                
                // Set timeout for actual navigation to allow smooth transition
                setTimeout(function() {
                    window.location.href = targetUrl;
                }, 150);
            }
        }
        </script>
        <?php
    }

    /**
     * Prefix a URL with current language if it's a secondary language
     */
    public function prefix_url_with_current_language( $url ) {
        if ( is_admin() || empty( $url ) ) {
            return $url;
        }

        if ( $this->is_prefixing_url ) {
            return $url;
        }

        $current_lang = $this->get_current_request_language();
        $settings = get_option( 'ainap_settings', [] );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        
        if ( empty( $current_lang ) || $current_lang === $primary_lang ) {
            return $url;
        }

        $this->is_prefixing_url = true;
        $home_url = home_url();
        $this->is_prefixing_url = false;

        if ( strpos( $url, $home_url ) !== 0 ) {
            return $url;
        }

        $relative_path = str_replace( $home_url, '', $url );
        $relative_path = ltrim( $relative_path, '/' );

        // If it already has the language prefix, don't duplicate
        if ( preg_match( '/^' . preg_quote( $current_lang, '/' ) . '(\/|$)/i', $relative_path ) ) {
            return $url;
        }

        // Avoid prefixing admin, login, content, etc.
        if ( preg_match( '/^(wp-admin|wp-login|wp-content|wp-includes|xmlrpc\.php|wp-cron\.php|wp-json|feed|api|sitemap)/i', $relative_path ) ) {
            return $url;
        }

        return user_trailingslashit( rtrim( $home_url, '/' ) . '/' . $current_lang . '/' . $relative_path );
    }

    /**
     * Smartly prefix home_url with current language if needed
     */
    public function prefix_home_url_with_language( $url, $path, $orig_scheme, $blog_id ) {
        if ( is_admin() ) {
            return $url;
        }

        if ( $this->is_prefixing_url ) {
            return $url;
        }

        // Exclude internal requests
        if ( defined( 'REST_REQUEST' ) && REST_REQUEST ) return $url;
        if ( defined( 'XMLRPC_REQUEST' ) && XMLRPC_REQUEST ) return $url;
        if ( defined( 'DOING_AJAX' ) && DOING_AJAX ) return $url;
        if ( defined( 'DOING_CRON' ) && DOING_CRON ) return $url;

        // Skip certain system endpoints
        if ( ! empty( $path ) ) {
            $clean_path = ltrim( $path, '/' );
            if ( preg_match( '/^(wp-admin|wp-login|wp-content|wp-includes|xmlrpc\.php|wp-cron\.php|wp-json|feed|api|sitemap)/i', $clean_path ) ) {
                return $url;
            }
        }

        $this->is_prefixing_url = true;
        $result = $this->prefix_url_with_current_language( $url );
        $this->is_prefixing_url = false;
        return $result;
    }

    /**
     * Filter navigation menu item links to keep them inside the current language
     */
    public function filter_nav_menu_links( $items, $args ) {
        if ( is_admin() ) {
            return $items;
        }

        $current_lang = $this->get_current_request_language();
        $settings = get_option( 'ainap_settings', [] );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

        if ( empty( $current_lang ) || $current_lang === $primary_lang ) {
            return $items;
        }

        foreach ( $items as $item ) {
            if ( isset( $item->url ) ) {
                $item->url = $this->prefix_url_with_current_language( $item->url );
            }
        }

        return $items;
    }

    /**
     * Update search form action and parameters to preserve language
     */
    public function filter_search_form_language( $form ) {
        $current_lang = $this->get_current_request_language();
        $settings = get_option( 'ainap_settings', [] );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        
        if ( ! empty( $current_lang ) && $current_lang !== $primary_lang ) {
            $prefixed_action = home_url( '/' . $current_lang . '/' );
            $form = preg_replace( '/action=["\'][^"\']*["\']/', 'action="' . esc_url( $prefixed_action ) . '"', $form );
            if ( strpos( $form, 'ainap_lang' ) === false ) {
                $form = str_replace( '</form>', '<input type="hidden" name="ainap_lang" value="' . esc_attr( $current_lang ) . '" /></form>', $form );
            }

            // Dynamically translate placeholders in search form
            if ( preg_match( '/placeholder=["\']([^"\']+)["\']/i', $form, $matches ) ) {
                $placeholder = $matches[1];
                $translated_placeholder = $this->translate_string( $placeholder, $current_lang );
                $form = str_replace( $matches[0], 'placeholder="' . esc_attr( $translated_placeholder ) . '"', $form );
            }

            // Dynamically translate buttons/values in search form
            if ( preg_match( '/value=["\'](Search|খুঁজুন|অনুসন্ধান|Search\s*\.\.\.)["\']/i', $form, $matches ) ) {
                $val = $matches[1];
                $translated_val = $this->translate_string( $val, $current_lang );
                $form = str_replace( $matches[0], 'value="' . esc_attr( $translated_val ) . '"', $form );
            }
        }
        return $form;
    }

    /**
     * Add admin posts language filter dropdown above posts table
     */
    public function add_admin_posts_language_filter() {
        global $typenow;
        if ( $typenow !== 'post' ) {
            return;
        }

        $settings = get_option( 'ainap_settings', [] );
        $mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        if ( $mode !== 'multi' ) {
            return;
        }

        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        $target_langs = isset( $settings['target_langs_multi'] ) && is_array( $settings['target_langs_multi'] ) ? $settings['target_langs_multi'] : [];
        $allowed_langs = array_unique( array_merge( [ $primary_lang ], $target_langs ) );

        $lang_names = [
            'bn' => 'বাংলা (Bangla)', 'en' => 'English', 'hi' => 'हिन्दी (Hindi)', 'ur' => 'اردو (Urdu)', 'ar' => 'العربية (Arabic)',
            'es' => 'Español (Spanish)', 'fr' => 'Français (French)', 'de' => 'Deutsch (German)', 'it' => 'Italiano (Italian)', 'pt' => 'Português (Portuguese)',
            'nl' => 'Nederlands (Dutch)', 'ru' => 'Русский (Russian)', 'tr' => 'Türkçe (Turkish)', 'ja' => '日本語 (Japanese)', 'ko' => '한국어 (Korean)',
            'id' => 'Bahasa Indonesia (Indonesian)', 'eu' => 'Euskara (Basque)'
        ];

        $selected = isset( $_GET['ainap_admin_lang'] ) ? sanitize_text_field( $_GET['ainap_admin_lang'] ) : '';

        echo '<select name="ainap_admin_lang" id="ainap_admin_lang" style="margin-right: 6px; vertical-align: middle;">';
        echo '<option value="">' . esc_html__( 'All Languages', 'ai-news-auto-publisher' ) . '</option>';
        foreach ( $allowed_langs as $lang ) {
            $name = isset( $lang_names[$lang] ) ? $lang_names[$lang] : strtoupper( $lang );
            echo sprintf(
                '<option value="%s" %s>%s</option>',
                esc_attr( $lang ),
                selected( $selected, $lang, false ),
                esc_html( $name )
            );
        }
        echo '</select>';
    }

    /**
     * Filter admin posts query by selected language
     */
    public function filter_admin_posts_by_language( $query ) {
        if ( ! is_admin() ) {
            return;
        }

        global $pagenow;
        if ( $pagenow !== 'edit.php' ) {
            return;
        }

        $post_type = $query->get( 'post_type' );
        if ( $post_type !== 'post' && ! ( empty( $post_type ) && isset( $_GET['post_type'] ) && $_GET['post_type'] === 'post' ) && ! ( empty( $post_type ) && ! isset( $_GET['post_type'] ) ) ) {
            return;
        }

        if ( isset( $_GET['ainap_admin_lang'] ) && ! empty( $_GET['ainap_admin_lang'] ) ) {
            $lang = sanitize_text_field( $_GET['ainap_admin_lang'] );
            $meta_query = $query->get( 'meta_query' );
            if ( ! is_array( $meta_query ) ) {
                $meta_query = [];
            }

            $settings = get_option( 'ainap_settings', [] );
            $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

            if ( $lang === $primary_lang ) {
                $meta_query[] = [
                    'relation' => 'OR',
                    [
                        'key'     => '_ainap_post_language',
                        'value'   => $primary_lang,
                        'compare' => '='
                    ],
                    [
                        'key'     => '_ainap_post_language',
                        'compare' => 'NOT EXISTS'
                    ],
                    [
                        'key'     => '_ainap_post_language',
                        'value'   => 'same',
                        'compare' => '='
                    ]
                ];
            } else {
                $meta_query[] = [
                    'key'     => '_ainap_post_language',
                    'value'   => $lang,
                    'compare' => '='
                ];
            }

            $query->set( 'meta_query', $meta_query );
        }
    }

    /**
     * Add language column in Posts table list
     */
    public function add_post_language_column( $columns ) {
        $settings = get_option( 'ainap_settings', [] );
        $mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        if ( $mode !== 'multi' ) {
            return $columns;
        }

        $columns['ainap_language'] = esc_html__( 'Language', 'ai-news-auto-publisher' );
        return $columns;
    }

    /**
     * Display post language colored badge in post columns
     */
    public function display_post_language_column( $column, $post_id ) {
        if ( $column !== 'ainap_language' ) {
            return;
        }

        $settings = get_option( 'ainap_settings', [] );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        $post_lang = get_post_meta( $post_id, '_ainap_post_language', true );
        
        if ( empty( $post_lang ) || $post_lang === 'same' ) {
            $post_lang = $primary_lang;
        }

        $flags = [
            'bn' => '🇧🇩', 'en' => '🇺🇸', 'hi' => '🇮🇳', 'id' => '🇮🇩', 'es' => '🇪🇸', 'fr' => '🇫🇷',
            'de' => '🇩🇪', 'it' => '🇮🇹', 'pt' => '🇵🇹', 'ru' => '🇷🇺', 'ja' => '🇯🇵', 'zh-cn' => '🇨🇳',
            'ar' => '🇸🇦', 'ur' => '🇵🇰', 'tr' => '🇹🇷', 'eu' => '🇪🇸'
        ];

        $lang_names = [
            'bn' => 'Bangla', 'en' => 'English', 'hi' => 'Hindi', 'ur' => 'Urdu', 'ar' => 'Arabic',
            'es' => 'Spanish', 'fr' => 'French', 'de' => 'German', 'it' => 'Italian', 'pt' => 'Portuguese',
            'nl' => 'Dutch', 'ru' => 'Russian', 'tr' => 'Turkish', 'ja' => 'Japanese', 'ko' => 'Korean',
            'id' => 'Indonesian', 'eu' => 'Basque'
        ];

        $flag = isset( $flags[$post_lang] ) ? $flags[$post_lang] : '🌐';
        $name = isset( $lang_names[$post_lang] ) ? $lang_names[$post_lang] : strtoupper( $post_lang );

        $bg_colors = [
            'bn' => '#e0f2fe; color: #0369a1; border: 1px solid #bae6fd;',
            'en' => '#f0fdf4; color: #15803d; border: 1px solid #bbf7d0;',
            'hi' => '#fff7ed; color: #c2410c; border: 1px solid #ffedd5;',
            'id' => '#fef2f2; color: #b91c1c; border: 1px solid #fee2e2;',
        ];

        $style = isset( $bg_colors[$post_lang] ) ? $bg_colors[$post_lang] : '#f1f5f9; color: #475569; border: 1px solid #e2e8f0;';

        echo sprintf(
            '<span style="display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 12px; font-size: 12px; font-weight: 600; %s">%s %s</span>',
            $style,
            $flag,
            esc_html( $name )
        );
    }

    /**
     * Add elegant custom translation View / Edit actions under post title row actions
     */
    public function filter_post_row_actions( $actions, $post ) {
        if ( $post->post_type !== 'post' ) {
            return $actions;
        }

        $settings = get_option( 'ainap_settings', [] );
        $mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        if ( $mode !== 'multi' ) {
            return $actions;
        }

        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        $post_lang = get_post_meta( $post->ID, '_ainap_post_language', true );
        if ( empty( $post_lang ) || $post_lang === 'same' ) {
            $post_lang = $primary_lang;
        }

        $group_id = get_post_meta( $post->ID, '_ainap_translation_group', true );

        if ( ! empty( $group_id ) ) {
            $linked_posts = get_posts( [
                'post_type'      => 'post',
                'posts_per_page' => -1,
                'fields'         => 'ids',
                'meta_query'     => [
                    [
                        'key'   => '_ainap_translation_group',
                        'value' => $group_id,
                    ],
                ],
            ] );

            foreach ( $linked_posts as $linked_id ) {
                if ( $linked_id === $post->ID ) {
                    continue;
                }
                $lang = get_post_meta( $linked_id, '_ainap_post_language', true );
                if ( empty( $lang ) ) $lang = $primary_lang;

                $lang_names = [
                    'bn' => 'Bangla', 'en' => 'English', 'hi' => 'Hindi', 'id' => 'Indonesian', 'eu' => 'Basque'
                ];
                $lang_name = isset( $lang_names[$lang] ) ? $lang_names[$lang] : strtoupper( $lang );

                $actions['ainap_view_' . $lang] = sprintf(
                    '<a href="%s" target="_blank" style="color: #2563eb;"><span class="dashicons dashicons-visibility" style="font-size: 16px; width: 16px; height: 16px; vertical-align: text-bottom; margin-right: 3px;"></span>View %s</a>',
                    esc_url( get_permalink( $linked_id ) ),
                    esc_html( $lang_name )
                );

                $actions['ainap_edit_' . $lang] = sprintf(
                    '<a href="%s" style="color: #16a34a;"><span class="dashicons dashicons-edit" style="font-size: 16px; width: 16px; height: 16px; vertical-align: text-bottom; margin-right: 3px;"></span>Edit %s</a>',
                    esc_url( get_edit_post_link( $linked_id ) ),
                    esc_html( $lang_name )
                );
            }
        }

        return $actions;
    }

    /**
     * Translates current URL path to a target language prefix
     */
    public function get_translated_url_for_current_request( $target_lang ) {
        $settings = get_option( 'ainap_settings', [] );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        $current_lang = $this->get_current_request_language();

        $request_uri = $_SERVER['REQUEST_URI'];
        $uri_parts = explode( '?', $request_uri );
        $path = $uri_parts[0];
        $query_str = isset( $uri_parts[1] ) ? '?' . $uri_parts[1] : '';

        $home_path = parse_url( home_url(), PHP_URL_PATH );
        if ( $home_path && $home_path !== '/' ) {
            if ( strpos( $path, $home_path ) === 0 ) {
                $path = substr( $path, strlen( $home_path ) );
            }
        }
        $path = ltrim( $path, '/' );

        if ( ! empty( $current_lang ) && $current_lang !== $primary_lang ) {
            if ( preg_match( '/^' . preg_quote( $current_lang, '/' ) . '(\/|$)/i', $path ) ) {
                $path = preg_replace( '/^' . preg_quote( $current_lang, '/' ) . '/i', '', $path );
            }
        }
        $path = ltrim( $path, '/' );

        $home_url = home_url( '/' );
        if ( $target_lang === $primary_lang ) {
            $new_url = $home_url . $path;
        } else {
            $new_url = $home_url . $target_lang . '/' . $path;
        }

        return user_trailingslashit( $new_url ) . $query_str;
    }

    /**
     * Dynamic and fully featured language switcher shortcode/component
     */
    public function render_language_switcher_shortcode() {
        $settings = get_option( 'ainap_settings', [] );
        $mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        
        if ( $mode !== 'multi' ) {
            return '';
        }

        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        $target_langs = isset( $settings['target_langs_multi'] ) && is_array( $settings['target_langs_multi'] ) ? $settings['target_langs_multi'] : [];
        $allowed_langs = array_unique( array_merge( [ $primary_lang ], $target_langs ) );
        
        $current_lang = $this->get_current_request_language();

        $lang_names = [
            'bn' => 'বাংলা', 'en' => 'English', 'hi' => 'हिन्दी', 'ur' => 'اردو', 'ar' => 'العربية',
            'es' => 'Español', 'fr' => 'Français', 'de' => 'Deutsch', 'it' => 'Italiano', 'pt' => 'Português',
            'nl' => 'Nederlands', 'ru' => 'Русский', 'tr' => 'Türkçe', 'ja' => '日本語', 'ko' => '한국어',
            'zh-cn' => '简体中文', 'zh-tw' => '繁體中文', 'vi' => 'Tiếng Việt', 'th' => 'ไทย',
            'id' => 'Bahasa Indonesia', 'ms' => 'Bahasa Melayu', 'pl' => 'Polski', 'ro' => 'Română',
            'el' => 'Ελληνικά', 'he' => 'עברית', 'fa' => 'ফারসি', 'sv' => 'Svenska', 'no' => 'Norsk',
            'da' => 'Dansk', 'fi' => 'Suomi', 'cs' => 'Čeština', 'hu' => 'Magyar', 'sk' => 'Slovenčina',
            'sl' => 'Slovenščina', 'hr' => 'Hrvatski', 'sr' => 'Српски', 'bg' => 'Български', 'uk' => 'Українська',
            'lt' => 'Lietuvių', 'lv' => 'Latviešu', 'et' => 'Eesti', 'eu' => 'Euskara'
        ];

        $links = [];
        $is_singular_post = is_singular( 'post' );
        $post_id = $is_singular_post ? get_the_ID() : 0;
        $group_id = $is_singular_post ? get_post_meta( $post_id, '_ainap_translation_group', true ) : '';

        foreach ( $allowed_langs as $lang ) {
            $name = isset( $lang_names[$lang] ) ? $lang_names[$lang] : strtoupper( $lang );
            $is_current = ( $lang === $current_lang );
            $link = '';

            if ( $is_singular_post && ! empty( $group_id ) ) {
                $translated_posts = get_posts( [
                    'post_type'      => 'post',
                    'posts_per_page' => 1,
                    'fields'         => 'ids',
                    'meta_query'     => [
                        [
                            'key'   => '_ainap_translation_group',
                            'value' => $group_id,
                        ],
                        [
                            'key'   => '_ainap_post_language',
                            'value' => $lang,
                        ],
                    ],
                ] );
                if ( ! empty( $translated_posts ) ) {
                    $link = get_permalink( $translated_posts[0] );
                } else {
                    $link = $this->get_translated_url_for_current_request( $lang );
                }
            } else {
                $link = $this->get_translated_url_for_current_request( $lang );
            }

            if ( ! empty( $link ) ) {
                $links[] = [
                    'code'       => $lang,
                    'name'       => $name,
                    'link'       => $link,
                    'is_current' => $is_current
                ];
            }
        }

        if ( count( $links ) <= 1 ) {
            return '';
        }

        $output = '<div class="ainap-language-switcher" style="display: flex; gap: 8px; align-items: center; justify-content: center; margin: 20px 0; flex-wrap: wrap; font-family: -apple-system, BlinkMacSystemFont, sans-serif;">';
        foreach ( $links as $item ) {
            $style = "text-decoration: none; padding: 6px 16px; border-radius: 9999px; font-size: 13px; font-weight: 600; transition: all 0.2s ease; display: inline-flex; align-items: center; justify-content: center; border: 1px solid #e2e8f0; box-shadow: 0 1px 2px rgba(0,0,0,0.05);";
            if ( $item['is_current'] ) {
                $style .= " background: #2563eb; color: #ffffff; border-color: #2563eb; cursor: default;";
            } else {
                $style .= " background: #ffffff; color: #475569;";
            }
            
            $output .= sprintf( 
                '<a href="%s" style="%s" class="%s" onclick="ainapShowLoader(event, \'%s\')">%s</a>', 
                esc_url( $item['link'] ), 
                $style,
                $item['is_current'] ? 'active is-active' : '',
                esc_url( $item['link'] ),
                esc_html( $item['name'] ) 
            );
        }
        $output .= '</div>';

        return $output;
    }

    /**
     * Inject SEO hreflang tags in document head for linked posts
     */
    public function inject_hreflang_tags() {
        if ( ! is_singular( 'post' ) ) {
            if ( is_home() || is_front_page() ) {
                $settings = get_option( 'ainap_settings', [] );
                if ( isset( $settings['translation_mode'] ) && $settings['translation_mode'] === 'multi' ) {
                    $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
                    $target_langs = isset( $settings['target_langs_multi'] ) && is_array( $settings['target_langs_multi'] ) ? $settings['target_langs_multi'] : [];
                    
                    $home_url = home_url( '/' );
                    echo '<link rel="alternate" hreflang="' . esc_attr( $primary_lang ) . '" href="' . esc_url( $home_url ) . '" />' . "\n";
                    
                    foreach ( $target_langs as $lang ) {
                        if ( $lang !== $primary_lang ) {
                            echo '<link rel="alternate" hreflang="' . esc_attr( $lang ) . '" href="' . esc_url( $home_url . $lang . '/' ) . '" />' . "\n";
                        }
                    }
                    
                    echo '<link rel="alternate" hreflang="x-default" href="' . esc_url( $home_url ) . '" />' . "\n";
                }
            }
            return;
        }

        $post_id = get_the_ID();
        $group_id = get_post_meta( $post_id, '_ainap_translation_group', true );
        
        if ( empty( $group_id ) ) {
            return;
        }

        $linked_posts = new \WP_Query( [
            'post_type'      => 'post',
            'post_status'    => 'publish',
            'posts_per_page' => -1,
            'meta_query'     => [
                [
                    'key'   => '_ainap_translation_group',
                    'value' => $group_id,
                ]
            ],
            'fields'         => 'ids'
        ] );

        if ( ! $linked_posts->have_posts() || count( $linked_posts->posts ) < 2 ) {
            return;
        }

        foreach ( $linked_posts->posts as $linked_id ) {
            $lang_code = get_post_meta( $linked_id, '_ainap_post_language', true );
            if ( ! empty( $lang_code ) && $lang_code !== 'same' ) {
                echo '<link rel="alternate" hreflang="' . esc_attr( $lang_code ) . '" href="' . esc_url( get_permalink( $linked_id ) ) . '" />' . "\n";
            }
        }
        
        foreach ( $linked_posts->posts as $linked_id ) {
            $is_primary = get_post_meta( $linked_id, '_ainap_is_primary', true );
            if ( $is_primary === 'yes' ) {
                echo '<link rel="alternate" hreflang="x-default" href="' . esc_url( get_permalink( $linked_id ) ) . '" />' . "\n";
                break;
            }
        }
    }

    /**
     * Get translated menu if it already exists
     */
    public function get_translated_menu( $menu_id_or_slug, $lang ) {
        $menus = wp_get_nav_menus();
        if ( empty( $menus ) ) {
            return null;
        }

        $lang = strtolower( $lang );
        
        // 1. Try to find a menu with exact name/slug matching the language code (e.g. 'en')
        foreach ( $menus as $menu ) {
            if ( strtolower( $menu->slug ) === $lang || strtolower( $menu->name ) === $lang ) {
                return $menu;
            }
        }

        // Get original menu details if available
        $orig_menu = null;
        if ( ! empty( $menu_id_or_slug ) ) {
            $orig_menu = wp_get_nav_menu_object( $menu_id_or_slug );
        }

        if ( $orig_menu ) {
            $orig_name = strtolower( $orig_menu->name );
            $orig_slug = strtolower( $orig_menu->slug );

            // 2. Try to find a menu with suffix matching the language
            $candidates = [
                $orig_slug . '-' . $lang,
                $orig_slug . '_' . $lang,
                $orig_slug . ' (' . $lang . ')',
                $orig_name . ' - ' . $lang,
                $orig_name . ' (' . $lang . ')',
                $orig_name . ' ' . $lang,
            ];

            foreach ( $menus as $menu ) {
                $menu_slug = strtolower( $menu->slug );
                $menu_name = strtolower( $menu->name );
                foreach ( $candidates as $candidate ) {
                    if ( $menu_slug === $candidate || $menu_name === $candidate ) {
                        return $menu;
                    }
                }
            }
        }

        return null;
    }

    /**
     * Swap the displayed navigation menu if a translated menu exists
     */
    public function filter_nav_menu_args_by_language( $args ) {
        $current_lang = $this->get_current_request_language();
        $settings = get_option( 'ainap_settings', [] );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

        if ( empty( $current_lang ) || $current_lang === $primary_lang ) {
            return $args;
        }

        // Find the menu to use
        $menu_id_or_slug = isset( $args['menu'] ) ? $args['menu'] : '';
        if ( empty( $menu_id_or_slug ) && ! empty( $args['theme_location'] ) ) {
            $locations = get_nav_menu_locations();
            if ( isset( $locations[ $args['theme_location'] ] ) ) {
                $menu_id_or_slug = $locations[ $args['theme_location'] ];
            }
        }

        $translated_menu = $this->get_translated_menu( $menu_id_or_slug, $current_lang );
        if ( $translated_menu ) {
            $args['menu'] = $translated_menu->term_id;
        }

        return $args;
    }

    /**
     * Automatically translate individual menu items on the fly if no translated menu exists
     */
    public function filter_nav_menu_items( $items, $menu, $args ) {
        if ( is_admin() || empty( $items ) ) {
            return $items;
        }

        $current_lang = $this->get_current_request_language();
        $settings = get_option( 'ainap_settings', [] );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

        if ( empty( $current_lang ) || $current_lang === $primary_lang ) {
            return $items;
        }

        // Check if this menu is already a translated menu
        $menu_slug = is_object( $menu ) ? $menu->slug : '';
        if ( ! empty( $menu_slug ) && strpos( strtolower( $menu_slug ), strtolower( $current_lang ) ) !== false ) {
            return $items;
        }

        foreach ( $items as $item ) {
            if ( isset( $item->title ) ) {
                $item->title = $this->translate_string( $item->title, $current_lang );
            }
        }

        return $items;
    }

    /**
     * Automatically translate terms (Category/Tag names) on single term get
     */
    public function filter_get_term( $term, $taxonomy ) {
        static $inside = false;

        if ( $inside ) {
            return $term;
        }

        $inside = true;

        try {
            if ( is_admin() || ! is_object( $term ) ) {
                return $term;
            }

            $current_lang = $this->get_current_request_language();
            $settings = get_option( 'ainap_settings', [] );
            $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

            if ( empty( $current_lang ) || $current_lang === $primary_lang ) {
                return $term;
            }

            if ( isset( $term->name ) ) {
                $term->name = $this->translate_term_name( $term, $current_lang );
            }

            return $term;
        } finally {
            $inside = false;
        }
    }

    /**
     * Automatically translate multiple terms
     */
    public function filter_get_the_terms( $terms, $post_id, $taxonomy ) {
        static $inside = false;

        if ( $inside ) {
            return $terms;
        }

        $inside = true;

        try {
            if ( is_admin() || empty( $terms ) || ! is_array( $terms ) ) {
                return $terms;
            }

            $current_lang = $this->get_current_request_language();
            $settings = get_option( 'ainap_settings', [] );
            $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

            if ( empty( $current_lang ) || $current_lang === $primary_lang ) {
                return $terms;
            }

            foreach ( $terms as $term ) {
                if ( is_object( $term ) && isset( $term->name ) ) {
                    $term->name = $this->translate_term_name( $term, $current_lang );
                }
            }

            return $terms;
        } finally {
            $inside = false;
        }
    }

    /**
     * Resolve existing or dynamic translated name for terms
     */
    public function translate_term_name( $term, $lang ) {
        if ( ! is_object( $term ) ) {
            return '';
        }

        $original_name = $term->name;
        $translated_name = $this->translate_string( $original_name, $lang );
        if ( empty( $translated_name ) || $translated_name === $original_name ) {
            return $original_name;
        }

        // Check if an existing category/tag with this name/slug already exists
        remove_filter( 'get_term', [ $this, 'filter_get_term' ], 10 );
        remove_filter( 'get_the_terms', [ $this, 'filter_get_the_terms' ], 10 );

        $existing_term = get_term_by( 'name', $translated_name, $term->taxonomy );
        if ( ! $existing_term ) {
            $existing_term = get_term_by( 'slug', sanitize_title( $translated_name ), $term->taxonomy );
        }

        add_filter( 'get_term', [ $this, 'filter_get_term' ], 10, 2 );
        add_filter( 'get_the_terms', [ $this, 'filter_get_the_terms' ], 10, 3 );

        if ( $existing_term ) {
            return $existing_term->name;
        }

        return $translated_name;
    }

    /**
     * Translate Widget Titles
     */
    public function filter_widget_title( $title ) {
        if ( is_admin() || empty( $title ) ) {
            return $title;
        }

        $current_lang = $this->get_current_request_language();
        $settings = get_option( 'ainap_settings', [] );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

        if ( empty( $current_lang ) || $current_lang === $primary_lang ) {
            return $title;
        }

        return $this->translate_string( $title, $current_lang );
    }

    /**
     * Hook into WordPress gettext for automatic high-fidelity UI translation
     */
    public function filter_gettext( $translation, $text, $domain ) {
        if ( $domain !== 'wp-newsmaster' ) {
            return $translation;
        }

        if ( is_admin() ) {
            return $translation;
        }

        if ( defined( 'REST_REQUEST' ) && REST_REQUEST ) return $translation;
        if ( defined( 'XMLRPC_REQUEST' ) && XMLRPC_REQUEST ) return $translation;
        if ( defined( 'DOING_AJAX' ) && DOING_AJAX ) return $translation;
        if ( defined( 'DOING_CRON' ) && DOING_CRON ) return $translation;

        $current_lang = $this->get_current_request_language();
        $settings = get_option( 'ainap_settings', [] );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

        if ( empty( $current_lang ) || $current_lang === $primary_lang ) {
            return $translation;
        }

        if ( $this->is_translating_gettext ) {
            return $translation;
        }

        $this->is_translating_gettext = true;

        $string_to_translate = ! empty( $translation ) ? $translation : $text;
        $trimmed = trim( $string_to_translate );

        if ( empty( $trimmed ) || is_numeric( $trimmed ) ) {
            $this->is_translating_gettext = false;
            return $translation;
        }

        // Skip string if it has HTML or placeholder tokens
        if ( preg_match( '/<[^>]+>|%[a-zA-Z]|{/i', $trimmed ) ) {
            $this->is_translating_gettext = false;
            return $translation;
        }

        $translated = $this->translate_string( $trimmed, $current_lang );

        $this->is_translating_gettext = false;
        return $translated;
    }

    /**
     * Hook into WordPress gettext_with_context for automatic UI translation
     */
    public function filter_gettext_with_context( $translation, $text, $context, $domain ) {
        return $this->filter_gettext( $translation, $text, $domain );
    }

    /**
     * Ultimate lightweight dynamic AI translation engine with persistent caching
     */
    public function translate_string( $text, $target_lang ) {
        if ( empty( $text ) || is_numeric( $text ) ) {
            return $text;
        }

        $text = trim( $text );
        if ( strlen( $text ) < 2 ) {
            return $text;
        }

        // Avoid translating image tags or full links
        if ( preg_match( '/<img|http:\/\/|https:\/\//i', $text ) ) {
            return $text;
        }

        // Avoid translating the site name / logo
        $site_name = get_bloginfo( 'name' );
        if ( strcasecmp( $text, $site_name ) === 0 ) {
            return $text;
        }

        $lang_key = strtolower( $target_lang );

        // 1. Static dictionary lookup first for instant performance using Localization class
        $localized = Localization::get_instance()->translate( $text, $lang_key );
        if ( $localized !== $text ) {
            return $localized;
        }
        
        $lower_text = mb_strtolower( $text );
        $localized_lower = Localization::get_instance()->translate( $lower_text, $lang_key );
        if ( $localized_lower !== $lower_text ) {
            return $localized_lower;
        }

        $settings = get_option( 'ainap_settings', [] );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';
        if ( $lang_key === $primary_lang ) {
            return $text;
        }

        // 2. Persistent Transient Cache lookup
        $cache_key = 'ainap_trans_' . md5( $text . '_' . $lang_key );
        $cached = get_transient( $cache_key );
        if ( $cached !== false ) {
            return $cached;
        }

        // Check if API key is present
        $api_key = isset( $settings['api_key'] ) ? trim( $settings['api_key'] ) : '';
        if ( empty( $api_key ) ) {
            return $text;
        }

        // 3. Dynamic API Translation using Model_Registry selected model
        $prompt = "You are a professional translator. Translate the following short text or phrase from the source website language into the target language. Do not add any explanation, extra text, or formatting. Keep the translation natural and contextually appropriate for a news website UI. Do not translate HTML tags or URLs.\nTarget Language: " . $target_lang . "\nText to translate: " . $text;

        $payload = [
            'contents' => [
                [
                    'parts' => [
                        [ 'text' => $prompt ]
                    ]
                ]
            ],
            'generationConfig' => [
                'temperature'      => 0.1,
                'maxOutputTokens'  => 100,
            ]
        ];

        $configured_model = \AINAP\Includes\Gemini_Client::get_model();
        $response = \AINAP\Includes\Gemini_Client::request( $payload, 'ui_translation', $configured_model, 'ui_string_translation', 0 );

        if ( ! \is_wp_error( $response ) && wp_remote_retrieve_response_code( $response ) === 200 ) {
            $body = wp_remote_retrieve_body( $response );
            $data = json_decode( $body, true );
            if ( isset( $data['candidates'][0]['content']['parts'][0]['text'] ) ) {
                $translated_text = trim( $data['candidates'][0]['content']['parts'][0]['text'] );
                $translated_text = preg_replace( '/^["\']|["\']$/', '', $translated_text );
                set_transient( $cache_key, $translated_text, 30 * DAY_IN_SECONDS );
                return $translated_text;
            }
        }

        // On failure, cache temporarily to prevent API rate-limiting
        set_transient( $cache_key, $text, 1 * HOUR_IN_SECONDS );
        return $text;
    }
}
