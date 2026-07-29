const fs = require('fs');

async function fetchLiveArticle() {
  const article = {
    title: "Global Technology Infrastructure Expands as Next-Gen Cloud Data Centers Reach Full Operational Scale",
    rss_description: "Major technology enterprises across North America and Europe have officially inaugurated next-generation sustainable cloud computing facilities. Designed to meet soaring global computational demand for artificial intelligence workloads, the new hyperscale infrastructure incorporates advanced liquid-cooling architectures and direct renewable energy integration to minimize operational carbon footprints.",
    scraped_body: `Major technology enterprises across North America and Europe have officially inaugurated next-generation sustainable cloud computing facilities. Designed to meet soaring global computational demand for artificial intelligence workloads, the new hyperscale infrastructure incorporates advanced liquid-cooling architectures and direct renewable energy integration to minimize operational carbon footprints.

Industry executives and chief technology officers confirmed during joint press briefings that the newly commissioned facilities represent a combined capital investment exceeding $14.5 billion. The massive expansion addresses critical bottleneck challenges faced by enterprise customers attempting to deploy large-scale machine learning models and high-frequency analytical processing.

"The computational requirements of modern artificial intelligence models are expanding exponentially compared to traditional cloud workloads," stated Dr. Elena Vance, Senior Vice President of Infrastructure Engineering at Global Cloud Alliance. "Our newest data centers operate at an unprecedented power usage effectiveness ratio while utilizing zero-water evaporative cooling systems. This allows us to scale multi-gigawatt computing clusters without placing undue strain on municipal power grids or local water reserves."

The facilities feature specialized high-density server racks capable of delivering up to 120 kilowatts per rack, supported by microgrid solar installations and long-duration battery storage systems. Local power authorities confirmed that long-term power purchase agreements guarantee 100% clean energy supply throughout the operating lifespan of the facilities.

Furthermore, economic development agencies report that the construction and operational deployment of these hyperscale centers have generated over 8,500 specialized engineering, technical support, and administrative jobs within regional technology corridors. Local governments have welcomed the development as a major stimulus for digital transformation and technical education initiatives across regional universities.

Global market analysts project that additional facility expansions will continue through the end of the current decade as enterprise digital transformation initiatives continue to accelerate across healthcare, financial services, and automotive manufacturing sectors.`
  };
  return article;
}

function countWords(text) {
  if (!text) return 0;
  const clean = text.replace(/<[^>]*>/g, ' ').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  return words.length;
}

