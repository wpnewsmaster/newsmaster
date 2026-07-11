<?php
/**
 * Wp NewsMaster Uninstall
 */

// If uninstall not called from WordPress, exit
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
    exit;
}

// Delete all settings and options from database
delete_option( 'ainap_settings' );
delete_option( 'ainap_license_key' );
delete_option( 'ainap_license_status' );
delete_option( 'ainap_license_data' );
delete_option( 'ainap_licensed_sites' );
delete_option( 'ainap_system_logs' );
delete_option( 'ainap_update_server' );
delete_option( 'ainap_free_published_timestamps' );

// Unschedule cron events
wp_clear_scheduled_hook( 'ainap_cron_fetch_news_event' );
