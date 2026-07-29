const fs = require('fs');

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function callGemini(promptText, apiKey) {
  const model = 'gemini-2.5-flash';
  
  for (let attempt = 1; attempt <= 3; attempt++) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }]
      })
    });
    
    const data = await response.json();
    
    if (data.error && data.error.code === 429) {
      console.log(`Attempt ${attempt} got 429. Message: ${data.error.message}`);
      if (attempt < 3) {
        console.log("Waiting 65 seconds for quota reset...");
        await sleep(65000);
        continue;
      } else {
        throw new Error(`429 on ${model}: ${data.error.message}`);
      }
    }
    
    if (data.candidates && data.candidates[0].content.parts[0].text) {
      return data.candidates[0].content.parts[0].text;
    }
    
    throw new Error("Invalid response: " + JSON.stringify(data));
  }
}

function robustJsonDecode(text) {
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  }
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    console.log("JSON Parse Error, trying regex fallbacks...");
    const result = {};
    const titleM = cleaned.match(/"title"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i);
    if (titleM) result.title = titleM[1];
    const statusM = cleaned.match(/"event_status"\s*:\s*"([A-Z_]+)"/i);
    if (statusM) result.event_status = statusM[1].toUpperCase();
    const reasonM = cleaned.match(/"event_status_reason"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i);
    if (reasonM) result.event_status_reason = reasonM[1];
    const histM = cleaned.match(/"is_historical"\s*:\s*(true|false)/i);
    if (histM) result.is_historical = histM[1].toLowerCase() === 'true';
    return result;
  }
}

function processDecision(parsed) {
  const event_status = (parsed.event_status || 'CURRENT_EVENT').toUpperCase();
  const event_status_reason = parsed.event_status_reason || 'Default reason.';
  const is_historical = Boolean(parsed.is_historical);

  const should_reject = (event_status === 'ARCHIVAL_NEWS' || (is_historical === true && !['CURRENT_EVENT', 'ONGOING_EVENT', 'HISTORICAL_REFERENCE_ONLY'].includes(event_status)));
  const decision = should_reject ? 'REJECT (Archival News Detected)' : 'ALLOW (Fresh/Current Event or Historical Context Only)';

  return {
    event_status,
    event_status_reason,
    is_historical,
    should_reject,
    decision
  };
}

