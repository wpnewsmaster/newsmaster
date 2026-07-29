const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');

async function listZipContents() {
  const zipPath = path.join(__dirname, 'ai-news-auto-publisher-v2.0.11.zip');
  if (!fs.existsSync(zipPath)) {
    console.error(`Zip file not found at: ${zipPath}`);
    return;
  }
  
  const fileData = fs.readFileSync(zipPath);
  try {
    const zip = await JSZip.loadAsync(fileData);
    console.log("=== ZIP FILES ===");
    Object.keys(zip.files).forEach(filename => {
      console.log(filename);
    });
  } catch (err) {
    console.error("Failed to parse zip:", err);
  }
}

listZipContents();
