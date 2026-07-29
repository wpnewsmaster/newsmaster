<?php
define('WP_USE_THEMES', false);
require_once('var/www/html/wp-load.php');
$settings = get_option('ainap_settings');
echo "API Key: " . ($settings['api_key'] ?? 'None') . "\n";
if (isset($settings['api_keys']) && is_array($settings['api_keys'])) {
    foreach ($settings['api_keys'] as $key) {
        echo "Additional Key: " . $key . "\n";
    }
} else {
    echo "No additional keys configured in 'api_keys' array.\n";
}
