<?php
// We will require class-gemini-client.php and class-key-pool-manager.php
// But we need to mock WP functions.

$logs = [];

function get_option($option, $default = false) {
    if ($option === 'ainap_gemini_key_pool') {
        return [
            'k1' => ['key' => 'KEY_A_MOCK', 'enabled' => true],
            'k2' => ['key' => 'KEY_B_MOCK', 'enabled' => true]
        ];
    }
    if ($option === 'ainap_settings') {
        return ['api_key' => 'LEGACY_KEY'];
    }
    return $default;
}

function update_option($option, $value) {
    return true;
}

function get_transient($transient) {
    return false;
}

function set_transient($transient, $value, $expiration) {
    global $logs;
    $logs[] = "Set transient $transient (blocked for $expiration s)";
    return true;
}

function delete_transient($t) { return true; }
function current_time($type) { return date('Y-m-d H:i:s'); }
function is_wp_error($thing) { return is_a($thing, 'WP_Error'); }
function wp_json_encode($data) { return json_encode($data); }

class WP_Error {
    public $code, $msg, $data;
    public function __construct($code, $msg, $data = []) {
        $this->code = $code; $this->msg = $msg; $this->data = $data;
    }
    public function get_error_code() { return $this->code; }
    public function get_error_message() { return $this->msg; }
}

function wp_remote_post($url, $args) {
    global $logs;
    $logs[] = ">>> wp_remote_post called with URL: " . $url;
    // Simulate HTTP 429 Quota Error from Google
    return (object)[
        'code' => 429,
        'body' => json_encode(['error' => ['code' => 429, 'status' => 'RESOURCE_EXHAUSTED', 'message' => 'Quota exceeded']])
    ];
}

function wp_remote_retrieve_response_code($response) { return $response->code; }
function wp_remote_retrieve_headers($response) { return []; }
function wp_remote_retrieve_body($response) { return $response->body; }
function wp_remote_retrieve_header($response, $header) { return ''; }

namespace AINAP\Includes {
    class Logger {
        public static function log($msg, $type, $trace) {
            global $logs;
            if (strpos($msg, 'Selected healthy key') !== false || strpos($msg, 'API 429 ROTATION') !== false) {
                $logs[] = "LOG: " . $msg;
            }
        }
    }
}

// Load the classes
require_once 'wp-content/plugins/ai-news-auto-publisher/includes/class-key-pool-manager.php';
require_once 'wp-content/plugins/ai-news-auto-publisher/includes/class-gemini-client.php';

// Trigger
Gemini_Client::request(['prompt' => 'test'], 'TR-TEST', 'gemini-2.5-flash');

echo "RUNTIME PROOF OF ROTATION:\n";
global $logs;
foreach ($logs as $l) {
    echo $l . "\n";
}
