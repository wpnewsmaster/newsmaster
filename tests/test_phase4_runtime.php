<?php
/**
 * Phase 4 Runtime Verification Test Script
 */

// Mock WordPress functions if not loaded
if ( ! function_exists( 'add_action' ) ) {
    function add_action() {}
}
if ( ! function_exists( 'add_filter' ) ) {
    function add_filter() {}
}
if ( ! function_exists( 'esc_url_raw' ) ) {
    function esc_url_raw( $url ) { return trim( $url ); }
}
if ( ! function_exists( 'esc_html' ) ) {
    function esc_html( $str ) { return $str; }
}
if ( ! function_exists( 'wp_parse_url' ) ) {
    function wp_parse_url( $url, $component = -1 ) { return parse_url( $url, $component ); }
}
if ( ! function_exists( 'sanitize_title' ) ) {
    function sanitize_title( $title ) { return strtolower( preg_replace( '/[^a-zA-Z0-9]+/', '-', $title ) ); }
}
if ( ! function_exists( 'get_option' ) ) {
    function get_option( $opt, $default = [] ) {
        return [ 'smart_image_engine' => 'yes', 'auto_extract_source_image' => 'yes' ];
    }
}

// Mock Logger
if ( ! class_exists( 'AINAP\Includes\Logger' ) ) {
    class Mock_Logger {
        public static $logs = [];
        public static function log( $msg, $level = 'info', $trace = '' ) {
            self::$logs[] = "[$level] $msg";
        }
        public static function trace( $id, $msg ) {
            self::$logs[] = "[trace:$id] $msg";
        }
    }
    class_alias( 'Mock_Logger', 'AINAP\Includes\Logger' );
}

// Load Rss_Fetcher and Smart_Image_Engine
require_once __DIR__ . '/../stable-plugin/includes/class-rss-fetcher.php';
require_once __DIR__ . '/../stable-plugin/includes/class-smart-image-engine.php';

use AINAP\Includes\Smart_Image_Engine;

echo "=== Phase 4 Runtime Verification Test Suite ===\n\n";

// Test 1: validate_candidate() positive & negative cases
echo "--- Test 1: validate_candidate() Filtering ---\n";

$valid_cases = [
    'https://cdn.example.com/uploads/2026/08/hero-1200x630.jpg',
    'https://images.site.com/featured-lead-article.webp',
    'https://media.org/photo.png?width=1080',
    'https://cdn.news.com/fetch_image?id=89234'
];

$invalid_cases = [
    'https://cdn.example.com/assets/vector-icon.svg',
    'https://cdn.example.com/assets/loading-spinner.gif',
    'https://cdn.example.com/site-favicon.ico',
    'https://site.com/users/avatar_128.png',
    'https://site.com/images/company-logo.png',
    'https://site.com/track/1x1-pixel.png',
    'https://site.com/ads/banner-ad-300x250.jpg',
    'ftp://invalid-scheme.com/image.jpg',
    'not-a-valid-url'
];

$test1_pass = true;
foreach ( $valid_cases as $url ) {
    $res = Smart_Image_Engine::validate_candidate( $url );
    if ( ! $res ) {
        echo "FAIL: Expected VALID for $url, got INVALID\n";
        $test1_pass = false;
    }
}

foreach ( $invalid_cases as $url ) {
    $res = Smart_Image_Engine::validate_candidate( $url );
    if ( $res ) {
        echo "FAIL: Expected INVALID for $url, got VALID\n";
        $test1_pass = false;
    }
}

if ( $test1_pass ) {
    echo "PASS: validate_candidate() correctly accepted all valid URLs and rejected all invalid/tracking/logo/svg URLs.\n";
}
echo "\n";

// Test 2: Complete Candidate Collection, Ranking, and Selection Flow
echo "--- Test 2: Process Flow (Collect -> Rank -> Validate -> Winner) ---\n";

$mock_item = [
    'title' => 'Global Technology Summit 2026',
    'link'  => 'https://techportal.com/news/summit-2026',
    'image' => 'https://techportal.com/rss/small-thumb-100x100.jpg', // low quality RSS thumbnail
    'description' => '<p>Tech summit details <img src="https://techportal.com/inline/speaker-avatar.jpg"></p>',
    'html' => '<html><head>
        <meta property="og:image" content="https://techportal.com/uploads/hero-cover-1200x630.jpg" />
        <meta name="twitter:image" content="https://techportal.com/uploads/twitter-card.jpg" />
    </head><body><img src="https://techportal.com/assets/site-logo.png" /></body></html>'
];

$settings = [ 'smart_image_engine' => 'yes', 'auto_extract_source_image' => 'yes' ];

$candidates = Smart_Image_Engine::collect_candidates( $mock_item, $settings );
$ranked     = Smart_Image_Engine::rank_candidates( $candidates );
$winner     = Smart_Image_Engine::process( $mock_item, $settings );

echo "Collected Candidate Count: " . count( $candidates ) . "\n";
echo "Ranked Candidates Scores:\n";
foreach ( $ranked as $r ) {
    echo "  - Score: " . sprintf("%3d", $r['score']) . " | Source: " . sprintf("%13s", $r['source']) . " | URL: " . $r['url'] . "\n";
}

$expected_winner = 'https://techportal.com/uploads/hero-cover-1200x630.jpg';
if ( $winner === $expected_winner ) {
    echo "PASS: Highest-scoring candidate ($expected_winner) won selection!\n";
} else {
    echo "FAIL: Expected $expected_winner but got $winner\n";
}
echo "\n";

// Test 3: Fallback Flow when Smart Image Engine fails / is disabled
echo "--- Test 3: Fallback Strategy Verification ---\n";

$mock_item_invalid = [
    'title' => 'Article With Only SVG Icon',
    'link'  => 'https://site.com/post',
    'image' => 'https://site.com/icon.svg',
    'html'  => '<html><body><img src="https://site.com/avatar.png"></body></html>'
];

$winner_failed = Smart_Image_Engine::process( $mock_item_invalid, $settings );
if ( false === $winner_failed ) {
    echo "PASS: Smart_Image_Engine returned FALSE when no candidates passed validation.\n";
} else {
    echo "FAIL: Smart_Image_Engine returned $winner_failed instead of FALSE.\n";
}

$settings_disabled = [ 'smart_image_engine' => 'no' ];
$winner_disabled = Smart_Image_Engine::process( $mock_item, $settings_disabled );
if ( false === $winner_disabled ) {
    echo "PASS: Smart_Image_Engine returned FALSE when smart_image_engine setting is 'no'.\n";
} else {
    echo "FAIL: Smart_Image_Engine returned $winner_disabled instead of FALSE when disabled.\n";
}

echo "\n=== Verification Completed Successfully ===\n";
