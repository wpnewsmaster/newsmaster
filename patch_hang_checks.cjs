const fs = require('fs');

function patchFile(path, functionName, fileName, className) {
    let content = fs.readFileSync(path, "utf8");
    
    // Add ENTER/EXIT if not already there (this is a simplified version of previous logic)
    // Actually, I already ran some instrumentation. Let's just add the hang checks around remote calls.
    
    content = content.replace(
        /wp_remote_get\((.*)\)/g,
        (match, args) => {
            return `(function($args, $trace_id, $file, $method) {
                $start = microtime(true);
                \\AINAP\\Includes\\Logger::log("REQUEST START: wp_remote_get\\nFile: $file\\nMethod: $method\\nURL: " . (isset($args["url"]) ? $args["url"] : "unknown"), "audit", $trace_id);
                $res = wp_remote_get($args["url"], $args);
                $dur = microtime(true) - $start;
                if ($dur > 10) {
                    \\AINAP\\Includes\\Logger::log("HANG DETECTED\\nFile: $file\\nMethod: $method (wp_remote_get)\\nElapsed: {$dur}s", "audit", $trace_id);
                }
                \\AINAP\\Includes\\Logger::log("REQUEST END: wp_remote_get\\nDuration: {$dur}s", "audit", $trace_id);
                return $res;
            })($1, isset($trace_id) ? $trace_id : "", "${fileName}", "${functionName}")`
        }
    );
    // This regex might be too complex for a simple replacement if the args are complex.
    // Let's try a simpler approach: just wrap the calls we found earlier.
}

// I'll manually patch the most critical ones to be safe.

let rssContent = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-rss-fetcher.php", "utf8");
rssContent = rssContent.replace(
    /\$response = wp_remote_get\( \$url, array\(/g,
    `
    $__pre_get = microtime(true);
    \\AINAP\\Includes\\Logger::log("REQUEST START: discover_article_images wp_remote_get", 'audit');
    $response = wp_remote_get( $url, array(`
);
rssContent = rssContent.replace(
    /if \( is_wp_error\( \$response \) \|\| wp_remote_retrieve_response_code\( \$response \) !== 200 \) \{/g,
    `
    $__get_duration = microtime(true) - $__pre_get;
    if ($__get_duration > 10) {
        \\AINAP\\Includes\\Logger::log("HANG DETECTED\\nFile: class-rss-fetcher.php\\nMethod: discover_article_images (wp_remote_get)\\nElapsed: " . $__get_duration . "s", 'audit');
    }
    \\AINAP\\Includes\\Logger::log("REQUEST END: discover_article_images wp_remote_get\\nDuration: " . $__get_duration . "s", 'audit');
    if ( is_wp_error( $response ) || wp_remote_retrieve_response_code( $response ) !== 200 ) {`
);

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-rss-fetcher.php", rssContent);
