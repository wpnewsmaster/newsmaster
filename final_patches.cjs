const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", "utf8");

// Change continue to return on Gemini error
content = content.replace(
    /\\AINAP\\Includes\\Logger::log\( 'TIMING REPORT \(EARLY EXIT - CONTINUE\): gemini rewrite failed', 'audit', \$trace_id \);\n                continue;/g,
    "\\AINAP\\Includes\\Logger::log( 'TIMING REPORT (EARLY EXIT - RETURN): gemini rewrite failed. Skipping article.', 'audit', $trace_id );\n                return $results;"
);

// Disable content length retry loop
content = content.replace(
    /if \( \$rew_words < \$target_min_words \) \{[\s\S]*?\$ratio           = round\( \( \$rew_words \/ \$orig_words \) \* 100, 2 \);\n                    Logger::log\( sprintf\( '\[TRACE CONTENT_LENGTH\] After Retry 1/g,
    (match) => "/* RETRY DISABLED */\n            if ( false && $rew_words < $target_min_words ) {"
);

fs.writeFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", content);
