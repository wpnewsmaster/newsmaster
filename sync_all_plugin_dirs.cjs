const fs = require('fs');
const path = require('path');

function copyRecursive(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (let entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

const source = 'extracted_plugin_local/wp-newsmaster';
const targets = [
  'extracted_plugin/wp-newsmaster',
  'test_zip_extracted/wp-newsmaster',
  'var/www/html/wp-content/plugins/wp-newsmaster',
  'wp-content/plugins/ai-news-auto-publisher'
];

targets.forEach(t => {
  if (fs.existsSync(path.dirname(t))) {
    console.log(`Syncing ${source} -> ${t}`);
    copyRecursive(source, t);
  }
});

console.log('All plugin directories synchronized successfully.');
