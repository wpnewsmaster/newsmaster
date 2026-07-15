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
    fs.writeFileSync("ai-news-auto-publisher.zip", buffer);
    fs.writeFileSync("wp-newsmaster.zip", buffer);
    
    // Also copy to public/ for user download
    if (!fs.existsSync("public")) fs.mkdirSync("public");
    fs.writeFileSync("public/ai-news-auto-publisher.zip", buffer);
    fs.writeFileSync("public/wp-newsmaster.zip", buffer);
    
    // Also copy to dist/ if it exists (for production)
    if (fs.existsSync("dist")) {
        fs.writeFileSync("dist/ai-news-auto-publisher.zip", buffer);
        fs.writeFileSync("dist/wp-newsmaster.zip", buffer);
    }
    
    console.log("ZIPs regenerated from extracted_plugin_local/wp-newsmaster");
}

main().catch(console.error);
