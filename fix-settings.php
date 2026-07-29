<?php
require_once('wp-load.php');
$settings = get_option('ainap_settings', []);
$settings['gemini_model'] = 'gemini-2.5-flash';
update_option('ainap_settings', $settings);
echo "Settings updated.";
exit;
?>
