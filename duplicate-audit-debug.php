<?php
error_reporting(E_ALL & ~E_NOTICE & ~E_WARNING);

define('ABSPATH', __DIR__ . '/');
define('AINAP_PATH', __DIR__ . '/extracted_plugin_local/wp-newsmaster/');

$mock_options = ['ainap_settings' => ['freshness_window_hours' => 24]];
function get_option($key, $default = false) { global $mock_options; return isset($mock_options[$key]) ? $mock_options[$key] : $default; }
function update_option($key, $val) { return true;}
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

class MockDB {
    public $posts;
    public $prefix = 'wp_';
    public function get_var($sql) { return null; }
    public function prepare() { return ''; }
}
$wpdb = new MockDB();
global $wpdb;

$mock_posts = [];
$mock_postmeta = [];
function wp_insert_post($args, $return_error) {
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

// Mock WP_Query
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
        } elseif (!isset($args['meta_key'])) {
            // Recent query
            $this->posts = array_keys($mock_posts);
        }
    }
    public function have_posts() { return count($this->posts) > 0; }
}

class Logger {
    public static function log($msg, $type) { echo "Logger ($type): $msg\n"; }
}

require_once AINAP_PATH . 'includes/class-license-manager.php';
require_once AINAP_PATH . 'includes/class-post-publisher.php';

$title = 'Bangladesh victory';
$orig_title = 'Tigers win cup';
$pub_title = 'Bangladesh secures historic Asia Cup victory';

echo "Jaccard/Containment (orig): ";
print_r(\AINAP\Includes\Post_Publisher::calculate_title_similarity($title, $orig_title));

echo "Jaccard/Containment (pub): ";
print_r(\AINAP\Includes\Post_Publisher::calculate_title_similarity($title, $pub_title));

global $mock_posts, $mock_postmeta;
$mock_posts[1] = ['post_title' => 'Bangladesh secures historic Asia Cup victory'];
$mock_postmeta[1] = [
    '_ainap_source_link_hash' => md5('http://siteC.com/news1'),
    '_ainap_source_guid' => 'gC1-bn',
    '_ainap_original_title' => 'Tigers win cup'
];
var_dump(\AINAP\Includes\Post_Publisher::is_duplicate('http://siteC.com/news2', 'gC2', 'Bangladesh victory'));
