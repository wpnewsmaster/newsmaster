import fs from "fs";
import path from "path";

const descriptions: { [key: string]: string } = {
  "wp-newsmaster.php": "Main plugin entry point. Handles headers, registration hooks, autoloader, and boots the core plugin class.",
  "cron-pinger.php": "Utility for cron pinging and checking license health.",
  "TRIAL-LICENSE.txt": "Pre-packaged free trial license information.",
  "includes/class-admin-settings.php": "Handles admin dashboard panels, settings form, tabs, form inputs, and saves configuration securely.",
  "includes/class-gemini-translator.php": "Core translation/rewriting engine integrated with Gemini AI for multilingual translation and Bengali summarization.",
  "includes/class-instant-indexer.php": "Automates Google and Bing IndexNow pings for SEO-friendly fast indexing.",
  "includes/class-license-manager.php": "Handles license validation, remote checking, and quota verification.",
  "includes/class-logger.php": "Diagnostic logger for activity audits and background tasks.",
  "includes/class-plugin.php": "Core coordinator class initializing submodules and settings hooks.",
  "includes/class-post-publisher.php": "Coordinates draft/publish post states, fallback assets, and tag generation.",
  "includes/class-rss-fetcher.php": "Robust feed validator and parser extracting articles, thumbnails, and media enclosures.",
  "includes/class-frontend-seo.php": "Handles frontend SEO tags, specifically Canonical URL and Modified Date outputs.",
  "includes/class-seo-compatibility.php": "Central authority for detecting active third-party SEO plugins and deciding frontend SEO output.",
  "includes/class-smart-image-engine.php": "Multi-source candidate collection, candidate scoring & ranking, and validation authority for featured image selection."
};

function getFilesRecursively(dir: string, rootDir: string): string[] {
  const files = fs.readdirSync(dir);
  let list: string[] = [];
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      list = list.concat(getFilesRecursively(fullPath, rootDir));
    } else {
      list.push(path.relative(rootDir, fullPath));
    }
  }
  return list;
}

function escapeContent(content: string): string {
  // We will escape backticks and interpolation inside template literals
  return content
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\${/g, "\\${");
}

function main() {
  const sourceDir = "stable-plugin";
  if (!fs.existsSync(sourceDir)) {
    console.error(`Source directory ${sourceDir} does not exist`);
    process.exit(1);
  }

  const relativePaths = getFilesRecursively(sourceDir, sourceDir);
  const pluginFiles = relativePaths.map((relPath) => {
    const fullPath = path.join(sourceDir, relPath);
    const content = fs.readFileSync(fullPath, "utf-8");
    const name = path.basename(relPath);
    const description = descriptions[relPath] || `Source code for ${name}`;
    const ext = path.extname(relPath).substring(1);
    const language = ext === "txt" ? "plaintext" : ext;

    return {
      path: relPath,
      name,
      content: escapeContent(content),
      description,
      language
    };
  });

  const outputContent = `/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PluginFile {
  path: string;
  name: string;
  content: string;
  description: string;
  language: string;
}

export const wordpressPluginFiles: PluginFile[] = ${JSON.stringify(pluginFiles, null, 2).replace(/"content": "(.*?)"/g, (match, p1) => {
    // This is just a placeholder, we will replace contents carefully to use template string backticks instead of double quotes for contents to make it easy to view/edit!
    return match;
  })};
`;

  // Actually, let's write it in a way that formats the content nicely with template literals
  let formattedOutput = `/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PluginFile {
  path: string;
  name: string;
  content: string;
  description: string;
  language: string;
}

export const wordpressPluginFiles: PluginFile[] = [\n`;

  for (const file of pluginFiles) {
    formattedOutput += `  {\n`;
    formattedOutput += `    path: ${JSON.stringify(file.path)},\n`;
    formattedOutput += `    name: ${JSON.stringify(file.name)},\n`;
    formattedOutput += `    description: ${JSON.stringify(file.description)},\n`;
    formattedOutput += `    language: ${JSON.stringify(file.language)},\n`;
    formattedOutput += `    content: \`${file.content}\`\n`;
    formattedOutput += `  },\n`;
  }

  formattedOutput += `];\n`;

  fs.writeFileSync("src/plugin-files.ts", formattedOutput, "utf-8");
  console.log("Successfully synchronized stable-plugin with src/plugin-files.ts!");
}

main();
