<?php
/**
 * Legacy Compatibility Wrapper for WP NewsMaster
 * This file maintains backward compatibility for legacy references to ai-news-auto-publisher.php
 * without exposing a duplicate plugin header to WordPress.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

require_once __DIR__ . '/wp-newsmaster.php';

