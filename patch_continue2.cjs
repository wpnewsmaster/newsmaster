const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", "utf8");

content = content.replace(
    /                    'reason' => sprintf\( 'Source article is too short \(\%d words\)\. Minimum 100 words required\.', \$src_words \)\n                \];\n                continue;/g,
    "                    'reason' => sprintf( 'Source article is too short (%d words). Minimum 100 words required.', $src_words )\n                ];\n                \\AINAP\\Includes\\Logger::log( 'TIMING REPORT (EARLY EXIT - CONTINUE): source too short (' . $src_words . ' words)', 'audit', $trace_id );\n                continue;"
);

content = content.replace(
    /                    'reason' => 'Rewritten title matches existing post \(Semantic Duplicate\)\.'\n                \];\n                continue;/g,
    "                    'reason' => 'Rewritten title matches existing post (Semantic Duplicate).'\n                ];\n                \\AINAP\\Includes\\Logger::log( 'TIMING REPORT (EARLY EXIT - CONTINUE): semantic duplicate', 'audit', $trace_id );\n                continue;"
);

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", content);
