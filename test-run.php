<?php
define('WP_USE_THEMES', false);
require('./wp-load.php');

$feeds = get_option('ainap_feeds', []);
print_r($feeds);
