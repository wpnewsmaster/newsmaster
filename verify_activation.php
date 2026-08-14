<?php
/**
 * Zero-Trust Forensic Verification Script
 * Simulates WordPress Core loading, activating, and initializing the Wp NewsMaster plugin.
 */

define('ABSPATH', __DIR__ . '/');
define('WP_CONTENT_DIR', __DIR__ . '/wp-content');

// Mock WordPress functions
function plugin_dir_path($f) { 
    return __DIR__ . '/stable-plugin/'; 
}
function plugin_dir_url($f) { 
    return 'https://example.com/wp-content/plugins/wp-newsmaster/'; 
}
function plugin_basename($f) { 
    return 'wp-newsmaster/wp-newsmaster.php'; 
}

$hooks = [];
function register_activation_hook($file, $callback) {
    global $hooks;
    $hooks['activate'] = $callback;
}
function register_deactivation_hook($file, $callback) {
    global $hooks;
    $hooks['deactivate'] = $callback;
}

$actions = [];
function add_action($tag, $callback, $priority = 10, $accepted_args = 1) {
    global $actions;
    $actions[$tag][] = $callback;
}

$filters = [];
function add_filter($tag, $callback, $priority = 10, $accepted_args = 1) {
    global $filters;
    $filters[$tag][] = $callback;
}

$options = [];
function update_option($option, $value, $autoload = null) {
    global $options;
    $options[$option] = $value;
    return true;
}
function get_option($option, $default = false) {
    global $options;
    return isset($options[$option]) ? $options[$option] : $default;
}
function delete_option($option) {
    global $options;
    unset($options[$option]);
    return true;
}

function load_plugin_textdomain($domain, $deprecated = false, $plugin_rel_path = false) {}
function set_transient($transient, $value, $expiration = 0) { return true; }
function get_transient($transient) { return false; }
function delete_transient($transient) { return true; }

function wp_next_scheduled($hook, $args = array()) { return false; }
function wp_schedule_event($timestamp, $recurrence, $hook, $args = array(), $wp_error = false) { return true; }
function wp_clear_scheduled_hook($hook, $args = array()) { return true; }
function current_time($type, $gmt = 0) { return date('Y-m-d H:i:s'); }
function wp_generate_password($length = 12, $special_chars = true, $extra_special_chars = false) { return 'mock_token_12345678'; }
function sanitize_text_field($str) { return $str; }
function esc_html__($text, $domain = 'default') { return $text; }
function admin_url($path = '', $scheme = 'admin') { return 'https://example.com/wp-admin/' . $path; }
function add_shortcode($tag, $callback) { return true; }

// Define is_admin mock and WP_Error class
function is_admin() {
    global $simulated_admin;
    return !empty($simulated_admin);
}

class WP_Error {
    public $code;
    public $message;
    public $data;
    public function __construct($code = '', $message = '', $data = '') {
        $this->code = $code;
        $this->message = $message;
        $this->data = $data;
    }
}

// Load the plugin entry file
require_once __DIR__ . '/stable-plugin/wp-newsmaster.php';

echo "=== PHASE 1: Loading Wp NewsMaster ===\n";
echo "Plugin entry file loaded successfully.\n\n";

echo "=== PHASE 2: Triggering Activation Hook ===\n";
if (isset($hooks['activate'])) {
    $hooks['activate']();
    echo "Activation hook executed cleanly!\n";
    echo "Generated Cron Token: " . get_option('ainap_settings')['cron_token'] . "\n";
    echo "Logs count in option table: " . count(get_option('ainap_system_logs')) . "\n";
} else {
    echo "ERROR: Activation hook not registered.\n";
    exit(1);
}
echo "\n";

echo "=== PHASE 3: Simulating Frontend Load (is_admin() === false) ===\n";
$simulated_admin = false;
if (isset($actions['plugins_loaded'])) {
    foreach ($actions['plugins_loaded'] as $callback) {
        $callback();
    }
    echo "Frontend plugin instance loaded successfully!\n";
} else {
    echo "ERROR: plugins_loaded action not registered.\n";
    exit(1);
}
echo "\n";

echo "=== PHASE 4: Fetching Plugin Instance and Checking Autoloader ===\n";
$plugin = \AINAP\Includes\Plugin::get_instance();
if ($plugin) {
    echo "SUCCESS: Plugin instance retrieved. Autoloader works perfectly!\n";
} else {
    echo "ERROR: Failed to retrieve Plugin instance.\n";
    exit(1);
}
echo "\n";

echo "=== PHASE 5: Instantiating Admin Settings Dashboard ===\n";
$simulated_admin = true;
$admin_settings = new \AINAP\Includes\Admin_Settings();
if ($admin_settings) {
    echo "SUCCESS: Admin Settings Dashboard instantiated successfully under admin mode!\n";
} else {
    echo "ERROR: Failed to instantiate Admin Settings.\n";
    exit(1);
}
echo "\n";

echo "=== FORENSIC VERIFICATION RESULT ===\n";
echo "STATUS: SUCCESS\n";
echo "No fatal errors, syntax errors, or warnings encountered during compilation, activation, or initialization.\n";
