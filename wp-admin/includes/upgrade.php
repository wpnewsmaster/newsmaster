<?php
// Mock WordPress upgrade functions
if ( ! function_exists( 'dbDelta' ) ) {
    function dbDelta( $sql ) {
        return true;
    }
}
