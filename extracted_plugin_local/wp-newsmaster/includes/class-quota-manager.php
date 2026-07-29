<?php
namespace AINAP\Includes;

class Quota_Manager {
    public static function is_blocked() {
        $block = get_option( 'ainap_quota_block' );
        if ( ! $block ) return false;
        
        if ( time() < $block['until'] ) {
            return true;
        }
        
        delete_option( 'ainap_quota_block' );
        return false;
    }

    public static function block_until( $seconds ) {
        update_option( 'ainap_quota_block', [
            'until' => time() + $seconds
        ] );
    }

    public static function clear() {
        delete_option( 'ainap_quota_block' );
    }

    public static function get_remaining_seconds() {
        $block = get_option( 'ainap_quota_block' );
        if ( ! $block ) return 0;
        
        $remaining = $block['until'] - time();
        return $remaining > 0 ? $remaining : 0;
    }
}
