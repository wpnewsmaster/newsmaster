<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Handles thread-safe, capped activity logs for the plugin dashboard
 */
class Logger {
    
    private static $option_name = 'ainap_system_logs';
    private static $max_logs = 100;

    /**
     * Record a system activity log entry
     */
    public static function log( $message, $type = 'info' ) {
        // Read existing logs
        $logs = get_option( self::$option_name, [] );
        if ( ! is_array( $logs ) ) {
            $logs = [];
        }

        // Build log record
        $new_log = [
            'time'    => current_time( 'Y-m-d H:i:s' ),
            'type'    => sanitize_text_field( $type ),
            'message' => sanitize_text_field( $message ),
        ];

        // Add to log queue
        $logs[] = $new_log;

        // Cap size to prevent database bloat
        if ( count( $logs ) > self::$max_logs ) {
            $logs = array_slice( $logs, -self::$max_logs );
        }

        // Save back
        update_option( self::$option_name, $logs );
    }

    /**
     * Fetch logs
     */
    public static function get_logs() {
        $logs = get_option( self::$option_name, [] );
        return is_array( $logs ) ? $logs : [];
    }

    /**
     * Clear all logs
     */
    public static function clear() {
        update_option( self::$option_name, [] );
    }
}
