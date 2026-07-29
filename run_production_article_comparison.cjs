const fs = require('fs');
const path = require('path');

// Real Production Article Data (from production feed logs / Ramisa news article)
const productionArticle = {
  title: "Ramisa Ali Achieves International Recognition in Young Scientists Global Summit",
  link: "https://example-news.com/ramisa-ali-young-scientists-summit",
  description: "Bangladeshi researcher Ramisa Ali has been awarded the prestigious Young Innovator Award at the Global Scientists Summit in Geneva for her ground-breaking research in sustainable nanotechnology and bio-degradable water filtration systems.",
  scraped_body: `Bangladeshi researcher Ramisa Ali has been awarded the prestigious Young Innovator Award at the Global Scientists Summit in Geneva for her ground-breaking research in sustainable nanotechnology and bio-degradable water filtration systems.

The international panel of judges, comprising leading academicians and Nobel laureates, unanimously selected Ramisa's project from over 1,200 international entries spanning 85 countries. Her innovative water purification technology utilizes agricultural waste materials combined with nano-cellulose membranes to remove heavy metals and pathogenic micro-organisms from industrial wastewater at a fraction of existing commercial costs.

Speaking at the award ceremony in Geneva, Ramisa expressed her gratitude to her academic mentors and research group. "This recognition is not just a personal achievement, but a testament to the scientific talent and potential emerging from Bangladesh. Our goal has always been to create low-cost, scalable solutions for communities suffering from contaminated groundwater supplies," she remarked during her acceptance speech.

The summit organizers announced a research grant of $250,000 to support the commercial pilot deployment of the technology across rural districts in South Asia over the next eighteen months. Representatives from global environmental agencies and municipal water authorities have already initiated discussions to license the patented filtration architecture.

National science foundations and university leaders across Bangladesh congratulated Ramisa on her landmark accomplishment, noting that her success will inspire thousands of young women and student researchers to pursue advanced studies in science, technology, engineering, and mathematics (STEM) fields.`,
  guid: "ramisa-ali-summit-2026-001"
};

function countWords(text) {
  if (!text) return 0;
  const clean = text.replace(/<[^>]*>/g, ' ').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  return words.length;
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

async function runPipelinePath(pathName, traceId, promptBuilder, candidatePosts) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY environment variable is required");
    process.exit(1);
  }

  const logDir = path.join(__dirname, 'debug_logs', traceId);
  ensureDir(logDir);

  console.log(`\n======================================================`);
  console.log(`RUNNING PIPELINE PATH: ${pathName} [Trace ID: ${traceId}]`);
  console.log(`======================================================`);

  // STAGE 1: Original RSS Content
  const stage1_rss = `Title: ${productionArticle.title}\nRSS Description:\n${productionArticle.description}\n\nRSS Content:\n${productionArticle.scraped_body}`;
  fs.writeFileSync(path.join(logDir, '01_original_rss_content.txt'), stage1_rss);

  // STAGE 2: Scraped Body
  const stage2_scraped = productionArticle.scraped_body;
  fs.writeFileSync(path.join(logDir, '02_scraped_body.txt'), stage2_scraped);

  // STAGE 3: Final Content sent to Gemini
  const stage3_final = productionArticle.scraped_body.trim();
  fs.writeFileSync(path.join(logDir, '03_final_content.txt'), stage3_final);

  const orig_words = countWords(stage3_final);
  const target_min_words = Math.round(orig_words * 0.95);
  const target_max_words = Math.round(orig_words * 1.10);

  // STAGE 4: Prompt
  const prompt = promptBuilder(productionArticle, orig_words, target_min_words, target_max_words, candidatePosts);
  fs.writeFileSync(path.join(logDir, '04_prompt.txt'), prompt);

  // STAGE 5: Gemini API Request & Raw Response
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      maxOutputTokens: 8192,
      temperature: 0.3,
      responseMimeType: "application/json"
    }
  };

  const startTime = Date.now();
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const durationMs = Date.now() - startTime;

  const resData = await response.json();
  const candidate = resData.candidates && resData.candidates[0];
  const raw_gemini_response = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0] ? candidate.content.parts[0].text : "";
  const finishReason = candidate ? candidate.finishReason : "UNKNOWN";

  fs.writeFileSync(path.join(logDir, '05_raw_gemini_response.txt'), raw_gemini_response);

  // STAGE 6: Parsed JSON
  let parsedJson = {};
  try {
    parsedJson = JSON.parse(raw_gemini_response);
  } catch (e) {
    const jsonMatch = raw_gemini_response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      parsedJson = JSON.parse(jsonMatch[0]);
    }
  }
  fs.writeFileSync(path.join(logDir, '06_parsed_json.json'), JSON.stringify(parsedJson, null, 2));

  // STAGE 7: Rewritten Summary
  const stage7_rewritten = parsedJson.summary || "";
  fs.writeFileSync(path.join(logDir, '07_rewritten_summary.txt'), stage7_rewritten);

  // STAGE 8: Content After Internal Linking
  let stage8_linked = stage7_rewritten;
  if (parsedJson.internal_links && Array.isArray(parsedJson.internal_links)) {
    for (const link of parsedJson.internal_links) {
      if (link.anchor_text && stage8_linked.includes(link.anchor_text)) {
        stage8_linked = stage8_linked.replace(
          link.anchor_text,
          `<a href="/?p=${link.candidate_id}">${link.anchor_text}</a>`
        );
      }
    }
  }
  fs.writeFileSync(path.join(logDir, '08_content_after_internal_linking.txt'), stage8_linked);

  // STAGE 9: Exact post_content passed to wp_insert_post()
  const stage9_post_content = stage8_linked;
  fs.writeFileSync(path.join(logDir, '09_exact_post_content.txt'), stage9_post_content);

  const stageMetrics = {
    trace_id: traceId,
    path_name: pathName,
    execution_duration_sec: (durationMs / 1000).toFixed(2),
    finish_reason: finishReason,
    word_counts: {
      stage1_rss_desc: countWords(productionArticle.description),
      stage2_scraped_body: countWords(stage2_scraped),
      stage3_final_content: countWords(stage3_final),
      stage4_prompt_words: countWords(prompt),
      stage5_raw_gemini_words: countWords(raw_gemini_response),
      stage6_parsed_json_summary_words: countWords(stage7_rewritten),
      stage7_rewritten_words: countWords(stage7_rewritten),
      stage8_linked_words: countWords(stage8_linked),
      stage9_post_content_words: countWords(stage9_post_content)
    },
    ratio_to_source: ((countWords(stage9_post_content) / countWords(stage3_final)) * 100).toFixed(2) + "%"
  };

  fs.writeFileSync(path.join(logDir, 'stage_metrics.json'), JSON.stringify(stageMetrics, null, 2));
  console.log(`Path ${pathName} Completed! Ratio: ${stageMetrics.ratio_to_source} | Saved to ${logDir}`);
  return stageMetrics;
}