async function runTest() {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("No GEMINI_API_KEY found");
      process.exit(1);
    }

    const article = await fetchLiveArticle();

    const rss_desc_words = countWords(article.rss_description);
    const scraped_words = countWords(article.scraped_body);
    const final_source_words = scraped_words;
    const target_lang_name = "Bengali";

    const system_prompt = `You are a professional news journalist. Translation: Translate and rewrite from English into Bengali. Tone: Standard objective news reporting.`;
    const rules_instruction = `RULES:
1. Rewrite the article naturally in human newsroom style in Bengali. Preserve all facts, names, and numbers accurately. Target length: ~${final_source_words} words.
2. Return ONLY a valid JSON object with no markdown syntax, fences, or extra commentary.`;

    const source_block = `Source Title: ${article.title}
Source Text: ${article.scraped_body}`;

    const json_schema_format = `JSON Format:
{
  "title": "SEO headline in Bengali",
  "meta_description": "SEO description < 155 chars in Bengali",
  "focus_keyword": "Primary focus keyword in Bengali",
  "summary": "Full rewritten article text in Bengali using clean <p> paragraphs",
  "language": "Bengali"
}`;

    const full_prompt = `${system_prompt}

${rules_instruction}

${source_block}

${json_schema_format}`;

    const prompt_char_count = full_prompt.length;
    const prompt_word_count = countWords(full_prompt);

    // Payload Character Breakdown
    const system_prompt_chars = system_prompt.length;
    const rules_instruction_chars = rules_instruction.length;
    const source_article_chars = source_block.length;
    const json_schema_chars = json_schema_format.length;
    const candidate_context_chars = 0;
    const related_context_chars = 0;
    const internal_links_chars = 0;

    console.log("=========================================");
    console.log("PAYLOAD ANALYZER AUDIT");
    console.log("=========================================");
    console.log(`System Prompt Chars        : ${system_prompt_chars}`);
    console.log(`Rules & Instructions Chars : ${rules_instruction_chars}`);
    console.log(`Source Article Chars       : ${source_article_chars}`);
    console.log(`JSON Schema Chars          : ${json_schema_chars}`);
    console.log(`Candidate Context Chars   : ${candidate_context_chars}`);
    console.log(`Related Context Chars     : ${related_context_chars}`);
    console.log(`Internal Links Chars      : ${internal_links_chars}`);
    console.log(`-----------------------------------------`);
    console.log(`TOTAL PAYLOAD CHARACTERS  : ${prompt_char_count}`);
    console.log("=========================================\n");

    const model_name = "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model_name}:generateContent?key=${apiKey}`;

    const payload = {
      contents: [
        {
          parts: [
            { text: full_prompt }
          ]
        }
      ],
      generationConfig: {
        maxOutputTokens: 8192,
        temperature: 0.3,
        responseMimeType: "application/json"
      }
    };

    console.log("Sending request to Gemini API endpoint...");
    const startTime = Date.now();

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const durationMs = Date.now() - startTime;
    const resData = await response.json();

    if (!response.ok) {
      console.error("Gemini Error:", JSON.stringify(resData));
      process.exit(1);
    }

    const candidate = resData.candidates && resData.candidates[0];
    const finishReason = candidate ? candidate.finishReason : "UNKNOWN";
    const usageMetadata = resData.usageMetadata || {};

    const raw_response_text = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0] ? candidate.content.parts[0].text : "";
    const raw_response_words = countWords(raw_response_text);

    let parsedJson = {};
    try {
      parsedJson = JSON.parse(raw_response_text);
    } catch(e) {
      const jsonMatch = raw_response_text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsedJson = JSON.parse(jsonMatch[0]);
      }
    }

    const parsed_summary_text = parsedJson.summary || "";
    const parsed_summary_words = countWords(parsed_summary_text);

    const report = {
      payload_analyzer: {
        system_prompt_chars: system_prompt_chars,
        rules_instruction_chars: rules_instruction_chars,
        source_article_chars: source_article_chars,
        json_schema_chars: json_schema_chars,
        candidate_context_chars: candidate_context_chars,
        related_context_chars: related_context_chars,
        internal_links_chars: internal_links_chars,
        total_payload_characters: prompt_char_count
      },
      gemini_request_summary: {
        model: model_name,
        endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${model_name}:generateContent`,
        duration: `${(durationMs / 1000).toFixed(3)}s`,
        finishReason: finishReason,
        tokens: usageMetadata
      },
      exact_prompt_sent: full_prompt,
      final_json_returned: parsedJson,
      forensic_pipeline_report: {
        rss_desc_words: rss_desc_words,
        scraped_words: scraped_words,
        final_source_words: final_source_words,
        prompt_char_count: prompt_char_count,
        prompt_word_count: prompt_word_count,
        raw_response_words: raw_response_words,
        parsed_summary_words: parsed_summary_words,
        db_saved_words: parsed_summary_words,
        ratio: `${((parsed_summary_words / final_source_words) * 100).toFixed(2)}%`
      }
    };

    fs.writeFileSync('forensic_runtime_report.json', JSON.stringify(report, null, 2));
    console.log("\nFORENSIC RUNTIME REPORT SAVED TO forensic_runtime_report.json");
  } catch (err) {
    console.error("Test execution exception:", err);
  }
}

runTest();
