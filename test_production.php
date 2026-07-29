<?php
define( 'DOING_AJAX', true );
require_once '/var/www/html/wp-load.php';
require_once '/var/www/html/wp-admin/includes/admin.php';

wp_set_current_user( 1 );

$_POST['action'] = 'ainap_batch_process';
$_POST['nonce'] = 'fake_nonce';
$_POST['trace_id'] = 'prod_trace_UNIQUE_' . uniqid();

// 120 word article
$_POST['item'] = [
    'title' => 'UNIQUE TEST ' . uniqid(),
    'summary' => 'This is a unique test article. ' . str_repeat('The model demonstrates remarkable capabilities in zero-shot learning and multi-step logic. ', 8),
    'description' => 'This is a unique test article. ' . str_repeat('The model demonstrates remarkable capabilities in zero-shot learning and multi-step logic. ', 8),
    'content' => 'This is a unique test article. ' . str_repeat('The model demonstrates remarkable capabilities in zero-shot learning and multi-step logic. ', 8),
    'pubDate' => current_time('mysql'),
    'link' => 'https://example.com/unique-' . uniqid(),
    'guid' => 'https://example.com/unique-' . uniqid(),
    'image' => 'https://upload.wikimedia.org/wikipedia/commons/4/4d/OpenAI_Logo.svg'
];

echo "--- EXECUTING ajax_batch_process() ---\n";

$admin = new \AINAP\Includes\Admin_Settings();

add_filter('wp_die_ajax_handler', function() {
    return function($message, $title, $args) {
        echo "\n--- AJAX RESPONSE ---\n";
        echo is_string($message) ? $message : wp_json_encode($message);
        echo "\n";
        
        $logs = get_option('ainap_system_logs', []);
        
        echo "\n=================================================================\n";
        echo "   WP NewsMaster - Live Production Logs (Database)               \n";
        echo "=================================================================\n";
        foreach ($logs as $log) {
            echo "[{$log['type']}] {$log['time']} | Trace: {$log['trace_id']} | {$log['message']}\n";
        }
        echo "=================================================================\n";
        
        exit;
    };
});

try {
    $admin->ajax_batch_process();
} catch (Exception $e) {
    echo "Exception: " . $e->getMessage() . "\n";
}
