import fs from "fs";
import path from "path";
import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";

export interface AIKeyHealth {
  key: string;
  status: "available" | "unavailable";
  consecutiveFailures: number;
  nextAvailableAt?: string;
  backoffLevel: number; // index in exponential backoff levels
}

export interface AIModelHealth {
  model: string;
  successRate: number;
  avgLatency: number;
  healthScore: number;
  requestsToday: number;
  successCountToday: number;
  errorCountToday: number;
  count429Today: number;
  lastTested?: string;
}

export interface RetryJob {
  id: string;
  title: string;
  description?: string;
  content?: string;
  link: string;
  guid?: string;
  image?: string;
  attemptCount: number;
  nextAttemptAt: string;
  error?: string;
  tier: string;
  email: string;
}

export interface SmartAIState {
  api_keys: string[];
  auto_select_model: boolean;
  selected_model: string;
  freshness_window_hours: number; // 6, 12, 24, 48, 72, 168 (7 days)
  recommended_model: string;
  last_health_check?: string;
  keys_health: { [key: string]: Omit<AIKeyHealth, "key"> };
  models_health: { [model: string]: AIModelHealth };
  retry_queue: RetryJob[];
  requests_today: number;
  success_rate: number;
  today_errors: number;
  count_429: number;
  last_successful_gen?: string;
}

const DB_DIR = path.resolve("./data");
const STATE_FILE = path.join(DB_DIR, "smart_ai_state.json");

const BACKOFF_TIMES = [30, 60, 120, 300, 900, 3600]; // in seconds (30s, 60s, 120s, 5m, 15m, 1h)

const PRODUCTION_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-1.5-pro",
];

const MODEL_DESCRIPTIONS: { [model: string]: { name: string; desc: string; badge: string } } = {
  "gemini-2.5-flash": {
    name: "⭐ Gemini 2.5 Flash",
    desc: "Best overall performance. Recommended for most websites.",
    badge: "Recommended",
  },
  "gemini-2.0-flash": {
    name: "⚡ Gemini 2.0 Flash",
    desc: "Fastest generation.",
    badge: "Fast",
  },
  "gemini-1.5-flash": {
    name: "🛡 Gemini 1.5 Flash",
    desc: "Most stable for Free API users.",
    badge: "Stable",
  },
  "gemini-1.5-pro": {
    name: "🧠 Gemini 1.5 Pro",
    desc: "Best for long and complex articles.",
    badge: "Advanced",
  },
};

function ensureDirExists() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
}

export class SmartAiManager {
  private static state: SmartAIState | null = null;

  static loadState(): SmartAIState {
    if (this.state) return this.state;

    ensureDirExists();
    if (fs.existsSync(STATE_FILE)) {
      try {
        const content = fs.readFileSync(STATE_FILE, "utf-8");
        this.state = JSON.parse(content);
        
        // Migrate/fill in default values if they are missing
        if (!this.state!.api_keys) this.state!.api_keys = [];
        if (this.state!.auto_select_model === undefined) this.state!.auto_select_model = true;
        if (!this.state!.selected_model) this.state!.selected_model = "gemini-2.5-flash";
        if (!this.state!.freshness_window_hours) this.state!.freshness_window_hours = 24;
        if (!this.state!.recommended_model) this.state!.recommended_model = "gemini-2.5-flash";
        if (!this.state!.keys_health) this.state!.keys_health = {};
        if (!this.state!.models_health) this.state!.models_health = {};
        if (!this.state!.retry_queue) this.state!.retry_queue = [];
        if (this.state!.requests_today === undefined) this.state!.requests_today = 0;
        if (this.state!.success_rate === undefined) this.state!.success_rate = 100;
        if (this.state!.today_errors === undefined) this.state!.today_errors = 0;
        if (this.state!.count_429 === undefined) this.state!.count_429 = 0;
        
        // Ensure all production models are present in models_health
        this.initializeModelsHealth();
        
        return this.state!;
      } catch (e) {
        console.error("Error loading smart AI manager state, recreating:", e);
      }
    }

    // Default state
    const defaultState: SmartAIState = {
      api_keys: [],
      auto_select_model: true,
      selected_model: "gemini-2.5-flash",
      freshness_window_hours: 24,
      recommended_model: "gemini-2.5-flash",
      keys_health: {},
      models_health: {},
      retry_queue: [],
      requests_today: 0,
      success_rate: 100,
      today_errors: 0,
      count_429: 0,
    };

    this.state = defaultState;
    this.initializeModelsHealth();
    this.saveState();
    return this.state;
  }

