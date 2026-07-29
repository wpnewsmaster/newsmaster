const JSZip = require('jszip');
const fs = require('fs');
const path = require('path');

async function extract(zipPath, outDir) {
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }
  const data = fs.readFileSync(zipPath);
  const zip = await JSZip.loadAsync(data);
  for (const relativePath in zip.files) {
    const file = zip.files[relativePath];
    const targetPath = path.join(outDir, file.name);
    if (file.dir) {
      fs.mkdirSync(targetPath, { recursive: true });
    } else {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      const content = await file.async('nodebuffer');
      fs.writeFileSync(targetPath, content);
    }
  }
}

const zipFile = process.argv[2] || 'wpnewsmaster-v2.0.6.zip';
const outFolder = process.argv[3] || 'v206_stable';

extract(zipFile, outFolder)
  .then(() => console.log(`Extracted ${zipFile} to ${outFolder}`))
  .catch(err => {
    console.error(`Failed to extract ${zipFile}:`, err);
    process.exit(1);
  });
