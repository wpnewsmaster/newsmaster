const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", "utf8");

content = content.replace(
    /        if \( empty\( \$image_url \) \) {\n            return;\n        }/g,
    "        if ( empty( $image_url ) ) {\n            \\AINAP\\Includes\\Logger::log('attach_featured_image() returning early: empty image_url', 'audit', $trace_id);\n            return;\n        }"
);

content = content.replace(
    /                    \]\);\n                    return;\n                }\n                \$file_path = \$temp_file;/g,
    "                    ]);\n                    \\AINAP\\Includes\\Logger::log('attach_featured_image() returning early: copy/download failed', 'audit', $trace_id);\n                    return;\n                }\n                $file_path = $temp_file;"
);

content = content.replace(
    /                    \]\);\n                    return;\n                }\n\n                \$wp_filetype/g,
    "                    ]);\n                    \\AINAP\\Includes\\Logger::log('attach_featured_image() returning early: wp_remote_get error', 'audit', $trace_id);\n                    return;\n                }\n\n                $wp_filetype"
);

content = content.replace(
    /                    \]\);\n                    return;\n                }\n                \\AINAP\\Includes\\Logger::log\( 'LOG 15: getimagesize\(\)':/g,
    "                    ]);\n                    \\AINAP\\Includes\\Logger::log('attach_featured_image() returning early: file write failed', 'audit', $trace_id);\n                    return;\n                }\n                \\AINAP\\Includes\\Logger::log( 'LOG 15: getimagesize():'"
);

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", content);
