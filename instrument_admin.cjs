const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-admin-settings.php", "utf8");

content = content.replace(
    /public function ajax_batch_process\(\) \{/g,
    (match) => match + `
        $__start_ajax = microtime(true);
        $trace_id = isset($_POST['trace_id']) ? sanitize_text_field($_POST['trace_id']) : 'BATCH-PROC';
        \\AINAP\\Includes\\Logger::log("ENTER:\\nFile: class-admin-settings.php\\nClass: Admin_Settings\\nMethod: ajax_batch_process\\nTimestamp: " . date('Y-m-d H:i:s'), 'audit', $trace_id);
    `
);

content = content.replace(
    /wp_send_json_success\( \$result \);/g,
    `\\AINAP\\Includes\\Logger::log("EXIT:\\nMethod: ajax_batch_process\\nDuration: " . (microtime(true) - $__start_ajax) . "s", 'audit', $trace_id);\n        wp_send_json_success( $result );`
);

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-admin-settings.php", content);
