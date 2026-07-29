<?php
require_once('wp-load.php');
require_once('wp-content/plugins/ai-news-auto-publisher/includes/class-gemini-client.php');
use AINAP\Includes\Gemini_Client;

$model = Gemini_Client::get_model();
echo "Gemini_Client::get_model() returned: " . $model . "\n";

$settings = get_option('ainap_settings', []);
echo "ainap_settings['gemini_model'] is: " . ($settings['gemini_model'] ?? 'NOT SET') . "\n";
exit;
?>
