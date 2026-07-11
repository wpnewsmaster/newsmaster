import fs from "fs";
import path from "path";
import JSZip from "jszip";

async function main() {
  console.log("[Zip Builder] Building wp-newsmaster.zip from wp-newsmaster-extracted/wp-newsmaster...");
  const zip = new JSZip();
  const rootDir = "wp-newsmaster-extracted/wp-newsmaster";
  
  if (!fs.existsSync(rootDir)) {
    throw new Error(`Directory ${rootDir} does not exist!`);
  }

  function addDirectory(dir, zipFolder) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) {
        const subFolder = zipFolder.folder(file);
        addDirectory(fullPath, subFolder);
      } else {
        const content = fs.readFileSync(fullPath);
        zipFolder.file(file, content);
        console.log(`  -> Added ${path.relative(rootDir, fullPath)}`);
      }
    }
  }

  const wpFolder = zip.folder("wp-newsmaster");
  addDirectory(rootDir, wpFolder);

  const content = await zip.generateAsync({ type: "nodebuffer" });
  fs.writeFileSync("wp-newsmaster.zip", content);
  console.log("[Zip Builder] Successfully wrote wp-newsmaster.zip!");
}

main().catch(err => {
  console.error("[Zip Builder] Error:", err);
  process.exit(1);
});
