const fs = require('fs');
const files = [
    './extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php',
    './extracted_plugin_local/wp-newsmaster/includes/class-rss-fetcher.php',
    './extracted_plugin_local/wp-newsmaster/includes/class-plugin.php',
];

files.forEach(file => {
    if (!fs.existsSync(file)) return;
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split('\n');
    let currentFunction = 'unknown';
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        
        const funcMatch = line.match(/function\s+([a-zA-Z0-9_]+)/);
        if (funcMatch) {
            currentFunction = funcMatch[1];
        }
        
        const returnMatch = line.match(/^(\s*)return(\s+.*|;)/);
        if (returnMatch) {
            const indent = returnMatch[1];
            const lineNumber = i + 1;
            const escapedLine = line.trim().replace(/'/g, "\\'");
            const logStmt = `${indent}\\AINAP\\Includes\\Logger::log('EXIT STAGE: Pipeline Exit | FUNCTION: ' . __CLASS__ . '::' . __FUNCTION__ . ' | LINE: ${lineNumber} | REASON: Returning: ${escapedLine}', 'debug');`;
            lines.splice(i, 0, logStmt);
            i++; // skip the newly inserted line
        }
    }
    fs.writeFileSync(file, lines.join('\n'));
    console.log(`Instrumented ${file}`);
});
