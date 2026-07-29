const fs = require('fs');
let content = fs.readFileSync("extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php", "utf8");

// Fix syntax error line
content = content.replace(
    /\/\* RETRY DISABLED \*\/\n            if \( false && \$rew_words < \$target_min_words \) \{ \| Rewritten words: %d \| Ratio: %.2f%%', \$rew_words, \$ratio \), 'info', \$trace_id \);                \}            \}/g,
    "/* RETRY DISABLED */\n            if ( false && $rew_words < $target_min_words ) {\n            }"
);

// Gracefully handle SEO_Validator usage
content = content.replace(
    /SEO_Validator::validate_and_autofix\(/g,
    "(class_exists('AINAP\\\Includes\\\SEO_Validator') ? SEO_Validator::validate_and_autofix("
);
content = content.replace(
    /\] \);/g,
    "] ) : $rewritten);"
);

// Oh wait, the above replacement for SEO_Validator is unsafe because it will replace '])' everywhere.
// Let's do it carefully.
// I will use `edit_file` tool to replace the lines properly after I read them to get exact context.
