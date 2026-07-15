<?php
error_reporting(E_ALL & ~E_NOTICE & ~E_WARNING);
define('ABSPATH', __DIR__ . '/');

class WP_Error {
    public $code, $message;
    public function __construct($code, $message) {
        $this->code = $code; $this->message = $message;
    }
    public function get_error_message() { return $this->message; }
}
function is_wp_error($thing) { return $thing instanceof WP_Error; }

function __($text, $domain) { return $text; }
function esc_html__($text, $domain) { return $text; }
function sanitize_text_field($str) { return strip_tags($str); }
function sanitize_title($str) { return strtolower(str_replace(' ', '-', $str)); }
function wp_kses_post($str) { return $str; }
function esc_url_raw($str) { return $str; } 
function wp_strip_all_tags($string) { return strip_tags($string); }

global $mock_options;
$mock_options = [
    'ainap_gemini_api_key' => 'TEST_KEY',
    'ainap_gemini_model' => 'gemini-3.1-flash',
    'ainap_target_lang1' => 'en',
    'ainap_post_status' => 'publish',
    'ainap_post_author' => 1,
    'ainap_duplicate_protection' => true,
    'ainap_max_age_days' => 2,
];
function get_option($key, $default = false) { 
    global $mock_options; 
    return isset($mock_options[$key]) ? $mock_options[$key] : $default; 
}
function update_option($key, $val) { global $mock_options; $mock_options[$key] = $val; }

global $mock_inserted_posts; $mock_inserted_posts = [];
function wp_insert_post($postarr, $wp_error = false) {
    global $mock_inserted_posts;
    $id = count($mock_inserted_posts) + 1;
    $mock_inserted_posts[$id] = $postarr;
    return $id;
}
global $mock_post_meta; $mock_post_meta = [];
function update_post_meta($post_id, $meta_key, $meta_value) {
    global $mock_post_meta;
    $mock_post_meta[$post_id][$meta_key] = $meta_value;
}
function get_post_meta($post_id, $meta_key, $single = false) {
    global $mock_post_meta;
    if ($single) return isset($mock_post_meta[$post_id][$meta_key]) ? $mock_post_meta[$post_id][$meta_key] : '';
    return isset($mock_post_meta[$post_id][$meta_key]) ? [$mock_post_meta[$post_id][$meta_key]] : [];
}
function wp_set_object_terms($object_id, $terms, $taxonomy, $append = false) {
    global $mock_terms;
    $mock_terms[$object_id][$taxonomy] = $terms;
}

global $mock_remote_get_responses;
$mock_remote_get_responses = [];
function wp_remote_get($url, $args = []) {
    global $mock_remote_get_responses;
    if (isset($mock_remote_get_responses[$url])) {
        return $mock_remote_get_responses[$url];
    }
    return new WP_Error('http_request_failed', "cURL error 28: Connection timed out");
}
function wp_remote_retrieve_response_code($response) {
    if (is_wp_error($response)) return 500;
    return isset($response['response']['code']) ? $response['response']['code'] : 200;
}
function wp_remote_retrieve_body($response) {
    if (is_wp_error($response)) return '';
    return isset($response['body']) ? $response['body'] : '';
}
global $mock_remote_post_responses; $mock_remote_post_responses = [];
function wp_remote_post($url, $args = []) {
    global $mock_remote_post_responses;
    return isset($mock_remote_post_responses[$url]) ? $mock_remote_post_responses[$url] : new WP_Error('timeout', 'timeout');
}
function wp_remote_retrieve_header($response, $header) { return ''; }

class WP_Query {
    public $posts = [];
    public function __construct($args) {
        global $mock_inserted_posts, $mock_post_meta;
        if (isset($args['meta_key'])) {
            foreach ($mock_post_meta as $pid => $meta) {
                if (isset($meta[$args['meta_key']]) && $meta[$args['meta_key']] === $args['meta_value']) {
                    $this->posts[] = $pid;
                }
            }
        } elseif (isset($args['title'])) {
            foreach ($mock_inserted_posts as $pid => $p) {
                if (isset($p['post_title']) && $p['post_title'] === $args['title']) {
                    $this->posts[] = $pid;
                }
            }
        } elseif (isset($args['post_name'])) {
            foreach ($mock_inserted_posts as $pid => $p) {
                if (isset($p['post_name']) && $p['post_name'] === $args['post_name']) {
                    $this->posts[] = $pid;
                }
            }
        }
    }
    public function have_posts() { return !empty($this->posts); }
}

