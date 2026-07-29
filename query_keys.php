<?php
// Mock WP if needed, but let's just see if there's an sqlite DB
if (file_exists('var/www/html/wp-content/database/.ht.sqlite')) {
    $db = new SQLite3('var/www/html/wp-content/database/.ht.sqlite');
    $result = $db->query("SELECT option_name, option_value FROM wp_options WHERE option_name LIKE '%ainap%'");
    while ($row = $result->fetchArray()) {
        echo $row['option_name'] . "\n";
        if (strpos($row['option_name'], 'ainap_gemini_key_pool') !== false) {
            echo $row['option_value'] . "\n";
        }
    }
} else {
    echo "No DB found.\n";
}
