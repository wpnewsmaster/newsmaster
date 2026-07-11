<?php
namespace AINAP\Includes;
if ( ! defined( 'ABSPATH' ) ) exit;

class Logger {
    private static $option_name = 'ainap_system_logs';
    public static function log( $message, $type = 'info' ) {
        $logs = get_option( self::$option_name, [] );
        $logs[] = [
            'time'    => current_time( 'Y-m-d H:i:s' ),
            'type'    => $type,
            'message' => $message,
        ];
        if ( count( $logs ) > 50 ) $logs = array_slice( $logs, -50 );
        update_option( self::$option_name, $logs );
    }
    public static function get_logs() {
        return get_option( self::$option_name, [] );
    }
}