require_once "mock-logger.php";
class Logger {
    public static function log($msg, $type) { echo "[LOGGER] [$type] $msg\n"; }
}

require_once __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-rss-fetcher.php';
require_once __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php';
require_once __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-gemini-translator.php';

echo "--- CORE PUBLISHING ENGINE AUDIT ---\n\n";

// 1. RSS FETCHING & PARSING
echo "=== 1. RSS FEED FETCHING & 2. PARSING ===\n";
global $mock_remote_get_responses;

$valid_rss = '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Test Feed</title><item><title>Valid Article</title><link>http://test.com/1</link><description>Desc</description><pubDate>' . date('r', time()) . '</pubDate></item></channel></rss>';
$mock_remote_get_responses['http://valid.com'] = ['response' => ['code' => 200], 'body' => $valid_rss];
$mock_remote_get_responses['http://404.com'] = ['response' => ['code' => 404], 'body' => 'Not Found'];
$mock_remote_get_responses['http://invalid.xml'] = ['response' => ['code' => 200], 'body' => 'not xml'];
$mock_remote_get_responses['http://empty.xml'] = ['response' => ['code' => 200], 'body' => ''];

echo "Test: Valid RSS\n";
$items = \AINAP\Includes\Rss_Fetcher::fetch_feed_items('http://valid.com', 1);
echo "Result: " . (is_array($items) ? "Parsed " . count($items) . " items. Title: " . $items[0]['title'] : "Failed") . "\n";

echo "Test: HTTP 404\n";
$items = \AINAP\Includes\Rss_Fetcher::fetch_feed_items('http://404.com', 1);
echo "Result: " . (is_wp_error($items) ? "Caught Error: " . $items->get_error_message() : "Success") . "\n";

echo "Test: Timeout\n";
$items = \AINAP\Includes\Rss_Fetcher::fetch_feed_items('http://timeout.com', 1);
echo "Result: " . (is_wp_error($items) ? "Caught Error: " . $items->get_error_message() : "Success") . "\n";

echo "Test: Empty RSS Body\n";
$items = \AINAP\Includes\Rss_Fetcher::fetch_feed_items('http://empty.xml', 1);
echo "Result: " . (is_wp_error($items) ? "Caught Error: " . $items->get_error_message() : "Success") . "\n";

echo "Test: Invalid XML\n";
$items = \AINAP\Includes\Rss_Fetcher::fetch_feed_items('http://invalid.xml', 1);
echo "Result: " . (is_wp_error($items) ? "Caught Error: " . $items->get_error_message() : "Success") . "\n";

// Parse Tests
$missing_fields_rss = '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><item><link>http://test.com/2</link></item></channel></rss>';
$mock_remote_get_responses['http://missing.com'] = ['response' => ['code' => 200], 'body' => $missing_fields_rss];
echo "Test: Missing Title/Desc/PubDate\n";
$items = \AINAP\Includes\Rss_Fetcher::fetch_feed_items('http://missing.com', 1);
if (is_array($items)) {
    echo "Result Parsed. Title: '{$items[0]['title']}', Link: '{$items[0]['link']}'\n";
} else {
    echo "Result: Failed\n";
}

// 3. DUPLICATE DETECTION
echo "\n=== 3. DUPLICATE DETECTION ===\n";
$test_link = "http://test.com/dup";
$test_hash = md5($test_link);

// Mock a post that has this hash
global $mock_post_meta;
$mock_post_meta[1] = ['_ainap_source_link_hash' => $test_hash];

echo "Test: Same URL Hash ($test_hash)\n";
$is_dup = \AINAP\Includes\Post_Publisher::is_duplicate($test_link);
echo "Result: " . ($is_dup ? "DUPLICATE PREVENTED" : "Allowed") . "\n";

