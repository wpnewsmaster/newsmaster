<?php
// Look for recent log files
$log_dir = 'extracted_plugin_local/wp-newsmaster/logs/';
if (is_dir($log_dir)) {
    $files = glob($log_dir . '*.log');
    foreach ($files as $file) {
        $content = file_get_contents($file);
        if (strpos($content, 'HARD STOP') !== false || strpos($content, 'too short') !== false || strpos($content, 'Retry 1 triggered') !== false) {
            echo "Found in $file\n";
            // print lines with HARD STOP or too short or Retry 1
            $lines = explode("\n", $content);
            foreach ($lines as $line) {
                if (strpos($line, 'HARD STOP') !== false || strpos($line, 'too short') !== false || strpos($line, 'Retry 1 triggered') !== false) {
                    echo $line . "\n";
                }
            }
        }
    }
}