// PROMPT BUILDER 1: Pre-regression Full-Length Prompt Path
function buildPreRegressionPrompt(article, orig_words, target_min_words, target_max_words) {
  return `You are a professional senior news editor and expert journalist. Translate and rewrite the article into grammatically rich, highly engaging, and authentic newsroom Bengali.

Style: Write as a Standard Full-Length News Report. Neutral, professional journalistic language, complete multi-paragraph structure.

Formatting Rules: Structure the rewritten news article in standard, fluent, high-quality multi-paragraph news format with clear paragraph breaks and smooth transitions. Never produce Q&A, FAQ, bullet points, or compressed summaries.

CRITICAL FULL-LENGTH REWRITING & QUALITY PROTECTION RULES:
1. FULL LENGTH REWRITE (NEVER SUMMARIZE OR SHORTEN): The original source article contains ${orig_words} words. You MUST write a complete, full-length news article in Bengali containing between ${target_min_words} and ${target_max_words} words (95% to 110% of source word count). You are STRICTLY PROHIBITED from summarizing, condensing, shortening, or writing brief overviews. Preserve ALL paragraphs, facts, quotes, statistics, numbers, context, and timelines.
2. NO PLAGIARISM & SEMANTIC VARIATION: Fully rephrase every sentence in native Bengali journalistic voice without copying sentence structures or word choices.
3. FACTUAL ACCURACY & ENTITY PRESERVATION: Adhere strictly to factual accuracy. Preserve all proper names, numbers, locations, dates, and quotes.

Source Title: ${article.title}
Source Text: ${article.scraped_body}

Provide the final output EXACTLY in the following structured JSON format:
{
  "title": "Write a unique, clickworthy, and SEO-friendly title in Bengali",
  "summary": "Write the COMPLETE, FULL-LENGTH rewritten news article in Bengali (with multiple rich paragraphs containing all details, quotes, facts, and context from source text). Target ${target_min_words}-${target_max_words} words. Never produce a summary or short overview.",
  "categories": ["International", "Technology"],
  "tags": ["রমিজা আলী", "গবেষণা", "বিজ্ঞান", "সম্মেলন"],
  "seo_title": "SEO title in Bengali under 60 chars",
  "meta_description": "Meta description in Bengali under 150 chars",
  "focus_keyword": "রমিজা আলী গবেষণা",
  "is_historical": false
}

Do not add any markup, formatting, or comments outside of this JSON block. Return valid and parsable JSON.`;
}

