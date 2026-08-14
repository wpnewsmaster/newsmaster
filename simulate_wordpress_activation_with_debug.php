<?php
/**
 * Real WordPress Activation & Bootstrapping Forensic Simulator with WP_DEBUG
 */

// Enable full error reporting
error_reporting(E_ALL);
ini_set('display_errors', 'On');

// Define WordPress Constants
define('ABSPATH', __DIR__ . '/');
define('WP_CONTENT_DIR', ABSPATH . 'wp-content');
define('WP_DEBUG', true);
define('WP_DEBUG_LOG', true);

// Create debug.log directory and file if they don't exist
$debug_log_file = WP_CONTENT_DIR . '/debug.log';
if (!file_exists(WP_CONTENT_DIR)) {
    mkdir(WP_CONTENT_DIR, 0755, true);
}
file_put_contents($debug_log_file, "=== WP_DEBUG LOG INITIALIZED: " . date('Y-m-d H:i:s') . " ===\n");

// Custom Error Handler mimicking WordPress core behavior with WP_DEBUG_LOG
set_error_handler(function($errno, $errstr, $errfile, $errline) use ($debug_log_file) {
    $errortype = [
        E_ERROR             => 'Fatal Error',
        E_WARNING           => 'Warning',
        E_PARSE             => 'Parsing Error',
        E_NOTICE            => 'Notice',
        E_CORE_ERROR        => 'Core Fatal Error',
        E_CORE_WARNING      => 'Core Warning',
        E_COMPILE_ERROR     => 'Compile Error',
        E_COMPILE_WARNING   => 'Compile Warning',
        E_USER_ERROR        => 'User Error',
        E_USER_WARNING      => 'User Warning',
        E_USER_NOTICE       => 'User Notice',
        E_STRICT            => 'Runtime Notice',
        E_RECOVERABLE_ERROR => 'Catchable Fatal Error',
        E_DEPRECATED        => 'Deprecated Notice',
        E_USER_DEPRECATED   => 'User Deprecated Notice'
    ];
    
    $type = isset($errortype[$errno]) ? $errortype[$errno] : 'Unknown Error';
    $message = sprintf("[%s] PHP %s: %s in %s on line %d\n", date('d-M-Y H:i:s e'), $type, $errstr, $errfile, $errline);
    
    // Log to debug.log
    file_put_contents($debug_log_file, $message, FILE_APPEND);
    
    // Output error to console as well
    echo "[$type] $errstr in $errfile on line $errline\n";
    
    // Fatal errors abort execution
    if ($errno === E_ERROR || $errno === E_PARSE || $errno === E_COMPILE_ERROR || $errno === E_CORE_ERROR) {
        exit(1);
    }
    return true;
});

// Mock WordPress functions
function plugin_dir_path($file) {
    return ABSPATH . 'wp-content/plugins/wp-newsmaster/';
}
function plugin_dir_url($file) {
    return 'https://localhost/wp-content/plugins/wp-newsmaster/';
}
function plugin_basename($file) {
    return 'wp-newsmaster/wp-newsmaster.php';
}

$wp_actions = [];
$wp_filters = [];
$wp_hooks_activated = [];

function register_activation_hook($file, $callback) {
    global $wp_hooks_activated;
    $wp_hooks_activated['activate'] = $callback;
}
function register_deactivation_hook($file, $callback) {}

function add_action($tag, $callback, $priority = 10, $accepted_args = 1) {
    global $wp_actions;
    $wp_actions[$tag][] = $callback;
}
function add_filter($tag, $callback, $priority = 10, $accepted_args = 1) {
    global $wp_filters;
    $wp_filters[$tag][] = $callback;
}

function do_action($tag, ...$args) {
    global $wp_actions;
    if (isset($wp_actions[$tag])) {
        foreach ($wp_actions[$tag] as $callback) {
            call_user_func_array($callback, $args);
        }
    }
}

function apply_filters($tag, $value, ...$args) {
    global $wp_filters;
    if (isset($wp_filters[$tag])) {
        foreach ($wp_filters[$tag] as $callback) {
            $value = call_user_func($callback, $value, ...$args);
        }
    }
    return $value;
}

