<?php
/**
 * Plugin Name:       Wp NewsMaster
 * Plugin URI:        https://wpnewsmaster.netlify.app/
 * Description:       Automatically fetch news from RSS feeds, rewrite using Gemini AI to generate original, non-plagiarized Bengali summaries with SEO-friendly titles, and auto-publish them in WordPress.
 * Version:           2.0.7
 * Author:            Md Ziarul Islam Jeehad (Full Stack Digital Solution Expert)
 * Author URI:        https://www.facebook.com/jeehadwp
 * License:           Apache-2.0
 * Text Domain:       wp-newsmaster
 * Domain Path:       /languages
 */

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

// Safe MBString extension polyfills/fallbacks for servers without mbstring enabled
if ( ! function_exists( 'mb_strtolower' ) ) {
    function mb_strtolower( $str, $encoding = 'UTF-8' ) {
        return function_exists( 'strtolower' ) ? strtolower( $str ) : $str;
    }
}
if ( ! function_exists( 'mb_strpos' ) ) {
    function mb_strpos( $haystack, $needle, $offset = 0, $encoding = 'UTF-8' ) {
        return function_exists( 'strpos' ) ? strpos( $haystack, $needle, $offset ) : false;
    }
}

// Define plugin constants
define( 'AINAP_VERSION', '2.0.7' );
define( 'AINAP_UPDATE_SERVER_URL', 'https://wpnewsmaster.netlify.app/' );
define( 'AINAP_PATH', plugin_dir_path( __FILE__ ) );
define( 'AINAP_URL', plugin_dir_url( __FILE__ ) );
define( 'AINAP_BASENAME', plugin_basename( __FILE__ ) );

/**
 * Autoloader for Plugin Classes
 */
spl_autoload_register( function ( $class ) {
    // Only load our classes (case-insensitive)
    if ( stripos( $class, 'AINAP\\' ) !== 0 ) {
        return;
    }

    // Convert namespace to path
    $relative_class = substr( $class, 6 );
    $file_parts = explode( '\\', $relative_class );
    
    // Class name to file naming convention (e.g. class-rss-fetcher.php)
    $class_name = 'class-' . strtolower( str_replace( '_', '-', array_pop( $file_parts ) ) );
    
    // Build path
    $sub_path = '';
    if ( ! empty( $file_parts ) ) {
        // Strip out 'Includes' namespace segment if it exists at the start of relative path,
        // since our base classes folder is already 'includes/'
        if ( strtolower( $file_parts[0] ) === 'includes' ) {
            array_shift( $file_parts );
        }
        if ( ! empty( $file_parts ) ) {
            $sub_path = implode( '/', array_map( 'strtolower', $file_parts ) ) . '/';
        }
    }

    $file = AINAP_PATH . 'includes/' . $sub_path . $class_name . '.php';
    $file = str_replace( '\\', '/', $file );

    if ( file_exists( $file ) ) {
        require_once $file;
    }
} );

/**
 * Run Activation Hook
 */
