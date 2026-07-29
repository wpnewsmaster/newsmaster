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

const srcDir = 'var/www/html/wp-content/plugins/wp-newsmaster';
const destDir = 'extracted_plugin_local/wp-newsmaster';

console.log(`Syncing ${srcDir} -> ${destDir}...`);
copyRecursive(srcDir, destDir);
console.log('Sync completed successfully.');
