const fs = require('fs');

console.log('Applying final production polish fixes...');

// 1. Fix banner spam in wp-newsmaster.php
let wpNewsmasterPath = 'extracted_plugin_local/wp-newsmaster/wp-newsmaster.php';
if (fs.existsSync(wpNewsmasterPath)) {
    let content = fs.readFileSync(wpNewsmasterPath, 'utf8');
    let oldLogLine = "\\AINAP\\Includes\\Logger::log( '=== WP NEWSMASTER IMAGE PIPELINE v2.0.11 ACTIVE ===', 'audit' );";
    let newLogLine = "if ( ! get_transient( 'ainap_pipeline_active_logged' ) ) {\n        \\AINAP\\Includes\\Logger::log( '=== WP NEWSMASTER IMAGE PIPELINE v2.0.11 ACTIVE ===', 'audit' );\n        set_transient( 'ainap_pipeline_active_logged', true, DAY_IN_SECONDS );\n    }";
    if (content.includes(oldLogLine)) {
        content = content.replace(oldLogLine, newLogLine);
        fs.writeFileSync(wpNewsmasterPath, content, 'utf8');
        console.log('Updated wp-newsmaster.php to log banner once per day via transient.');
    }
}

// 2. Add $log_failure parameter to Rss_Fetcher::fetch_feed_items in class-rss-fetcher.php
let fetcherPath = 'extracted_plugin_local/wp-newsmaster/includes/class-rss-fetcher.php';
if (fs.existsSync(fetcherPath)) {
    let content = fs.readFileSync(fetcherPath, 'utf8');
    let oldSig = "public static function fetch_feed_items( $feed_url, $limit = 5, $trace_id = '' ) {";
    let newSig = "public static function fetch_feed_items( $feed_url, $limit = 5, $trace_id = '', $log_failure = true ) {";
    if (content.includes(oldSig) && !content.includes('$log_failure')) {
        content = content.replace(oldSig, newSig);
        content = content.replace(
            "if ( \\is_wp_error( \$response ) ) {\n            Logger::log_pipeline_failure([",
            "if ( \\is_wp_error( \$response ) ) {\n            if ( \$log_failure ) {\n                Logger::log_pipeline_failure(["
        );
        content = content.replace(
            "'trace'  => \$trace_id\n            ]);\n            return \$response;",
            "'trace'  => \$trace_id\n                ]);\n            }\n            return \$response;"
        );
        fs.writeFileSync(fetcherPath, content, 'utf8');
        console.log('Updated class-rss-fetcher.php with $log_failure parameter.');
    }
}

// 3. Update preview call in class-admin-settings.php to pass $log_failure = false
let adminPath = 'extracted_plugin_local/wp-newsmaster/includes/class-admin-settings.php';
if (fs.existsSync(adminPath)) {
    let content = fs.readFileSync(adminPath, 'utf8');
    let oldCall = "Rss_Fetcher::fetch_feed_items( $feed_url, 15 )";
    let newCall = "Rss_Fetcher::fetch_feed_items( $feed_url, 15, '', false )";
    if (content.includes(oldCall)) {
        content = content.replace(oldCall, newCall);
        fs.writeFileSync(adminPath, content, 'utf8');
        console.log('Updated class-admin-settings.php preview call to pass $log_failure = false.');
    }
}

console.log('Final polish fixes applied successfully.');
