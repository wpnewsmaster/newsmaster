<?php
// Mock WP Environment
define('ABSPATH', __DIR__ . '/');

class WP_Error {
    public $code, $message;
    public function __construct($code, $message) {
        $this->code = $code; $this->message = $message;
    }
}
function is_wp_error($thing) { return $thing instanceof WP_Error; }

function __($text, $domain) { return $text; }
function esc_html__($text, $domain) { return $text; }
function sprintf($format, ...$args) { return \sprintf($format, ...$args); }
function sanitize_text_field($str) { return strip_tags($str); }
function sanitize_title($str) { return strtolower(str_replace(' ', '-', $str)); }
function get_option($key, $default = false) { 
    global $mock_options; 
    return isset($mock_options[$key]) ? $mock_options[$key] : $default; 
}
function wp_insert_post($postarr, $wp_error = false) {
    global $mock_inserted_posts;
    $id = count($mock_inserted_posts) + 1;
    $mock_inserted_posts[$id] = $postarr;
    return $id;
}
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
function set_post_thumbnail($post, $thumbnail_id) { }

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
function wp_remote_post($url, $args = []) {
    global $mock_remote_post_responses;
    return isset($mock_remote_post_responses[$url]) ? $mock_remote_post_responses[$url] : new WP_Error('timeout', 'timeout');
}

class WP_Query {
    public $posts = [];
    public function __construct($args) {
        global $mock_inserted_posts, $mock_post_meta;
        // Super basic mock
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

// Mock Logger
namespace AINAP\Includes;
class Logger {
    public static function log($msg, $type) { echo "[LOG $type] $msg\n"; }
}

require_once __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-rss-fetcher.php';
require_once __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php';
require_once __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-gemini-translator.php';

echo "WP Environment Mocked Successfully.\n";
