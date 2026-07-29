const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", "utf8");

content = content.replace(
    /return new WP_Error\( 'license_limit_reached', \$msg \);/g,
    "\\AINAP\\Includes\\Logger::log( 'publish() returning early: license limit reached.', 'audit', $trace_id );\n            return new WP_Error( 'license_limit_reached', $msg );"
);

content = content.replace(
    /        if \( is_wp_error\( \$post_id \) \) {\n            return \$post_id;\n        }/g,
    "        if ( is_wp_error( $post_id ) ) {\n            \\AINAP\\Includes\\Logger::log( 'publish() returning early: wp_insert_post failed: ' . $post_id->get_error_message(), 'audit', $trace_id );\n            return $post_id;\n        }"
);

content = content.replace(
    /        return \$post_id;\n    }\n\n    \/\*\*/g,
    "        \\AINAP\\Includes\\Logger::log( 'publish() returning success: Post ID ' . $post_id, 'audit', $trace_id );\n        return $post_id;\n    }\n\n    /**"
);

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", content);