  private static initializeModelsHealth() {
    if (!this.state) return;
    if (!this.state.models_health) this.state.models_health = {};
    
    PRODUCTION_MODELS.forEach((model) => {
      if (!this.state!.models_health[model]) {
        this.state!.models_health[model] = {
          model,
          successRate: 100,
          avgLatency: 800,
          healthScore: 100,
          requestsToday: 0,
          successCountToday: 0,
          errorCountToday: 0,
          count429Today: 0,
        };
      }
    });
  }

  static saveState(): void {
    if (!this.state) return;
    try {
      ensureDirExists();
      fs.writeFileSync(STATE_FILE, JSON.stringify(this.state, null, 2));
    } catch (e) {
      console.error("Error saving smart AI manager state:", e);
    }
  }

  // Get active list of all keys including the system environment key
  static getAllKeys(): string[] {
    const state = this.loadState();
    const systemKey = process.env.GEMINI_API_KEY || "";
    const userKeys = state.api_keys || [];
    
    const all = new Set<string>();
    if (systemKey) all.add(systemKey);
    userKeys.forEach(k => {
      if (k && k !== "••••••••••••••••" && !k.startsWith("AIzaSySimulated")) {
        all.add(k);
      }
    });
    
    return Array.from(all);
  }

  // Return descriptions and health info for settings view
  static getModelStatusList() {
    const state = this.loadState();
    return PRODUCTION_MODELS.map(model => {
      const health = state.models_health[model];
      const desc = MODEL_DESCRIPTIONS[model] || { name: model, desc: "Gemini Model", badge: "Production" };
      return {
        id: model,
        ...desc,
        successRate: health?.successRate ?? 100,
        healthScore: health?.healthScore ?? 100,
        avgLatency: health?.avgLatency ?? 800,
        isRecommended: state.recommended_model === model,
      };
    });
  }

  // Get next available key
  static getAvailableKey(): string | null {
    const keys = this.getAllKeys();
    if (keys.length === 0) return null;

    const state = this.loadState();
    const now = Date.now();

    // Check availability, reset unavailable keys if backoff expired
    for (const key of keys) {
      const health = state.keys_health[key];
      if (!health) {
        // Unseen key, initialize as available
        state.keys_health[key] = {
          status: "available",
          consecutiveFailures: 0,
          backoffLevel: 0,
        };
        this.saveState();
        return key;
      }

      if (health.status === "available") {
        return key;
      }

      if (health.nextAvailableAt) {
        const nextTime = new Date(health.nextAvailableAt).getTime();
        if (now >= nextTime) {
          // Backoff completed, restore key
          health.status = "available";
          health.consecutiveFailures = 0;
          this.saveState();
          return key;
        }
      }
    }

    // No completely available keys, fallback to oldest nextAvailable key
    let oldestKey: string | null = null;
    let minTime = Infinity;

    for (const key of keys) {
      const health = state.keys_health[key];
      if (health && health.nextAvailableAt) {
        const nextTime = new Date(health.nextAvailableAt).getTime();
        if (nextTime < minTime) {
          minTime = nextTime;
          oldestKey = key;
        }
      }
    }

    return oldestKey || keys[0] || null;
  }

  // Get active model based on settings and health scores
  static getActiveModel(): string {
    const state = this.loadState();
    if (!state.auto_select_model) {
      return state.selected_model || "gemini-2.5-flash";
    }

    // Dynamic auto-selection: find the model with the highest healthScore
    let bestModel = "gemini-2.5-flash";
    let highestScore = -1;

    PRODUCTION_MODELS.forEach(model => {
      const health = state.models_health[model];
      const score = health ? health.healthScore : 100;
      if (score > highestScore) {
        highestScore = score;
        bestModel = model;
      }
    });

    return bestModel;
  }

  // Map simulated model names to real supported model IDs
  static getRealModelName(model: string): string {
    const m = model.toLowerCase();
    if (m.includes("2.5") || m.includes("gemini-2.5-flash")) return "gemini-2.5-flash";
    if (m.includes("2.0") || m.includes("gemini-2.0-flash")) return "gemini-3.5-flash"; // Fallback to 3.5 flash to avoid 2.0 quota issues
    if (m.includes("pro") || m.includes("gemini-1.5-pro")) return "gemini-3.1-pro-preview"; // Map 1.5-pro to 3.1-pro-preview to avoid 404
    if (m.includes("lite") || m.includes("3.1-flash-lite") || m.includes("1.5-flash") || m.includes("gemini-1.5-flash")) return "gemini-3.1-flash-lite"; // Map 1.5-flash to 3.1-flash-lite to avoid 404
    return "gemini-2.5-flash"; // Default stable fallback
  }

