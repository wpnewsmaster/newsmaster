import JSZip from "jszip";
import fs from "fs";
import path from "path";
import { wordpressPluginFiles } from "./src/plugin-files";

async function main() {
  console.log("Starting ZIP generation...");
  const zip = new JSZip();
  const folderName = "wp-newsmaster";
  const rootFolder = zip.folder(folderName);

  if (!rootFolder) {
    throw new Error("Failed to create root folder in ZIP.");
  }

  // Add all files from wordpressPluginFiles
  wordpressPluginFiles.forEach((file) => {
    rootFolder.file(file.path, file.content);
    console.log(`Added file: ${file.path}`);
  });

  // Add TRIAL-LICENSE.txt
  const trialLicenseContent = `========================================================================
Wp NewsMaster Premium Membership - 3-Day Free Trial License Key
========================================================================

Thank you for choosing Wp NewsMaster! 

To help you get started immediately, we have pre-attached a 3-Day Free 
Trial License Key inside this plugin bundle. 

Your 3-Day Free Trial License Key is:
------------------------------------------------------------------------
WPMS-3DAY-PRO1-3333
------------------------------------------------------------------------

How to Activate:
1. Upload and activate this plugin inside your WordPress Admin Dashboard.
2. Go to Settings > Wp NewsMaster.
3. In the license status card, paste the license key above.
4. Click "Activate License" to unlock all premium features instantly:
   - Access to ultra-smart Gemini 2.5 models
   - Customized copywriting tones and formats
   - XML sitemaps and instant index-pinging to Google and Bing
   - Faster background auto-publishing schedules (Every 5/15/30 Minutes)

Need Help?
Visit our Licensing Server acting as your secure update server for guides 
and instructions.

Happy Publishing!`;

  rootFolder.file("TRIAL-LICENSE.txt", trialLicenseContent);
  console.log("Added TRIAL-LICENSE.txt");

  // Generate the ZIP as a Node buffer
  const buffer = await zip.generateAsync({ type: "nodebuffer" });

  const mainPluginFile = wordpressPluginFiles.find((f) => f.path === "wp-newsmaster.php");
  let version = "2.0.1";
  if (mainPluginFile) {
    const match = mainPluginFile.content.match(/define\(\s*['"]AINAP_VERSION['"]\s*,\s*['"]([^'"]+)['"]\s*\);/);
    if (match && match[1]) {
      version = match[1].trim();
    }
  }

  const versionedName = `wpnewsmaster-v${version}.zip`;

  // Write to workspace root
  fs.writeFileSync("wp-newsmaster.zip", buffer);
  fs.writeFileSync(versionedName, buffer);
  console.log(`Successfully wrote ${versionedName} to root directory.`);

  // Write to public/
  if (!fs.existsSync("public")) {
    fs.mkdirSync("public");
  }
  fs.writeFileSync(path.join("public", "wp-newsmaster.zip"), buffer);
  fs.writeFileSync(path.join("public", versionedName), buffer);
  console.log(`Successfully wrote ${versionedName} to public/ directory.`);

  // Write to dist/ if it exists
  if (fs.existsSync("dist")) {
    fs.writeFileSync(path.join("dist", "wp-newsmaster.zip"), buffer);
    fs.writeFileSync(path.join("dist", versionedName), buffer);
    console.log(`Successfully wrote ${versionedName} to dist/ directory.`);
  }
}

main().catch((err) => {
  console.error("Error generating ZIP:", err);
  process.exit(1);
});
