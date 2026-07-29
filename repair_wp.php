<?php
$file = '/app/applet/extracted_plugin_local/wp-newsmaster/wp-newsmaster.php';
$content = file_get_contents($file);
// Remove the broken end
$content = preg_replace('/\);\s*\} \);$/', ');', $content);
file_put_contents($file, $content);
?>
