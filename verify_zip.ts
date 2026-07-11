import { wordpressPluginFiles } from "./src/plugin-files";
import JSZip from "jszip";
import * as fs from "fs";
import * as path from "path";

async function verifyAndGenerate() {
  console.log("Starting ZIP validation pipeline on server...");
  const zip = new JSZip();
  const folderName = "wp-newsmaster";
  const rootFolder = zip.folder(folderName);
  if (!rootFolder) {
    throw new Error("Failed to create root folder in ZIP.");
  }

  // Emulate App.tsx replacement logic
  const simulatorUrl = "https://wpnewsmaster.netlify.app";
  const currentVersion = "1.0.5";
  const activeKey = "";
  const rssFeedsString = "";
  const avoidedCatsPhp = "[]";

  const customizedFiles = wordpressPluginFiles.map((file) => {
    let filePath = file.path;
    let fileContent = file.content;

    fileContent = fileContent.replace(/%%SIMULATOR_URL%%/g, simulatorUrl);

    if (currentVersion === "1.0.5") {
      fileContent = fileContent.replace(/\* Version:\s+1\.0\.4/g, "* Version:           1.0.5");
      fileContent = fileContent.replace(/define\(\s*'AINAP_VERSION',\s*'1\.0\.4'\s*\);/g, "define( 'AINAP_VERSION', '1.0.5' );");
    }

    if (filePath === "wp-newsmaster.php") {
      fileContent = fileContent.replace(/'api_key'\s*=>\s*'[^']*',/g, `'api_key'          => '${activeKey}',`);
      fileContent = fileContent.replace(/'rss_feeds'\s*=>\s*"[^"]*",/g, `'rss_feeds'        => "${rssFeedsString}",`);
      fileContent = fileContent.replace(/'post_status'\s*=>\s*'[^']*',/g, `'post_status'      => 'draft',`);
      fileContent = fileContent.replace(/'author_id'\s*=>\s*\d+,/g, `'author_id'        => 1,`);
      fileContent = fileContent.replace(/'default_category'\s*=>\s*\d+,/g, `'default_category' => 1,`);
      fileContent = fileContent.replace(/'max_items_run'\s*=>\s*\d+,/g, `'max_items_run'    => 3,`);
      fileContent = fileContent.replace(/'auto_tags'\s*=>\s*'[^']*',/g, `'auto_tags'        => 'yes',`);
      fileContent = fileContent.replace(/'image_fallback'\s*=>\s*'[^']*',/g, `'image_fallback'   => 'yes',`);
      fileContent = fileContent.replace(/'auto_extract_source_image'\s*=>\s*'[^']*',/g, `'auto_extract_source_image' => 'yes',`);
      fileContent = fileContent.replace(/'rewrite_tone'\s*=>\s*'[^']*',/g, `'rewrite_tone'     => 'standard',`);
      fileContent = fileContent.replace(/'rewrite_format'\s*=>\s*'[^']*',/g, `'rewrite_format'   => 'standard',`);
      fileContent = fileContent.replace(/'google_indexing_api'\s*=>\s*'[^']*',/g, `'google_indexing_api' => 'yes',`);
      fileContent = fileContent.replace(/'indexnow_api'\s*=>\s*'[^']*',/g, `'indexnow_api'     => 'yes',`);
      fileContent = fileContent.replace(/'xml_sitemap'\s*=>\s*'[^']*',/g, `'xml_sitemap'      => 'yes',`);
      fileContent = fileContent.replace(/'cron_interval'\s*=>\s*'[^']*',/g, `'cron_interval'    => 'daily',`);
      fileContent = fileContent.replace(/'gemini_model'\s*=>\s*'[^']*',/g, `'gemini_model'     => 'gemini-3.1-flash-lite',`);
    }

    return { ...file, path: filePath, content: fileContent };
  });

  customizedFiles.forEach((file) => {
    rootFolder.file(file.path, file.content);
  });

  const content = await zip.generateAsync({ type: "nodebuffer" });
  fs.writeFileSync("wp-newsmaster.zip", content);
  console.log("Successfully wrote wp-newsmaster.zip to disk!");

  // Unzip and extract using fs
  const extractedDir = path.join(process.cwd(), "wp-newsmaster-extracted");
  if (!fs.existsSync(extractedDir)) {
    fs.mkdirSync(extractedDir);
  }

  // Load and unzip using JSZip on disk
  const zipData = fs.readFileSync("wp-newsmaster.zip");
  const parsedZip = await JSZip.loadAsync(zipData);

  for (const filename of Object.keys(parsedZip.files)) {
    const file = parsedZip.files[filename];
    if (file.dir) {
      const dirPath = path.join(extractedDir, filename);
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }
    } else {
      const fileData = await file.async("nodebuffer");
      const outPath = path.join(extractedDir, filename);
      const parentDir = path.dirname(outPath);
      if (!fs.existsSync(parentDir)) {
        fs.mkdirSync(parentDir, { recursive: true });
      }
      fs.writeFileSync(outPath, fileData);
    }
  }
  console.log("Successfully extracted ZIP to /wp-newsmaster-extracted!");
}

verifyAndGenerate().catch((err) => {
  console.error("Verification script failed:", err);
});
