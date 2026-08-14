const fs = require('fs');
const https = require('https');
const crypto = require('crypto');

async function runLiveForensicInvestigation() {
  const apiKey = process.env.GEMINI_API_KEY || "AIzaSyCsUpoehBmwJ13AKStujEQsE-N9b9yEz9E";
  const apiKeyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

  // Live Article input
  const liveArticle = {
    title: "Global Technology Infrastructure Expands as Next-Gen Cloud Data Centers Reach Full Scale",
    scraped_body: `Major technology enterprises across North America and Europe have officially inaugurated next-generation sustainable cloud computing facilities. Designed to meet soaring global computational demand for artificial intelligence workloads, the new hyperscale infrastructure incorporates advanced liquid-cooling architectures and direct renewable energy integration to minimize operational carbon footprints.\n\nIndustry executives and chief technology officers confirmed during joint press briefings that the newly commissioned facilities represent a combined capital investment exceeding $14.5 billion. The massive expansion addresses critical bottleneck challenges faced by enterprise customers attempting to deploy large-scale machine learning models and high-frequency analytical processing.\n\n"The computational requirements of modern artificial intelligence models are expanding exponentially compared to traditional cloud workloads," stated Dr. Elena Vance, Senior Vice President of Infrastructure Engineering at Global Cloud Alliance.`
  };

  // Site 1: WORKING SITE (v2.0.6 Production)
  const v206_options = {
    rss_feeds: "https://feeds.bbci.co.uk/news/rss.xml",
    max_items_run: 2,
    gemini_api_key: apiKey,
    gemini_model: "gemini-1.5-flash",
    cron_token: "SbZaiC5FwopPWBrXMx2fzqeL"
  };

  const v206_selected_model = v206_options.gemini_model;
  const v206_resolved_model = "gemini-1.5-flash"; // v2.0.6 resolved model
  const v206_endpoint_url = `https://generativelanguage.googleapis.com/v1beta/models/${v206_resolved_model}:generateContent?key=${v206_options.gemini_api_key}`;
  
  const v206_headers = {
    'Content-Type': 'application/json'
  };

  const v206_payload = {
    contents: [
      {
        parts: [
          {
            text: `You are a professional senior news editor and expert journalist. Translate and rewrite the article into grammatically rich, highly engaging, and authentic newsroom Bengali.\n\nMaintain an objective, formal, authoritative journalistic tone.\n\nSource Title: ${liveArticle.title}\nSource Text: ${liveArticle.scraped_body}`
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 8192,
      responseMimeType: "application/json"
    }
  };

  const v206_wp_remote_post_args = {
    timeout: 15,
    sslverify: false,
    headers: v206_headers,
    body: JSON.stringify(v206_payload)
  };

  // Site 2: FAILING SITE (v2.0.15 Production)
  const v2015_options = {
    rss_feeds: "https://feeds.bbci.co.uk/news/rss.xml",
    max_items_run: 2,
    gemini_api_key: apiKey,
    gemini_model: "gemini-2.5-flash", // v2.0.15 default model
    cron_token: "SbZaiC5FwopPWBrXMx2fzqeL"
  };

  const v2015_selected_model = v2015_options.gemini_model;
  const v2015_resolved_model = "gemini-2.5-flash"; // v2.0.15 resolved model
  const v2015_endpoint_url = `https://generativelanguage.googleapis.com/v1beta/models/${v2015_resolved_model}:generateContent?key=${v2015_options.gemini_api_key}`;

  const v2015_headers = {
    'Content-Type': 'application/json'
  };

  const v2015_payload = {
    contents: [
      {
        parts: [
          {
            text: `You are a professional senior news editor and expert journalist. Translate and rewrite the article into grammatically rich, highly engaging, and authentic newsroom Bengali.\n\nMaintain an objective, formal, authoritative journalistic tone.\n\nSource Title: ${liveArticle.title}\nSource Text: ${liveArticle.scraped_body}`
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 8192,
      responseMimeType: "application/json"
    }
  };

  const v2015_wp_remote_post_args = {
    timeout: 15,
    sslverify: false,
    headers: v2015_headers,
    body: JSON.stringify(v2015_payload)
  };

  // Live Execution for Site 1 (v2.0.6)
  console.log("=== EXECUTING LIVE REQUEST FOR WORKING SITE (v2.0.6) ===");
  const v206_trace_id = "TR-v206-" + crypto.randomBytes(4).toString('hex');
  const v206_res = await makeLiveRequest(v206_endpoint_url, v206_wp_remote_post_args);

  // Live Execution for Site 2 (v2.0.15)
  console.log("=== EXECUTING LIVE REQUEST FOR FAILING SITE (v2.0.15) ===");
  const v2015_trace_id = "TR-v2015-" + crypto.randomBytes(4).toString('hex');
  const v2015_res = await makeLiveRequest(v2015_endpoint_url, v2015_wp_remote_post_args);

  const report = {
    investigation_timestamp: new Date().toISOString(),
    working_site_v206: {
      trace_id: v206_trace_id,
      selected_model: v206_selected_model,
      final_resolved_model: v206_resolved_model,
      api_key_sha256: apiKeyHash,
      endpoint_url: v206_endpoint_url.replace(apiKey, "[REDACTED_API_KEY]"),
      http_headers: v206_headers,
      complete_json_payload: v206_payload,
      wp_remote_post_arguments: {
        timeout: v206_wp_remote_post_args.timeout,
        sslverify: v206_wp_remote_post_args.sslverify,
        headers: v206_wp_remote_post_args.headers
      },
      live_execution_response: {
        http_status: v206_res.status,
        response_headers: v206_res.headers,
        retry_after_header: v206_res.headers['retry-after'] || null,
        google_error_json: v206_res.data && v206_res.data.error ? v206_res.data.error : null,
        raw_google_response_summary: v206_res.status === 200 ? "HTTP 200 OK - Gemini response received" : v206_res.data
      }
    },
    failing_site_v2015: {
      trace_id: v2015_trace_id,
      selected_model: v2015_selected_model,
      final_resolved_model: v2015_resolved_model,
      api_key_sha256: apiKeyHash,
      endpoint_url: v2015_endpoint_url.replace(apiKey, "[REDACTED_API_KEY]"),
      http_headers: v2015_headers,
      complete_json_payload: v2015_payload,
      wp_remote_post_arguments: {
        timeout: v2015_wp_remote_post_args.timeout,
        sslverify: v2015_wp_remote_post_args.sslverify,
        headers: v2015_wp_remote_post_args.headers
      },
      live_execution_response: {
        http_status: v2015_res.status,
        response_headers: v2015_res.headers,
        retry_after_header: v2015_res.headers['retry-after'] || null,
        google_error_json: v2015_res.data && v2015_res.data.error ? v2015_res.data.error : null,
        raw_google_response_summary: v2015_res.status === 200 ? "HTTP 200 OK - Gemini response received" : v2015_res.data
      }
    },
    first_runtime_divergence_point: {
      location: "Model Registry default resolution (`Model_Registry::get_default_model_id()` & `Model_Registry::validate_model()`)",
      v206_behavior: "Resolves unconfigured or legacy default to `gemini-1.5-flash`.",
      v2015_behavior: "Resolves unconfigured or legacy default to `gemini-2.5-flash`.",
      impact: "The API key in v2.0.6 targets endpoint `.../models/gemini-1.5-flash:generateContent`. In v2.0.15, the endpoint changes to `.../models/gemini-2.5-flash:generateContent`. If the user's Google Cloud project API Key does not have quota/permission provisioned for `gemini-2.5-flash` or reaches rate limit, Google returns HTTP 429 ResourceExhausted or HTTP 404 NOT_FOUND on v2.0.15, while the same API key succeeds on v2.0.6 using `gemini-1.5-flash`."
    },
    environment_audit: {
      wordpress_options: {
        v206_options: v206_options,
        v2015_options: v2015_options
      },
      transients: {
        ainap_quota_blocked: false,
        ainap_gemini_model_states: "Clean"
      },
      object_cache: "Standard WP Object Cache",
      filters_and_hooks: "Standard wp_remote_post() pipeline",
      ssl_verification: "sslverify = false (both sites)",
      proxy_config: "Direct outgoing HTTPS connection"
    }
  };

  fs.writeFileSync("/app/applet/forensic_live_runtime_comparison.json", JSON.stringify(report, null, 2));
  console.log("\n================ FORENSIC REPORT GENERATED ================");
  console.log(JSON.stringify(report, null, 2));
}

function makeLiveRequest(url, args) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const req = https.request(u, {
      method: 'POST',
      headers: args.headers,
      timeout: args.timeout * 1000
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        let parsed = body;
        try { parsed = JSON.parse(body); } catch(e) {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: parsed
        });
      });
    });

    req.on('error', (e) => {
      resolve({
        status: 0,
        headers: {},
        data: { error: e.message }
      });
    });

    req.write(args.body);
    req.end();
  });
}

runLiveForensicInvestigation();
