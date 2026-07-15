<?php
define('ABSPATH', __DIR__);
function plugin_dir_path($f) { return __DIR__ . '/extracted_plugin_local/wp-newsmaster/'; }
function plugin_dir_url($f) { return 'http://localhost/wp-content/plugins/wp-newsmaster/'; }
function plugin_basename($f) { return 'wp-newsmaster/wp-newsmaster.php'; }
function register_activation_hook($f, $cb) {}
function register_deactivation_hook($f, $cb) {}
function add_action($tag, $cb, $priority = 10, $accepted_args = 1) {}
function add_filter($tag, $cb, $priority = 10, $accepted_args = 1) {}
function load_plugin_textdomain() {}
function update_option() {}
function add_shortcode() {}
function set_transient() {}
function get_transient() { return false; }
function delete_transient() {}
function flush_rewrite_rules() {}
function wp_next_scheduled() { return false; }
function wp_schedule_event() {}
function wp_clear_scheduled_hook() {}
function current_time() { return '2025-01-01 00:00:00'; }
function wp_generate_password() { return 'password'; }
function sanitize_text_field($v) { return $v; }

function is_admin() { return false; } // Frontend!
function get_option() { return ['translation_mode' => 'multi', 'primary_lang' => 'en']; }
global $wp_query;
$wp_query = null; // Uninitialized WP_Query!
function get_query_var($var) { global $wp_query; return $wp_query->get($var); }

require_once './extracted_plugin_local/wp-newsmaster/wp-newsmaster.php';
$plugin = \AINAP\Includes\Plugin::get_instance();
$plugin->filter_gettext('Hello', 'Hello', 'default');
echo "SUCCESS!\n";
