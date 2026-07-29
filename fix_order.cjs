const fs = require('fs');
let path = 'extracted_plugin_local/wp-newsmaster/includes/class-admin-settings.php';
let content = fs.readFileSync(path, 'utf8');

let target = `        $processed = isset($stats['processed']) ? intval($stats['processed']) : 0;
        $published = isset($stats['published']) ? intval($stats['published']) : 0;
        $duplicate = isset($stats['duplicate']) ? intval($stats['duplicate']) : 0;
        $deferred = isset($stats['deferred']) ? intval($stats['deferred']) : 0;
        $failed = $gemini + $image + $database + $google;
        $skipped = $duplicate + $freshness;
        $freshness = isset($stats['freshness']) ? intval($stats['freshness']) : 0;
        $gemini = isset($stats['gemini']) ? intval($stats['gemini']) : 0;
        $image = isset($stats['image']) ? intval($stats['image']) : 0;
        $database = isset($stats['database']) ? intval($stats['database']) : 0;`;

let replacement = `        $processed = isset($stats['processed']) ? intval($stats['processed']) : 0;
        $published = isset($stats['published']) ? intval($stats['published']) : 0;
        $duplicate = isset($stats['duplicate']) ? intval($stats['duplicate']) : 0;
        $freshness = isset($stats['freshness']) ? intval($stats['freshness']) : 0;
        $gemini = isset($stats['gemini']) ? intval($stats['gemini']) : 0;
        $image = isset($stats['image']) ? intval($stats['image']) : 0;
        $database = isset($stats['database']) ? intval($stats['database']) : 0;
        $google = isset($stats['google_index']) ? intval($stats['google_index']) : 0;
        $deferred = isset($stats['deferred']) ? intval($stats['deferred']) : 0;

        $failed = $gemini + $image + $database + $google;
        $skipped = $duplicate + $freshness;`;

if (content.includes(target)) {
    content = content.replace(target, replacement);
    fs.writeFileSync(path, content, 'utf8');
    console.log('Successfully fixed variable order in class-admin-settings.php');
} else {
    console.log('Target not found exactly.');
}