register_activation_hook( __FILE__, function() {
    // Schedule the WP-Cron event if not already scheduled
    if ( ! wp_next_scheduled( 'ainap_cron_fetch_news_event' ) ) {
        wp_schedule_event( time(), 'thirty_minutes', 'ainap_cron_fetch_news_event' );
    }

    // Ensure license status is always inactive on activation; no trials auto-activated
    update_option( 'ainap_license_status', 'inactive' );
    delete_option( 'ainap_license_key' );
    delete_option( 'ainap_license_data' );
    delete_option( 'ainap_licensed_sites' ); // Re-generate site list with inactive state

    // Flush rewrite rules on next page load
    set_transient( 'ainap_flush_rewrites', 1, 30 );
    
    // Add default options if not exists, or merge existing to guarantee no settings are ever lost on update
    $existing_settings = get_option( 'ainap_settings' );
    $default_settings = [
        'api_key'          => '',
        'rss_feeds'        => "https://www.prothomalo.com/feed
https://bangla.bdnews24.com/?widgetName=rssfeed&widgetId=1151&getXmlFeed=true
https://www.risingbd.com/rss",
        'post_status'      => 'draft',
        'author_id'        => 1,
        'default_category' => 1,
        'max_items_run'    => 3,
        'auto_tags'        => 'yes',
        'image_fallback'   => 'yes',
        'auto_extract_source_image' => 'yes',
        'smart_image_engine'        => 'yes',
        'draft_if_no_image'         => 'no',
        'rewrite_tone'     => 'bulletin',
        'rewrite_format'   => 'qa_style',
        'google_indexing_api' => 'yes',
        'indexnow_api'     => 'yes',
        'xml_sitemap'      => 'yes',
        'seo_image_alt'        => 'yes',
        'seo_image_title'      => 'yes',
        'seo_canonical_url'    => 'yes',
        'seo_open_graph'       => 'yes',
        'seo_twitter_card'     => 'yes',
        'seo_article_schema'   => 'yes',
        'seo_news_schema'      => 'yes',
        'seo_modified_date'    => 'yes',
        'cron_interval'    => 'thirty_minutes',
        'gemini_model'     => 'gemini-3.1-flash-lite',
        'freshness_window_hours' => 24,
        'target_lang1'     => 'same',
        'target_lang2'     => 'none',
        'cron_token'       => wp_generate_password( 24, false ),
    ];

    if ( false === $existing_settings ) {
        update_option( 'ainap_settings', $default_settings );
    } else {
        // Merge default and existing to prevent overwriting saved values (like api_key)
        $merged_settings = array_merge( $default_settings, is_array( $existing_settings ) ? $existing_settings : [] );
        update_option( 'ainap_settings', $merged_settings );
    }
    
    // Write an activation log directly to the options table safely without requiring any classes
    $logs = get_option( 'ainap_system_logs', [] );
    if ( ! is_array( $logs ) ) {
        $logs = [];
    }
    $logs[] = [
        'time'    => current_time( 'Y-m-d H:i:s' ),
        'type'    => 'info',
        'message' => 'Plugin activated and default settings initialized.',
    ];
    if ( count( $logs ) > 100 ) {
        $logs = array_slice( $logs, -100 );
    }
    update_option( 'ainap_system_logs', $logs );
} );

/**
 * Run Deactivation Hook
 */
register_deactivation_hook( __FILE__, function() {
    // Clear the WP-Cron schedule
    wp_clear_scheduled_hook( 'ainap_cron_fetch_news_event' );
    
    // Write a deactivation log directly to the options table safely without requiring any classes
    $logs = get_option( 'ainap_system_logs', [] );
    if ( ! is_array( $logs ) ) {
        $logs = [];
    }
    $logs[] = [
        'time'    => current_time( 'Y-m-d H:i:s' ),
        'type'    => 'info',
        'message' => 'Plugin deactivated and cron events cleared.',
    ];
    if ( count( $logs ) > 100 ) {
        $logs = array_slice( $logs, -100 );
    }
    update_option( 'ainap_system_logs', $logs );
} );

/**
 * Initialize Plugin Core
 */
add_action( 'plugins_loaded', function() {
    // Load text domain for localization
    load_plugin_textdomain( 'ai-news-auto-publisher', false, dirname( AINAP_BASENAME ) . '/languages' );
    
    // Start the main plugin class instance
    \AINAP\Includes\Plugin::get_instance();
} );

/**
 * Add settings shortcut link to the Plugins page list
 */
add_filter( 'plugin_action_links_' . AINAP_BASENAME, function( $links ) {
    $settings_link = '<a href="' . admin_url( 'options-general.php?page=ai-news-auto-publisher' ) . '">' . esc_html__( 'Settings', 'ai-news-auto-publisher' ) . '</a>';
    array_unshift( $links, $settings_link );
    return $links;
} );