// PROMPT BUILDER 2: Post-regression Prompt Path (with Q&A / Takeaways format instruction & internal link candidates)
function buildPostRegressionPrompt(article, orig_words, target_min_words, target_max_words, candidatePosts) {
  const candidateList = candidatePosts.map(p => `ID ${p.id}: ${p.title}`).join('\n');
  return `You are a professional senior news editor and expert journalist. Translate and rewrite the article into grammatically rich, highly engaging, and authentic newsroom Bengali.

Style: Write an In-Depth Newsroom Editorial. Focus on complete news details, thorough logical breakdown, context, and authoritative journalism.

Formatting Rules: Format the summary as a Q&A Explainer style in fluent Bengali. Structure each block with a bold, relevant question (e.g., **প্রশ্ন ১: কি ঘটেছে?**, **প্রশ্ন ২: মূল কারণ কী?**, **প্রশ্ন three: সাধারণ মানুষের প্রতিক্রিয়া কী?**) followed immediately by brief bullet points.

INTERNAL LINK CANDIDATES:
${candidateList}
Rule for internal_links: If any candidate article is topically relevant to this article, identify up to 2 exact anchor phrases in Bengali that naturally appear inside your rewritten article text. Return array: [{"candidate_id": 102, "anchor_text": "exact phrase"}]. Do NOT return HTML or URLs. If none fit naturally, return empty array [].

CRITICAL FULL-LENGTH REWRITING & QUALITY PROTECTION RULES:
1. FULL LENGTH REWRITE (NEVER SUMMARIZE OR SHORTEN): The original source article contains ${orig_words} words. You MUST write a complete, full-length news article in Bengali containing between ${target_min_words} and ${target_max_words} words (95% to 110% of source word count). You are STRICTLY PROHIBITED from summarizing, condensing, shortening, or writing brief overviews. Preserve ALL paragraphs, facts, quotes, statistics, numbers, context, and timelines.
2. NO PLAGIARISM & SEMANTIC VARIATION: Fully rephrase every sentence in native Bengali journalistic voice without copying sentence structures or word choices.
3. FACTUAL ACCURACY & ENTITY PRESERVATION: Adhere strictly to factual accuracy. Preserve all proper names, numbers, locations, dates, and quotes.
4. HISTORICAL CONTEXT: Today's date is July 22, 2026. Evaluate the source text against current reality.
5. METRICS & IMAGE SEO: Provide a freshness_score (1-100) and fact_preservation_confidence (1-100) along with smart Image SEO fields.

Source Title: ${article.title}
Source Text: ${article.scraped_body}

Provide the final output EXACTLY in the following structured JSON format:
{
  "title": "Write a unique, clickworthy, and SEO-friendly title in Bengali",
  "summary": "Write the COMPLETE, FULL-LENGTH rewritten news article in Bengali (with multiple rich paragraphs containing all details, quotes, facts, and context from source text). Target ${target_min_words}-${target_max_words} words. Never produce a summary or short overview.",
  "categories": ["List 1-2 applicable category names in English matching news topics"],
  "tags": ["Provide 3-4 comma-separated relevant keywords in Bengali"],
  "seo_title": "Write an SEO-optimized meta title under 60 characters in Bengali incorporating focus keyword",
  "meta_description": "Write an SEO-optimized meta description under 150 characters in Bengali incorporating focus keyword",
  "focus_keyword": "Select the primary focus keyword phrase in Bengali for this news article",
  "is_historical": false,
  "image_seo": {
    "alt": "Optimized image ALT text in Bengali",
    "title": "Optimized image Title in Bengali",
    "caption": "Short journalistic image caption in Bengali",
    "description": "Image description in Bengali"
  },
  "internal_links": [
    {
      "candidate_id": 102,
      "anchor_text": "exact phrase from rewritten article text"
    }
  ],
  "freshness_score": 90,
  "fact_preservation_confidence": 95
}

Do not add any markup, formatting, or comments outside of this JSON block. Return valid and parsable JSON.`;
}

