import JSZip from "jszip";
import fs from "fs";
import path from "path";

async function zipDirectory(dir: string, zip: JSZip, root: string) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        const relPath = path.relative(root, fullPath);
        if (fs.statSync(fullPath).isDirectory()) {
            await zipDirectory(fullPath, zip, root);
        } else {
            zip.file(relPath, fs.readFileSync(fullPath));
        }
    }
}

async function main() {
    const zip = new JSZip();
    const sourceDir = "extracted_plugin_local/wp-newsmaster";
    const pluginFolder = zip.folder("ai-news-auto-publisher");
    
    if (!pluginFolder) throw new Error("Failed to create folder");
    
    await zipDirectory(sourceDir, pluginFolder, sourceDir);
    
    const buffer = await zip.generateAsync({ type: "nodebuffer" });
    
    // Read version dynamically from the source of truth
    const mainPluginPath = path.join(sourceDir, "wp-newsmaster.php");
    let version = "2.0.1";
    if (fs.existsSync(mainPluginPath)) {
        const content = fs.readFileSync(mainPluginPath, "utf-8");
        const match = content.match(/define\(\s*['"]AINAP_VERSION['"]\s*,\s*['"]([^'"]+)['"]\s*\);/);
        if (match && match[1]) {
            version = match[1].trim();
        }
    }
    
    const versionedName = `ai-news-auto-publisher-v${version}.zip`;
    
    fs.writeFileSync("ai-news-auto-publisher.zip", buffer);
    fs.writeFileSync("wp-newsmaster.zip", buffer);
    fs.writeFileSync(versionedName, buffer);
    
    if (!fs.existsSync("public")) fs.mkdirSync("public");
    fs.writeFileSync("public/ai-news-auto-publisher.zip", buffer);
    fs.writeFileSync("public/wp-newsmaster.zip", buffer);
    fs.writeFileSync(path.join("public", versionedName), buffer);
    
    if (fs.existsSync("dist")) {
        fs.writeFileSync(path.join("dist", versionedName), buffer);
    }
    
    console.log(`ZIPs regenerated from extracted_plugin_local/wp-newsmaster. Current version: ${version}`);
}

main().catch(console.error);
