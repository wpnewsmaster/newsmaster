const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", "utf8");

content = content.replace(
    /\$rewritten = SEO_Validator::validate_and_autofix\( \$rewritten, \[ 'original_title' => \$item\['title'\] \] \);/g,
    "if ( class_exists( 'AINAP\\\\Includes\\\\SEO_Validator' ) ) {\n                $rewritten = \\AINAP\\Includes\\SEO_Validator::validate_and_autofix( $rewritten, [ 'original_title' => $item['title'] ] );\n            } else {\n                \\AINAP\\Includes\\Logger::log( 'WARNING: SEO_Validator not found. Skipping SEO validation.', 'warning', $trace_id );\n            }"
);

content = content.replace(
    /\$quality_check = SEO_Validator::check_quality_thresholds\( \$rewritten, \$settings \);/g,
    "$quality_check = ['pass' => true, 'reason' => ''];\n            if ( class_exists( 'AINAP\\\\Includes\\\\SEO_Validator' ) ) {\n                $quality_check = \\AINAP\\Includes\\SEO_Validator::check_quality_thresholds( $rewritten, $settings );\n            } else {\n                \\AINAP\\Includes\\Logger::log( 'WARNING: SEO_Validator not found. Skipping quality check.', 'warning', $trace_id );\n            }"
);

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", content);
