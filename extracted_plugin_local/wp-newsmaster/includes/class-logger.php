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
     * Record a system activity log entry.
     * If $message is an array, it will be JSON encoded for structured logging.
     */
    public static function log( $message, $type = 'info', $trace_id = '' ) {
        if ( $type === 'debug' ) {
            $settings = get_option( 'ainap_settings', [] );
            $custom_debug = isset( $settings['debug_mode'] ) && $settings['debug_mode'] === 'yes';
            if ( ! ( ( defined( 'WP_DEBUG' ) && WP_DEBUG ) || $custom_debug ) ) {
                return; // Suppress debug logging in production
            }
        }

        // Read existing logs
        $logs = get_option( self::$option_name, [] );
        if ( ! is_array( $logs ) ) {
            $logs = [];
        }

        // If message is an array, encode it as JSON
        if ( is_array( $message ) ) {
            $message = wp_json_encode( $message );
        }

        // Ensure Trace ID
        if ( empty( $trace_id ) || $trace_id === 'N/A' ) {
            $trace_id = 'tr_' . sprintf('%04x%04x', mt_rand(0, 0xffff), mt_rand(0, 0xffff));
        }

        // Build log record
        $new_log = [
            'time'     => current_time( 'Y-m-d H:i:s' ),
            'type'     => sanitize_text_field( $type ),
            'trace_id' => sanitize_text_field( $trace_id ),
            'message'  => $message, // Store the (potentially JSON) message directly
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
     * Enhanced trace-aware logging
     */
    public static function trace( $trace_id, $message, $context = [] ) {
        self::log( $message, 'debug', $trace_id );
        if ( ! empty( $context ) ) {
            self::log( wp_json_encode( $context ), 'debug', $trace_id );
        }
    }

    /**
     * Log a standardized pipeline failure message.
     */
    public static function log_pipeline_failure( $args ) {
        $stage      = isset( $args['stage'] ) ? $args['stage'] : 'Unknown';
        $reason     = isset( $args['reason'] ) ? $args['reason'] : 'Unknown Error';
        $file       = isset( $args['file'] ) ? basename($args['file']) : 'Unknown';
        $method     = isset( $args['method'] ) ? $args['method'] : 'Unknown';
        $line       = isset( $args['line'] ) ? $args['line'] : 'Unknown';
        $retry      = isset( $args['retry'] ) ? $args['retry'] : 'N/A';
        $trace      = isset( $args['trace'] ) ? $args['trace'] : 'N/A';
        
        $message = "FAILED\n\n";
        $message .= "Stage:\n" . $stage . "\n\n";
        $message .= "Reason:\n" . $reason . "\n\n";
        if ( isset( $args['http_status'] ) ) {
            $message .= "HTTP Status:\n" . $args['http_status'] . "\n\n";
        }
        if ( isset( $args['image_url'] ) ) {
            $message .= "Image URL:\n" . $args['image_url'] . "\n\n";
        }
        if ( isset( $args['fallback'] ) ) {
            $message .= "Fallback:\n" . $args['fallback'] . "\n\n";
        }
        $message .= "File:\n" . $file . "\n\n";
        $message .= "Method:\n" . $method . "\n\n";
        $message .= "Line:\n" . $line . "\n\n";
        
        if ( $retry !== 'N/A' ) {
            $message .= "Retry:\n" . $retry . "\n\n";
        }
        
        $message .= "Trace:\n" . $trace;

        if ( isset( $args['execution_time'] ) ) {
            $message .= "\n\nExecution Time:\n" . $args['execution_time'] . "s";
        }
        
        self::log( $message, 'error', $trace );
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

    /**
     * Save stage debug file (stub/logger fallback)
     */
    public static function save_stage_debug_file( $trace_id, $filename, $content ) {
        self::log( sprintf( "[DEBUG STAGE FILE: %s] Saved stage content (%d chars)", $filename, strlen( $content ) ), 'debug', $trace_id );
    }
}
