<?php
require_once('wp-load.php');
$settings = get_option('ainap_settings', []);
echo "Settings dump: " . json_encode($settings) . "\n";
exit;
?>
