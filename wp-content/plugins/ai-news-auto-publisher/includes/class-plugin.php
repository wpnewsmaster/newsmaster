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
        // Initialize admin settings dashboard
        if ( is_admin() ) {
            $this->settings_handler = new Admin_Settings();
            add_action( 'add_meta_boxes', [ $this, 'add_source_image_meta_box' ] );
            add_action( 'save_post', [ $this, 'save_source_image_meta' ] );
        }
        
        // Listen to WP-Cron events
        add_action( 'ainap_cron_fetch_news_event', [ $this, 'run_news_publishing_process' ] );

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
        }

        // Sitemap XML feed & IndexNow verification
        add_action( 'init', [ $this, 'register_xml_news_sitemap' ] );
        add_action( 'init', [ $this, 'register_indexnow_key_verification' ] );

        // Multilingual Architecture Hooks
        add_action( 'init', [ $this, 'register_multilingual_rewrite_rules' ] );
        add_action( 'init', [ $this, 'maybe_flush_rewrites' ], 99 );
        add_filter( 'query_vars', [ $this, 'register_multilingual_query_vars' ] );
        add_filter( 'post_link', [ $this, 'filter_post_link_by_language' ], 10, 2 );
        add_action( 'pre_get_posts', [ $this, 'filter_posts_by_language' ] );
        add_shortcode( 'ainap_language_switcher', [ $this, 'render_language_switcher_shortcode' ] );
        add_action( 'wp_head', [ $this, 'inject_hreflang_tags' ] );
        add_filter( 'the_content', [ $this, 'auto_inject_language_switcher' ] );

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
        Logger::log( __( 'Initiating scheduled news publishing process.', 'ai-news-auto-publisher' ), 'info' );
        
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
                Logger::log( __( 'WP-Cron Free Tier Limit: You have reached the limit of 3 published articles per 24 hours on the Free Trial. Please upgrade to a Premium Membership to unlock unlimited auto-publishing.', 'ai-news-auto-publisher' ), 'warning' );
                return false;
            }
            Logger::log( sprintf( __( 'Running on Free Trial Tier. Automated publications in last 24h: %d/3.', 'ai-news-auto-publisher' ), count( $free_published ) ), 'info' );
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
                    Logger::log( __( 'Dynamic fallback to recommended Gemini API Key succeeded.', 'ai-news-auto-publisher' ), 'info' );
                }
            }
        }

        if ( empty( $api_key ) ) {
            Logger::log( __( 'Process aborted: Gemini API Key is missing. Configure it in plugin settings.', 'ai-news-auto-publisher' ), 'error' );
            return false;
        }

        $feeds_str = isset( $settings['rss_feeds'] ) ? $settings['rss_feeds'] : '';
        $feeds     = array_filter( array_map( 'trim', explode( "
", $feeds_str ) ) );
        
        if ( empty( $feeds ) ) {
            Logger::log( __( 'Process aborted: No RSS feed URLs defined.', 'ai-news-auto-publisher' ), 'warning' );
            return false;
        }

        $max_items   = isset( $settings['max_items_run'] ) ? intval( $settings['max_items_run'] ) : 5;
        $post_status = isset( $settings['post_status'] ) ? $settings['post_status'] : 'draft';
        $author_id   = isset( $settings['author_id'] ) ? intval( $settings['author_id'] ) : 1;
        
        // License and Quota Check
        if ( ! License_Manager::can_publish() ) {
            $remaining = License_Manager::get_remaining_trial_articles();
            if ( $remaining <= 0 ) {
                Logger::log( __( 'Your 3-Day Trial has reached the maximum publishing limit (30 articles). Upgrade your license to continue publishing.', 'ai-news-auto-publisher' ), 'error' );
            } else {
                Logger::log( __( 'Insufficient license quota to continue publishing.', 'ai-news-auto-publisher' ), 'error' );
            }
            return false;
        }

        $total_fetched            = 0;
        $total_published          = 0;
        $total_articles_published = 0;
        $total_duplicates         = 0;
        $total_failed             = 0;

        foreach ( $feeds as $feed_url ) {
            Logger::log( sprintf( __( 'Fetching feed: %s', 'ai-news-auto-publisher' ), esc_url( $feed_url ) ), 'info' );
            
            // Fetch as many items as possible from the feed to ensure we can satisfy the Max Items requirement even with duplicates
            $items = Rss_Fetcher::fetch_feed_items( $feed_url, 500 );
            
            if ( is_wp_error( $items ) ) {
                Logger::log( sprintf( __( 'Failed to fetch RSS: %s', 'ai-news-auto-publisher' ), $items->get_error_message() ), 'error' );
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
                
                // We no longer slice here! We will continue processing until we reach the $max_items limit of NEW articles.
            }

            $total_fetched += count( $items );

            // Global check: Have we already reached the requested maximum number of NEW articles for this process?
            if ( $total_articles_published >= $max_items ) {
                break;
            }

            foreach ( $items as $item ) {
                // Check limit inside inner loop too
                if ( $total_articles_published >= $max_items ) {
                    break 2;
                }

                // Global License Quota Check (Per Article)
                if ( ! License_Manager::can_publish() ) {
                    Logger::log( __( 'Trial limit reached during process. Stopping.', 'ai-news-auto-publisher' ), 'warning' );
                    break 2;
                }

                if ( ! $is_licensed ) {
                    $free_published = get_option( 'ainap_free_published_timestamps', [] );
                    $now = time();
                    $free_published = array_filter( $free_published, function( $timestamp ) use ( $now ) {
                        return ( $now - $timestamp ) < 86400;
                    } );
                    if ( count( $free_published ) >= 3 ) {
                        Logger::log( __( 'WP-Cron Free Tier Limit: Daily limit of 3 articles per 24 hours reached. Skipping remaining feed entries.', 'ai-news-auto-publisher' ), 'warning' );
                        break 2;
                    }
                }

                // Check duplicate first before sending to Gemini API
                if ( Post_Publisher::is_duplicate( $item['link'], $item['guid'], $item['title'] ) ) {
                    $total_duplicates++;
                    continue;
                }

                // --- MANDATORY FRESHNESS AND SAFETY VALIDATION ---
                $freshness_hours = isset( $settings['freshness_window_hours'] ) ? intval( $settings['freshness_window_hours'] ) : 24;
                $allowed_window_seconds = $freshness_hours * HOUR_IN_SECONDS;
                
                $published_at = isset( $item['published_at'] ) ? trim( $item['published_at'] ) : '';

                // If the publication date is missing, invalid, or cannot be verified, SKIP the article completely.
                if ( empty( $published_at ) ) {
                    Logger::log( sprintf( __( 'Skipped: Publication date is missing or empty for article "%s"', 'ai-news-auto-publisher' ), esc_html( $item['title'] ) ), 'warning' );
                    $total_failed++;
                    continue;
                }

                $pub_timestamp = strtotime( $published_at );
                if ( false === $pub_timestamp || $pub_timestamp <= 0 ) {
                    Logger::log( sprintf( __( 'Skipped: Publication date is invalid or cannot be verified for article "%s" (%s)', 'ai-news-auto-publisher' ), esc_html( $item['title'] ), esc_html( $published_at ) ), 'warning' );
                    $total_failed++;
                    continue;
                }

                $current_time = time();
                $time_diff = $current_time - $pub_timestamp;

                // Future pubDate checks
                if ( $time_diff < -300 ) { // More than 5 minutes in the future
                    Logger::log( sprintf( __( 'Skipped: Article has a future publication date for article "%s" (%s)', 'ai-news-auto-publisher' ), esc_html( $item['title'] ), esc_html( $published_at ) ), 'warning' );
                    $total_failed++;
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
                    if ( $time_diff > $allowed_window_seconds || $time_diff < 0 ) {
                        Logger::log( sprintf( __( 'Rejected: Time-sensitive article "%s" contains political/sports/disaster keyword and is outside the freshness window.', 'ai-news-auto-publisher' ), esc_html( $item['title'] ) ), 'error' );
                        $total_failed++;
                        continue;
                    }
                }

                // Ignore every RSS item older than the configured freshness window.
                if ( $time_diff > $allowed_window_seconds ) {
                    Logger::log( __( 'Skipped: Article is older than allowed freshness window.', 'ai-news-auto-publisher' ), 'warning' );
                    $total_failed++;
                    continue;
                }
                // --- END MANDATORY FRESHNESS AND SAFETY VALIDATION ---

                $title_to_check = strtolower( $item['title'] );
                $desc_to_check  = strtolower( $item['description'] );

                Logger::log( sprintf( __( 'Processing original item: "%s"', 'ai-news-auto-publisher' ), esc_html( $item['title'] ) ), 'info' );

                // Use Centralized Multilingual Publishing Architecture
                $article_results = Post_Publisher::publish_multilingual_article( $item, $settings, $api_key );
                
                $total_published  += $article_results['published'];
                $total_duplicates += $article_results['duplicates'];
                $total_failed     += $article_results['failed'];

                if ( $article_results['published'] > 0 ) {
                    $total_articles_published++;
                    
                    // Register timestamp for Free tier limits
                    if ( ! $is_licensed ) {
                        $free_published = get_option( 'ainap_free_published_timestamps', [] );
                        for ($i=0; $i<$article_results['published']; $i++) {
                            $free_published[] = time();
                        }
                        update_option( 'ainap_free_published_timestamps', $free_published );
                    }
                }
            }
        }

        $summary_message = sprintf(
            __( 'Process finished. RSS items found: %1$d, Duplicates ignored: %2$d, Rewritten & Published: %3$d, Failed: %4$d.', 'ai-news-auto-publisher' ),
            $total_fetched,
            $total_duplicates,
            $total_published,
            $total_failed
        );
        Logger::log( $summary_message, 'info' );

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
        while ( ob_get_level() > 0 ) {
            ob_end_clean();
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
        $lang_mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        
        if ( $lang_mode !== 'multi' ) {
            return;
        }

        add_rewrite_tag( '%ainap_lang%', '([a-z]{2})' );
        
        // Match /en/post-name/
        add_rewrite_rule( '^([a-z]{2})/([^/]+)/?$', 'index.php?name=$matches[2]&ainap_lang=$matches[1]', 'top' );
        
        // Match /en/ (homepage for language)
        add_rewrite_rule( '^([a-z]{2})/?$', 'index.php?ainap_lang=$matches[1]', 'top' );
    }

    /**
     * Filter post permalinks to include language prefix if necessary
     */
    public function filter_post_link_by_language( $url, $post ) {
        if ( is_admin() ) {
            return $url;
        }

        $post_obj = is_object( $post ) ? $post : get_post( $post );
        if ( ! $post_obj || $post_obj->post_type !== 'post' ) {
            return $url;
        }

        $settings = get_option( 'ainap_settings', [] );
        $mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        $lang_code = get_post_meta( $post_obj->ID, '_ainap_post_language', true );
        $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

        $home_url = home_url( '/' );
        $relative_path = str_replace( $home_url, '', $url );
        $relative_path = ltrim( $relative_path, '/' );

        // Force slug for SEO if available, especially if current URL is numeric
        if ( ( strpos( $relative_path, '?p=' ) === 0 || preg_match( '/^[0-9]+\/?$/', $relative_path ) ) && ! empty( $post_obj->post_name ) ) {
            $relative_path = $post_obj->post_name;
        }

        if ( $mode !== 'multi' ) {
            return user_trailingslashit( $home_url . $relative_path );
        }

        if ( empty( $lang_code ) || $lang_code === 'same' || $lang_code === $primary_lang ) {
            return user_trailingslashit( $home_url . $relative_path );
        }

        // Secondary language: Add prefix
        return user_trailingslashit( $home_url . $lang_code . '/' . $relative_path );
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
        if ( is_admin() || ! $query->is_main_query() ) {
            return;
        }

        // Only filter on home, category, tag, or archive pages
        if ( $query->is_home() || $query->is_category() || $query->is_tag() || $query->is_archive() ) {
            $settings = get_option( 'ainap_settings', [] );
            $lang_mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
            
            if ( $lang_mode !== 'multi' ) {
                return;
            }

            $current_lang = get_query_var( 'ainap_lang' );
            $primary_lang = isset( $settings['primary_lang'] ) ? $settings['primary_lang'] : 'bn';

            // Determine what language to show
            // If no lang is specified, we show only PRIMARY language posts
            $meta_query = $query->get( 'meta_query' );
            if ( ! is_array( $meta_query ) ) {
                $meta_query = [];
            }

            if ( empty( $current_lang ) ) {
                // Default Root URL: Show posts matching Primary Language
                $meta_query[] = [
                    'relation' => 'OR',
                    [
                        'key'     => '_ainap_post_language',
                        'value'   => $primary_lang,
                        'compare' => '='
                    ],
                    [
                        // Handle legacy posts that don't have a language key yet
                        'key'     => '_ainap_post_language',
                        'compare' => 'NOT EXISTS'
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
        }
    }

    /**
     * Automatically inject the language switcher into singular post content
     */
    public function auto_inject_language_switcher( $content ) {
        if ( is_singular( 'post' ) && in_the_loop() && is_main_query() ) {
            $switcher = $this->render_language_switcher_shortcode();
            $content .= $switcher;
        }
        return $content;
    }

    /**
     * Shortcode to render language switcher for linked posts
     */
    /**
     * Inject a floating language switcher on the frontend if multi-language mode is active
     */
    public function inject_frontend_language_switcher() {
        if ( is_admin() ) return;
        
        $settings = get_option( 'ainap_settings', [] );
        $mode = isset( $settings['translation_mode'] ) ? $settings['translation_mode'] : 'single';
        
        if ( $mode !== 'multi' ) return;
        
        echo '<div id="ainap-floating-switcher" style="position: fixed; bottom: 20px; right: 20px; z-index: 999999; background: #fff; padding: 10px; border-radius: 50px; box-shadow: 0 4px 15px rgba(0,0,0,0.15); border: 1px solid #eee;">';
        echo $this->render_language_switcher_shortcode();
        echo '</div>';
    }

    public function render_language_switcher_shortcode() {
        if ( ! is_singular( 'post' ) ) {
            return '';
        }

        $post_id = get_the_ID();
        $group_id = get_post_meta( $post_id, '_ainap_translation_group', true );
        
        if ( empty( $group_id ) ) {
            return '';
        }

        // Find linked posts in the same translation group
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
            return '';
        }

        $lang_names = [
            'bn' => 'বাংলা', 'en' => 'English', 'hi' => 'हिन्दी', 'ur' => 'اردو', 'ar' => 'العربية',
            'es' => 'Español', 'fr' => 'Français', 'de' => 'Deutsch', 'it' => 'Italiano', 'pt' => 'Português',
            'nl' => 'Nederlands', 'ru' => 'Русский', 'tr' => 'Türkçe', 'ja' => '日本語', 'ko' => '한국어'
        ];

        $html = '<div class="ainap-language-switcher" style="margin: 20px 0; padding: 10px; border: 1px solid #eee; border-radius: 5px; background: #fafafa;">';
        $html .= '<strong style="display: block; margin-bottom: 5px;">' . esc_html__( 'Read in another language:', 'ai-news-auto-publisher' ) . '</strong>';
        $html .= '<ul style="list-style: none; margin: 0; padding: 0; display: flex; gap: 15px;">';

        foreach ( $linked_posts->posts as $linked_id ) {
            $lang_code = get_post_meta( $linked_id, '_ainap_post_language', true );
            $lang_name = isset( $lang_names[$lang_code] ) ? $lang_names[$lang_code] : strtoupper( $lang_code );
            
            if ( $linked_id === $post_id ) {
                $html .= '<li><span style="font-weight: bold; color: #000;">' . esc_html( $lang_name ) . '</span></li>';
            } else {
                $html .= '<li><a href="' . get_permalink( $linked_id ) . '" style="text-decoration: none; color: #0073aa;">' . esc_html( $lang_name ) . '</a></li>';
            }
        }

        $html .= '</ul>';
        $html .= '</div>';

        return $html;
    }

    /**
     * Inject SEO hreflang tags in document head for linked posts
     */
    public function inject_hreflang_tags() {
        if ( ! is_singular( 'post' ) ) {
            // Also handle homepage hreflang if needed
            if ( is_home() ) {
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

        if ( ! $linked_posts->have_posts() ) {
            return;
        }

        foreach ( $linked_posts->posts as $linked_id ) {
            $lang_code = get_post_meta( $linked_id, '_ainap_post_language', true );
            $is_primary = get_post_meta( $linked_id, '_ainap_is_primary', true );
            
            if ( ! empty( $lang_code ) && $lang_code !== 'same' ) {
                echo '<link rel="alternate" hreflang="' . esc_attr( $lang_code ) . '" href="' . get_permalink( $linked_id ) . '" />' . "\n";
                if ( $is_primary === 'yes' ) {
                    echo '<link rel="alternate" hreflang="x-default" href="' . get_permalink( $linked_id ) . '" />' . "\n";
                }
            }
        }
    }
}
