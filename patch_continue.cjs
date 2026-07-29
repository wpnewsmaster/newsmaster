const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", "utf8");

content = content.replace(
    /                \$results\['errors'\]\['duplicate'\]\+\+;\n                continue;/g,
    "                $results['errors']['duplicate']++;\n                \\AINAP\\Includes\\Logger::log( 'TIMING REPORT (EARLY EXIT - CONTINUE): duplicate detection failed', 'audit', $trace_id );\n                continue;"
);

content = content.replace(
    /                \$results\['errors'\]\['short_source'\]\+\+;\n                continue;/g,
    "                $results['errors']['short_source']++;\n                \\AINAP\\Includes\\Logger::log( 'TIMING REPORT (EARLY EXIT - CONTINUE): source too short (' . $orig_words . ' words)', 'audit', $trace_id );\n                continue;"
);

content = content.replace(
    /                \];\n                continue;\n            \}\n\n            \/\/ Auto-fix & validate SEO/g,
    "                ];\n                \\AINAP\\Includes\\Logger::log( 'TIMING REPORT (EARLY EXIT - CONTINUE): gemini rewrite failed', 'audit', $trace_id );\n                continue;\n            }\n\n            // Auto-fix & validate SEO"
);

content = content.replace(
    /                \];\n                continue;\n            \}\n\n            \$current_post_status/g,
    "                ];\n                \\AINAP\\Includes\\Logger::log( 'TIMING REPORT (EARLY EXIT - CONTINUE): freshness validation failed', 'audit', $trace_id );\n                continue;\n            }\n\n            $current_post_status"
);

content = content.replace(
    /                \];\n                continue; \/\/ HARD STOP: STOP PUBLISHING THIS ARTICLE/g,
    "                ];\n                \\AINAP\\Includes\\Logger::log( 'TIMING REPORT (EARLY EXIT - CONTINUE): word count ratio failed', 'audit', $trace_id );\n                continue; // HARD STOP: STOP PUBLISHING THIS ARTICLE"
);


fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", content);
