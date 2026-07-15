<?php
// Script to trigger news publishing and output logs for verification
define( 'WP_USE_THEMES', false );
require_once( 'wp-load.php' );

use AINAP\Includes\Plugin;
use AINAP\Includes\Logger;

// Ensure we have access to the plugin classes
require_once( __DIR__ . '/includes/class-plugin.php' );
require_once( __DIR__ . '/includes/class-logger.php' );
require_once( __DIR__ . '/includes/class-rss-fetcher.php' );
require_once( __DIR__ . '/includes/class-post-publisher.php' );
require_once( __DIR__ . '/includes/class-license-manager.php' );

// 1. Clear previous logs
Logger::clear();

// 2. Run the process
echo "Running news publishing process...\n";
$plugin = Plugin::get_instance();
$result = $plugin->run_news_publishing_process();
echo "Process completed.\n";

// 3. Print logs
$logs = Logger::get_logs();
echo "Logs:\n";
foreach ($logs as $log) {
    echo sprintf("[%s] [%s] [%s] %s\n", $log['time'], $log['type'], $log['trace_id'], $log['message']);
}
?>
