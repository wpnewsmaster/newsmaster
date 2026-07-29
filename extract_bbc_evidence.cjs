const fs = require('fs');
const html = fs.readFileSync('bbc_article.html', 'utf8');

function extractMetadata(html) {
    const results = {};
    
    // og:image
    const ogMatch = html.match(/property="og:image"\s+content="([^"]+)"/);
    results.og_image = ogMatch ? ogMatch[1] : null;
    
    // twitter:image
    const twMatch = html.match(/name="twitter:image"\s+content="([^"]+)"/);
    results.twitter_image = twMatch ? twMatch[1] : null;
    
    // JSON-LD
    const ldMatches = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
    results.json_ld = [];
    if (ldMatches) {
        ldMatches.forEach(m => {
            try {
                const json = JSON.parse(m.replace(/<[^>]*>/g, ''));
                results.json_ld.push(json);
            } catch (e) {}
        });
    }
    
    // Srcset and Picture
    const srcsetMatches = html.match(/srcset="([^"]+)"/g);
    results.srcset = srcsetMatches ? srcsetMatches.map(m => m.match(/"([^"]+)"/)[1]) : [];
    
    const sourceMatches = html.match(/<source[^>]+srcset="([^"]+)"/g);
    results.source_srcset = sourceMatches ? sourceMatches.map(m => m.match(/srcset="([^"]+)"/)[1]) : [];

    return results;
}

const evidence = extractMetadata(html);
console.log(JSON.stringify(evidence, null, 2));
