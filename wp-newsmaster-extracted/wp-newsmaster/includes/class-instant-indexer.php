<?php
namespace AINAP\Includes;
if ( ! defined( 'ABSPATH' ) ) exit;

class Instant_Indexer {
    public static function trigger_indexing_for_post( $post_id ) {
        $url = get_permalink( $post_id );
        if ( ! empty( $url ) ) {
            Logger::log( 'Triggering indexing for: ' . $url, 'info' );
        }
    }
}
