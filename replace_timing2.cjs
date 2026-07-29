const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", "utf8");

content = content.replace(
    /            return \$results;\n        }\n\n        \/\/ Generate the central/g,
    "            \\AINAP\\Includes\\Logger::log( 'TIMING REPORT (EARLY EXIT): ' . wp_json_encode($results['timings']), 'audit', $trace_id );\n            return $results;\n        }\n\n        // Generate the central"
);

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", content);
