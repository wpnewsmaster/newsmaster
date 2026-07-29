<?php
$file = '/app/applet/wp-content/plugins/ai-news-auto-publisher/includes/class-gemini-translator.php';
$content = file_get_contents($file);

// Find the loop and replace with Gemini_Client::request
$pattern = '/foreach\s*\(.*?\)\s*\{\s*foreach\s*\(.*?\)\s*\{\s*.*?\s*for\s*\(.*?\)\s*\{\s*.*?\s*\$response\s*=\s*\\wp_remote_post\(.*?\);\s*.*?\}/s';
$replacement = '$response = \AINAP\Includes\Gemini_Client::request($payload, $trace_id);';

$content = preg_replace($pattern, $replacement, $content);
file_put_contents($file, $content);