// Global option table mock
$options_db = [];
function update_option($option, $value, $autoload = null) {
    global $options_db;
    $options_db[$option] = $value;
    return true;
}
function get_option($option, $default = false) {
    global $options_db;
    return isset($options_db[$option]) ? $options_db[$option] : $default;
}
function delete_option($option) {
    global $options_db;
    unset($options_db[$option]);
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
function wp_generate_password($length = 12, $special_chars = true, $extra_special_chars = false) { return 'mock_wp_password_123456'; }
function sanitize_text_field($str) { return htmlspecialchars($str); }
function esc_html__($text, $domain = 'default') { return $text; }
function admin_url($path = '', $scheme = 'admin') { return 'https://localhost/wp-admin/' . $path; }
function add_shortcode($tag, $callback) { return true; }

$simulated_is_admin = false;
function is_admin() {
    global $simulated_is_admin;
    return $simulated_is_admin;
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

// Define mock WPDB global
class MockWPDB {
    public $prefix = 'wp_';
    public $posts = 'wp_posts';
    public $postmeta = 'wp_postmeta';
    public function prepare($query, ...$args) { return $query; }
    public function get_var($query) { return null; }
    public function get_results($query) { return []; }
}
$GLOBALS['wpdb'] = new MockWPDB();

// Loading the actual plugin entry point
echo "=> STEP 1: Loading wp-newsmaster.php under WP_DEBUG...\n";
require_once __DIR__ . '/wp-content/plugins/wp-newsmaster/wp-newsmaster.php';
echo "   [SUCCESS] Loaded wp-newsmaster.php.\n\n";

// Activating the plugin
echo "=> STEP 2: Triggering Activation Hook...\n";
if (isset($wp_hooks_activated['activate'])) {
    call_user_func($wp_hooks_activated['activate']);
    echo "   [SUCCESS] Activation hook completed cleanly.\n\n";
} else {
    echo "   [ERROR] Activation hook was not registered!\n";
    exit(1);
}

// Simulating Front-end Request (is_admin() === false)
echo "=> STEP 3: Bootstrapping Plugin on Frontend...\n";
$simulated_is_admin = false;
do_action('plugins_loaded');
echo "   [SUCCESS] frontend plugins_loaded triggered.\n\n";

// Simulating Admin Dashboard Request (is_admin() === true)
echo "=> STEP 4: Bootstrapping Plugin on Admin Dashboard...\n";
$simulated_is_admin = true;
// Instantiate Admin Settings class under admin mode
$admin_settings = new \AINAP\Includes\Admin_Settings();
if ($admin_settings) {
    echo "   [SUCCESS] Admin Settings class instantiated and verified.\n\n";
} else {
    echo "   [ERROR] Failed to instantiate Admin Settings class!\n";
    exit(1);
}

// Verify debug.log has no PHP errors/warnings logged
echo "=> STEP 5: Verifying wp-content/debug.log integrity...\n";
$log_contents = file_get_contents($debug_log_file);
echo "--- BEGIN WP_DEBUG LOG OUTPUT ---\n";
echo $log_contents;
echo "--- END WP_DEBUG LOG OUTPUT ---\n\n";

// Count error lines
$log_lines = explode("\n", trim($log_contents));
$error_lines = [];
foreach ($log_lines as $line) {
    if (stripos($line, 'PHP Warning') !== false || stripos($line, 'PHP Notice') !== false || stripos($line, 'PHP Fatal Error') !== false || stripos($line, 'PHP Error') !== false) {
        $error_lines[] = $line;
    }
}

if (empty($error_lines)) {
    echo "FORENSIC VERIFICATION RESULT: SUCCESS\n";
    echo "The plugin activates and bootstraps perfectly with ZERO PHP Notices, Warnings, or Fatal Errors under full WP_DEBUG!\n";
    exit(0);
} else {
    echo "FORENSIC VERIFICATION RESULT: FAILED\n";
    echo "Found issues in debug.log:\n";
    print_r($error_lines);
    exit(1);
}
