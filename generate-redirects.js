import fs from "fs";
import path from "path";

const prodApiUrl = process.env.VITE_PRODUCTION_API_URL || "";
const distDir = path.join(process.cwd(), "dist");

if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

let redirectsContent = "";
if (prodApiUrl) {
  const cleanUrl = prodApiUrl.trim().replace(/\/$/, "");
  redirectsContent = `/api/*  ${cleanUrl}/api/:splat  200!\n/*  /index.html  200\n`;
  console.log(`[Netlify Redirects] Proxying /api/* to VPS/external backend: ${cleanUrl}`);
} else {
  // Use Netlify serverless functions for zero-config deployment!
  redirectsContent = `/api/*  /.netlify/functions/api/:splat  200\n/*  /index.html  200\n`;
  console.log("[Netlify Redirects] No VITE_PRODUCTION_API_URL found. Defaulting to Netlify Serverless Functions (/netlify/functions/api).");
}

fs.writeFileSync(path.join(distDir, "_redirects"), redirectsContent);
console.log("[Netlify Redirects] Successfully generated _redirects in dist/");

// Copy plugin ZIP to dist/ so it is served as a high-speed static asset by Netlify directly!
const zipSrc = path.join(process.cwd(), "wp-newsmaster.zip");
const zipDst = path.join(distDir, "wp-newsmaster.zip");
if (fs.existsSync(zipSrc)) {
  fs.copyFileSync(zipSrc, zipDst);
  console.log("[Netlify Build] Successfully copied wp-newsmaster.zip to dist/ for static high-speed downloads!");
} else {
  console.log("[Netlify Build] Warning: wp-newsmaster.zip not found in project root.");
}
