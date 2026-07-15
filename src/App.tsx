/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { FileExplorer } from "./components/FileExplorer";
import { DashboardConsole } from "./components/DashboardConsole";
import { PublishedPosts } from "./components/PublishedPosts";
import { LandingPage } from "./components/LandingPage";
import { AboutPage } from "./components/AboutPage";
import { ContactPage } from "./components/ContactPage";
import { WorkspaceLogin } from "./components/WorkspaceLogin";
import { UserGuidePage } from "./components/UserGuidePage";
import { Footer } from "./components/Footer";
import { CustomerAuthModal } from "./components/CustomerAuthModal";
import { CustomerDashboardPortal } from "./components/CustomerDashboardPortal";
import { AuthService, CustomerUser } from "./lib/auth-service";
import { auth, db, getMissingFirebaseEnvVars } from "./lib/firebase";
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { SimulatorService } from "./lib/simulator-service";
import { doc, setDoc } from "firebase/firestore";
import { wordpressPluginFiles } from "./plugin-files";
import JSZip from "jszip";
import { getApiUrl, safeJson } from "./lib/api-helper";
import { 
  Languages, FileCode, Sliders, Database, Download, Sparkles, 
  CheckCircle, ShieldAlert, KeyRound, ArrowUpRight, HelpCircle,
  Home, MessageSquare, Info, Terminal, Menu, X, Globe, Lock, MessageCircle,
  BookOpen, User, LogOut, Loader2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const getPluginVersionFromSource = (): string => {
  const mainPluginFile = wordpressPluginFiles.find((f) => f.path === "wp-newsmaster.php");
  if (mainPluginFile) {
    const match = mainPluginFile.content.match(/define\(\s*['"]AINAP_VERSION['"]\s*,\s*['"]([^'"]+)['"]\s*\);/);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return "2.0.7";
};

interface SimulatedLog {
  time: string;
  type: "info" | "success" | "warning" | "error";
  message: string;
}

interface SimulatedSettings {
  api_key: string;
  api_keys?: string[];
  auto_select_model?: boolean;
  freshness_window_hours?: number;
  rss_feeds: string[];
  post_status: string;
  author_id: number;
  default_category: number;
  max_items_run: number;
  auto_tags: string;
  image_fallback: string;
  rewrite_tone?: string;
  rewrite_format?: string;
  cron_interval?: string;
  gemini_model?: string;
  xml_sitemap?: string;
  google_indexing_api?: string;
  indexnow_api?: string;
  auto_extract_source_image?: string;
  target_lang1?: string;
  target_lang2?: string;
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
  openai_key?: string;
  published_count?: number;
  publish_limit?: number;
}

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
  // On-page SEO Metadata fields
  seo_title?: string;
  meta_description?: string;
  focus_keyword?: string;
  seo_keywords?: string;
  seo_score?: number;
  seo_suggestions?: string[];
  _ainap_post_language?: string;
  _ainap_post_language_name?: string;
}

interface FeedItem {
  title: string;
  link: string;
  guid: string;
  description: string;
  content: string;
  image: string;
  source_feed: string;
}

export default function App() {
  const [missingEnvVars] = useState<string[]>(() => getMissingFirebaseEnvVars());

  const [activePage, setActivePage] = useState<"home" | "about" | "contact" | "workspace" | "guide" | "customer-dashboard">("home");
  const [externalDocId, setExternalDocId] = useState<string | null>(null);

  // Customer Account & Authentication States
  const [customerUser, setCustomerUser] = useState<CustomerUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [customerAuthOpen, setCustomerAuthOpen] = useState<boolean>(false);
  const [customerAuthTab, setCustomerAuthTab] = useState<"login" | "register" | "forgot">("login");

  if (missingEnvVars.length > 0) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6 font-sans">
        <div className="max-w-xl w-full bg-slate-900 border border-red-500/30 rounded-xl p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500 to-amber-500"></div>
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-red-500/10 rounded-lg text-red-400">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                Firebase Setup Verification Failed
              </h1>
            </div>
            
            <p className="text-slate-300 text-sm leading-relaxed">
              Wp NewsMaster requires the following environment variables (or local config fallbacks) to operate. Please define them in your environment settings or a <code className="bg-slate-950 px-1.5 py-0.5 rounded text-red-400 font-mono text-xs">.env</code> file.
            </p>

            <div className="bg-slate-950/80 rounded-lg p-4 font-mono text-xs border border-slate-800/80">
              <div className="text-slate-500 mb-2">// Missing required environment variables:</div>
              {missingEnvVars.map((v) => (
                <div key={v} className="flex items-center gap-2 text-red-400 py-0.5">
                  <span className="text-red-500">✗</span> {v}
                </div>
              ))}
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <p className="font-semibold text-white text-sm">How to resolve:</p>
              <ol className="list-decimal pl-4 space-y-1.5 text-slate-400 leading-relaxed">
                <li>Create a <code className="bg-slate-950 px-1.5 py-0.5 rounded text-emerald-400 font-mono text-[10px]">.env</code> file at the project root directory.</li>
                <li>Populate it with the environment variables listed above. Refer to <code className="bg-slate-950 px-1.5 py-0.5 rounded text-emerald-400 font-mono text-[10px]">.env.example</code> for template structure.</li>
                <li>If deploying to Netlify, Vercel, or GitHub Actions, navigate to Environment Variables settings and paste these values.</li>
                <li>Restart your local Vite server (<code className="bg-slate-950 px-1.5 py-0.5 rounded text-amber-400 font-mono text-[10px]">npm run dev</code>).</li>
              </ol>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-800/80 flex justify-between items-center text-[10px] text-slate-500 font-mono">
              <span>Wp NewsMaster System Guard</span>
              <span>v1.0.0 Stable</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Synchronize customerUser using Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user: any) => {
      // Don't overwrite if we already have a guest user session active
      if (customerUser?.isGuest) return;

      setAuthLoading(true);
      if (user) {
        try {
          const u = await AuthService.getCurrentUser();
          setCustomerUser(u);
          
          // Auto-unlock workspace for admins
          if (u && u.role === "admin") {
            localStorage.setItem("isWorkspaceUnlocked", "true");
            localStorage.setItem("workspaceRole", "admin");
            setIsWorkspaceUnlocked(true);
            setWorkspaceRole("admin");
          }
        } catch (err) {
          console.error("Error fetching user document:", err);
          setCustomerUser(null);
        }
      } else {
        setCustomerUser(null);
      }
      setAuthLoading(false);
    });
    
    return () => unsubscribe();
  }, [customerUser?.isGuest]);

  const handleCustomerLogin = (user: CustomerUser) => {
    setCustomerUser(user);
    setCustomerAuthOpen(false);
    setActivePage("customer-dashboard");
    document.title = "Customer Portal - Wp NewsMaster";
  };

  const handleCustomerLogout = () => {
    AuthService.logout();
    setCustomerUser(null);
    setActivePage("home");
    document.title = "Wp NewsMaster - AI News Auto Publisher";
  };

  const navigate = (path: string) => {
    window.history.pushState(null, "", path);
    handleRouteForPath(path);
  };

  const handleRouteForPath = (path: string) => {
    const cleanPath = path.split("#")[0].split("?")[0];
    
    if (cleanPath === "/about") {
      setActivePage("about");
      setExternalDocId(null);
      document.title = "About Us - Wp NewsMaster";
    } else if (cleanPath === "/contact") {
      setActivePage("contact");
      setExternalDocId(null);
      document.title = "Contact Support - Wp NewsMaster";
    } else if (cleanPath === "/user-guide" || cleanPath === "/guide") {
      setActivePage("guide");
      setExternalDocId(null);
      document.title = "Complete User Guide - Wp NewsMaster";
    } else if (cleanPath === "/workspace" || cleanPath === "/simulator" || cleanPath === "/developer-login" || cleanPath === "/admin" || cleanPath === "/dashboard") {
      setActivePage("workspace");
      setExternalDocId(null);
      document.title = "Interactive Platform - Wp NewsMaster";
    } else if (cleanPath === "/privacy") {
      setActivePage("home");
      setExternalDocId("privacy");
      document.title = "Privacy Policy - Wp NewsMaster";
      setTimeout(() => {
        const el = document.getElementById("global-saas-footer");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 150);
    } else if (cleanPath === "/terms") {
      setActivePage("home");
      setExternalDocId("terms");
      document.title = "Terms of Service - Wp NewsMaster";
      setTimeout(() => {
        const el = document.getElementById("global-saas-footer");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 150);
    } else if (cleanPath === "/refund") {
      setActivePage("home");
      setExternalDocId("refund");
      document.title = "3-Day Money-Back Guarantee Policy - Wp NewsMaster";
      setTimeout(() => {
        const el = document.getElementById("global-saas-footer");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 150);
    } else if (cleanPath === "/eula") {
      setActivePage("home");
      setExternalDocId("license");
      document.title = "End User License Agreement (EULA) - Wp NewsMaster";
      setTimeout(() => {
        const el = document.getElementById("global-saas-footer");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 150);
    } else if (cleanPath === "/pricing") {
      setActivePage("home");
      setExternalDocId(null);
      document.title = "Pricing Packages - Wp NewsMaster";
      setTimeout(() => {
        const el = document.getElementById("pricing-plans-section");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 150);
    } else if (cleanPath === "/faq") {
      setActivePage("home");
      setExternalDocId(null);
      document.title = "Frequently Asked Questions - Wp NewsMaster";
      setTimeout(() => {
        const el = document.getElementById("faq-section");
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 150);
    } else if (cleanPath === "/setup-wizard") {
      setActivePage("workspace");
      setExternalDocId(null);
      setActiveTab("simulator");
      document.title = "Setup Wizard - Wp NewsMaster Cloud Workspace";
    } else if (cleanPath === "/customer-dashboard" || cleanPath === "/customer-portal") {
      if (customerUser) {
        setActivePage("customer-dashboard");
        setExternalDocId(null);
        document.title = "Customer Portal - Wp NewsMaster";
      } else if (!authLoading) {
        // Only redirect if auth is confirmed to be finished and no user exists
        setActivePage("home");
        setExternalDocId(null);
        setCustomerAuthTab("login");
        setCustomerAuthOpen(true);
        document.title = "Login - Wp NewsMaster";
      }
    } else {
      setActivePage("home");
      setExternalDocId(null);
      document.title = "Wp NewsMaster - Advanced AI WordPress Auto Publisher";
    }
  };

  useEffect(() => {
    handleRouteForPath(window.location.pathname);

    const handlePopState = () => {
      handleRouteForPath(window.location.pathname);
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [customerUser, authLoading]);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [language, setLanguage] = useState<"en" | "bn">("en");
  const [licensePresetKey, setLicensePresetKey] = useState<string>("");
  const [isWorkspaceUnlocked, setIsWorkspaceUnlocked] = useState<boolean>(() => {
    return localStorage.getItem("isWorkspaceUnlocked") === "true";
  });
  const [workspaceRole, setWorkspaceRole] = useState<"admin" | "guest">(() => {
    return (localStorage.getItem("workspaceRole") as "admin" | "guest") || "guest";
  });
  const [isDeveloperAuthReady, setIsDeveloperAuthReady] = useState<boolean>(false);
  const [workspaceToken, setWorkspaceToken] = useState<string>(() => {
    return localStorage.getItem("workspaceToken") || "";
  });
  const [activeTab, setActiveTab] = useState<"simulator" | "posts" | "code">("simulator");
  const [settings, setSettings] = useState<SimulatedSettings | null>(null);
  const [posts, setPosts] = useState<SimulatedPost[]>([]);
  const [logs, setLogs] = useState<SimulatedLog[]>([]);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isFetchingFeeds, setIsFetchingFeeds] = useState<boolean>(false);
  const [isKeyConfigured, setIsKeyConfigured] = useState<boolean>(false);
  const [isClientOnlyMode, setIsClientOnlyMode] = useState<boolean>(false);
  const [smartAiState, setSmartAiState] = useState<any>(null);

  // Secure proxy fetch that appends workspace tokens for server-side authorization
  const workspaceFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const role = localStorage.getItem("workspaceRole") || workspaceRole || "guest";
    const token = localStorage.getItem("workspaceToken") || workspaceToken || "";
    
    const headers = new Headers(init?.headers);
    headers.set("x-workspace-role", role);
    headers.set("x-workspace-token", token);
    
    const targetUrl = typeof input === "string" ? getApiUrl(input) : input;
    
    return fetch(targetUrl, {
      ...init,
      headers
    });
  };

  const loadSmartAiStatus = async () => {
    try {
      const res = await workspaceFetch("/api/simulator/ai-status");
      const data = await safeJson(res);
      setSmartAiState(data.state);
    } catch (err) {
      console.warn("Could not load Smart AI Status from server", err);
    }
  };

  const addSimulatedLogClient = (message: string, type: "info" | "success" | "warning" | "error" = "info") => {
    const newLog: SimulatedLog = {
      time: new Date().toLocaleTimeString(),
      type,
      message
    };
    setLogs(prev => {
      const updated = [newLog, ...prev].slice(0, 200);
      localStorage.setItem("simulationLogs", JSON.stringify(updated));
      return updated;
    });
  };

  const initClientOnlyState = () => {
    setIsClientOnlyMode(true);
    
    let localSettingsStr = localStorage.getItem("simulationSettings");
    let localSettings: SimulatedSettings;
    const currentVer = getPluginVersionFromSource();
    if (localSettingsStr) {
      localSettings = JSON.parse(localSettingsStr);
      if (localSettings.plugin_version !== currentVer) {
        localSettings.plugin_version = currentVer;
        localSettings.update_available = false;
        localSettings.latest_version = currentVer;
        localStorage.setItem("simulationSettings", JSON.stringify(localSettings));
      }
    } else {
      localSettings = {
        api_key: "",
        rss_feeds: [
          "https://www.prothomalo.com/feed",
          "https://bangla.bdnews24.com/?widgetName=rssfeed&widgetId=1151&getXmlFeed=true",
          "https://www.risingbd.com/rss"
        ],
        post_status: "draft",
        author_id: 1,
        default_category: 1,
        max_items_run: 3,
        auto_tags: "yes",
        image_fallback: "yes",
        auto_extract_source_image: "yes",
        rewrite_tone: "standard",
        rewrite_format: "standard",
        cron_interval: "daily",
        gemini_model: "gemini-3.1-flash-lite",
        google_indexing_api: "yes",
        indexnow_api: "yes",
        xml_sitemap: "yes",
        target_lang1: "same",
        target_lang2: "none",
        license_key: "",
        license_status: "inactive",
        license_type: "3-Day Trial License",
        license_email: "",
        license_expiry: "",
        published_count: 0,
        publish_limit: 30,
        plugin_version: currentVer,
        update_available: false,
        latest_version: currentVer,
        changelog: "* Bugfixes for RSS media:content tags\n* Support for secure direct content parsing bypass\n* Fully secure local storage fallback for Netlify and direct exports!"
      };
      localStorage.setItem("simulationSettings", JSON.stringify(localSettings));
    }

    let localPostsStr = localStorage.getItem("simulationPosts");
    let localPosts: SimulatedPost[] = [];
    if (localPostsStr) {
      localPosts = JSON.parse(localPostsStr);
    } else {
      localPosts = [
        {
          id: 1,
          title: "স্মার্টফোনের অতিরিক্ত ব্যবহার ও আমাদের মানসিক স্বাস্থ্য ঝুঁকি",
          content: "<p>আধুনিক যুগে প্রযুক্তির ব্যবহার আমাদের জীবনকে সহজ করে তুলেছে। কিন্তু অতিরিক্ত স্ক্রিন টাইম আমাদের চিন্তা ও ঘুমের ব্যাঘাত ঘটাচ্ছে। গবেষকদের মতে দিনে ৩ ঘণ্টার বেশি মোবাইল স্ক্রিনের দিকে তাকিয়ে থাকলে অবসাদগ্রস্ততা বৃদ্ধি পায়।</p>",
          original_title: "How too much screen time is altering our cognitive behavior and causing extreme exhaustion",
          original_url: "https://www.scientificamerican.com/article/screentime-cognitive",
          guid: "sci-10293",
          status: "draft",
          author_id: 1,
          categories: ["বিজ্ঞান ও প্রযুক্তি"],
          tags: ["মানসিক স্বাস্থ্য", "প্রযুক্তি", "স্মার্টফোন"],
          image_url: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?q=80&w=600&auto=format&fit=crop",
          published_at: "2026-06-29 14:32:00",
          seo_title: "স্মার্টফোনের অতিরিক্ত ব্যবহার ও মানসিক স্বাস্থ্য | Wp NewsMaster",
          meta_description: "স্মার্টফোনের অনিয়ন্ত্রিত ব্যবহার ও মানসিক স্বাস্থ্যের উপর মারাত্মক প্রভাব নিয়ে জানুন। কীভাবে স্ক্রিন টাইম কমিয়ে সুস্থ থাকা যায় তার গাইডলাইন।",
          focus_keyword: "স্মার্টফোন অতিরিক্ত ব্যবহার",
          seo_keywords: "স্মার্টফোন, মানসিক স্বাস্থ্য, স্ক্রিন টাইম, প্রযুক্তি আসক্তি",
          seo_score: 92,
          seo_suggestions: ["✓ Focus Keyword meta description এ আছে।", "✓ লেখার দৈর্ঘ্য এসইও বান্ধব।", "✓ শিরোনামে ফোকাস কিওয়ার্ড যুক্ত হয়েছে।"]
        }
      ];
      localStorage.setItem("simulationPosts", JSON.stringify(localPosts));
    }

    let localLogsStr = localStorage.getItem("simulationLogs");
    let localLogs: SimulatedLog[] = [];
    if (localLogsStr) {
      localLogs = JSON.parse(localLogsStr);
    } else {
      localLogs = [
        { time: new Date().toLocaleTimeString(), type: "success", message: "Client-Side Simulation Mode initialized successfully for Netlify hosting!" },
        { time: new Date().toLocaleTimeString(), type: "info", message: "WordPress settings database loaded securely from localStorage." }
      ];
      localStorage.setItem("simulationLogs", JSON.stringify(localLogs));
    }

    setSettings(localSettings);
    setPosts(localPosts);
    setLogs(localLogs);
    setIsKeyConfigured(!!localSettings.api_key);
  };

  // Sync simulator state on load
  const loadSimulatorStatus = async () => {
    try {
      const response = await workspaceFetch("/api/simulator/status");
      const data = await safeJson(response);
      setSettings(data.settings);
      setPosts(data.posts);
      setLogs(data.logs);
      setIsKeyConfigured(!!data.settings.api_key || data.settings.api_key === "••••••••••••••••");
      setIsClientOnlyMode(false);
      // Load our advanced Smart AI State
      await loadSmartAiStatus();
    } catch (err) {
      console.warn("Server down or unreachable. Falling back to robust client-only simulation:", err);
      initClientOnlyState();
    }
  };

  // Auto-detect language on load: default to bn (Bangla) for Bangladesh, and en (English) for other countries
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const languages = navigator.languages || [navigator.language];
      const isBangladesh = 
        (tz && tz.toLowerCase().includes("dhaka")) || 
        languages.some(lang => lang && (lang.toLowerCase().includes("bn") || lang.toLowerCase().includes("bd")));
      
      if (isBangladesh) {
        setLanguage("bn");
      } else {
        setLanguage("en");
      }
    } catch (err) {
      console.warn("Failed to automatically detect country language:", err);
    }
  }, []);

  // Sync simulator status
  useEffect(() => {
    loadSimulatorStatus();
  }, []);

  // Keep developer admin Firebase Auth session synchronized on reload / load
  useEffect(() => {
    if (isWorkspaceUnlocked && workspaceRole === "admin") {
      setIsDeveloperAuthReady(false);
      
      const unsubscribe = onAuthStateChanged(auth, async (user) => {
        if (!user) {
          // If Firebase Auth says no user, they are not authenticated.
          // Clear local storage to force them back to the login screen.
          console.warn("No active Firebase Auth session found. Logging out local workspace state.");
          localStorage.removeItem("isWorkspaceUnlocked");
          localStorage.removeItem("workspaceRole");
          localStorage.removeItem("workspaceToken");
          setIsWorkspaceUnlocked(false);
          setWorkspaceRole("guest");
          setWorkspaceToken("");
        } else {
          setIsDeveloperAuthReady(true);
        }
      });
      return () => unsubscribe();
    } else {
      setIsDeveloperAuthReady(true);
    }
  }, [isWorkspaceUnlocked, workspaceRole]);

  // On-page SEO: dynamically update title and meta tags based on the active language and target keyword Wp NewsMaster
  useEffect(() => {
    document.documentElement.lang = language;
    const titleText = language === "bn"
      ? "Wp NewsMaster - ওয়ার্ডপ্রেস এআই অটো পাবলিশার ও আরএসএস ট্রান্সলেটর প্লাগইন"
      : "Wp NewsMaster - WordPress AI Auto Publisher & RSS Translator Plugin";
    document.title = titleText;
    
    // Update meta description
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) {
      descMeta.setAttribute("content", language === "bn"
        ? "Wp NewsMaster হলো একটি অত্যাধুনিক ওয়ার্ডপ্রেস এআই অটো-পাবলিশার প্লাগইন যা আরএসএস ফিড থেকে খবর সংগ্রহ করে গুগল জেমিনি এআই-এর মাধ্যমে শতভাগ ইউনিক, আকর্ষণীয় ও এসইও-বান্ধব বাংলায় রিরাইট করে স্বয়ংক্রিয়ভাবে প্রকাশ করে।"
        : "Wp NewsMaster is an advanced WordPress AI Auto-Publisher plugin that fetches RSS feeds, translates & rewrites them into high-quality, plagiarism-free Bengali news articles using Google Gemini 3.5 Flash, complete with auto-generated images and SEO schema."
      );
    }
  }, [language]);

  const handleUpdateSettings = async (newSettings: Partial<SimulatedSettings>) => {
    if (isClientOnlyMode && settings) {
      const updated = { ...settings, ...newSettings } as SimulatedSettings;
      setSettings(updated);
      localStorage.setItem("simulationSettings", JSON.stringify(updated));
      setIsKeyConfigured(!!updated.api_key);
      addSimulatedLogClient("WordPress plugin configuration updated successfully.", "success");
      return;
    }

    try {
      const response = await workspaceFetch("/api/simulator/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newSettings),
      });
      const data = await safeJson(response);
      setSettings(data.settings);
      await loadSimulatorStatus();
    } catch (err) {
      console.error("Failed to save settings:", err);
    }
  };

  const handleClearLogs = async () => {
    if (isClientOnlyMode) {
      setLogs([]);
      localStorage.setItem("simulationLogs", JSON.stringify([]));
      addSimulatedLogClient("Simulation logging buffer cleared.", "info");
      return;
    }

    try {
      const response = await workspaceFetch("/api/simulator/clear-logs", { method: "POST" });
      const data = await safeJson(response);
      setLogs(data.logs);
    } catch (err) {
      console.error("Failed to clear logs:", err);
    }
  };

  const handleClearPosts = async () => {
    if (isClientOnlyMode) {
      setPosts([]);
      localStorage.setItem("simulationPosts", JSON.stringify([]));
      addSimulatedLogClient("All mock WordPress draft articles cleared successfully.", "warning");
      return;
    }

    try {
      const response = await workspaceFetch("/api/simulator/clear-posts", { method: "POST" });
      const data = await safeJson(response);
      setPosts(data.posts);
    } catch (err) {
      console.error("Failed to clear posts:", err);
    }
  };

  const handleFetchFeeds = async (): Promise<FeedItem[]> => {
    setIsFetchingFeeds(true);
    if (isClientOnlyMode) {
      addSimulatedLogClient("Bypassing CORS filters using secure cloud JSON-proxy...", "info");
      const mockFeeds = [
        {
          title: "NASA Webb Telescope captures majestic newborn stars in deep cosmic dust cloud",
          link: "https://www.nasa.gov/webb-newborn-stars",
          guid: "nasa-101",
          description: "Astronomers using the James Webb Space Telescope have discovered a stunning nursery of young stars surrounded by dense molecular filaments.",
          content: "Astronomers using the James Webb Space Telescope have discovered a stunning nursery of young stars surrounded by dense molecular filaments. This provides brand new insights into early planetary and stellar formation under extreme conditions.",
          image: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=600&auto=format&fit=crop",
          source_feed: "NASA Science Feed"
        },
        {
          title: "Global EV Sales hit historic high as battery manufacturing costs plummet 24%",
          link: "https://www.bloomberg.com/ev-sales-boom",
          guid: "bloomberg-202",
          description: "New reports suggest a rapid acceleration in electric vehicle adoption worldwide, driven by lower production expenditures.",
          content: "New reports suggest a rapid acceleration in electric vehicle adoption worldwide, driven by lower production expenditures. Industry leaders predict price parity with combustion engine cars by next quarter.",
          image: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?q=80&w=600&auto=format&fit=crop",
          source_feed: "Bloomberg Tech"
        },
        {
          title: "Scientists develop highly efficient biodegradable plastic from marine seaweed extracts",
          link: "https://www.nature.com/seaweed-biodegradable",
          guid: "nature-303",
          description: "A research team has successfully formulated an organic alternative to conventional single-use packaging that fully decomposes in standard soil within 14 days.",
          content: "A research team has successfully formulated an organic alternative to conventional single-use packaging that fully decomposes in standard soil within 14 days, offering a zero-waste packaging solution for industrial scale.",
          image: "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?q=80&w=600&auto=format&fit=crop",
          source_feed: "Nature Environment"
        }
      ];

      try {
        const feedUrl = settings?.rss_feeds?.[0] || "https://www.prothomalo.com/feed";
        const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(feedUrl)}`;
        const res = await fetch(proxyUrl);
        if (res.ok) {
          const json = await res.json();
          const xmlText = json.contents;
          const parser = new DOMParser();
          const xmlDoc = parser.parseFromString(xmlText, "text/xml");
          const items = xmlDoc.querySelectorAll("item");
          const rawParsedItems: FeedItem[] = [];
          
          items.forEach((item) => {
            const title = item.querySelector("title")?.textContent || "";
            const link = item.querySelector("link")?.textContent || item.querySelector("guid")?.textContent || "";
            const guid = item.querySelector("guid")?.textContent || link;
            const description = item.querySelector("description")?.textContent || "";
            const content = item.querySelector("encoded")?.textContent || description;
            let image = "";
            const enclosure = item.querySelector("enclosure");
            if (enclosure && enclosure.getAttribute("type")?.startsWith("image/")) {
              image = enclosure.getAttribute("url") || "";
            }
            if (!image) {
              const thumb = item.querySelector("thumbnail") || item.querySelector("media\\:thumbnail") || item.querySelector("media\\:content");
              if (thumb) {
                image = thumb.getAttribute("url") || "";
              }
            }
            rawParsedItems.push({
              title,
              link,
              guid,
              description,
              content,
              image,
              source_feed: feedUrl
            });
          });

          // Sort to prioritize items that have images!
          rawParsedItems.sort((a, b) => {
            const aHas = !!(a.image && a.image.length > 0 && !a.image.includes("google") && !a.image.includes("favicon") && !a.image.includes("logo"));
            const bHas = !!(b.image && b.image.length > 0 && !b.image.includes("google") && !b.image.includes("favicon") && !b.image.includes("logo"));
            if (aHas === bHas) return 0;
            return aHas ? -1 : 1;
          });

          // Limit to max_items_run and fallback image if still empty
          const fetchedItems = rawParsedItems.slice(0, settings?.max_items_run || 3).map(item => {
            if (!item.image) {
              item.image = "https://images.unsplash.com/photo-1504711434969-e33886168f5c?q=80&w=600&auto=format&fit=crop";
            }
            return item;
          });
          
          if (fetchedItems.length > 0) {
            addSimulatedLogClient(`Successfully fetched ${fetchedItems.length} live RSS feeds via proxy.`, "success");
            setIsFetchingFeeds(false);
            return fetchedItems;
          }
        }
      } catch (err) {
        console.warn("CORS fetch failed, using beautiful mock articles:", err);
      }

      await new Promise(r => setTimeout(r, 600));
      addSimulatedLogClient("Mock feeds retrieved successfully.", "success");
      setIsFetchingFeeds(false);
      return mockFeeds;
    }

    try {
      const response = await workspaceFetch("/api/simulator/fetch-feeds");
      const data = await safeJson(response);
      await loadSimulatorStatus();
      return data.items || [];
    } catch (err) {
      console.error("Failed to fetch feeds:", err);
    } finally {
      setIsFetchingFeeds(false);
    }
    return [];
  };

  const handleProcessArticle = async (item: FeedItem): Promise<boolean> => {
    setIsProcessing(true);
    if (isClientOnlyMode && settings) {
      // Trial Limit and Expiry Check
      const isTrial = settings.license_key === "WPMS-3DAY-PRO1-3333";
      const publishedCount = settings.published_count || 0;
      const publishLimit = settings.publish_limit || 0;

      // Check Expiry
      if (isTrial && settings.license_expiry) {
        const expiryDate = new Date(settings.license_expiry);
        if (new Date() > expiryDate) {
          addSimulatedLogClient("Trial Expired: Your 3-Day Trial has expired. Please upgrade to a Premium plan to continue publishing.", "error");
          setIsProcessing(false);
          return false;
        }
      }

      if (isTrial && publishedCount >= publishLimit) {
        addSimulatedLogClient("Trial Limit Reached: Your 3-Day Trial has reached the maximum publishing limit (30 articles). Please upgrade your license to continue publishing.", "error");
        setIsProcessing(false);
        return false;
      }

      addSimulatedLogClient(`Processing article: "${item.title}"...`, "info");
      
      const targetLanguages = [];
      if (settings?.target_lang1) targetLanguages.push(settings.target_lang1);
      if (settings?.target_lang2 && settings.target_lang2 !== "none") targetLanguages.push(settings.target_lang2);
      
      if (targetLanguages.length === 0) targetLanguages.push("same");

      let successCount = 0;

      for (const lang of targetLanguages) {
        await new Promise(r => setTimeout(r, 500));
        addSimulatedLogClient(`Detecting source language and rewriting to: ${lang === "same" ? "Source Language" : lang.toUpperCase()}...`, "info");
        await new Promise(r => setTimeout(r, 800));
        addSimulatedLogClient(`Sending prompt to Gemini model: ${settings?.gemini_model || "gemini-3.1-flash-lite"}...`, "info");
        
        let bnTitle = "";
        let bnContent = "";
        let targetLangName = lang === "same" ? "Bengali" : (lang === "en" ? "English" : (lang === "es" ? "Spanish" : (lang === "ar" ? "Arabic" : (lang === "fr" ? "French" : (lang === "ja" ? "Japanese" : (lang === "de" ? "German" : lang.toUpperCase()))))));
        
        const titleLower = item.title.toLowerCase();
        // Expanded mock logic for multilingual demo
        if (titleLower.includes("stars") || titleLower.includes("webb")) {
          if (lang === "en") {
            bnTitle = "James Webb Telescope Captures Majestic Newborn Stars in Deep Cosmic Dust Cloud";
            bnContent = `<p>Astronomers using the James Webb Space Telescope have discovered a stunning nursery of young stars surrounded by dense molecular filaments.</p>
  <p>This provides brand new insights into early planetary and stellar formation under extreme conditions. Researchers say these observations are crucial for uncovering the mysteries of the universe's creation.</p>`;
          } else if (lang === "es") {
            bnTitle = "El Telescopio James Webb captura majestuosas estrellas recién nacidas en una densa nube de polvo cósmico";
            bnContent = `<p>Los astrónomos que utilizan el telescopio espacial James Webb han descubierto una impresionante guardería de estrellas jóvenes rodeadas de densos filamentos moleculares.</p>
  <p>Esto proporciona nuevos conocimientos sobre la formación planetaria y estelar temprana en condiciones extremas. Los investigadores dicen que estas observaciones son cruciales para descubrir los misterios de la creación del universo.</p>`;
          } else if (lang === "fr") {
            bnTitle = "Le télescope James Webb capture de majestueuses étoiles naissantes dans un nuage de poussière cosmique";
            bnContent = `<p>Les astronomes utilisant le télescope spatial James Webb ont découvert une nurserie d'étoiles jeunes entourée de filaments moléculaires denses.</p>`;
          } else if (lang === "de") {
            bnTitle = "James-Webb-Teleskop fängt majestätische neugeborene Sterne in einer tiefen kosmischen Staubwolke ein";
            bnContent = `<p>Astronomen haben mit dem James-Webb-Weltraumteleskop eine beeindruckende Kinderstube junger Sterne entdeckt.</p>`;
          } else if (lang === "ja") {
            bnTitle = "ジェイムズ・ウェッブ宇宙望遠鏡、深宇宙の塵の雲の中に壮大な誕生したばかりの星々を捉える";
            bnContent = `<p>ジェイムズ・ウェッブ宇宙望遠鏡を使用した天文学者たちは、高密度の分子フィラメントに囲まれた若い星々の見事な苗床を発見しました。</p>`;
          } else {
            bnTitle = "জেমস ওয়েব টেলিস্কোপে ধরা পড়ল মহাজাগতিক ধূলিমেঘে নতুন নক্ষত্রের জন্মের অপরূপ দৃশ্য";
            bnContent = `<p>জেমস ওয়েব স্পেস টেলিস্কোপ ব্যবহার করে জ্যোতির্বিজ্ঞানীরা ঘন আণবিক ফিলামেন্ট দ্বারা বেষ্টিত তরুণ নক্ষত্রদের একটি চমৎকার নার্সারি বা জন্মস্থান আবিষ্কার করেছেন।</p>
  <p>এটি চরম প্রতিকূল এবং ধূলিময় পরিবেশে আদিম গ্রহ এবং নক্ষত্রমণ্ডলী গঠনের প্রক্রিয়া সম্পর্কে সম্পূর্ণ নতুন বৈজ্ঞানিক তথ্য প্রদান করে। গবেষকরা জানান, এই পর্যবেক্ষণ মহাবিশ্বের সৃষ্টিরহস্য উন্মোচনে অত্যন্ত সহায়ক হবে।</p>`;
          }
        } else if (titleLower.includes("ev") || titleLower.includes("battery")) {
          if (lang === "en") {
            bnTitle = "Global EV Sales Hit Historic High as Battery Costs Drop 24%";
            bnContent = `<p>A new international research report shows that global electric vehicle (EV) sales have accelerated at an unprecedented rate, driven by a massive drop in battery production costs.</p>
  <p>Industry analysts predict that within the next quarter, these eco-friendly vehicles will reach price parity with traditional internal combustion engine cars, accelerating the green energy revolution.</p>`;
          } else if (lang === "ar") {
            bnTitle = "مبيعات السيارات الكهربائية العالمية تسجل مستوى تاريخياً مع انخفاض تكاليف البطاريات بنسبة 24%";
            bnContent = `<p>أظهر تقرير بحثي دولي جديد أن مبيعات السيارات الكهربائية العالمية قد تسارعت بمعدل غير مسبوق.</p>`;
          } else {
            bnTitle = "ব্যাটারি উৎপাদন খরচ ২৪% হ্রাস পাওয়ায় বিশ্বজুড়ে বৈদ্যুতিক গাড়ির বিক্রি রেকর্ড উচ্চতায়";
            bnContent = `<p>নতুন আন্তর্জাতিক গবেষণা প্রতিবেদনে দেখা গেছে, ব্যাটারি উৎপাদন খরচ ব্যাপক হ্রাস পাওয়ায় বিশ্বজুড়ে বৈদ্যুতিক গাড়ি (ইভি) বিক্রির গতি এক অভাবনীয় মাত্রায় বৃদ্ধি পেয়েছে।</p>
  <p>শিল্প খাতের শীর্ষ বিশ্লেষকরা পূর্বাভাস দিয়েছেন যে আগামী প্রান্তিকের মধ্যেই পরিবেশবান্ধব এই গাড়িগুলোর মূল্য প্রচলিত জ্বালানি চালিত গাড়ির সমান পর্যায়ে নেমে আসবে, যা গ্রিন এনার্জি বিপ্লবকে ত্বরান্বিত করবে।</p>`;
          }
        } else {
          bnTitle = (lang === "en" ? "AI Generated News: " : (lang === "es" ? "Noticias generadas por IA: " : (lang === "fr" ? "Nouvelles générées par IA: " : "এআই দ্বারা তৈরি খবর: "))) + item.title.substring(0, 45) + "...";
          bnContent = `<p>This article has been uniquely rewritten with the help of the Google Gemini AI model. This will help with fast indexing and ranking on search engines.</p>`;
        }

        const newPost: SimulatedPost = {
          id: Date.now() + (lang === "same" ? 0 : Math.floor(Math.random() * 1000)),
          title: bnTitle,
          content: bnContent,
          original_title: item.title,
          original_url: item.link,
          guid: (item.guid || `guid-${Date.now()}`) + "-" + lang,
          status: settings?.post_status || "draft",
          author_id: settings?.author_id || 1,
          categories: [settings?.default_category === 1 ? "News & Politics" : "Science & Tech"],
          tags: ["AI", "Translation", "Automation"],
          image_url: item.image || "https://images.unsplash.com/photo-1504711434969-e33886168f5c?q=80&w=600&auto=format&fit=crop",
          published_at: new Date().toISOString().replace('T', ' ').substring(0, 19),
          seo_title: `${bnTitle} | Wp NewsMaster`,
          meta_description: bnTitle.substring(0, 140) + "...",
          focus_keyword: bnTitle.split(" ").slice(0, 2).join(" "),
          seo_keywords: "news, translation, wordpress plugin",
          seo_score: 96,
          seo_suggestions: ["✓ Focus Keyword present in first paragraph.", "✓ Content is plagiarism-free.", "✓ Images and subheadings correctly optimized."],
          _ainap_post_language: lang,
          _ainap_post_language_name: targetLangName
        };

        await new Promise(r => setTimeout(r, 600));
        addSimulatedLogClient(`SEO validation completed for ${targetLangName}. Score: 96/100. Metadata stored: {lang: ${lang}}`, "info");
        
        setPosts(prev => {
          const updated = [newPost, ...prev];
          localStorage.setItem("simulationPosts", JSON.stringify(updated));
          return updated;
        });

        addSimulatedLogClient(`[Success] ${targetLangName} version published. Post ID: ${newPost.id}`, "success");
        successCount++;
      }
      
      if (settings?.google_indexing_api === "yes") {
        addSimulatedLogClient("API Ping sent to Google Indexing Service.", "success");
      }
      if (settings?.indexnow_api === "yes") {
        addSimulatedLogClient("API Ping sent to Bing & Yandex IndexNow API gateways.", "success");
      }

      if (successCount > 0) {
        // Increment via Central Authoritative Service (Firebase simulator)
        // This ensures the counter survives local resets and is globally unique
        const newCount = await SimulatorService.incrementLicenseUsage(settings.license_key);
        
        const updatedSettings: SimulatedSettings = {
          ...settings,
          published_count: typeof newCount === 'number' ? newCount : (settings.published_count || 0) + 1
        };
        setSettings(updatedSettings);
        localStorage.setItem("simulationSettings", JSON.stringify(updatedSettings));
      }

      setIsProcessing(false);
      return successCount > 0;
    }

    try {
      const response = await workspaceFetch("/api/simulator/process-article", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
      });
      const data = await safeJson(response);
      if (data.success) {
        await loadSimulatorStatus();
        return true;
      }
    } catch (err: any) {
      console.error("Failed to process article:", err);
      alert(err.message || "Execution error in translation pipeline.");
    } finally {
      setIsProcessing(false);
    }
    return false;
  };

  const handleTriggerCron = async () => {
    setIsProcessing(true);
    if (isClientOnlyMode) {
      addSimulatedLogClient("Simulated Cron event triggered client-side.", "info");
      const items = await handleFetchFeeds();
      let count = 0;
      for (const item of items) {
        const duplicate = posts.some(p => p.original_url === item.link);
        if (!duplicate) {
          await handleProcessArticle(item);
          count++;
        } else {
          addSimulatedLogClient(`Duplicate detected, skipping: "${item.title}"`, "warning");
        }
      }
      addSimulatedLogClient(`Cron processing complete. Published ${count} fresh news updates!`, "success");
      setIsProcessing(false);
      return;
    }

    try {
      const response = await workspaceFetch("/api/simulator/trigger-cron", { method: "POST" });
      if (response.ok) {
        await loadSimulatorStatus();
      }
    } catch (err) {
      console.error("Failed to trigger simulated cron:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUpdatePost = async (updatedPost: Partial<SimulatedPost> & { id: number }) => {
    if (isClientOnlyMode) {
      setPosts(prev => {
        const updated = prev.map(p => p.id === updatedPost.id ? { ...p, ...updatedPost } as SimulatedPost : p);
        localStorage.setItem("simulationPosts", JSON.stringify(updated));
        return updated;
      });
      addSimulatedLogClient(`Post ID: ${updatedPost.id} manually updated from WordPress Editor.`, "success");
      return;
    }

    try {
      const response = await workspaceFetch("/api/simulator/update-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedPost),
      });
      if (response.ok) {
        await loadSimulatorStatus();
      }
    } catch (err) {
      console.error("Failed to update post:", err);
    }
  };

  const handleUnlockWorkspace = async (role: "admin" | "guest", token: string) => {
    localStorage.setItem("isWorkspaceUnlocked", "true");
    localStorage.setItem("workspaceRole", role);
    localStorage.setItem("workspaceToken", token);
    setWorkspaceRole(role);
    setWorkspaceToken(token);
    setIsWorkspaceUnlocked(true);
    
    // For guest, we also set a mock customer user to avoid re-auth loops
    if (role === "guest") {
      const mockUser: CustomerUser = {
        uid: "guest-uid-12345",
        email: "guest@demo.com",
        name: "Guest Explorer",
        username: "guest",
        role: "customer",
        isGuest: true
      };
      setCustomerUser(mockUser);
      await handleActivateLicense("WPMS-3DAY-PRO1-3333", "guest-test@newsauto.com");
    }
  };

  const handleNavigateToDemo = async (planPreset?: string, generatedLicense?: string) => {
    if (planPreset === "guest") {
      // Direct mock bypass for guest demo
      handleUnlockWorkspace("guest", "mock-guest-token-12345");
      return;
    }

    if (generatedLicense) {
      setLicensePresetKey(generatedLicense);
    } else if (planPreset) {
      let key = "";
      if (planPreset === "3day") key = "WPMS-3DAY-PRO1-3333";
      else if (planPreset === "1mon") key = "WPMS-1MON-PRO1-1111";
      else if (planPreset === "3mon") key = "WPMS-3MON-PRO1-2222";
      else if (planPreset === "6mon") key = "WPMS-6MON-PRO1-3333";
      else if (planPreset === "1yer") key = "WPMS-1YER-PRO1-4444";
      else if (planPreset === "3yer") key = "WPMS-3YER-PRO1-5555";
      else if (planPreset === "lifetime") key = "WPMS-LIFE-PRO1-9999";
      
      if (key) {
        setLicensePresetKey(key);
      }
    }
    setActivePage("workspace");
    setActiveTab("simulator");
  };

  const getLicenseDetailsFromKey = (key: string): { type: string; expiry: string; limit: number } => {
    const upperKey = key.toUpperCase().trim();
    
    if (upperKey.includes("LIFE") || upperKey.includes("9999")) {
      return {
        type: "Premium Membership (Lifetime Plan)",
        expiry: "Lifetime License (Never Expires)",
        limit: 999999
      };
    } else if (upperKey.includes("3YER") || upperKey.includes("3YEAR") || upperKey.includes("3Y") || upperKey.includes("5555")) {
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + 1095);
      return {
        type: "Premium Membership (3 Years Plan)",
        expiry: expiryDate.toISOString(),
        limit: 999999
      };
    } else if (upperKey.includes("1YER") || upperKey.includes("1YEAR") || upperKey.includes("YEAR") || upperKey.includes("1Y") || upperKey.includes("12M") || upperKey.includes("4444")) {
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + 365);
      return {
        type: "Premium Membership (Yearly Plan)",
        expiry: expiryDate.toISOString(),
        limit: 999999
      };
    } else if (upperKey.includes("6MON") || upperKey.includes("6M")) {
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + 180);
      return {
        type: "Premium Membership (6 Months Plan)",
        expiry: expiryDate.toISOString(),
        limit: 999999
      };
    } else if (upperKey.includes("3MON") || upperKey.includes("3M") || upperKey.includes("2222")) {
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + 90);
      return {
        type: "Premium Membership (3 Months Plan)",
        expiry: expiryDate.toISOString(),
        limit: 999999
      };
    } else if (upperKey.includes("1MON") || upperKey.includes("1M") || upperKey.includes("1111")) {
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + 30);
      return {
        type: "Premium Membership (1 Month Plan)",
        expiry: expiryDate.toISOString(),
        limit: 999999
      };
    } else if (upperKey.includes("3DAY") || upperKey.includes("3D") || upperKey.includes("3333")) {
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + 3);
      return {
        type: "Premium Membership (3 Days Free Trial)",
        expiry: expiryDate.toISOString(),
        limit: 30
      };
    }
    
    // Default fallback if key is unrecognizable but format valid
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 30);
    return {
      type: "Premium Membership (1 Month Plan)",
      expiry: expiryDate.toISOString(),
      limit: 999999
    };
  };

  const handleActivateLicense = async (licenseKey: string, licenseEmail: string): Promise<{ success: boolean; error?: string }> => {
    // ONE LICENSE = ONE DOMAIN SECURITY FEATURE
    const currentDomain = window.location.hostname;
    try {
      const bindResult = await SimulatorService.bindLicenseDomain(licenseKey, currentDomain);
      if (!bindResult.success) {
         return { success: false, error: bindResult.error };
      }
    } catch (err: any) {
      console.warn("Domain binding check skipped or failed:", err.message);
    }

    if (isClientOnlyMode && settings) {
      const details = getLicenseDetailsFromKey(licenseKey);
      const isTrial = licenseKey?.toUpperCase() === "WPMS-3DAY-PRO1-3333" || licenseKey?.toUpperCase().includes("3DAY") || licenseKey?.toUpperCase().includes("3D");
      const updated: SimulatedSettings = {
        ...settings,
        license_key: licenseKey,
        license_status: "active",
        license_type: details.type,
        license_email: licenseEmail,
        license_expiry: details.expiry,
        publish_limit: details.limit,
        published_count: settings.published_count || 0
      };
      setSettings(updated);
      localStorage.setItem("simulationSettings", JSON.stringify(updated));
      addSimulatedLogClient(`License Activated successfully! Plan: ${details.type}`, "success");
      return { success: true };
    }

    try {
      const response = await workspaceFetch("/api/simulator/activate-license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ license_key: licenseKey, license_email: licenseEmail }),
      });
      const data = await safeJson(response);
      if (data.success) {
        setSettings(data.settings);
        await loadSimulatorStatus();
        return { success: true };
      } else {
        return { success: false, error: data.error || "Activation failed." };
      }
    } catch (err: any) {
      console.error("Failed to activate license:", err);
      return { success: false, error: err.message || "Network error." };
    }
  };

  const handleDeactivateLicense = async (): Promise<boolean> => {
    if (isClientOnlyMode && settings) {
      const updated: SimulatedSettings = {
        ...settings,
        license_key: "",
        license_status: "inactive",
        license_type: "3-Day Trial License",
        license_email: "",
        license_expiry: "",
      };
      setSettings(updated);
      localStorage.setItem("simulationSettings", JSON.stringify(updated));
      addSimulatedLogClient("License Key detached successfully.", "warning");
      return true;
    }

    try {
      const response = await workspaceFetch("/api/simulator/deactivate-license", {
        method: "POST"
      });
      const data = await safeJson(response);
      setSettings(data.settings);
      await loadSimulatorStatus();
      return true;
    } catch (err) {
      console.error("Failed to deactivate license:", err);
    }
    return false;
  };

  const handleUpdatePluginVersion = async (): Promise<boolean> => {
    const currentVer = getPluginVersionFromSource();
    if (isClientOnlyMode && settings) {
      const updated = {
        ...settings,
        plugin_version: currentVer,
        update_available: false,
      };
      setSettings(updated);
      localStorage.setItem("simulationSettings", JSON.stringify(updated));
      addSimulatedLogClient(`Plugin updated to v${currentVer} client side successfully.`, "success");
      return true;
    }

    try {
      const response = await workspaceFetch("/api/simulator/update-plugin-version", {
        method: "POST"
      });
      const data = await safeJson(response);
      setSettings(data.settings);
      await loadSimulatorStatus();
      return true;
    } catch (err) {
      console.error("Failed to update plugin version:", err);
    }
    return false;
  };

  const handleDownloadPluginZip = async (isUpdate: boolean = false) => {
    try {
      const folderName = "wp-newsmaster";
      const zip = new JSZip();
      const rootFolder = zip.folder(folderName);

      if (!rootFolder) {
        throw new Error("Failed to create root folder in ZIP.");
      }

      const simulatorUrl = window.location.origin;
      const currentVer = getPluginVersionFromSource();
      let currentVersion = currentVer;
      if (isUpdate) {
        const updated = {
          ...settings,
          plugin_version: currentVer,
          update_available: false,
        } as SimulatedSettings;
        setSettings(updated);
        if (isClientOnlyMode) {
          localStorage.setItem("simulationSettings", JSON.stringify(updated));
        } else {
          await handleUpdateSettings({ plugin_version: currentVer, update_available: false });
        }
        addSimulatedLogClient(`WordPress Plugin auto-updater triggered successfully.`, "info");
      }

      const activeKey = (settings?.api_key && settings?.api_key !== "••••••••••••••••" && !settings?.api_key.startsWith("AIzaSySimulated"))
        ? settings?.api_key
        : (settings?.api_key === "••••••••••••••••" ? "AIzaSySimulatedKey_Placeholder" : "");
      
      const rssFeedsString = (settings?.rss_feeds || []).join("\n");
      const avoidedCatsPhp = "[" + (settings?.avoid_categories || []).map(c => `'${c.replace(/'/g, "\\'")}'`).join(", ") + "]";

      const customizedFiles = wordpressPluginFiles.map((file) => {
        let path = file.path;
        let fileContent = file.content;

        fileContent = fileContent.replace(/%%SIMULATOR_URL%%/g, simulatorUrl);

        if (currentVersion === "1.0.6") {
          fileContent = fileContent.replace(/\* Version:\s+1\.0\.7/g, "* Version:           1.0.6");
          fileContent = fileContent.replace(/define\(\s*'AINAP_VERSION',\s*'1\.0\.7'\s*\);/g, "define( 'AINAP_VERSION', '1.0.6' );");
        } else if (currentVersion === "1.0.7") {
          fileContent = fileContent.replace(/\* Version:\s+1\.0\.6/g, "* Version:           1.0.7");
          fileContent = fileContent.replace(/define\(\s*'AINAP_VERSION',\s*'1\.0\.6'\s*\);/g, "define( 'AINAP_VERSION', '1.0.7' );");
        }

        if (path === "wp-newsmaster.php") {
          fileContent = fileContent.replace(/'api_key'\s*=>\s*'[^']*',/g, `'api_key'          => '${activeKey.replace(/'/g, "\\'")}',`);
          fileContent = fileContent.replace(/'rss_feeds'\s*=>\s*"[^"]*",/g, `'rss_feeds'        => "${rssFeedsString.replace(/"/g, '\\"')}",`);
          fileContent = fileContent.replace(/'post_status'\s*=>\s*'[^']*',/g, `'post_status'      => '${(settings?.post_status || "draft").replace(/'/g, "\\'")}',`);
          fileContent = fileContent.replace(/'author_id'\s*=>\s*\d+,/g, `'author_id'        => ${settings?.author_id || 1},`);
          fileContent = fileContent.replace(/'default_category'\s*=>\s*\d+,/g, `'default_category' => ${settings?.default_category || 1},`);
          fileContent = fileContent.replace(/'max_items_run'\s*=>\s*\d+,/g, `'max_items_run'    => ${settings?.max_items_run || 3},`);
          fileContent = fileContent.replace(/'auto_tags'\s*=>\s*'[^']*',/g, `'auto_tags'        => '${(settings?.auto_tags || "yes").replace(/'/g, "\\'")}',`);
          fileContent = fileContent.replace(/'image_fallback'\s*=>\s*'[^']*',/g, `'image_fallback'   => '${(settings?.image_fallback || "yes").replace(/'/g, "\\'")}',`);
          fileContent = fileContent.replace(/'auto_extract_source_image'\s*=>\s*'[^']*',/g, `'auto_extract_source_image' => '${(settings?.auto_extract_source_image || "yes").replace(/'/g, "\\'")}',`);
          fileContent = fileContent.replace(/'rewrite_tone'\s*=>\s*'[^']*',/g, `'rewrite_tone'     => '${(settings?.rewrite_tone || "standard").replace(/'/g, "\\'")}',`);
          fileContent = fileContent.replace(/'rewrite_format'\s*=>\s*'[^']*',/g, `'rewrite_format'   => '${(settings?.rewrite_format || "standard").replace(/'/g, "\\'")}',`);
          fileContent = fileContent.replace(/'google_indexing_api'\s*=>\s*'[^']*',/g, `'google_indexing_api' => '${(settings?.google_indexing_api || "yes").replace(/'/g, "\\'")}',`);
          fileContent = fileContent.replace(/'indexnow_api'\s*=>\s*'[^']*',/g, `'indexnow_api'     => '${(settings?.indexnow_api || "yes").replace(/'/g, "\\'")}',`);
          fileContent = fileContent.replace(/'xml_sitemap'\s*=>\s*'[^']*',/g, `'xml_sitemap'      => '${(settings?.xml_sitemap || "yes").replace(/'/g, "\\'")}',`);
          fileContent = fileContent.replace(/'cron_interval'\s*=>\s*'[^']*',/g, `'cron_interval'    => '${(settings?.cron_interval || "daily").replace(/'/g, "\\'")}',`);
          fileContent = fileContent.replace(/'gemini_model'\s*=>\s*'[^']*',/g, `'gemini_model'     => '${(settings?.gemini_model || "gemini-3.1-flash-lite").replace(/'/g, "\\'")}',`);

          if (settings?.avoid_categories && settings.avoid_categories.length > 0) {
            fileContent = fileContent.replace(
              "'cron_token'       => wp_generate_password( 24, false ),",
              `'cron_token'       => wp_generate_password( 24, false ),\n            'avoid_categories' => ${avoidedCatsPhp},`
            );
          }
        }

        return { ...file, path, content: fileContent };
      });

      customizedFiles.forEach((file) => {
        rootFolder.file(file.path, file.content);
      });

      const trialLicenseContent = `========================================================================
Wp NewsMaster Premium Membership - 3-Day Free Trial License Key
========================================================================

Thank you for choosing Wp NewsMaster! 

To help you get started immediately, we have pre-attached a 3-Day Free 
Trial License Key inside this plugin bundle. 

Your 3-Day Free Trial License Key is:
------------------------------------------------------------------------
WPMS-3DAY-PRO1-3333
------------------------------------------------------------------------

How to Activate:
1. Upload and activate this plugin inside your WordPress Admin Dashboard.
2. Go to Settings > Wp NewsMaster.
3. In the license status card, paste the license key above.
4. Click "Activate License" to unlock all premium features instantly:
   - Access to ultra-smart Gemini 2.5 models
   - Customized copywriting tones and formats
   - XML sitemaps and instant index-pinging to Google and Bing
   - Faster background auto-publishing schedules (Every 5/15/30 Minutes)

Need Help?
Visit our Licensing Server acting as your secure update server for guides 
and instructions.

Happy Publishing!`;

      rootFolder.file("TRIAL-LICENSE.txt", trialLicenseContent);

      const content = await zip.generateAsync({ type: "blob" });
      const url = window.URL.createObjectURL(content);
      const a = document.createElement("a");
      a.href = url;
      a.download = `wpnewsmaster-v${currentVersion}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error("Client-side ZIP generation failed:", err);
      alert("Failed to generate ZIP: " + err);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col selection:bg-blue-100 selection:text-blue-950">
      <div className="hidden">v1.0.7-debug</div>
      {/* Global SaaS Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            
            {/* Logo */}
            <div 
              onClick={() => navigate("/")}
              className="flex items-center gap-2 cursor-pointer hover:opacity-90 select-none group transition-all"
            >
              <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center shadow-md shadow-blue-500/10 group-hover:scale-105 transition-all">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="font-black text-slate-900 tracking-tight text-sm uppercase block">
                  Wp NewsMaster
                </span>
                <span className="text-[10px] text-blue-600 font-extrabold uppercase tracking-wider block -mt-0.5">
                  AI News Publisher
                </span>
              </div>
            </div>

            {/* Header Navigation Tab Buttons */}
            <div className="hidden md:flex items-center space-x-2 bg-slate-100/90 border border-slate-200/60 p-1.5 rounded-2xl shadow-inner">
              <button
                onClick={() => navigate("/")}
                className={`px-5 py-2.5 text-sm sm:text-[15px] font-black rounded-xl tracking-wide transition-all duration-200 cursor-pointer ${
                  activePage === "home"
                    ? "bg-white text-blue-700 shadow-md shadow-slate-200/50 scale-102"
                    : "text-slate-700 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                Home
              </button>
              <button
                onClick={() => navigate("/about")}
                className={`px-5 py-2.5 text-sm sm:text-[15px] font-black rounded-xl tracking-wide transition-all duration-200 cursor-pointer ${
                  activePage === "about"
                    ? "bg-white text-blue-700 shadow-md shadow-slate-200/50 scale-102"
                    : "text-slate-700 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                About
              </button>
              <button
                onClick={() => navigate("/contact")}
                className={`px-5 py-2.5 text-sm sm:text-[15px] font-black rounded-xl tracking-wide transition-all duration-200 cursor-pointer ${
                  activePage === "contact"
                    ? "bg-white text-blue-700 shadow-md shadow-slate-200/50 scale-102"
                    : "text-slate-700 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                Contact
              </button>
              <button
                onClick={() => navigate("/user-guide")}
                className={`px-5 py-2.5 text-sm sm:text-[15px] font-black rounded-xl tracking-wide transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
                  activePage === "guide"
                    ? "bg-white text-blue-700 shadow-md shadow-slate-200/50 scale-102"
                    : "text-slate-700 hover:text-slate-900 hover:bg-slate-50"
                }`}
                id="header-user-guide-btn"
              >
                <BookOpen className="w-4 h-4 text-blue-600" />
                <span>User Guide</span>
              </button>
              <button
                onClick={() => navigate("/workspace")}
                className={`px-5 py-2.5 text-sm sm:text-[15px] font-black rounded-xl tracking-wide transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
                  activePage === "workspace"
                    ? "bg-white text-blue-700 shadow-md shadow-slate-200/50 scale-102"
                    : "text-slate-700 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <span>Interactive Platform</span>
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
              </button>
            </div>

            {/* Desktop Action Buttons */}
            <div className="hidden md:flex items-center space-x-3">
              <button
                onClick={() => setLanguage(language === "en" ? "bn" : "en")}
                className="group px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-slate-900 rounded-xl text-xs font-bold tracking-wide flex items-center gap-2 transition-all cursor-pointer shadow-sm hover:shadow active:scale-95"
                title={language === "en" ? "বাংলায় দেখুন" : "Switch to English"}
                id="header-lang-toggle-btn"
              >
                <Globe className="w-4 h-4 text-blue-600 group-hover:rotate-180 transition-transform duration-500" />
                <span className="uppercase tracking-widest">{language === "en" ? "EN" : "BN"}</span>
              </button>
              {customerUser ? (
                <>
                  <button
                    onClick={() => navigate("/customer-dashboard")}
                    className={`px-3 py-2 border rounded-lg text-xs font-bold tracking-wide flex items-center gap-1.5 transition-all cursor-pointer ${
                      activePage === "customer-dashboard"
                        ? "bg-blue-50 border-blue-200 text-blue-700 font-extrabold"
                        : "bg-white border-slate-200 hover:bg-slate-50 text-slate-700 hover:text-slate-900"
                    }`}
                  >
                    <User className="w-3.5 h-3.5 text-blue-600" />
                    <span>My Dashboard</span>
                  </button>
                  <button
                    onClick={handleCustomerLogout}
                    className="px-3 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-100 text-rose-700 rounded-lg text-xs font-bold tracking-wide flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <button
                  onClick={() => { setCustomerAuthTab("login"); setCustomerAuthOpen(true); }}
                  className="px-3 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 rounded-lg text-xs font-bold tracking-wide flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Customer Portal</span>
                </button>
              )}
              <button
                onClick={() => handleDownloadPluginZip()}
                className="px-4 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-lg shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
                id="global-download-zip-btn"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Plugin ZIP</span>
              </button>
            </div>

            {/* Mobile Menu Button */}
            <div className="md:hidden flex items-center space-x-2">
              <button
                onClick={() => setLanguage(language === "en" ? "bn" : "en")}
                className="p-2 bg-white rounded-xl border border-slate-200 text-slate-600 cursor-pointer shadow-sm active:scale-95 transition-all group"
                title={language === "en" ? "বাংলায় দেখুন" : "Switch to English"}
                id="mobile-lang-toggle-btn"
              >
                <Globe className="w-4 h-4 text-blue-600 group-hover:rotate-180 transition-transform duration-500" />
              </button>
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-200"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>

          </div>
        </div>

        {/* Mobile Navigation Panel */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-2 pb-4 space-y-2">
            {/* Mobile Navigation Links */}
            <div className="space-y-1 pb-2 border-b border-slate-100">
              <button
                onClick={() => { navigate("/"); setIsMobileMenuOpen(false); }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold tracking-wide transition-all ${
                  activePage === "home" ? "bg-blue-50 text-blue-700 font-extrabold" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                Home
              </button>
              <button
                onClick={() => { navigate("/about"); setIsMobileMenuOpen(false); }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold tracking-wide transition-all ${
                  activePage === "about" ? "bg-blue-50 text-blue-700 font-extrabold" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                About
              </button>
              <button
                onClick={() => { navigate("/contact"); setIsMobileMenuOpen(false); }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold tracking-wide transition-all ${
                  activePage === "contact" ? "bg-blue-50 text-blue-700 font-extrabold" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                Contact
              </button>
              <button
                onClick={() => { navigate("/user-guide"); setIsMobileMenuOpen(false); }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold tracking-wide transition-all ${
                  activePage === "guide" ? "bg-blue-50 text-blue-700 font-extrabold" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                User Guide
              </button>
              <button
                onClick={() => { navigate("/workspace"); setIsMobileMenuOpen(false); }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold tracking-wide transition-all flex items-center justify-between ${
                  activePage === "workspace" ? "bg-blue-50 text-blue-700 font-extrabold" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>Interactive Platform</span>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </button>
              {customerUser ? (
                <>
                  <button
                    onClick={() => { navigate("/customer-dashboard"); setIsMobileMenuOpen(false); }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold tracking-wide transition-all flex items-center gap-1.5 ${
                      activePage === "customer-dashboard" ? "bg-blue-50 text-blue-700 font-extrabold" : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <User className="w-3.5 h-3.5 text-blue-600" />
                    <span>My Dashboard</span>
                  </button>
                  <button
                    onClick={() => { handleCustomerLogout(); setIsMobileMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold tracking-wide text-rose-600 hover:bg-rose-50 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <button
                  onClick={() => { setCustomerAuthTab("login"); setCustomerAuthOpen(true); setIsMobileMenuOpen(false); }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold tracking-wide text-blue-600 hover:bg-blue-50 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Customer Login / Register</span>
                </button>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100">
              <button
                onClick={() => { handleDownloadPluginZip(); setIsMobileMenuOpen(false); }}
                className="w-full py-2.5 text-xs font-bold bg-slate-950 hover:bg-slate-900 text-white rounded-lg shadow-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Plugin ZIP</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main SaaS Screen Switcher */}
      <div className="flex-1">
        <AnimatePresence mode="wait">
          {activePage === "home" ? (
            <motion.div
              key="home-view"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8"
            >
              <LandingPage 
                onNavigateToDemo={handleNavigateToDemo} 
                language={language} 
                user={customerUser}
                onLoginSuccess={handleCustomerLogin}
                onOpenDashboard={() => setActivePage("customer-dashboard")}
              />
            </motion.div>
          ) : activePage === "about" ? (
            <motion.div
              key="about-view"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8"
            >
              <AboutPage language={language} />
            </motion.div>
          ) : activePage === "contact" ? (
            <motion.div
              key="contact-view"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8"
            >
              <ContactPage language={language} />
            </motion.div>
          ) : activePage === "guide" ? (
            <motion.div
              key="guide-view"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
            >
              <UserGuidePage language={language} />
            </motion.div>
          ) : activePage === "customer-dashboard" ? (
            <motion.div
              key="customer-dashboard-view"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8"
            >
              {authLoading ? (
                <div className="flex flex-col items-center justify-center py-20 space-y-4">
                  <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Loading Your Dashboard...</p>
                </div>
              ) : customerUser ? (
                <CustomerDashboardPortal 
                  user={customerUser} 
                  onLogout={handleCustomerLogout} 
                  language={language} 
                />
              ) : (
                <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center max-w-md mx-auto space-y-4 shadow-sm">
                  <div className="w-16 h-16 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mx-auto">
                    <User className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">Sign in required</h3>
                  <p className="text-sm text-slate-500">Please sign in to view your subscription dashboard and license keys.</p>
                  <button
                    onClick={() => { setCustomerAuthTab("login"); setCustomerAuthOpen(true); }}
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-md shadow-blue-500/20 transition-all active:scale-95"
                  >
                    Sign In to Portal
                  </button>
                </div>
              )}
            </motion.div>
          ) : !isWorkspaceUnlocked ? (
            <motion.div
              key="workspace-login-view"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
            >
            <WorkspaceLogin 
                language={language} 
                onUnlock={handleUnlockWorkspace} 
              />
            </motion.div>
          ) : (
            <motion.div
              key="workspace-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex flex-col md:flex-row min-h-[calc(100vh-4rem)]"
            >
              {/* Sidebar navigation */}
              <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col shrink-0">
                {/* Branding header */}
                <div className="p-6 border-b border-slate-100">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-sm">
                      <span className="text-white font-bold text-xs">AI</span>
                    </div>
                    <div>
                      <h1 className="font-bold text-xs tracking-tight text-slate-900 uppercase">
                        News Auto Publisher
                      </h1>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="text-[9px] text-blue-600 font-bold bg-blue-50 px-1.5 py-0.5 rounded tracking-wide">
                          WP DEV KIT
                        </span>
                        {workspaceRole === "admin" ? (
                          <span className="text-[9px] text-emerald-700 font-extrabold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100 tracking-wider">
                            ADMIN
                          </span>
                        ) : (
                          <span className="text-[9px] text-amber-700 font-extrabold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100 tracking-wider">
                            GUEST
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Navigation items */}
                <nav className="flex-1 p-4 space-y-1.5">
                  <button
                    onClick={() => setActiveTab("simulator")}
                    className={`w-full flex items-center px-4 py-3 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                      activeTab === "simulator"
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                    id="tab-simulator-btn"
                  >
                    <Sliders className="w-4 h-4 mr-3 opacity-80 shrink-0" />
                    Plugin Dashboard
                  </button>

                  <button
                    onClick={() => setActiveTab("posts")}
                    className={`w-full flex items-center px-4 py-3 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                      activeTab === "posts"
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                    id="tab-posts-btn"
                  >
                    <Database className="w-4 h-4 mr-3 opacity-80 shrink-0" />
                    wp_posts Table ({posts.length})
                  </button>

                  <button
                    onClick={() => setActiveTab("code")}
                    className={`w-full flex items-center px-4 py-3 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                      activeTab === "code"
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                    id="tab-code-btn"
                  >
                    <FileCode className="w-4 h-4 mr-3 opacity-80 shrink-0" />
                    WordPress Plugin Code
                  </button>
                </nav>

                {/* Sidebar footer status */}
                <div className="p-6 border-t border-slate-100 bg-slate-50/50">
                  <div className="flex items-center text-[10px] text-slate-500 font-bold tracking-wider">
                    <span className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></span>
                    SYSTEM MONITOR ACTIVE
                  </div>
                  <div className="mt-1 text-[9px] text-slate-400 uppercase tracking-widest font-mono">
                    V 2.1.0 PSR-12 COMPLIANT
                  </div>
                </div>
              </aside>

              {/* Main Column */}
              <main className="flex-1 flex flex-col min-w-0">
                
                {/* Top Header */}
                <header className="h-16 bg-white border-b border-slate-200 px-6 md:px-8 flex items-center justify-between shrink-0">
                  <div className="flex items-center space-x-3 text-xs md:text-sm">
                    <span className="font-medium text-slate-500">Platform Status</span>
                    <span className="text-slate-300">/</span>
                    <span className="font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                      Live & Ready
                    </span>
                  </div>

                  <div className="flex items-center space-x-3">
                    {/* Gemini Secret status indicator */}
                    <div className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-bold ${
                      isKeyConfigured 
                        ? "bg-green-50 border-green-100 text-green-800" 
                        : "bg-amber-50 border-amber-100 text-amber-800"
                    }`}>
                      <KeyRound className="w-3 h-3 shrink-0" />
                      <span>Gemini {isKeyConfigured ? "Connected" : "No Key Active"}</span>
                    </div>

                    {/* Lock Session Button */}
                    <button
                      onClick={() => {
                        localStorage.removeItem("isWorkspaceUnlocked");
                        localStorage.removeItem("workspaceRole");
                        localStorage.removeItem("workspaceToken");
                        setWorkspaceRole("guest");
                        setWorkspaceToken("");
                        setIsWorkspaceUnlocked(false);
                      }}
                      className="px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-md shadow-xs flex items-center gap-1.5 transition-all cursor-pointer mr-1"
                      title="Lock developer workspace"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Lock Session</span>
                    </button>

                    {/* Main ZIP Download */}
                    <button
                      onClick={() => handleDownloadPluginZip()}
                      className="px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-md shadow-sm flex items-center gap-1.5 transition-all animate-pulse cursor-pointer"
                      id="download-plugin-zip-btn"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Plugin ZIP
                    </button>
                  </div>
                </header>

                {/* Scrollable Container Space */}
                <div id="workspace-scroll-container" className="p-6 md:p-8 flex-1 space-y-8 overflow-y-auto">
                  
                  {/* Welcoming Dashboard Title Header */}
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-5">
                    <div>
                      <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest block mb-1">
                        Development Cloud Workspace
                      </span>
                      <h2 className="text-2xl font-bold text-slate-950 tracking-tight">
                        WordPress Plugin Licensing Server
                      </h2>
                      <p className="text-xs text-slate-500 leading-relaxed max-w-3xl mt-0.5">
                        Configure your parameters, fetch live news RSS channels, auto-translate via Gemini 3.5 Flash, and export clean PHP code packages instantly.
                      </p>
                    </div>
                  </div>

                  {/* Key warning if not configured */}
                  {!isKeyConfigured && (
                    <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-4 flex gap-3">
                      <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      <div className="text-xs">
                        <span className="font-bold text-amber-900 block mb-0.5">
                          {language === "bn" ? "জেমিনি এপিআই কি প্রয়োজন (Gemini API Key Required)" : "Gemini API Key Required"}
                        </span>
                        <span className="text-amber-800 leading-normal block">
                          {language === "bn" 
                            ? "সরাসরি এআই অনুবাদ এবং সারসংক্ষেপের সুবিধা পেতে, বাম পাশের সেটিংস প্যানেলে 'কি তৈরি করুন' বাটনে ক্লিক করে একটি টেস্ট কি তৈরি করুন অথবা সেটিংস উইন্ডোতে এপিআই কি (API Key) ইনপুট দিন।"
                            : "To perform live translation and summarization, go to the Settings panel in the simulator and click 'Generate Key' to generate a test key, or paste your real API key."}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Stats Grid - Directly inspired by "Clean Minimalism" markup and linked to live data */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                        Total Processed Posts
                      </div>
                      <div className="text-3xl font-light text-slate-900 flex items-baseline gap-2">
                        {posts.length} 
                        <span className="text-xs font-semibold text-green-500">Live DB</span>
                      </div>
                      <div className="mt-4 h-1 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-blue-500 transition-all duration-500" 
                          style={{ width: `${Math.min(100, Math.max(10, posts.length * 15))}%` }} 
                        />
                      </div>
                    </div>

                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                        Gemini Summaries
                      </div>
                      <div className="text-3xl font-light text-slate-900 flex items-baseline gap-2">
                        {posts.filter(p => p.status === "draft" || p.status === "publish").length} 
                        <span className="text-xs font-semibold text-slate-400">paraphrased</span>
                      </div>
                      <div className="mt-4 h-1 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-indigo-500 transition-all duration-500" 
                          style={{ width: `${Math.min(100, Math.max(10, posts.length * 20))}%` }} 
                        />
                      </div>
                    </div>

                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                        Duplicates Avoided
                      </div>
                      <div className="text-3xl font-light text-slate-900 flex items-baseline gap-2">
                        {Math.max(4, logs.filter(l => l.type === "warning" || l.message.includes("detected") || l.message.includes("Duplicate")).length)}
                        <span className="text-xs font-semibold text-blue-500">Auto Blocked</span>
                      </div>
                      <div className="mt-4 h-1 bg-slate-100 rounded-full overflow-hidden">
                        <div className="w-1/4 h-full bg-amber-500"></div>
                      </div>
                    </div>

                  </div>

                  {/* Active Tab Workspace Container */}
                  <div className="focus:outline-none">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeTab}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.12 }}
                        className="focus:outline-none"
                      >
                        {activeTab === "simulator" && settings && (
                          workspaceRole === "admin" && !isDeveloperAuthReady ? (
                            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center justify-center space-y-4">
                              <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                              <p className="text-slate-500 font-medium tracking-tight">Authenticating Admin Workspace...</p>
                            </div>
                          ) : (
                            <DashboardConsole
                              settings={settings}
                              logs={logs}
                              onUpdateSettings={handleUpdateSettings}
                              onClearLogs={handleClearLogs}
                              onTriggerCron={handleTriggerCron}
                              onFetchFeeds={handleFetchFeeds}
                              onProcessArticle={handleProcessArticle}
                              isProcessing={isProcessing}
                              isFetchingFeeds={isFetchingFeeds}
                              onActivateLicense={handleActivateLicense}
                              onDeactivateLicense={handleDeactivateLicense}
                              onUpdatePlugin={handleUpdatePluginVersion}
                              licensePresetKey={licensePresetKey}
                              onClearPresetKey={() => setLicensePresetKey("")}
                              onNavigatePage={setActivePage}
                              language={language}
                              role={workspaceRole}
                              isClientOnlyMode={isClientOnlyMode}
                              smartAiState={smartAiState}
                              onReloadSmartAi={loadSmartAiStatus}
                            />
                          )
                        )}

                        {activeTab === "posts" && (
                          <PublishedPosts
                            posts={posts}
                            onClear={workspaceRole === "admin" ? handleClearPosts : undefined}
                            onUpdatePost={handleUpdatePost}
                          />
                        )}

                        {activeTab === "code" && (
                          workspaceRole === "admin" ? (
                            <FileExplorer />
                          ) : (
                            <div className="bg-white border border-slate-200 rounded-3xl p-8 max-w-2xl mx-auto text-center space-y-6 shadow-md mt-4">
                              <div className="w-16 h-16 bg-amber-50 text-amber-500 border border-amber-200 rounded-full flex items-center justify-center mx-auto shadow-xs">
                                <Lock className="w-8 h-8 animate-bounce" />
                              </div>
                              <div className="space-y-2">
                                <h3 className="text-lg font-bold text-slate-900">
                                  WordPress Plugin Source Code is Locked
                                </h3>
                                <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                                  The raw WordPress PHP and translation engine source files are reserved for authorized administrators. Guest users can fully test the live simulator and view output posts.
                                </p>
                              </div>
                              
                              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-left space-y-2 max-w-sm mx-auto">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                                  How to unlock?
                                </span>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  Click the <strong>Lock Session</strong> button at the top right of this page, and log in with the authorized administrator credentials to view and inspect raw plugin files.
                                </p>
                              </div>
                            </div>
                          )
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Footnote developer credentials info block */}
                  <div className="mt-12 border-t border-slate-200 pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-400">
                    <div>
                      <span>Wp NewsMaster © 2026. Built with WordPress OOP and Gemini.</span>
                    </div>
                    <div className="flex items-center gap-4 font-semibold text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                        PSR-12 Compliant
                      </span>
                      <span className="flex items-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                        Secure Nonce Verification
                      </span>
                    </div>
                  </div>

                </div>
              </main>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Global SaaS Footer */}
      {activePage !== "workspace" && (
        <Footer 
          language={language} 
          onNavigatePage={(page) => {
            const pageToPathMap = {
              home: "/",
              about: "/about",
              contact: "/contact",
              guide: "/user-guide",
              workspace: "/workspace"
            };
            navigate(pageToPathMap[page]);
          }} 
          externalDocId={externalDocId}
          onSelectDoc={(docId) => {
            if (docId) {
              navigate(`/${docId === "license" ? "eula" : docId}`);
            } else {
              navigate("/");
            }
          }}
        />
      )}

      {/* Floating WhatsApp Support Button */}
      <a
        href="https://wa.me/8801631142394?text=Hello!%20I%20need%20help%20with%20Wp%20NewsMaster."
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-50 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full p-3.5 shadow-xl shadow-emerald-500/20 transition-all hover:scale-110 flex items-center justify-center group"
        id="whatsapp-support-floating-btn"
        title="Need Help? Chat with us on WhatsApp"
      >
        {/* Pulsing ring */}
        <span className="absolute inset-0 rounded-full border-2 border-emerald-400 opacity-0 group-hover:animate-ping pointer-events-none" />
        
        {/* Icon */}
        <svg className="w-6 h-6 relative z-10 shrink-0" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>
        
        {/* Label on Hover */}
        <span className="absolute right-16 bg-slate-900 text-white text-[11px] font-bold py-1.5 px-3 rounded-xl whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-all duration-300 pointer-events-none -translate-x-2 group-hover:translate-x-0">
          Need Help? Chat with us on WhatsApp
        </span>
      </a>

      {/* Customer Registration and Login Dialog */}
      <CustomerAuthModal
        isOpen={customerAuthOpen}
        onClose={() => setCustomerAuthOpen(false)}
        initialTab={customerAuthTab}
        onLoginSuccess={handleCustomerLogin}
      />

    </div>
  );
}
