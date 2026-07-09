// Quick check of our regex replacements for JS sanity
const fs = require('fs');
const content = fs.readFileSync('src/plugin-files.ts', 'utf8');

if (content.includes('translation_mode') && content.includes('ainap-multi-dropdown-container')) {
    console.log("Translation settings and UI successfully integrated into plugin-files.ts");
} else {
    console.log("Missing elements!");
}
