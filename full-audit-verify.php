<?php
error_reporting(E_ALL & ~E_NOTICE & ~E_WARNING);

define('ABSPATH', __DIR__ . '/');
define('AINAP_PATH', __DIR__ . '/extracted_plugin_local/wp-newsmaster/');
define('HOUR_IN_SECONDS', 3600);

// Mock WordPress functions
$mock_options = ['ainap_settings' => ['freshness_window_hours' => 24]];
function get_option($key, $default = false) { global $mock_options; return isset($mock_options[$key]) ? $mock_options[$key] : $default; }
function update_option($key, $val) { global $mock_options; $mock_options[$key] = $val; return true;}
function esc_html($s) { return htmlspecialchars($s, ENT_QUOTES); }
function esc_url($s) { return htmlspecialchars($s, ENT_QUOTES); }
function __($text, $domain) { return $text; }
function sanitize_text_field($str) { return strip_tags((string)$str); }
function sanitize_textarea_field($str) { return strip_tags((string)$str); }
function esc_url_raw($s){return $s;}
function wp_kses_post($s){return $s;}
function wp_strip_all_tags($s){return strip_tags($s);}
function wp_trim_words($s, $n=55, $m='&hellip;') { return substr($s, 0, 100); }
function is_wp_error($e) { return $e instanceof WP_Error; }
class WP_Error { 
    public $message;
    public function __construct($code, $msg='') { $this->message = $msg; }
    public function get_error_message() { return $this->message; } 
}
function get_term_by() { return false; }
function sanitize_title($str) { return strtolower(str_replace(' ', '-', $str)); }
function wp_unique_post_slug($a, $b, $c, $d, $e) { return $a; }
function current_time($type) { return date('Y-m-d H:i:s'); }
function get_categories() { return []; }

class MockDB {
    public $posts;
    public $prefix = 'wp_';
    public function get_var($sql) { return null; }
    public function prepare($sql, $args) { return $sql; }
}
$wpdb = new MockDB();
global $wpdb;

$mock_posts = [];
$mock_postmeta = [];

function wp_insert_post($args, $return_error = false) {
    global $mock_posts;
    $id = count($mock_posts) + 1;
    $mock_posts[$id] = $args;
    return $id;
}

function update_post_meta($post_id, $key, $val) {
    global $mock_postmeta;
    $mock_postmeta[$post_id][$key] = $val;
}

function get_post_meta($post_id, $key, $single=true) {
    global $mock_postmeta;
    return isset($mock_postmeta[$post_id][$key]) ? $mock_postmeta[$post_id][$key] : '';
}

function get_the_title($post_id) {
    global $mock_posts;
    return isset($mock_posts[$post_id]['post_title']) ? $mock_posts[$post_id]['post_title'] : '';
}

class WP_Query {
    public $posts = [];
    public function __construct($args) {
        global $mock_posts, $mock_postmeta;
        if (isset($args['meta_key']) && $args['meta_key'] === '_ainap_source_link_hash') {
            foreach ($mock_postmeta as $pid => $meta) {
                if (isset($meta['_ainap_source_link_hash']) && $meta['_ainap_source_link_hash'] === $args['meta_value']) {
                    $this->posts[] = $pid;
                }
            }
        } elseif (isset($args['meta_key']) && $args['meta_key'] === '_ainap_source_guid') {
            foreach ($mock_postmeta as $pid => $meta) {
                if (isset($meta['_ainap_source_guid']) && $meta['_ainap_source_guid'] === $args['meta_value']) {
                    $this->posts[] = $pid;
                }
            }
        } elseif (isset($args['meta_key']) && $args['meta_key'] === '_ainap_original_title') {
            foreach ($mock_postmeta as $pid => $meta) {
                if (isset($meta['_ainap_original_title']) && $meta['_ainap_original_title'] === $args['meta_value']) {
                    $this->posts[] = $pid;
                }
            }
        } elseif (isset($args['title'])) {
            foreach ($mock_posts as $pid => $p) {
                if ($p['post_title'] === $args['title']) {
                    $this->posts[] = $pid;
                }
            }
        } elseif (!isset($args['meta_key']) && !isset($args['title'])) {
            $this->posts = array_keys($mock_posts);
        }
    }
    public function have_posts() { return count($this->posts) > 0; }
}

// Mock other classes
class Rss_Fetcher {
    public static function scrape_og_image($url) { return 'http://scraped-img'; }
    public static function get_smart_fallback_image($title) { return 'http://fallback-img'; }
}

class License_Manager {
    public static function is_licensed() { return true; }
    public static function increment_published_count() {}
}

