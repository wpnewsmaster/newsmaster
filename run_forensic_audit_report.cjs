const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function getFileHash(filePath) {
  if (!fs.existsSync(filePath)) return 'FILE_NOT_FOUND';
  const fileBuffer = fs.readFileSync(filePath);
  const hashSum = crypto.createHash('sha256');
  hashSum.update(fileBuffer);
  return hashSum.digest('hex');
}

function auditFile(label, filePath) {
  const exists = fs.existsSync(filePath);
  const stats = exists ? fs.statSync(filePath) : null;
  const hash = exists ? getFileHash(filePath) : 'N/A';
  const mtime = stats ? stats.mtime.toISOString() : 'N/A';
  let hasApiKeyCheck = false;
  let has20WordLimit = false;
  let candidateCount = 'N/A';

  if (exists) {
    const content = fs.readFileSync(filePath, 'utf8');
    hasApiKeyCheck = content.includes('empty_api_key');
    has20WordLimit = content.includes('20');
    if (filePath.includes('class-post-publisher.php')) {
      if (content.includes('posts_per_page   => 4')) {
        candidateCount = '4';
      } else if (content.includes('posts_per_page   => 10')) {
        candidateCount = '10';
      }
    }
  }

  return {
    label,
    filePath,
    exists,
    mtime,
    size: stats ? stats.size : 0,
    hash,
    hasApiKeyCheck,
    has20WordLimit,
    candidateCount
  };
}

console.log('============================================================');
console.log('FORENSIC DEPLOYMENT AUDIT REPORT');
console.log('============================================================');

const filesToAudit = [
  { label: 'Source (extracted_plugin_local) - Client', path: 'extracted_plugin_local/wp-newsmaster/includes/class-gemini-client.php' },
  { label: 'Installed (var/www/html) - Client', path: 'var/www/html/wp-content/plugins/wp-newsmaster/includes/class-gemini-client.php' },
  { label: 'Source (extracted_plugin_local) - Publisher', path: 'extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php' },
  { label: 'Installed (var/www/html) - Publisher', path: 'var/www/html/wp-content/plugins/wp-newsmaster/includes/class-post-publisher.php' },
];

const results = filesToAudit.map(f => auditFile(f.label, f.path));

console.table(results);

// Check ZIP files
const zipFiles = [
  'wp-newsmaster.zip',
  'ai-news-auto-publisher.zip',
  'wpnewsmaster-v2.0.11.zip',
  'wpnewsmaster-v2.0.12.zip',
  'dist/wp-newsmaster.zip',
  'dist/wpnewsmaster-v2.0.11.zip'
];

console.log('\n--- ZIP ARCHIVE AUDIT ---');
zipFiles.forEach(z => {
  if (fs.existsSync(z)) {
    const stats = fs.statSync(z);
    console.log(`[EXISTS] ${z} | Size: ${stats.size} bytes | Mtime: ${stats.mtime.toISOString()}`);
  } else {
    console.log(`[MISSING] ${z}`);
  }
});

console.log('\n--- RUNTIME CACHE / OPCACHE STATUS ---');
console.log('PHP OPcache status check via php -i...');
const { execSync } = require('child_process');
try {
  const opcacheOut = execSync('php -r "echo function_exists(\'opcache_reset\') ? \'OPcache extension is loaded.\' : \'OPcache not loaded.\';"').toString();
  console.log('OPcache check result:', opcacheOut);
  if (opcacheOut.includes('loaded')) {
    const resetRes = execSync('php -r "if (function_exists(\'opcache_reset\')) { opcache_reset(); echo \'OPcache successfully reset!\'; } else { echo \'Could not reset.\'; }"').toString();
    console.log('OPcache reset result:', resetRes);
  }
} catch (e) {
  console.log('Could not check/reset OPcache via CLI:', e.message);
}

console.log('--- END OF FORENSIC AUDIT ---');
