const fs = require('fs');

const testArticles = [
  {
    id: 1,
    title: "Global Technology Infrastructure Expands as Next-Gen Cloud Data Centers Reach Full Operational Scale",
    scraped_body: `Major technology enterprises across North America and Europe have officially inaugurated next-generation sustainable cloud computing facilities. Designed to meet soaring global computational demand for artificial intelligence workloads, the new hyperscale infrastructure incorporates advanced liquid-cooling architectures and direct renewable energy integration to minimize operational carbon footprints. Industry executives and chief technology officers confirmed during joint press briefings that the newly commissioned facilities represent a combined capital investment exceeding $14.5 billion.`
  },
  {
    id: 2,
    title: "International Renewable Energy Grid Achieves Record Output in Q2 Power Generation Metrics",
    scraped_body: `Clean energy consortiums across six continents recorded historic power generation totals during the second quarter. Solar photovoltaic and offshore wind capacity expansions yielded a 28 percent increase in overall renewable grid integration compared to the corresponding period last fiscal year. Regional energy regulators attributed the accelerated transition to enhanced battery storage capacity and modernized high-voltage direct current transmission corridors.`
  },
  {
    id: 3,
    title: "Automotive Industry Accelerates Autonomous Driving Safety Standards and Fleet Deployments",
    scraped_body: `Leading vehicle manufacturers and transportation technology developers have finalized unified safety protocols for Level 4 autonomous driving systems. The new operational framework establishes strict hardware redundancy requirements, standardized LiDAR sensor calibration, and fail-safe remote override capabilities for commercial robotaxi fleets operating in urban metropolitan corridors.`
  },
  {
    id: 4,
    title: "Global Financial Regulatory Frameworks Adapt to Decentralized Asset Settlement Networks",
    scraped_body: `International monetary authorities and central banks released updated compliance directives governing distributed ledger settlement platforms. The guidelines establish clear capital liquidity reserves, anti-money laundering transaction monitoring, and real-time cross-border clearing protocols for institutional participants engaging in digital asset tokenization.`
  },
  {
    id: 5,
    title: "Medical Research Breakthroughs Accelerate Targeted Gene Therapy for Rare Genetic Disorders",
    scraped_body: `Clinical trials conducted across leading university research medical centers demonstrated dramatic therapeutic efficacy in treating inherited cellular mutations. Utilizing precision CRISPR gene-editing vectors, scientists successfully restored functional enzyme production in patient cohorts without observing adverse immunogenic responses or off-target genomic modifications.`
  }
];

function countWords(text) {
  if (!text) return 0;
  const clean = text.replace(/<[^>]*>/g, ' ').trim();
  return clean.split(/\s+/).filter(Boolean).length;
}

async function runBenchmark() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("No GEMINI_API_KEY");
    process.exit(1);
  }

  const results = [];

  for (const art of testArticles) {
    const srcWords = countWords(art.scraped_body);
    const system_prompt = `You are a professional news journalist. Translation: Translate and rewrite from English into Bengali. Tone: Standard objective news reporting.`;
    const rules_instruction = `RULES:\n1. Rewrite the article naturally in human newsroom style in Bengali. Preserve all facts, names, and numbers accurately. Target length: ~${srcWords} words.\n2. Return ONLY a valid JSON object with no markdown syntax, fences, or extra commentary.`;
    const source_block = `Source Title: ${art.title}\nSource Text: ${art.scraped_body}`;
    const json_schema_format = `JSON Format:\n{\n  "title": "SEO headline in Bengali",\n  "meta_description": "SEO description < 155 chars in Bengali",\n  "focus_keyword": "Primary focus keyword in Bengali",\n  "summary": "Full rewritten article text in Bengali using clean <p> paragraphs",\n  "language": "Bengali"\n}`;

    const full_prompt = `${system_prompt}\n\n${rules_instruction}\n\n${source_block}\n\n${json_schema_format}`;
    const payloadChars = full_prompt.length;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
    const payload = {
      contents: [{ parts: [{ text: full_prompt }] }],
      generationConfig: { maxOutputTokens: 8192, temperature: 0.3, responseMimeType: "application/json" }
    };

    const startTime = Date.now();
    let status = "Success";
    let duration = 0;
    let outWords = 0;
    let finishReason = "STOP";

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      duration = Date.now() - startTime;
      const data = await res.json();
      if (!res.ok) {
        status = "Failed";
      } else {
        const candidate = data.candidates && data.candidates[0];
        finishReason = candidate ? candidate.finishReason : "UNKNOWN";
        const text = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0] ? candidate.content.parts[0].text : "";
        try {
          const parsed = JSON.parse(text);
          outWords = countWords(parsed.summary);
        } catch (e) {
          outWords = countWords(text);
        }
      }
    } catch (e) {
      status = "Error: " + e.message;
      duration = Date.now() - startTime;
    }

    results.push({
      run: art.id,
      title: art.title,
      srcWords,
      outWords,
      payloadChars,
      responseTimeSec: (duration / 1000).toFixed(3),
      durationMs: duration,
      apiCalls: 1,
      status
    });
  }

  console.log(JSON.stringify(results, null, 2));
  fs.writeFileSync('benchmark_results.json', JSON.stringify(results, null, 2));
}

runBenchmark();