echo "Test: Same GUID\n";
$mock_post_meta[2] = ['_ainap_source_guid' => 'test-guid-123'];
$is_dup = \AINAP\Includes\Post_Publisher::is_duplicate("http://other.com", "test-guid-123");
echo "Result: " . ($is_dup ? "DUPLICATE PREVENTED" : "Allowed") . "\n";

echo "Test: Same Title (Exact)\n";
global $mock_inserted_posts;
$mock_inserted_posts[3] = ['post_title' => 'Exact Title Match'];
$is_dup = \AINAP\Includes\Post_Publisher::is_duplicate("http://other2.com", "guid-456", "Exact Title Match");
echo "Result: " . ($is_dup ? "DUPLICATE PREVENTED" : "Allowed") . "\n";

echo "Test: New Unique Article\n";
$is_dup = \AINAP\Includes\Post_Publisher::is_duplicate("http://unique.com", "guid-789", "Unique News Title");
echo "Result: " . ($is_dup ? "DUPLICATE PREVENTED" : "ALLOWED") . "\n";

// 4. OLD NEWS FILTERING
echo "\n=== 4. OLD NEWS FILTERING ===\n";
echo "Max Age Configured: 2 days\n";

$hours24 = time() - (24 * 3600);
$hours48 = time() - (48 * 3600);
$days7 = time() - (7 * 24 * 3600);
$future = time() + (24 * 3600);

echo "Test: 24 Hours old\n";
$is_old = \AINAP\Includes\Post_Publisher::is_too_old(date('Y-m-d H:i:s', $hours24), 2);
echo "Result: " . ($is_old ? "SKIPPED (Old)" : "ALLOWED (Fresh)") . "\n";

echo "Test: 7 Days old\n";
$is_old = \AINAP\Includes\Post_Publisher::is_too_old(date('Y-m-d H:i:s', $days7), 2);
echo "Result: " . ($is_old ? "SKIPPED (Old)" : "ALLOWED (Fresh)") . "\n";

echo "Test: Future Date\n";
$is_old = \AINAP\Includes\Post_Publisher::is_too_old(date('Y-m-d H:i:s', $future), 2);
echo "Result: " . ($is_old ? "SKIPPED (Old/Future)" : "ALLOWED (Fresh)") . "\n";

// 5. AI REWRITE
echo "\n=== 5. AI REWRITE ===\n";
global $mock_remote_post_responses;
$mock_remote_post_responses['https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash:generateContent?key=TEST_KEY'] = [
    'response' => ['code' => 200],
    'body' => json_encode([
        'candidates' => [
            ['content' => ['parts' => [['text' => '{"title":"Rewritten Title","content":"<p>Rewritten Content</p>","excerpt":"Short summary"}']]]]
        ]
    ])
];

echo "Test: Successful AI Rewrite\n";
$ai_result = \AINAP\Includes\Gemini_Translator::translate_content("Original Title", "Original Content", "en");
if (!is_wp_error($ai_result)) {
    echo "Success! Title: {$ai_result['title']}, Content: {$ai_result['content']}\n";
}

$mock_remote_post_responses['https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash:generateContent?key=TEST_KEY'] = [
    'response' => ['code' => 500],
    'body' => 'Internal Server Error'
];
echo "Test: API Failure (500)\n";
$ai_result = \AINAP\Includes\Gemini_Translator::translate_content("Original Title", "Original Content", "en");
if (is_wp_error($ai_result)) {
    echo "Caught Error: " . $ai_result->get_error_message() . "\n";
}

// 6. PUBLISHING
echo "\n=== 6. PUBLISHING ===\n";
$feed_item = [
    'title' => 'Original Feed Title',
    'content' => 'Original feed content.',
    'link' => 'http://test.com/article',
    'guid' => '12345',
    'pubDate' => date('Y-m-d H:i:s'),
    'image' => ''
];
$ai_post = [
    'title' => 'AI Rewritten SEO Title',
    'content' => '<p>AI Rewritten Content.</p>',
    'excerpt' => 'AI Excerpt'
];

$post_id = \AINAP\Includes\Post_Publisher::create_post($feed_item, $ai_post, 'en');
echo "Published Post ID: $post_id\n";
echo "Saved Post Array:\n";
print_r($mock_inserted_posts[$post_id]);
echo "Saved Post Meta:\n";
print_r($mock_post_meta[$post_id]);

