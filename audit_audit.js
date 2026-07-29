const fs = require('fs');

console.log('--- AUDITING PLUGIN DIRECTORIES ---');
const dirs = [
  'var/www/html/wp-content/plugins/wp-newsmaster',
  'var/www/html/wp-content/plugins/ai-news-auto-publisher',
  'extracted_plugin_local/wp-newsmaster',
  'extracted_plugin/wp-newsmaster'
];

dirs.forEach(d => {
  if (fs.existsSync(d)) {
    console.log(`Directory exists: ${d}`);
    const clientPath = `${d}/includes/class-gemini-client.php`;
    const publisherPath = `${d}/includes/class-post-publisher.php`;
    if (fs.existsSync(clientPath)) {
      const content = fs.readFileSync(clientPath, 'utf8');
      console.log(`  - class-gemini-client.php has empty_api_key check:`, content.includes('empty_api_key'));
    }
    if (fs.existsSync(publisherPath)) {
      const content = fs.readFileSync(publisherPath, 'utf8');
      console.log(`  - class-post-publisher.php has 20 word limit:`, content.includes('20 words'));
      console.log(`  - class-post-publisher.php has posts_per_page => 4:`, content.includes('posts_per_page   => 4'));
    }
  } else {
    console.log(`Directory does NOT exist: ${d}`);
  }
});
