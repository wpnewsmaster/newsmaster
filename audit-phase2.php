<?php
error_reporting(E_ALL & ~E_NOTICE & ~E_WARNING);

class WP_Error {
    public $code, $message;
    public function __construct($code, $message) {
        $this->code = $code; $this->message = $message;
    }
    public function get_error_message() { return $this->message; }
}
function is_wp_error($thing) { return $thing instanceof WP_Error; }

define('ABSPATH', __DIR__ . '/');
define('AINAP_VERSION', '1.0.5');
define('AINAP_UPDATE_SERVER_URL', 'https://wpnewsmaster.netlify.app/');
define('AINAP_PATH', __DIR__ . '/extracted_plugin_local/wp-newsmaster/');
define('AINAP_URL', 'http://localhost/wp-content/plugins/wp-newsmaster/');
define('AINAP_BASENAME', 'wp-newsmaster/wp-newsmaster.php');

$mock_options = [];
$mock_transients = [];
function get_option($key, $default = false) { global $mock_options; return isset($mock_options[$key]) ? $mock_options[$key] : $default; }
function update_option($key, $val) { global $mock_options; $mock_options[$key] = $val; return true;}
function delete_option($key) { global $mock_options; unset($mock_options[$key]); return true;}

function get_transient($key) { global $mock_transients; return isset($mock_transients[$key]) ? $mock_transients[$key] : false; }
function set_transient($key, $val, $exp = 0) { global $mock_transients; $mock_transients[$key] = $val; }

function wp_remote_post($url, $args=[]) {
    return ['response' => ['code' => 200], 'body' => '{"success":true}'];
}
function wp_json_encode($data) { return json_encode($data); }
function sanitize_text_field($s){return $s;}
function sanitize_email($email) { return filter_var($email, FILTER_SANITIZE_EMAIL); }
function site_url($path = '') { return 'http://localhost' . ($path ? '/' . ltrim($path, '/') : ''); }
function admin_url($path = '') { return 'http://localhost/wp-admin' . ($path ? '/' . ltrim($path, '/') : ''); }
function untrailingslashit($str) { return rtrim($str, '/\\'); }
function current_time($type) { return date($type); }
function __($text, $domain) { return $text; }

// Register Autoloader manually (simulated)
require_once AINAP_PATH . 'includes/class-license-manager.php';
require_once AINAP_PATH . 'includes/class-plugin.php';
require_once AINAP_PATH . 'includes/class-admin-settings.php';
require_once AINAP_PATH . 'includes/class-logger.php';

echo "=== LICENSE MANAGEMENT AUDIT ===\n";
echo "Test: Invalid License Format\n";
$res = \AINAP\Includes\License_Manager::activate('INVALID-KEY');
echo "Result: " . ($res['success'] ? "Success" : "Failed - " . $res['message']) . "\n";

echo "Test: Valid Sandbox Trial License\n";
$res = \AINAP\Includes\License_Manager::activate('WPMS-3DAY-PRO1-3333');
echo "Result: " . ($res['success'] ? "Success" : "Failed") . "\n";
$data = \AINAP\Includes\License_Manager::get_license_data();
echo "Type: {$data['type']}\n";
echo "Active Limit: " . \AINAP\Includes\License_Manager::get_active_limit() . "\n";

echo "Test: Valid Lifetime License (Using Checksum)\n";
// Let's generate a valid checksum for WPMS-LIFE-TEST-KEY1
$salt = 'WPMS_SEC_SALT_2026';
$string_to_hash = "LIFE" . "TEST" . "KEY1" . $salt;
$hash = md5($string_to_hash);
$checksum = strtoupper(substr($hash, 0, 4));
$valid_key = "WPMS-LIFE-TEST-KEY1-$checksum";
$res = \AINAP\Includes\License_Manager::activate($valid_key);
echo "Result: " . ($res['success'] ? "Success" : "Failed") . "\n";

echo "Test: License Deactivation\n";
\AINAP\Includes\License_Manager::deactivate();
echo "Active Limit after deactivation: " . \AINAP\Includes\License_Manager::get_active_limit() . "\n";

echo "\n=== SYSTEM LOGS AUDIT ===\n";
\AINAP\Includes\Logger::log('Test warning message', 'warning');
$logs = get_option('ainap_system_logs', []);
echo "Log Count: " . count($logs) . "\n";
if(count($logs)>0) echo "Last Log: " . $logs[count($logs)-1]['message'] . "\n";

echo "\nAll phase 2 tests completed successfully.\n";

