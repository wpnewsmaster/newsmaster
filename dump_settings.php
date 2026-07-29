<?php
define('WP_USE_THEMES', false);
require_once('/var/www/html/wp-load.php');
$settings = get_option('ainap_settings');
print_r($settings);
