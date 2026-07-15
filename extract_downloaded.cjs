const JSZip = require('jszip');
const fs = require('fs');
const path = require('path');

async function extract(zipPath, outDir) {
  const data = fs.readFileSync(zipPath);
  const zip = await JSZip.loadAsync(data);
  for (const relativePath in zip.files) {
    const file = zip.files[relativePath];
    if (file.dir) {
      fs.mkdirSync(path.join(outDir, file.name), { recursive: true });
    } else {
      fs.mkdirSync(path.dirname(path.join(outDir, file.name)), { recursive: true });
      const content = await file.async('nodebuffer');
      fs.writeFileSync(path.join(outDir, file.name), content);
    }
  }
}
extract('downloaded-wp-newsmaster.zip', 'downloaded_plugin').then(() => console.log('Done')).catch(console.error);
