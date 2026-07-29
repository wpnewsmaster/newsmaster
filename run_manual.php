<?php
define('WP_USE_THEMES', false);
require_once('/var/www/html/wp-load.php');
echo "WordPress loaded.\n";
try {
    $rss_fetcher = new \AINAP\Includes\RSS_Fetcher();
    $rss_fetcher->fetch_and_queue();
    echo "Fetched and queued.\n";
    $worker = new \AINAP\Includes\Background_Worker();
    $worker->process_queue();
    echo "Queue processed.\n";
} catch (Exception $e) {
    echo "Error: " . $e->getMessage() . "\n";
}
