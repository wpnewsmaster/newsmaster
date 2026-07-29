const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-gemini-translator.php", "utf8");

// Instrument rewrite_article
content = content.replace(
    /public static function rewrite_article\(.*\) \{/g,
    (match) => match + `
        $__start_time = microtime(true);
        \\AINAP\\Includes\\Logger::log("ENTER:\\nFile: class-gemini-translator.php\\nClass: Gemini_Translator\\nMethod: rewrite_article\\nTimestamp: " . date('Y-m-d H:i:s'), 'audit', $trace_id);
    `
);

// Inject exit logs before returns
content = content.replace(
    /return (new \\WP_Error|\[|\$response|\$parsed_json|null)/g,
    (match) => {
        return `\\AINAP\\Includes\\Logger::log("EXIT:\\nMethod: rewrite_article\\nDuration: " . (microtime(true) - $__start_time) . "s", 'audit', $trace_id);\n        return ` + match.split('return ')[1];
    }
);

// Disable retry loop and reduce timeout
content = content.replace(
    /'timeout'\s+=>\s+45/g,
    "'timeout'   => 15" // Reduced timeout
);

// Force single model try (no retries)
// The loop is: foreach ( $models_to_try as $candidate_model ) { foreach ( $api_versions as $ver ) { ... } }
// We want to break out if the first one fails too, OR just limit $models_to_try to 1.
content = content.replace(
    /\$models_to_try = array_unique\( \$models_to_try \);/g,
    "$models_to_try = array_unique( $models_to_try );\n        $models_to_try = [ reset($models_to_try) ]; // FORCE SINGLE MODEL"
);

// Add Hang Detected log before wp_remote_post if it takes too long (though we can't do it 'immediately' without ticks)
// But we can log AFTER if it was long
content = content.replace(
    /\$response = \\wp_remote_post\( \$url, \[/g,
    `
    $__pre_post = microtime(true);
    \\AINAP\\Includes\\Logger::log("REQUEST START: Gemini API", 'audit', $trace_id);
    $response = \\wp_remote_post( $url, [`
);

content = content.replace(
    /\$response = \\wp_remote_post\( \$url, \[[\s\S]*?\] \);/g,
    (match) => match + `
    $__post_duration = microtime(true) - $__pre_post;
    if ($__post_duration > 10) {
        \\AINAP\\Includes\\Logger::log("HANG DETECTED\\nFile: class-gemini-translator.php\\nMethod: rewrite_article (wp_remote_post)\\nElapsed: " . $__post_duration . "s", 'audit', $trace_id);
    }
    `
);

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-gemini-translator.php", content);
