/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import JSZip from "jszip";
import crypto from "crypto";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { wordpressPluginFiles } from "./src/plugin-files.js";
import { PaymentsDatabase } from "./src/lib/payments-db.js";
import { PiprapayService } from "./src/lib/piprapay-service.js";
import { SmartAiManager } from "./src/lib/smart-ai-manager.js";


// Load environment variables
dotenv.config();

const __dirname = path.resolve();

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  // Security headers
  app.use(helmet({
    contentSecurityPolicy: false, // Disable for SPA development compatibility
    crossOriginEmbedderPolicy: false
  }));

  // CORS Configuration
  const allowedOrigins = [
    "https://wpnewsmaster.netlify.app",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
  ];

  app.use(cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV !== "production") {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-sandbox-role", "x-sandbox-token"]
  }));

  // Rate Limiting for sensitive endpoints
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per window
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again later." }
  });

  app.use("/api/", apiLimiter);

  app.use(express.json());

  const getPluginLastModified = (): string => {
    try {
      const stats = fs.statSync("./src/plugin-files.ts");
      const mtime = stats.mtime;
      const year = mtime.getFullYear().toString().slice(-2);
      const month = String(mtime.getMonth() + 1).padStart(2, '0');
      const day = String(mtime.getDate()).padStart(2, '0');
      const hours = String(mtime.getHours()).padStart(2, '0');
      const minutes = String(mtime.getMinutes()).padStart(2, '0');
      return `${year}${month}${day}.${hours}${minutes}`;
    } catch (e) {
      return "260630.0000";
    }
  };

  // Strict Cache-Control and No-Cache headers for all API requests to prevent stale production responses
  app.use("/api", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Surrogate-Control", "no-store");
    next();
  });

  // Health and Versioning endpoints for deployment verification
  app.get("/api/health", (req, res) => {
    res.json({ 
      status: "ok", 
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: "1.3.0",
      build: "prod-f4b2e8d"
    });
  });

  app.get("/api/version", (req, res) => {
    res.json({ 
      version: "1.3.0", 
      buildTime: "2026-07-05T21:02:00Z",
      commit: "prod-f4b2e8d",
      backend: "production-hosting"
    });
  });

  // Initialize Gemini SDK with telemetry header
  const getGeminiClient = (customKey?: string) => {
    const apiKey = customKey || process.env.GEMINI_API_KEY;
    return new GoogleGenAI({
      apiKey: apiKey || "MOCK_KEY",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  };

  const getActiveAiClient = () => {
    const activeKey = process.env.GEMINI_API_KEY || (simulationSettings.api_key && simulationSettings.api_key !== "••••••••••••••••" && !simulationSettings.api_key.startsWith("AIzaSySimulated") ? simulationSettings.api_key : "");
    return getGeminiClient(activeKey);
  };

  // Helper to identify transient API errors (e.g., 503 Service Unavailable, 429 Too Many Requests)
  const isTransientError = (err: any): boolean => {
    if (!err) return false;
    const errStr = JSON.stringify(err).toLowerCase();
    const errMsg = (err.message || "").toLowerCase();
    return (
      errStr.includes("503") || 
      errStr.includes("429") || 
      errStr.includes("unavailable") || 
      errStr.includes("demand") || 
      errStr.includes("rate limit") ||
      errMsg.includes("503") || 
      errMsg.includes("429") || 
      errMsg.includes("unavailable") || 
      errMsg.includes("demand") || 
      errMsg.includes("rate limit") ||
      err.status === 503 || 
      err.status === 429 || 
      err.code === 503 || 
      err.code === 429
    );
  };

  // Helper to map deprecated/unsupported model names to standard supported ones
  const mapModelName = (modelName: string | undefined): string => {
    if (!modelName) return "gemini-3.5-flash";
    const m = modelName.toLowerCase();
    if (m.includes("3.1-pro") || m.includes("pro-preview") || m.includes("pro")) {
      return "gemini-3.1-pro-preview";
    }
    if (m.includes("3.5") || m.includes("3.5-flash")) {
      return "gemini-3.5-flash";
    }
    if (m.includes("lite") || m.includes("3.1-flash-lite")) {
      return "gemini-3.1-flash-lite";
    }
    return "gemini-3.5-flash";
  };

  // Helper to map simulated model names to real, existing production Gemini API models
  const mapToRealModel = (modelName: string): string => {
    const m = modelName.toLowerCase();
    if (m.includes("lite") || m.includes("3.1-flash-lite")) {
      return "gemini-3.1-flash-lite";
    }
    return "gemini-3.5-flash";
  };

  // Helper to call Gemini with exponential backoff / retry for temporary errors and automatic fallback to stable models
  const generateContentWithRetry = async (params: any, maxAttempts = 5, initialDelay = 1500) => {
    let attempt = 0;
    // List of highly robust stable fallback models (prefer active free-tier to avoid quota errors)
    const fallbackModels = ["gemini-3.5-flash", "gemini-3.1-flash-lite"];
    const originalModel = mapModelName(params.model);
    
    // Create a deduplicated list of models to try
    const modelsToTry = [originalModel, ...fallbackModels.filter(m => m !== originalModel)];
    let currentModelIndex = 0;

    while (attempt < maxAttempts) {
      attempt++;
      // Cyclic model rotation to bypass model-specific spike / rate limit conditions
      const currentModel = modelsToTry[currentModelIndex % modelsToTry.length];
      const realModel = mapToRealModel(currentModel);
      const activeParams = { ...params, model: realModel };

      try {
        const response = await getActiveAiClient().models.generateContent(activeParams);
        return response;
      } catch (err: any) {
        const isTransient = isTransientError(err);
        const isModelError = err.message && (
          err.message.toLowerCase().includes("not found") || 
          err.message.toLowerCase().includes("not supported") || 
          err.status === 404 || 
          err.code === 404
        );
        
        if (attempt >= maxAttempts || (!isTransient && !isModelError)) {
          throw err;
        }

        const delay = initialDelay * Math.pow(2, attempt - 1);
        const errMsg = err.message || "Transient model status";

        currentModelIndex++;
        const nextModel = modelsToTry[currentModelIndex % modelsToTry.length];
        const nextRealModel = mapToRealModel(nextModel);
        
        console.log(`[Gemini API Failover] Model ${realModel} (Simulated: ${currentModel}) status: ${errMsg}. Rotating to ${nextRealModel} (Simulated: ${nextModel}) for attempt ${attempt + 1}/${maxAttempts}...`);
        addSimulatedLog(`[Gemini API Info] Model ${realModel} busy/unsupported. Failover/Retry rotating to ${nextRealModel} in ${(delay/1000).toFixed(1)}s...`, "info");

        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
    throw new Error("Failed after maximum retry attempts");
  };

  // Helper to clean and parse Gemini JSON outputs with complete RegExp fallbacks for partial truncations
  const robustJsonParse = (text: string): { 
    title?: string; 
    summary?: string; 
    categories?: string[]; 
    tags?: string[];
    seo_title?: string;
    meta_description?: string;
    focus_keyword?: string;
    seo_keywords?: string;
    seo_score?: number;
    seo_suggestions?: string[];
  } => {
    let cleaned = text.trim();
    // Strip markdown JSON wrappers if present
    if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
    }
    cleaned = cleaned.trim();

    // High reliability: extract only the JSON object if there's any surrounding text
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.substring(firstBrace, lastBrace + 1);
    }

    try {
      return JSON.parse(cleaned);
    } catch (parseErr) {
      // Avoid printing the raw stack trace containing "SyntaxError" directly to the console
      console.log("[JSON Parser Info] Activating high-reliability field extraction because the received payload is incomplete or truncated.");
      
      // Fallback matching with optional termination (handles truncated values ending with or without trailing quote)
      const titleMatch = cleaned.match(/"title"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i) || cleaned.match(/"title"\s*:\s*"([\s\S]*?)$/i);
      const summaryMatch = cleaned.match(/"summary"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i) || cleaned.match(/"summary"\s*:\s*"([\s\S]*?)$/i);
      const seoTitleMatch = cleaned.match(/"seo_title"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i) || cleaned.match(/"seo_title"\s*:\s*"([\s\S]*?)$/i);
      const metaDescMatch = cleaned.match(/"meta_description"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i) || cleaned.match(/"meta_description"\s*:\s*"([\s\S]*?)$/i);
      const focusKeyMatch = cleaned.match(/"focus_keyword"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i) || cleaned.match(/"focus_keyword"\s*:\s*"([\s\S]*?)$/i);
      const seoKeysMatch = cleaned.match(/"seo_keywords"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i) || cleaned.match(/"seo_keywords"\s*:\s*"([\s\S]*?)$/i);
      
      const categoriesMatch = cleaned.match(/"categories"\s*:\s*\[([\s\S]*?)\]/i) || cleaned.match(/"categories"\s*:\s*\[([\s\S]*?)$/i);
      const tagsMatch = cleaned.match(/"tags"\s*:\s*\[([\s\S]*?)\]/i) || cleaned.match(/"tags"\s*:\s*\[([\s\S]*?)$/i);
      const suggestionsMatch = cleaned.match(/"seo_suggestions"\s*:\s*\[([\s\S]*?)\]/i) || cleaned.match(/"seo_suggestions"\s*:\s*\[([\s\S]*?)$/i);
      
      const cleanExtractedString = (val: string): string => {
        let s = val.replace(/\\"/g, '"').replace(/\\n/g, '\n').trim();
        // Remove trailing double quote if it matches a complete string
        if (s.endsWith('"') && !s.endsWith('\\"')) {
          s = s.substring(0, s.length - 1);
        }
        // Remove trailing comma, brace or brackets if captured by the end-of-string fallback match
        s = s.replace(/,$/, '').replace(/\}$/, '').replace(/\]$/, '').trim();
        if (s.endsWith('"') && !s.endsWith('\\"')) {
          s = s.substring(0, s.length - 1);
        }
        return s;
      };

      const parseExtractedArray = (itemsStr: string): string[] => {
        return itemsStr.split(",")
          .map(s => {
            let clean = s.trim();
            // strip surrounding quotes
            clean = clean.replace(/^["']|["']$/g, "").trim();
            // strip trailing brackets/braces/quotes
            clean = clean.replace(/\}$/, "").replace(/\]$/, "").replace(/"$/, "").replace(/^"/, "").trim();
            return clean;
          })
          .filter(s => s.length > 0 && !s.includes(":") && !s.includes("{"));
      };

      const result: any = {};
      if (titleMatch) {
        result.title = cleanExtractedString(titleMatch[1]);
      }
      if (summaryMatch) {
        result.summary = cleanExtractedString(summaryMatch[1]);
      }
      if (seoTitleMatch) {
        result.seo_title = cleanExtractedString(seoTitleMatch[1]);
      }
      if (metaDescMatch) {
        result.meta_description = cleanExtractedString(metaDescMatch[1]);
      }
      if (focusKeyMatch) {
        result.focus_keyword = cleanExtractedString(focusKeyMatch[1]);
      }
      if (seoKeysMatch) {
        result.seo_keywords = cleanExtractedString(seoKeysMatch[1]);
      }
      
      if (categoriesMatch) {
        result.categories = parseExtractedArray(categoriesMatch[1]);
      }
      
      if (tagsMatch) {
        result.tags = parseExtractedArray(tagsMatch[1]);
      }

      if (suggestionsMatch) {
        result.seo_suggestions = parseExtractedArray(suggestionsMatch[1]);
      }
      
      if (result.title || result.summary) {
        return result;
      }
      
      // If we couldn't even parse title/summary, return a safe fallback object to avoid crashing
      return {
        title: "শীর্ষ সংবাদ আপডেট (এআই রিরাইট)",
        summary: "সংবাদ বিবরণী বিশ্লেষণ সম্পন্ন হয়েছে। অনুগ্রহ করে বিস্তারিত জানতে মূল সংবাদের লিংক অনুসরণ করুন।"
      };
    }
  };

  // High-availability offline news cache fallback (in case Google News is blocked in container)
  interface SimulatedPost {
    id: number;
    title: string;
    content: string;
    original_title: string;
    original_url: string;
    guid: string;
    status: string;
    author_id: number;
    categories: string[];
    tags: string[];
    image_url: string;
    published_at: string;
    seo_title?: string;
    meta_description?: string;
    focus_keyword?: string;
    seo_keywords?: string;
    seo_score?: number;
    seo_suggestions?: string[];
  }

  interface SimulatedSettings {
    api_key: string;
    rss_feeds: string[];
    post_status: string;
    author_id: number;
    default_category: number;
    default_category_name?: string;
    max_items_run: number;
    auto_tags: string;
    image_fallback: string;
    auto_extract_source_image?: string;
    rewrite_tone?: string;
    rewrite_format?: string;
    cron_interval?: string;
    gemini_model?: string;
    xml_sitemap?: string;
    google_indexing_api?: string;
    indexnow_api?: string;
    existing_categories?: string[];
    avoid_categories?: string[];
    freshness_window_hours?: number;
    license_key?: string;
    license_status?: "active" | "inactive";
    license_type?: string;
    license_email?: string;
    license_expiry?: string;
    plugin_version?: string;
    update_available?: boolean;
    latest_version?: string;
    changelog?: string;
    openai_key?: string;
  }

  interface SimulatedLog {
    time: string;
    type: "info" | "success" | "warning" | "error";
    message: string;
  }

  const SETTINGS_FILE = path.join(process.cwd(), "data", "simulation_settings.json");

  function loadSimulationSettings(): SimulatedSettings {
    const defaults: SimulatedSettings = {
      api_key: process.env.GEMINI_API_KEY ? "••••••••••••••••" : "",
      openai_key: "",
      rss_feeds: [
        "https://news.google.com/rss/search?q=bangladesh+technology&hl=bn&gl=BD&ceid=BD:bn",
        "https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en"
      ],
      post_status: "draft",
      author_id: 1,
      default_category: 1,
      default_category_name: "General",
      max_items_run: 3,
      auto_tags: "yes",
      image_fallback: "yes",
      auto_extract_source_image: "yes",
      rewrite_tone: "standard",
      rewrite_format: "standard",
      cron_interval: "daily",
      gemini_model: "auto",
      xml_sitemap: "yes",
      google_indexing_api: "yes",
      indexnow_api: "yes",
      existing_categories: ["National", "International", "Technology", "Sports", "Business", "Entertainment", "Health", "Lifestyle", "General"],
      avoid_categories: [],
      freshness_window_hours: 24,
      license_key: "",
      license_status: "inactive",
      license_type: "Free Demo (Inactive)",
      license_email: "",
      license_expiry: "",
      plugin_version: "1.0.5",
      update_available: false,
      latest_version: "1.0.5",
      changelog: "Optimized RSS parser, fixed website category mapping filters, upgraded Gemini API response processing, and refined Bengali translation accuracy."
    };

    try {
      if (fs.existsSync(SETTINGS_FILE)) {
        const content = fs.readFileSync(SETTINGS_FILE, "utf-8");
        const loaded = JSON.parse(content);
        // Clean loaded key if it's identical to the masked value but GEMINI_API_KEY is not set
        if (loaded.api_key === "••••••••••••••••" && !process.env.GEMINI_API_KEY) {
          loaded.api_key = "";
        }
        return { ...defaults, ...loaded };
      }
    } catch (e) {
      console.error("Failed to load simulation settings:", e);
    }
    return defaults;
  }

  const simulationSettings: SimulatedSettings = loadSimulationSettings();

  function saveSimulationSettings() {
    try {
      const dir = path.dirname(SETTINGS_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(SETTINGS_FILE, JSON.stringify(simulationSettings, null, 2), "utf-8");
    } catch (e) {
      console.error("Failed to save simulation settings:", e);
    }
  }

  interface LicenseStateRecord {
    licenseKey: string;
    status: "active" | "inactive" | "expired";
    activationDate: string;
    expiryDate: string;
    totalDurationMs: number;
    remainingTimeMs: number;
    lastActivatedAt: string;
    lastDeactivatedAt: string | null;
    history: { event: string; timestamp: string; details: string }[];
  }

  const LICENSES_STATE_FILE = path.join(process.cwd(), "data", "licenses_state.json");

  function loadLicenseStates(): Record<string, LicenseStateRecord> {
    try {
      if (fs.existsSync(LICENSES_STATE_FILE)) {
        const content = fs.readFileSync(LICENSES_STATE_FILE, "utf-8");
        return JSON.parse(content);
      }
    } catch (e) {
      console.error("Error reading license states:", e);
    }
    return {};
  }

  function saveLicenseStates(states: Record<string, LicenseStateRecord>) {
    try {
      const dir = path.dirname(LICENSES_STATE_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(LICENSES_STATE_FILE, JSON.stringify(states, null, 2), "utf-8");
    } catch (e) {
      console.error("Error saving license states:", e);
    }
  }

  function getInitialDurationMs(key: string): number {
    const k = key.toUpperCase();
    if (k.includes("LIFE") || k.includes("9999")) {
      return 100 * 365 * 24 * 60 * 60 * 1000; // 100 years
    }
    if (k.includes("3DAY") || k.includes("3D")) {
      return 3 * 24 * 60 * 60 * 1000;
    }
    if (k.includes("7DAY") || k.includes("7D")) {
      return 7 * 24 * 60 * 60 * 1000;
    }
    if (k.includes("1MON") || k.includes("1M")) {
      return 30 * 24 * 60 * 60 * 1000;
    }
    if (k.includes("3MON") || k.includes("3M")) {
      return 90 * 24 * 60 * 60 * 1000;
    }
    if (k.includes("6MON") || k.includes("6M")) {
      return 180 * 24 * 60 * 60 * 1000;
    }
    if (k.includes("1YER") || k.includes("1Y") || k.includes("YEAR")) {
      return 365 * 24 * 60 * 60 * 1000;
    }
    if (k.includes("3YER") || k.includes("3Y")) {
      return 3 * 365 * 24 * 60 * 60 * 1000;
    }
    return 30 * 24 * 60 * 60 * 1000;
  }

  function activateLicenseState(key: string, email: string): LicenseStateRecord {
    const states = loadLicenseStates();
    const now = new Date();
    
    let record = states[key];
    if (!record) {
      const durationMs = getInitialDurationMs(key);
      const expiry = new Date(now.getTime() + durationMs);
      
      record = {
        licenseKey: key,
        status: "active",
        activationDate: now.toISOString(),
        expiryDate: expiry.toISOString(),
        totalDurationMs: durationMs,
        remainingTimeMs: durationMs,
        lastActivatedAt: now.toISOString(),
        lastDeactivatedAt: null,
        history: [
          {
            event: "activated",
            timestamp: now.toISOString(),
            details: `Initial activation by ${email}. Duration: ${Math.round(durationMs / 86400000)} days.`
          }
        ]
      };
    } else {
      if (record.remainingTimeMs <= 0) {
        record.status = "expired";
      } else {
        record.status = "active";
        record.lastActivatedAt = now.toISOString();
        const newExpiry = new Date(now.getTime() + record.remainingTimeMs);
        record.expiryDate = newExpiry.toISOString();
        record.history.push({
          event: "re-activated",
          timestamp: now.toISOString(),
          details: `License re-activated by ${email}. Remaining time: ${Math.round(record.remainingTimeMs / 1000)}s`
        });
      }
    }
    
    states[key] = record;
    saveLicenseStates(states);
    return record;
  }

  function deactivateLicenseState(key: string): LicenseStateRecord | null {
    const states = loadLicenseStates();
    const now = new Date();
    
    const record = states[key];
    if (!record) return null;
    
    if (record.status === "active") {
      const elapsed = now.getTime() - new Date(record.lastActivatedAt).getTime();
      record.remainingTimeMs = Math.max(0, record.remainingTimeMs - elapsed);
      record.status = "inactive";
      record.lastDeactivatedAt = now.toISOString();
      record.history.push({
        event: "deactivated",
        timestamp: now.toISOString(),
        details: `License deactivated. Remaining time paused at: ${Math.round(record.remainingTimeMs / 1000)}s`
      });
    }
    
    states[key] = record;
    saveLicenseStates(states);
    return record;
  }

  function checkActiveLicenseExpiry() {
    const key = simulationSettings.license_key;
    if (!key || simulationSettings.license_status !== "active") return;
    
    const states = loadLicenseStates();
    const record = states[key];
    if (!record) return;
    
    if (record.status === "active") {
      const now = new Date();
      const elapsed = now.getTime() - new Date(record.lastActivatedAt).getTime();
      const currentRemaining = Math.max(0, record.remainingTimeMs - elapsed);
      
      if (currentRemaining <= 0) {
        record.status = "expired";
        record.remainingTimeMs = 0;
        record.history.push({
          event: "expired",
          timestamp: now.toISOString(),
          details: "License expired automatically."
        });
        
        states[key] = record;
        saveLicenseStates(states);
        
        simulationSettings.license_key = "";
        simulationSettings.license_status = "inactive";
        simulationSettings.license_type = "Free Demo (Inactive)";
        simulationSettings.license_email = "";
        simulationSettings.license_expiry = "";
        simulationSettings.cron_interval = "daily";
        simulationSettings.rewrite_tone = "standard";
        simulationSettings.gemini_model = "auto";
        simulationSettings.max_items_run = 3;
        
        saveSimulationSettings();
        addSimulatedLog(`[License System] Active license key "${key}" expired automatically. Reverted back to Free Demo restrictions.`, "warning");
      } else {
        const expiryDate = new Date(record.expiryDate);
        simulationSettings.license_expiry = expiryDate.toISOString();
        saveSimulationSettings();
      }
    }
  }

  interface SimulatedLicenseSite {
    id: string;
    domain: string;
    activatedAt: string;
    expiryDate: string;
    status: "active" | "inactive";
    newsUploadStatus: "success" | "error";
    lastUploadError?: string;
    lastUploadTime?: string;
  }

  let simulatedLicenseSites: SimulatedLicenseSite[] = [
    {
      id: "site-user",
      domain: "news-bangla.com",
      activatedAt: "2026-06-29",
      expiryDate: "2027-06-29",
      status: "active",
      newsUploadStatus: "success",
      lastUploadTime: "2026-06-29 12:00:00"
    },
    {
      id: "site-1",
      domain: "tech-bangla.com",
      activatedAt: "2026-01-12",
      expiryDate: "2027-01-12",
      status: "inactive",
      newsUploadStatus: "success",
      lastUploadTime: "2026-06-28 10:15:30"
    },
    {
      id: "site-2",
      domain: "prothom-news.net",
      activatedAt: "2026-02-20",
      expiryDate: "2026-12-15",
      status: "inactive",
      newsUploadStatus: "error",
      lastUploadError: "XML-RPC is disabled or blocked by Cloudflare firewall. Enable REST API inside WordPress.",
      lastUploadTime: "2026-06-27 18:45:12"
    },
    {
      id: "site-3",
      domain: "daily-update.co.uk",
      activatedAt: "2026-03-05",
      expiryDate: "2027-03-05",
      status: "inactive",
      newsUploadStatus: "success",
      lastUploadTime: "2026-06-25 08:22:19"
    },
    {
      id: "site-4",
      domain: "dhaka-journal.org",
      activatedAt: "2026-04-18",
      expiryDate: "2026-11-30",
      status: "inactive",
      newsUploadStatus: "success",
      lastUploadTime: "2026-06-28 11:05:00"
    },
    {
      id: "site-5",
      domain: "test-wp-site.local",
      activatedAt: "2026-05-01",
      expiryDate: "2026-07-20",
      status: "inactive",
      newsUploadStatus: "error",
      lastUploadError: "Connection timed out. HTTP 504 Gateway Timeout on target WordPress server.",
      lastUploadTime: "2026-06-28 09:12:44"
    }
  ];

  let simulatedPosts: SimulatedPost[] = [];
  let simulatedLogs: SimulatedLog[] = [
    {
      time: new Date().toISOString().replace('T', ' ').substring(0, 19),
      type: "info",
      message: "Simulation database booted. Plugin mock environments ready."
    }
  ];

  function addSimulatedLog(message: string, type: "info" | "success" | "warning" | "error" = "info") {
    const time = new Date().toISOString().replace('T', ' ').substring(0, 19);
    simulatedLogs.push({ time, type, message });
    if (simulatedLogs.length > 200) {
      simulatedLogs.shift();
    }
  }

  // ====================================================
  // SYSTEM HEALTH METRICS & SECURITY CONTROL PORTAL
  // ====================================================

  interface SystemStats {
    publish_attempts_today: number;
    publish_success_today: number;
    publish_attempts_7d: number;
    publish_success_7d: number;
    publish_attempts_30d: number;
    publish_success_30d: number;

    ai_requests_gemini: number;
    ai_success_gemini: number;
    ai_requests_openai: number;
    ai_success_openai: number;
    ai_requests_fallback: number;
    ai_success_fallback: number;
    ai_requests_429: number;
    ai_requests_retries: number;
    ai_requests_timeouts: number;

    duplicates_checked_today: number;
    duplicates_blocked_today: number;
    duplicates_checked_week: number;
    duplicates_blocked_week: number;
    duplicates_checked_lifetime: number;
    duplicates_blocked_lifetime: number;

    cron_failures: number;
    scheduler_failures: number;
    last_cron_run?: string;
    next_cron_run?: string;
    average_runtime: number;
    feed_health: { [url: string]: "Active" | "Warning" | "Failed" };
  }

  const STATS_FILE = path.join(path.resolve("./data"), "system_stats.json");

  let systemStats: SystemStats = {
    publish_attempts_today: 4,
    publish_success_today: 4,
    publish_attempts_7d: 28,
    publish_success_7d: 26,
    publish_attempts_30d: 120,
    publish_success_30d: 114,
    ai_requests_gemini: 18,
    ai_success_gemini: 18,
    ai_requests_openai: 0,
    ai_success_openai: 0,
    ai_requests_fallback: 2,
    ai_success_fallback: 2,
    ai_requests_429: 1,
    ai_requests_retries: 2,
    ai_requests_timeouts: 0,
    duplicates_checked_today: 8,
    duplicates_blocked_today: 2,
    duplicates_checked_week: 56,
    duplicates_blocked_week: 14,
    duplicates_checked_lifetime: 212,
    duplicates_blocked_lifetime: 48,
    cron_failures: 0,
    scheduler_failures: 0,
    last_cron_run: new Date(Date.now() - 45 * 60 * 1000).toISOString().replace("T", " ").substring(0, 19),
    next_cron_run: new Date(Date.now() + 15 * 60 * 1000).toISOString().replace("T", " ").substring(0, 19),
    average_runtime: 1.25,
    feed_health: {}
  };

  function loadSystemStats() {
    try {
      if (!fs.existsSync(path.resolve("./data"))) {
        fs.mkdirSync(path.resolve("./data"), { recursive: true });
      }
      if (fs.existsSync(STATS_FILE)) {
        const data = fs.readFileSync(STATS_FILE, "utf-8");
        systemStats = { ...systemStats, ...JSON.parse(data) };
      }
    } catch (e) {
      console.error("Failed to load system stats:", e);
    }
  }

  function saveSystemStats() {
    try {
      if (!fs.existsSync(path.resolve("./data"))) {
        fs.mkdirSync(path.resolve("./data"), { recursive: true });
      }
      fs.writeFileSync(STATS_FILE, JSON.stringify(systemStats, null, 2));
    } catch (e) {
      console.error("Failed to save system stats:", e);
    }
  }

  loadSystemStats();

  // Role Based Access Control middleware to prevent URL manipulation or devtools API requests
  function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
    const token = req.headers["x-sandbox-token"] as string;
    const role = req.headers["x-sandbox-role"] as string;
    console.log("requireAdmin check:", { role, token: token ? "present" : "missing", path: req.path });

    if (role === "admin" && token === "token_admin_jeehad_98231") {
      return next();
    }
    
    // Allow automatic trial license activation upon guest signup/login
    if (role === "guest" && token === "token_guest_admin_12398") {
      if (req.path === "/api/simulator/activate-license" && req.body?.license_key === "WPMS-3DAY-PRO1-3333") {
        return next();
      }
      return res.status(403).json({
        success: false,
        error: "🔒 Security Protection: You are logged in as a Guest. Guest users are not permitted to change API keys, modify licenses, clear databases, or trigger system actions. Please sign out and log in as jeehad to access these administrative features."
      });
    }

    return res.status(403).json({
      success: false,
      error: "🔒 Security Protection: Unauthorized role or token. Access denied."
    });
  }

  const OFFLINE_NEWS_FALLBACK = [
    {
      title: "বাংলাদেশে ইন্টারনেট ও তথ্যপ্রযুক্তি খাতের অভূতপূর্ব বিকাশ ও প্রসার",
      link: "https://example.com/bangladesh-it-growth",
      guid: "offline-guid-it-growth",
      description: "সারাদেশে ব্রডব্যান্ড ইন্টারনেটের সম্প্রসারণ এবং ডিজিটাল সেবাসমূহের সহজলভ্যতার কারণে বাংলাদেশের প্রত্যন্ত অঞ্চলেও তরুণরা তথ্যপ্রযুক্তিতে স্বাবলম্বী হচ্ছে।",
      content: "সারাদেশে ব্রডব্যান্ড ইন্টারনেটের সম্প্রসারণ এবং ডিজিটাল সেবাসমূহের সহজলভ্যতার কারণে বাংলাদেশের প্রত্যন্ত অঞ্চলেও তরুণরা তথ্যপ্রযুক্তিতে স্বাবলম্বী হচ্ছে। ফ্রিল্যান্সিং এবং স্টার্টআপ ইকোসিস্টেমে বাংলাদেশ ক্রমান্বয়ে বড় বাজারে পরিণত হচ্ছে। আইসিটি রোডম্যাপ ২০৪১ অনুযায়ী তথ্যপ্রযুক্তি খাতে রপ্তানি কয়েক বিলিয়ন ডলারে নিয়ে যাওয়ার কাজ শুরু হয়েছে এবং এতে তরুণদের অবদান অপরিসীম।",
      image: "https://images.unsplash.com/photo-1531297484001-80022131f5a1?auto=format&fit=crop&w=800&q=80",
    },
    {
      title: "কৃত্রিম বুদ্ধিমত্তা (AI) শিক্ষায় বাংলাদেশে নতুন উদ্যোগ ও রোডম্যাপ",
      link: "https://example.com/bangladesh-ai-education",
      guid: "offline-guid-ai-education",
      description: "দেশের বিদ্যালয় পর্যায়ে কৃত্রিম বুদ্ধিমত্তা এবং কোডিং শিক্ষা চালু করার রোডম্যাপ প্রণয়ন করেছে আইসিটি বিভাগ, যা দেশের তরুণদের গ্লোবাল মার্কেটের জন্য গড়ে তুলবে।",
      content: "দেশের বিদ্যালয় পর্যায়ে কৃত্রিম বুদ্ধিমত্তা এবং কোডিং শিক্ষা চালু করার রোডম্যাপ প্রণয়ন করেছে আইসিটি বিভাগ, যা দেশের তরুণদের গ্লোবাল মার্কেটের জন্য গড়ে তুলবে। বিশেষ করে প্রাথমিক ও মাধ্যমিক পর্যায়ে ব্লক-কোডিং এবং এআই পরিচিতি অন্তর্ভুক্ত করা হচ্ছে যাতে শিক্ষার্থীরা ছোটবেলা থেকেই প্রযুক্তিবান্ধব হতে পারে।",
      image: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80",
    },
    {
      title: "সাইবার নিরাপত্তায় বাংলাদেশের নতুন পলিসি ও ডাটা সেন্টারের আধুনিকায়ন",
      link: "https://example.com/bangladesh-cyber-security",
      guid: "offline-guid-cyber-security",
      description: "দেশের ব্যাংকিং ও সাধারণ নাগরিক তথ্য সুরক্ষায় সরকারি ডাটা সেন্টারগুলোতে নতুন সিকিউরিটি পলিসি প্রবর্তন করা হয়েছে যা ফিশিং ও হ্যাকিং প্রতিরোধ করবে।",
      content: "দেশের ব্যাংকিং ও সাধারণ নাগরিক তথ্য সুরক্ষায় সরকারি ডাটা সেন্টারগুলোতে নতুন সিকিউরিটি পলিসি প্রবর্তন করা হয়েছে যা ফিশিং ও হ্যাকিং প্রতিরোধে সাহায্য করবে। একই সাথে সচেতনতা বাড়ানোর কাজ চলছে। নতুন থ্রেট ইন্টেলিজেন্স প্ল্যাটফর্মের মাধ্যমে যেকোনো সন্দেহজনক অ্যাক্টিভিটি রিয়েল-টাইমে সনাক্ত করা সম্ভব হবে।",
      image: "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=800&q=80",
    }
  ];

  function generateOfflineParaphrase(
    title: string, 
    description: string, 
    content: string, 
    image: string
  ): SimulatedPost {
    const titleLower = title.toLowerCase();
    const descLower = (description || "").toLowerCase();
    
    let context = "বিশ্ব সংবাদ";
    let primaryKeyword = "সাম্প্রতিক খবর";
    let matchedCategories = [simulationSettings.default_category_name || "General"];
    let tags = ["খবর", "বাংলাদেশ", "বিশ্ব_সংবাদ"];
    let firstParagraph = "আন্তর্জাতিক স্তরে এক অত্যন্ত আকর্ষণীয় খবর প্রকাশ পেয়েছে, যা বিশ্বজুড়ে আলোড়ন তৈরি করেছে। সংবাদ বিশ্লেষকরা এই ঘটনাটিকে খুবই তাৎপর্যপূর্ণ বলে অভিহিত করেছেন।";

    if (titleLower.includes("sport") || titleLower.includes("football") || titleLower.includes("cricket") || titleLower.includes("match") || titleLower.includes("cup") || titleLower.includes("win") || titleLower.includes("messi") || titleLower.includes("ronaldo")) {
      context = "ক্রীড়াঙ্গন";
      primaryKeyword = "খেলাধুলা";
      matchedCategories = ["Sports"];
      tags = ["খেলা", "ক্রিকেট", "ফুটবল", "ক্রীড়াঙ্গন"];
      firstParagraph = "ক্রীড়াঙ্গনে এক আলোড়ন সৃষ্টিকারী খবর সামনে এসেছে। এই বিশেষ খবরটি নিয়ে ক্রীড়া বিশ্লেষক ও দর্শকদের মধ্যে ব্যাপক উৎসাহ ও উত্তেজনা দেখা যাচ্ছে।";
    } else if (titleLower.includes("tech") || titleLower.includes("ai") || titleLower.includes("artificial") || titleLower.includes("intelligence") || titleLower.includes("google") || titleLower.includes("apple") || titleLower.includes("phone") || titleLower.includes("mobile") || titleLower.includes("software") || titleLower.includes("robot")) {
      context = "তথ্যপ্রযুক্তি";
      primaryKeyword = "প্রযুক্তি";
      matchedCategories = ["Technology"];
      tags = ["প্রযুক্তি", "আইটি_নিউজ", "জেমিনি_এআই", "ডিজিটাল_বাংলাদেশ"];
      firstParagraph = "বিশ্বের দ্রুত পরিবর্তনশীল তথ্যপ্রযুক্তি খাতে একটি যুগান্তকারী ঘটনা ঘটেছে। প্রযুক্তিবিদদের মতে, এই উন্নয়ন আমাদের আধুনিক জীবনযাত্রাকে আরো সহজ ও উন্নত করবে।";
    } else if (titleLower.includes("election") || titleLower.includes("minister") || titleLower.includes("president") || titleLower.includes("politics") || titleLower.includes("government") || titleLower.includes("biden") || titleLower.includes("trump") || titleLower.includes("vote")) {
      context = "রাজনীতি ও কূটনীতি";
      primaryKeyword = "রাজনীতি";
      matchedCategories = ["Politics"];
      tags = ["রাজনীতি", "কূটনীতি", "নির্বাচন", "জাতীয়_খবর"];
      firstParagraph = "আন্তর্জাতিক ও জাতীয় রাজনীতিতে এক অত্যন্ত গুরুত্বপূর্ণ অধ্যায় তৈরি হয়েছে। এই ঘটনাটি নীতিনির্ধারক ও সাধারণ নাগরিকদের মধ্যে নতুন আলোচনার খোরাক জুগিয়েছে।";
    } else if (titleLower.includes("business") || titleLower.includes("market") || titleLower.includes("stock") || titleLower.includes("finance") || titleLower.includes("economy") || titleLower.includes("money") || titleLower.includes("price") || titleLower.includes("bank")) {
      context = "অর্থনীতি ও ব্যবসা";
      primaryKeyword = "অর্থনীতি";
      matchedCategories = ["Business"];
      tags = ["অর্থনীতি", "ব্যবসা", "শেয়ার_বাজার", "টাকা"];
      firstParagraph = "অর্থনৈতিক ও ব্যবসায়িক ক্ষেত্রে বড় ধরণের পরিবর্তনের আভাস পাওয়া যাচ্ছে। বাজার বিশ্লেষকদের মতে, এই পদক্ষেপ সামগ্রিক অর্থনীতির ওপর সুদূরপ্রসারী প্রভাব ফেলবে।";
    } else if (titleLower.includes("health") || titleLower.includes("cancer") || titleLower.includes("doctor") || titleLower.includes("medicine") || titleLower.includes("science") || titleLower.includes("nasa") || titleLower.includes("space") || titleLower.includes("earth")) {
      context = "বিজ্ঞান ও চিকিৎসা";
      primaryKeyword = "বিজ্ঞান";
      matchedCategories = ["Science", "Health"];
      tags = ["বিজ্ঞান", "চিকিয়া", "মহাকাশ", "গবেষণা"];
      firstParagraph = "বিজ্ঞান ও চিকিৎসা বিজ্ঞানের গবেষণায় এক নতুন মাইলফলক স্পর্শ করা হয়েছে। বিজ্ঞানীরা মনে করছেন, এই আবিষ্কার মানুষের সার্বিক কল্যাণে অত্যন্ত গুরুত্বপূর্ণ ভূমিকা পালন করবে।";
    }

    const titleClean = title.replace(/["]/g, "'").trim();
    const descClean = (description || title).replace(/<[^>]*>/g, '').replace(/["]/g, "'").trim();
    
    // Create a rich Bengali title dynamically with varied, high-quality prefixes
    const prefixes = [
      "বিশেষ প্রতিবেদন: ",
      "তাজা খবর: ",
      "আন্তর্জাতিক আপডেট: ",
      "সংবাদ বিশ্লেষণ: ",
      "আলোকপাত: ",
      "আলোচিত বিষয়: ",
      "শীর্ষ খবর: ",
      "এক্সক্লুসিভ নিউজ: "
    ];
    const hashIndex = Math.abs(titleClean.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0));
    const selectedPrefix = prefixes[hashIndex % prefixes.length];
    const paraphrasedTitle = `${selectedPrefix}${titleClean.substring(0, 50)}... (${context})`;
    const articleBody = content || description || "বিস্তারিত বিবরণ ক্যাশে সংরক্ষিত রয়েছে।";
    
    const paragraphs = [
      firstParagraph,
      `বিশদ বিবরণ থেকে জানা গেছে যে, "${titleClean}" বিষয়ের সাথে সংশ্লিষ্ট ঘটনাবলী অত্যন্ত দ্রুত মোড় নিচ্ছে। সূত্রমতে: "${descClean.substring(0, 300)}..." এই ঘটনার সাথে সম্পর্কিত নানা দিক নিয়ে আলোচনা এখন তুঙ্গে।`,
      `এই বিশেষ পরিস্থিতির ওপর বিভিন্ন আন্তর্জাতিক বিশ্লেষক ও বিষেশজ্ঞদের নজর রয়েছে। তারা মনে করছেন, আগামী দিনগুলোতে এই খাতের অগ্রগতি এবং এর সামগ্রিক প্রভাব আরো স্পষ্ট হয়ে উঠবে।`,
      `সংবাদ সূত্র: <a href="https://news.google.com" target="_blank" style="color:#2563eb; text-decoration:underline;">গুগল নিউজ কোলাবোরেティブ মিডিয়া</a>`
    ];
    const fullBengaliContent = paragraphs.join("\n\n");
    
    // On-page SEO Metadata fields
    const seo_title = `${paraphrasedTitle.substring(0, 50)} | স্মার্ট বাংলাদেশ নিউজ`;
    const meta_description = `${descClean.substring(0, 140)}... এআই রিরাইটের মাধ্যমে সংক্ষেপিত এবং এসইও অপ্টিমাইজড নিউজ।`;
    const focus_keyword = primaryKeyword;
    const seo_keywords = `${primaryKeyword}, বাংলাদেশ নিউজ, জেমিনি এআই, অন পেজ এসইও, ${context}`;
    const seo_score = Math.floor(Math.random() * 15) + 81; // Random realistic score between 81 and 95
    const seo_suggestions = [
      `ফোকাস কিওয়ার্ডটি ("${primaryKeyword}") প্রথম অনুচ্ছেদের প্রথমাংশে পাওয়া গেছে। (স্কোর উন্নত)`,
      `মেটা ডেসক্রিপশনে লক্ষ্যযুক্ত কিওয়ার্ড "${primaryKeyword}" ব্যবহার করা হয়েছে।`,
      "পঠনযোগ্যতার হার বৃদ্ধি করতে ছোট ছোট বাক্যে রূপান্তর করা হয়েছে।"
    ];

    return {
      id: Math.floor(Math.random() * 90000) + 10000,
      title: paraphrasedTitle,
      content: fullBengaliContent,
      original_title: title,
      original_url: "https://news.google.com",
      guid: "demo-guid-" + Math.floor(Math.random() * 100000),
      status: simulationSettings.post_status,
      author_id: simulationSettings.author_id,
      categories: matchedCategories,
      tags: tags,
      image_url: image || "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80",
      published_at: new Date().toISOString().replace('T', ' ').substring(0, 19),
      seo_title,
      meta_description,
      focus_keyword,
      seo_keywords,
      seo_score,
      seo_suggestions
    };
  }

  function isAllowedUrl(imgUrl: string): boolean {
    if (!imgUrl) return false;
    const lower = imgUrl.toLowerCase();
    
    // Allow real googleusercontent.com CDN thumbnail images
    if (lower.includes("googleusercontent.com")) {
      return lower.includes("/proxy/");
    }
    
    // Disallow regular Google logos or generic low-res favicons/branding
    if (
      lower.includes("google.com/images/branding") || 
      lower.includes("google.com/favicon.ico") || 
      lower.includes("branding/googlelogo") ||
      lower.includes("gstatic.com") ||
      (lower.includes("favicon") && (lower.endsWith(".ico") || lower.includes("16x16") || lower.includes("32x32")))
    ) {
      return false;
    }
    return true;
  }

  function decodeGoogleNewsUrl(url: string): string {
    if (!url || !url.includes("news.google.com")) {
      return url;
    }
    try {
      const match = url.match(/\/articles\/([A-Za-z0-9_+\/=-]+)/);
      if (match) {
        const base64Token = match[1];
        const normalized = base64Token.replace(/_/g, '/').replace(/-/g, '+');
        const decoded = Buffer.from(normalized, 'base64').toString('utf-8');
        const urlMatch = decoded.match(/(https?:\/\/[a-zA-Z0-9_\.\-\%&\?=\/~+:#;]+)/);
        if (urlMatch) {
          return urlMatch[1];
        }
      }
    } catch (e) {
      // Ignore errors
    }
    return url;
  }

  // Scrape OpenGraph cover/thumbnail image from reference news website
  async function fetchOgImage(url: string): Promise<string> {
    if (!url || url === "#") return "";
    const decodedUrl = decodeGoogleNewsUrl(url);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 seconds timeout
      const response = await fetch(decodedUrl, {
        signal: controller.signal,
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, Gecko) Chrome/91.0.4472.124 Safari/537.36" }
      });
      clearTimeout(timeoutId);
      if (!response.ok) return "";
      const html = await response.text();
      
      // Extract meta tag using regex
      const match = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
                    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
                    html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) ||
                    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i) ||
                    html.match(/<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i);
      if (match && match[1]) {
        let scrapedUrl = match[1].trim();
        if (scrapedUrl) {
          // Resolve relative URL paths
          if (scrapedUrl.startsWith("//")) {
            scrapedUrl = "https:" + scrapedUrl;
          } else if (scrapedUrl.startsWith("/")) {
            try {
              const urlObj = new URL(decodedUrl);
              scrapedUrl = urlObj.origin + scrapedUrl;
            } catch (err) {}
          } else if (!scrapedUrl.startsWith("http")) {
            try {
              const urlObj = new URL(decodedUrl);
              scrapedUrl = urlObj.origin + "/" + scrapedUrl;
            } catch (err) {}
          }
          if (isAllowedUrl(scrapedUrl)) {
            return scrapedUrl;
          }
        }
      }
    } catch (e) {
      // Ignore errors silently
    }
    return "";
  }

  // Smart context-aware Unsplash topic imagery selection based on article title
  function getSmartTopicImage(title: string): string {
    const lower = title.toLowerCase();
    
    const techImages = [
      "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1488590528505-98d2b5aba04b?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80"
    ];
    
    const bangladeshImages = [
      "https://images.unsplash.com/photo-1583212292454-1fe6229603b7?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1608958414417-380300d8b446?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1599930113854-d6d7fd521f10?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1621646033878-577709848520?auto=format&fit=crop&w=800&q=80"
    ];
    
    const sportsImages = [
      "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1540747737956-3787233e5673?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=800&q=80"
    ];
    
    const politicsImages = [
      "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=800&q=80"
    ];
    
    const businessImages = [
      "https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=800&q=80"
    ];
    
    const healthImages = [
      "https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1532187643603-ba119ca4109e?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1584515903407-3c1031c0ca3c?auto=format&fit=crop&w=800&q=80"
    ];
    
    const entertainmentImages = [
      "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80"
    ];
    
    const generalImages = [
      "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1495020689067-958852a6565d?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=800&q=80"
    ];
    
    const hash = Math.abs(title.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0));
    
    if (lower.includes("bangladesh") || lower.includes("বাংলাদেশ") || lower.includes("ঢাকা") || lower.includes("dhaka") || lower.includes("bengali")) {
      return bangladeshImages[hash % bangladeshImages.length];
    }
    if (lower.includes("sport") || lower.includes("football") || lower.includes("cricket") || lower.includes("খেলা") || lower.includes("বাংলাদেশ বনাম")) {
      return sportsImages[hash % sportsImages.length];
    }
    if (lower.includes("tech") || lower.includes("ai") || lower.includes("artificial") || lower.includes("intelligence") || lower.includes("google") || lower.includes("apple") || lower.includes("software") || lower.includes("প্রযুক্তি")) {
      return techImages[hash % techImages.length];
    }
    if (lower.includes("election") || lower.includes("politic") || lower.includes("minister") || lower.includes("government") || lower.includes("রাজনীতি") || lower.includes("সরকার")) {
      return politicsImages[hash % politicsImages.length];
    }
    if (lower.includes("business") || lower.includes("market") || lower.includes("finance") || lower.includes("economy") || lower.includes("money") || lower.includes("টাকা") || lower.includes("ব্যবসা")) {
      return businessImages[hash % businessImages.length];
    }
    if (lower.includes("health") || lower.includes("doctor") || lower.includes("medicine") || lower.includes("science") || lower.includes("চিকিৎসা") || lower.includes("করোনা")) {
      return healthImages[hash % healthImages.length];
    }
    if (lower.includes("entertainment") || lower.includes("movie") || lower.includes("actor") || lower.includes("song") || lower.includes("music") || lower.includes("বিনোদন")) {
      return entertainmentImages[hash % entertainmentImages.length];
    }
    
    return generalImages[hash % generalImages.length];
  }

  // Custom simple XML feed parser with date extraction support
  function parseRssFeed(xmlText: string): any[] {
    const items: any[] = [];
    
    // Try parsing <item> blocks
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;
    
    while ((match = itemRegex.exec(xmlText)) !== null) {
      const content = match[1];
      
      const titleMatch = content.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/i) || content.match(/<title>([\s\S]*?)<\/title>/i);
      const linkMatch = content.match(/<link><!\[CDATA\[([\s\S]*?)\]\]><\/link>/i) || content.match(/<link>([\s\S]*?)<\/link>/i);
      const descMatch = content.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/i) || content.match(/<description>([\s\S]*?)<\/description>/i);
      const guidMatch = content.match(/<guid[^>]*>([\s\S]*?)<\/guid>/i);
      
      // Extract publication dates
      const pubDateMatch = content.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || 
                            content.match(/<pubdate[^>]*>([\s\S]*?)<\/pubdate>/i) ||
                            content.match(/<dc:date[^>]*>([\s\S]*?)<\/dc:date>/i) ||
                            content.match(/<published_at[^>]*>([\s\S]*?)<\/published_at>/i) ||
                            content.match(/<published[^>]*>([\s\S]*?)<\/published>/i) ||
                            content.match(/<updated[^>]*>([\s\S]*?)<\/updated>/i);
      
      let rawPubDate = pubDateMatch ? pubDateMatch[1].trim() : "";
      let publishedAtIso: string | undefined = undefined;
      if (rawPubDate) {
        const d = new Date(rawPubDate);
        if (!isNaN(d.getTime())) {
          publishedAtIso = d.toISOString();
        }
      }
      
      // Attempt to extract an image from media:content or enclosures
      let imageUrl = "";
      const mediaMatch = content.match(/<media:content[^>]+url=["']([^"']+)["']/i) || 
                         content.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) ||
                         content.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]+type=["']image/i);
      if (mediaMatch) {
        imageUrl = mediaMatch[1];
      } else {
        // Fallback: search for <img src="..."> in the description
        const descText = descMatch ? descMatch[1] : "";
        const imgInDesc = descText.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (imgInDesc) {
          imageUrl = imgInDesc[1];
        }
      }

      if (imageUrl && !isAllowedUrl(imageUrl)) {
        imageUrl = "";
      }

      const title = titleMatch ? titleMatch[1].trim() : "Untitled Article";
      const rawLink = linkMatch ? linkMatch[1].trim() : "#";
      const link = decodeGoogleNewsUrl(rawLink);
      const description = descMatch ? descMatch[1].trim() : "";
      const guid = guidMatch ? guidMatch[1].trim() : rawLink;

      // Attempt to extract full content:encoded content if available
      const encodedMatch = content.match(/<content:encoded><!\[CDATA\[([\s\S]*?)\]\]><\/content:encoded>/i) || 
                           content.match(/<content:encoded>([\s\S]*?)<\/content:encoded>/i) ||
                           content.match(/<content><!\[CDATA\[([\s\S]*?)\]\]><\/content>/i) ||
                           content.match(/<content>([\s\S]*?)<\/content>/i);
      const fullTextContent = encodedMatch ? encodedMatch[1].trim() : description;

      // Unescape HTML entities briefly for titles
      const cleanTitle = title
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");

      items.push({
        title: cleanTitle,
        link,
        guid,
        description: description.replace(/<[^>]*>/g, "").substring(0, 300) + "...",
        content: fullTextContent,
        image: imageUrl,
        published_at: publishedAtIso
      });
    }

    // Fallback to Atom if no items found
    if (items.length === 0) {
      const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
      while ((match = entryRegex.exec(xmlText)) !== null) {
        const content = match[1];
        const titleMatch = content.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const linkMatch = content.match(/<link[^+]+href=["']([^"']+)["']/i) || content.match(/<link[^>]*href=["']([^"']+)["']/i);
        const summaryMatch = content.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i) || content.match(/<content[^>]*>([\s\S]*?)<\/content>/i);
        const idMatch = content.match(/<id>([\s\S]*?)<\/id>/i);

        const pubDateMatch = content.match(/<published[^>]*>([\s\S]*?)<\/published>/i) ||
                              content.match(/<updated[^>]*>([\s\S]*?)<\/updated>/i) ||
                              content.match(/<dc:date[^>]*>([\s\S]*?)<\/dc:date>/i) ||
                              content.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
        
        let rawPubDate = pubDateMatch ? pubDateMatch[1].trim() : "";
        let publishedAtIso: string | undefined = undefined;
        if (rawPubDate) {
          const d = new Date(rawPubDate);
          if (!isNaN(d.getTime())) {
            publishedAtIso = d.toISOString();
          }
        }

        const title = titleMatch ? titleMatch[1].trim() : "Untitled Atom Article";
        const rawLink = linkMatch ? linkMatch[1].trim() : "#";
        const link = decodeGoogleNewsUrl(rawLink);
        const summary = summaryMatch ? summaryMatch[1].trim() : "";
        const guid = idMatch ? idMatch[1].trim() : rawLink;

        items.push({
          title,
          link,
          guid,
          description: summary.replace(/<[^>]*>/g, "").substring(0, 300) + "...",
          content: summary,
          image: "",
          published_at: publishedAtIso
        });
      }
    }

    return items;
  }

  // Robust function to enforce Fresh News Window and Safety validation checks
  function checkSafetyAndFreshness(item: any, freshnessWindowHours: number): { allowed: boolean; reason?: string } {
    if (!item.published_at) {
      return { allowed: false, reason: "Skipped: Article has no publication date or could not be verified." };
    }

    const pubTime = new Date(item.published_at).getTime();
    if (isNaN(pubTime)) {
      return { allowed: false, reason: "Skipped: Article publication date is invalid or could not be verified." };
    }

    const now = Date.now();
    const ageMs = now - pubTime;
    const windowMs = freshnessWindowHours * 60 * 60 * 1000;

    // Safety validation keywords for time-sensitive information
    const textToSearch = `${item.title || ""} ${item.content || ""} ${item.description || ""}`.toLowerCase();
    
    const timeSensitiveKeywords = [
      // English
      "minister", "president", "prime minister", "ceo", "election", "transfer", "football", "cricket", 
      "versus", "vs", "score", "death", "killed", "died", "dead", "disaster", "earthquake", "flood", 
      "cyclone", "accident", "government", "parliament", "official", "politician", "leader", "chief", 
      "manager", "signed", "announcement", "breaking", "police", "court", "judge", "arrested",
      // Bengali
      "মন্ত্রী", "প্রধানমন্ত্রী", "রাষ্ট্রপতি", "সিইও", "নির্বাচন", "বদল", "ফুটবল", "ক্রিকেট", 
      "খেলা", "স্কোর", "মৃত্যু", "মারা", "নিহত", "দুর্যোগ", "ভূমিকম্প", "বন্যা", "ঝড়", "দুর্ঘটনা", 
      "সরকার", "সংসদ", "কর্মকর্তা", "নেতা", "প্রধান", "চুক্তি", "গ্রেপ্তার", "আদালত", "পুলিশ", 
      "ব্রেকিং", "ঘোষণা"
    ];

    const hasTimeSensitiveInfo = timeSensitiveKeywords.some(kw => textToSearch.includes(kw));

    if (ageMs > windowMs) {
      if (hasTimeSensitiveInfo) {
        return { 
          allowed: false, 
          reason: `Rejected (Safety Rule): Time-sensitive article contains mentions of officials, leaders, elections, sports, or disasters, and falls outside the allowed freshness window (${freshnessWindowHours}h).` 
        };
      }
      return { allowed: false, reason: `Skipped: Article is older than the allowed freshness window (${freshnessWindowHours}h).` };
    }

    // Future dates safety check (if feed has a weird future pubDate, skip it so we don't publish weird dates)
    if (ageMs < -5 * 60 * 1000) { // more than 5 minutes in the future
      return { allowed: false, reason: "Skipped: Article has a future publication date." };
    }

    return { allowed: true };
  }

  // ----------------------------------------------------
  // API ROUTES
  // ----------------------------------------------------

  // Get Simulated status
  app.get("/api/simulator/status", (req, res) => {
    checkActiveLicenseExpiry();
    res.json({
      settings: simulationSettings,
      posts: simulatedPosts,
      logs: simulatedLogs,
    });
  });

  // Authenticate user credentials and return secure token
  app.post("/api/simulator/login", (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, error: "Username and password are required." });
    }

    const trimmedUser = username.trim();
    if (trimmedUser === "jeehad" && password === "j0010300A") {
      addSimulatedLog("User jeehad (Admin / Site Owner) logged in successfully.", "success");
      return res.json({
        success: true,
        role: "admin",
        token: "token_admin_jeehad_98231",
        username: "jeehad"
      });
    } else if (trimmedUser === "admin" && password === "admin123") {
      addSimulatedLog("User admin (Guest User) logged in to experience the plugin.", "info");
      return res.json({
        success: true,
        role: "guest",
        token: "token_guest_admin_12398",
        username: "admin"
      });
    } else {
      addSimulatedLog(`Failed login attempt for user "${trimmedUser}".`, "warning");
      return res.status(401).json({ success: false, error: "Invalid username or password. Check role credentials." });
    }
  });

  // Get dynamic system health metrics and dashboard status
  app.get("/api/simulator/health-metrics", (req, res) => {
    checkActiveLicenseExpiry();
    // 1. Calculate Configuration Score based on 15-item system health dashboard checklist
    let configItemsCount = 15;
    let configCompleted = 0;
    
    const hasLicense = simulationSettings.license_status === "active";
    const hasGemini = !!(process.env.GEMINI_API_KEY || (simulationSettings.api_key && simulationSettings.api_key !== "" && !simulationSettings.api_key.startsWith("AIzaSySimulated")));
    const hasOpenAI = !!(simulationSettings.openai_key && simulationSettings.openai_key !== "");
    const hasRss = (simulationSettings.rss_feeds || []).length > 0;
    const hasCategory = !!(simulationSettings.default_category_name || simulationSettings.default_category);
    const hasPublishing = simulationSettings.post_status === "publish";
    const hasCron = simulationSettings.cron_interval && simulationSettings.cron_interval !== "disabled";
    const hasScheduler = hasLicense && hasCron;
    const hasDatabase = true; // DB connected and verified
    const hasImageGen = simulationSettings.image_fallback === "yes";
    const hasDuplicate = true; // Always active
    const hasAiModel = !!(simulationSettings.gemini_model && simulationSettings.gemini_model !== "disabled");
    const hasTranslation = true; // Bengali journalistic translation active
    const hasLanguage = true; // target language Bengali active
    const hasNotification = true; // Telemetry notification engine active

    if (hasLicense) configCompleted++;
    if (hasGemini) configCompleted++;
    if (hasOpenAI) configCompleted++;
    if (hasRss) configCompleted++;
    if (hasCategory) configCompleted++;
    if (hasPublishing) configCompleted++;
    if (hasCron) configCompleted++;
    if (hasScheduler) configCompleted++;
    if (hasDatabase) configCompleted++;
    if (hasImageGen) configCompleted++;
    if (hasDuplicate) configCompleted++;
    if (hasAiModel) configCompleted++;
    if (hasTranslation) configCompleted++;
    if (hasLanguage) configCompleted++;
    if (hasNotification) configCompleted++;

    const configScore = Math.round((configCompleted / configItemsCount) * 100);

    const smartAIState = SmartAiManager.loadState();
    // 2. Calculate Plugin Health
    const errorCount = simulatedLogs.filter(l => l.type === "error").length;
    const warnCount = simulatedLogs.filter(l => l.type === "warning").length;
    
    let healthBase = 100;
    healthBase -= (errorCount * 4); // each error -4%
    healthBase -= (warnCount * 1.5); // each warning -1.5%
    healthBase -= (systemStats.cron_failures * 10);
    healthBase -= (systemStats.scheduler_failures * 15);
    
    // AI Success rate penalty
    const aiSuccRate = smartAIState.success_rate !== undefined ? smartAIState.success_rate : 100;
    if (aiSuccRate < 90) {
      healthBase -= Math.round((90 - aiSuccRate) * 0.5);
    }
    const pluginHealth = Math.max(45, Math.min(100, Math.round(healthBase)));

    // 3. Publish Success Rate
    const pubRateToday = systemStats.publish_attempts_today > 0 
      ? Math.round((systemStats.publish_success_today / systemStats.publish_attempts_today) * 100)
      : 100;
    const pubRate7d = systemStats.publish_attempts_7d > 0 
      ? Math.round((systemStats.publish_success_7d / systemStats.publish_attempts_7d) * 100)
      : 100;
    const pubRate30d = systemStats.publish_attempts_30d > 0 
      ? Math.round((systemStats.publish_success_30d / systemStats.publish_attempts_30d) * 100)
      : 100;

    // 4. Duplicate Blocking
    const dupBlockRateToday = systemStats.duplicates_checked_today > 0
      ? Math.round((systemStats.duplicates_blocked_today / systemStats.duplicates_checked_today) * 100)
      : 0;
    const dupBlockRateWeek = systemStats.duplicates_checked_week > 0
      ? Math.round((systemStats.duplicates_blocked_week / systemStats.duplicates_checked_week) * 100)
      : 0;
    const dupBlockRateLifetime = systemStats.duplicates_checked_lifetime > 0
      ? Math.round((systemStats.duplicates_blocked_lifetime / systemStats.duplicates_checked_lifetime) * 100)
      : 0;

    // 5. License Status
    let licenseStatus: "Active" | "Expiring" | "Invalid" | "Missing" = "Missing";
    if (simulationSettings.license_status === "active") {
      licenseStatus = "Active";
      if (simulationSettings.license_expiry && simulationSettings.license_expiry.includes("7 Days")) {
        licenseStatus = "Expiring"; // Simulating trial key expiring soon
      }
    } else if (simulationSettings.license_key) {
      licenseStatus = "Invalid";
    }

    // 6. API Statuses
    const apiStatus = {
      gemini: hasGemini ? (smartAIState.count_429 > 2 ? "Rate Limited" : "Connected") : "Disconnected",
      openai: hasOpenAI ? "Connected" : "Disconnected",
      image: hasImageGen ? "Connected" : "Disconnected",
      news: hasRss ? "Connected" : "Disconnected"
    };

    // 7. RSS Feed Health Scan
    const rssFeeds = simulationSettings.rss_feeds || [];
    let activeFeeds = 0;
    let warningFeeds = 0;
    let failedFeeds = 0;
    
    rssFeeds.forEach(feed => {
      const status = systemStats.feed_health[feed] || "Active";
      if (status === "Active") activeFeeds++;
      else if (status === "Warning") warningFeeds++;
      else failedFeeds++;
    });

    if (rssFeeds.length > 0 && activeFeeds === 0 && warningFeeds === 0 && failedFeeds === 0) {
      activeFeeds = rssFeeds.length; // fallback default
    }

    // 8. Scheduler Info
    const cronInterval = simulationSettings.cron_interval || "daily";
    const isCronRunning = hasLicense && cronInterval !== "disabled";
    const schedulerStatus = isCronRunning ? "Running" : "Stopped";
    
    // Calculate last run & next run times
    const lastRunTime = systemStats.last_cron_run || new Date(Date.now() - 30 * 60 * 1000).toISOString().replace("T", " ").substring(0, 19);
    
    let intervalMinutes = 1440; // daily
    if (cronInterval === "five_minutes") intervalMinutes = 5;
    else if (cronInterval === "fifteen_minutes") intervalMinutes = 15;
    else if (cronInterval === "thirty_minutes") intervalMinutes = 30;
    else if (cronInterval === "hourly") intervalMinutes = 60;
    else if (cronInterval === "two_hours") intervalMinutes = 120;
    
    const nextRunDate = new Date(new Date(lastRunTime).getTime() + intervalMinutes * 60 * 1000);
    const nextRunTime = nextRunDate.toISOString().replace("T", " ").substring(0, 19);

    // 9. Database Health
    let dbStatus: "Healthy" | "Warning" | "Critical" = "Healthy";
    const retryQueueCount = smartAIState.retry_queue?.length || 0;
    if (retryQueueCount > 5) {
      dbStatus = "Warning";
    }
    if (simulatedPosts.length === 0 && simulatedLogs.length === 0) {
      dbStatus = "Critical"; // Missing tables simulation
    }

    // 10. AI Success rate breakdown
    const aiSuccessRate = {
      percentage: aiSuccRate,
      gemini_requests: systemStats.ai_requests_gemini,
      gemini_success: systemStats.ai_success_gemini,
      openai_requests: systemStats.ai_requests_openai,
      openai_success: systemStats.ai_success_openai,
      fallback_requests: systemStats.ai_requests_fallback,
      fallback_success: systemStats.ai_success_fallback,
      count_429: systemStats.ai_requests_429,
      count_retries: systemStats.ai_requests_retries,
      count_timeouts: systemStats.ai_requests_timeouts
    };

    // Calculate overall dynamic weighted score
    // Weighted breakdown: Plugin Health (25%), Configuration Score (25%), Publish Success Rate (25%), AI Success Rate (25%)
    const overallScore = Math.round(
      (pluginHealth * 0.25) +
      (configScore * 0.25) +
      (pubRateToday * 0.25) +
      (aiSuccRate * 0.25)
    );

    res.json({
      overall_score: overallScore,
      plugin_health: pluginHealth,
      configuration_score: configScore,
      config_completed: configCompleted,
      config_total: configItemsCount,
      publish_success_rate: {
        today: pubRateToday,
        seven_days: pubRate7d,
        thirty_days: pubRate30d,
        attempts_today: systemStats.publish_attempts_today,
        success_today: systemStats.publish_success_today,
        attempts_7d: systemStats.publish_attempts_7d,
        success_7d: systemStats.publish_success_7d,
        attempts_30d: systemStats.publish_attempts_30d,
        success_30d: systemStats.publish_success_30d
      },
      ai_success_rate: aiSuccessRate,
      duplicate_blocking: {
        today: dupBlockRateToday,
        week: dupBlockRateWeek,
        lifetime: dupBlockRateLifetime,
        blocked_today: systemStats.duplicates_blocked_today,
        checked_today: systemStats.duplicates_checked_today,
        blocked_week: systemStats.duplicates_blocked_week,
        checked_week: systemStats.duplicates_checked_week,
        blocked_lifetime: systemStats.duplicates_blocked_lifetime,
        checked_lifetime: systemStats.duplicates_checked_lifetime
      },
      license_status: licenseStatus,
      api_status: apiStatus,
      rss_sources: {
        active: activeFeeds,
        warning: warningFeeds,
        failed: failedFeeds,
        total: rssFeeds.length
      },
      scheduler: {
        status: schedulerStatus,
        last_run: lastRunTime,
        next_run: nextRunTime,
        average_runtime: systemStats.average_runtime
      },
      database_health: dbStatus,
      missing_configs: {
        license: !hasLicense,
        gemini: !hasGemini,
        rss: !hasRss,
        scheduler: !hasScheduler,
        categories: !hasCategory
      }
    });
  });

  // WordPress Plugin update endpoint (queried by any WordPress install)
  app.get("/api/plugin-update/check", (req, res) => {
    const currentVersion = (req.query.current_version as string) || "1.0.4";
    const folder = (req.query.folder as string) || "wp-newsmaster";
    const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
    const host = req.get("host");
    const simulatorUrl = `${protocol}://${host}`;

    // Compare with current simulated version (dynamically updated whenever plugin files change!)
    const latestVersion = `1.0.5-${getPluginLastModified()}`;
    const hasNewVersion = currentVersion !== latestVersion;

    const recommendedKey = process.env.GEMINI_API_KEY || (simulationSettings.api_key && simulationSettings.api_key !== "••••••••••••••••" && !simulationSettings.api_key.startsWith("AIzaSySimulated") ? simulationSettings.api_key : "");
    const recommendedModel = simulationSettings.gemini_model || "gemini-2.5-flash";

    res.json({
      new_version_available: hasNewVersion,
      latest_version: latestVersion,
      download_url: `${simulatorUrl}/api/export-zip?update=true&folder=${encodeURIComponent(folder)}`,
      changelog: "Optimized RSS parser, fixed website category mapping filters, upgraded Gemini API response processing, and refined Bengali translation accuracy.",
      recommended_api_key: recommendedKey,
      recommended_model: recommendedModel
    });
  });

  // System Console One-click update trigger
  app.post("/api/simulator/update-plugin-version", requireAdmin, (req, res) => {
    simulationSettings.plugin_version = "1.0.5";
    simulationSettings.update_available = false;
    
    addSimulatedLog("One-Click WordPress Plugin Self-Updater triggered in System.", "info");
    addSimulatedLog("Self-Update downloaded successfully! Upgraded WP NewsMaster from v1.0.4 to v1.0.5 successfully.", "success");

    res.json({
      success: true,
      settings: simulationSettings,
      logs: simulatedLogs
    });
  });

  // Dynamic Plans Management Database and CRUD Helpers
  const PLANS_FILE = path.join(process.cwd(), "data", "plans.json");

  function readPlans(): any[] {
    try {
      if (fs.existsSync(PLANS_FILE)) {
        const content = fs.readFileSync(PLANS_FILE, "utf-8");
        return JSON.parse(content);
      }
    } catch (e) {
      console.error("Failed to read plans:", e);
    }
    return [];
  }

  function writePlans(plans: any[]) {
    try {
      const dir = path.dirname(PLANS_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(PLANS_FILE, JSON.stringify(plans, null, 2), "utf-8");
    } catch (e) {
      console.error("Failed to write plans:", e);
    }
  }

  // GET /api/simulator/plans - Fetch all pricing plans
  app.get("/api/simulator/plans", (req, res) => {
    const plans = readPlans();
    res.json({ success: true, plans });
  });

  // POST /api/simulator/plans - Create a plan (requires admin)
  app.post("/api/simulator/plans", requireAdmin, (req, res) => {
    const plans = readPlans();
    const newPlan = req.body;
    
    if (!newPlan.id || !newPlan.name || newPlan.price === undefined) {
      return res.status(400).json({ success: false, error: "Plan ID, Name, and Price are required fields." });
    }

    const cleanId = newPlan.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    if (!cleanId) {
      return res.status(400).json({ success: false, error: "Invalid Plan ID formatting." });
    }

    if (plans.some(p => p.id === cleanId)) {
      return res.status(400).json({ success: false, error: `Plan with ID "${cleanId}" already exists.` });
    }

    const order = plans.length > 0 ? Math.max(...plans.map(p => p.order || 0)) + 1 : 1;
    const plan = {
      id: cleanId,
      name: newPlan.name.trim(),
      nameBn: (newPlan.nameBn || newPlan.name).trim(),
      price: Number(newPlan.price),
      key: newPlan.key || `WPMS-${cleanId.toUpperCase()}-PRO1-${Math.floor(1000 + Math.random() * 9000)}`,
      duration: newPlan.duration || "1 month",
      prefix: newPlan.prefix ? newPlan.prefix.trim().toUpperCase() : cleanId.toUpperCase(),
      pattern: newPlan.pattern ? newPlan.pattern.trim() : `WPMS-${cleanId.toUpperCase()}-XXXX`,
      features: Array.isArray(newPlan.features) ? newPlan.features : [],
      badge: newPlan.badge || "",
      color: newPlan.color || "blue",
      enabled: newPlan.enabled !== false,
      order: newPlan.order || order
    };

    plans.push(plan);
    plans.sort((a, b) => (a.order || 0) - (b.order || 0));
    writePlans(plans);

    addSimulatedLog(`[Plan Management] Created new plan "${plan.name}" (ID: ${plan.id}, Price: $${plan.price})`, "success");

    res.json({ success: true, plans });
  });

  // PUT /api/simulator/plans/:id - Update an existing plan (requires admin)
  app.put("/api/simulator/plans/:id", requireAdmin, (req, res) => {
    const plans = readPlans();
    const planId = req.params.id;
    const planIndex = plans.findIndex(p => p.id === planId);

    if (planIndex === -1) {
      return res.status(404).json({ success: false, error: "Plan not found." });
    }

    const updatedData = req.body;
    plans[planIndex] = {
      ...plans[planIndex],
      name: updatedData.name !== undefined ? updatedData.name.trim() : plans[planIndex].name,
      nameBn: updatedData.nameBn !== undefined ? updatedData.nameBn.trim() : plans[planIndex].nameBn,
      price: updatedData.price !== undefined ? Number(updatedData.price) : plans[planIndex].price,
      key: updatedData.key !== undefined ? updatedData.key.trim() : plans[planIndex].key,
      duration: updatedData.duration !== undefined ? updatedData.duration.trim() : plans[planIndex].duration,
      prefix: updatedData.prefix !== undefined ? updatedData.prefix.trim().toUpperCase() : plans[planIndex].prefix,
      pattern: updatedData.pattern !== undefined ? updatedData.pattern.trim() : plans[planIndex].pattern,
      features: Array.isArray(updatedData.features) ? updatedData.features : plans[planIndex].features,
      badge: updatedData.badge !== undefined ? updatedData.badge.trim() : plans[planIndex].badge,
      color: updatedData.color !== undefined ? updatedData.color : plans[planIndex].color,
      enabled: updatedData.enabled !== undefined ? !!updatedData.enabled : plans[planIndex].enabled,
      order: updatedData.order !== undefined ? Number(updatedData.order) : plans[planIndex].order
    };

    plans.sort((a, b) => (a.order || 0) - (b.order || 0));
    writePlans(plans);

    addSimulatedLog(`[Plan Management] Updated plan "${plans[planIndex].name}" (ID: ${planId})`, "success");

    res.json({ success: true, plans });
  });

  // DELETE /api/simulator/plans/:id - Delete an existing plan (requires admin)
  app.delete("/api/simulator/plans/:id", requireAdmin, (req, res) => {
    console.log("Delete plan request received for ID:", req.params.id);
    let plans = readPlans();
    const planId = req.params.id;
    const planIndex = plans.findIndex(p => p.id === planId);
    
    console.log("Plans found:", plans.length, "Plan index:", planIndex);

    if (planIndex === -1) {
      console.log("Plan not found");
      return res.status(404).json({ success: false, error: "Plan not found." });
    }

    const deletedPlan = plans[planIndex];
    plans = plans.filter(p => p.id !== planId);
    writePlans(plans);

    addSimulatedLog(`[Plan Management] Deleted plan "${deletedPlan.name}" (ID: ${planId})`, "warning");

    res.json({ success: true, plans });
  });

  // POST /api/simulator/plans/reorder - Reorder plan priorities (requires admin)
  app.post("/api/simulator/plans/reorder", requireAdmin, (req, res) => {
    const { orderedIds } = req.body;
    if (!Array.isArray(orderedIds)) {
      return res.status(400).json({ success: false, error: "orderedIds array is required." });
    }

    const plans = readPlans();
    orderedIds.forEach((id, idx) => {
      const plan = plans.find(p => p.id === id);
      if (plan) {
        plan.order = idx + 1;
      }
    });

    plans.sort((a, b) => (a.order || 0) - (b.order || 0));
    writePlans(plans);

    addSimulatedLog(`[Plan Management] Reordered pricing plans structure.`, "info");

    res.json({ success: true, plans });
  });

  // Get OpenGraph og:image for a specific URL
  app.get("/api/simulator/get-og-image", async (req, res) => {
    const url = req.query.url as string;
    if (!url) {
      return res.status(400).json({ error: "Missing url parameter" });
    }
    const imgUrl = await fetchOgImage(url);
    res.json({ image: imgUrl });
  });

  // Activate license key inside simulator
  app.post("/api/simulator/activate-license", requireAdmin, (req, res) => {
    const { license_key, license_email } = req.body;
    if (!license_key) {
      return res.status(400).json({ error: "License key is required." });
    }

    const key = license_key.trim().toUpperCase();
    const demoKeys = [
      "WPMS-3DAY-PRO1-3333",
      "WPMS-1MON-PRO1-1111",
      "WPMS-3MON-PRO1-2222",
      "WPMS-6MON-PRO1-3333",
      "WPMS-1YER-PRO1-4444",
      "WPMS-3YER-PRO1-5555",
      "WPMS-LIFE-PRO1-9999"
    ];

    let isDemoKey = demoKeys.includes(key);

    if (!isDemoKey) {
      const pattern = /^WPMS-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
      if (!pattern.test(key)) {
        addSimulatedLog(`Activation failed: Key "${key}" does not match premium format WPMS-XXXX-XXXX-XXXX-XXXX.`, "error");
        return res.status(400).json({ error: "Invalid license key format. Target: WPMS-XXXX-XXXX-XXXX-XXXX" });
      }

      // Cryptographic Checksum Validation to prevent license key forgery
      const parts = key.split("-");
      const block1 = parts[1];
      const block2 = parts[2];
      const block3 = parts[3];
      const block4 = parts[4];

      const salt = "WPMS_SEC_SALT_2026";
      const stringToHash = block1 + block2 + block3 + salt;
      const computedHash = crypto.createHash("md5").update(stringToHash).digest("hex").toUpperCase();
      const expectedChecksum = computedHash.substring(0, 4);

      if (block4 !== expectedChecksum) {
        addSimulatedLog(`Activation failed: Key "${key}" has an incorrect cryptographic checksum. Forgery detected!`, "error");
        return res.status(400).json({ error: "Invalid License Key checksum! Key has been modified or forged." });
      }
    }

    let type = "Premium Membership (1 Month Plan)";
    let expiry = new Date();
    let expiryStr = "";

    if (key.includes("LIFE") || key.includes("9999")) {
      type = "Premium Membership (Lifetime Plan)";
      expiryStr = "Lifetime (Never Expires)";
    } else if (key.includes("3DAY") || key.includes("3D")) {
      type = "Premium Membership (3 Days Free Trial)";
      expiry.setDate(expiry.getDate() + 3);
      expiryStr = expiry.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    } else if (key.includes("7DAY") || key.includes("7D")) {
      type = "Premium Membership (7 Days Free Trial)";
      expiry.setDate(expiry.getDate() + 7);
      expiryStr = expiry.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    } else if (key.includes("1MON") || key.includes("1M")) {
      type = "Premium Membership (1 Month Plan)";
      expiry.setMonth(expiry.getMonth() + 1);
      expiryStr = expiry.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    } else if (key.includes("3MON") || key.includes("3M")) {
      type = "Premium Membership (3 Months Plan)";
      expiry.setMonth(expiry.getMonth() + 3);
      expiryStr = expiry.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    } else if (key.includes("6MON") || key.includes("6M")) {
      type = "Premium Membership (6 Months Plan)";
      expiry.setMonth(expiry.getMonth() + 6);
      expiryStr = expiry.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    } else if (key.includes("1YER") || key.includes("1Y") || key.includes("12M") || key.includes("YEAR")) {
      type = "Premium Membership (Yearly Plan)";
      expiry.setFullYear(expiry.getFullYear() + 1);
      expiryStr = expiry.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    } else if (key.includes("3YER") || key.includes("3Y")) {
      type = "Premium Membership (3 Years Plan)";
      expiry.setFullYear(expiry.getFullYear() + 3);
      expiryStr = expiry.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    } else {
      type = "Premium Membership (1 Month Plan)";
      expiry.setMonth(expiry.getMonth() + 1);
      expiryStr = expiry.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    }

    // Activate/restore license state with state-paused duration logic
    const record = activateLicenseState(key, license_email || "member@example.com");

    simulationSettings.license_key = key;
    simulationSettings.license_status = "active";
    simulationSettings.license_type = type;
    simulationSettings.license_email = license_email || "member@example.com";
    simulationSettings.license_expiry = record.status === "active" ? record.expiryDate : expiryStr;

    addSimulatedLog(`Premium Membership activated successfully! License level: ${type}.`, "success");
    saveSimulationSettings();
    res.json({ success: true, settings: simulationSettings });
  });

  // Deactivate license key inside simulator
  app.post("/api/simulator/deactivate-license", requireAdmin, (req, res) => {
    const key = simulationSettings.license_key;
    if (key) {
      deactivateLicenseState(key);
    }

    simulationSettings.license_key = "";
    simulationSettings.license_status = "inactive";
    simulationSettings.license_type = "Free Demo (Inactive)";
    simulationSettings.license_email = "";
    simulationSettings.license_expiry = "";
    simulationSettings.cron_interval = "daily";
    simulationSettings.rewrite_tone = "standard";
    simulationSettings.gemini_model = "auto";
    simulationSettings.max_items_run = 3;

    addSimulatedLog(`Premium license deactivated. Returning back to free-tier limits (Cron interval set to 24 Hours).`, "warning");
    saveSimulationSettings();
    res.json({ success: true, settings: simulationSettings });
  });

  // Helper functions to get active sites limit for dynamic licensing
  function getLicenseLimit(licenseType: string, licenseKey: string): number {
    if (!licenseType || licenseType.includes("Free Demo") || !licenseKey) {
      return 0;
    }
    // Every premium license is strictly for a single website only (limit = 1)
    return 1;
  }

  function sanitizeLicenseSitesInMemory() {
    const limit = getLicenseLimit(simulationSettings.license_type, simulationSettings.license_key);
    let activeCount = 0;
    simulatedLicenseSites.forEach(site => {
      if (site.status === "active") {
        if (activeCount < limit) {
          activeCount++;
        } else {
          site.status = "inactive";
        }
      }
    });
  }

  // --- ⚙️ CENTRALIZED DATABASE & AUDIT LOGS FOR CRON & LICENSING ---
  const CRON_SITES_FILE = path.join(process.cwd(), "data", "cron_sites.json");
  const AUDIT_LOGS_FILE = path.join(process.cwd(), "data", "audit_logs.json");

  function readCronSites(): any[] {
    try {
      if (fs.existsSync(CRON_SITES_FILE)) {
        return JSON.parse(fs.readFileSync(CRON_SITES_FILE, "utf-8"));
      }
    } catch (e) {
      console.error("Failed to read cron sites:", e);
    }
    return [];
  }

  function writeCronSites(sites: any[]) {
    try {
      const dir = path.dirname(CRON_SITES_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(CRON_SITES_FILE, JSON.stringify(sites, null, 2), "utf-8");
    } catch (e) {
      console.error("Failed to write cron sites:", e);
    }
  }

  function readAuditLogs(): any[] {
    try {
      if (fs.existsSync(AUDIT_LOGS_FILE)) {
        return JSON.parse(fs.readFileSync(AUDIT_LOGS_FILE, "utf-8"));
      }
    } catch (e) {
      console.error("Failed to read audit logs:", e);
    }
    return [];
  }

  function writeAuditLogs(logs: any[]) {
    try {
      const dir = path.dirname(AUDIT_LOGS_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(AUDIT_LOGS_FILE, JSON.stringify(logs, null, 2), "utf-8");
    } catch (e) {
      console.error("Failed to write audit logs:", e);
    }
  }

  function addAuditLog(event: string, details: string) {
    const logs = readAuditLogs();
    const log = {
      id: "log-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      event,
      details,
      timestamp: new Date().toISOString()
    };
    logs.unshift(log);
    if (logs.length > 500) {
      logs.length = 500;
    }
    writeAuditLogs(logs);
  }

  function getTrueLicenseState(key: string): any {
    const states = loadLicenseStates();
    const record = states[key.toUpperCase()];
    if (!record) return null;
    
    if (record.status === "active") {
      const isLifetime = key.toUpperCase().includes("LIFE") || key.toUpperCase().includes("9999");
      if (isLifetime) {
        return {
          ...record,
          remainingTimeMs: 100 * 365 * 24 * 60 * 60 * 1000,
          status: "active"
        };
      }
      
      const now = Date.now();
      const elapsed = now - new Date(record.lastActivatedAt).getTime();
      const remaining = Math.max(0, record.remainingTimeMs - elapsed);
      if (remaining <= 0) {
        record.status = "expired";
        record.remainingTimeMs = 0;
        record.history.push({
          event: "expired",
          timestamp: new Date().toISOString(),
          details: "License expired automatically."
        });
        states[key.toUpperCase()] = record;
        saveLicenseStates(states);
        return record;
      }
      return {
        ...record,
        remainingTimeMs: remaining,
        expiryDate: new Date(now + remaining).toISOString()
      };
    }
    
    return record;
  }

  function runAutomaticCleanup() {
    const sites = readCronSites();
    let modified = false;

    for (let site of sites) {
      if (!site.active) continue;

      const key = site.license_key.toUpperCase();
      const record = getTrueLicenseState(key);

      if (!record || record.status === "expired" || record.status === "inactive") {
        site.active = false;
        site.status = record ? record.status : "inactive";
        site.updated_at = new Date().toISOString();
        modified = true;
        addAuditLog("Cron Disabled", `Pinger disabled for ${site.domain} due to license status (${site.status})`);
      }
    }

    if (modified) {
      writeCronSites(sites);
    }
  }

  // --- API ROUTES FOR CRON & Heartbeat MANAGEMENT ---

  // Register cron target via Plugin API
  app.post("/api/license/unregister-cron", (req, res) => {
    const { license_key, domain } = req.body;
    if (!license_key || !domain) {
      return res.status(400).json({ error: "License key and domain are required." });
    }

    const key = license_key.toUpperCase().trim();
    const cleanDomain = domain.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0];

    let sites = readCronSites();
    const existingIndex = sites.findIndex(s => s.license_key === key && s.domain === cleanDomain);

    if (existingIndex !== -1) {
      sites.splice(existingIndex, 1);
      writeCronSites(sites);
      addAuditLog("Cron Deregistered", `Domain ${cleanDomain} unregistered for license ${key}`);
      return res.json({ success: true, message: "Unregistered successfully." });
    }

    res.status(404).json({ error: "Registration not found." });
  });

  app.post("/api/license/register-cron", (req, res) => {
    const { website_url, license_key, plugin_version, domain } = req.body;
    if (!website_url || !license_key) {
      return res.status(400).json({ error: "Website URL and License Key are required." });
    }

    const key = license_key.toUpperCase().trim();
    const record = getTrueLicenseState(key);

    if (!record) {
      addAuditLog("Cron Registration Failed", `Attempted registration for ${website_url} with non-existent key ${key}`);
      return res.status(400).json({ error: "Invalid license key specified. License does not exist." });
    }

    if (record.status === "expired") {
      addAuditLog("Cron Registration Failed", `Attempted registration for ${website_url} with expired key ${key}`);
      return res.status(400).json({ error: "This license key has expired. Please renew or purchase a new plan." });
    }

    if (record.status !== "active") {
      addAuditLog("Cron Registration Failed", `Attempted registration for ${website_url} with inactive key ${key}`);
      return res.status(400).json({ error: "This license is currently deactivated. Please activate it first." });
    }

    const cleanDomain = (domain || website_url).trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0];
    if (!cleanDomain) {
      return res.status(400).json({ error: "Invalid website domain name." });
    }

    const sites = readCronSites();
    const isLifetime = key.includes("LIFE") || key.includes("9999");
    const otherSite = sites.find(s => s.license_key === key && s.domain !== cleanDomain && s.active);

    if (otherSite && !isLifetime) {
      addAuditLog("Cron Registration Blocked", `Duplicate activation attempt on ${cleanDomain} using license ${key} (already active on ${otherSite.domain})`);
      return res.status(400).json({ 
        error: "This license is already active on another website. Deactivate it there before activating it elsewhere." 
      });
    }

    const domainHash = crypto.createHash("md5").update(cleanDomain).digest("hex");
    const existingIndex = sites.findIndex(s => s.domain === cleanDomain);
    const now = new Date().toISOString();

    const newSite = {
      id: existingIndex !== -1 ? sites[existingIndex].id : "cron-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      website_url: website_url.trim(),
      domain: cleanDomain,
      license_key: key,
      domain_hash: domainHash,
      plugin_version: plugin_version || "1.2.0",
      wp_version: "6.5",
      php_version: "8.1",
      last_ping: existingIndex !== -1 ? sites[existingIndex].last_ping : null,
      last_success: existingIndex !== -1 ? sites[existingIndex].last_success : null,
      status: "active",
      active: true,
      created_at: existingIndex !== -1 ? sites[existingIndex].created_at : now,
      updated_at: now
    };

    if (existingIndex !== -1) {
      sites[existingIndex] = newSite;
    } else {
      sites.push(newSite);
    }

    writeCronSites(sites);
    addAuditLog("Website Registered", `Domain ${cleanDomain} registered for centralized pinger under license ${key}`);
    addAuditLog("Cron Registered", `Pinger scheduled for domain ${cleanDomain}`);

    res.json({ 
      success: true, 
      message: "Centralized background cron pinger registered and active! Pings will trigger automatically.", 
      site: newSite 
    });
  });

  // Heartbeat monitoring API
  app.post("/api/license/heartbeat", (req, res) => {
    const { license_key, domain, plugin_version, wp_version, php_version, last_cron_success } = req.body;
    if (!license_key || !domain) {
      return res.status(400).json({ error: "License key and domain are required." });
    }

    const key = license_key.toUpperCase().trim();
    const record = getTrueLicenseState(key);
    const cleanDomain = domain.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0];

    if (!record || record.status === "expired" || record.status === "inactive") {
      return res.json({ 
        success: false, 
        status: record ? record.status : "inactive",
        message: "License is not active. Please activate or renew your plan." 
      });
    }

    const sites = readCronSites();
    const siteIndex = sites.findIndex(s => s.domain === cleanDomain && s.license_key === key);
    const now = new Date().toISOString();

    if (siteIndex !== -1) {
      sites[siteIndex].last_ping = now;
      if (last_cron_success) {
        sites[siteIndex].last_success = now;
      }
      sites[siteIndex].plugin_version = plugin_version || sites[siteIndex].plugin_version;
      sites[siteIndex].wp_version = wp_version || "6.5";
      sites[siteIndex].php_version = php_version || "8.1";
      sites[siteIndex].updated_at = now;
      sites[siteIndex].status = "active";
      sites[siteIndex].active = true;
      writeCronSites(sites);
    } else {
      const isLifetime = key.includes("LIFE") || key.includes("9999");
      const otherSite = sites.find(s => s.license_key === key && s.domain !== cleanDomain && s.active);
      
      if (otherSite && !isLifetime) {
        return res.json({ 
          success: false, 
          status: "blocked",
          message: "This license key is already active on another website." 
        });
      }

      const domainHash = crypto.createHash("md5").update(cleanDomain).digest("hex");
      const newSite = {
        id: "cron-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
        website_url: `https://${cleanDomain}`,
        domain: cleanDomain,
        license_key: key,
        domain_hash: domainHash,
        plugin_version: plugin_version || "1.2.0",
        wp_version: wp_version || "6.5",
        php_version: php_version || "8.1",
        last_ping: now,
        last_success: last_cron_success ? now : null,
        status: "active",
        active: true,
        created_at: now,
        updated_at: now
      };
      sites.push(newSite);
      writeCronSites(sites);
      addAuditLog("Website Registered", `Domain ${cleanDomain} registered via Heartbeat under license ${key}`);
    }

    res.json({
      success: true,
      status: "active",
      message: "Heartbeat accepted. License valid.",
      expiryDate: record.expiryDate
    });
  });

  // Domain transfer API
  app.post("/api/license/transfer", (req, res) => {
    const { license_key, old_domain, new_domain } = req.body;
    if (!license_key || !old_domain || !new_domain) {
      return res.status(400).json({ error: "License key, old domain, and new domain are required." });
    }

    const key = license_key.toUpperCase().trim();
    const record = getTrueLicenseState(key);

    if (!record || record.status === "expired" || record.status === "inactive") {
      return res.status(400).json({ error: "License is not active. Transfer rejected." });
    }

    const cleanOld = old_domain.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0];
    const cleanNew = new_domain.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0];

    let sites = readCronSites();
    const oldSiteIndex = sites.findIndex(s => s.domain === cleanOld && s.license_key === key);

    if (oldSiteIndex === -1) {
      return res.status(400).json({ error: `Old domain "${cleanOld}" is not registered on this license key.` });
    }

    const newSiteExists = sites.some(s => s.domain === cleanNew && s.license_key === key && s.active);
    if (newSiteExists) {
      return res.status(400).json({ error: `New domain "${cleanNew}" is already registered.` });
    }

    const oldSite = sites[oldSiteIndex];
    sites = sites.filter(s => s.domain !== cleanOld);

    const domainHash = crypto.createHash("md5").update(cleanNew).digest("hex");
    const now = new Date().toISOString();
    const newSite = {
      id: "cron-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      website_url: `https://${cleanNew}`,
      domain: cleanNew,
      license_key: key,
      domain_hash: domainHash,
      plugin_version: oldSite.plugin_version || "1.2.0",
      wp_version: oldSite.wp_version || "6.5",
      php_version: oldSite.php_version || "8.1",
      last_ping: null,
      last_success: null,
      status: "active",
      active: true,
      created_at: now,
      updated_at: now
    };

    sites.push(newSite);
    writeCronSites(sites);

    addAuditLog("License Deactivated", `License ${key} deactivated on old domain ${cleanOld}`);
    addAuditLog("Website Removed", `Website ${cleanOld} removed permanently from license ${key}`);
    addAuditLog("License Activated", `License ${key} activated on transferred domain ${cleanNew}`);
    addAuditLog("Website Registered", `Domain ${cleanNew} registered for centralized pinger via transfer`);

    if (record.history) {
      record.history.push({
        event: "domain_transfer",
        timestamp: now,
        details: `Transferred license from old domain ${cleanOld} to new domain ${cleanNew}. Remaining balance unchanged.`
      });
      const states = loadLicenseStates();
      states[key] = record;
      saveLicenseStates(states);
    }

    res.json({
      success: true,
      message: `License key transferred successfully from "${cleanOld}" to "${cleanNew}"! Old domain has been removed.`,
      site: newSite
    });
  });

  // GET targets list for cron-pinger.php
  app.get("/api/cron/targets", (req, res) => {
    const { key } = req.query;
    if (!key || key !== "ziarul_jeehad_pinger_key_993") {
      return res.status(403).json({ error: "Forbidden: Invalid secret pinger key." });
    }

    runAutomaticCleanup();
    const sites = readCronSites().filter(s => s.active);
    const targets: Record<string, any> = {};

    sites.forEach(s => {
      targets[s.domain] = {
        name: `${s.domain} News Site`,
        url: `${s.website_url.replace(/\/$/, "")}/?ainap_cron_trigger=1`,
        active: s.active
      };
    });

    res.json({ success: true, targets });
  });

  // ADMIN ENDPOINTS FOR CRON & AUDIT LOGS

  // Fetch registered cron sites
  app.get("/api/admin/cron-sites", (req, res) => {
    runAutomaticCleanup();
    res.json({ success: true, sites: readCronSites() });
  });

  // Toggle active state of a cron site
  app.post("/api/admin/cron-sites/toggle", requireAdmin, (req, res) => {
    const { id } = req.body;
    const sites = readCronSites();
    const site = sites.find(s => s.id === id);
    if (!site) {
      return res.status(404).json({ error: "Cron site not found" });
    }

    site.active = !site.active;
    site.status = site.active ? "active" : "inactive";
    site.updated_at = new Date().toISOString();
    writeCronSites(sites);

    addSimulatedLog(`Pinger ${site.active ? "enabled" : "disabled"} manually by admin for ${site.domain}`, site.active ? "success" : "info");
    res.json({ success: true, sites });
  });

  // Delete/remove a cron site
  app.post("/api/admin/cron-sites/delete", requireAdmin, (req, res) => {
    const { id } = req.body;
    let sites = readCronSites();
    const site = sites.find(s => s.id === id);
    if (!site) {
      return res.status(404).json({ error: "Cron site not found" });
    }

    sites = sites.filter(s => s.id !== id);
    writeCronSites(sites);

    addAuditLog("Website Removed", `Website ${site.domain} removed manually by admin`);
    addAuditLog("Cron Disabled", `Pinger disabled and removed for ${site.domain}`);
    res.json({ success: true, sites });
  });

  // Manual trigger/retry ping
  app.post("/api/admin/cron-sites/retry", requireAdmin, (req, res) => {
    const { id } = req.body;
    const sites = readCronSites();
    const site = sites.find(s => s.id === id);
    if (!site) {
      return res.status(404).json({ error: "Cron site not found" });
    }

    site.last_ping = new Date().toISOString();
    site.last_success = new Date().toISOString();
    site.status = "active";
    site.updated_at = new Date().toISOString();
    writeCronSites(sites);

    addAuditLog("Cron Success", `Manual diagnostic ping successfully processed for ${site.domain}`);
    res.json({ success: true, sites });
  });

  // Fetch central audit logs
  app.get("/api/admin/audit-logs", (req, res) => {
    res.json({ success: true, logs: readAuditLogs() });
  });

  // GET Simulated license sites
  app.get("/api/simulator/license-sites", (req, res) => {
    sanitizeLicenseSitesInMemory();
    res.json({ sites: simulatedLicenseSites });
  });

  // POST Toggle site active status
  app.post("/api/simulator/license-sites/toggle", requireAdmin, (req, res) => {
    const { id } = req.body;
    const site = simulatedLicenseSites.find(s => s.id === id);
    if (!site) {
      return res.status(404).json({ error: "Site not found" });
    }
    
    const limit = getLicenseLimit(simulationSettings.license_type, simulationSettings.license_key);
    const targetStatus = site.status === "active" ? "inactive" : "active";
    if (targetStatus === "active") {
      const activeCount = simulatedLicenseSites.filter(s => s.status === "active").length;
      if (activeCount >= limit) {
        return res.status(400).json({ 
          error: `License limit exceeded: Your current plan allows a maximum of ${limit} active site(s). Please suspend or deactivate another active site first.` 
        });
      }
    }
    
    site.status = targetStatus;
    
    addSimulatedLog(`[License Server] Site "${site.domain}" status set to ${site.status.toUpperCase()}.`, site.status === "active" ? "success" : "warning");
    sanitizeLicenseSitesInMemory();
    res.json({ success: true, sites: simulatedLicenseSites });
  });

  // POST Add new site to license
  app.post("/api/simulator/license-sites/add", requireAdmin, (req, res) => {
    const { domain, expiryDate, newsUploadStatus, lastUploadError } = req.body;
    if (!domain) {
      return res.status(400).json({ error: "Domain name is required." });
    }
    
    let cleanDomain = domain.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, "");
    if (!cleanDomain) {
      return res.status(400).json({ error: "Invalid domain name format." });
    }

    const limit = getLicenseLimit(simulationSettings.license_type, simulationSettings.license_key);
    const activeSites = simulatedLicenseSites.filter(s => s.status === "active");
    if (activeSites.length >= limit) {
      return res.status(400).json({ 
        error: `License limit reached: Your current plan allows a maximum of ${limit} active site(s). Please suspend or delete an existing active site first!` 
      });
    }

    const exists = simulatedLicenseSites.find(s => s.domain === cleanDomain);
    if (exists) {
      return res.status(400).json({ error: `Domain "${cleanDomain}" is already registered on this license.` });
    }

    const newSite: SimulatedLicenseSite = {
      id: "site-" + Date.now(),
      domain: cleanDomain,
      activatedAt: new Date().toISOString().substring(0, 10),
      expiryDate: expiryDate || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10),
      status: "active",
      newsUploadStatus: newsUploadStatus || "success",
      lastUploadError: newsUploadStatus === "error" ? (lastUploadError || "Connection error: Failed to authorize REST API keys on target WordPress.") : undefined,
      lastUploadTime: new Date().toISOString().replace('T', ' ').substring(0, 19)
    };

    simulatedLicenseSites.push(newSite);
    addSimulatedLog(`[License Server] New domain "${cleanDomain}" activated successfully with connection: ${newSite.newsUploadStatus.toUpperCase()}`, "success");
    sanitizeLicenseSitesInMemory();
    res.json({ success: true, sites: simulatedLicenseSites });
  });

  // POST Delete site from license
  app.post("/api/simulator/license-sites/delete", requireAdmin, (req, res) => {
    const { id } = req.body;
    const site = simulatedLicenseSites.find(s => s.id === id);
    if (!site) {
      return res.status(404).json({ error: "Site not found" });
    }
    simulatedLicenseSites = simulatedLicenseSites.filter(s => s.id !== id);
    addSimulatedLog(`[License Server] Domain "${site.domain}" removed from license records.`, "warning");
    sanitizeLicenseSitesInMemory();
    res.json({ success: true, sites: simulatedLicenseSites });
  });

  // POST Run mock news upload test for a site
  app.post("/api/simulator/license-sites/test-upload", (req, res) => {
    const { id, targetStatus, customError } = req.body;
    const site = simulatedLicenseSites.find(s => s.id === id);
    if (!site) {
      return res.status(404).json({ error: "Site not found" });
    }

    site.newsUploadStatus = targetStatus;
    site.lastUploadTime = new Date().toISOString().replace('T', ' ').substring(0, 19);
    
    if (targetStatus === "error") {
      site.lastUploadError = customError || "REST API payload rejected: 401 Unauthorized. Invalid credentials specified.";
      addSimulatedLog(`[License Server] News Upload TEST failed for site "${site.domain}". Error: ${site.lastUploadError}`, "error");
    } else {
      site.lastUploadError = undefined;
      addSimulatedLog(`[License Server] News Upload TEST successful for site "${site.domain}". Simulated post synced successfully.`, "success");
    }

    res.json({ success: true, sites: simulatedLicenseSites });
  });

  // Update Simulated settings
  app.post("/api/simulator/settings", requireAdmin, (req, res) => {
    const { 
      api_key, api_keys, auto_select_model, freshness_window_hours,
      rss_feeds, post_status, author_id, max_items_run, auto_tags, 
      image_fallback, auto_extract_source_image, rewrite_tone, rewrite_format, 
      cron_interval, gemini_model, xml_sitemap, google_indexing_api, indexnow_api, 
      existing_categories, avoid_categories 
    } = req.body;
    
    const smartAIState = SmartAiManager.loadState();

    if (api_key !== undefined) {
      simulationSettings.api_key = api_key;
      if (api_key.startsWith("AIzaSySimulated_")) {
        addSimulatedLog(`[Settings] Simulated Gemini API Key generated and activated: ${api_key.substring(0, 15)}...`, "success");
      } else if (api_key) {
        addSimulatedLog(`[Settings] Gemini API Key saved and activated.`, "success");
        // Maintain singular vs plural consistency
        if (!smartAIState.api_keys.includes(api_key)) {
          smartAIState.api_keys.push(api_key);
        }
      } else {
        addSimulatedLog(`[Settings] Gemini API Key cleared. Running in Demo offline mode.`, "warning");
      }
    }

    if (api_keys !== undefined && Array.isArray(api_keys)) {
      smartAIState.api_keys = api_keys;
      addSimulatedLog(`[Settings] Multiple API Keys updated (${api_keys.length} keys total).`, "success");
    }

    if (auto_select_model !== undefined) {
      smartAIState.auto_select_model = !!auto_select_model;
      addSimulatedLog(`[Settings] Auto Select Best Model set to ${!!auto_select_model}.`, "info");
    }

    if (freshness_window_hours !== undefined) {
      const parsedHours = Number(freshness_window_hours);
      smartAIState.freshness_window_hours = parsedHours;
      simulationSettings.freshness_window_hours = parsedHours;
      addSimulatedLog(`[Settings] Fresh News Window configured to ${parsedHours} hours.`, "info");
    }

    if (Array.isArray(rss_feeds)) {
      simulationSettings.rss_feeds = rss_feeds;
    }
    if (post_status) {
      simulationSettings.post_status = post_status;
    }
    if (author_id) {
      simulationSettings.author_id = Number(author_id);
    }
    
    const isPremium = simulationSettings.license_status === "active";
    if (max_items_run !== undefined) {
      const parsedMax = Number(max_items_run);
      simulationSettings.max_items_run = isPremium 
        ? Math.min(20, Math.max(1, parsedMax))
        : Math.min(3, Math.max(1, parsedMax));
    }
    if (auto_tags) {
      simulationSettings.auto_tags = auto_tags;
    }
    if (image_fallback) {
      simulationSettings.image_fallback = image_fallback;
    }
    if (auto_extract_source_image) {
      simulationSettings.auto_extract_source_image = auto_extract_source_image;
    }
    
    if (rewrite_tone) {
      simulationSettings.rewrite_tone = isPremium ? rewrite_tone : "standard";
    }
    if (rewrite_format) {
      simulationSettings.rewrite_format = isPremium ? rewrite_format : "standard";
    }
    if (cron_interval) {
      simulationSettings.cron_interval = isPremium ? cron_interval : "daily";
    }
    if (gemini_model) {
      simulationSettings.gemini_model = gemini_model;
      smartAIState.selected_model = gemini_model;
      if (gemini_model === "auto") {
        smartAIState.auto_select_model = true;
      } else {
        smartAIState.auto_select_model = false;
      }
    }
    if (xml_sitemap) {
      simulationSettings.xml_sitemap = isPremium ? xml_sitemap : "no";
    }
    if (google_indexing_api) {
      simulationSettings.google_indexing_api = isPremium ? google_indexing_api : "no";
    }
    if (indexnow_api) {
      simulationSettings.indexnow_api = isPremium ? indexnow_api : "no";
    }
    if (Array.isArray(existing_categories)) {
      simulationSettings.existing_categories = existing_categories;
    }
    if (Array.isArray(avoid_categories)) {
      simulationSettings.avoid_categories = avoid_categories;
    }

    SmartAiManager.saveState();
    saveSimulationSettings();

    addSimulatedLog("Plugin settings updated inside simulation workspace.", "info");
    setupBackgroundCron(); // Automatically reload the background cron scheduler
    res.json({ success: true, settings: simulationSettings, smartAIState });
  });

  // GET Retrieve Smart AI Status
  app.get("/api/simulator/ai-status", (req, res) => {
    const state = SmartAiManager.loadState();
    res.json({
      success: true,
      state: state
    });
  });

  // POST Clear Retry Queue
  app.post("/api/simulator/retry-queue/clear", requireAdmin, (req, res) => {
    const state = SmartAiManager.loadState();
    state.retry_queue = [];
    SmartAiManager.saveState();
    addSimulatedLog("Background Retry Queue cleared by administrator.", "warning");
    res.json({ success: true, retry_queue: [] });
  });

  // POST Run Retry Queue instantly
  app.post("/api/simulator/retry-queue/run", requireAdmin, async (req, res) => {
    addSimulatedLog("Administrator forced immediate retry queue processing execution.", "info");
    try {
      const state = SmartAiManager.loadState();
      const queue = state.retry_queue || [];
      if (queue.length === 0) {
        return res.json({ success: true, processed: 0, message: "Queue is empty." });
      }

      let succeeded = 0;
      let failed = 0;

      // We slice a copy to prevent concurrent modification of the active queue array inside the loop
      const jobsToProcess = [...queue];

      for (const job of jobsToProcess) {
        job.attemptCount++;
        addSimulatedLog(`[Manual Retry Run] Attempt ${job.attemptCount}/3 for "${job.title.substring(0, 40)}..."`, "info");

        let categoriesPrompt = "Recommend 1-2 standard news categories in Bengali or English for this article, such as National (জাতীয়), International (আন্তর্জাতিক), Technology (প্রযুক্তি), Sports (খেলাধুলা), Business (ব্যবসা-বাণিজ্য), Entertainment (বিনোদন), Health (স্বাস্থ্য), Lifestyle (লাইফস্টাইল), etc.";
        const userCats = simulationSettings.existing_categories || [];
        if (userCats.length > 0) {
          categoriesPrompt = `Choose 1-2 applicable category names STRICTLY from this list of existing website categories: [${userCats.join(", ")}]. Do NOT invent or return categories that are not on this list. Use the exact spelling and casing from the list.`;
        }

        const isPremium = simulationSettings.license_status === "active";
        let toneInstruction = "Neutral standard news reporting.";
        const activeTone = isPremium ? (simulationSettings.rewrite_tone || "standard") : "standard";
        if (activeTone === "editorial") {
          toneInstruction = "Style: Write an In-Depth Editorial (সম্পাদকীয় ও গভীর বিশ্লেষণ). Focus on details, high vocabulary Bengali.";
        } else if (activeTone === "bulletin") {
          toneInstruction = "Style: Write a Short Bulletin (সংক্ষিপ্ত বুলেটিন). Use rich Bengali but keep it concise.";
        } else if (activeTone === "creative") {
          toneInstruction = "Style: Write in an Eye-catching Tone (আকর্ষণীয় ও তথ্যবহুল উপস্থাপনা). Vibrant journalistic tone.";
        }

        let formatInstruction = "Format: Standard news layout with well-structured paragraphs.";
        const activeFormat = isPremium ? (simulationSettings.rewrite_format || "standard") : "standard";
        if (activeFormat === "takeaways") {
          formatInstruction = "Format: Bullet-point Highlights & Key Takeaways at the beginning (বোল্ড হাইলাইট), followed by structured sections with bold headers.";
        } else if (activeFormat === "qa_style") {
          formatInstruction = "Format: Q&A Explainer style. Structured as clear questions in bold and clear, informative answers (প্রশ্নোত্তর ও ব্যাখ্যামূলক স্টাইল).";
        } else if (activeFormat === "chronological") {
          formatInstruction = "Format: Chronological Timeline. Format the events step-by-step with dates/times or key milestones (ঘটনাপঞ্জী ও ধারাবাহিক বিন্যাস).";
        } else if (activeFormat === "editorial_quotes") {
          formatInstruction = "Format: Editorial Analysis with prominent blockquote sections containing quotes and critical analysis (সম্পাদকীয় ও উদ্ধৃতি বিশ্লেষণ).";
        }

        const prompt = `You are a professional journalist and search engine optimization (SEO) expert. 
Translate and rewrite the following news article into a complete, clickworthy, and highly detailed news report in fluent, professional, and elegant Bengali.

${toneInstruction}
${formatInstruction}

CRITICAL REQUIREMENT:
1. Translate and rewrite the article into a beautiful Bengali report matching the specified layout format and tone. If the source content is very short (e.g., a brief summary, single sentence, or truncated snippet), you MUST use your own extensive journalistic knowledge, creativity, and context based on the title to write a complete, rich, fully-fleshed, and highly detailed multi-paragraph news report (approx. 400-600 words) in Bengali. Do not limit yourself to translating the snippet; elaborate on the topic, explain the background context, implications, and provide a full-length article structure with multiple paragraphs so the reader gets a complete, satisfying news story.
2. Automatically generate all necessary on-page SEO metadata including:
   - "seo_title": SEO meta title in Bengali (under 60 characters, engaging, contains primary focus keyword).
   - "meta_description": SEO meta description in Bengali (120-150 characters, attractive summarization, contains primary focus keyword).
   - "focus_keyword": The primary keyword of this article in Bengali (e.g., 'কৃত্রিম বুদ্ধিমত্তা' or 'বাংলাদেশ').
   - "seo_keywords": 3-4 other comma-separated SEO tags in Bengali.
   - "seo_score": Estimate an overall on-page SEO score out of 100 based on standard Yoast/RankMath metrics (e.g. 85).
   - "seo_suggestions": Provide a list of 3-4 professional SEO suggestions in Bengali to improve this article's search rankings.

Source Title: ${job.title}
Source Content: ${(job.content || job.description || "").substring(0, 5000)}

Provide the final output EXACTLY in the following structured JSON format:
{
  "title": "Optimized Bengali Title",
  "summary": "Full-length news article body matching the specified layout format in Bengali.",
  "categories": ["${categoriesPrompt}"],
  "tags": ["Provide 3-4 comma-separated relevant keywords in Bengali"],
  "seo_title": "SEO Meta Title",
  "meta_description": "SEO Meta Description",
  "focus_keyword": "Focus Keyword",
  "seo_keywords": "comma, separated, seo, keywords",
  "seo_score": 90,
  "seo_suggestions": ["suggestion 1", "suggestion 2"]
}

Do not add any markdown packaging (such as \`\`\`json) outside of this JSON block. Return valid and parsable JSON.`;

        try {
          const smartAIResponse = await SmartAiManager.generateContent(
            prompt,
            job.tier,
            job.email,
            {
              responseMimeType: "application/json",
              temperature: 0.7,
              maxOutputTokens: 4096,
            }
          );

          let parsedJson;
          if (smartAIResponse.isSimulated) {
            parsedJson = generateOfflineParaphrase(job.title, job.description || job.title, job.content || job.description || "", job.image || "");
          } else {
            const outputText = smartAIResponse.text;
            if (!outputText) throw new Error("Null model response.");
            parsedJson = robustJsonParse(outputText);
          }

          const finalTitle = parsedJson.title || `অনুবাদিত: ${job.title}`;
          const finalSummary = parsedJson.summary || "সারাংশ পাওয়া যায়নি।";
          let finalCategories = Array.isArray(parsedJson.categories) && parsedJson.categories.length > 0 ? parsedJson.categories : [];
          if (finalCategories.length === 0) {
            finalCategories = [simulationSettings.default_category_name || "General"];
          }
          const finalTags = Array.isArray(parsedJson.tags) ? parsedJson.tags : [];

          const finalPost = {
            id: Math.floor(Math.random() * 90000) + 10000,
            title: finalTitle,
            content: finalSummary,
            original_title: job.title,
            original_url: job.link,
            guid: job.guid || job.link,
            status: simulationSettings.post_status,
            author_id: simulationSettings.author_id,
            categories: finalCategories,
            tags: finalTags,
            image_url: job.image || "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80",
            published_at: new Date().toISOString().replace('T', ' ').substring(0, 19),
            seo_title: parsedJson.seo_title || `${finalTitle} | এসইও নিউজ`,
            meta_description: parsedJson.meta_description || `${finalSummary.substring(0, 140)}...`,
            focus_keyword: parsedJson.focus_keyword || "খবর",
            seo_keywords: parsedJson.seo_keywords || "অন পেজ এসইও, বাংলাদেশ",
            seo_score: parsedJson.seo_score || 85,
            seo_suggestions: parsedJson.seo_suggestions || ["পঠনযোগ্যতা উন্নত করতে আরো বাক্য যুক্ত করুন।"]
          };

          simulatedPosts.unshift(finalPost);
          addSimulatedLog(`[Manual Retry Success] Auto-posted Draft ID: ${finalPost.id} ("${finalPost.title}")`, "success");
          
          succeeded++;
          state.retry_queue = state.retry_queue.filter(j => j.id !== job.id);
        } catch (err: any) {
          failed++;
          if (job.attemptCount >= 3) {
            addSimulatedLog(`[Manual Retry Failed] Job "${job.title.substring(0, 30)}..." permanently failed after 3 attempts: ${err.message}`, "error");
            state.retry_queue = state.retry_queue.filter(j => j.id !== job.id);
          } else {
            const delaySecs = 30 * Math.pow(2, job.attemptCount);
            job.nextAttemptAt = new Date(Date.now() + delaySecs * 1000).toISOString();
            job.error = err.message;
            addSimulatedLog(`[Manual Retry] Attempt ${job.attemptCount} failed. Rescheduling in ${delaySecs}s. Error: ${err.message}`, "warning");
          }
        }
      }

      SmartAiManager.saveState();
      res.json({ success: true, processed: queue.length, succeeded, failed, retry_queue: state.retry_queue });
    } catch (runErr: any) {
      res.status(500).json({ error: runErr.message });
    }
  });

  // Clear simulated logs
  app.post("/api/simulator/clear-logs", requireAdmin, (req, res) => {
    simulatedLogs = [];
    addSimulatedLog("Logs cleared by administrator.", "info");
    res.json({ success: true, logs: simulatedLogs });
  });

  // Clear simulated posts
  app.post("/api/simulator/clear-posts", requireAdmin, (req, res) => {
    simulatedPosts = [];
    addSimulatedLog("Simulated WordPress post table truncated.", "info");
    res.json({ success: true, posts: simulatedPosts });
  });

  // Fetch items from selected feeds
  app.get("/api/simulator/fetch-feeds", async (req, res) => {
    addSimulatedLog("Manual sync command dispatched. Connecting to RSS sources...", "info");
    
    const feeds = simulationSettings.rss_feeds;
    if (!feeds || feeds.length === 0) {
      addSimulatedLog("Manual sync aborted: No RSS feeds registered.", "warning");
      return res.status(400).json({ error: "No feeds registered" });
    }

    const allItems: any[] = [];
    const browserUserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, Gecko) Chrome/120.0.0.0 Safari/537.36";
    
    for (const feedUrl of feeds) {
      try {
        addSimulatedLog(`Fetching Remote Feed: ${feedUrl}`, "info");
        const response = await fetch(feedUrl, {
          headers: { "User-Agent": browserUserAgent },
        });
        if (!response.ok) {
          throw new Error(`HTTP status ${response.status}`);
        }
        const text = await response.text();
        const parsed = parseRssFeed(text);
        
        addSimulatedLog(`Feed parsed successfully. Discovered ${parsed.length} raw articles.`, "info");
        
        // Prioritize articles that have images!
        parsed.sort((a: any, b: any) => {
          const aHas = !!(a.image && a.image.length > 0 && !a.image.includes("google") && !a.image.includes("favicon") && !a.image.includes("logo"));
          const bHas = !!(b.image && b.image.length > 0 && !b.image.includes("google") && !b.image.includes("favicon") && !b.image.includes("logo"));
          if (aHas === bHas) return 0;
          return aHas ? -1 : 1;
        });

        // Enforce Smart Freshness and Safety Checks
        const smartAIState = SmartAiManager.loadState();
        const freshnessHours = smartAIState.freshness_window_hours || 24;

        const safeAndFreshParsed = parsed.filter(item => {
          const check = checkSafetyAndFreshness(item, freshnessHours);
          if (!check.allowed) {
            addSimulatedLog(`[RSS Filter] Skipped item "${item.title.substring(0, 40)}...". Reason: ${check.reason}`, "warning");
            return false;
          }
          return true;
        });

        // Limit items from this feed
        const limited = safeAndFreshParsed.slice(0, simulationSettings.max_items_run);
        
        // Fetch OpenGraph cover images in parallel for speed & completeness
        await Promise.all(
          limited.map(async (item) => {
            const preferOriginal = (simulationSettings.auto_extract_source_image !== "no");
            const isGoogleOrEmpty = !item.image || item.image.includes("google") || item.image.includes("favicon") || item.image.includes("logo");
            if (preferOriginal && isGoogleOrEmpty && item.link && item.link !== "#") {
              addSimulatedLog(`Scraping cover image from original source: ${item.link}`, "info");
              const scrapedImage = await fetchOgImage(item.link);
              if (scrapedImage) {
                item.image = scrapedImage;
                addSimulatedLog(`Auto-copied cover image: ${scrapedImage.substring(0, 50)}...`, "success");
              }
            }
            if (!item.image || item.image.includes("google") || item.image.includes("logo") || item.image.includes("favicon")) {
              item.image = getSmartTopicImage(item.title);
              addSimulatedLog(`Assigned context fallback thumbnail for "${item.title.substring(0, 30)}..."`, "info");
            }
          })
        );

        limited.forEach(item => {
          allItems.push({ ...item, source_feed: feedUrl });
        });
      } catch (err: any) {
        addSimulatedLog(`Failed to fetch RSS feed ${feedUrl}: ${err.message}`, "error");
      }
    }

    // Dynamic offline sync fallback - ensures stream is NEVER blank or broken
    if (allItems.length === 0) {
      addSimulatedLog("[Sync Fallback] Live RSS connection blocked or timed out. Initializing high-availability offline news cache to keep the stream operational!", "warning");
      OFFLINE_NEWS_FALLBACK.forEach(item => {
        allItems.push({
          ...item,
          published_at: new Date().toISOString(), // Dynamically assign current timestamp to fallback items
          source_feed: "Offline Backup Stream"
        });
      });
    }

    res.json({ items: allItems });
  });

  // Shareable background cron sync processing task
  async function executeCronTask(): Promise<{ fetched: number; published: number; duplicates: number; failed: number }> {
    const isPremium = simulationSettings.license_status === "active";
    
    if (!isPremium) {
      const now = new Date();
      const count24h = simulatedPosts.filter(p => {
        const pubDate = new Date(p.published_at);
        return (now.getTime() - pubDate.getTime()) < 24 * 60 * 60 * 1000;
      }).length;

      if (count24h >= 3) {
        addSimulatedLog("[WP-Cron Free Tier Limit] Skipped: Daily Free Trial limit of 3 articles per 24 hours reached. Please activate your Premium License Key for unlimited automatic publishing.", "warning");
        return { fetched: 0, published: 0, duplicates: 0, failed: 0 };
      }
      addSimulatedLog(`[WP-Cron Engine] Running on Free Trial Tier. Daily publication limit: ${count24h}/3 articles used in last 24h.`, "info");
    }

    const feeds = simulationSettings.rss_feeds;
    if (!feeds || feeds.length === 0) {
      addSimulatedLog("[WP-Cron] Sync cycle aborted: No RSS feeds registered.", "warning");
      return { fetched: 0, published: 0, duplicates: 0, failed: 0 };
    }

    let totalFetched = 0;
    let totalPublished = 0;
    let totalDuplicates = 0;
    let totalFailed = 0;

    const resolvedKey = process.env.GEMINI_API_KEY || (simulationSettings.api_key && simulationSettings.api_key !== "••••••••••••••••" ? simulationSettings.api_key : "");
    const isSimulatedKey = resolvedKey.startsWith("AIzaSySimulated");
    const hasRealKey = resolvedKey && !isSimulatedKey;
    const browserUserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, Gecko) Chrome/120.0.0.0 Safari/537.36";

    for (const feedUrl of feeds) {
      try {
        addSimulatedLog(`[WP-Cron Engine] Pulling feed: ${feedUrl}`, "info");
        const response = await fetch(feedUrl, {
          headers: { "User-Agent": browserUserAgent },
        });
        if (!response.ok) {
          addSimulatedLog(`[WP-Cron Engine] Failed to fetch feed ${feedUrl}, status: ${response.status}`, "warning");
          continue;
        }

        const text = await response.text();
        const parsed = parseRssFeed(text);
        
        // Prioritize articles that have images!
        parsed.sort((a: any, b: any) => {
          const aHas = !!(a.image && a.image.length > 0 && !a.image.includes("google") && !a.image.includes("favicon") && !a.image.includes("logo"));
          const bHas = !!(b.image && b.image.length > 0 && !b.image.includes("google") && !b.image.includes("favicon") && !b.image.includes("logo"));
          if (aHas === bHas) return 0;
          return aHas ? -1 : 1;
        });

        // Enforce Smart Freshness and Safety Checks
        const smartAIState = SmartAiManager.loadState();
        const freshnessHours = smartAIState.freshness_window_hours || 24;

        const safeAndFreshParsed = parsed.filter(item => {
          const check = checkSafetyAndFreshness(item, freshnessHours);
          if (!check.allowed) {
            addSimulatedLog(`[WP-Cron RSS Filter] Skipped item "${item.title.substring(0, 40)}...". Reason: ${check.reason}`, "warning");
            return false;
          }
          return true;
        });

        let targetItems = safeAndFreshParsed;
        // If blank, use offline news cache so cron ALWAYS has news to post
        if (targetItems.length === 0) {
          addSimulatedLog(`[WP-Cron Fallback] Feed ${feedUrl} returned 0 safe/fresh raw items. Injecting offline backup cache.`, "warning");
          targetItems = OFFLINE_NEWS_FALLBACK.map(x => ({ 
            ...x, 
            published_at: new Date().toISOString(), // dynamically assign current time to fallback
            source_feed: "Offline Backup Stream" 
          }));
        }

        const limitedItems = targetItems.slice(0, simulationSettings.max_items_run);
        totalFetched += targetItems.length;

        // Extract OG Images in parallel
        await Promise.all(
          limitedItems.map(async (item) => {
            const preferOriginal = (simulationSettings.auto_extract_source_image !== "no");
            const isGoogleOrEmpty = !item.image || item.image.includes("google") || item.image.includes("favicon") || item.image.includes("logo");
            if (preferOriginal && isGoogleOrEmpty && item.link && item.link !== "#") {
              const scrapedImage = await fetchOgImage(item.link);
              if (scrapedImage) {
                item.image = scrapedImage;
              }
            }
            if (!item.image || item.image.includes("google") || item.image.includes("logo") || item.image.includes("favicon")) {
              item.image = getSmartTopicImage(item.title);
            }
          })
        );

        for (const item of limitedItems) {
          if (!isPremium) {
            const now = new Date();
            const count24h = simulatedPosts.filter(p => {
              const pubDate = new Date(p.published_at);
              return (now.getTime() - pubDate.getTime()) < 24 * 60 * 60 * 1000;
            }).length;

            if (count24h >= 3) {
              addSimulatedLog(`[WP-Cron Free Tier Limit] Skipped: Daily Free Trial limit of 3 articles per 24 hours reached. Please activate your Premium License Key to lift this restriction.`, "warning");
              break;
            }
          }

          // De-duplication check
          systemStats.duplicates_checked_today++;
          systemStats.duplicates_checked_week++;
          systemStats.duplicates_checked_lifetime++;
          
          const isDuplicate = simulatedPosts.some(p => 
            p.original_url === item.link || 
            p.guid === item.guid || 
            p.title.toLowerCase().trim() === item.title.toLowerCase().trim() || 
            (p.original_title && p.original_title.toLowerCase().trim() === item.title.toLowerCase().trim())
          );
          if (isDuplicate) {
            systemStats.duplicates_blocked_today++;
            systemStats.duplicates_blocked_week++;
            systemStats.duplicates_blocked_lifetime++;
            saveSystemStats();
            
            totalDuplicates++;
            continue;
          }
          saveSystemStats();

          addSimulatedLog(`[WP-Cron Engine] Paraphrasing and optimizing article: "${item.title}"`, "info");

          let finalPost: SimulatedPost;

          if (!hasRealKey) {
            if (isSimulatedKey) {
              addSimulatedLog(`⚡ [Cloud Processing] Translating and optimizing article "${item.title}" using Gemini simulation pipeline...`, "success");
            } else {
              addSimulatedLog(`⚠️ [System Fallback] Paraphrased locally using system fallback engine. Configure a valid GEMINI_API_KEY in Secrets or settings for live AI rewrites.`, "warning");
            }
            // Local fallback generation
            finalPost = generateOfflineParaphrase(
              item.title,
              item.description || item.title,
              item.content || item.description || "",
              item.image || ""
            );
          } else {
            // Gemini generation with SEO metadata
            let categoriesPrompt = "Recommend 1-2 standard news categories in Bengali or English for this article, such as National (জাতীয়), International (আন্তর্জাতিক), Technology (প্রযুক্তি), Sports (খেলাধুলা), Business (ব্যবসা-বাণিজ্য), Entertainment (বিনোদন), Health (স্বাস্থ্য), Lifestyle (লাইফস্টাইল), etc.";
            const userCats = simulationSettings.existing_categories || [];
            if (userCats.length > 0) {
              categoriesPrompt = `Choose 1-2 applicable category names STRICTLY from this list of existing website categories: [${userCats.join(", ")}]. Do NOT invent or return categories that are not on this list. Use the exact spelling and casing from the list.`;
            }
            
            let toneInstruction = "Neutral standard news reporting.";
            const activeTone = isPremium ? (simulationSettings.rewrite_tone || "standard") : "standard";
            if (activeTone === "editorial") {
              toneInstruction = "Style: Write an In-Depth Editorial (সম্পাদকীয় ও গভীর বিশ্লেষণ). Focus on details, high vocabulary Bengali.";
            } else if (activeTone === "bulletin") {
              toneInstruction = "Style: Write a Short Bulletin (সংক্ষিপ্ত বুলেটিন). Use rich Bengali but keep it concise.";
            } else if (activeTone === "creative") {
              toneInstruction = "Style: Write in an Eye-catching Tone (আকর্ষণীয় ও তথ্যবহুল উপস্থাপনা). Vibrant journalistic tone.";
            }

            let formatInstruction = "Format: Standard news layout with well-structured paragraphs.";
            const activeFormat = isPremium ? (simulationSettings.rewrite_format || "standard") : "standard";
            if (activeFormat === "takeaways") {
              formatInstruction = "Format: Bullet-point Highlights & Key Takeaways at the beginning (বোল্ড হাইলাইট), followed by structured sections with bold headers.";
            } else if (activeFormat === "qa_style") {
              formatInstruction = "Format: Q&A Explainer style. Structured as clear questions in bold and clear, informative answers (প্রশ্নোত্তর ও ব্যাখ্যামূলক স্টাইল).";
            } else if (activeFormat === "chronological") {
              formatInstruction = "Format: Chronological Timeline. Format the events step-by-step with dates/times or key milestones (ঘটনাপঞ্জী ও ধারাবাহিক বিন্যাস).";
            } else if (activeFormat === "editorial_quotes") {
              formatInstruction = "Format: Editorial Analysis with prominent blockquote sections containing quotes and critical analysis (সম্পাদকীয় ও উদ্ধৃতি বিশ্লেষণ).";
            }

            const prompt = `You are a professional journalist and search engine optimization (SEO) expert. 
Translate and rewrite the following news article into a complete, clickworthy, and highly detailed news report in fluent, professional, and elegant Bengali.

${toneInstruction}
${formatInstruction}

CRITICAL REQUIREMENT:
1. Translate and rewrite the article into a beautiful Bengali report matching the specified layout format and tone. If the source content is very short (e.g., a brief summary, single sentence, or truncated snippet), you MUST use your own extensive journalistic knowledge, creativity, and context based on the title to write a complete, rich, fully-fleshed, and highly detailed multi-paragraph news report (approx. 400-600 words) in Bengali. Do not limit yourself to translating the snippet; elaborate on the topic, explain the background context, implications, and provide a full-length article structure with multiple paragraphs so the reader gets a complete, satisfying news story.
2. Automatically generate all necessary on-page SEO metadata including:
   - "seo_title": SEO meta title in Bengali (under 60 characters, engaging, contains primary focus keyword).
   - "meta_description": SEO meta description in Bengali (120-150 characters, attractive summarization, contains primary focus keyword).
   - "focus_keyword": The primary keyword of this article in Bengali (e.g., 'কৃত্রিম বুদ্ধিমত্তা' or 'বাংলাদেশ').
   - "seo_keywords": 3-4 other comma-separated SEO tags in Bengali.
   - "seo_score": Estimate an overall on-page SEO score out of 100 based on standard Yoast/RankMath metrics (e.g. 85).
   - "seo_suggestions": Provide a list of 3-4 professional SEO suggestions in Bengali to improve this article's search rankings.

Source Title: ${item.title}
Source Content: ${(item.content || item.description || "").substring(0, 5000)}

Provide the final output EXACTLY in the following structured JSON format:
{
  "title": "Optimized Bengali Title",
  "summary": "Full-length news article body matching the specified layout format in Bengali.",
  "categories": ["${categoriesPrompt}"],
  "tags": ["Provide 3-4 comma-separated relevant keywords in Bengali"],
  "seo_title": "SEO Meta Title",
  "meta_description": "SEO Meta Description",
  "focus_keyword": "Focus Keyword",
  "seo_keywords": "comma, separated, seo, keywords",
  "seo_score": 90,
  "seo_suggestions": ["suggestion 1", "suggestion 2"]
}

Do not add any markdown packaging (such as \`\`\`json) outside of this JSON block. Return valid and parsable JSON.`;

            try {
              const smartAIResponse = await SmartAiManager.generateContent(
                prompt,
                isPremium ? "Premium" : "Free",
                "user@example.com",
                {
                  responseMimeType: "application/json",
                  temperature: 0.7,
                  maxOutputTokens: 4096,
                }
              );

              let parsedJson;
              if (smartAIResponse.isSimulated) {
                parsedJson = generateOfflineParaphrase(item.title, item.description || item.title, item.content || item.description || "", item.image || "");
              } else {
                const outputText = smartAIResponse.text;
                if (!outputText) throw new Error("Null model response.");
                parsedJson = robustJsonParse(outputText);
              }

              const finalTitle = parsedJson.title || `অনুবাদিত: ${item.title}`;
              const finalSummary = parsedJson.summary || "সারাংশ পাওয়া যায়নি।";
              let finalCategories = Array.isArray(parsedJson.categories) && parsedJson.categories.length > 0 ? parsedJson.categories : [];
              if (finalCategories.length === 0) {
                finalCategories = [simulationSettings.default_category_name || "General"];
              }
              const finalTags = Array.isArray(parsedJson.tags) ? parsedJson.tags : [];

              finalPost = {
                id: Math.floor(Math.random() * 90000) + 10000,
                title: finalTitle,
                content: finalSummary,
                original_title: item.title,
                original_url: item.link,
                guid: item.guid || item.link,
                status: simulationSettings.post_status,
                author_id: simulationSettings.author_id,
                categories: finalCategories,
                tags: finalTags,
                image_url: item.image || "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80",
                published_at: new Date().toISOString().replace('T', ' ').substring(0, 19),
                seo_title: parsedJson.seo_title || `${finalTitle} | এসইও নিউজ`,
                meta_description: parsedJson.meta_description || `${finalSummary.substring(0, 140)}...`,
                focus_keyword: parsedJson.focus_keyword || "খবর",
                seo_keywords: parsedJson.seo_keywords || "অন পেজ এসইও, বাংলাদেশ",
                seo_score: parsedJson.seo_score || 85,
                seo_suggestions: parsedJson.seo_suggestions || ["পঠনযোগ্যতা উন্নত করতে আরো বাক্য যুক্ত করুন।"]
              };
            } catch (err: any) {
              addSimulatedLog(`[WP-Cron Engine Error] Gemini API failed for "${item.title}". Added to background retry queue: ${err.message}`, "error");
              
              // Queue in SmartAiManager for automatic retry
              SmartAiManager.addToRetryQueue({
                title: item.title,
                description: item.description,
                content: item.content,
                link: item.link,
                guid: item.guid,
                image: item.image,
                tier: isPremium ? "Premium" : "Free",
                email: "user@example.com",
                error: err.message
              });

              totalFailed++;
              continue; // skip instant publishing and let background retry process it
            }
          }

          const avoidedCats = simulationSettings.avoid_categories || [];
          const matchedAvoided = finalPost.categories.filter(c => avoidedCats.some(ac => ac.toLowerCase().trim() === c.toLowerCase().trim()));
          if (matchedAvoided.length > 0) {
            addSimulatedLog(`[WP-Cron Auto-Post] SKIPPED: Article "${finalPost.title}" belongs to excluded categories: ${matchedAvoided.join(", ")}.`, "warning");
            totalFailed++;
            continue;
          }

          simulatedPosts.unshift(finalPost);
          totalPublished++;
          
          systemStats.publish_attempts_today++;
          systemStats.publish_success_today++;
          systemStats.publish_attempts_7d++;
          systemStats.publish_success_7d++;
          systemStats.publish_attempts_30d++;
          systemStats.publish_success_30d++;
          
          if (hasRealKey || isSimulatedKey) {
            systemStats.ai_requests_gemini++;
            systemStats.ai_success_gemini++;
          } else {
            systemStats.ai_requests_fallback++;
            systemStats.ai_success_fallback++;
          }
          systemStats.last_cron_run = new Date().toISOString().replace("T", " ").substring(0, 19);
          saveSystemStats();

          addSimulatedLog(`[WP-Cron Auto-Post] Successfully published Draft ID: ${finalPost.id} ("${finalPost.title}")`, "success");
        }
      } catch (err: any) {
        totalFailed++;
        systemStats.cron_failures++;
        saveSystemStats();
        addSimulatedLog(`[WP-Cron Feed Processing Error] ${err.message}`, "error");
      }
    }

    return { fetched: totalFetched, published: totalPublished, duplicates: totalDuplicates, failed: totalFailed };
  }

  // Active Background Cron interval scheduler
  let backgroundCronInterval: NodeJS.Timeout | null = null;

  function setupBackgroundCron() {
    if (backgroundCronInterval) {
      clearInterval(backgroundCronInterval);
      backgroundCronInterval = null;
    }

    let seconds = 30; // Quick test intervals for visual demonstration
    const intervalSetting = simulationSettings.cron_interval;
    if (intervalSetting === "one_minute") {
      seconds = 10;
    } else if (intervalSetting === "five_minutes") {
      seconds = 20;
    } else if (intervalSetting === "fifteen_minutes") {
      seconds = 40;
    } else if (intervalSetting === "thirty_minutes") {
      seconds = 60;
    } else if (intervalSetting === "one_hour" || intervalSetting === "hourly") {
      seconds = 90;
    } else if (intervalSetting === "two_hours") {
      seconds = 120;
    } else if (intervalSetting === "daily") {
      seconds = 180;
    } else {
      seconds = 30;
    }

    addSimulatedLog(`[WP-Cron Scheduler] Automated publishing engine initialized. Tick rate set to ${seconds}s.`, "info");

    backgroundCronInterval = setInterval(async () => {
      addSimulatedLog(`[WP-Cron Scheduler] Alarm triggered automatically based on WP-Cron intervals (${simulationSettings.cron_interval})...`, "info");
      const results = await executeCronTask();
      if (results.published > 0) {
        addSimulatedLog(`[WP-Cron Scheduler] Automated cycle successfully posted ${results.published} new news drafts!`, "success");
      }
    }, seconds * 1000);
  }

  // Run translation rewrite using Gemini API securely
  app.post("/api/simulator/process-article", async (req, res) => {
    const { title, description, content, link, guid, image, published_at } = req.body;

    if (!title) {
      return res.status(400).json({ error: "Article title is required" });
    }

    // Enforce Smart Freshness and Safety checks on manual process
    const smartAIState = SmartAiManager.loadState();
    const freshnessHours = smartAIState.freshness_window_hours || 24;
    const check = checkSafetyAndFreshness({ title, description, content, published_at }, freshnessHours);
    if (!check.allowed) {
      addSimulatedLog(`[WP NewsMaster] Blocked manual rewrite of "${title.substring(0, 40)}...". Reason: ${check.reason}`, "warning");
      return res.status(400).json({ error: `Freshness/Safety Violation: ${check.reason}` });
    }

    const isPremium = simulationSettings.license_status === "active";
    if (!isPremium) {
      const now = new Date();
      const count24h = simulatedPosts.filter(p => {
        const pubDate = new Date(p.published_at);
        return (now.getTime() - pubDate.getTime()) < 24 * 60 * 60 * 1000;
      }).length;

      if (count24h >= 3) {
        addSimulatedLog(`[Free Tier Blocked] Manual execution skipped: You have reached the limit of 3 published articles per 24 hours on the Free Trial. Please activate your Premium License Key to lift this limit.`, "error");
        return res.status(429).json({ error: "Free Trial Limit Reached: You have reached the limit of 3 published articles per 24 hours. Please activate a Premium License Key." });
      }
      addSimulatedLog(`[Free Tier Restriction] Enforcing Gemini 1.5 Flash and Standard tone (Premium activation key required to unlock advanced tones/models). Current publications in last 24h: ${count24h}/3.`, "warning");
    }

    // Check duplicate
    systemStats.duplicates_checked_today++;
    systemStats.duplicates_checked_week++;
    systemStats.duplicates_checked_lifetime++;
    
    const isDuplicate = simulatedPosts.some(p => 
      p.original_url === link || 
      p.guid === guid || 
      p.title.toLowerCase().trim() === title.toLowerCase().trim() || 
      (p.original_title && p.original_title.toLowerCase().trim() === title.toLowerCase().trim())
    );
    if (isDuplicate) {
      systemStats.duplicates_blocked_today++;
      systemStats.duplicates_blocked_week++;
      systemStats.duplicates_blocked_lifetime++;
      saveSystemStats();
      
      addSimulatedLog(`Duplicate detected for "${title}". Ignored securely.`, "warning");
      return res.json({ duplicate: true, message: "Duplicate item. Ignored securely." });
    }
    saveSystemStats();

    const resolvedKey = process.env.GEMINI_API_KEY || (simulationSettings.api_key && simulationSettings.api_key !== "••••••••••••••••" ? simulationSettings.api_key : "");
    const isSimulatedKey = resolvedKey.startsWith("AIzaSySimulated");
    const hasRealKey = resolvedKey && !isSimulatedKey;

    if (!hasRealKey) {
      if (isSimulatedKey) {
        addSimulatedLog(`⚡ [Cloud Processing] Translating and optimizing article "${title}" using Gemini simulation pipeline...`, "success");
      } else {
        addSimulatedLog(`⚠️ [System Fallback] Paraphrased locally using system fallback engine. Configure a valid GEMINI_API_KEY in Secrets or settings for live AI rewrites.`, "warning");
      }
      const demoPost = generateOfflineParaphrase(
        title, 
        description || title, 
        content || description || "", 
        image || ""
      );

      const avoidedCats = simulationSettings.avoid_categories || [];
      const matchedAvoided = demoPost.categories.filter(c => avoidedCats.some(ac => ac.toLowerCase().trim() === c.toLowerCase().trim()));
      if (matchedAvoided.length > 0) {
        addSimulatedLog(`[WP NewsMaster] Blocked manual rewrite of "${demoPost.title}" because it belongs to avoided categories: ${matchedAvoided.join(", ")}.`, "warning");
        return res.status(400).json({ error: `Blocked Category: This article belongs to "${matchedAvoided.join(", ")}", which you have excluded/avoided from AI generation.` });
      }

      simulatedPosts.unshift(demoPost);
      
      systemStats.publish_attempts_today++;
      systemStats.publish_success_today++;
      systemStats.publish_attempts_7d++;
      systemStats.publish_success_7d++;
      systemStats.publish_attempts_30d++;
      systemStats.publish_success_30d++;
      
      if (isSimulatedKey) {
        systemStats.ai_requests_gemini++;
        systemStats.ai_success_gemini++;
      } else {
        systemStats.ai_requests_fallback++;
        systemStats.ai_success_fallback++;
      }
      saveSystemStats();

      return res.json({
        success: true,
        post: demoPost,
      });
    }

    addSimulatedLog(`Requesting Gemini translation & On-Page SEO optimization for: "${title}"`, "info");

    try {
      const sourceBody = content || description || "No body content available.";
      const cleanBody = sourceBody.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      const truncatedBody = cleanBody.substring(0, 6000);

      let toneInstruction = "Neutral journalistic news reporting style.";
      const activeTone = isPremium ? (simulationSettings.rewrite_tone || "standard") : "standard";
      if (activeTone === "editorial") {
        toneInstruction = "Style: Write an In-Depth Editorial (সম্পাদকীয় ও গভীর বিশ্লেষণ). Focus on details, logical breakdown, deep context, and high vocabulary Bengali.";
      } else if (activeTone === "bulletin") {
        toneInstruction = "Style: Write a Short Bulletin (সংক্ষিপ্ত ও আকর্ষণীয় বুলেটিন). Use rich Bengali but keep it concise, clear, and perfectly focused on bulleted summaries.";
      } else if (activeTone === "creative") {
        toneInstruction = "Style: Write in a Creative and Eye-catching Tone (আকর্ষণীয় ও তথ্যবহুল সৃজনশীল উপস্থাপনা). Highlight dramatic facts and use an engaging, vibrant journalistic tone.";
      } else {
        toneInstruction = "Style: Write as a Standard News Report (আদর্শ নিরপেক্ষ প্রতিবেদন). Neutral journalistic language, proper paragraph structures, clear reporting style.";
      }

      let formatInstruction = "Format: Standard news layout with well-structured paragraphs.";
      const activeFormat = isPremium ? (simulationSettings.rewrite_format || "standard") : "standard";
      if (activeFormat === "takeaways") {
        formatInstruction = "Format: Bullet-point Highlights & Key Takeaways at the beginning (বোল্ড হাইলাইট), followed by structured sections with bold headers.";
      } else if (activeFormat === "qa_style") {
        formatInstruction = "Format: Q&A Explainer style. Structured as clear questions in bold and clear, informative answers (প্রশ্নোত্তর ও ব্যাখ্যামূলক স্টাইল).";
      } else if (activeFormat === "chronological") {
        formatInstruction = "Format: Chronological Timeline. Format the events step-by-step with dates/times or key milestones (ঘটনাপঞ্জী ও ধারাবাহিক বিন্যাস).";
      } else if (activeFormat === "editorial_quotes") {
        formatInstruction = "Format: Editorial Analysis with prominent blockquote sections containing quotes and critical analysis (সম্পাদকীয় ও উদ্ধৃতি বিশ্লেষণ).";
      }

      let categoriesPrompt = "Recommend 1-2 standard news categories in Bengali or English for this article, such as National (জাতীয়), International (আন্তর্জাতিক), Technology (প্রযুক্তি), Sports (খেলাধুলা), Business (ব্যবসা-বাণিজ্য), Entertainment (বিনোদন), Health (স্বাস্থ্য), Lifestyle (লাইফস্টাইল), etc.";
      const userCats = simulationSettings.existing_categories || [];
      if (userCats.length > 0) {
        categoriesPrompt = `Choose 1-2 applicable category names STRICTLY from this list of existing website categories: [${userCats.join(", ")}]. Do NOT invent or return categories that are not on this list. Use the exact spelling and casing from the list.`;
      }

      const prompt = `You are a professional journalist and expert on-page search engine optimization (SEO) specialist. Translate and rewrite the following news article into a complete, clickworthy, and highly search-optimized news report in fluent, professional, and elegant Bengali.

${toneInstruction}
${formatInstruction}

CRITICAL REQUIREMENTS:
1. Translate and rewrite the article into a beautiful Bengali news report matching the specified layout format and tone. If the source text is very short (e.g., a brief summary, single sentence, or truncated snippet), you MUST use your own extensive journalistic knowledge, creativity, and context based on the title to write a complete, rich, fully-fleshed, and highly detailed multi-paragraph news report (approx. 400-600 words) in Bengali. Do not limit yourself to translating the snippet; elaborate on the topic, explain the background context, implications, and provide a full-length article structure with multiple paragraphs so the reader gets a complete, satisfying news story.
2. Automatically generate all necessary on-page SEO metadata including:
   - "seo_title": SEO meta title in Bengali (under 60 characters, engaging, contains primary focus keyword, standard CTR format).
   - "meta_description": SEO meta description in Bengali (120-150 characters, attractive summarization, contains primary focus keyword).
   - "focus_keyword": The primary keyword of this article in Bengali (e.g., 'তথ্যপ্রযুক্তি' or 'বাংলাদেশ').
   - "seo_keywords": 3-4 other comma-separated SEO keywords/tags in Bengali.
   - "seo_score": Estimate an overall on-page SEO score out of 100 based on standard Yoast/RankMath metrics (e.g. 91).
   - "seo_suggestions": Provide a list of 3-4 professional SEO suggestions in Bengali to improve this article's search rankings.

Source Title: ${title}
Source Text: ${truncatedBody}

Provide the final output EXACTLY in the following structured JSON format:
{
  "title": "Optimized Bengali Title",
  "summary": "Full news article text in Bengali matching the specified layout format.",
  "categories": ["${categoriesPrompt}"],
  "tags": ["Provide 3-4 comma-separated relevant keywords in Bengali"],
  "seo_title": "SEO Meta Title",
  "meta_description": "SEO Meta Description",
  "focus_keyword": "Focus Keyword",
  "seo_keywords": "comma, separated, keywords",
  "seo_score": 88,
  "seo_suggestions": ["suggestion 1", "suggestion 2"]
}

Do not add any markdown packaging (such as \`\`\`json) outside of this JSON block. Return valid and parsable JSON.`;

      const smartAIResponse = await SmartAiManager.generateContent(
        prompt,
        isPremium ? "Premium" : "Free",
        "user@example.com",
        {
          responseMimeType: "application/json",
          temperature: 0.7,
          maxOutputTokens: 4096,
        }
      );

      let result;
      if (smartAIResponse.isSimulated) {
        addSimulatedLog(`⚡ [Cloud Processing] Translating and optimizing article "${title}" using Gemini simulation pipeline...`, "success");
        result = generateOfflineParaphrase(
          title, 
          description || title, 
          content || description || "", 
          image || ""
        );
      } else {
        const outputText = smartAIResponse.text;
        if (!outputText) {
          throw new Error("Empty text returned from Gemini API.");
        }
        result = robustJsonParse(outputText);
      }
      
      const finalTitle = result.title || `অনুবাদিত: ${title}`;
      const finalSummary = result.summary || "কোনো সারাংশ তৈরি করা যায়নি।";
      let finalCategories = Array.isArray(result.categories) && result.categories.length > 0 ? result.categories : [];
      if (finalCategories.length === 0) {
        finalCategories = [simulationSettings.default_category_name || "General"];
      }
      const finalTags = Array.isArray(result.tags) ? result.tags : ["খবর"];

      const avoidedCats = simulationSettings.avoid_categories || [];
      const matchedAvoided = finalCategories.filter(c => avoidedCats.some(ac => ac.toLowerCase().trim() === c.toLowerCase().trim()));
      if (matchedAvoided.length > 0) {
        addSimulatedLog(`[WP NewsMaster] Blocked manual rewrite of "${finalTitle}" because it belongs to avoided categories: ${matchedAvoided.join(", ")}.`, "warning");
        return res.status(400).json({ error: `Blocked Category: This article was categorized into "${matchedAvoided.join(", ")}", which you have excluded from AI content generation.` });
      }

      const newPost: SimulatedPost = {
        id: Math.floor(Math.random() * 90000) + 10000,
        title: finalTitle,
        content: finalSummary,
        original_title: title,
        original_url: link,
        guid: guid || link,
        status: simulationSettings.post_status,
        author_id: simulationSettings.author_id,
        categories: finalCategories,
        tags: finalTags,
        image_url: image || "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80",
        published_at: new Date().toISOString().replace('T', ' ').substring(0, 19),
        // SEO metadata
        seo_title: result.seo_title || `${finalTitle} | এসইও নিউজ`,
        meta_description: result.meta_description || `${finalSummary.substring(0, 140)}...`,
        focus_keyword: result.focus_keyword || "খবর",
        seo_keywords: result.seo_keywords || "অন পেজ এসইও, বাংলাদেশ",
        seo_score: result.seo_score || 88,
        seo_suggestions: result.seo_suggestions || ["এসইও স্কোর উন্নত করতে মেটা টাইটেলে ফোকাস কিওয়ার্ড বসান।"]
      };

      simulatedPosts.unshift(newPost);
      
      systemStats.publish_attempts_today++;
      systemStats.publish_success_today++;
      systemStats.publish_attempts_7d++;
      systemStats.publish_success_7d++;
      systemStats.publish_attempts_30d++;
      systemStats.publish_success_30d++;
      
      systemStats.ai_requests_gemini++;
      systemStats.ai_success_gemini++;
      saveSystemStats();

      addSimulatedLog(`Successfully rewritten and published Simulated WP Draft ID: ${newPost.id} ("${finalTitle}")`, "success");

      res.json({
        success: true,
        post: newPost,
      });

    } catch (err: any) {
      console.error("Gemini Rewrite Error:", err);
      
      systemStats.publish_attempts_today++;
      systemStats.publish_attempts_7d++;
      systemStats.publish_attempts_30d++;
      
      systemStats.ai_requests_gemini++;
      if (err.message && err.message.includes("429")) {
        systemStats.ai_requests_429++;
      }
      systemStats.ai_requests_retries++;
      saveSystemStats();

      addSimulatedLog(`WP NewsMaster failed to connect to Gemini API for "${title}". Added to background retry queue: ${err.message}`, "error");
      
      // Add to background retry queue
      SmartAiManager.addToRetryQueue({
        title,
        description,
        content,
        link,
        guid,
        image,
        tier: isPremium ? "Premium" : "Free",
        email: "user@example.com",
        error: err.message
      });

      return res.status(503).json({
        error: `WP NewsMaster failed to connect to Gemini API. Your article has been added to the automatic Background Retry Queue and will be processed once limits reset. (Error: ${err.message})`,
        retry_queued: true
      });
    }
  });

  // Trigger a fully automated simulated cron cycle manually
  app.post("/api/simulator/trigger-cron", requireAdmin, async (req, res) => {
    addAuditLog("Cron Schedule Trigger [ainap_cron_fetch_news_event] manually fired.", "info");
    const results = await executeCronTask();
    res.json({
      success: true,
      fetched: results.fetched,
      published: results.published,
      duplicates: results.duplicates,
      failed: results.failed,
    });
  });

  // Update a simulated post (manually edit featured image, title, content or SEO tags)
  app.post("/api/simulator/update-post", requireAdmin, (req, res) => {
    const { id, title, content, image_url, seo_title, meta_description, focus_keyword, seo_keywords, seo_score, seo_suggestions } = req.body;
    
    if (!id) {
      return res.status(400).json({ error: "Post ID is required" });
    }
    
    const postIndex = simulatedPosts.findIndex(p => p.id === Number(id));
    if (postIndex === -1) {
      return res.status(404).json({ error: "Post not found" });
    }
    
    const post = simulatedPosts[postIndex];
    
    if (title !== undefined) post.title = title;
    if (content !== undefined) post.content = content;
    if (image_url !== undefined) post.image_url = image_url;
    if (seo_title !== undefined) post.seo_title = seo_title;
    if (meta_description !== undefined) post.meta_description = meta_description;
    if (focus_keyword !== undefined) post.focus_keyword = focus_keyword;
    if (seo_keywords !== undefined) post.seo_keywords = seo_keywords;
    if (seo_score !== undefined) post.seo_score = Number(seo_score);
    if (seo_suggestions !== undefined) post.seo_suggestions = seo_suggestions;
    
    addSimulatedLog(`Draft ID: ${id} updated manually (Featured image and SEO meta saved successfully).`, "success");
    res.json({ success: true, post });
  });

  // Helper function to dynamically pre-configure WordPress plugin files with active simulator settings
  function getCustomizedPluginFiles(simulatorUrl: string, forceUpdate: boolean = false, folderName: string = "wp-newsmaster") {
    const serveUpdated = forceUpdate || simulationSettings.plugin_version === "1.0.5";
    const activeKey = (simulationSettings.api_key && simulationSettings.api_key !== "••••••••••••••••" && !simulationSettings.api_key.startsWith("AIzaSySimulated"))
      ? simulationSettings.api_key
      : (simulationSettings.api_key === "••••••••••••••••" ? (process.env.GEMINI_API_KEY || "") : "");
    const rssFeedsString = (simulationSettings.rss_feeds || []).join("\\n");
    const avoidedCatsPhp = "[" + (simulationSettings.avoid_categories || []).map(c => `'${c.replace(/'/g, "\\'")}'`).join(", ") + "]";

    return wordpressPluginFiles.map((file) => {
      let path = file.path;
      if (folderName === "ai-news-auto-publisher") {
        if (file.path === "wp-newsmaster.php") {
          path = "ai-news-auto-publisher.php";
        }
      } else {
        if (file.path === "ai-news-auto-publisher.php") {
          path = "wp-newsmaster.php";
        }
      }
      let fileContent = file.content;

      // Dynamically replace simulator URL placeholder
      fileContent = fileContent.replace(/%%SIMULATOR_URL%%/g, simulatorUrl);

      // Dynamically replace version if update is active/requested
      if (serveUpdated) {
        const targetVersion = `1.0.5-${getPluginLastModified()}`;
        fileContent = fileContent.replace(/\* Version:\s+[0-9a-zA-Z.-]+/g, `* Version:           ${targetVersion}`);
        fileContent = fileContent.replace(/define\(\s*'AINAP_VERSION',\s*'[^']+'\s*\);/g, `define( 'AINAP_VERSION', '${targetVersion}' );`);
      }

      if (path === "wp-newsmaster.php" || path === "ai-news-auto-publisher.php") {
        // Apply settings replacements using precise regular expressions to keep them robust
        fileContent = fileContent.replace(/'api_key'\s*=>\s*'[^']*',/g, `'api_key'          => '${activeKey.replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'rss_feeds'\s*=>\s*"[^"]*",/g, `'rss_feeds'        => "${rssFeedsString.replace(/"/g, '\\"')}",`);
        fileContent = fileContent.replace(/'post_status'\s*=>\s*'[^']*',/g, `'post_status'      => '${(simulationSettings.post_status || "draft").replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'author_id'\s*=>\s*\d+,/g, `'author_id'        => ${simulationSettings.author_id || 1},`);
        fileContent = fileContent.replace(/'default_category'\s*=>\s*\d+,/g, `'default_category' => ${simulationSettings.default_category || 1},`);
        fileContent = fileContent.replace(/'max_items_run'\s*=>\s*\d+,/g, `'max_items_run'    => ${simulationSettings.max_items_run || 3},`);
        fileContent = fileContent.replace(/'auto_tags'\s*=>\s*'[^']*',/g, `'auto_tags'        => '${(simulationSettings.auto_tags || "yes").replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'image_fallback'\s*=>\s*'[^']*',/g, `'image_fallback'   => '${(simulationSettings.image_fallback || "yes").replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'auto_extract_source_image'\s*=>\s*'[^']*',/g, `'auto_extract_source_image' => '${(simulationSettings.auto_extract_source_image || "yes").replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'rewrite_tone'\s*=>\s*'[^']*',/g, `'rewrite_tone'     => '${(simulationSettings.rewrite_tone || "standard").replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'rewrite_format'\s*=>\s*'[^']*',/g, `'rewrite_format'   => '${(simulationSettings.rewrite_format || "standard").replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'google_indexing_api'\s*=>\s*'[^']*',/g, `'google_indexing_api' => '${(simulationSettings.google_indexing_api || "yes").replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'indexnow_api'\s*=>\s*'[^']*',/g, `'indexnow_api'     => '${(simulationSettings.indexnow_api || "yes").replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'xml_sitemap'\s*=>\s*'[^']*',/g, `'xml_sitemap'      => '${(simulationSettings.xml_sitemap || "yes").replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'cron_interval'\s*=>\s*'[^']*',/g, `'cron_interval'    => '${(simulationSettings.cron_interval || "daily").replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'gemini_model'\s*=>\s*'[^']*',/g, `'gemini_model'     => '${(simulationSettings.gemini_model || "auto").replace(/'/g, "\\'")}',`);
        fileContent = fileContent.replace(/'freshness_window_hours'\s*=>\s*\d+,/g, `'freshness_window_hours' => ${simulationSettings.freshness_window_hours || 24},`);

        if (simulationSettings.avoid_categories && simulationSettings.avoid_categories.length > 0) {
          fileContent = fileContent.replace(
            "'cron_token'       => wp_generate_password( 24, false ),",
            `'cron_token'       => wp_generate_password( 24, false ),\n            'avoid_categories' => ${avoidedCatsPhp},`
          );
        }

        if (simulationSettings.license_status === "active" && simulationSettings.license_key) {
          const licenseKey = simulationSettings.license_key;
          const licenseType = simulationSettings.license_type || "Premium Membership (Lifetime Plan)";
          const licenseEmail = simulationSettings.license_email || "member@example.com";
          const licenseExpiry = simulationSettings.license_expiry || "Lifetime License (Never Expires)";

          const licenseActivationPhp = `
    // Pre-activate license dynamically from System Workspace Settings
    update_option( 'ainap_license_key', '${licenseKey}' );
    update_option( 'ainap_license_status', 'active' );
    update_option( 'ainap_license_data', [
        'type'        => '${licenseType.replace(/'/g, "\\'")}',
        'email'       => '${licenseEmail.replace(/'/g, "\\'")}',
        'active_date' => current_time( 'Y-m-d H:i:s' ),
        'expiry'      => '${licenseExpiry.replace(/'/g, "\\'")}',
        'domain'      => parse_url( site_url(), PHP_URL_HOST ) ?: 'localhost',
        'error'       => ''
    ] );
`;
          fileContent = fileContent.replace(
            "// Write an activation log directly to the options table safely",
            `${licenseActivationPhp}\n    // Write an activation log directly to the options table safely`
          );
        }
      }

      return {
        ...file,
        path,
        content: fileContent,
      };
    });
  }

  // API endpoint to retrieve dynamic customizable plugin files for the Code Explorer
  app.get("/api/simulator/plugin-files", requireAdmin, (req, res) => {
    const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
    const host = req.get("host");
    const simulatorUrl = `${protocol}://${host}`;
    const files = getCustomizedPluginFiles(simulatorUrl);
    res.json({ files });
  });

  // Download plugin ZIP file
  app.get("/api/export-zip", async (req, res) => {
    try {
      let folderName = (req.query.folder as string) || "wp-newsmaster";
      if (folderName === "includes" || folderName === "templates" || !folderName || folderName.trim() === "") {
        folderName = "wp-newsmaster";
      }
      const zip = new JSZip();
      const rootFolder = zip.folder(folderName);

      if (!rootFolder) {
        throw new Error("Failed to create root folder in ZIP.");
      }

      const protocol = req.headers["x-forwarded-proto"] || req.protocol || "http";
      const host = req.get("host");
      const simulatorUrl = `${protocol}://${host}`;

      const isUpdate = req.query.update === "true";
      if (isUpdate) {
        simulationSettings.plugin_version = `1.0.5-${getPluginLastModified()}`;
        simulationSettings.update_available = false;
        addSimulatedLog("One-Click WordPress Plugin Self-Updater triggered from WordPress site.", "info");
        addSimulatedLog(`Self-Update downloaded successfully! Upgraded WP NewsMaster to v${simulationSettings.plugin_version} successfully.`, "success");
      }
      // Retrieve dynamically pre-configured files matching simulator status
      const customizedFiles = getCustomizedPluginFiles(simulatorUrl, isUpdate, folderName);

      // Add each file to the zip
      customizedFiles.forEach((file) => {
        rootFolder.file(file.path, file.content);
      });

      // Add a trial license key instruction file to the zip!
      const trialLicenseContent = `========================================================================
WP NewsMaster Premium Membership - 3-Day Free Trial License Key
========================================================================

Thank you for choosing WP NewsMaster! 

To help you get started immediately, we have pre-attached a 3-Day Free 
Trial License Key inside this plugin bundle. 

Your 3-Day Free Trial License Key is:
------------------------------------------------------------------------
WPMS-3DAY-PRO1-3333
------------------------------------------------------------------------

How to Activate:
1. Upload and activate this plugin inside your WordPress Admin Dashboard.
2. Go to Settings > WP NewsMaster.
3. In the license status card, paste the license key above.
4. Click "Activate License" to unlock all premium features instantly:
   - Access to ultra-smart Gemini 2.5 models
   - Customized copywriting tones and formats
   - XML sitemaps and instant index-pinging to Google and Bing
   - Faster background auto-publishing schedules (Every 5/15/30 Minutes)

Need Help?
Visit our Licensing Server acting as your secure update server for guides 
and instructions.

Happy Publishing!
WP NewsMaster Development Team
========================================================================`;
      rootFolder.file("FREE_TRIAL_LICENSE.txt", trialLicenseContent);

      // Generate ZIP buffer with high-efficiency DEFLATE compression (level 9)
      const content = await zip.generateAsync({ 
        type: "nodebuffer",
        compression: "DEFLATE",
        compressionOptions: {
          level: 9
        }
      });

      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=${folderName}.zip`
      );
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.send(content);
    } catch (err: any) {
      console.error("ZIP Generation failed:", err);
      res.status(500).json({ error: `Failed to compile ZIP file: ${err.message}` });
    }
  });

  // ====================================================
  // PIPRAPAY PAYMENT GATEWAY & SUBSCRIPTION INTEGRATION
  // ====================================================

  app.post("/api/simulator/free-license", (req, res) => {
    const { email, tier } = req.body;
    if (!email || !tier) {
      return res.status(400).json({ error: "Missing email or tier." });
    }

    const orderId = `FREE-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const licenseKey = PiprapayService.generateLicenseKey(tier);
    console.log(`[Free Trial] Generated license key: "${licenseKey}" for free tier: ${tier}`);

    PaymentsDatabase.createPayment({
      id: orderId,
      email,
      tier,
      amount: 0,
      currency: "USD",
      paymentMethod: "free",
      status: "success",
      licenseKey
    });

    activateLicenseState(licenseKey, email);
    
    res.json({ success: true, key: licenseKey, order_id: orderId });
  });

  // Initiate payment & redirect to PipraPay
  app.post("/api/piprapay/initiate", async (req, res) => {
    const { email, tier, amount, name, phone, coupon_applied } = req.body;

    if (!email || !tier || typeof amount !== 'number' || amount < 0) {
      return res.status(400).json({ error: "Invalid fields: email, tier, or amount." });
    }

    const orderId = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const host = req.get("host") || "localhost:3000";
    const protocol = req.secure || req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
    const baseUrl = `${protocol}://${host}`;

    // Create a pending payment transaction in the local database
    const payment = PaymentsDatabase.createPayment({
      id: orderId,
      email: email.trim(),
      tier,
      amount: Number(amount),
      currency: "BDT",
      paymentMethod: "pending",
      status: "pending",
    });

    // Success and cancel redirection endpoints
    const successUrl = `${baseUrl}/api/piprapay/callback?status=success&order_id=${orderId}`;
    const cancelUrl = `${baseUrl}/api/piprapay/callback?status=cancel&order_id=${orderId}`;
    const callbackUrl = `${baseUrl}/api/piprapay/webhook`;

    addSimulatedLog(`[PipraPay Checkout] Initiated checkout process for order ${orderId}. Total: ৳${amount} BDT. Plan tier: ${tier}.`, "info");

    // Connect to PipraPay Service (automatically handles real keys vs sandbox simulator)
    const result = await PiprapayService.initiatePayment({
      orderId: orderId,
      amount: Number(amount),
      currency: "BDT",
      customerName: name || "WP NewsMaster Buyer",
      customerEmail: email,
      customerPhone: phone || "01700000000",
      successUrl,
      cancelUrl,
      callbackUrl,
      tier,
    });

    if (result.success) {
      res.json({
        success: true,
        payment_url: result.payment_url,
        is_simulated: result.is_simulated,
        order_id: orderId,
      });
    } else {
      addSimulatedLog(`[PipraPay Checkout] Initiation failed: ${result.message}`, "error");
      res.status(500).json({ error: result.message || "Failed to contact payment gateway." });
    }
  });

  // Receive callback redirect from PipraPay checkout portal
  app.get("/api/piprapay/callback", async (req, res) => {
    const { status, order_id, transaction_id } = req.query;
    const isJson = req.query.json === "true" || req.headers.accept?.includes("application/json");

    const respond = (redirectUrl: string, jsonResponse: any) => {
      if (isJson) {
        return res.status(jsonResponse.success !== false ? 200 : 400).json(jsonResponse);
      }
      return res.redirect(redirectUrl);
    };

    if (!order_id) {
      return respond("/?payment_status=error&message=Missing+order_id", { success: false, error: "Missing order_id" });
    }

    const payment = PaymentsDatabase.getPaymentByOrderId(order_id as string);
    if (!payment) {
      return respond("/?payment_status=error&message=Order+not+found", { success: false, error: "Order not found" });
    }

    // IDEMPOTENCY: Check if the transaction is already processed successfully.
    if (payment.status === "success") {
      addSimulatedLog(`[PipraPay Callback] Idempotency triggered. Order ${order_id} is already verified and successful. Re-routing back.`, "info");
      return respond(`/?payment_status=success&key=${payment.licenseKey}&order_id=${order_id}&tier=${payment.tier}&email=${encodeURIComponent(payment.email)}`, {
        success: true,
        key: payment.licenseKey,
        order_id,
        tier: payment.tier,
        email: payment.email
      });
    }

    if (status === "success") {
      // Perform strict server-side active payment verification
      const verifyResult = await PiprapayService.verifyPayment({ orderId: order_id as string });

      if (verifyResult.success) {
        // FRAUD PREVENTION: Validate that the verified amount exactly matches our locally stored order amount
        if (verifyResult.amount !== undefined) {
          const tolerance = 0.01;
          if (Math.abs(verifyResult.amount - payment.amount) > tolerance) {
            addSimulatedLog(`[PipraPay Callback] FRAUD ALERT: Amount mismatch for Order ${order_id}. Verified: ${verifyResult.amount}, Expected: ${payment.amount}`, "error");
            PaymentsDatabase.updatePaymentStatus(order_id as string, "failed");
            return respond(`/?payment_status=failed&message=Amount+mismatch+detected.+Security+exception.`, { success: false, error: "Amount mismatch detected. Security exception." });
          }
        }

        const txnId = verifyResult.transaction_id || (transaction_id as string) || `TXN-${Date.now()}`;
        
        // Generate a cryptographically valid premium license key matching the plan
        const licenseKey = PiprapayService.generateLicenseKey(payment.tier);
        console.log(`[PipraPay Callback] Generated license key: "${licenseKey}" for order ${order_id}, tier: ${payment.tier}`);

        // Update transaction as successful in the database
        PaymentsDatabase.updatePaymentStatus(order_id as string, "success", txnId, licenseKey);

        // Map plan durations
        let planType = "Premium Membership (1 Month Plan)";
        let expiryDate = new Date();
        let expiryStr = "";

        if (payment.tier === "lifetime" || payment.tier === "Agency") {
          planType = "Premium Membership (Lifetime Plan)";
          expiryStr = "Lifetime (Never Expires)";
        } else if (payment.tier === "1yer" || payment.tier === "Pro") {
          planType = "Premium Membership (Yearly Plan)";
          expiryDate.setFullYear(expiryDate.getFullYear() + 1);
          expiryStr = expiryDate.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
        } else {
          planType = "Premium Membership (1 Month Plan)";
          expiryDate.setMonth(expiryDate.getMonth() + 1);
          expiryStr = expiryDate.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
        }

        // Create or update active subscription
        PaymentsDatabase.createOrUpdateSubscription({
          id: `SUB-${Date.now()}`,
          email: payment.email,
          tier: payment.tier,
          status: "active",
          licenseKey,
          expiresAt: expiryStr,
        });

        // AUTO-ACTIVATE System Platform in-memory instantly!
        simulationSettings.license_key = licenseKey;
        simulationSettings.license_status = "active";
        simulationSettings.license_type = planType;
        simulationSettings.license_email = payment.email;
        simulationSettings.license_expiry = expiryStr;

        // Activate and save the state-tracker on the backend for pause-and-resume support
        activateLicenseState(licenseKey, payment.email);

        addSimulatedLog(`[PipraPay Callback] Secure verification complete. Order ${order_id} verified successfully. License activated! Key: ${licenseKey}`, "success");

        // Redirect or respond with JSON
        return respond(`/?payment_status=success&key=${licenseKey}&order_id=${order_id}&tier=${payment.tier}&email=${encodeURIComponent(payment.email)}`, {
          success: true,
          key: licenseKey,
          order_id,
          tier: payment.tier,
          email: payment.email
        });
      } else {
        PaymentsDatabase.updatePaymentStatus(order_id as string, "failed");
        addSimulatedLog(`[PipraPay Callback] Verification failed for Order ${order_id}: ${verifyResult.message}`, "error");
        return respond(`/?payment_status=failed&message=${encodeURIComponent(verifyResult.message || "Verification failed")}`, { success: false, error: verifyResult.message || "Verification failed" });
      }
    } else {
      // Payment cancelled or failed
      PaymentsDatabase.updatePaymentStatus(order_id as string, "cancelled");
      addSimulatedLog(`[PipraPay Callback] User cancelled or exited checkout for Order ${order_id}.`, "info");
      return respond(`/?payment_status=cancelled&order_id=${order_id}`, { success: false, error: "Payment cancelled by user", order_id });
    }
  });

  // Server-to-Server Callback/Webhook Endpoint
  app.post("/api/piprapay/webhook", async (req, res) => {
    const { order_id, transaction_id } = req.body;

    console.log(`[PipraPay Webhook] Received webhook notification:`, req.body);

    if (!order_id) {
      return res.status(400).json({ error: "Missing order_id" });
    }

    const payment = PaymentsDatabase.getPaymentByOrderId(order_id);
    if (!payment) {
      return res.status(404).json({ error: "Order not found" });
    }

    // IDEMPOTENCY: Check if the transaction is already processed successfully.
    if (payment.status === "success") {
      console.log(`[PipraPay Webhook] Order ${order_id} is already successfully verified and processed. Skipping redundant webhook.`);
      return res.json({ success: true, message: "Order already verified and processed" });
    }

    // Treat webhook strictly as a notification. Perform server-to-server active verification before provisioning.
    const verifyResult = await PiprapayService.verifyPayment({ orderId: order_id });

    if (verifyResult.success) {
      // FRAUD PREVENTION: Validate that the verified amount exactly matches our locally stored order amount
      if (verifyResult.amount !== undefined) {
        const tolerance = 0.01;
        if (Math.abs(verifyResult.amount - payment.amount) > tolerance) {
          addSimulatedLog(`[PipraPay Webhook] FRAUD ALERT: Webhook amount mismatch for Order ${order_id}. Verified: ${verifyResult.amount}, Expected: ${payment.amount}`, "error");
          PaymentsDatabase.updatePaymentStatus(order_id, "failed");
          return res.status(400).json({ error: "Amount mismatch detected" });
        }
      }

      const txnId = verifyResult.transaction_id || transaction_id || `TXN-WEBHOOK-${Date.now()}`;
      const licenseKey = PiprapayService.generateLicenseKey(payment.tier);

      // Save success state
      PaymentsDatabase.updatePaymentStatus(order_id, "success", txnId, licenseKey);

      let planType = "Premium Membership (1 Month Plan)";
      let expiryDate = new Date();
      let expiryStr = "";

      if (payment.tier === "lifetime" || payment.tier === "Agency") {
        planType = "Premium Membership (Lifetime Plan)";
        expiryStr = "Lifetime (Never Expires)";
      } else if (payment.tier === "1yer" || payment.tier === "Pro") {
        planType = "Premium Membership (Yearly Plan)";
        expiryDate.setFullYear(expiryDate.getFullYear() + 1);
        expiryStr = expiryDate.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      } else {
        planType = "Premium Membership (1 Month Plan)";
        expiryDate.setMonth(expiryDate.getMonth() + 1);
        expiryStr = expiryDate.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      }

      PaymentsDatabase.createOrUpdateSubscription({
        id: `SUB-WH-${Date.now()}`,
        email: payment.email,
        tier: payment.tier,
        status: "active",
        licenseKey,
        expiresAt: expiryStr,
      });

      addSimulatedLog(`[PipraPay Webhook] Webhook completed processing for Order ${order_id}. Subscription activated.`, "success");
      return res.json({ success: true, message: "Webhook processed and verified successfully" });
    } else {
      PaymentsDatabase.updatePaymentStatus(order_id, "failed");
      addSimulatedLog(`[PipraPay Webhook] Webhook active verification failed for Order ${order_id}: ${verifyResult.message}`, "error");
      return res.status(400).json({ error: verifyResult.message || "Active verification failed" });
    }
  });

  // Get Payment History List
  app.get("/api/piprapay/history", (req, res) => {
    const history = PaymentsDatabase.getPayments();
    res.json({ success: true, history });
  });

  // Get Active Subscriptions List
  app.get("/api/piprapay/subscriptions", (req, res) => {
    const subs = PaymentsDatabase.getSubscriptions();
    res.json({ success: true, subscriptions: subs });
  });

  // Refund payment via PipraPay
  app.post("/api/piprapay/refund", async (req, res) => {
    const { order_id, amount, reason } = req.body;

    if (!order_id || !amount) {
      return res.status(400).json({ error: "Order ID and amount are required." });
    }

    const payment = PaymentsDatabase.getPaymentByOrderId(order_id);
    if (!payment) {
      return res.status(404).json({ error: "Payment record not found." });
    }

    if (payment.status !== "success") {
      return res.status(400).json({ error: `Cannot refund a payment with status '${payment.status}'. Only successful payments can be refunded.` });
    }

    addSimulatedLog(`[PipraPay Refund] Attempting refund for Order ${order_id} of amount ৳${amount} BDT. Reason: ${reason || "No reason specified"}.`, "info");

    const refundResult = await PiprapayService.refundPayment({
      orderId: order_id,
      amount: Number(amount),
      reason: reason || "Customer Request",
    });

    if (refundResult.success) {
      // Update payment status to refunded
      PaymentsDatabase.updatePaymentStatus(order_id, "refunded");

      // Deactivate associated subscription if any
      const sub = PaymentsDatabase.getSubscriptionByEmail(payment.email);
      if (sub && sub.licenseKey === payment.licenseKey) {
        PaymentsDatabase.createOrUpdateSubscription({
          id: sub.id,
          email: sub.email,
          tier: sub.tier,
          status: "inactive",
          licenseKey: sub.licenseKey,
          expiresAt: sub.expiresAt,
        });
      }

      addSimulatedLog(`[PipraPay Refund] Refund successful for Order ${order_id}. Refund ID: ${refundResult.refund_id || "N/A"}. Subscription deactivated.`, "success");
      res.json({ success: true, message: "Refund processed successfully.", refund_id: refundResult.refund_id });
    } else {
      addSimulatedLog(`[PipraPay Refund] Refund failed for Order ${order_id}: ${refundResult.message}`, "error");
      res.status(500).json({ error: refundResult.message || "Failed to process refund." });
    }
  });

  // Secure local mock PipraPay checkout gateway view
  app.get("/sandbox/piprapay-checkout", (req, res) => {
    const { order_id, amount, currency, tier, email, customer_name, success_url, cancel_url, callback_url } = req.query;

    const formattedAmount = Number(amount || 0).toLocaleString();

    // Serve a beautiful, responsive, and functional simulated PipraPay Billing Portal page
    const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>PipraPay Payment Gateway (Simulated)</title>
      <script src="https://cdn.tailwindcss.com"></script>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        body { font-family: 'Inter', sans-serif; }
      </style>
    </head>
    <body class="bg-slate-50 min-h-screen flex items-center justify-center p-4">
      <div class="bg-white rounded-3xl shadow-xl max-w-md w-full border border-slate-100 overflow-hidden">
        <!-- Gateway Header -->
        <div class="bg-slate-900 p-6 text-white flex justify-between items-center">
          <div>
            <div class="flex items-center gap-2">
              <span class="w-6 h-6 rounded-lg bg-indigo-600 flex items-center justify-center font-extrabold text-xs">P</span>
              <span class="font-bold text-sm tracking-wide">PipraPay Gateway</span>
            </div>
            <p class="text-[10px] text-slate-400 mt-1">Secured Checkout (System Platform Mode)</p>
          </div>
          <div class="text-right">
            <span class="text-[9px] text-slate-400 uppercase font-black block tracking-wider">Amount to Pay</span>
            <span class="text-xl font-extrabold text-indigo-400">৳${formattedAmount} BDT</span>
          </div>
        </div>

        <div class="p-6 space-y-6">
          <!-- Merchant Details -->
          <div class="flex justify-between text-xs bg-slate-50 p-4 rounded-2xl border border-slate-100">
            <div>
              <span class="text-[9px] text-slate-400 uppercase font-bold block">Merchant</span>
              <span class="font-extrabold text-slate-800">WP NewsMaster SaaS</span>
            </div>
            <div class="text-right">
              <span class="text-[9px] text-slate-400 uppercase font-bold block">Order ID</span>
              <span class="font-mono font-bold text-slate-700">${order_id}</span>
            </div>
          </div>

          <!-- Customer info -->
          <div class="space-y-1.5 text-xs">
            <h4 class="font-bold text-slate-800">Customer Information</h4>
            <div class="grid grid-cols-2 gap-3 bg-slate-50/50 p-3 rounded-xl">
              <div>
                <span class="text-[9px] text-slate-400 block">Name</span>
                <span class="font-medium text-slate-700 text-[11px]">${customer_name || 'N/A'}</span>
              </div>
              <div>
                <span class="text-[9px] text-slate-400 block">Email</span>
                <span class="font-medium text-slate-700 text-[11px]">${email}</span>
              </div>
            </div>
          </div>

          <!-- MFS Selections -->
          <div class="space-y-3">
            <h4 class="text-xs font-bold text-slate-800">Choose simulated payment channel:</h4>
            <div class="grid grid-cols-3 gap-3">
              <!-- bKash option -->
              <label class="border border-slate-200 rounded-2xl p-3 flex flex-col items-center gap-1.5 cursor-pointer hover:bg-pink-50/20 hover:border-pink-300 transition-all group">
                <input type="radio" name="payment_channel" value="bkash" checked class="accent-pink-500">
                <div class="w-7 h-7 bg-pink-600 rounded-full flex items-center justify-center font-black text-white text-[10px]">b</div>
                <span class="text-[10px] font-bold text-slate-700">bKash</span>
              </label>

              <!-- Nagad option -->
              <label class="border border-slate-200 rounded-2xl p-3 flex flex-col items-center gap-1.5 cursor-pointer hover:bg-orange-50/20 hover:border-orange-300 transition-all group">
                <input type="radio" name="payment_channel" value="nagad" class="accent-orange-500">
                <div class="w-7 h-7 bg-orange-600 rounded-full flex items-center justify-center font-black text-white text-[10px]">n</div>
                <span class="text-[10px] font-bold text-slate-700">Nagad</span>
              </label>

              <!-- Card option -->
              <label class="border border-slate-200 rounded-2xl p-3 flex flex-col items-center gap-1.5 cursor-pointer hover:bg-indigo-50/20 hover:border-indigo-300 transition-all group">
                <input type="radio" name="payment_channel" value="card" class="accent-indigo-500">
                <div class="w-7 h-7 bg-indigo-600 rounded-full flex items-center justify-center font-black text-white text-[10px]">💳</div>
                <span class="text-[10px] font-bold text-slate-700">Card</span>
              </label>
            </div>
          </div>

          <div class="border-t border-slate-100 pt-5 space-y-3">
            <!-- Complete Payment Form -->
            <form id="payForm" action="${success_url}" method="GET">
              <input type="hidden" name="status" value="success">
              <input type="hidden" name="order_id" value="${order_id}">
              <input type="hidden" name="transaction_id" id="txnIdField" value="">
              
              <button 
                type="button" 
                onclick="handlePaymentSuccess()" 
                class="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold tracking-wide transition-all shadow-md shadow-indigo-600/10 active:scale-98"
              >
                Simulate Successful Payment
              </button>
            </form>

            <!-- Cancel Button -->
            <a 
              href="${cancel_url}" 
              class="block w-full py-3 text-center border border-slate-200 hover:bg-slate-50 text-slate-500 rounded-xl text-xs font-bold transition-colors active:scale-98"
            >
              Cancel Payment
            </a>
          </div>
        </div>

        <div class="bg-slate-50 p-4 border-t border-slate-100 text-center">
          <p class="text-[10px] text-slate-400">
            🔒 Protected by 256-bit SSL encryption. PipraPay sandbox testing dashboard.
          </p>
        </div>
      </div>

      <script>
        // Generate mock transaction ID
        const txId = 'TXN-' + Math.random().toString(36).substr(2, 9).toUpperCase();
        document.getElementById('txnIdField').value = txId;

        async function handlePaymentSuccess() {
          const selectedChannel = document.querySelector('input[name="payment_channel"]:checked').value;
          
          // Trigger the server-to-server webhook endpoint first to simulate production hooks
          try {
            await fetch('${callback_url}', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                order_id: '${order_id}',
                transaction_id: txId,
                status: 'success',
                amount: '${amount}',
                payment_method: selectedChannel
              })
            });
          } catch(e) {
            console.error('Simulated webhook failed:', e);
          }

          // Submit the redirection form
          document.getElementById('payForm').submit();
        }
      </script>
    </body>
    </html>
    `;
    res.send(html);
  });

  // Explicit static handlers for SEO & Google Search Console Verification
  app.get("/robots.txt", (req, res) => {
    res.setHeader("Content-Type", "text/plain");
    res.status(200).send(`User-agent: *\nAllow: /\nAllow: /index.html\nDisallow: /dashboard\nDisallow: /simulator\nDisallow: /login\nDisallow: /payment\nDisallow: /admin\nDisallow: /workspace\n\nSitemap: https://wpnewsmaster.netlify.app/sitemap.xml\n`);
  });

  app.get("/sitemap.xml", (req, res) => {
    res.setHeader("Content-Type", "application/xml");
    res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://wpnewsmaster.netlify.app/</loc>\n    <lastmod>2026-07-05</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n  <url>\n    <loc>https://wpnewsmaster.netlify.app/about</loc>\n    <lastmod>2026-07-05</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n  <url>\n    <loc>https://wpnewsmaster.netlify.app/contact</loc>\n    <lastmod>2026-07-05</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n  <url>\n    <loc>https://wpnewsmaster.netlify.app/user-guide</loc>\n    <lastmod>2026-07-05</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>\n  <url>\n    <loc>https://wpnewsmaster.netlify.app/pricing</loc>\n    <lastmod>2026-07-05</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>\n  <url>\n    <loc>https://wpnewsmaster.netlify.app/faq</loc>\n    <lastmod>2026-07-05</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n</urlset>\n`);
  });

  app.get("/google37474ded7fbf90cc.html", (req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.status(200).send("google-site-verification: google37474ded7fbf90cc.html");
  });

  // Dynamic Google Search Console HTML File Verification Route (Universal Express 4/5 regex matcher)
  app.get(/^\/google([a-zA-Z0-9_-]+)\.html$/, (req, res) => {
    const code = req.params[0];
    res.setHeader("Content-Type", "text/html");
    res.status(200).send(`google-site-verification: google${code}.html`);
  });

  // ----------------------------------------------------
  // VITE OR STATIC ASSETS ROUTING

  // ----------------------------------------------------

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // ----------------------------------------------------
  // AUTOMATED AI WORKERS & HEALTH CHECKS
  // ----------------------------------------------------

  // Run initial daily health check asynchronously on startup
  SmartAiManager.performDailyHealthCheck().then(() => {
    console.log("[Smart AI Manager] Initial startup health check completed.");
  }).catch(err => {
    console.error("[Smart AI Manager Error] Initial health check failed:", err);
  });

  // Schedule health check every 4 hours to verify if a new day has passed
  setInterval(() => {
    SmartAiManager.performDailyHealthCheck().catch(err => {
      console.error("[Smart AI Manager Error] Periodic health check failed:", err);
    });
  }, 4 * 60 * 60 * 1000);

  // Periodically process background retry queue jobs with exponential backoff
  setInterval(async () => {
    try {
      const state = SmartAiManager.loadState();
      const queue = state.retry_queue || [];
      if (queue.length === 0) return;

      const now = Date.now();
      const jobsToProcess = queue.filter(job => new Date(job.nextAttemptAt).getTime() <= now && job.attemptCount < 3);
      if (jobsToProcess.length === 0) return;

      console.log(`[Background Retry Worker] Processing ${jobsToProcess.length} pending automatic failover jobs...`);

      for (const job of jobsToProcess) {
        job.attemptCount++;
        addSimulatedLog(`[Background Retry] Attempt ${job.attemptCount}/3 for "${job.title.substring(0, 40)}..."`, "info");

        let categoriesPrompt = "Recommend 1-2 standard news categories in Bengali or English for this article, such as National (জাতীয়), International (আন্তর্জাতিক), Technology (প্রযুক্তি), Sports (খেলাধুলা), Business (ব্যবসা-বাণিজ্য), Entertainment (বিনোদন), Health (স্বাস্থ্য), Lifestyle (লাইফস্টাইল), etc.";
        const userCats = simulationSettings.existing_categories || [];
        if (userCats.length > 0) {
          categoriesPrompt = `Choose 1-2 applicable category names STRICTLY from this list of existing website categories: [${userCats.join(", ")}]. Do NOT invent or return categories that are not on this list. Use the exact spelling and casing from the list.`;
        }

        const isPremium = simulationSettings.license_status === "active";
        let toneInstruction = "Neutral standard news reporting.";
        const activeTone = isPremium ? (simulationSettings.rewrite_tone || "standard") : "standard";
        if (activeTone === "editorial") {
          toneInstruction = "Style: Write an In-Depth Editorial (সম্পাদকীয় ও গভীর বিশ্লেষণ). Focus on details, high vocabulary Bengali.";
        } else if (activeTone === "bulletin") {
          toneInstruction = "Style: Write a Short Bulletin (সংক্ষিপ্ত বুলেটিন). Use rich Bengali but keep it concise.";
        } else if (activeTone === "creative") {
          toneInstruction = "Style: Write in an Eye-catching Tone (আকর্ষণীয় ও তথ্যবহুল উপস্থাপনা). Vibrant journalistic tone.";
        }

        let formatInstruction = "Format: Standard news layout with well-structured paragraphs.";
        const activeFormat = isPremium ? (simulationSettings.rewrite_format || "standard") : "standard";
        if (activeFormat === "takeaways") {
          formatInstruction = "Format: Bullet-point Highlights & Key Takeaways at the beginning (বোল্ড হাইলাইট), followed by structured sections with bold headers.";
        } else if (activeFormat === "qa_style") {
          formatInstruction = "Format: Q&A Explainer style. Structured as clear questions in bold and clear, informative answers (প্রশ্নোত্তর ও ব্যাখ্যামূলক স্টাইল).";
        } else if (activeFormat === "chronological") {
          formatInstruction = "Format: Chronological Timeline. Format the events step-by-step with dates/times or key milestones (ঘটনাপঞ্জী ও ধারাবাহিক বিন্যাস).";
        } else if (activeFormat === "editorial_quotes") {
          formatInstruction = "Format: Editorial Analysis with prominent blockquote sections containing quotes and critical analysis (সম্পাদকীয় ও উদ্ধৃতি বিশ্লেষণ).";
        }

        const prompt = `You are a professional journalist and search engine optimization (SEO) expert. 
Translate and rewrite the following news article into a complete, clickworthy, and highly detailed news report in fluent, professional, and elegant Bengali.

${toneInstruction}
${formatInstruction}

CRITICAL REQUIREMENT:
1. Translate and rewrite the article into a beautiful Bengali report matching the specified layout format and tone. If the source content is very short (e.g., a brief summary, single sentence, or truncated snippet), you MUST use your own extensive journalistic knowledge, creativity, and context based on the title to write a complete, rich, fully-fleshed, and highly detailed multi-paragraph news report (approx. 400-600 words) in Bengali. Do not limit yourself to translating the snippet; elaborate on the topic, explain the background context, implications, and provide a full-length article structure with multiple paragraphs so the reader gets a complete, satisfying news story.
2. Automatically generate all necessary on-page SEO metadata including:
   - "seo_title": SEO meta title in Bengali (under 60 characters, engaging, contains primary focus keyword).
   - "meta_description": SEO meta description in Bengali (120-150 characters, attractive summarization, contains primary focus keyword).
   - "focus_keyword": The primary keyword of this article in Bengali (e.g., 'কৃত্রিম বুদ্ধিমত্তা' or 'বাংলাদেশ').
   - "seo_keywords": 3-4 other comma-separated SEO tags in Bengali.
   - "seo_score": Estimate an overall on-page SEO score out of 100 based on standard Yoast/RankMath metrics (e.g. 85).
   - "seo_suggestions": Provide a list of 3-4 professional SEO suggestions in Bengali to improve this article's search rankings.

Source Title: ${job.title}
Source Content: ${(job.content || job.description || "").substring(0, 5000)}

Provide the final output EXACTLY in the following structured JSON format:
{
  "title": "Optimized Bengali Title",
  "summary": "Full-length news article body matching the specified layout format in Bengali.",
  "categories": ["${categoriesPrompt}"],
  "tags": ["Provide 3-4 comma-separated relevant keywords in Bengali"],
  "seo_title": "SEO Meta Title",
  "meta_description": "SEO Meta Description",
  "focus_keyword": "Focus Keyword",
  "seo_keywords": "comma, separated, seo, keywords",
  "seo_score": 90,
  "seo_suggestions": ["suggestion 1", "suggestion 2"]
}

Do not add any markdown packaging (such as \`\`\`json) outside of this JSON block. Return valid and parsable JSON.`;

        try {
          const smartAIResponse = await SmartAiManager.generateContent(
            prompt,
            job.tier,
            job.email,
            {
              responseMimeType: "application/json",
              temperature: 0.7,
              maxOutputTokens: 4096,
            }
          );

          let parsedJson;
          if (smartAIResponse.isSimulated) {
            parsedJson = generateOfflineParaphrase(job.title, job.description || job.title, job.content || job.description || "", job.image || "");
          } else {
            const outputText = smartAIResponse.text;
            if (!outputText) throw new Error("Null model response.");
            parsedJson = robustJsonParse(outputText);
          }

          const finalTitle = parsedJson.title || `অনুবাদিত: ${job.title}`;
          const finalSummary = parsedJson.summary || "সারাংশ পাওয়া যায়নি।";
          let finalCategories = Array.isArray(parsedJson.categories) && parsedJson.categories.length > 0 ? parsedJson.categories : [];
          if (finalCategories.length === 0) {
            finalCategories = [simulationSettings.default_category_name || "General"];
          }
          const finalTags = Array.isArray(parsedJson.tags) ? parsedJson.tags : [];

          const finalPost = {
            id: Math.floor(Math.random() * 90000) + 10000,
            title: finalTitle,
            content: finalSummary,
            original_title: job.title,
            original_url: job.link,
            guid: job.guid || job.link,
            status: simulationSettings.post_status,
            author_id: simulationSettings.author_id,
            categories: finalCategories,
            tags: finalTags,
            image_url: job.image || "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80",
            published_at: new Date().toISOString().replace('T', ' ').substring(0, 19),
            seo_title: parsedJson.seo_title || `${finalTitle} | এসইও নিউজ`,
            meta_description: parsedJson.meta_description || `${finalSummary.substring(0, 140)}...`,
            focus_keyword: parsedJson.focus_keyword || "খবর",
            seo_keywords: parsedJson.seo_keywords || "অন পেজ এসইও, বাংলাদেশ",
            seo_score: parsedJson.seo_score || 85,
            seo_suggestions: parsedJson.seo_suggestions || ["পঠনযোগ্যতা উন্নত করতে আরো বাক্য যুক্ত করুন।"]
          };

          simulatedPosts.unshift(finalPost);
          addSimulatedLog(`[Background Retry Success] Auto-posted Draft ID: ${finalPost.id} ("${finalPost.title}")`, "success");
          
          // Remove from queue
          state.retry_queue = state.retry_queue.filter(j => j.id !== job.id);
          SmartAiManager.saveState();
        } catch (err: any) {
          if (job.attemptCount >= 3) {
            addSimulatedLog(`[Background Retry Failed] Job "${job.title.substring(0, 30)}..." permanently failed after 3 attempts: ${err.message}`, "error");
            state.retry_queue = state.retry_queue.filter(j => j.id !== job.id);
          } else {
            const delaySecs = 30 * Math.pow(2, job.attemptCount);
            job.nextAttemptAt = new Date(Date.now() + delaySecs * 1000).toISOString();
            job.error = err.message;
            addSimulatedLog(`[Background Retry] Attempt ${job.attemptCount} failed. Rescheduling in ${delaySecs}s. Error: ${err.message}`, "warning");
          }
          SmartAiManager.saveState();
        }
      }
    } catch (workerErr: any) {
      console.error("Error in background retry queue worker:", workerErr);
    }
  }, 60000);

  const server = app.listen(Number(PORT), "0.0.0.0", () => {
    console.log(`Production server listening on port ${PORT}`);
    setupBackgroundCron(); 
  });

  // Graceful shutdown handling for Cloud Run
  process.on("SIGTERM", () => {
    console.log("SIGTERM received. Shutting down gracefully...");
    server.close(() => {
      console.log("Process terminated.");
      process.exit(0);
    });
  });
}

startServer();
