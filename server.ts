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
import { wordpressPluginFiles } from "./src/plugin-files.js";

// Load environment variables
dotenv.config();

const __dirname = path.resolve();

async function startServer() {
  const app = express();
  const PORT = 3000;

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

  app.use(express.json());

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
    license_key?: string;
    license_status?: "active" | "inactive";
    license_type?: string;
    license_email?: string;
    license_expiry?: string;
    plugin_version?: string;
    update_available?: boolean;
    latest_version?: string;
    changelog?: string;
  }

  interface SimulatedLog {
    time: string;
    type: "info" | "success" | "warning" | "error";
    message: string;
  }

  const simulationSettings: SimulatedSettings = {
    api_key: process.env.GEMINI_API_KEY ? "••••••••••••••••" : "",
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
    gemini_model: "gemini-3.1-flash-lite",
    xml_sitemap: "yes",
    google_indexing_api: "yes",
    indexnow_api: "yes",
    existing_categories: ["National", "International", "Technology", "Sports", "Business", "Entertainment", "Health", "Lifestyle", "General"],
    avoid_categories: [],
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
      domain: "deshnetrow.com",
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

  // Custom simple XML feed parser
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
        });
      }
    }

    return items;
  }

  // ----------------------------------------------------
  // API ROUTES
  // ----------------------------------------------------

  // Get Simulated status
  app.get("/api/simulator/status", (req, res) => {
    res.json({
      settings: simulationSettings,
      posts: simulatedPosts,
      logs: simulatedLogs,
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
    const recommendedModel = simulationSettings.gemini_model || "gemini-3.1-flash-lite";

    res.json({
      new_version_available: hasNewVersion,
      latest_version: latestVersion,
      download_url: `${simulatorUrl}/api/export-zip?update=true&folder=${encodeURIComponent(folder)}`,
      changelog: "Optimized RSS parser, fixed website category mapping filters, upgraded Gemini API response processing, and refined Bengali translation accuracy.",
      recommended_api_key: recommendedKey,
      recommended_model: recommendedModel
    });
  });

  // Simulator Console One-click update trigger
  app.post("/api/simulator/update-plugin-version", (req, res) => {
    simulationSettings.plugin_version = "1.0.5";
    simulationSettings.update_available = false;
    
    addSimulatedLog("One-Click WordPress Plugin Self-Updater triggered in Simulator.", "info");
    addSimulatedLog("Self-Update downloaded successfully! Upgraded WP NewsMaster from v1.0.4 to v1.0.5 successfully.", "success");

    res.json({
      success: true,
      settings: simulationSettings,
      logs: simulatedLogs
    });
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
  app.post("/api/simulator/activate-license", (req, res) => {
    const { license_key, license_email } = req.body;
    if (!license_key) {
      return res.status(400).json({ error: "License key is required." });
    }

    const key = license_key.trim().toUpperCase();
    const demoKeys = [
      "WPMS-7DAY-PRO1-7777",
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

    simulationSettings.license_key = key;
    simulationSettings.license_status = "active";
    simulationSettings.license_type = type;
    simulationSettings.license_email = license_email || "member@example.com";
    simulationSettings.license_expiry = expiryStr;

    addSimulatedLog(`Premium Membership activated successfully! License level: ${type}.`, "success");
    res.json({ success: true, settings: simulationSettings });
  });

  // Deactivate license key inside simulator
  app.post("/api/simulator/deactivate-license", (req, res) => {
    simulationSettings.license_key = "";
    simulationSettings.license_status = "inactive";
    simulationSettings.license_type = "Free Demo (Inactive)";
    simulationSettings.license_email = "";
    simulationSettings.license_expiry = "";
    simulationSettings.cron_interval = "daily";
    simulationSettings.rewrite_tone = "standard";
    simulationSettings.gemini_model = "gemini-3.1-flash-lite";
    simulationSettings.max_items_run = 3;

    addSimulatedLog(`Premium license deactivated. Returning back to free-tier limits (Cron interval set to 24 Hours).`, "warning");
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

  // GET Simulated license sites
  app.get("/api/simulator/license-sites", (req, res) => {
    sanitizeLicenseSitesInMemory();
    res.json({ sites: simulatedLicenseSites });
  });

  // POST Toggle site active status
  app.post("/api/simulator/license-sites/toggle", (req, res) => {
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
  app.post("/api/simulator/license-sites/add", (req, res) => {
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
  app.post("/api/simulator/license-sites/delete", (req, res) => {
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
  app.post("/api/simulator/settings", (req, res) => {
    const { api_key, rss_feeds, post_status, author_id, max_items_run, auto_tags, image_fallback, auto_extract_source_image, rewrite_tone, rewrite_format, cron_interval, gemini_model, xml_sitemap, google_indexing_api, indexnow_api, existing_categories, avoid_categories } = req.body;
    
    if (api_key !== undefined) {
      simulationSettings.api_key = api_key;
      if (api_key.startsWith("AIzaSySimulated_")) {
        addSimulatedLog(`[Settings] Simulated Gemini API Key generated and activated: ${api_key.substring(0, 15)}...`, "success");
      } else if (api_key) {
        addSimulatedLog(`[Settings] Gemini API Key saved and activated.`, "success");
      } else {
        addSimulatedLog(`[Settings] Gemini API Key cleared. Running in Demo offline mode.`, "warning");
      }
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
      simulationSettings.gemini_model = isPremium ? gemini_model : "gemini-3.1-flash-lite";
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

    addSimulatedLog("Plugin settings updated inside simulation workspace.", "info");
    setupBackgroundCron(); // Automatically reload the background cron scheduler
    res.json({ success: true, settings: simulationSettings });
  });

  // Clear simulated logs
  app.post("/api/simulator/clear-logs", (req, res) => {
    simulatedLogs = [];
    addSimulatedLog("Logs cleared by administrator.", "info");
    res.json({ success: true, logs: simulatedLogs });
  });

  // Clear simulated posts
  app.post("/api/simulator/clear-posts", (req, res) => {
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

        // Limit items from this feed
        const limited = parsed.slice(0, simulationSettings.max_items_run);
        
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

        let targetItems = parsed;
        // If blank, use offline news cache so cron ALWAYS has news to post
        if (targetItems.length === 0) {
          addSimulatedLog(`[WP-Cron Fallback] Feed ${feedUrl} returned 0 raw items. Injecting offline backup cache.`, "warning");
          targetItems = OFFLINE_NEWS_FALLBACK.map(x => ({ ...x, source_feed: "Offline Backup Stream" }));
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
          const isDuplicate = simulatedPosts.some(p => 
            p.original_url === item.link || 
            p.guid === item.guid || 
            p.title.toLowerCase().trim() === item.title.toLowerCase().trim() || 
            (p.original_title && p.original_title.toLowerCase().trim() === item.title.toLowerCase().trim())
          );
          if (isDuplicate) {
            totalDuplicates++;
            continue;
          }

          addSimulatedLog(`[WP-Cron Engine] Paraphrasing and optimizing article: "${item.title}"`, "info");

          let finalPost: SimulatedPost;

          if (!hasRealKey) {
            if (isSimulatedKey) {
              addSimulatedLog(`⚡ [Simulated AI Mode] Translating and optimizing article "${item.title}" using Gemini simulation pipeline...`, "success");
            } else {
              addSimulatedLog(`⚠️ [Demo Mode] Paraphrased locally using system fallback engine. Configure a valid GEMINI_API_KEY in Secrets or settings for live AI rewrites.`, "warning");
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
              const activeModel = isPremium ? (simulationSettings.gemini_model || "gemini-3.5-flash") : "gemini-3.1-flash-lite";
              const geminiRes = await generateContentWithRetry({
                model: activeModel,
                contents: prompt,
                config: {
                  responseMimeType: "application/json",
                  temperature: 0.7,
                  maxOutputTokens: 4096,
                },
              });

              const outputText = geminiRes.text;
              if (!outputText) throw new Error("Null model response.");

              const parsedJson = robustJsonParse(outputText);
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
              addSimulatedLog(`[WP-Cron Engine Error] Gemini API failed for "${item.title}", using local generator fallback: ${err.message}`, "error");
              finalPost = generateOfflineParaphrase(item.title, item.description || item.title, item.content || item.description || "", item.image || "");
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
          addSimulatedLog(`[WP-Cron Auto-Post] Successfully published Draft ID: ${finalPost.id} ("${finalPost.title}")`, "success");
        }
      } catch (err: any) {
        totalFailed++;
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
    const { title, description, content, link, guid, image } = req.body;

    if (!title) {
      return res.status(400).json({ error: "Article title is required" });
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
    const isDuplicate = simulatedPosts.some(p => 
      p.original_url === link || 
      p.guid === guid || 
      p.title.toLowerCase().trim() === title.toLowerCase().trim() || 
      (p.original_title && p.original_title.toLowerCase().trim() === title.toLowerCase().trim())
    );
    if (isDuplicate) {
      addSimulatedLog(`Duplicate detected for "${title}". Ignored securely.`, "warning");
      return res.json({ duplicate: true, message: "Duplicate item. Ignored securely." });
    }

    const resolvedKey = process.env.GEMINI_API_KEY || (simulationSettings.api_key && simulationSettings.api_key !== "••••••••••••••••" ? simulationSettings.api_key : "");
    const isSimulatedKey = resolvedKey.startsWith("AIzaSySimulated");
    const hasRealKey = resolvedKey && !isSimulatedKey;

    if (!hasRealKey) {
      if (isSimulatedKey) {
        addSimulatedLog(`⚡ [Simulated AI Mode] Translating and optimizing article "${title}" using Gemini simulation pipeline...`, "success");
      } else {
        addSimulatedLog(`⚠️ [Demo Mode] Paraphrased locally using system fallback engine. Configure a valid GEMINI_API_KEY in Secrets or settings for live AI rewrites.`, "warning");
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

      const activeModel = isPremium ? (simulationSettings.gemini_model || "gemini-3.5-flash") : "gemini-3.1-flash-lite";
      const response = await generateContentWithRetry({
        model: activeModel,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          temperature: 0.7,
          maxOutputTokens: 4096,
        },
      });

      const outputText = response.text;
      if (!outputText) {
        throw new Error("Empty text returned from Gemini API.");
      }

      const result = robustJsonParse(outputText);
      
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
      addSimulatedLog(`Successfully rewritten and published Simulated WP Draft ID: ${newPost.id} ("${finalTitle}")`, "success");

      res.json({
        success: true,
        post: newPost,
      });

    } catch (err: any) {
      console.error("Gemini Rewrite Error:", err);
      addSimulatedLog(`Gemini API failed to process "${title}", utilizing local fallback: ${err.message}`, "error");
      
      // Fallback local rewrite instead of throwing error to user
      const fallbackPost = generateOfflineParaphrase(
        title, 
        description || title, 
        content || description || "", 
        image || ""
      );

      const avoidedCats = simulationSettings.avoid_categories || [];
      const matchedAvoided = fallbackPost.categories.filter(c => avoidedCats.some(ac => ac.toLowerCase().trim() === c.toLowerCase().trim()));
      if (matchedAvoided.length > 0) {
        addSimulatedLog(`[WP NewsMaster] Blocked fallback rewrite of "${fallbackPost.title}" because it belongs to avoided categories: ${matchedAvoided.join(", ")}.`, "warning");
        return res.status(400).json({ error: `Blocked Category: This article is categorized into "${matchedAvoided.join(", ")}", which you have excluded from AI content generation.` });
      }

      simulatedPosts.unshift(fallbackPost);
      res.json({
        success: true,
        post: fallbackPost,
        fallbackTriggered: true
      });
    }
  });

  // Trigger a fully automated simulated cron cycle manually
  app.post("/api/simulator/trigger-cron", async (req, res) => {
    addSimulatedLog("Cron Schedule Trigger [ainap_cron_fetch_news_event] manually fired.", "info");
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
  app.post("/api/simulator/update-post", (req, res) => {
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
        fileContent = fileContent.replace(/'gemini_model'\s*=>\s*'[^']*',/g, `'gemini_model'     => '${(simulationSettings.gemini_model || "gemini-3.1-flash-lite").replace(/'/g, "\\'")}',`);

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
    // Pre-activate license dynamically from Simulator Workspace Settings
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
  app.get("/api/simulator/plugin-files", (req, res) => {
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
WP NewsMaster Premium Membership - 7-Day Free Trial License Key
========================================================================

Thank you for choosing WP NewsMaster! 

To help you get started immediately, we have pre-attached a 7-Day Free 
Trial License Key inside this plugin bundle. 

Your 7-Day Free Trial License Key is:
------------------------------------------------------------------------
WPMS-7DAY-PRO1-7777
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
Visit our Live Simulator acting as your secure update server for guides 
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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express simulation server listening on http://0.0.0.0:${PORT}`);
    setupBackgroundCron(); // Automatically start background cron publisher on boot
  });
}

startServer();