class Gemini_Translator {
    public static $mock_responses = [];
    public static function rewrite_article($title, $desc, $content, $api_key, $tone, $cats, $lang) {
        if (isset(self::$mock_responses[$title])) {
            return self::$mock_responses[$title];
        }
        return [
            'title' => $title . " (AI)",
            'summary' => $desc . " (AI)",
            'categories' => ['General'],
            'tags' => ['news']
        ];
    }
}

require_once AINAP_PATH . 'includes/class-logger.php';
require_once AINAP_PATH . 'includes/class-post-publisher.php';
require_once AINAP_PATH . 'includes/class-plugin.php';

use AINAP\Includes\Plugin;
use AINAP\Includes\Post_Publisher;
use AINAP\Includes\Logger;

$plugin = new Plugin();

echo "=== AUDIT START ===\n\n";

// --- TEST 1: OLD NEWS WITH CURRENT DATE ---
echo "Test 1: Historical article (Sheikh Hasina as PM) with today's date\n";
$today = date('Y-m-d H:i:s');
$old_article = [
    'title' => 'PM Sheikh Hasina chairs cabinet meeting',
    'link' => 'http://site.com/old',
    'guid' => 'old-guid',
    'description' => 'Prime Minister Sheikh Hasina today presided over the regular cabinet meeting...',
    'content' => 'Content...',
    'published_at' => $today
];

// Current logic:
$freshness_hours = 24;
$pub_timestamp = strtotime($old_article['published_at']);
$time_diff = time() - $pub_timestamp;
echo "PubDate: " . $old_article['published_at'] . "\n";
echo "Time Diff: $time_diff seconds\n";
echo "Freshness Window: " . ($freshness_hours * 3600) . " seconds\n";

if ($time_diff <= $freshness_hours * 3600) {
    echo "RESULT: PASSED FRESHNESS CHECK (WRONG! Should be rejected based on context)\n";
} else {
    echo "RESULT: REJECTED\n";
}
echo "\n";

// --- TEST 2: DUPLICATE AI REWRITE ---
echo "Test 2: Different RSS titles rewriting to same AI title\n";
$art1 = [
    'title' => 'Tigers win cup',
    'link' => 'http://site.com/1',
    'guid' => 'g1',
    'description' => 'Desc...',
    'content' => 'Content...',
    'published_at' => $today
];
$art2 = [
    'title' => 'Bangladesh victory',
    'link' => 'http://site.com/2',
    'guid' => 'g2',
    'description' => 'Desc...',
    'content' => 'Content...',
    'published_at' => $today
];

Gemini_Translator::$mock_responses['Tigers win cup'] = [
    'title' => 'Bangladesh secures historic Asia Cup victory',
    'summary' => 'Summary...',
    'categories' => ['Sports'],
    'tags' => ['victory']
];
Gemini_Translator::$mock_responses['Bangladesh victory'] = [
    'title' => 'Bangladesh secures historic Asia Cup victory',
    'summary' => 'Summary...',
    'categories' => ['Sports'],
    'tags' => ['victory']
];

echo "Processing Article 1...\n";
if (!Post_Publisher::is_duplicate($art1['link'], $art1['guid'], $art1['title'])) {
    $rewritten1 = Gemini_Translator::rewrite_article($art1['title'], $art1['description'], $art1['content'], '', '', [], 'bn');
    $post_id1 = Post_Publisher::publish(['title' => $rewritten1['title'], 'original_title' => $art1['title'], 'original_url' => $art1['link'], 'guid' => $art1['guid']]);
    update_post_meta($post_id1, '_ainap_original_title', $art1['title']);
    echo "Article 1 Published: " . $rewritten1['title'] . "\n";
}

echo "Processing Article 2...\n";
$is_dup_before = Post_Publisher::is_duplicate($art2['link'], $art2['guid'], $art2['title']);
echo "Duplicate check BEFORE AI rewrite: " . ($is_dup_before ? 'TRUE' : 'FALSE') . "\n";

if (!$is_dup_before) {
    $rewritten2 = Gemini_Translator::rewrite_article($art2['title'], $art2['description'], $art2['content'], '', '', [], 'bn');
    echo "AI Rewritten Title: " . $rewritten2['title'] . "\n";
    
    // Simulating missing secondary check
    $post_id2 = Post_Publisher::publish(['title' => $rewritten2['title'], 'original_title' => $art2['title'], 'original_url' => $art2['link'], 'guid' => $art2['guid']]);
    echo "Article 2 Published: " . $rewritten2['title'] . "\n";
    echo "RESULT: FAIL (Two identical AI titles published in DB)\n";
}

echo "\nDatabase Content:\n";
foreach ($mock_posts as $id => $p) {
    echo "Post ID $id: " . $p['title'] . "\n";
}

