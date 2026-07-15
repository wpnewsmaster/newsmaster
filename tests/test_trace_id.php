<?php
require_once( __DIR__ . '/../extracted_plugin_local/wp-newsmaster/includes/class-logger.php' );
use AINAP\Includes\Logger;

// Simulate processing
$trace_id = 'AINAP-' . bin2hex(random_bytes(4));
Logger::trace($trace_id, 'RSS Fetch started');
Logger::trace($trace_id, 'Duplicate Check started');
Logger::trace($trace_id, 'AI Rewrite started');
Logger::trace($trace_id, 'Completed');

$logs = Logger::get_logs();
echo "Logs Check:\n";
foreach ($logs as $log) {
    echo sprintf("[%s] [Trace: %s] %s\n", $log['type'], $log['trace_id'], $log['message']);
}
?>
