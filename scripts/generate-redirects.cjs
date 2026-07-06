const fs = require('fs');
const path = require('path');

/**
 * Netlify Build Plugin (Simulated via Script)
 * This script generates the _redirects file in the dist folder
 * based on the VITE_PRODUCTION_API_URL environment variable.
 */

function generateRedirects() {
    const distDir = path.join(__dirname, '../dist');
    const redirectsPath = path.join(distDir, '_redirects');
    
    // Ensure dist directory exists
    if (!fs.existsSync(distDir)) {
        console.error('Build directory "dist" not found. Run this after vite build.');
        process.exit(1);
    }

    const apiUrl = process.env.VITE_PRODUCTION_API_URL;
    
    if (apiUrl) {
        const cleanUrl = apiUrl.replace(/\/$/, "");
        console.log(`Generating _redirects for Production Backend: ${cleanUrl}`);
        
        const content = `/api/*  ${cleanUrl}/api/:splat  200!\n/*      /index.html  200`;
        fs.writeFileSync(redirectsPath, content);
        
        console.log('Successfully generated _redirects file.');
    } else {
        console.warn('VITE_PRODUCTION_API_URL not found. Skipping _redirects generation.');
        console.warn('Frontend will use relative paths, which may fail if no other proxy is configured.');
    }
}

generateRedirects();