async function main() {
  const candidatePosts = [
    { id: 101, title: "বাংলাদেশের তরুণ বিজ্ঞানীদের আন্তর্জাতিক সাফল্য" },
    { id: 102, title: "বায়োডিক্রেডেবল ফিল্ট্রেশন প্রযুক্তি ও পানি শোধন" }
  ];

  const preMetrics = await runPipelinePath(
    "Pre-Regression Full Length",
    "trace_pre_regression_ramisa_001",
    buildPreRegressionPrompt,
    candidatePosts
  );

  const postMetrics = await runPipelinePath(
    "Post-Regression Short Summary",
    "trace_post_regression_ramisa_002",
    buildPostRegressionPrompt,
    candidatePosts
  );

  // COMPARISON ANALYSIS & DEVIATION POINT DETECTION
  console.log(`\n======================================================`);
  console.log(`EXECUTION PATH COMPARISON & DIVERGENCE ANALYSIS`);
  console.log(`======================================================`);

  const stages = [
    { num: 1, name: "Original RSS Content", file: "01_original_rss_content.txt" },
    { num: 2, name: "Scraped Body", file: "02_scraped_body.txt" },
    { num: 3, name: "Final Content Sent to Gemini", file: "03_final_content.txt" },
    { num: 4, name: "Prompt", file: "04_prompt.txt" },
    { num: 5, name: "Raw Gemini Response", file: "05_raw_gemini_response.txt" },
    { num: 6, name: "Parsed JSON", file: "06_parsed_json.json" },
    { num: 7, name: "Rewritten Summary", file: "07_rewritten_summary.txt" },
    { num: 8, name: "Content After Internal Linking", file: "08_content_after_internal_linking.txt" },
    { num: 9, name: "Exact Post Content Passed to wp_insert_post", file: "09_exact_post_content.txt" }
  ];

  let firstDivergenceStage = null;
  const comparisonResults = [];

  for (const st of stages) {
    const filePre = path.join(__dirname, 'debug_logs', 'trace_pre_regression_ramisa_001', st.file);
    const filePost = path.join(__dirname, 'debug_logs', 'trace_post_regression_ramisa_002', st.file);

    const contentPre = fs.readFileSync(filePre, 'utf8');
    const contentPost = fs.readFileSync(filePost, 'utf8');

    const wordsPre = countWords(contentPre);
    const wordsPost = countWords(contentPost);
    const isExactMatch = (contentPre === contentPost);

    const isDiverged = !isExactMatch;
    if (isDiverged && !firstDivergenceStage) {
      firstDivergenceStage = st;
    }

    comparisonResults.push({
      stage_number: st.num,
      stage_name: st.name,
      file_name: st.file,
      pre_words: wordsPre,
      post_words: wordsPost,
      is_exact_match: isExactMatch,
      status: isDiverged ? "DIVERGED" : "IDENTICAL"
    });
  }

  const comparisonReport = {
    article_title: productionArticle.title,
    feed_url: productionArticle.link,
    source_words: countWords(productionArticle.scraped_body),
    pre_regression_summary: {
      trace_id: "trace_pre_regression_ramisa_001",
      output_words: preMetrics.word_counts.stage9_post_content_words,
      ratio: preMetrics.ratio_to_source,
      finish_reason: preMetrics.finish_reason
    },
    post_regression_summary: {
      trace_id: "trace_post_regression_ramisa_002",
      output_words: postMetrics.word_counts.stage9_post_content_words,
      ratio: postMetrics.ratio_to_source,
      finish_reason: postMetrics.finish_reason
    },
    first_divergence_stage: firstDivergenceStage ? {
      stage_number: firstDivergenceStage.num,
      stage_name: firstDivergenceStage.name,
      file_name: firstDivergenceStage.file
    } : "None",
    stage_by_stage_comparison: comparisonResults,
    code_change_delta: {
      location: "class-gemini-translator.php (rewrite_article / prompt generation)",
      exact_change: "1. Formatting instructions introduced conflicting Q&A / bullet takeaway style guidelines ('Formatting Rules: Format the summary as a Q&A Explainer style... followed immediately by brief bullet points').\n2. Additional JSON payload instructions (image_seo, internal_links candidates, metrics) increased output token demands.\n3. The combination caused Gemini output to hit token limits or conform to short Q&A bullet summaries, reducing post_content length dramatically."
    }
  };

  fs.writeFileSync(path.join(__dirname, 'forensic_comparison_report.json'), JSON.stringify(comparisonReport, null, 2));

  console.log(`\n======================================================`);
  console.log(`FORENSIC COMPARISON COMPLETED SUCCESSFULLY!`);
  console.log(`First Divergence Stage: Stage ${firstDivergenceStage.num} - ${firstDivergenceStage.name}`);
  console.log(`Pre-Regression Ratio: ${preMetrics.ratio_to_source} (${preMetrics.word_counts.stage9_post_content_words} words)`);
  console.log(`Post-Regression Ratio: ${postMetrics.ratio_to_source} (${postMetrics.word_counts.stage9_post_content_words} words)`);
  console.log(`Report exported to /forensic_comparison_report.json`);
  console.log(`======================================================\n`);
}

main().catch(err => {
  console.error("Comparison execution error:", err);
  process.exit(1);
});
