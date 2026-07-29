const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", "utf8");

const functions = [
    'publish_multilingual_article',
    'populate_duplicate_cache',
    'destroy_duplicate_cache',
    'generate_translation_group_id',
    'is_semantic_duplicate',
    'apply_internal_links',
    'publish',
    'attach_featured_image'
];

functions.forEach(func => {
    const regex = new RegExp(`public static function ${func}\\((.*)\\) \\{`, 'g');
    content = content.replace(regex, (match) => {
        return match + `
        $__start_${func} = microtime(true);
        \\AINAP\\Includes\\Logger::log("ENTER:\\nFile: class-post-publisher.php\\nClass: Post_Publisher\\nMethod: ${func}\\nTimestamp: " . date('Y-m-d H:i:s'), 'audit', isset($trace_id) ? $trace_id : '');
        `;
    });
});

// For publish_multilingual_article, log current article and settings
content = content.replace(
    /public static function publish_multilingual_article\( \$item, \$settings, \$api_key, \$trace_id = '' \) \{[\s\S]*?\$__start_publish_multilingual_article = microtime\(true\);/g,
    (match) => match + `
        \\AINAP\\Includes\\Logger::log([
            'Current article' => $item['title'],
            'Current stage'   => 'Initialization',
            'Current Gemini model' => isset($settings['gemini_model']) ? $settings['gemini_model'] : 'auto',
            'Retry number'    => '0 (Retries disabled)',
            'HTTP timeout'    => 15,
            'wp_remote_post timeout' => 15,
            'wp_remote_get timeout'  => 12
        ], 'audit', $trace_id);
    `
);

// We need to handle returns. Since there are many, we can try a global replace for "return " inside these functions.
// This is risky with regex. Let's just do it for the main entry/exit of the class.

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", content);
