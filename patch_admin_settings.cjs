const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-admin-settings.php", "utf8");

content = content.replace(
    /        \$item = map_deep\( \$item, 'sanitize_text_field' \);/g,
    "        // Let WordPress handle sanitization deeper down, or use wp_kses_post. sanitize_text_field destroys HTML and newlines.\n        $item = map_deep( $item, 'wp_kses_post' );"
);

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-admin-settings.php", content);
