import https from "https";
import http from "http";

function fetchUrl(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https") ? https : http;
    client.get(url, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" } }, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => resolve(data));
    }).on("error", (err) => reject(err));
  });
}

function resolveRelativeUrl(relativeUrl: string, baseUrl: string): string {
  relativeUrl = relativeUrl.trim();
  if (!relativeUrl) return "";
  if (/^https?:\/\//i.test(relativeUrl)) return relativeUrl;
  if (relativeUrl.startsWith("//")) return "https:" + relativeUrl;

  try {
    const u = new URL(relativeUrl, baseUrl);
    return u.toString();
  } catch (e) {
    return relativeUrl;
  }
}

function parseSrcset(srcset: string, baseUrl: string): Array<{ url: string; width: number | null }> {
  const entriesOut: Array<{ url: string; width: number | null }> = [];
  if (!srcset) return entriesOut;

  const entries = srcset.split(",");
  for (const entry of entries) {
    const parts = entry.trim().split(/\s+/);
    if (parts[0]) {
      const rawUrl = parts[0];
      const url = baseUrl ? resolveRelativeUrl(rawUrl, baseUrl) : rawUrl;
      let width: number | null = null;
      if (parts[1]) {
        const dm = parts[1].match(/^(\d+)w$/i);
        if (dm) width = parseInt(dm[1], 10);
      }
      entriesOut.push({ url, width });
    }
  }
  return entriesOut;
}

function inferDimensionsFromUrl(url: string): { width: number | null; height: number | null } {
  if (!url || typeof url !== "string") return { width: null, height: null };

  // 1. WxH pattern
  const wxhMatch = url.match(/(?:^|[_\/a-z\?=-])(\d{3,4})x(\d{3,4})(?:[_\.\?\/a-z]|$)/i);
  if (wxhMatch) {
    const w = parseInt(wxhMatch[1], 10);
    const h = parseInt(wxhMatch[2], 10);
    if (w >= 50 && w <= 8000 && h >= 50 && h <= 8000) {
      return { width: w, height: h };
    }
  }

  // 2. Query param ?w=1200 or &width=1200
  const qMatch = url.match(/[\?&](?:w|width|resize|sz|size)=(\d{3,4})(?:&|$)/i);
  if (qMatch) {
    const w = parseInt(qMatch[1], 10);
    if (w >= 50 && w <= 8000) return { width: w, height: null };
  }

  // 3. CDN path pattern /1200/, _1200_, -1200w
  const cdnMatch = url.match(/(?:^|[\/_])(\d{3,4})(?:w|px)?(?:[\/_\.]|$)/i);
  if (cdnMatch) {
    const w = parseInt(cdnMatch[1], 10);
    if (w >= 100 && w <= 4096) {
      if (![2023, 2024, 2025, 2026, 2027].includes(w)) {
        return { width: w, height: null };
      }
    }
  }

  return { width: null, height: null };
}

function getImageAssetSignature(url: string): string {
  let clean = url.trim().toLowerCase();
  clean = clean.replace(/^https?:\/\//i, "");
  clean = clean.replace(/[\?&](?:w|width|h|height|resize|size|sz|quality|q)=\d+/gi, "");
  clean = clean.replace(/\/(\d{3,4})(w|px)?\//gi, (match, p1) => {
    const val = parseInt(p1, 10);
    if (val >= 100 && val <= 4096 && ![2023, 2024, 2025, 2026, 2027].includes(val)) {
      return "/{res}/";
    }
    return match;
  });
  clean = clean.replace(/\/\d{3,4}x\d{3,4}\//gi, "/{res}/");
  clean = clean.replace(/[-_]\d{3,4}(?:x\d{3,4}|w)?(?=\.[a-z]{3,4}(?:[\?#]|$))/gi, "");
  return clean;
}

function getSourcePriority(source: string): number {
  switch (source) {
    case "og_image": return 90;
    case "twitter_image": return 85;
    case "json_ld": return 85;
    case "rss_primary": return 80;
    case "link_image_src": return 75;
    case "meta_thumbnail": return 70;
    case "html_srcset": return 65;
    case "rss_content_srcset": return 60;
    case "html_img": return 50;
    case "rss_content": return 45;
    default: return 40;
  }
}

function scoreCandidate(candidate: { url: string; source: string; width?: number | null; height?: number | null }) {
  let score = 0;
  const url = candidate.url;
  const source = candidate.source;
  const width = candidate.width;
  const height = candidate.height;

  // 1. Source Priority Weights
  score += getSourcePriority(source);

  // 2. Explicit Dimensions
  if (width && width > 0) {
    if (width >= 1200) score += 30;
    else if (width >= 800) score += 20;
    else if (width >= 600) score += 15;
    else if (width < 300) score -= 40;
    else if (width < 150) score -= 80;

    if (height && height > 0) {
      const ratio = width / height;
      if (ratio >= 1.25 && ratio <= 1.91) score += 20;
      else if (ratio >= 0.9 && ratio < 1.25) score += 5;
      else if (ratio < 0.6 || ratio > 2.5) score -= 25;
    }
  }

  // 3. Keyword Analysis
  const urlLower = url.toLowerCase();
  const positiveKeywords = ['hero', 'featured', 'cover', 'headline', 'lead', 'large', 'full', '1200x', '1080', '1920x', '800x600', 'og-image', 'twitter-image', 'social', 'main'];
  for (const kw of positiveKeywords) {
    if (urlLower.includes(kw)) {
      score += 15;
      break;
    }
  }

  const negativeKeywords = ['avatar', 'logo', 'icon', 'favicon', 'sprite', 'badge', 'button', 'widget', 'ad-', 'advertisement', 'pixel', 'spacer', 'tracking', 'spinner', 'loader', 'placeholder', 'gravatar', 'profile', 'thumb_', 'thumbnail', '150x150', '100x100', '64x64', '32x32', '16x16', '50x50'];
  for (const kw of negativeKeywords) {
    if (urlLower.includes(kw)) {
      score -= 50;
      break;
    }
  }

  // 4. File Extension
  const ext = urlLower.split('.').pop()?.split('?')[0] || '';
  if (['jpg', 'jpeg', 'webp'].includes(ext)) score += 10;
  else if (ext === 'png') score += 5;
  else if (['gif', 'svg', 'ico'].includes(ext)) score -= 100;

  return score;
}

interface TestPublisher {
  name: string;
  feedUrl: string;
}

const publishers: TestPublisher[] = [
  { name: "BBC News", feedUrl: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { name: "CNN Top Stories", feedUrl: "http://rss.cnn.com/rss/cnn_topstories.rss" },
  { name: "The Guardian", feedUrl: "https://www.theguardian.com/world/rss" },
  { name: "Al Jazeera", feedUrl: "https://www.aljazeera.com/xml/rss/all.xml" },
  { name: "NY Times", feedUrl: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml" },
  { name: "Prothom Alo English", feedUrl: "https://en.prothomalo.com/feed" },
];

async function testPublisher(pub: TestPublisher) {
  console.log(`\n==================================================`);
  console.log(`FORENSIC AUDIT: ${pub.name}`);
  console.log(`Feed URL: ${pub.feedUrl}`);
  console.log(`==================================================`);

  try {
    const rssXml = await fetchUrl(pub.feedUrl);
    const itemMatch = rssXml.match(/<item>([\s\S]*?)<\/item>/i);
    if (!itemMatch) {
      console.log(`[SKIP] No <item> found in feed ${pub.feedUrl}`);
      return;
    }

    const itemXml = itemMatch[0];
    const linkMatch = itemXml.match(/<link>(.*?)<\/link>/i) || itemXml.match(/<guid[^>]*>(https?:\/\/[^<]+)<\/guid>/i);
    const titleMatch = itemXml.match(/<title>(.*?)<\/title>/i);
    const thumbMatch = itemXml.match(/<media:thumbnail[^>]+url=["']([^"']+)[\'"]/i) || 
                       itemXml.match(/<media:content[^>]+url=["']([^"']+)[\'"]/i) ||
                       itemXml.match(/<enclosure[^>]+url=["']([^"']+)[\'"]/i);

    const title = titleMatch ? titleMatch[1].replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1") : "Untitled";
    let articleUrl = linkMatch ? linkMatch[1] : "";
    articleUrl = articleUrl.replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1").trim();
    const rssPrimaryImg = thumbMatch ? thumbMatch[1] : "";

    console.log(`Article Title: "${title}"`);
    console.log(`Article URL: ${articleUrl}`);
    console.log(`RSS Primary Image: ${rssPrimaryImg || "None"}`);

    if (!articleUrl) {
      console.log("[SKIP] No article URL found.");
      return;
    }

    const html = await fetchUrl(articleUrl);
    console.log(`HTML Body Size: ${html.length} bytes`);

    // Candidate Collection Simulation
    const candidates: Array<{ url: string; source: string; width: number | null; height: number | null }> = [];
    const seenUrls: Record<string, number> = {};

    const addCandidate = (rawUrl: string, source: string, width: number | null = null, height: number | null = null) => {
      if (!rawUrl || typeof rawUrl !== "string") return;
      const cleanUrl = resolveRelativeUrl(rawUrl, articleUrl);
      if (!cleanUrl || !cleanUrl.startsWith("http")) return;

      // Infer dimensions if missing
      if (width === null || height === null) {
        const inferred = inferDimensionsFromUrl(cleanUrl);
        if (width === null && inferred.width !== null) width = inferred.width;
        if (height === null && inferred.height !== null) height = inferred.height;
      }

      const sig = getImageAssetSignature(cleanUrl);
      if (seenUrls[sig] !== undefined) {
        const idx = seenUrls[sig];
        const existing = candidates[idx];
        const existW = existing.width || 0;
        const newW = width || 0;

        if (newW > existW) {
          existing.url = cleanUrl;
          existing.width = width;
          existing.height = height;
          if (getSourcePriority(source) >= getSourcePriority(existing.source) || newW >= 800) {
            existing.source = source;
          }
        } else if (newW === existW && existW > 0) {
          if (getSourcePriority(source) > getSourcePriority(existing.source)) {
            existing.url = cleanUrl;
            existing.source = source;
          }
        }
        return;
      }

      candidates.push({ url: cleanUrl, source, width, height });
      seenUrls[sig] = candidates.length - 1;
    };

    if (rssPrimaryImg) addCandidate(rssPrimaryImg, "rss_primary");

    // Scrape OG
    const ogMatches = [
      ...html.matchAll(/<meta[^>]+(?:property|name)=['"](?:og:image|og:image:secure_url)['"][^>]+content=['"]([^'"]+)['"]/gi),
      ...html.matchAll(/<meta[^>]+content=['"]([^'"]+)['"][^>]+(?:property|name)=['"](?:og:image|og:image:secure_url)['"]/gi)
    ];
    for (const m of ogMatches) addCandidate(m[1], "og_image");

    // Scrape Twitter
    const twMatches = [
      ...html.matchAll(/<meta[^>]+(?:property|name)=['"]twitter:image['"][^>]+content=['"]([^'"]+)['"]/gi),
      ...html.matchAll(/<meta[^>]+content=['"]([^'"]+)['"][^>]+(?:property|name)=['"]twitter:image['"]/gi)
    ];
    for (const m of twMatches) addCandidate(m[1], "twitter_image");

    // Scrape JSON-LD
    const jsonLdMatches = [...html.matchAll(/<script[^>]+type=['"]application\/ld\+json['"][^>]*>([\s\S]*?)<\/script>/gi)];
    for (const m of jsonLdMatches) {
      try {
        const parsed = JSON.parse(m[1]);
        const findImages = (obj: any) => {
          if (!obj) return;
          if (typeof obj === "string" && obj.startsWith("http")) addCandidate(obj, "json_ld");
          else if (Array.isArray(obj)) obj.forEach(findImages);
          else if (typeof obj === "object") {
            for (const k in obj) {
              if (["image", "thumbnailurl", "thumbnail", "primaryimageofpage"].includes(k.toLowerCase())) {
                findImages(obj[k]);
              }
            }
          }
        };
        findImages(parsed);
      } catch (e) {}
    }

    // Scrape img tags
    const imgTags = [...html.matchAll(/<img[^>]+>/gi)];
    for (const m of imgTags) {
      const tag = m[0];
      const wMatch = tag.match(/width=['"]?(\d+)['"]?/i);
      const hMatch = tag.match(/height=['"]?(\d+)['"]?/i);
      const w = wMatch ? parseInt(wMatch[1], 10) : null;
      const h = hMatch ? parseInt(hMatch[1], 10) : null;

      const srcMatch = tag.match(/(?:src|data-src|data-original)=['"]([^'"]+)['"]/i);
      if (srcMatch) addCandidate(srcMatch[1], "html_img", w, h);

      const srcsetMatch = tag.match(/srcset=['"]([^'"]+)['"]/i);
      if (srcsetMatch) {
        const srcsetEntries = parseSrcset(srcsetMatch[1], articleUrl);
        for (const sEntry of srcsetEntries) {
          const sW = sEntry.width;
          let sH: number | null = null;
          if (sW !== null && w !== null && h !== null && w > 0) {
            sH = Math.round(sW * (h / w));
          }
          addCandidate(sEntry.url, "html_srcset", sW, sH);
        }
      }
    }

    console.log(`Candidates Collected & Deduplicated: ${candidates.length}`);

    // Rank
    const scored = candidates.map(c => ({ ...c, score: scoreCandidate(c) }));
    scored.sort((a, b) => b.score - a.score);

    if (scored.length === 0) {
      console.log(`[WARNING] No candidates extracted.`);
      return;
    }

    console.log(`\n--- Top 3 Ranked Candidates ---`);
    scored.slice(0, 3).forEach((c, idx) => {
      console.log(`[Rank #${idx + 1}] Score=${c.score} | Source=${c.source} | Width=${c.width ?? "null"} | Height=${c.height ?? "null"} | URL=${c.url}`);
    });

    const winner = scored[0];
    console.log(`\n🏆 WINNER SELECTED:`);
    console.log(`URL: ${winner.url}`);
    console.log(`Source: ${winner.source}`);
    console.log(`Width: ${winner.width ?? "Inferred/Explicit None"}`);
    console.log(`Score: ${winner.score}`);

    // Verification check: Ensure 240px or 320px did NOT win over 800px+
    if (winner.width && winner.width <= 320) {
      const higherResExists = scored.some(c => c.width && c.width >= 800);
      if (higherResExists) {
        console.error(`❌ REGRESSION DETECTED: Low resolution (${winner.width}px) won over higher resolution candidates!`);
      } else {
        console.log(`ℹ️ Note: Only low resolution candidate was available for this article.`);
      }
    } else {
      console.log(`✅ VERIFICATION PASSED: Selected high resolution candidate (${winner.width ?? "high-res"}px)!`);
    }

  } catch (err: any) {
    console.error(`Error auditing ${pub.name}:`, err?.message || err);
  }
}

async function runAllAudits() {
  for (const pub of publishers) {
    await testPublisher(pub);
  }
  console.log(`\n==================================================`);
  console.log(`FORENSIC AUDIT COMPLETE FOR ALL PUBLISHERS`);
  console.log(`==================================================\n`);
}

runAllAudits();
