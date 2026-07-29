const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-rss-fetcher.php", "utf8");

// Instrument discover_article_images
content = content.replace(
    /public static function discover_article_images\( \$url \) \{/g,
    (match) => match + `
        $__start_time = microtime(true);
        \\AINAP\\Includes\\Logger::log("ENTER:\\nFile: class-rss-fetcher.php\\nClass: Rss_Fetcher\\nMethod: discover_article_images\\nTimestamp: " . date('Y-m-d H:i:s'), 'audit');
    `
);

content = content.replace(
    /return \$candidates;/g,
    `\\AINAP\\Includes\\Logger::log("EXIT:\\nMethod: discover_article_images\\nDuration: " . (microtime(true) - $__start_time) . "s", 'audit');\n        return $candidates;`
);

// Instrument fetch_feed
content = content.replace(
    /public static function fetch_feed\( \$feed_url, \$limit = 10, \$trace_id = '' \) \{/g,
    (match) => match + `
        $__start_time_ff = microtime(true);
        \\AINAP\\Includes\\Logger::log("ENTER:\\nFile: class-rss-fetcher.php\\nClass: Rss_Fetcher\\nMethod: fetch_feed\\nTimestamp: " . date('Y-m-d H:i:s'), 'audit', $trace_id);
    `
);

// I need to be careful with return replacements if there are multiple.
// Rss_Fetcher::fetch_feed has several returns.
content = content.replace(
    /return \[\];/g,
    `{ \\AINAP\\Includes\\Logger::log("EXIT:\\nMethod: fetch_feed (empty)\\nDuration: " . (microtime(true) - $__start_time_ff) . "s", 'audit', $trace_id); return []; }`
);

// Instrument scrape_full_article_body
content = content.replace(
    /public static function scrape_full_article_body\( \$url \) \{/g,
    (match) => match + `
        $__start_time_sf = microtime(true);
        \\AINAP\\Includes\\Logger::log("ENTER:\\nFile: class-rss-fetcher.php\\nClass: Rss_Fetcher\\nMethod: scrape_full_article_body\\nTimestamp: " . date('Y-m-d H:i:s'), 'audit');
    `
);

content = content.replace(
    /return '';/g,
    `{ \\AINAP\\Includes\\Logger::log("EXIT:\\nMethod: scrape_full_article_body (empty)\\nDuration: " . (microtime(true) - $__start_time_sf) . "s", 'audit'); return ''; }`
);

content = content.replace(
    /return \$scraped_text;/g,
    `{ \\AINAP\\Includes\\Logger::log("EXIT:\\nMethod: scrape_full_article_body (success)\\nDuration: " . (microtime(true) - $__start_time_sf) . "s", 'audit'); return $scraped_text; }`
);

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-rss-fetcher.php", content);
