<?php
require_once('var/www/html/wp-load.php');
$pool = get_option('ainap_gemini_key_pool');
echo "POOL KEYS:\n";
print_r($pool);
$settings = get_option('ainap_settings');
echo "SETTINGS:\n";
print_r($settings);
