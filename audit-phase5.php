<?php
error_reporting(E_ALL & ~E_NOTICE & ~E_WARNING);

define('ABSPATH', __DIR__ . '/');
define('AINAP_PATH', __DIR__ . '/extracted_plugin_local/wp-newsmaster/');

function get_option($key, $default = false) { 
    if ($key === 'ainap_settings') return ['freshness_window_hours' => 24];
    return $default; 
}
function update_option($key, $val) { return true;}
function esc_html($s) { return htmlspecialchars($s, ENT_QUOTES); }
function __($text, $domain) { return $text; }
function sanitize_text_field($str) { return strip_tags((string)$str); }
function esc_url_raw($s){return $s;}
function wp_kses_post($s){return $s;}

require_once AINAP_PATH . 'includes/class-logger.php';
require_once AINAP_PATH . 'includes/class-rss-fetcher.php';

// We need to run the logic from Plugin::process_feed but standalone
$tests = [
    [
        "name" => "1. RSS without pubDate",
        "xml" => '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><item><title>Test</title><link>http://ex.com</link><description>Desc</description></item></channel></rss>'
    ],
    [
        "name" => "2. RSS with invalid timezone",
        "xml" => '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><item><title>Test</title><link>http://ex.com</link><pubDate>Mon, 12 Jul 2026 14:00:00 INVALID</pubDate><description>Desc</description></item></channel></rss>'
    ],
    [
        "name" => "3. RSS using updated instead of pubDate (Atom)",
        "xml" => '<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Test</title><link href="http://ex.com"/><updated>' . date('c', time() - 3600) . '</updated><summary>Desc</summary></entry></feed>'
    ],
    [
        "name" => "4. RSS using dc:date",
        "xml" => '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><item><title>Test</title><link>http://ex.com</link><dc:date>' . date('c', time() - 3600) . '</dc:date><description>Desc</description></item></channel></rss>'
    ],
    [
        "name" => "5. RSS using published (Atom)",
        "xml" => '<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Test</title><link href="http://ex.com"/><published>' . date('c', time() - 3600) . '</published><summary>Desc</summary></entry></feed>'
    ],
    [
        "name" => "6. RSS with lastBuildDate newer than article",
        "xml" => '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><lastBuildDate>' . date('r', time() - 3600) . '</lastBuildDate><item><title>Test</title><link>http://ex.com</link><pubDate>' . date('r', time() - 48*3600) . '</pubDate><description>Desc</description></item></channel></rss>'
    ],
    [
        "name" => "7. Future timestamps",
        "xml" => '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><item><title>Test</title><link>http://ex.com</link><pubDate>' . date('r', time() + 3600) . '</pubDate><description>Desc</description></item></channel></rss>'
    ],
    [
        "name" => "8. Exactly on freshness boundary",
        "xml" => '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><item><title>Test</title><link>http://ex.com</link><pubDate>' . date('r', time() - 24*3600) . '</pubDate><description>Desc</description></item></channel></rss>'
    ],
    [
        "name" => "9. One minute outside freshness boundary",
        "xml" => '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><item><title>Test</title><link>http://ex.com</link><pubDate>' . date('r', time() - 24*3600 - 60) . '</pubDate><description>Desc</description></item></channel></rss>'
    ],
    [
        "name" => "10. RSS feeds that republish old articles with a new feed timestamp",
        // This simulates a feed where lastBuildDate is new but item pubDate is old
        "xml" => '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><lastBuildDate>' . date('r', time()) . '</lastBuildDate><item><title>Test prime minister hasina</title><link>http://ex.com</link><pubDate>' . date('r', time() - 100000) . '</pubDate><description>Desc</description></item></channel></rss>'
    ],
];

// Provide WP remote mock
global $mock_xml;
function wp_remote_get($url, $args) {
    global $mock_xml;
    return ['response' => ['code' => 200], 'body' => $mock_xml];
}
function wp_remote_retrieve_response_code($r) { return 200; }
function wp_remote_retrieve_body($r) { return $r['body']; }
function is_wp_error($e) { return false; }

$results = [];

foreach ($tests as $t) {
    global $mock_xml;
    $mock_xml = $t['xml'];
    $items = \AINAP\Includes\RSS_Fetcher::fetch_feed_items('http://mock.url');
    if (empty($items)) {
        $results[] = [
            'name' => $t['name'],
            'status' => 'FAIL',
            'reason' => 'No items parsed'
        ];
        continue;
    }
    
    $item = $items[0];
    
    // Simulate plugin freshness logic
    $freshness_hours = 24;
    $allowed_window_seconds = $freshness_hours * 3600;
    
    $published_at = isset( $item['published_at'] ) ? trim( $item['published_at'] ) : '';
    $pub_timestamp = strtotime( $published_at );
    $current_time = time();
    $time_diff = $current_time - $pub_timestamp;
    
    $status = 'ACCEPTED';
    $reason = 'Within freshness window';
    
    if ( empty( $published_at ) ) {
        $status = 'REJECTED'; $reason = 'Publication date missing';
    } elseif ( false === $pub_timestamp || $pub_timestamp <= 0 ) {
        $status = 'REJECTED'; $reason = 'Invalid date';
    } elseif ( $time_diff < -300 ) {
        $status = 'REJECTED'; $reason = 'Future date';
    } else {
        $time_sensitive_keywords = ['prime minister']; // Simplified
        $text_to_check = strtolower( $item['title'] . ' ' . $item['description'] . ' ' . $item['content'] );
        $is_time_sensitive = false;
        foreach ( $time_sensitive_keywords as $keyword ) {
            if ( strpos( $text_to_check, $keyword ) !== false ) {
                $is_time_sensitive = true;
                break;
            }
        }
        if ( $is_time_sensitive ) {
            if ( $time_diff > $allowed_window_seconds || $time_diff < 0 ) {
                $status = 'REJECTED'; $reason = 'Time sensitive and outside window';
            }
        } elseif ( $time_diff > $allowed_window_seconds ) {
            $status = 'REJECTED'; $reason = 'Older than freshness window';
        }
    }
    
    echo "--- " . $t['name'] . " ---\n";
    echo "Feed URL: http://mock.url\n";
    echo "RSS Item Title: " . $item['title'] . "\n";
    echo "Parsed Timestamp: " . $pub_timestamp . "\n";
    echo "Current Server Timestamp: " . $current_time . "\n";
    echo "Time Difference: " . $time_diff . "\n";
    echo "Configured Fresh News Window: " . $allowed_window_seconds . "\n";
    echo "Status: " . $status . "\n";
    echo "Reason: " . $reason . "\n\n";
}

