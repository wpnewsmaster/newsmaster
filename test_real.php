<?php
namespace {
    define( 'ABSPATH', __DIR__ );
    function esc_url($s) { return $s; }
    function esc_html($s) { return $s; }
    function wp_kses_post($s) { return $s; }
    function sanitize_text_field($s) { return $s; }
    function sanitize_textarea_field($s) { return $s; }
    function is_wp_error($thing) { return false; }
    function wp_json_encode($data) { return json_encode($data); }
    function current_time($type) { return date('Y-m-d H:i:s'); }
    function update_option($k, $v) {}
    function get_option($k, $default=false) { return $default; }
    function wp_remote_retrieve_response_code($response) { return isset($response['response']['code']) ? $response['response']['code'] : 200; }
    function wp_remote_retrieve_body($response) { return isset($response['body']) ? $response['body'] : ''; }
    function wp_remote_retrieve_header($response, $h) { return ''; }
    function wp_trim_words($s) { return $s; }
    function wp_strip_all_tags($s) { return strip_tags($s); }

    function wp_remote_post($url, $args) {
        $opts = [
            "http" => [
                "method" => "POST",
                "header" => "Content-Type: application/json\r\n",
                "content" => $args['body'],
                "ignore_errors" => true,
                "timeout" => 30
            ]
        ];
        $context = stream_context_create($opts);
        $res = file_get_contents($url, false, $context);
        
        $code = 200;
        if (isset($http_response_header) && is_array($http_response_header)) {
            foreach ($http_response_header as $header) {
                if (preg_match('/^HTTP\/\d(?:\.\d)?\s+(\d+)/', $header, $matches)) {
                    $code = intval($matches[1]);
                    break;
                }
            }
        }
        return ['response' => ['code' => $code], 'body' => $res];
    }
    
    function wp_remote_get($url, $args=[]) { 
        $opts = [
            "http" => [
                "method" => "GET",
                "ignore_errors" => true,
                "timeout" => 10
            ]
        ];
        $context = stream_context_create($opts);
        $res = file_get_contents($url, false, $context);
        
        $code = 200;
        if (isset($http_response_header) && is_array($http_response_header)) {
            foreach ($http_response_header as $header) {
                if (preg_match('/^HTTP\/\d(?:\.\d)?\s+(\d+)/', $header, $matches)) {
                    $code = intval($matches[1]);
                    break;
                }
            }
        }
        return ['response' => ['code' => $code], 'body' => $res];
    }

    function wp_insert_post($post) { return 12345; }
    function __($s) { return $s; }
    function get_bloginfo($s) { return "Test Site"; }
    function update_post_meta($id, $k, $v) {}
}

namespace AINAP\Includes {
    define( 'AINAP_LOG_DIR', __DIR__ . '/logs' );
    @mkdir(AINAP_LOG_DIR);
    
    class Logger {
        public static function log($msg, $type, $trace) { echo "LOG: [$type] $msg\n"; }
        public static function log_pipeline_failure($data) { echo "PIPELINE FAILURE: " . json_encode($data) . "\n"; }
        public static function save_stage_debug_file($t, $f, $d) {}
    }

    class WP_Error { public $code; public $msg; public function __construct($c, $m) { $this->code = $c; $this->msg = $m; } }
    class Quota_Manager {
        public static function block_until($s) {}
        public static function is_blocked() { return false; }
    }

    require_once __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-gemini-translator.php';

    $api_key = getenv('GEMINI_API_KEY');
    if (empty($api_key)) { die("NO API KEY"); }

    $rss_item = [
        'title' => 'BBC News: Major discovery in quantum computing',
        'summary' => 'Scientists have just announced a major discovery in quantum computing today.',
        'pubDate' => \current_time('mysql'),
        'link' => 'https://bbc.com/news/123'
    ];

    echo "--- STARTING REAL GEMINI CALL ---\n";
    $rewritten = Gemini_Translator::rewrite_article($rss_item["title"], $rss_item["summary"], "", $api_key, "standard", [], "English", "trace_123");

    echo "--- GEMINI OUTPUT ---\n";
    print_r($rewritten);

    echo "--- PUBLISHING DECISION LOGIC ---\n";
    if (is_array($rewritten)) {
        $event_status        = isset( $rewritten['event_status'] ) ? strtoupper( $rewritten['event_status'] ) : 'CURRENT_EVENT';
        $event_status_reason = isset( $rewritten['event_status_reason'] ) ? $rewritten['event_status_reason'] : 'Current news event.';
        $is_historical       = isset( $rewritten['is_historical'] ) ? (bool) $rewritten['is_historical'] : false;
        $rss_pub_date        = $rss_item['pubDate'];
        $current_date        = \current_time( 'Y-m-d H:i:s' );
        $should_reject = ( $event_status === 'ARCHIVAL_NEWS' || ( $is_historical === true && $event_status !== 'CURRENT_EVENT' && $event_status !== 'ONGOING_EVENT' && $event_status !== 'HISTORICAL_REFERENCE_ONLY' ) );

        $publish_decision = $should_reject ? 'REJECT (Archival News Detected)' : 'ALLOW (Fresh/Current Event or Historical Context Only)';
        echo "- Publish Decision: $publish_decision\n";
        if (!$should_reject) {
            echo "wp_insert_post() executes.\n";
            echo "Post ID generated: 12345\n";
        }
    } else {
        echo "Error calling Gemini.\n";
    }
}