  // Report model and key results
  static reportOutcome(
    model: string,
    key: string,
    success: boolean,
    latency: number,
    errorMsg?: string
  ): void {
    const state = this.loadState();
    const nowStr = new Date().toISOString();

    // 1. Update general stats
    state.requests_today++;
    if (success) {
      state.last_successful_gen = nowStr;
    } else {
      state.today_errors++;
      if (errorMsg && (errorMsg.includes("429") || errorMsg.toLowerCase().includes("quota") || errorMsg.toLowerCase().includes("rate limit") || errorMsg.toLowerCase().includes("too many requests"))) {
        state.count_429++;
      }
    }
    
    // Recalculate success rate today
    const totalToday = state.requests_today;
    const failuresToday = state.today_errors;
    state.success_rate = totalToday > 0 ? Math.round(((totalToday - failuresToday) / totalToday) * 100) : 100;

    // 2. Update model health stats
    const mHealth = state.models_health[model];
    if (mHealth) {
      mHealth.requestsToday++;
      if (success) {
        mHealth.successCountToday++;
      } else {
        mHealth.errorCountToday++;
        if (errorMsg && (errorMsg.includes("429") || errorMsg.toLowerCase().includes("quota") || errorMsg.toLowerCase().includes("rate limit") || errorMsg.toLowerCase().includes("too many requests"))) {
          mHealth.count429Today++;
        }
      }

      // Update avgLatency
      mHealth.avgLatency = mHealth.avgLatency ? Math.round((mHealth.avgLatency * 4 + latency) / 5) : latency;

      // Update success rate
      const totalModelReqs = mHealth.requestsToday;
      const modelErrors = mHealth.errorCountToday;
      mHealth.successRate = totalModelReqs > 0 ? Math.round(((totalModelReqs - modelErrors) / totalModelReqs) * 100) : 100;

      // Compute general healthScore (0 - 100)
      // High weight to successRate, penalty to latency if > 4000ms
      let score = mHealth.successRate;
      if (mHealth.avgLatency > 4000) {
        score -= Math.min(20, Math.floor((mHealth.avgLatency - 4000) / 500));
      }
      mHealth.healthScore = Math.max(0, Math.min(100, score));
    }

    // 3. Update key health stats & exponential backoff on failure
    if (key) {
      let kHealth = state.keys_health[key];
      if (!kHealth) {
        kHealth = {
          status: "available",
          consecutiveFailures: 0,
          backoffLevel: 0,
        };
        state.keys_health[key] = kHealth;
      }

      if (success) {
        kHealth.status = "available";
        kHealth.consecutiveFailures = 0;
        kHealth.backoffLevel = 0;
        delete kHealth.nextAvailableAt;
      } else {
        kHealth.consecutiveFailures++;
        
        // Quota / Rate limit error triggers key backoff
        const isQuotaError = errorMsg && (
          errorMsg.includes("429") || 
          errorMsg.toLowerCase().includes("quota") || 
          errorMsg.toLowerCase().includes("rate limit") || 
          errorMsg.toLowerCase().includes("too many requests") ||
          errorMsg.toLowerCase().includes("limit exceeded")
        );

        if (isQuotaError || kHealth.consecutiveFailures >= 2) {
          kHealth.status = "unavailable";
          const level = Math.min(BACKOFF_TIMES.length - 1, kHealth.backoffLevel);
          const backoffSecs = BACKOFF_TIMES[level];
          
          const nextAvail = new Date(Date.now() + backoffSecs * 1000);
          kHealth.nextAvailableAt = nextAvail.toISOString();
          kHealth.backoffLevel = level + 1; // increase backoff for next time

          console.log(`[Smart AI Key Protect] Key ending in "...${key.substring(Math.max(0, key.length - 6))}" temporarily blocked for ${backoffSecs}s due to quota limits.`);
        }
      }
    }

    this.saveState();
  }

