<?php
$files = [
    __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php',
    __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-rss-fetcher.php',
    __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-plugin.php',
];

foreach ($files as $file) {
    if (!file_exists($file)) continue;
    $content = file_get_contents($file);
    $lines = explode("\n", $content);
    $new_lines = [];
    $current_function = 'unknown';

    foreach ($lines as $i => $line) {
        if (preg_match('/function\s+([a-zA-Z0-9_]+)/', $line, $matches)) {
            $current_function = $matches[1];
        }
        
        if (preg_match('/^(\s*)return(\s+.*|;)/', $line, $matches)) {
            $indent = $matches[1];
            $line_number = $i + 1; // plus 1 for 1-based indexing
            // Since we don't know the exact reason, we use a generic placeholder that the developer can fill or just the line content.
            $escaped_line = addslashes(trim($line));
            $log_stmt = "{$indent}\\AINAP\\Includes\\Logger::log('EXIT STAGE: Execution Exit | FUNCTION: ' . __FUNCTION__ . ' | LINE: {$line_number} | REASON: Executing return statement: {$escaped_line}', 'debug');";
            $new_lines[] = $log_stmt;
        }
        $new_lines[] = $line;
    }
    file_put_contents($file, implode("\n", $new_lines));
    echo "Instrumented $file\n";
}