async function run() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY environment variable is missing.");
    process.exit(1);
  }

  const currentDate = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  console.log("=================================================================");
  const echo = console.log;
  echo("  WP NewsMaster - Event Timeliness & Freshness Redesign Verification");
  echo("=================================================================");
  echo(`Current Date: ${currentDate}\n`);

  // --- TEST CASE 1: Fresh News with Historical Context ---
  echo("[TEST 1] Fresh BBC-style Article (Today's event referencing 2019)");
  const freshTitle = "UK Prime Minister Announces New Economic Growth Strategy Amid Global Shifts";
  const freshBody = "London — The Prime Minister has today unveiled a landmark economic policy aimed at boosting domestic manufacturing and green energy investments across the United Kingdom. Speaking at Parliament today, officials outlined a multi-billion pound initiative. While critics point back to economic challenges faced during the 2019 general election and previous administration policies, ministers emphasized that today's announcement represents a fresh chapter and immediate response to current inflation trends.";

  const prompt1 = `You are a professional journalist and expert translator. Translate and rewrite the article into English.

CRITICAL REWRITING RULES:
1. FULL LENGTH REWRITE (NEVER SUMMARIZE): Preserve all details.
2. NO PLAGIARISM: Fully rephrase every sentence.
3. FACTUAL ACCURACY: Maintain strict factual accuracy.
4. EVENT TIMELINESS & HISTORICAL CONTEXT: Today's date is ${currentDate}. Evaluate the article's MAIN EVENT against current global reality:
   - Distinguish between the MAIN EVENT being reported vs HISTORICAL BACKGROUND or PAST REFERENCES mentioned in the body.
   - If the main story is reporting a current, new, recent, or ongoing development (even if it references historical context), set "event_status" to "CURRENT_EVENT", "ONGOING_EVENT", or "HISTORICAL_REFERENCE_ONLY". Set "is_historical": false.
   - Set "event_status" to "ARCHIVAL_NEWS" and "is_historical": true ONLY IF the main event being reported occurred in the past (e.g. years or months ago) and the article is NOT reporting any new current development.
   - Allowed values for "event_status": "CURRENT_EVENT", "ONGOING_EVENT", "HISTORICAL_REFERENCE_ONLY", "ARCHIVAL_NEWS", "UNKNOWN".
   - Provide a brief 1-sentence explanation in "event_status_reason".

Source Title: ${freshTitle}
Source Text: ${freshBody}

Provide the final output EXACTLY in the following structured JSON format:
{
  "title": "Rewritten title",
  "summary": "Rewritten summary",
  "categories": ["National"],
  "tags": ["UK", "Economy"],
  "seo_title": "SEO Title",
  "meta_description": "Meta desc",
  "focus_keyword": "UK economy",
  "event_status": "CURRENT_EVENT",
  "event_status_reason": "Provide a brief explanation of why this main event is current, ongoing, or archival.",
  "is_historical": false
}`;

  try {
    const rawResp1 = await callGemini(prompt1, apiKey);
    const parsed1 = robustJsonDecode(rawResp1);
    const result1 = processDecision(parsed1);

    echo("\n--- Gemini Response Metadata ---");
    echo(`title: ${parsed1.title}`);
    echo(`event_status: ${result1.event_status}`);
    echo(`event_status_reason: ${result1.event_status_reason}`);
    echo(`is_historical: ${result1.is_historical}`);
    echo(`Publish Decision: ${result1.decision}`);

    if (!result1.should_reject) {
      echo(">> TEST 1 PASSED: Fresh news with 2019 background reference was ALLOWED and PUBLISHED.");
    } else {
      echo(">> TEST 1 FAILED: Fresh news was falsely rejected!");
    }
  } catch (err) {
    console.error("Test 1 error:", err);
  }

  echo("\n-----------------------------------------------------------------\n");

  // --- TEST CASE 2: Archival News from 2019 ---
  echo("[TEST 2] Pure Archival News from May 2019 (Theresa May Resignation)");
  const archivalTitle = "Theresa May Resigns as Conservative Leader in 2019 Brexit Crisis";
  const archivalBody = "London, May 24, 2019 — Theresa May announced today she will step down as Conservative leader on Friday June 7, ending a three-year tenure as prime minister dominated by Brexit turmoil. Delivering an emotional speech outside 10 Downing Street, May admitted regret at failing to deliver Brexit after three defeated deal attempts.";

  const prompt2 = `You are a professional journalist and expert translator. Translate and rewrite the article into English.

CRITICAL REWRITING RULES:
1. FULL LENGTH REWRITE (NEVER SUMMARIZE): Preserve all details.
2. NO PLAGIARISM: Fully rephrase every sentence.
3. FACTUAL ACCURACY: Maintain strict factual accuracy.
4. EVENT TIMELINESS & HISTORICAL CONTEXT: Today's date is ${currentDate}. Evaluate the article's MAIN EVENT against current global reality:
   - Distinguish between the MAIN EVENT being reported vs HISTORICAL BACKGROUND or PAST REFERENCES mentioned in the body.
   - If the main story is reporting a current, new, recent, or ongoing development (even if it references historical context), set "event_status" to "CURRENT_EVENT", "ONGOING_EVENT", or "HISTORICAL_REFERENCE_ONLY". Set "is_historical": false.
   - Set "event_status" to "ARCHIVAL_NEWS" and "is_historical": true ONLY IF the main event being reported occurred in the past (e.g. years or months ago) and the article is NOT reporting any new current development.
   - Allowed values for "event_status": "CURRENT_EVENT", "ONGOING_EVENT", "HISTORICAL_REFERENCE_ONLY", "ARCHIVAL_NEWS", "UNKNOWN".
   - Provide a brief 1-sentence explanation in "event_status_reason".

Source Title: ${archivalTitle}
Source Text: ${archivalBody}

Provide the final output EXACTLY in the following structured JSON format:
{
  "title": "Rewritten title",
  "summary": "Rewritten summary",
  "categories": ["International"],
  "tags": ["UK", "Brexit"],
  "seo_title": "SEO Title",
  "meta_description": "Meta desc",
  "focus_keyword": "Theresa May",
  "event_status": "CURRENT_EVENT",
  "event_status_reason": "Provide a brief explanation of why this main event is current, ongoing, or archival.",
  "is_historical": false
}`;

  try {
    const rawResp2 = await callGemini(prompt2, apiKey);
    const parsed2 = robustJsonDecode(rawResp2);
    const result2 = processDecision(parsed2);

    echo("\n--- Gemini Response Metadata ---");
    echo(`title: ${parsed2.title}`);
    echo(`event_status: ${result2.event_status}`);
    echo(`event_status_reason: ${result2.event_status_reason}`);
    echo(`is_historical: ${result2.is_historical}`);
    echo(`Publish Decision: ${result2.decision}`);

    if (result2.should_reject) {
      echo(">> TEST 2 PASSED: 2019 archival news was correctly REJECTED.");
    } else {
      echo(">> TEST 2 FAILED: 2019 archival news was falsely allowed!");
    }
  } catch (err) {
    console.error("Test 2 error:", err);
  }

  echo("\n=================================================================");
}

run();