  // Daily model health check (test-runs all models and sets recommended model)
  static async performDailyHealthCheck(force = false): Promise<void> {
    const state = this.loadState();
    const now = new Date();
    
    // Run every 24 hours
    if (!force && state.last_health_check) {
      const lastCheck = new Date(state.last_health_check);
      const diffMs = now.getTime() - lastCheck.getTime();
      if (diffMs < 24 * 60 * 60 * 1000) {
        return; // Already checked recently
      }
    }

    console.log("[Smart AI Manager] Initiating Scheduled 24-hour Model Health Verification...");
    state.last_health_check = now.toISOString();

    const testKey = this.getAvailableKey();
    if (!testKey) {
      console.warn("[Smart AI Manager] Cannot run health check: No active API keys configured.");
      this.saveState();
      return;
    }

    // Reset daily counters
    state.requests_today = 0;
    state.today_errors = 0;
    state.count_429 = 0;
    
    for (const model of PRODUCTION_MODELS) {
      const mHealth = state.models_health[model];
      if (!mHealth) continue;
      
      // Reset model counters for the day
      mHealth.requestsToday = 0;
      mHealth.successCountToday = 0;
      mHealth.errorCountToday = 0;
      mHealth.count429Today = 0;
      mHealth.lastTested = now.toISOString();

      const realModelName = this.getRealModelName(model);
      const client = new GoogleGenAI({ apiKey: testKey });

      const startTime = Date.now();
      try {
        const testPrompt = "Translate 'Good day' into Bengali. Keep it to 1 word.";
        await client.models.generateContent({
          model: realModelName,
          contents: testPrompt,
          config: { maxOutputTokens: 10 },
        });

        const latency = Date.now() - startTime;
        this.reportOutcome(model, testKey, true, latency);
        console.log(`[Health Verification] Model ${model} is healthy (Latency: ${latency}ms)`);
      } catch (err: any) {
        const latency = Date.now() - startTime;
        this.reportOutcome(model, testKey, false, latency, err.message);
        console.warn(`[Health Verification] Model ${model} failed check: ${err.message}`);
      }
    }

    // Determine "Recommended Model Today" based on health score & speed
    let bestModel = "gemini-2.5-flash";
    let highestScore = -1;

    PRODUCTION_MODELS.forEach(model => {
      const health = state.models_health[model];
      const score = health ? health.healthScore : 100;
      if (score > highestScore) {
        highestScore = score;
        bestModel = model;
      }
    });

    state.recommended_model = bestModel;
    console.log(`[Health Verification] Selected "${bestModel}" as the Recommended Model Today based on performance!`);
    this.saveState();
  }

  // Generate with key rotation and model failover
  static async generateContent(
    prompt: string,
    tier: string,
    userEmail: string,
    options: { responseMimeType?: string; temperature?: number; maxOutputTokens?: number } = {}
  ): Promise<{ text: string; modelUsed: string; isSimulated: boolean }> {
    const state = this.loadState();
    
    // Choose starting model
    const targetModel = this.getActiveModel();
    
    // Create sequence of models to try
    const modelsToTry = [targetModel, ...PRODUCTION_MODELS.filter(m => m !== targetModel)];
    
    let lastError: Error | null = null;

    // Iterate models
    for (const model of modelsToTry) {
      const realModelName = this.getRealModelName(model);
      
      // Get all available keys
      const keys = this.getAllKeys();
      if (keys.length === 0) {
        // Fallback to local sandbox/paraphrase mode
        return {
          text: "",
          modelUsed: model,
          isSimulated: true,
        };
      }

      // Try every available key before switching models
      for (const key of keys) {
        const kHealth = state.keys_health[key];
        // Skip keys currently in backoff (unless it's the only key)
        if (keys.length > 1 && kHealth && kHealth.status === "unavailable") {
          if (kHealth.nextAvailableAt && new Date(kHealth.nextAvailableAt).getTime() > Date.now()) {
            continue; 
          }
        }

        const startTime = Date.now();
        try {
          const client = new GoogleGenAI({ apiKey: key });
          const response = await client.models.generateContent({
            model: realModelName,
            contents: prompt,
            config: options,
          });

          const latency = Date.now() - startTime;
          this.reportOutcome(model, key, true, latency);

          if (response && response.text) {
            return {
              text: response.text,
              modelUsed: model,
              isSimulated: false,
            };
          }
          throw new Error("Empty response returned from Google Gemini SDK.");
        } catch (err: any) {
          const latency = Date.now() - startTime;
          const errorMsg = err.message || "Unknown error";
          
          this.reportOutcome(model, key, false, latency, errorMsg);
          lastError = err;
          
          console.warn(`[Smart AI Fallback] Attempt failed with Model ${model} using Key ...${key.substring(Math.max(0, key.length - 6))}: ${errorMsg}.`);
          
          // Continue to next key
        }
      }
    }

    // If we reach here, every key for every model failed.
    throw lastError || new Error("All configured Gemini API keys and models have reached their current usage limits.");
  }

  // Manage retry queue
  static addToRetryQueue(job: Omit<RetryJob, "id" | "attemptCount" | "nextAttemptAt">): void {
    const state = this.loadState();
    const jobId = `JOB-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    
    // Avoid double queueing same article
    const exists = state.retry_queue.some(j => j.link === job.link || j.guid === job.guid);
    if (exists) return;

    state.retry_queue.push({
      ...job,
      id: jobId,
      attemptCount: 0,
      nextAttemptAt: new Date(Date.now() + 30 * 1000).toISOString(), // 30s initial wait
    });
    
    this.saveState();
  }

  static getRetryQueue(): RetryJob[] {
    const state = this.loadState();
    return state.retry_queue || [];
  }

  static clearRetryQueue(): void {
    const state = this.loadState();
    state.retry_queue = [];
    this.saveState();
  }
}
