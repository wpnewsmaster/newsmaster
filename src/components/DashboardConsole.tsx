/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  Play, RefreshCw, Terminal, Plus, Trash2, ArrowRight, Sparkles, 
  Settings, HelpCircle, CheckCircle2, AlertTriangle, ShieldAlert,
  KeyRound, ArrowUpRight, Facebook, MessageCircle, Mail, Zap,
  Globe, Activity, Check, X, XCircle, AlertCircle, Calendar, Wifi, WifiOff,
  Lock, Database, Coins, ChevronUp, ChevronDown, Sliders, Power, Edit2, Clock, FileText, User, LogOut, Loader2, ShieldCheck, CreditCard, Users
} from "lucide-react";
import { motion } from "motion/react";
import { SeedService } from "../lib/seed-service";
import jeehadAvatar from "../assets/images/jeehad_avatar_1782592292327.jpg";
import { getApiUrl, safeJson, getAdminHeaders } from "../lib/api-helper";
import { SimulatorService, generateOfficialWPMSLicense } from "../lib/simulator-service";
import { SystemHealthDashboard } from "./SystemHealthDashboard";
import { AdminOrderManager } from "./AdminOrderManager";
import { AdminPaymentSettings } from "./AdminPaymentSettings";
import { AdminCustomerRegistry } from "./AdminCustomerRegistry";
import { AdminSeoSettings } from "./AdminSeoSettings";
import { AdminPluginSettings } from "./AdminPluginSettings";
import { UserOrderHistory } from "./UserOrderHistory";
import { CustomerDashboardPortal } from "./CustomerDashboardPortal";
import { CustomerUser } from "../lib/auth-service";

function md5(string: string): string {
  function rotateLeft(lValue: number, iShiftBits: number) {
    return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits));
  }
  function addUnsigned(lX: number, lY: number) {
    const lX8 = lX & 0x80000000;
    const lY8 = lY & 0x80000000;
    const lX4 = lX & 0x40000000;
    const lY4 = lY & 0x40000000;
    const lResult = (lX & 0x3FFFFFFF) + (lY & 0x3FFFFFFF);
    if (lX4 & lY4) return lResult ^ 0x80000000 ^ lX8 ^ lY8;
    if (lX4 | lY4) {
      if (lResult & 0x40000000) return lResult ^ 0xC0000000 ^ lX8 ^ lY8;
      else return lResult ^ 0x40000000 ^ lX8 ^ lY8;
    } else return lResult ^ lX8 ^ lY8;
  }
  function F(x: number, y: number, z: number) { return (x & y) | (~x & z); }
  function G(x: number, y: number, z: number) { return (x & z) | (y & ~z); }
  function H(x: number, y: number, z: number) { return x ^ y ^ z; }
  function I(x: number, y: number, z: number) { return y ^ (x | ~z); }
  function FF(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(F(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function GG(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(G(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function HH(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(H(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function II(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(I(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function convertToWordArray(str: string) {
    const lMessageLength = str.length;
    const lNumberOfWords_temp1 = lMessageLength + 8;
    const lNumberOfWords_temp2 = (lNumberOfWords_temp1 - (lNumberOfWords_temp1 % 64)) / 64;
    const lNumberOfWords = (lNumberOfWords_temp2 + 1) * 16;
    const lWordArray = Array(lNumberOfWords).fill(0);
    let lByteCount = 0;
    while (lByteCount < lMessageLength) {
      const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
      const lBytePosition = (lByteCount % 4) * 8;
      lWordArray[lWordCount] = lWordArray[lWordCount] | (str.charCodeAt(lByteCount) << lBytePosition);
      lByteCount++;
    }
    const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
    const lBytePosition = (lByteCount % 4) * 8;
    lWordArray[lWordCount] = lWordArray[lWordCount] | (0x80 << lBytePosition);
    lWordArray[lNumberOfWords - 2] = lMessageLength << 3;
    lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29;
    return lWordArray;
  }
  function wordToHex(lValue: number) {
    let WordToHexValue = "";
    for (let lCount = 0; lCount <= 3; lCount++) {
      const lByte = (lValue >>> (lCount * 8)) & 255;
      const WordToHexValue_temp = "0" + lByte.toString(16);
      WordToHexValue = WordToHexValue + WordToHexValue_temp.substring(WordToHexValue_temp.length - 2);
    }
    return WordToHexValue;
  }
  let x = convertToWordArray(string);
  let a = 0x67452301; let b = 0xEFCDAB89; let c = 0x98BADCFE; let d = 0x10325476;
  const S11 = 7, S12 = 12, S13 = 17, S14 = 22;
  const S21 = 5, S22 = 9, S23 = 14, S24 = 20;
  const S31 = 4, S32 = 11, S33 = 16, S34 = 23;
  const S41 = 6, S42 = 10, S43 = 15, S44 = 21;
  for (let k = 0; k < x.length; k += 16) {
    const AA = a; const BB = b; const CC = c; const DD = d;
    a = FF(a, b, c, d, x[k + 0], S11, 0xD76AA478); d = FF(d, a, b, c, x[k + 1], S12, 0xE8C7B756); c = FF(c, d, a, b, x[k + 2], S13, 0x242070DB); b = FF(b, c, d, a, x[k + 3], S14, 0xC1BDCEEE);
    a = FF(a, b, c, d, x[k + 4], S11, 0xF57C0FAF); d = FF(d, a, b, c, x[k + 5], S12, 0x4787C62A); c = FF(c, d, a, b, x[k + 6], S13, 0xA8304613); b = FF(b, c, d, a, x[k + 7], S14, 0xFD469501);
    a = FF(a, b, c, d, x[k + 8], S11, 0x698098D8); d = FF(d, a, b, c, x[k + 9], S12, 0x8B44F7AF); c = FF(c, d, a, b, x[k + 10], S13, 0xFFFF5BB1); b = FF(b, c, d, a, x[k + 11], S14, 0x895CD7BE);
    a = FF(a, b, c, d, x[k + 12], S11, 0x6B901122); d = FF(d, a, b, c, x[k + 13], S12, 0xFD987193); c = FF(c, d, a, b, x[k + 14], S13, 0xA679438E); b = FF(b, c, d, a, x[k + 15], S14, 0x49B40821);
    a = GG(a, b, c, d, x[k + 1], S21, 0xF61E2562); d = GG(d, a, b, c, x[k + 6], S22, 0xC040B340); c = GG(c, d, a, b, x[k + 11], S23, 0x265E5A51); b = GG(b, c, d, a, x[k + 0], S24, 0xE9B6C7AA);
    a = GG(a, b, c, d, x[k + 5], S21, 0xD62F105D); d = GG(d, a, b, c, x[k + 10], S22, 0x2441453); c = GG(c, d, a, b, x[k + 15], S23, 0xD8A1E681); b = GG(b, c, d, a, x[k + 4], S24, 0xE7D3FBC8);
    a = GG(a, b, c, d, x[k + 9], S21, 0x21E1CDE6); d = GG(d, a, b, c, x[k + 14], S22, 0xC33707D6); c = GG(c, d, a, b, x[k + 3], S23, 0xF4D50D87); b = GG(b, c, d, a, x[k + 8], S24, 0x455A14ED);
    a = GG(a, b, c, d, x[k + 13], S21, 0xA9E3E905); d = GG(d, a, b, c, x[k + 2], S22, 0xFCEFA3F8); c = GG(c, d, a, b, x[k + 7], S23, 0x676F02D9); b = GG(b, c, d, a, x[k + 12], S24, 0x8D2A4C8A);
    a = HH(a, b, c, d, x[k + 5], S31, 0xFFFA3942); d = HH(d, a, b, c, x[k + 8], S32, 0x8771F681); c = HH(c, d, a, b, x[k + 11], S33, 0x6D9D6122); b = HH(b, c, d, a, x[k + 14], S34, 0xFDE5380C);
    a = HH(a, b, c, d, x[k + 1], S31, 0xA4BEEA44); d = HH(d, a, b, c, x[k + 4], S32, 0x4BDECFA9); c = HH(c, d, a, b, x[k + 7], S33, 0xF6BB4B60); b = HH(b, c, d, a, x[k + 10], S34, 0xBEBFBC70);
    a = HH(a, b, c, d, x[k + 13], S31, 0x289B7EC6); d = HH(d, a, b, c, x[k + 0], S32, 0xEAA127FA); c = HH(c, d, a, b, x[k + 3], S33, 0xD4EF3085); b = HH(b, c, d, a, x[k + 6], S34, 0x4881D05);
    a = HH(a, b, c, d, x[k + 9], S31, 0xD9D4D039); d = HH(d, a, b, c, x[k + 12], S32, 0xE6DB99E5); c = HH(c, d, a, b, x[k + 15], S33, 0x1FA27CF8); b = HH(b, c, d, a, x[k + 2], S34, 0xC4AC5665);
    a = II(a, b, c, d, x[k + 0], S41, 0xF4292244); d = II(d, a, b, c, x[k + 7], S42, 0x432AFF97); c = II(c, d, a, b, x[k + 14], S43, 0xAB9423A7); b = II(b, c, d, a, x[k + 5], S44, 0xFC93A039);
    a = II(a, b, c, d, x[k + 12], S41, 0x655B59C3); d = II(d, a, b, c, x[k + 3], S42, 0x8F0CCC92); c = II(c, d, a, b, x[k + 10], S43, 0xFFEFF47D); b = II(b, c, d, a, x[k + 1], S44, 0x85845DD1);
    a = II(a, b, c, d, x[k + 8], S41, 0x6FA87E4F); d = II(d, a, b, c, x[k + 15], S42, 0xFE2CE6E0); c = II(c, d, a, b, x[k + 6], S43, 0xA3014314); b = II(b, c, d, a, x[k + 13], S44, 0x4E0811A1);
    a = II(a, b, c, d, x[k + 4], S41, 0xF7537E82); d = II(d, a, b, c, x[k + 11], S42, 0xBD3AF235); c = II(c, d, a, b, x[k + 2], S43, 0x2AD7D2BB); b = II(b, c, d, a, x[k + 9], S44, 0xEB86D391);
    a = addUnsigned(a, AA); b = addUnsigned(b, BB); c = addUnsigned(c, CC); d = addUnsigned(d, DD);
  }
  return (wordToHex(a) + wordToHex(b) + wordToHex(c) + wordToHex(d)).toLowerCase();
}

interface SimulatedLog {
  time: string;
  type: "info" | "success" | "warning" | "error";
  message: string;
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

interface SimulatedSettings {
  api_key: string;
  api_keys?: string[];
  auto_select_model?: boolean;
  freshness_window_hours?: number;
  rss_feeds: string[];
  post_status: string;
  author_id: number;
  default_category: number;
  default_category_name?: string;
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

interface FeedItem {
  title: string;
  link: string;
  guid: string;
  description: string;
  content: string;
  image: string;
  source_feed: string;
}

interface DashboardConsoleProps {
  settings: SimulatedSettings;
  logs: SimulatedLog[];
  onUpdateSettings: (newSettings: Partial<SimulatedSettings>) => void;
  onClearLogs: () => void;
  onTriggerCron: () => Promise<void>;
  onFetchFeeds: () => Promise<FeedItem[]>;
  onProcessArticle: (item: FeedItem) => Promise<boolean>;
  isProcessing: boolean;
  isFetchingFeeds: boolean;
  onActivateLicense: (key: string, email: string) => Promise<{ success: boolean; error?: string }>;
  onDeactivateLicense: () => Promise<boolean>;
  onUpdatePlugin?: () => Promise<boolean>;
  licensePresetKey?: string;
  onClearPresetKey?: () => void;
  onNavigatePage?: (page: "home" | "about" | "contact" | "sandbox" | "guide") => void;
  language?: "en" | "bn";
  role?: "admin" | "guest";
  isClientOnlyMode?: boolean;
  smartAiState?: any;
  onReloadSmartAi?: () => void;
  customerUser?: CustomerUser | null;
  onCustomerLoginClick?: () => void;
  onCustomerLogoutClick?: () => void;
}

export function LicenseCountdown({ expiryStr }: { expiryStr?: string }) {
  const [timeLeft, setTimeLeft] = React.useState("");

  React.useEffect(() => {
    if (!expiryStr) {
      setTimeLeft("");
      return;
    }

    if (expiryStr.toLowerCase().includes("never") || expiryStr.toLowerCase().includes("lifetime")) {
      setTimeLeft("Lifetime License (Never Expires)");
      return;
    }

    const calculate = () => {
      const targetDate = new Date(expiryStr);
      if (isNaN(targetDate.getTime())) {
        // If it's a static string (e.g. "7 Days Remaining"), show it as is
        return expiryStr;
      }

      const diff = targetDate.getTime() - Date.now();
      if (diff <= 0) {
        return "Expired";
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((diff / 1000 / 60) % 60);
      const seconds = Math.floor((diff / 1000) % 60);

      const parts = [];
      if (days > 0) parts.push(`${days}d`);
      if (hours > 0 || days > 0) parts.push(`${hours}h`);
      parts.push(`${minutes}m`);
      parts.push(`${seconds}s`);

      const readableDate = targetDate.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
      return `${readableDate} (${parts.join(" ")} remaining)`;
    };

    setTimeLeft(calculate());
    const interval = setInterval(() => {
      setTimeLeft(calculate());
    }, 1000);

    return () => clearInterval(interval);
  }, [expiryStr]);

  return <span>{timeLeft || "N/A"}</span>;
}

const FEED_PRESETS = [
  {
    name: "Google News (Bangladesh)",
    url: "https://news.google.com/rss/search?q=bangladesh+technology&hl=bn&gl=BD&ceid=BD:bn"
  },
  {
    name: "TechCrunch (General)",
    url: "https://techcrunch.com/feed/"
  },
  {
    name: "BBC News (World)",
    url: "https://feeds.bbci.co.uk/news/world/rss.xml"
  }
];

export function DashboardConsole({
  settings,
  logs,
  onUpdateSettings,
  onClearLogs,
  onTriggerCron,
  onFetchFeeds,
  onProcessArticle,
  isProcessing,
  isFetchingFeeds,
  onActivateLicense,
  onDeactivateLicense,
  onUpdatePlugin,
  licensePresetKey,
  onClearPresetKey,
  onNavigatePage,
  language = "en",
  role = "guest",
  isClientOnlyMode = false,
  smartAiState,
  onReloadSmartAi,
  customerUser,
  onCustomerLoginClick,
  onCustomerLogoutClick,
}: DashboardConsoleProps) {
  const [newFeedUrl, setNewFeedUrl] = useState<string>("");
  const localWorkspaceFetch = async (input: string, init?: RequestInit): Promise<Response> => {
    const wRole = localStorage.getItem("workspaceRole") || "guest";
    const wToken = localStorage.getItem("workspaceToken") || "";
    const headers = new Headers(init?.headers);
    headers.set("x-workspace-role", wRole);
    headers.set("x-workspace-token", wToken);
    const targetUrl = getApiUrl(input);
    return fetch(targetUrl, { ...init, headers });
  };
  const [activeTab, setActiveTab] = useState<"health" | "control" | "feed" | "license-tracker" | "smart-ai" | "plans-admin" | "cron-manager" | "audit-logs" | "payment-management-admin" | "customers-admin" | "orders-admin" | "my-orders">(() => role === "admin" ? "health" : "feed");
  const [fetchedItems, setFetchedItems] = useState<FeedItem[]>([]);
  const [visibleFeedItems, setVisibleFeedItems] = useState<number>(5);
  const [processedItemGuids, setProcessedItemGuids] = useState<Set<string>>(new Set());
  const [rewritingGuid, setRewritingGuid] = useState<string | null>(null);

  // --- Central Cron & Audit Logs Admin States ---
  const [cronSites, setCronSites] = useState<any[]>([]);
  const [isCronSitesLoading, setIsCronSitesLoading] = useState<boolean>(false);
  const [simulatedLogs, setSimulatedLogs] = useState<any[]>([]);
  const [isLogsLoading, setIsLogsLoading] = useState<boolean>(false);
  const [cronSitesSearch, setCronSitesSearch] = useState<string>("");
  const [cronSitesFilter, setCronSitesFilter] = useState<string>("all");

  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isAuditLogsLoading, setIsAuditLogsLoading] = useState<boolean>(false);
  const [auditLogsFilter, setAuditLogsFilter] = useState<string>("all");

  const [pluginSettings, setPluginSettings] = useState<any>(null);

  useEffect(() => {
    const adminOnlyTabs = [
      "health",
      "control",
      "license-tracker",
      "smart-ai",
      "plans-admin",
      "orders-admin",
      "wallets-admin",
      "customers-admin",
      "cron-manager",
      "audit-logs",
      "payment-settings-admin",
      "payment-management-admin"
    ];
    if (role !== "admin" && adminOnlyTabs.includes(activeTab)) {
      setActiveTab("feed");
    }
  }, [role, activeTab]);

  const loadCronSites = async () => {
    setIsCronSitesLoading(true);
    try {
      const data = await SimulatorService.getCronSites();
      setCronSites(data || []);
      
      // Also load simulated logs for cron proof
      loadSimulatedLogs();
    } catch (e) {
      console.error("Failed to load cron sites:", e);
    } finally {
      setIsCronSitesLoading(false);
    }
  };

  const loadSimulatedLogs = async () => {
    setIsLogsLoading(true);
    try {
      const data = await SimulatorService.getSimulatedLogs();
      setSimulatedLogs(data || []);
    } catch (e) {
      console.error("Failed to load simulated logs:", e);
    } finally {
      setIsLogsLoading(false);
    }
  };

  const loadAuditLogs = async () => {
    setIsAuditLogsLoading(true);
    try {
      const data = await SimulatorService.getAuditLogs();
      setAuditLogs(data || []);
    } catch (e) {
      console.error("Failed to load audit logs:", e);
    } finally {
      setIsAuditLogsLoading(false);
    }
  };

  const toggleCronSite = async (id: string, currentEnabled: boolean) => {
    try {
      await SimulatorService.toggleCronSite(id, !currentEnabled);
      await loadCronSites();
      loadAuditLogs(); // Refresh audit logs
    } catch (e) {
      console.error("Failed to toggle cron site:", e);
    }
  };

  const deleteCronSite = async (id: string) => {
    try {
      await SimulatorService.deleteCronSite(id);
      await loadCronSites();
      loadAuditLogs(); // Refresh audit logs
    } catch (e) {
      console.error("Failed to delete cron site:", e);
    }
  };

  const retryCronSite = async (id: string) => {
    try {
      await SimulatorService.retryCronSite(id);
      loadAuditLogs(); // Refresh audit logs
      alert("Diagnostic ping test executed successfully!");
    } catch (e) {
      console.error("Failed to retry cron site:", e);
    }
  };

  useEffect(() => {
    if (activeTab === "cron-manager") {
      loadCronSites();
    } else if (activeTab === "audit-logs" && role === "admin") {
      loadAuditLogs();
    } else if (activeTab === "control" && role === "admin") {
      SimulatorService.getPluginVersionSettings().then(setPluginSettings);
    }
  }, [role, activeTab]);

  const [activationKey, setActivationKey] = useState<string>("");
  const [activationEmail, setActivationEmail] = useState<string>("");
  const [activationError, setActivationError] = useState<string>("");
  const [isActivating, setIsActivating] = useState<boolean>(false);
  const [isUpdatingPlugin, setIsUpdatingPlugin] = useState<boolean>(false);
  const [isSeeding, setIsSeeding] = useState<boolean>(false);

  const handleSeedData = async () => {
    if (!window.confirm("This will seed initial plans and payment methods into your Firestore database. Continue?")) return;
    setIsSeeding(true);
    try {
      await SeedService.seedAll();
      alert("Database seeded successfully! Please refresh or switch tabs to see the updates.");
      if (activeTab === "plans-admin") loadAdminPlans();
    } catch (err: any) {
      alert("Seeding failed: " + err.message);
    } finally {
      setIsSeeding(false);
    }
  };

  const [generatedLicense, setGeneratedLicense] = useState<{
    key: string;
    tier: string;
    email: string;
    saved: boolean;
    activated: boolean;
    validated: boolean;
    validationMessage: string;
  } | null>(null);
  const [generatorFeedback, setGeneratorFeedback] = useState<{ text: string; type: "success" | "error" | "" }>({ text: "", type: "" });

  // Site Licensing States
  const [sites, setSites] = useState<SimulatedLicenseSite[]>([]);
  const [isSitesLoading, setIsSitesLoading] = useState<boolean>(false);
  const [newSiteDomain, setNewSiteDomain] = useState<string>("");
  const [newSiteExpiry, setNewSiteExpiry] = useState<string>("");
  const [newSiteUploadStatus, setNewSiteUploadStatus] = useState<"success" | "error">("success");
  const [newSiteCustomError, setNewSiteCustomError] = useState<string>("");
  const [siteErrorMsg, setSiteErrorMsg] = useState<string>("");
  const [siteSuccessMsg, setSiteSuccessMsg] = useState<string>("");
  const [testingSiteId, setTestingSiteId] = useState<string | null>(null);

  const [newApiKeyInput, setNewApiKeyInput] = useState<string>(" ");
  const [isRunningRetries, setIsRunningRetries] = useState<boolean>(false);

  // Plans Admin Console States and Core CRUD logic
  const [adminPlans, setAdminPlans] = useState<any[]>([]);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any | null>(null);
  const [planId, setPlanId] = useState("");
  const [planName, setPlanName] = useState("");
  const [planNameBn, setPlanNameBn] = useState("");
  const [planPrice, setPlanPrice] = useState<number>(19);
  const [planDuration, setPlanDuration] = useState("1 month");
  const [planFeatures, setPlanFeatures] = useState("");
  const [planBadge, setPlanBadge] = useState("");
  const [planColor, setPlanColor] = useState("blue");
  const [planEnabled, setPlanEnabled] = useState(true);
  const [planKey, setPlanKey] = useState("");
  const [planPrefix, setPlanPrefix] = useState("");
  const [planPattern, setPlanPattern] = useState("");
  const [planDurationDays, setPlanDurationDays] = useState<number>(30);
  const [planDownloadLimit, setPlanDownloadLimit] = useState<number>(100);
  const [planAiQuota, setPlanAiQuota] = useState<number>(500);
  const [planAllowedWallets, setPlanAllowedWallets] = useState<string[]>([]);
  const [allWallets, setAllWallets] = useState<any[]>([]);
  const [planPresetType, setPlanPresetType] = useState("custom");
  const [isSavingPlan, setIsSavingPlan] = useState(false);
  const [plansError, setPlansError] = useState("");
  const [showDeletedPlans, setShowDeletedPlans] = useState(false);

  const loadAdminPlans = async () => {
    try {
      const data = await SimulatorService.getPlans(showDeletedPlans);
      setAdminPlans(data || []);
      
      // Also load wallets to allow linking
      const walletData = await SimulatorService.getPaymentMethods();
      setAllWallets(walletData || []);
    } catch (e: any) {
      console.error("Failed to load plans in admin panel:", e);
    }
  };

  const handleRestorePlan = async (id: string) => {
    try {
      await SimulatorService.restorePlan(id);
      await loadAdminPlans();
    } catch (err: any) {
      alert("Restore failed: " + err.message);
    }
  };

  useEffect(() => {
    if (role === "admin" && activeTab === "plans-admin") {
      loadAdminPlans();
    }
  }, [role, activeTab, showDeletedPlans]);

  const handleOpenCreateModal = () => {
    setEditingPlan(null);
    setPlanId("");
    setPlanName("");
    setPlanNameBn("");
    setPlanPrice(19);
    setPlanDuration("1 month");
    setPlanFeatures("");
    setPlanBadge("");
    setPlanColor("blue");
    setPlanEnabled(true);
    setPlanKey("");
    setPlanPrefix("");
    setPlanPattern("");
    setPlanDurationDays(30);
    setPlanDownloadLimit(100);
    setPlanAiQuota(500);
    setPlanAllowedWallets([]);
    setPlanPresetType("custom");
    setPlansError("");
    setIsPlanModalOpen(true);
  };

  const handleOpenEditModal = (plan: any) => {
    setEditingPlan(plan);
    setPlanId(plan.id);
    setPlanName(plan.name);
    setPlanNameBn(plan.nameBn || plan.name);
    setPlanPrice(plan.price);
    setPlanDuration(plan.duration || "1 month");
    setPlanFeatures(Array.isArray(plan.features) ? plan.features.join("\n") : "");
    setPlanBadge(plan.badge || "");
    setPlanColor(plan.color || "blue");
    setPlanEnabled(plan.enabled !== false);
    setPlanKey(plan.key || "");
    setPlanPrefix(plan.prefix || "");
    setPlanPattern(plan.pattern || "");
    setPlanDurationDays(plan.durationDays || 30);
    setPlanDownloadLimit(plan.downloadLimit || 100);
    setPlanAiQuota(plan.aiQuota || 500);
    setPlanAllowedWallets(plan.allowedWallets || []);
    setPlanPresetType("custom");
    setPlansError("");
    setIsPlanModalOpen(true);
  };

  const handlePresetChange = (presetVal: string) => {
    setPlanPresetType(presetVal);
    if (presetVal === "custom") {
      return;
    }
    
    const presets: Record<string, any> = {
      "3days": { 
        id: "3day", name: "3 Days Premium Trial", nameBn: "৩ দিন প্রিমিয়াম ট্রায়াল", price: 0, duration: "3 days", 
        prefix: "3DAY", pattern: "WPMS-3DAY-XXXX", key: "WPMS-3DAY-PRO1-3333", badge: "Trial", color: "slate",
        durationDays: 3, downloadLimit: 5, aiQuota: 50
      },
      "1month": { 
        id: "1mon", name: "1-Month Premium Plan", nameBn: "১-মাস প্রিমিয়াম প্ল্যান", price: 30, duration: "1 month", 
        prefix: "1MON", pattern: "WPMS-1MON-XXXX", key: "WPMS-1MON-PRO1-1111", badge: "Starter", color: "blue",
        durationDays: 30, downloadLimit: 100, aiQuota: 500
      },
      "3months": { 
        id: "3mon", name: "3-Month Premium Plan", nameBn: "৩-মাস প্রিমিয়াম প্ল্যান", price: 49, duration: "3 months", 
        prefix: "3MON", pattern: "WPMS-3MON-XXXX", key: "WPMS-3MON-PRO1-2222", badge: "Popular", color: "blue",
        durationDays: 90, downloadLimit: 350, aiQuota: 2000
      },
      "6months": { 
        id: "6mon", name: "6-Month Premium Plan", nameBn: "৬-মাস প্রিমিয়াম প্ল্যান", price: 79, duration: "6 months", 
        prefix: "6MON", pattern: "WPMS-6MON-XXXX", key: "WPMS-6MON-PRO1-3333", badge: "Best Value", color: "rose",
        durationDays: 180, downloadLimit: 800, aiQuota: 5000
      },
      "1year": { 
        id: "1yer", name: "1 Year Premium Plan", nameBn: "১ বছর প্রিমিয়াম প্ল্যান", price: 120, duration: "1 year", 
        prefix: "1YEAR", pattern: "WPMS-1YEAR-XXXX", key: "WPMS-1YER-PRO1-4444", badge: "Yearly Save", color: "amber",
        durationDays: 365, downloadLimit: 2000, aiQuota: 12000
      },
      "3years": { 
        id: "3yer", name: "3 Years Premium Plan", nameBn: "৩ বছর প্রিমিয়াম প্ল্যান", price: 199, duration: "3 years", 
        prefix: "3YEAR", pattern: "WPMS-3YEAR-XXXX", key: "WPMS-3YER-PRO1-5555", badge: "Super Save", color: "emerald",
        durationDays: 1095, downloadLimit: 6000, aiQuota: 40000
      },
      "lifetime": { 
        id: "lifetime", name: "Lifetime Elite Agency", nameBn: "আজীবন কুপন এজেন্সি", price: 299, duration: "lifetime", 
        prefix: "LIFE", pattern: "WPMS-LIFE-XXXX", key: "WPMS-LIFE-PRO1-9999", badge: "Agency", color: "purple",
        durationDays: 9999, downloadLimit: 99999, aiQuota: 999999
      }
    };

    const p = presets[presetVal];
    if (p) {
      setPlanId(p.id);
      setPlanName(p.name);
      setPlanNameBn(p.nameBn);
      setPlanPrice(p.price);
      setPlanDuration(p.duration);
      setPlanPrefix(p.prefix);
      setPlanPattern(p.pattern);
      setPlanKey(p.key);
      setPlanBadge(p.badge);
      setPlanColor(p.color);
      setPlanDurationDays(p.durationDays);
      setPlanDownloadLimit(p.downloadLimit);
      setPlanAiQuota(p.aiQuota);
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlansError("");
    setIsSavingPlan(true);

    try {
      const featuresArray = planFeatures.split("\n").map(f => f.trim()).filter(f => f !== "");
      const payload = {
        id: planId,
        name: planName,
        nameBn: planNameBn,
        price: Number(planPrice),
        duration: planDuration,
        features: featuresArray,
        badge: planBadge,
        color: planColor,
        enabled: planEnabled,
        key: planKey || undefined,
        prefix: planPrefix || undefined,
        pattern: planPattern || undefined,
        durationDays: Number(planDurationDays),
        downloadLimit: Number(planDownloadLimit),
        aiQuota: Number(planAiQuota),
        allowedWallets: planAllowedWallets
      };

      await SimulatorService.savePlan(payload);
      await loadAdminPlans();
      setIsPlanModalOpen(false);
      setEditingPlan(null);
    } catch (err: any) {
      setPlansError(err.message || "Failed to save plan.");
    } finally {
      setIsSavingPlan(false);
    }
  };

  const handleDeletePlan = async (id: string) => {
    console.log("Delete button clicked (handleDeletePlan)");
    console.log("Plan ID to delete:", id);
    if (role !== "admin") {
      console.warn("Permission denied. Only Admins can delete plans.");
      return;
    }

    const plan = adminPlans.find(p => p.id === id);
    const isAlreadySoftDeleted = plan?.deleted === true;
    
    // In iframe preview, window.confirm is often blocked and returns false immediately, aborting the delete.
    // Removed to allow delete to proceed.
    console.log("Proceeding with delete (bypassing window.confirm for iframe compatibility)");

    try {
      // If already soft deleted, do a permanent delete. Otherwise do a soft delete.
      console.log("Calling SimulatorService.deletePlan()");
      await SimulatorService.deletePlan(id, !isAlreadySoftDeleted);
      console.log("deletePlan completed successfully in SimulatorService");
      await loadAdminPlans();
    } catch (err: any) {
      console.error("Action failed in handleDeletePlan:", err);
    }
  };

  const handleReorderPlan = async (id: string, direction: "up" | "down") => {
    const idx = adminPlans.findIndex(p => p.id === id);
    if (idx === -1) return;

    const newPlans = [...adminPlans];
    if (direction === "up" && idx > 0) {
      const temp = newPlans[idx];
      newPlans[idx] = newPlans[idx - 1];
      newPlans[idx - 1] = temp;
    } else if (direction === "down" && idx < newPlans.length - 1) {
      const temp = newPlans[idx];
      newPlans[idx] = newPlans[idx + 1];
      newPlans[idx + 1] = temp;
    } else {
      return;
    }

    try {
      await SimulatorService.reorderPlans(newPlans.map(p => p.id));
      await loadAdminPlans();
    } catch (err: any) {
      console.error("Reordering failed:", err);
    }
  };

  const handleTogglePlanEnabled = async (id: string, currentStatus: boolean) => {
    try {
      // Find the plan in adminPlans state to get the full object
      const planToUpdate = adminPlans.find(p => p.id === id);
      if (planToUpdate) {
        await SimulatorService.savePlan({ ...planToUpdate, enabled: !currentStatus });
        await loadAdminPlans();
      }
    } catch (err: any) {
      alert("Toggle status failed: " + err.message);
    }
  };

  const handleConfigureItem = (itemKey: string) => {
    setActiveTab("control");
    
    let targetId = "";
    if (itemKey === "license") targetId = "license-key-activation-card";
    else if (itemKey === "gemini") targetId = "gemini-api-key-setup-card";
    else if (itemKey === "rss") targetId = "rss-feed-manager-card";
    else if (itemKey === "category") targetId = "category-mapping-card";
    else if (itemKey === "publish") targetId = "publish-status-card";
    else if (itemKey === "cron" || itemKey === "scheduler") targetId = "publishing-interval-card";
    else if (itemKey === "image") targetId = "image-harvesting-card";
    else if (itemKey === "openai") targetId = "openai-api-card";
    else if (itemKey === "duplicate") targetId = "duplicate-protection-card";
    else if (itemKey === "rewrite") targetId = "ai-rewrite-card";
    else if (itemKey === "translation") targetId = "translation-ready-card";
    else if (itemKey === "language") targetId = "language-configured-card";
    else if (itemKey === "notification") targetId = "notification-system-card";
    else if (itemKey === "database") targetId = "database-ready-card";

    if (!targetId) return;

    // Retry polling loop: checks every 50ms for up to 20 times (1 second max) to find the rendered DOM element
    let attempts = 0;
    const maxAttempts = 20;
    const intervalTime = 50;

    const pollInterval = setInterval(() => {
      attempts++;
      const el = document.getElementById(targetId);
      if (el) {
        clearInterval(pollInterval);
        
        // Robust Scroll Strategy 1: Native scrollIntoView
        el.scrollIntoView({ behavior: "smooth", block: "center" });

        // Robust Scroll Strategy 2: Manual scroll calculation for the scrollable workspace container
        const workspace = document.getElementById("workspace-scroll-container");
        if (workspace) {
          try {
            const topPos = el.offsetTop;
            workspace.scrollTo({
              top: topPos - 120,
              behavior: "smooth"
            });
          } catch (err) {
            // Fallback for older engines
            workspace.scrollTop = el.offsetTop - 120;
          }
        }

        // Add visual indicator styling
        el.classList.add("ring-4", "ring-amber-500", "ring-offset-2", "animate-pulse");
        setTimeout(() => {
          el.classList.remove("ring-4", "ring-amber-500", "ring-offset-2", "animate-pulse");
        }, 3000);
      } else if (attempts >= maxAttempts) {
        clearInterval(pollInterval);
        console.warn(`[Wp NewsMaster Health Center] Scrolling failed: Element with ID "${targetId}" not found in Control Panel.`);
      }
    }, intervalTime);
  };

  const fetchSites = async () => {
    setIsSitesLoading(true);
    if (isClientOnlyMode) {
      let localSitesStr = localStorage.getItem("licenseSites");
      let localSites: SimulatedLicenseSite[] = [];
      if (localSitesStr) {
        localSites = JSON.parse(localSitesStr);
      } else {
        localSites = [
          { id: "1", domain: "prothom-alo-clone.com", status: "active", expiryDate: "2027-12-31", newsUploadStatus: "success", lastUploadError: undefined, activatedAt: "2026-06-25" },
          { id: "2", domain: "bdnews24-sandbox.net", status: "active", expiryDate: "2028-06-15", newsUploadStatus: "success", lastUploadError: undefined, activatedAt: "2026-06-27" }
        ];
        localStorage.setItem("licenseSites", JSON.stringify(localSites));
      }
      setSites(localSites);
      setIsSitesLoading(false);
      return;
    }

    try {
      const res = await fetch(getApiUrl("/api/simulator/license-sites"), {
        headers: getAdminHeaders()
      });
      const data = await safeJson(res);
      if (data.sites) {
        setSites(data.sites);
      }
    } catch (err) {
      console.warn("Server unreachable. Falling back to local sites:", err);
      let localSitesStr = localStorage.getItem("licenseSites");
      let localSites: SimulatedLicenseSite[] = [];
      if (localSitesStr) {
        localSites = JSON.parse(localSitesStr);
      } else {
        localSites = [
          { id: "1", domain: "prothom-alo-clone.com", status: "active", expiryDate: "2027-12-31", newsUploadStatus: "success", lastUploadError: undefined, activatedAt: "2026-06-25" },
          { id: "2", domain: "bdnews24-sandbox.net", status: "active", expiryDate: "2028-06-15", newsUploadStatus: "success", lastUploadError: undefined, activatedAt: "2026-06-27" }
        ];
        localStorage.setItem("licenseSites", JSON.stringify(localSites));
      }
      setSites(localSites);
    } finally {
      setIsSitesLoading(false);
    }
  };

  useEffect(() => {
    fetchSites();
  }, [settings.license_key]);

  useEffect(() => {
    if (licensePresetKey) {
      setActivationKey(licensePresetKey);
      setActivationEmail("test-client@newsauto.com");
      setActivationError("");
      if (onClearPresetKey) {
        onClearPresetKey();
      }
    }
  }, [licensePresetKey, onClearPresetKey]);

  const handleToggleSiteStatus = async (id: string) => {
    setSiteErrorMsg("");
    setSiteSuccessMsg("");
    if (isClientOnlyMode) {
      const updated = sites.map(s => s.id === id ? { ...s, status: s.status === "active" ? "inactive" as const : "active" as const } : s);
      setSites(updated);
      localStorage.setItem("licenseSites", JSON.stringify(updated));
      setSiteSuccessMsg("Site active status toggled successfully!");
      setTimeout(() => setSiteSuccessMsg(""), 3000);
      return;
    }

    try {
      const res = await fetch(getApiUrl("/api/simulator/license-sites/toggle"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAdminHeaders()
        },
        body: JSON.stringify({ id })
      });
      const data = await safeJson(res);
      if (data.success && data.sites) {
        setSites(data.sites);
        setSiteSuccessMsg("Site active status toggled successfully!");
        setTimeout(() => setSiteSuccessMsg(""), 3000);
      }
    } catch (err) {
      console.error(err);
      setSiteErrorMsg("Network error toggling status.");
    }
  };

  const handleDeleteSite = async (id: string) => {
    if (isClientOnlyMode) {
      const updated = sites.filter(s => s.id !== id);
      setSites(updated);
      localStorage.setItem("licenseSites", JSON.stringify(updated));
      setSiteSuccessMsg("Site successfully detached!");
      setTimeout(() => setSiteSuccessMsg(""), 3000);
      return;
    }

    try {
      const res = await fetch(getApiUrl("/api/simulator/license-sites/delete"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAdminHeaders()
        },
        body: JSON.stringify({ id })
      });
      const data = await safeJson(res);
      if (data.success && data.sites) {
        setSites(data.sites);
        setSiteSuccessMsg("Site successfully detached!");
        setTimeout(() => setSiteSuccessMsg(""), 3000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddSite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSiteErrorMsg("");
    setSiteSuccessMsg("");
    if (!newSiteDomain) {
      setSiteErrorMsg("Please enter a domain name.");
      return;
    }

    try {
      await SimulatorService.addLicenseSite({
        domain: newSiteDomain,
        expiryDate: newSiteExpiry || undefined,
        newsUploadStatus: newSiteUploadStatus,
        lastUploadError: newSiteUploadStatus === "error" ? newSiteCustomError : undefined
      });
      const updatedSites = await SimulatorService.getLicenseSites();
      setSites(updatedSites);
      setNewSiteDomain("");
      setNewSiteExpiry("");
      setNewSiteCustomError("");
      setSiteSuccessMsg(`Domain "${newSiteDomain}" added to your license successfully!`);
      setTimeout(() => setSiteSuccessMsg(""), 4000);
    } catch (err) {
      console.error(err);
      setSiteErrorMsg("Network error adding domain.");
    }
  };

  const handleUnbindSite = async (domain: string) => {
    if (!window.confirm(`Are you sure you want to FORCE UNBIND ${domain}? This will deactivate the plugin on that site and allow the license to be reused.`)) return;
    
    try {
      const { query, collection, where, getDocs } = await import("firebase/firestore");
      const { db } = await import("../lib/firebase");
      const ordersQ = query(collection(db, "orders"), where("boundDomain", "==", domain), where("status", "==", "approved"));
      const snap = await getDocs(ordersQ);
      
      if (!snap.empty) {
        await SimulatorService.resetLicenseBinding(snap.docs[0].id);
        setSiteSuccessMsg(`Domain ${domain} unbound successfully. License is now floating.`);
        // Refresh site registry
        const updatedSites = await SimulatorService.getLicenseSites();
        setSites(updatedSites);
      } else {
        setSiteSuccessMsg(`Site record ${domain} detached.`);
        // Just delete from simulated list if no order found
        const updatedSites = sites.filter(s => s.domain !== domain);
        setSites(updatedSites);
      }
    } catch (e: any) {
      setSiteErrorMsg(e.message);
    }
  };

  const handleTestSiteUpload = async (id: string, targetStatus: "success" | "error", customError?: string) => {
    setTestingSiteId(id);
    setSiteSuccessMsg("");
    setSiteErrorMsg("");
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      if (isClientOnlyMode) {
        const updated = sites.map(s => {
          if (s.id === id) {
            return {
              ...s,
              newsUploadStatus: targetStatus,
              lastUploadError: targetStatus === "error" ? (customError || "REST API payload handshake timeout.") : undefined
            };
          }
          return s;
        });
        setSites(updated);
        localStorage.setItem("licenseSites", JSON.stringify(updated));
        const targetSite = updated.find((s: any) => s.id === id);
        if (targetStatus === "success") {
          setSiteSuccessMsg(`⚡ Diagnostic successful for ${targetSite?.domain}! Automated news post created successfully.`);
        } else {
          setSiteErrorMsg(`⚠️ Diagnostic failed for ${targetSite?.domain}: ${customError || "REST API connection refused."}`);
        }
        return;
      }

      const res = await fetch(getApiUrl("/api/simulator/license-sites/test-upload"), {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...getAdminHeaders()
        },
        body: JSON.stringify({ id, targetStatus, customError })
      });
      const data = await safeJson(res);
      if (data.success && data.sites) {
        setSites(data.sites);
        const targetSite = data.sites.find((s: any) => s.id === id);
        if (targetStatus === "success") {
          setSiteSuccessMsg(`⚡ Diagnostic successful for ${targetSite?.domain}! Automated news post created successfully.`);
        } else {
          setSiteErrorMsg(`⚠️ Diagnostic failed for ${targetSite?.domain}: ${customError || "REST API connection refused."}`);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setTestingSiteId(null);
    }
  };

  const handlePluginUpdateAction = async () => {
    if (!onUpdatePlugin) return;
    setIsUpdatingPlugin(true);
    await new Promise(resolve => setTimeout(resolve, 1500));
    await onUpdatePlugin();
    setIsUpdatingPlugin(false);
  };

  const handleGenerateLicense = async (tier: string) => {
    const key = generateOfficialWPMSLicense(tier);
    setActivationKey(key);
    const email = "test-client@newsauto.com";
    setActivationEmail(email);
    setActivationError("");

    setGeneratedLicense({
      key,
      tier,
      email,
      saved: false,
      activated: false,
      validated: false,
      validationMessage: "",
    });

    try {
      const res = await localWorkspaceFetch("/api/simulator/free-license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          tier,
          license_key: key,
        }),
      });
      const data = await safeJson(res);
      if (data.key) {
        setGeneratedLicense(prev => prev ? { ...prev, saved: true } : null);
        setGeneratorFeedback({ text: "✓ License saved to server DB successfully!", type: "success" });
      }
    } catch (e: any) {
      setGeneratorFeedback({ text: `Failed to auto-save key: ${e.message}`, type: "error" });
    }
  };

  const handleAddFeed = (url: string) => {
    if (!url || !url.startsWith("http")) return;
    const currentFeeds = settings.rss_feeds || [];
    if (currentFeeds.includes(url)) return;
    onUpdateSettings({ rss_feeds: [...currentFeeds, url] });
    setNewFeedUrl("");
  };

  const handleRemoveFeed = (idx: number) => {
    const currentFeeds = settings.rss_feeds || [];
    const updated = currentFeeds.filter((_, i) => i !== idx);
    onUpdateSettings({ rss_feeds: updated });
  };

  const handleLoadPreset = (url: string) => {
    const currentFeeds = settings.rss_feeds || [];
    if (currentFeeds.includes(url)) return;
    onUpdateSettings({ rss_feeds: [...currentFeeds, url] });
  };

  const handleFetchClick = async () => {
    const items = await onFetchFeeds();
    setFetchedItems(items);
    setVisibleFeedItems(5);
    setActiveTab("feed");
  };

  const handleUpdateItemImage = (idx: number, newImageUrl: string) => {
    setFetchedItems(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], image: newImageUrl };
      return updated;
    });
  };

  const handleProcessClick = async (item: FeedItem) => {
    setRewritingGuid(item.guid);
    const success = await onProcessArticle(item);
    setRewritingGuid(null);
    if (success) {
      setProcessedItemGuids(prev => {
        const next = new Set(prev);
        next.add(item.guid);
        return next;
      });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="simulator-console-dashboard">
      {/* Left Column: Settings and Triggers (7 cols) */}
      <div className="lg:col-span-7 flex flex-col gap-6">
        
        {/* User Guide and Live Support CTA Banner */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center shrink-0 shadow-xs">
              <HelpCircle className="w-5 h-5 text-blue-600" />
            </div>
            <div className="text-xs">
              <strong className="text-slate-900 block mb-0.5 font-bold text-sm">
                {language === "bn" ? "সহায়তা প্রয়োজন? অফিশিয়াল ইউজার গাইডটি পড়ুন" : "Need Help? Read the Official User Guide"}
              </strong>
              <span className="text-slate-600 leading-normal block">
                {language === "bn" 
                  ? "প্লাগইন ইনস্টলেশন, আরএসএস সোর্সিং, রাইটিং টোন, সঠিক ক্যাটাগরি ম্যাপিং এবং লাইভ হোয়াটসঅ্যাপ সাপোর্ট (+৮৮০১৬০০২৯৪৪৯৪) পেতে এখনই গাইডটি ওপেন করুন।"
                  : "Read the setup instructions for plugin installation, RSS sourcing, custom categories, tone mapping, and access live WhatsApp support (+8801631142394)."}
              </span>
            </div>
          </div>
          {onNavigatePage && (
            <button
              onClick={() => onNavigatePage("guide")}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-sm transition-all cursor-pointer shrink-0 whitespace-nowrap"
              id="dashboard-open-guide-btn"
            >
              {language === "bn" ? "ইউজার গাইড ওপেন করুন ↗" : "Open User Guide ↗"}
            </button>
          )}
        </div>

        {/* Smart AI Helper Functions */}
        {(() => {
          (window as any).handleAddApiKey = () => {
            if (!newApiKeyInput.trim()) return;
            const currentKeys = smartAiState?.api_keys || [];
            if (!currentKeys.includes(newApiKeyInput.trim())) {
              const updatedKeys = [...currentKeys, newApiKeyInput.trim()];
              onUpdateSettings({ api_keys: updatedKeys });
              setNewApiKeyInput("");
              setTimeout(() => {
                if (onReloadSmartAi) onReloadSmartAi();
              }, 500);
            }
          };

          (window as any).handleRemoveApiKey = (keyToRemove: string) => {
            const currentKeys = smartAiState?.api_keys || [];
            const updatedKeys = currentKeys.filter((k: string) => k !== keyToRemove);
            onUpdateSettings({ api_keys: updatedKeys });
            setTimeout(() => {
              if (onReloadSmartAi) onReloadSmartAi();
            }, 500);
          };

          (window as any).handleToggleAutoSelect = () => {
            const currentVal = !!smartAiState?.auto_select_model;
            onUpdateSettings({ auto_select_model: !currentVal });
            setTimeout(() => {
              if (onReloadSmartAi) onReloadSmartAi();
            }, 500);
          };

          (window as any).handleUpdateFreshness = (hours: number) => {
            onUpdateSettings({ freshness_window_hours: hours });
            setTimeout(() => {
              if (onReloadSmartAi) onReloadSmartAi();
            }, 500);
          };

          (window as any).handleClearRetryQueue = async () => {
            try {
              const res = await fetch(getApiUrl("/api/simulator/retry-queue/clear"), { method: "POST" });
              if (res.ok) {
                if (onReloadSmartAi) onReloadSmartAi();
              }
            } catch (err) {
              console.error("Failed to clear retry queue:", err);
            }
          };

          (window as any).handleRunRetryQueue = async () => {
            setIsRunningRetries(true);
            try {
              const res = await fetch(getApiUrl("/api/simulator/retry-queue/run"), { method: "POST" });
              if (res.ok) {
                if (onReloadSmartAi) onReloadSmartAi();
              }
            } catch (err) {
              console.error("Failed to run retry queue:", err);
            } finally {
              setIsRunningRetries(false);
            }
          };
          return null;
        })()}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-px overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab("health")}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "health"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
            id="tab-btn-health"
          >
            <Activity className="w-3.5 h-3.5" />
            System Health Monitor
          </button>
          <button
            onClick={() => setActiveTab("control")}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all whitespace-nowrap ${
              activeTab === "control"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
            id="tab-btn-control"
          >
            Settings & Control Panel
          </button>
          <button
            onClick={() => {
              setActiveTab("feed");
              if (fetchedItems.length === 0) {
                handleFetchClick();
              }
            }}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative whitespace-nowrap ${
              activeTab === "feed"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
            id="tab-btn-feed"
          >
            Discovered Feed Items
            {fetchedItems.length > 0 && (
              <span className="ml-2 bg-blue-100 text-blue-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {fetchedItems.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("license-tracker")}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative whitespace-nowrap ${
              activeTab === "license-tracker"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
            id="tab-btn-license-tracker"
          >
            License Sites Manager
            {settings.license_status === "active" && sites.filter(s => s.status === "active").length > 0 && (
              <span className="ml-2 bg-green-100 text-green-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {sites.filter(s => s.status === "active").length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("my-orders")}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "my-orders"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
            id="tab-btn-my-orders"
          >
            <Coins className="w-3.5 h-3.5 text-indigo-500" />
            My Orders & Billing
          </button>
          {role === "admin" && (
            <>
              <button
                onClick={() => {
                  setActiveTab("smart-ai");
                  if (onReloadSmartAi) onReloadSmartAi();
                }}
                className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative whitespace-nowrap ${
                  activeTab === "smart-ai"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
                id="tab-btn-smart-ai"
              >
                Smart AI & Model Status
                {smartAiState?.retry_queue?.length > 0 && (
                  <span className="ml-2 bg-amber-100 text-amber-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full animate-pulse">
                    {smartAiState?.retry_queue?.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab("plans-admin")}
                className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === "plans-admin"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
                id="tab-btn-plans-admin"
              >
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                Pricing Plans Admin
              </button>
              <button
                onClick={() => setActiveTab("orders-admin")}
                className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === "orders-admin"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
                id="tab-btn-orders-admin"
              >
                <FileText className="w-3.5 h-3.5 text-blue-500" />
                Order Management
              </button>
              <button
                onClick={() => setActiveTab("payment-management-admin")}
                className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === "payment-management-admin"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
                id="tab-btn-payment-management-admin"
              >
                <CreditCard className="w-3.5 h-3.5 text-indigo-500" />
                Payment Management
              </button>
              <button
                onClick={() => setActiveTab("customers-admin")}
                className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === "customers-admin"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
                id="tab-btn-customers-admin"
              >
                <Users className="w-3.5 h-3.5 text-emerald-500" />
                Customer Registry
              </button>
              <button
                onClick={() => setActiveTab("seo-admin")}
                className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === "seo-admin"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
                id="tab-btn-seo-admin"
              >
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                SEO Settings
              </button>
              <button
                onClick={() => setActiveTab("plugin-versions-admin")}
                className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === "plugin-versions-admin"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
                id="tab-btn-plugin-versions-admin"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                Plugin Versions
              </button>
              <button
                onClick={() => setActiveTab("cron-manager")}
                className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === "cron-manager"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
                id="tab-btn-cron-manager"
              >
                <Clock className="w-3.5 h-3.5 text-indigo-500" />
                Central Cron Manager
                {cronSites.filter(s => s.active).length > 0 && (
                  <span className="ml-1.5 bg-indigo-100 text-indigo-800 text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                    {cronSites.filter(s => s.active).length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab("audit-logs")}
                className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all relative flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === "audit-logs"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
                id="tab-btn-audit-logs"
              >
                <FileText className="w-3.5 h-3.5 text-slate-500" />
                Audit Logs
              </button>
            </>
          )}
        </div>

        {role === "admin" && activeTab === "health" && (
          <SystemHealthDashboard 
            language={language}
            role={role}
            settings={settings}
            onConfigureItem={handleConfigureItem}
            onTabChange={(tab) => {
              if (tab === "simulator") {
                setActiveTab("control");
              } else {
                setActiveTab(tab as any);
              }
            }}
            onNavigateToPurchase={() => {
              if (onNavigatePage) onNavigatePage("home");
            }}
            onNavigateToLicense={() => {
              setActiveTab("control");
              setTimeout(() => {
                const el = document.getElementById("license-key-activation-card");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }, 100);
            }}
          />
        )}

        {role === "admin" && activeTab === "control" && (
          /* Controls view */
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6" id="simulator-settings-panel">
            {/* NEW: Plugin Version & Licensing Control Section */}
            <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-2xl space-y-4">
               <div className="flex items-center justify-between border-b border-indigo-100 pb-2">
                 <h4 className="text-xs font-black text-indigo-950 flex items-center gap-2 uppercase tracking-wider">
                   <ShieldCheck className="w-4 h-4 text-indigo-600" />
                   Plugin Version & Grace Period
                 </h4>
                 <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-slate-500">v{pluginSettings?.latestVersion || '2.0.7'}</span>
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                 </div>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-500 uppercase">Min Supported Version</label>
                    <input 
                      type="text"
                      className="w-full text-xs font-bold px-2 py-1.5 bg-white border border-indigo-100 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500"
                      value={pluginSettings?.minSupportedVersion || ''}
                      onChange={(e) => setPluginSettings({...pluginSettings, minSupportedVersion: e.target.value})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-500 uppercase">Grace Period Days</label>
                    <select 
                      className="w-full text-xs font-bold px-2 py-1.5 bg-white border border-indigo-100 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500"
                      value={pluginSettings?.gracePeriodDays || 30}
                      onChange={(e) => setPluginSettings({...pluginSettings, gracePeriodDays: parseInt(e.target.value)})}
                    >
                      <option value={15}>15 Days</option>
                      <option value={30}>30 Days</option>
                      <option value={60}>60 Days</option>
                      <option value={90}>90 Days</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button 
                      onClick={async () => {
                        try {
                          await SimulatorService.updatePluginVersionSettings(pluginSettings);
                          alert("Version settings updated!");
                        } catch (e: any) {
                          alert(e.message);
                        }
                      }}
                      className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all"
                    >
                      Apply Enforcement
                    </button>
                  </div>
               </div>
            </div>

            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div className="space-y-0.5">
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <Settings className="w-4 h-4 text-slate-400" />
                  Plugin Parameters Simulation
                </h4>
                <p className="text-xs text-slate-500">Configure feed targets, post status controls, and limits.</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-black bg-slate-100 text-slate-600 px-2.5 py-1 rounded-md border border-slate-200 shadow-2xs">
                  VERSION: v{settings.plugin_version || "2.0.7"}
                </span>
                {onUpdatePlugin && (
                  <button
                    onClick={handlePluginUpdateAction}
                    disabled={isUpdatingPlugin}
                    className={`px-3 py-1.5 rounded-md text-[11px] font-bold text-white shadow-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                      isUpdatingPlugin 
                        ? "bg-slate-400 cursor-not-allowed" 
                        : settings.plugin_version === "2.0.7"
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-blue-600 hover:bg-blue-700"
                    }`}
                  >
                    {isUpdatingPlugin ? (
                      <>
                        <svg className="animate-spin h-3 w-3 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Updating...
                      </>
                    ) : settings.plugin_version === "2.0.7" ? (
                      "Re-install Plugin"
                    ) : (
                      "Update Plugin"
                    )}
                  </button>
                )}
                {onNavigatePage && (
                  <button
                    type="button"
                    onClick={() => onNavigatePage("guide")}
                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-md text-[11px] font-bold shadow-xs flex items-center gap-1 transition-all cursor-pointer"
                    id="dashboard-mid-guide-btn"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    {language === "bn" ? "ইউজার গাইড" : "User Guide"}
                  </button>
                )}
              </div>
            </div>

            {/* Premium License Verification Desk & Generator Block */}
            <div id="license-key-activation-card" className="bg-gradient-to-br from-blue-50 to-indigo-50/70 p-5 rounded-xl border border-blue-200/80 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-2.5 items-center">
                  <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center text-sm">
                    🔑
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      Premium License Verification Desk
                    </h5>
                    <p className="text-[11px] text-slate-500 leading-normal mt-0.5">
                      Verify your premium license key to unlock automated search indexing, XML-News sitemaps, and more.
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  {settings.license_status === "active" ? (
                    <span className="bg-green-100 text-green-800 text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-2xs">
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
                      Active
                    </span>
                  ) : (
                    <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-amber-400 rounded-full" />
                      System Fallback
                    </span>
                  )}
                </div>
              </div>

              {settings.license_status === "active" ? (
                /* Active License details */
                <div className="bg-white p-4 rounded-lg border border-blue-100 space-y-3 shadow-2xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] leading-relaxed">
                    <div>
                      <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">License Key</span>
                      <span className="font-mono text-slate-700 select-all font-semibold">
                        {settings.license_key ? ((role as string) === "guest" ? settings.license_key.replace(/-[^-]+-[^-]+-[^-]+$/, "-••••-••••-••••") : settings.license_key) : ""}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">License Plan</span>
                      <span className="text-blue-700 font-bold">{settings.license_type}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">Licensed Email</span>
                      <span className="text-slate-700 font-semibold">{settings.license_email}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">Expiration Date</span>
                      <span className="text-slate-700 font-semibold">
                        <LicenseCountdown expiryStr={settings.license_expiry} />
                      </span>
                    </div>
                  </div>

                  {/* PREMIUM TRIAL STATUS CARD (FEATURE 3) */}
                  {settings.license_type?.includes("Trial") && (
                    <div className="mt-6 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                      <div className="bg-slate-50 px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="bg-amber-100 p-1.5 rounded-lg">
                            <Sparkles className="w-4 h-4 text-amber-600" />
                          </div>
                          <span className="text-sm font-bold text-slate-800 tracking-tight">Trial Status</span>
                        </div>
                        <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full text-[10px] font-bold border border-emerald-100">
                          <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                          Active Trial
                        </div>
                      </div>
                      
                      <div className="p-5">
                        <div className="grid grid-cols-2 gap-6">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 text-slate-500">
                              <Calendar className="w-3.5 h-3.5" />
                              <span className="text-[10px] uppercase font-bold tracking-widest">Days Remaining</span>
                            </div>
                            <span className="text-xl font-black text-slate-900 block">
                              {(() => {
                                if (!settings.license_expiry) return "N/A";
                                const diff = new Date(settings.license_expiry).getTime() - Date.now();
                                const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
                                return days > 0 ? `${days} Days Left` : "Expired";
                              })()}
                            </span>
                          </div>
                          
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 text-slate-500">
                              <FileText className="w-3.5 h-3.5" />
                              <span className="text-[10px] uppercase font-bold tracking-widest">Articles Published</span>
                            </div>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-xl font-black text-slate-900">{settings.published_count || 0}</span>
                              <span className="text-xs font-bold text-slate-400">/ {settings.publish_limit || 30}</span>
                            </div>
                          </div>
                          
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 text-slate-500">
                              <Zap className="w-3.5 h-3.5" />
                              <span className="text-[10px] uppercase font-bold tracking-widest">Remaining</span>
                            </div>
                            <span className="text-lg font-bold text-blue-600 block">
                              {Math.max(0, (settings.publish_limit || 30) - (settings.published_count || 0))} Articles
                            </span>
                          </div>
                          
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5 text-slate-500">
                              <Clock className="w-3.5 h-3.5" />
                              <span className="text-[10px] uppercase font-bold tracking-widest">Trial Expiry</span>
                            </div>
                            <span className="text-xs font-bold text-slate-600 block">
                              {settings.license_expiry ? new Date(settings.license_expiry).toLocaleDateString("en-US", { day: 'numeric', month: 'short', year: 'numeric' }) : "N/A"}
                            </span>
                          </div>
                        </div>

                        {/* PROGRESS BAR */}
                        <div className="mt-6 space-y-2">
                          <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            <span>Usage Progress</span>
                            <span>{Math.round(((settings.published_count || 0) / (settings.publish_limit || 30)) * 100)}%</span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                            <div 
                              className={`h-full transition-all duration-1000 ease-out rounded-full ${
                                ((settings.published_count || 0) / (settings.publish_limit || 30)) > 0.8 ? 'bg-amber-500' : 'bg-blue-600'
                              }`}
                              style={{ width: `${Math.min(100, ((settings.published_count || 0) / (settings.publish_limit || 30)) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Upgrade CTA (FEATURE 3) */}
                      <div className="bg-blue-600 p-5 group cursor-pointer relative overflow-hidden"
                        onClick={() => {
                          if (onNavigatePage) onNavigatePage("home");
                          setTimeout(() => {
                            const el = document.getElementById("pricing-plans-section");
                            if (el) el.scrollIntoView({ behavior: "smooth" });
                          }, 300);
                        }}
                      >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl group-hover:bg-white/20 transition-all" />
                        <div className="relative flex items-center justify-between">
                          <div className="space-y-0.5">
                            <span className="text-white font-black text-sm block">Upgrade to Premium</span>
                            <span className="text-blue-100 text-[10px] font-medium block">Unlock unlimited publishing & priority AI</span>
                          </div>
                          <div className="bg-white/20 p-2 rounded-xl group-hover:bg-white/30 transition-all">
                            <ArrowRight className="w-4 h-4 text-white" />
                          </div>
                        </div>
                        <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-2 gap-2">
                          {[
                            "Unlimited Publishing",
                            "Priority AI Models",
                            "Advanced Translation",
                            "24/7 Support"
                          ].map((f) => (
                            <div key={f} className="flex items-center gap-1.5">
                              <div className="bg-white/20 rounded-full p-0.5">
                                <Check className="w-2.5 h-2.5 text-white" />
                              </div>
                              <span className="text-[9px] text-blue-50 font-bold">{f}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="border-t border-slate-100 pt-3 flex justify-between items-center">
                    <span className="text-[10px] text-slate-400">
                      Unlocks Gemini models &amp; full auto-cron scheduling limits.
                    </span>
                    {(role as string) === "guest" ? (
                      <button
                        type="button"
                        disabled
                        className="px-3 py-1.5 bg-slate-50 border border-slate-200 text-slate-400 rounded-md text-[11px] font-bold cursor-not-allowed flex items-center gap-1"
                      >
                        <Lock className="w-3 h-3 text-amber-500" />
                        Active for Guest
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeactivateLicense();
                        }}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-md text-[11px] font-bold transition-all"
                      >
                        Deactivate License
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* Inactive / Activation form */
                <div className="bg-white p-4 rounded-lg border border-slate-200/80 space-y-3 shadow-2xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Activate a License Key</span>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-semibold text-slate-600">License Key (WPMS-XXXX-XXXX-XXXX-XXXX)</label>
                      <input
                        type="text"
                        placeholder="e.g. WPMS-LIFE-ABCD-EFGH-9999"
                        value={activationKey}
                        onChange={(e) => {
                          setActivationKey(e.target.value?.toUpperCase());
                          setActivationError("");
                        }}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:border-blue-500 font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-semibold text-slate-600">Licensee Email address</label>
                      <input
                        type="email"
                        placeholder="member@domain.com"
                        value={activationEmail}
                        onChange={(e) => {
                          setActivationEmail(e.target.value);
                          setActivationError("");
                        }}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  {activationError && (
                    <p className="text-[10px] text-rose-600 font-semibold">{activationError}</p>
                  )}

                  <div className="flex justify-between items-center pt-2">
                    <p className="text-[11px] text-slate-400">
                      🔑 <strong>Test Key:</strong> Try <code className="bg-slate-100 px-1 py-0.5 rounded text-blue-600 font-semibold select-all font-mono">WPMS-LIFE-PRO1-9999</code> with any email.
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!activationKey || !activationEmail) {
                          setActivationError("Please enter both a license key and email address.");
                          return;
                        }
                        setIsActivating(true);
                        const res = await onActivateLicense(activationKey, activationEmail);
                        setIsActivating(false);
                        if (!res.success) {
                          setActivationError(res.error || "Activation failed.");
                        } else {
                          setActivationKey("");
                          setActivationEmail("");
                        }
                      }}
                      disabled={isActivating}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-bold transition-all shadow-2xs cursor-pointer"
                    >
                      {isActivating ? "Verifying..." : "Activate License Key"}
                    </button>
                  </div>
                </div>
              )}

              {/* ADMIN TOOLS: LICENSE KEY GENERATOR */}
              <div className="bg-white/60 p-4 rounded-lg border border-slate-200/80 shadow-2xs space-y-3 relative overflow-hidden">
                {(role as string) === "guest" && (
                  <div className="absolute inset-0 bg-slate-50/90 backdrop-blur-[1px] flex flex-col items-center justify-center text-center p-3 z-10">
                    <Lock className="w-5 h-5 text-amber-500 mb-1" />
                    <span className="text-[11px] font-bold text-slate-700">Generator Locked for Guest</span>
                    <span className="text-[9px] text-slate-400 mt-0.5">Only verified Administrators can generate license keys.</span>
                  </div>
                )}
                <div className="flex items-start gap-2.5">
                  <div className="w-1.5 h-10 bg-blue-600 rounded-full shrink-0" />
                  <div>
                    <span className="text-[11px] font-black text-slate-700 block uppercase tracking-wider">
                      ADMIN TOOLS: LICENSE KEY GENERATOR
                    </span>
                    <span className="text-[10px] text-slate-500 block leading-normal mt-0.5">
                      Click below to generate a valid key format. Give these to your customers!
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {[
                    { label: "+ Pro 3 Days", tier: "3day" },
                    { label: "+ Pro 1 Month", tier: "1mon" },
                    { label: "+ Pro 3 Months", tier: "3mon" },
                    { label: "+ Pro 6 Months", tier: "6mon" },
                    { label: "+ Pro Yearly", tier: "1yer" },
                    { label: "+ Pro 3 Years", tier: "3yer" },
                    { label: "+ Lifetime", tier: "lifetime" },
                  ].map((preset) => (
                    <button
                      key={preset.tier}
                      type="button"
                      onClick={() => {
                        handleGenerateLicense(preset.tier);
                      }}
                      className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-md text-[11px] font-semibold transition-all hover:border-blue-300 hover:text-blue-600 shadow-3xs cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {generatedLicense && (
                  <div className="mt-3 p-3.5 bg-slate-50 rounded-lg border border-slate-200/60 space-y-2.5">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        Generated Key ({generatedLicense.tier?.toUpperCase()})
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {generatedLicense.email}
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <div className="flex-1 font-mono text-xs font-bold text-blue-700 bg-blue-50 px-3 py-2 rounded border border-blue-100 select-all tracking-wider text-center sm:text-left">
                        {generatedLicense.key}
                      </div>
                      <div className="flex flex-wrap gap-1.5 shrink-0 justify-center">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(generatedLicense.key);
                            setGeneratorFeedback({ text: "✓ License Key copied to clipboard!", type: "success" });
                          }}
                          className="px-2 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded text-[10px] font-bold transition-all shadow-3xs cursor-pointer"
                        >
                          Copy
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const content = `Wp NewsMaster PREMIUM LICENSE KEY
-------------------------------------------
Plan Type: ${generatedLicense.tier?.toUpperCase()}
License Key: ${generatedLicense.key}
Client Email: ${generatedLicense.email}
Created At: ${new Date().toLocaleDateString("en-US", { year: 'numeric', month: 'long', day: 'numeric' })}
Status: Valid (Cryptographically Signed)
Instructions:
1. Copy the license key above.
2. Go to your WordPress Dashboard.
3. Open Wp NewsMaster settings.
4. Paste the key into the License Key field and click Save & Activate.
-------------------------------------------`;
                            const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
                            const url = URL.createObjectURL(blob);
                            const link = document.createElement("a");
                            link.href = url;
                            link.download = `license_${generatedLicense.key}.txt`;
                            link.click();
                            URL.revokeObjectURL(url);
                            setGeneratorFeedback({ text: "✓ License details downloaded as .txt!", type: "success" });
                          }}
                          className="px-2 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded text-[10px] font-bold transition-all shadow-3xs cursor-pointer"
                        >
                          Download
                        </button>
                      </div>
                    </div>

                    {generatorFeedback.text && (
                      <div className={`text-[10px] p-2 rounded font-semibold text-center ${
                        generatorFeedback.type === "success" ? "bg-emerald-50 text-emerald-700 border border-emerald-100" : "bg-rose-50 text-rose-700 border border-rose-100"
                      }`}>
                        {generatorFeedback.text}
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await localWorkspaceFetch("/api/simulator/free-license", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                email: generatedLicense.email,
                                tier: generatedLicense.tier,
                                license_key: generatedLicense.key,
                              }),
                            });
                            const data = await safeJson(res);
                            if (data.key) {
                              setGeneratedLicense(prev => prev ? { ...prev, saved: true } : null);
                              setGeneratorFeedback({ text: "✓ License saved to server DB successfully!", type: "success" });
                            }
                          } catch (e: any) {
                            setGeneratorFeedback({ text: `Failed to save key: ${e.message}`, type: "error" });
                          }
                        }}
                        className={`px-2 py-1.5 rounded text-[10px] font-black transition-all shadow-2xs border ${
                          generatedLicense.saved
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-800 hover:bg-slate-900 text-white border-transparent cursor-pointer"
                        }`}
                      >
                        {generatedLicense.saved ? "✓ Saved to DB" : "Save to Database"}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await onActivateLicense(generatedLicense.key, generatedLicense.email);
                            if (res.success) {
                              setGeneratedLicense(prev => prev ? { ...prev, activated: true } : null);
                              setGeneratorFeedback({ text: "✓ License activated on current simulator!", type: "success" });
                            } else {
                              setGeneratorFeedback({ text: `Activation failed: ${res.error}`, type: "error" });
                            }
                          } catch (e: any) {
                            setGeneratorFeedback({ text: `Activation error: ${e.message}`, type: "error" });
                          }
                        }}
                        className={`px-2 py-1.5 rounded text-[10px] font-black transition-all shadow-2xs border ${
                          generatedLicense.activated
                            ? "bg-blue-50 text-blue-700 border-blue-200"
                            : "bg-blue-600 hover:bg-blue-700 text-white border-transparent cursor-pointer"
                        }`}
                      >
                        {generatedLicense.activated ? "✓ Activated" : "Activate Instance"}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const parts = generatedLicense.key.split("-");
                            const block1 = parts[1];
                            const block2 = parts[2];
                            const block3 = parts[3];
                            const block4 = parts[4];
                            const stringToHash = block1 + block2 + block3 + "WPMS_SEC_SALT_2026";
                            const expectedChecksum = md5(stringToHash).substring(0, 4)?.toUpperCase();
                            const formatOk = parts.length === 5 && parts[0] === "WPMS";
                            const checksumOk = block4 === expectedChecksum;

                            let serverStatus = "Checking server...";
                            try {
                              const res = await localWorkspaceFetch("/api/license/heartbeat", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  license_key: generatedLicense.key,
                                  domain: "validator-node.local"
                                }),
                              });
                              const data = await safeJson(res);
                              if (data.active !== undefined || data.success) {
                                serverStatus = "Verified Active on Server!";
                              } else {
                                serverStatus = data.error || "Key unregistered on Server (click Save first).";
                              }
                            } catch (e) {
                              serverStatus = "Server Offline or Error.";
                            }

                            setGeneratedLicense(prev => prev ? {
                              ...prev,
                              validated: true,
                              validationMessage: `Format: ${formatOk ? "Valid" : "Invalid"}, Checksum: ${checksumOk ? "Valid" : "Invalid"}. Server: ${serverStatus}`
                            } : null);
                            
                            setGeneratorFeedback({ text: "✓ Cryptographic validation completed!", type: "success" });
                          } catch (e: any) {
                            setGeneratorFeedback({ text: `Validation error: ${e.message}`, type: "error" });
                          }
                        }}
                        className="px-2 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 rounded text-[10px] font-black transition-all shadow-3xs cursor-pointer"
                      >
                        {generatedLicense.validated ? "✓ Check Valid" : "Validate Checksum"}
                      </button>
                    </div>

                    {generatedLicense.validated && (
                      <p className="text-[9px] font-medium text-slate-500 font-sans leading-normal bg-white p-2 rounded border border-slate-100">
                        ℹ️ <strong>Status:</strong> {generatedLicense.validationMessage}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Gemini API Key Configuration Section */}
            <div id="gemini-api-key-setup-card" className="bg-slate-50 p-4.5 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h5 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                    {language === "bn" ? "জেমিনি এআই এপিআই কি সেটআপ (Gemini AI API Key Setup)" : "Gemini AI API Key Setup"}
                  </h5>
                  <p className="text-[11px] text-slate-500 leading-normal mt-0.5">
                    {language === "bn"
                      ? "লাইভ জেমিনি মডেল ব্যবহার করে খবর অনুবাদ ও রিরাইট করতে নিচের সিক্রেট প্যানেলে আপনার এপিআই কি যুক্ত করুন অথবা ডেমো পরীক্ষার জন্য একটি কৃত্রিম কি জেনারেট করুন।"
                      : "To translate and paraphrase using the live Gemini model, add your key to the Secrets panel or generate a simulated key below for evaluation purposes."}
                  </p>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                  settings.api_key ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"
                }`}>
                  {settings.api_key 
                    ? (language === "bn" ? "সক্রিয় (Active)" : "Active") 
                    : (language === "bn" ? "নিষ্ক্রিয় (Inactive)" : "Inactive")}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    placeholder={language === "bn" ? "আপনার জেমিনি এপিআই কি দিন (AIzaSy...)" : "Enter your Gemini API key (AIzaSy...)"}
                    value={settings.api_key || ""}
                    onChange={(e) => onUpdateSettings({ api_key: e.target.value })}
                    className="w-full text-xs pl-3 pr-8 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white font-mono"
                  />
                  {settings.api_key && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ api_key: "" })}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                    >
                      &times;
                    </button>
                  )}
                </div>

                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const mockKey = "AIzaSySimulated_" + Math.random().toString(36).substring(2, 12)?.toUpperCase();
                      onUpdateSettings({ api_key: mockKey });
                    }}
                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                    id="generate-simulated-key-btn"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {language === "bn" ? "কি তৈরি করুন" : "Generate Key"}
                  </button>

                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs"
                  >
                    {language === "bn" ? "মূল কি পান" : "Get Real Key"} <ArrowUpRight className="w-3 h-3 text-slate-400" />
                  </a>
                </div>
              </div>
            </div>

            {/* RSS Feed manager */}
            <div id="rss-feed-manager-card" className="space-y-3 p-4 border border-slate-200 rounded-xl bg-white shadow-3xs">
              <label className="text-xs font-semibold text-slate-700 block">Registered RSS Source feeds</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="https://example.com/rss-feed"
                  value={newFeedUrl}
                  onChange={(e) => setNewFeedUrl(e.target.value)}
                  className="flex-1 text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
                <button
                  onClick={() => handleAddFeed(newFeedUrl)}
                  className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>

              {/* Presets shortcut */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                <span className="text-[10px] text-slate-400 font-bold uppercase mr-1">Presets:</span>
                {FEED_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => handleLoadPreset(preset.url)}
                    className="text-[11px] bg-slate-100 hover:bg-blue-50 hover:text-blue-600 px-2 py-1 rounded text-slate-600 border border-slate-200 transition-all font-medium"
                    disabled={(settings.rss_feeds || []).includes(preset.url)}
                  >
                    + {preset.name}
                  </button>
                ))}
              </div>

              {/* Feed items list */}
              <div className="border border-slate-150 rounded-lg overflow-hidden bg-slate-25 max-h-40 overflow-y-auto">
                {(!settings.rss_feeds || settings.rss_feeds.length === 0) ? (
                  <p className="p-4 text-xs text-slate-400 text-center italic">No RSS feeds defined. Add one above.</p>
                ) : (
                  <div className="divide-y divide-slate-150">
                    {(settings.rss_feeds || []).map((feed, idx) => (
                      <div key={idx} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="text-slate-600 truncate max-w-sm font-mono text-[11px]" title={feed}>
                          {feed}
                        </span>
                        <button
                          onClick={() => handleRemoveFeed(idx)}
                          className="p-1 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-md transition-all shrink-0"
                          title="Remove Feed"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Config Fields Row */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div id="publish-status-card" className="p-2.5 border border-slate-150 rounded-xl bg-slate-50/40">
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Default Post Status</label>
                <select
                  value={settings.post_status}
                  onChange={(e) => onUpdateSettings({ post_status: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value="draft">Draft (Recommended)</option>
                  <option value="pending">Pending Review</option>
                  <option value="publish">Publish Immediately</option>
                </select>
              </div>

              <div id="category-mapping-card" className="p-2.5 border border-slate-150 rounded-xl bg-slate-50/40">
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Default Fallback Category</label>
                <select
                  value={settings.default_category_name || (settings.existing_categories && settings.existing_categories[0]) || "General"}
                  onChange={(e) => onUpdateSettings({ default_category_name: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                >
                  {settings.existing_categories?.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  {(!settings.existing_categories || settings.existing_categories.length === 0) && (
                    <option value="General">General</option>
                  )}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Max Articles per Run</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={settings.max_items_run}
                  onChange={(e) => onUpdateSettings({ max_items_run: Number(e.target.value) })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Fresh News Window (আরএসএস বয়সসীমা)</label>
                <select
                  value={settings.freshness_window_hours || 24}
                  onChange={(e) => onUpdateSettings({ freshness_window_hours: Number(e.target.value) })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value={6}>6 Hours</option>
                  <option value={12}>12 Hours</option>
                  <option value={24}>24 Hours (Default)</option>
                  <option value={48}>48 Hours</option>
                  <option value={72}>72 Hours</option>
                  <option value={168}>7 Days</option>
                </select>
              </div>
            </div>

            {/* Model and Interval Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
              <div id="ai-rewrite-card" className="p-2.5 border border-slate-150 rounded-xl bg-slate-50/40">
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Gemini AI Model (মডেল নির্বাচন)</label>
                <select
                  value={settings.gemini_model || "auto"}
                  onChange={(e) => onUpdateSettings({ gemini_model: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value="auto">✨ Auto Select Best Model (স্মার্ট অটো সিলেকশন - Recommended)</option>
                  <option value="gemini-2.5-flash">Gemini 2.5 Flash (Production-ready: Smarter & Ultra-Fast)</option>
                  <option value="gemini-2.0-flash">Gemini 2.0 Flash (Production-ready: Standard Speed)</option>
                  <option value="gemini-1.5-flash">Gemini 1.5 Flash (Production-ready: Standard Speed & Cost-effective)</option>
                  <option value="gemini-1.5-pro">Gemini 1.5 Pro (Production-ready: Complex Reasoning)</option>
                </select>
              </div>

              <div id="publishing-interval-card" className="p-2.5 border border-slate-150 rounded-xl bg-slate-50/40">
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Auto Publishing Interval (অটো পাবলিশিং সময়সীমা)</label>
                <select
                  value={settings.cron_interval === "one_minute" ? "five_minutes" : (settings.cron_interval || "thirty_minutes")}
                  onChange={(e) => onUpdateSettings({ cron_interval: e.target.value })}
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value="five_minutes">Every 5 Minutes (প্রতি ৫ মিনিটে একবার)</option>
                  <option value="fifteen_minutes">Every 15 Minutes (প্রতি ১৫ মিনিটে একবার)</option>
                  <option value="thirty_minutes">Every 30 Minutes (প্রতি ৩০ মিনিটে একবার)</option>
                  <option value="one_hour">Every 1 Hour (প্রতি ১ ঘন্টায় একবার)</option>
                  <option value="two_hours">Every 2 Hours (প্রতি ২ ঘন্টায় একবার)</option>
                </select>
              </div>
            </div>

            {/* Custom Features Row: Tone and Keyword Filters */}
            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">AI Writing Style & Tone (এআই লেখার ধরন ও টোন)</label>
                  <select
                    value={settings.rewrite_tone || "standard"}
                    onChange={(e) => onUpdateSettings({ rewrite_tone: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                  >
                    <option value="standard">Standard News Report (আদর্শ প্রতিবেদন)</option>
                    <option value="editorial" disabled={settings.license_status !== "active"}>
                      In-Depth Editorial (সম্পাদকীয় ও গভীর বিশ্লেষণ) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                    <option value="bulletin" disabled={settings.license_status !== "active"}>
                      Short Bulletins (সংক্ষিপ্ত ও আকর্ষণীয় বুলেটিন) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                    <option value="creative" disabled={settings.license_status !== "active"}>
                      Creative Headline Style (আকর্ষণীয় ও সৃজনশীল) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                  </select>
                  <span className="text-[10px] text-slate-400 mt-1 block leading-normal">
                    Instructs Gemini to adapt vocabulary, length, formatting, and perspective. (জেমিনি কীভাবে খবরগুলো রিরাইট করবে তার বিন্যাস ও শব্দভাণ্ডার নিয়ন্ত্রণ করুন।)
                  </span>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">AI Content Layout Format (এআই কন্টেন্ট লেআউট ফরম্যাট)</label>
                  <select
                    value={settings.rewrite_format || "standard"}
                    onChange={(e) => onUpdateSettings({ rewrite_format: e.target.value })}
                    className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                  >
                    <option value="standard">Classic Paragraphs (আদর্শ অনুচ্ছেদ বিন্যাস)</option>
                    <option value="takeaways" disabled={settings.license_status !== "active"}>
                      Highlights & Key Takeaways (প্রধান বিষয় বোল্ড হাইলাইটসহ) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                    <option value="qa_style" disabled={settings.license_status !== "active"}>
                      Q&A Explainer Style (প্রশ্নোত্তর ও ব্যাখ্যামূলক স্টাইল) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                    <option value="chronological" disabled={settings.license_status !== "active"}>
                      Chronological Timeline (ঘটনাপঞ্জী ও ধারাবাহিক বিন্যাস) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                    <option value="editorial_quotes" disabled={settings.license_status !== "active"}>
                      Editorial Analysis with Quotes (সম্পাদকীয় ও উদ্ধৃতি বিশ্লেষণ) {settings.license_status !== "active" ? "[Pro]" : ""}
                    </option>
                  </select>
                  <span className="text-[10px] text-slate-400 mt-1 block leading-normal">
                    Select different layout presets to ensure news rewrites are uniquely structured. (সার্চ ইঞ্জিন ও পাঠকদের জন্য বিভিন্ন কন্টেন্ট লেআউট প্রিসেট নির্বাচন করুন।)
                  </span>
                </div>
              </div>

              {/* Multilingual Support Section (New) */}
              <div id="multilingual-support-card" className="border-t border-slate-100 pt-4">
                <div className="flex items-center gap-2 mb-3">
                  <Globe className="w-4 h-4 text-indigo-600" />
                  <h5 className="text-xs font-bold text-slate-900">
                    {language === "bn" ? "মাল্টিলিঙ্গুয়াল সাপোর্ট (Multilingual Support)" : "Multilingual Support"}
                  </h5>
                  {settings.license_status !== "active" && (
                    <span className="text-[9px] font-black bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded uppercase tracking-tighter">
                      Pro Feature
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className={settings.license_status !== "active" ? "opacity-50 pointer-events-none" : ""}>
                    <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                      Target Language 1 (প্রথম টার্গেট ভাষা)
                    </label>
                    <select
                      value={settings.target_lang1 || "same"}
                      onChange={(e) => onUpdateSettings({ target_lang1: e.target.value })}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500 bg-white"
                    >
                      <option value="same">Auto Detect & Keep Source Language</option>
                      <option value="bn">Bengali (বাংলা)</option>
                      <option value="en">English</option>
                      <option value="hi">Hindi (हिन्दी)</option>
                      <option value="ur">Urdu (اردو)</option>
                      <option value="ar">Arabic (العربية)</option>
                      <option value="es">Spanish (Español)</option>
                      <option value="fr">French (Français)</option>
                      <option value="de">German (Deutsch)</option>
                      <option value="it">Italian (Italiano)</option>
                      <option value="pt">Portuguese (Português)</option>
                      <option value="nl">Dutch (Nederlands)</option>
                      <option value="ru">Russian (Русский)</option>
                      <option value="tr">Turkish (Türkçe)</option>
                      <option value="ja">Japanese (日本語)</option>
                      <option value="ko">Korean (한국어)</option>
                      <option value="zh-cn">Chinese Simplified (简体中文)</option>
                      <option value="zh-tw">Chinese Traditional (繁體中文)</option>
                      <option value="vi">Vietnamese (Tiếng Việt)</option>
                      <option value="th">Thai (ไทย)</option>
                      <option value="id">Indonesian (Bahasa Indonesia)</option>
                      <option value="ms">Malay (Bahasa Melayu)</option>
                      <option value="pl">Polish (Polski)</option>
                      <option value="ro">Romanian (Română)</option>
                      <option value="el">Greek (Ελληνিকা)</option>
                      <option value="he">Hebrew (עברית)</option>
                      <option value="fa">Persian (فارসি)</option>
                      <option value="sv">Swedish (Svenska)</option>
                      <option value="no">Norwegian (Norsk)</option>
                      <option value="da">Danish (Dansk)</option>
                      <option value="fi">Finnish (Suomi)</option>
                      <option value="cs">Czech (Čeština)</option>
                      <option value="hu">Hungarian (Magyar)</option>
                      <option value="sk">Slovak (Slovenčina)</option>
                      <option value="sl">Slovenian (Slovenščina)</option>
                      <option value="hr">Croatian (Hrvatski)</option>
                      <option value="sr">Serbian (Српски)</option>
                      <option value="bg">Bulgarian (Български)</option>
                      <option value="uk">Ukrainian (Українська)</option>
                      <option value="lt">Lithuanian (Lietuvių)</option>
                      <option value="lv">Latvian (Latviešu)</option>
                      <option value="et">Estonian (Eesti)</option>
                    </select>
                    <p className="text-[10px] text-slate-400 mt-1 leading-normal">
                      Main target language for rewriting. AI will automatically detect the source language of the feed content.
                    </p>
                  </div>

                  <div className={settings.license_status !== "active" ? "opacity-50 pointer-events-none" : ""}>
                    <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                      Target Language 2 (ঐচ্ছিক দ্বিতীয় ভাষা)
                    </label>
                    <select
                      value={settings.target_lang2 || "none"}
                      onChange={(e) => onUpdateSettings({ target_lang2: e.target.value })}
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500 bg-white"
                    >
                      <option value="none">None (Single Language Only)</option>
                      <option value="bn">Bengali (বাংলা)</option>
                      <option value="en">English</option>
                      <option value="hi">Hindi (हिन्दी)</option>
                      <option value="ur">Urdu (اردو)</option>
                      <option value="ar">Arabic (العربية)</option>
                      <option value="es">Spanish (Español)</option>
                      <option value="fr">French (Français)</option>
                      <option value="de">German (Deutsch)</option>
                      <option value="it">Italian (Italiano)</option>
                      <option value="pt">Portuguese (Português)</option>
                      <option value="nl">Dutch (Nederlands)</option>
                      <option value="ru">Russian (Русский)</option>
                      <option value="tr">Turkish (Türkçe)</option>
                      <option value="ja">Japanese (日本語)</option>
                      <option value="ko">Korean (한국어)</option>
                      <option value="zh-cn">Chinese Simplified (简体中文)</option>
                      <option value="zh-tw">Chinese Traditional (繁體中文)</option>
                      <option value="vi">Vietnamese (Tiếng Việt)</option>
                      <option value="th">Thai (ไทย)</option>
                      <option value="id">Indonesian (Bahasa Indonesia)</option>
                      <option value="ms">Malay (Bahasa Melayu)</option>
                      <option value="pl">Polish (Polski)</option>
                      <option value="ro">Romanian (Română)</option>
                      <option value="el">Greek (Ελληνিকা)</option>
                      <option value="he">Hebrew (עבריত)</option>
                      <option value="fa">Persian (فارসি)</option>
                      <option value="sv">Swedish (Svenska)</option>
                      <option value="no">Norwegian (Norsk)</option>
                      <option value="da">Danish (Dansk)</option>
                      <option value="fi">Finnish (Suomi)</option>
                      <option value="cs">Czech (Čeština)</option>
                      <option value="hu">Hungarian (Magyar)</option>
                      <option value="sk">Slovak (Slovenčina)</option>
                      <option value="sl">Slovenian (Slovenščina)</option>
                      <option value="hr">Croatian (Hrvatski)</option>
                      <option value="sr">Serbian (Српски)</option>
                      <option value="bg">Bulgarian (Български)</option>
                      <option value="uk">Ukrainian (Українська)</option>
                      <option value="lt">Lithuanian (Lietuvių)</option>
                      <option value="lv">Latvian (Latviešu)</option>
                      <option value="et">Estonian (Eesti)</option>
                    </select>
                    <p className="text-[10px] text-slate-400 mt-1 leading-normal">
                      Optional: Publish a duplicate post in a second language simultaneously.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Avoid Categories / AI Exclusions */}
            <div className="border-t border-slate-100 pt-4">
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Avoid Categories / AI Exclusions (যেসব ক্যাটাগরি এআই পরিহার করবে)
              </label>
              <p className="text-[11px] text-slate-500 mb-3 leading-normal">
                Select the categories you want the AI to completely skip and avoid. Any incoming news articles classified into these categories will be automatically blocked or ignored. (যেসব ক্যাটাগরির খবর এআই সম্পূর্ণ পরিহার করবে তা সিলেক্ট করুন। নির্বাচিত ক্যাটাগরির কোনো খবর রিরাইট বা পাবলিশ হবে না।)
              </p>
              <div className="flex flex-wrap gap-2">
                {(settings.existing_categories || ["National", "International", "Technology", "Sports", "Business", "Entertainment", "Health", "Lifestyle", "General"]).map((cat) => {
                  const isAvoided = (settings.avoid_categories || []).some(c => c.toLowerCase().trim() === cat.toLowerCase().trim());
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        const currentAvoided = settings.avoid_categories || [];
                        let nextAvoided: string[];
                        if (isAvoided) {
                          nextAvoided = currentAvoided.filter(c => c.toLowerCase().trim() !== cat.toLowerCase().trim());
                        } else {
                          nextAvoided = [...currentAvoided, cat];
                        }
                        onUpdateSettings({ avoid_categories: nextAvoided });
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5 cursor-pointer ${
                        isAvoided
                          ? "bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      {isAvoided ? (
                        <span className="w-1.5 h-1.5 bg-rose-500 rounded-full shrink-0" />
                      ) : (
                        <span className="w-1.5 h-1.5 bg-slate-300 rounded-full shrink-0" />
                      )}
                      {cat}
                      {isAvoided && <X className="w-3 h-3 ml-0.5 text-rose-500" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Toggle checkboxes */}
            <div id="image-harvesting-card" className="space-y-4 pt-4 border-t border-slate-100">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.auto_tags === "yes"}
                    onChange={(e) => onUpdateSettings({ auto_tags: e.target.checked ? "yes" : "no" })}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">AI Auto-Tagging (এআই অটো-ট্যাগিং)</span>
                    <span className="text-[11px] text-slate-500 leading-normal block">
                      Automatically generate relevant post tags using Gemini. (জেমিনি ব্যবহার করে খবরের বিষয়ের উপর ভিত্তি করে স্বয়ংক্রিয়ভাবে আকর্ষণীয় বাংলা ট্যাগ জেনারেট করুন।)
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.image_fallback === "yes"}
                    onChange={(e) => onUpdateSettings({ image_fallback: e.target.checked ? "yes" : "no" })}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">Attach RSS Featured Images</span>
                    <span className="text-[11px] text-slate-500 leading-normal block">
                      Sideload images discovered in RSS feed enclosures directly.
                    </span>
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.auto_extract_source_image !== "no"}
                    onChange={(e) => onUpdateSettings({ auto_extract_source_image: e.target.checked ? "yes" : "no" })}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <span className="text-xs font-semibold text-slate-800 block">Extract Source Images</span>
                    <span className="text-[11px] text-slate-500 leading-normal block">
                      Automatically extract thumbnail/cover image from reference web page metadata if not in RSS feed.
                    </span>
                  </div>
                </label>
              </div>

              {/* SEO & Search Engine Setup */}
              <div className="border-t border-slate-100 pt-4 mt-2">
                <h5 className="text-xs font-bold text-slate-800 mb-3 flex items-center gap-1">
                  🌐 Search Engine & Google SEO Setup
                </h5>
                <div className="space-y-3.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.xml_sitemap === "yes"}
                      disabled={settings.license_status !== "active"}
                      onChange={(e) => onUpdateSettings({ xml_sitemap: e.target.checked ? "yes" : "no" })}
                      className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                    />
                    <div className={settings.license_status !== "active" ? "opacity-60" : ""}>
                      <span className="text-xs font-semibold text-slate-800 block flex items-center gap-1.5">
                        Enable Google News XML Sitemap
                        {settings.license_status !== "active" && <span className="bg-orange-100 text-orange-700 text-[9px] font-bold px-1.5 py-0.5 rounded-sm">Premium</span>}
                      </span>
                      <span className="text-[11px] text-slate-500 leading-normal block">
                        Auto-generates news sitemap at <span className="font-mono bg-slate-200 px-1 py-0.2 rounded text-[10px]">/news-sitemap.xml</span> and pings search crawlers.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.google_indexing_api === "yes"}
                      disabled={settings.license_status !== "active"}
                      onChange={(e) => onUpdateSettings({ google_indexing_api: e.target.checked ? "yes" : "no" })}
                      className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                    />
                    <div className={settings.license_status !== "active" ? "opacity-60" : ""}>
                      <span className="text-xs font-semibold text-slate-800 block flex items-center gap-1.5">
                        Google Indexing API
                        {settings.license_status !== "active" && <span className="bg-orange-100 text-orange-700 text-[9px] font-bold px-1.5 py-0.5 rounded-sm">Premium</span>}
                      </span>
                      <span className="text-[11px] text-slate-500 leading-normal block">
                        Auto-triggers instant index requests to Google API upon news publishing.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.indexnow_api === "yes"}
                      disabled={settings.license_status !== "active"}
                      onChange={(e) => onUpdateSettings({ indexnow_api: e.target.checked ? "yes" : "no" })}
                      className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                    />
                    <div className={settings.license_status !== "active" ? "opacity-60" : ""}>
                      <span className="text-xs font-semibold text-slate-800 block flex items-center gap-1.5">
                        IndexNow Search Indexing Protocol
                        {settings.license_status !== "active" && <span className="bg-orange-100 text-orange-700 text-[9px] font-bold px-1.5 py-0.5 rounded-sm">Premium</span>}
                      </span>
                      <span className="text-[11px] text-slate-500 leading-normal block">
                        Instantly notifies Bing, Yandex, and other search engines about published updates.
                      </span>
                    </div>
                  </label>

                  {settings.license_status !== "active" && (
                    <div className="text-[10px] text-orange-600 bg-orange-50 border border-orange-150 p-2 rounded-lg leading-normal mt-1">
                      <strong>Note:</strong> Instant search indexing (Google Indexing API, XML News Sitemap, IndexNow) are premium/pro features. Activate a premium license key under the License Manager card to enable them.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Real-time Modules Verification Block */}
            <div className="border-t border-slate-100 pt-4 mt-2">
              <h5 className="text-xs font-bold text-slate-800 mb-3 flex items-center gap-1">
                🔒 Enterprise Modules & Data Gateways
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div id="openai-api-card" className="p-3 border border-slate-150 rounded-lg bg-white space-y-2 transition-all duration-350">
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-semibold text-slate-800 block">OpenAI Backup Gateway</span>
                    <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${settings.openai_key ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                      {settings.openai_key ? "CONNECTED" : "DISCONNECTED"}
                    </span>
                  </div>
                  <input
                    type="password"
                    placeholder="Enter sk-... backup key (optional)"
                    value={settings.openai_key || ""}
                    onChange={(e) => onUpdateSettings({ openai_key: e.target.value })}
                    className="w-full text-[10px] px-2 py-1 border border-slate-200 rounded focus:outline-none focus:border-blue-500 font-mono bg-white"
                  />
                  <span className="text-[9px] text-slate-400 block">Provides fallback AI capabilities if Gemini limits are reached.</span>
                </div>

                <div id="duplicate-protection-card" className="p-3 border border-slate-150 rounded-lg bg-white space-y-1 transition-all duration-350">
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-semibold text-slate-800 block">Deduplication Guard</span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">ACTIVE</span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">Uses title hashes and similarity metrics to prevent double publishing from identical RSS sources.</p>
                </div>

                <div id="translation-ready-card" className="p-3 border border-slate-150 rounded-lg bg-white space-y-1 transition-all duration-350">
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-semibold text-slate-800 block">Bangla Translation Ready</span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">ACTIVE</span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">English to journalistic Bangla translation dictionary & structural layout context maps active.</p>
                </div>

                <div id="language-configured-card" className="p-3 border border-slate-150 rounded-lg bg-white space-y-1 transition-all duration-350">
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-semibold text-slate-800 block">Target Language</span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">BENGALI (BN)</span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">Configured to output premium-grade Bengali news reports optimized for national search ranking.</p>
                </div>

                <div id="notification-system-card" className="p-3 border border-slate-150 rounded-lg bg-white space-y-1 transition-all duration-350">
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-semibold text-slate-800 block">WP-Admin Notification Engine</span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">ONLINE</span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">Real-time admin notification bar and Slack/External integration dispatcher is operational.</p>
                </div>

                <div id="database-ready-card" className="p-3 border border-slate-150 rounded-lg bg-white space-y-1 transition-all duration-350">
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-semibold text-slate-800 block">Database Schema Health</span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold">HEALTHY</span>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-normal">All wp_newsmaster_logs, feeds, posts, and session tables are successfully indexed and running.</p>
                </div>
              </div>
            </div>

            {/* Trigger actions panel */}
            <div className="border-t border-slate-100 pt-5 flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleFetchClick}
                disabled={isFetchingFeeds || isProcessing || !settings.rss_feeds || settings.rss_feeds.length === 0}
                className="flex-1 bg-white hover:bg-slate-50 border border-slate-200 disabled:opacity-50 py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-700 flex items-center justify-center gap-2 transition-all cursor-pointer"
                id="fetch-now-trigger-btn"
              >
                {isFetchingFeeds ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Fetching Feeds...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" /> Fetch News
                  </>
                )}
              </button>

              <button
                onClick={onTriggerCron}
                disabled={isProcessing || isFetchingFeeds || !settings.rss_feeds || settings.rss_feeds.length === 0}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
                id="cron-dispatch-trigger-btn"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Rewriting & Publishing...
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" /> Simulate WP-Cron
                  </>
                )}
              </button>
            </div>

          </div>
        )}

        {activeTab === "feed" && (
          /* Discovered entries items list */
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex-1 flex flex-col h-[480px]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-sm font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-blue-500 animate-pulse" />
                  News Feed Stream
                </h4>
                <p className="text-xs text-slate-500">Manual review dispatcher. Expand and publish individual entries.</p>
              </div>
              <button
                onClick={handleFetchClick}
                disabled={isFetchingFeeds || isProcessing}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 hover:text-slate-800 transition-all"
                id="refresh-feed-list-btn"
              >
                <RefreshCw className={`w-4 h-4 ${isFetchingFeeds ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
              {fetchedItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400">
                  <Terminal className="w-8 h-8 text-slate-200 mb-2" />
                  <p className="text-xs">No active articles fetched. Check your registered feeds and hit refresh.</p>
                </div>
              ) : (
                <>
                  {fetchedItems.slice(0, visibleFeedItems).map((item, idx) => {
                    const hasProcessed = processedItemGuids.has(item.guid);
                    const isRewriting = rewritingGuid === item.guid;
                    
                    return (
                      <div
                        key={idx}
                        className="p-3.5 rounded-lg border border-slate-150 hover:border-slate-300 bg-slate-25/50 hover:bg-white transition-all flex flex-col justify-between gap-3"
                        id={`discovered-item-${idx}`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3 mb-1">
                            <h5 className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">
                              {item.title}
                            </h5>
                            {item.image && (
                              <img
                                src={item.image}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 object-cover rounded-md border border-slate-200 shrink-0 shadow-sm"
                              />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed mb-2.5">
                            {item.description}
                          </p>

                          {/* Thumbnail Image Link Option */}
                          <div className="mt-2.5 flex flex-col gap-1.5 bg-slate-50/85 hover:bg-slate-50 p-2 rounded-lg border border-slate-150 transition-all">
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                                Thumbnail Image URL (Auto-Copied / Scraped)
                              </span>
                              {item.image ? (
                                <span className="text-[9px] bg-blue-50 text-blue-600 font-bold px-1.5 py-0.5 rounded border border-blue-100">
                                  Link Active
                                </span>
                              ) : (
                                <span className="text-[9px] bg-amber-50 text-amber-600 font-bold px-1.5 py-0.5 rounded border border-amber-100">
                                  No Image Selected
                                </span>
                              )}
                            </div>
                            <div className="flex gap-2 items-center">
                              <input
                                type="text"
                                value={item.image || ""}
                                onChange={(e) => handleUpdateItemImage(idx, e.target.value)}
                                placeholder="Enter thumbnail image URL or copy original's image link..."
                                className="flex-1 text-[11px] px-2 py-1.5 border border-slate-200 bg-white rounded-md focus:outline-none focus:border-blue-500 font-mono text-slate-600 truncate"
                              />
                              {item.image ? (
                                <button
                                  type="button"
                                  onClick={() => handleUpdateItemImage(idx, "")}
                                  className="text-[10px] text-rose-600 hover:text-rose-700 font-bold shrink-0 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1.5 rounded-md transition-all"
                                >
                                  Clear
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      const res = await fetch(getApiUrl(`/api/simulator/get-og-image?url=${encodeURIComponent(item.link)}`));
                                      const data = await safeJson(res);
                                      if (data.image) {
                                        handleUpdateItemImage(idx, data.image);
                                      }
                                    } catch (err) {}
                                  }}
                                  className="text-[10px] text-blue-700 hover:text-white font-bold shrink-0 bg-blue-50 hover:bg-blue-600 border border-blue-200 px-2.5 py-1.5 rounded-md transition-all"
                                >
                                  Try Scrape
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-100/60 pt-2.5">
                          <span className="truncate max-w-[50%] font-mono text-[9px]">
                            {(item.source_feed || "Unknown RSS Source").replace("https://", "").substring(0, 30)}...
                          </span>

                          {hasProcessed ? (
                            <span className="text-emerald-600 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Translated Draft Published
                            </span>
                          ) : (
                            <button
                              onClick={() => handleProcessClick(item)}
                              disabled={isProcessing || isFetchingFeeds}
                              className="bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white px-2.5 py-1.5 rounded-lg border border-blue-150 font-semibold flex items-center gap-1 transition-all disabled:opacity-50"
                              id={`manual-process-btn-${idx}`}
                            >
                              {isRewriting ? (
                                <>
                                  <RefreshCw className="w-3 h-3 animate-spin" /> Summarizing...
                                </>
                              ) : (
                                <>
                                  <Sparkles className="w-3 h-3" /> Bengali Paraphrase <ArrowRight className="w-3 h-3" />
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  
                  {fetchedItems.length > visibleFeedItems && (
                    <div className="flex justify-center pt-2">
                      <button
                        onClick={() => setVisibleFeedItems(prev => prev + 5)}
                        className="px-4 py-2 bg-blue-50 hover:bg-blue-100 hover:border-blue-300 text-blue-700 font-bold border border-blue-150 rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1.5 shadow-3xs"
                        id="load-more-feed-btn"
                      >
                        <RefreshCw className="w-3.5 h-3.5 animate-pulse" />
                        {language === "bn" ? "আরও খবর লোড করুন" : "Load More News"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {role === "admin" && activeTab === "license-tracker" && (
          (role as string) === "guest" ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-8 space-y-6 flex-1 flex flex-col items-center justify-center min-h-[500px] text-center">
              <div className="w-16 h-16 bg-amber-50 text-amber-500 border border-amber-200 rounded-full flex items-center justify-center mx-auto shadow-xs">
                <Lock className="w-8 h-8 animate-bounce" />
              </div>
              <div className="space-y-2">
                <h4 className="text-base font-bold text-slate-900">
                  License Sites Manager is Locked
                </h4>
                <p className="text-xs text-slate-500 max-w-sm leading-relaxed mx-auto">
                  Monitoring activated domain logs, viewing client server diagnostics, and executing ping triggers are reserved for authorized administrators.
                </p>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-left space-y-2 max-w-sm mx-auto">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-sans">
                  How to unlock?
                </span>
                <p className="text-xs text-slate-600 font-sans leading-relaxed">
                  Click the <strong>Lock Sandbox</strong> button at the top right of this page, and log in with the authorized administrator credentials to manage licensed domains and run pings.
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6 flex-1 flex flex-col min-h-[500px]">
              <div>
                <h4 className="text-sm font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-blue-600 animate-pulse" />
                  License Sites Manager
                </h4>
                <p className="text-xs text-slate-500">
                  Track WordPress client sites using your active license. Run automated news upload diagnostic pings.
                </p>
              </div>

            {/* Display message banners */}
            {siteSuccessMsg && (
              <div className="p-3 text-xs bg-emerald-50 text-emerald-800 rounded-lg border border-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{siteSuccessMsg}</span>
              </div>
            )}
            {siteErrorMsg && (
              <div className="p-3 text-xs bg-rose-50 text-rose-800 rounded-lg border border-rose-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{siteErrorMsg}</span>
              </div>
            )}

            {settings.license_status !== "active" ? (
              /* Locked screen when license is not active */
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-slate-50 rounded-xl border border-slate-150 border-dashed">
                <div className="w-12 h-12 bg-amber-50 text-amber-500 border border-amber-200 rounded-full flex items-center justify-center mb-3">
                  <ShieldAlert className="w-6 h-6 animate-bounce" />
                </div>
                <h5 className="text-xs font-bold text-slate-800 mb-1.5">
                  Premium License Required
                </h5>
                <p className="text-[11px] text-slate-500 max-w-sm leading-relaxed mb-4">
                  Domain licensing management, client diagnostics, and multi-site automated news feeds require an active premium license.
                </p>
                <button
                  onClick={() => setActiveTab("control")}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-all shadow-2xs cursor-pointer"
                >
                  Go to Activation Panel
                </button>
              </div>
            ) : (
              /* Active Licensing Console Workspace */
              <div className="space-y-6">
                
                {/* Summary Box & Limit tracker */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-150">
                  <div className="space-y-1.5">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Active License Details</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-100 font-bold select-all">
                        {settings.license_key}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-600 block leading-tight">
                      <strong>Type:</strong> {settings.license_type}
                    </span>
                    <span className="text-[10px] text-slate-500 block leading-tight">
                      <strong>Expiry:</strong> <LicenseCountdown expiryStr={settings.license_expiry} />
                    </span>
                  </div>

                  <div className="flex flex-col justify-center items-start md:items-end border-t md:border-t-0 md:border-l border-slate-200 pt-3 md:pt-0 md:pl-4">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Licensing Activation Limit</span>
                    
                    {/* Calculate limits and counts */}
                    {(() => {
                      const getLicenseLimit = () => {
                        return { num: 1, str: "1 Site" };
                      };

                      const { num: limitNum, str: limitStr } = getLicenseLimit();
                      const count = sites.filter(s => s.status === "active").length;
                      const pct = limitNum === 999 ? 0 : (count / limitNum) * 100;
                      const isAtLimit = limitNum !== 999 && count >= limitNum;

                      return (
                        <div className="w-full text-left md:text-right space-y-1">
                          <div className="flex items-baseline justify-between md:justify-end gap-2">
                            <span className="text-xl font-black text-slate-800">{count}</span>
                            <span className="text-xs text-slate-400">/ {limitStr} active</span>
                          </div>
                          
                          {/* Limit bar */}
                          {limitNum !== 999 && (
                            <div className="w-full md:w-32 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full transition-all ${isAtLimit ? "bg-rose-500" : "bg-blue-600"}`}
                                style={{ width: `${Math.min(pct, 100)}%` }}
                              />
                            </div>
                          )}

                          {isAtLimit && (
                            <span className="text-[9px] text-rose-600 font-semibold block animate-pulse">
                              ⚠️ License limit reached. Your current plan allows a maximum of {limitStr}!
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Form to add a new site */}
                <form onSubmit={handleAddSite} className="bg-white p-4 rounded-xl border border-slate-200 shadow-3xs space-y-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-3 bg-blue-600 rounded-full" />
                    <h5 className="text-xs font-bold text-slate-800">
                      Register & License New Domain
                    </h5>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">Client Domain Name</label>
                      <div className="relative">
                        <Globe className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={newSiteDomain}
                          onChange={(e) => setNewSiteDomain(e.target.value)}
                          placeholder="e.g. mynewportal.com"
                          className="w-full text-xs pl-8 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">License Expiry Shortcut</label>
                      <div className="relative">
                        <Calendar className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                        <select
                          value={newSiteExpiry}
                          onChange={(e) => setNewSiteExpiry(e.target.value)}
                          className="w-full text-xs pl-8 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                        >
                          <option value="">Default (1 Year / License Period)</option>
                          <option value={new Date(Date.now() + 30 * 24 * 3600000).toISOString().substring(0,10)}>30 Days Short Trial</option>
                          <option value={new Date(Date.now() + 90 * 24 * 3600000).toISOString().substring(0,10)}>3 Months Plan</option>
                          <option value={new Date(Date.now() + 180 * 24 * 3600000).toISOString().substring(0,10)}>6 Months Plan</option>
                          <option value={new Date(Date.now() + 1095 * 24 * 3600000).toISOString().substring(0,10)}>3 Years (Agency Extended)</option>
                          <option value="2035-12-31">Lifetime Extension (2035)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">Preset Diagnostic Status</label>
                      <select
                        value={newSiteUploadStatus}
                        onChange={(e) => setNewSiteUploadStatus(e.target.value as "success" | "error")}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                      >
                        <option value="success">🟢 Healthy Connection</option>
                        <option value="error">🔴 Trigger Connection Failure</option>
                      </select>
                    </div>
                  </div>

                  {/* Conditional Error Customizer */}
                  {newSiteUploadStatus === "error" && (
                    <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg space-y-1.5 animate-fadeIn">
                      <label className="text-[10px] font-bold text-rose-700 block">Custom Simulated Error Message</label>
                      <input
                        type="text"
                        value={newSiteCustomError}
                        onChange={(e) => setNewSiteCustomError(e.target.value)}
                        placeholder="e.g., XML-RPC is disabled on this server. Enable REST API to fix."
                        className="w-full text-xs px-3 py-1.5 border border-rose-200 rounded-md focus:outline-none focus:border-rose-400 bg-white text-rose-900"
                      />
                      <span className="text-[9px] text-rose-500 block leading-none">
                        Default: Connection error: Failed to authorize REST API keys on target WordPress.
                      </span>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-3xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Register & Connect Domain
                    </button>
                  </div>
                </form>

                {/* Directory list of active domains */}
                <div className="space-y-2.5">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Registered Domain Registry ({sites.filter(s => s.status === "active").length})</span>
                    <button 
                      type="button"
                      onClick={fetchSites}
                      className="text-[10px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Sync Registry
                    </button>
                  </div>

                  {isSitesLoading ? (
                    <div className="py-8 text-center text-slate-400 text-xs">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" />
                      Synchronizing licensing index...
                    </div>
                  ) : sites.filter(s => s.status === "active").length === 0 ? (
                    <div className="py-8 text-center text-slate-400 text-xs italic bg-slate-50 border border-slate-150 border-dashed rounded-xl">
                      No active domains registered on this license key under your plan. Add your domain above.
                    </div>
                  ) : (
                    <div className="border border-slate-150 rounded-xl overflow-hidden shadow-3xs bg-white divide-y divide-slate-100">
                      {sites.filter(s => s.status === "active").map((site) => {
                        const isTesting = testingSiteId === site.id;
                        return (
                          <div key={site.id} className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:bg-slate-50/50">
                            
                            {/* Domain info & errors */}
                            <div className="space-y-1 flex-1">
                              <div className="flex items-center gap-2">
                                <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                                <span className="text-xs font-bold text-slate-800 select-all">{site.domain}</span>
                                {site.status === "active" ? (
                                  <span className="bg-green-50 text-green-700 border border-green-100 text-[9px] font-black px-1.5 py-0.5 rounded-full">
                                    Active
                                  </span>
                                ) : (
                                  <span className="bg-slate-100 text-slate-500 border border-slate-200 text-[9px] font-black px-1.5 py-0.5 rounded-full">
                                    Suspended
                                  </span>
                                )}
                                <button 
                                  onClick={() => handleUnbindSite(site.domain)}
                                  className="ml-auto text-[9px] font-black text-rose-600 hover:text-rose-700 uppercase flex items-center gap-1"
                                  title="Unbind Domain / Transfer License"
                                >
                                  <Lock className="w-2.5 h-2.5" />
                                  Unbind & Transfer
                                </button>
                              </div>
                              
                              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500">
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                  Expiry: <strong className="text-slate-700">{site.expiryDate}</strong>
                                </span>
                                <span>•</span>
                                <span>Activated: {site.activatedAt}</span>
                                {site.lastUploadTime && (
                                  <>
                                    <span>•</span>
                                    <span>Last Checked: {site.lastUploadTime}</span>
                                  </>
                                )}
                              </div>

                              {/* Error display if there is a problem uploading news */}
                              {site.status === "active" && site.newsUploadStatus === "error" && (
                                <div className="mt-1.5 p-2 bg-rose-50 border border-rose-100 rounded-lg flex items-start gap-1.5 text-[10px] text-rose-800 animate-fadeIn">
                                  <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                                  <div className="space-y-1">
                                    <p className="font-semibold leading-tight text-rose-900">
                                      ⚠️ Automated News Syncing FAILED:
                                    </p>
                                    <p className="font-mono text-[9px] bg-white/70 p-1 rounded border border-rose-150 leading-normal select-all">
                                      {site.lastUploadError || "Connection error: Failed to authorize REST API keys on target WordPress."}
                                    </p>
                                  </div>
                                </div>
                              )}
                              
                              {site.status === "active" && site.newsUploadStatus === "success" && (
                                <div className="mt-1 flex items-center gap-1 text-[10px] text-emerald-700">
                                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                                  <span>Automated WP feed publisher connected & active.</span>
                                </div>
                              )}
                            </div>

                            {/* Actions panel */}
                            <div className="flex items-center gap-2 self-start md:self-center shrink-0">
                              {/* Toggle Active Status */}
                              <button
                                type="button"
                                onClick={() => handleToggleSiteStatus(site.id)}
                                className={`px-2 py-1 border rounded text-[10px] font-semibold transition-all cursor-pointer ${
                                  site.status === "active"
                                    ? "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                                    : "bg-green-50 hover:bg-green-100 text-green-700 border-green-200"
                                }`}
                                title={site.status === "active" ? "Deactivate License" : "Activate License"}
                              >
                                {site.status === "active" ? "Suspend License" : "Re-activate"}
                              </button>

                              {/* Dynamic simulated diagnostic upload tester */}
                              {site.status === "active" && (
                                <button
                                  type="button"
                                  onClick={() => handleTestSiteUpload(site.id, site.newsUploadStatus, site.lastUploadError)}
                                  disabled={isTesting}
                                  className={`px-2 py-1 border rounded text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                    isTesting
                                      ? "bg-slate-100 text-slate-400 border-slate-200"
                                      : site.newsUploadStatus === "success"
                                      ? "bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border-emerald-200"
                                      : "bg-amber-50 hover:bg-amber-600 text-amber-700 hover:text-white border-amber-200"
                                  }`}
                                  title="Perform automated WordPress article publishing diagnostic test"
                                >
                                  {isTesting ? (
                                    <>
                                      <RefreshCw className="w-3 h-3 animate-spin" />
                                      Pinging REST...
                                    </>
                                  ) : (
                                    <>
                                      <Activity className="w-3 h-3" />
                                      Test Upload Diagnostic
                                    </>
                                  )}
                                </button>
                              )}

                              {/* Remove site from license records */}
                              <button
                                type="button"
                                onClick={() => handleDeleteSite(site.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 border border-slate-200 hover:border-rose-150 rounded bg-white hover:bg-rose-50 transition-all cursor-pointer"
                                title="Remove / Detach Domain"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>
          )
        )}

        {/* Smart AI Manager Panel View */}
        {activeTab === "my-orders" && (
          <div className="space-y-6 animate-fade-in">
            {customerUser ? (
              <CustomerDashboardPortal 
                user={customerUser} 
                onLogout={onCustomerLogoutClick || (() => {})} 
                language={language}
              />
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-8 text-center max-w-md mx-auto space-y-4">
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto shadow-sm">
                  <User className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">Client Billing Portal</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Sign in or register a customer account to view your active premium license keys, download receipts, review order history, and upload manual payment receipts securely.
                </p>
                <div className="pt-2">
                  <button
                    onClick={onCustomerLoginClick}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-sm inline-block"
                  >
                    Login or Register Account
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {role === "admin" && activeTab === "smart-ai" && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6 flex-1 flex flex-col min-h-[500px]">
            <div>
              <div className="flex justify-between items-center mb-1">
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-purple-600 animate-pulse" />
                  Smart AI Model & Quota Manager
                </h4>
                <button
                  type="button"
                  onClick={() => { if (onReloadSmartAi) onReloadSmartAi(); }}
                  className="p-1 hover:bg-slate-100 rounded text-slate-500 hover:text-slate-800 transition-all cursor-pointer"
                  title="Reload Status"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Optimize content generation with multiple API key rotations, model health monitors, and backoff control.
              </p>
            </div>

            {/* Smart Model Settings */}
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-4">
              <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider">AI Automation Parameters</h5>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    id="chk-auto-select"
                    checked={!!smartAiState?.auto_select_model}
                    onChange={() => (window as any).handleToggleAutoSelect()}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <div className="space-y-0.5">
                    <label htmlFor="chk-auto-select" className="text-xs font-bold text-slate-800 cursor-pointer">
                      Auto Select Best Model (স্বয়ংক্রিয় বেস্ট মডেল)
                    </label>
                    <p className="text-[10px] text-slate-500 leading-normal">
                      Automatically rotates key and falls back to healthier models on 429 quota or rate limits.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 block">
                    Fresh News Sourcing Window (আরএসএস বয়সসীমা)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max="168"
                      value={smartAiState?.freshness_window_hours || 24}
                      onChange={(e) => (window as any).handleUpdateFreshness(Number(e.target.value))}
                      className="w-20 text-xs px-2 py-1 border border-slate-200 rounded focus:outline-none focus:border-blue-500 bg-white"
                    />
                    <span className="text-[11px] text-slate-500">Hours (সর্বোচ্চ বয়সসীমা)</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    RSS items older than this are safely ignored to prevent publishing outdated news. Default 24h.
                  </p>
                </div>
              </div>
            </div>

            {/* Multiple API Key Rotation */}
            <div className="border border-slate-100 rounded-xl p-4 space-y-3 bg-white">
              <div className="flex justify-between items-center">
                <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider">API Key Rotation Pool</h5>
                <span className="bg-blue-50 text-blue-700 text-[10px] font-black px-2 py-0.5 rounded-full">
                  {smartAiState?.api_keys?.length || 0} Key(s) Pool
                </span>
              </div>
              <p className="text-[10px] text-slate-500">
                Provide multiple Gemini API keys. The system rotates to the next key if one hits its rate limits.
              </p>

              <div className="flex gap-2">
                <input
                  type="password"
                  value={newApiKeyInput}
                  onChange={(e) => setNewApiKeyInput(e.target.value)}
                  placeholder="Paste a new Gemini API Key (AIzaSy...)"
                  className="flex-1 text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white font-mono"
                />
                <button
                  type="button"
                  onClick={() => (window as any).handleAddApiKey()}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition-all cursor-pointer shadow-xs whitespace-nowrap"
                >
                  Add Key
                </button>
              </div>

              {/* Pool List */}
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {smartAiState?.api_keys?.map((key: string, idx: number) => {
                  const isBlocked = smartAiState?.key_failures?.[key] > 0;
                  return (
                    <div key={idx} className="flex justify-between items-center bg-slate-50 p-2 rounded-lg border border-slate-100 text-xs font-mono">
                      <div className="flex items-center gap-2 overflow-hidden truncate">
                        <KeyRound className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate text-[11px] text-slate-600">
                          {key.substring(0, 10)}••••••••••••••••{key.slice(-4)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isBlocked ? (
                          <span className="bg-rose-100 text-rose-800 border border-rose-200 text-[9px] font-black px-1.5 py-0.5 rounded-sm">
                            QUOTA EXCEEDED
                          </span>
                        ) : (
                          <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[9px] font-black px-1.5 py-0.5 rounded-sm">
                            HEALTHY
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => (window as any).handleRemoveApiKey(key)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-150 transition-all"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {(!smartAiState?.api_keys || smartAiState?.api_keys?.length === 0) && (
                  <p className="text-[10px] text-slate-400 italic text-center py-2">
                    No custom keys added yet. Using system default credentials or System default engine.
                  </p>
                )}
              </div>
            </div>

            {/* Model Health Status */}
            <div className="space-y-3">
              <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Model Health Status</h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(smartAiState?.model_metrics || {}).map(([model, mData]: [string, any]) => {
                  const isRecommended = model === "gemini-2.5-flash";
                  const total = mData.successCount + mData.failCount;
                  const successRate = total > 0 ? Math.round((mData.successCount / total) * 100) : 100;
                  const avgLat = mData.totalLatency > 0 && mData.successCount > 0 ? Math.round(mData.totalLatency / mData.successCount) : 480;

                  return (
                    <div key={model} className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-2">
                      <div className="flex justify-between items-start">
                        <div className="space-y-0.5">
                          <span className="text-[11px] font-bold text-slate-800 font-mono block">
                            {model}
                          </span>
                          <span className="text-[9px] text-slate-500 font-sans">
                            {isRecommended ? "Recommended Today" : "Secondary Backup"}
                          </span>
                        </div>
                        {isRecommended && (
                          <span className="bg-purple-100 text-purple-800 text-[8px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider">
                            RECOMMENDED
                          </span>
                        )}
                      </div>

                      {/* Health stats */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-slate-100 pt-1.5 text-[10px]">
                        <div>
                          <span className="text-slate-400">Success Rate:</span>
                          <strong className="text-slate-700 block">{successRate}%</strong>
                        </div>
                        <div>
                          <span className="text-slate-400">Avg Latency:</span>
                          <strong className="text-slate-700 block">{avgLat}ms</strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Automatic Background Retry Queue */}
            <div className="border border-slate-100 rounded-xl p-4 space-y-3 bg-slate-50">
              <div className="flex justify-between items-center">
                <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <Database className="w-3.5 h-3.5 text-slate-400" />
                  Background Retry Queue (ব্যর্থ আরএসএস রিট্রাই কিউ)
                </h5>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => (window as any).handleRunRetryQueue()}
                    disabled={isRunningRetries || !smartAiState?.retry_queue?.length}
                    className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded text-[10px] font-bold transition-all flex items-center gap-1 disabled:opacity-50"
                  >
                    {isRunningRetries ? (
                      <>
                        <RefreshCw className="w-3 h-3 animate-spin" />
                        Running...
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        Retry Queue
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => (window as any).handleClearRetryQueue()}
                    disabled={!smartAiState?.retry_queue?.length}
                    className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-[10px] font-bold transition-all disabled:opacity-50"
                  >
                    Clear Queue
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {smartAiState?.retry_queue?.map((job: any) => (
                  <div key={job.id} className="bg-white p-3 rounded-lg border border-slate-150 space-y-1 text-xs">
                    <div className="flex justify-between items-start">
                      <span className="font-bold text-slate-800 truncate block max-w-[280px]">
                        {job.title}
                      </span>
                      <span className="bg-amber-100 text-amber-800 text-[9px] font-black px-1.5 py-0.5 rounded">
                        {job.attemptCount}/3 Attempts
                      </span>
                    </div>
                    {job.error && (
                      <p className="font-mono text-[9px] bg-rose-50/50 p-1.5 rounded border border-rose-100 text-rose-800 leading-normal">
                        {job.error}
                      </p>
                    )}
                    <div className="flex justify-between text-[9px] text-slate-400">
                      <span>Tier: {job.tier}</span>
                      <span>Next Run: {new Date(job.nextAttemptAt).toLocaleTimeString()}</span>
                    </div>
                  </div>
                ))}
                {(!smartAiState?.retry_queue || smartAiState?.retry_queue?.length === 0) && (
                  <p className="text-[10px] text-slate-400 italic text-center py-4">
                    The background retry queue is empty. Failures will automatically stream here!
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Pricing Plans Manager View */}
        {role === "admin" && activeTab === "plans-admin" && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6 flex-1 flex flex-col min-h-[500px]">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4">
              <div>
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 font-sans">
                  <Coins className="w-4 h-4 text-amber-500" />
                  WordPress Plugin Plans Manager
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Configure live tiers, pricing, active licenses, badges, and display translations instantly on the landing page checkout.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
                  <input
                    type="checkbox"
                    checked={showDeletedPlans}
                    onChange={(e) => setShowDeletedPlans(e.target.checked)}
                    className="h-3.5 w-3.5 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                  />
                  <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Show Archived</span>
                </label>
                <button
                  type="button"
                  onClick={handleOpenCreateModal}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create New Plan
                </button>
              </div>
            </div>

            {/* Plans List Table/Cards */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {adminPlans.map((plan, index) => {
                const isFirst = index === 0;
                const isLast = index === adminPlans.length - 1;
                return (
                  <div 
                    key={plan.id}
                    className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                      plan.enabled !== false 
                        ? "bg-slate-50/50 border-slate-200/80 hover:border-slate-300" 
                        : "bg-slate-50/20 border-slate-200/40 opacity-70"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h5 className="font-bold text-slate-800 text-sm">{plan.name}</h5>
                            {plan.badge && (
                              <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase ${
                                plan.color === "emerald" ? "bg-emerald-100 text-emerald-800" :
                                plan.color === "purple" ? "bg-purple-100 text-purple-800" :
                                plan.color === "rose" ? "bg-rose-100 text-rose-800" :
                                plan.color === "amber" ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"
                              }`}>
                                {plan.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 font-mono mt-0.5">{plan.id} • {plan.duration}</p>
                        </div>
                        
                        <div className="flex items-center gap-1">
                          {/* Reordering */}
                          <button
                            type="button"
                            disabled={isFirst}
                            onClick={() => handleReorderPlan(plan.id, "up")}
                            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-all disabled:opacity-30 cursor-pointer"
                            title="Move Up"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isLast}
                            onClick={() => handleReorderPlan(plan.id, "down")}
                            className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-all disabled:opacity-30 cursor-pointer"
                            title="Move Down"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Info Pills */}
                      <div className="flex flex-wrap gap-1.5">
                        <span className="bg-slate-100 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-sm font-sans">
                          Price: ৳{plan.price}
                        </span>
                        {plan.nameBn && (
                          <span className="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-sm">
                            BN: {plan.nameBn}
                          </span>
                        )}
                        {plan.key && (
                          <span className="bg-slate-100 text-slate-600 text-[10px] font-mono px-2 py-0.5 rounded-sm">
                            Key pattern: {plan.key}
                          </span>
                        )}
                      </div>

                      {/* Features preview */}
                      <div className="space-y-1 bg-white p-2.5 rounded-lg border border-slate-150">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Features Included</p>
                        <ul className="space-y-1">
                          {Array.isArray(plan.features) ? plan.features.slice(0, 3).map((feat: string, fIdx: number) => (
                            <li key={fIdx} className="text-[11px] text-slate-600 flex items-center gap-1">
                              <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                              <span className="truncate">{feat}</span>
                            </li>
                          )) : (
                            <li className="text-[11px] text-slate-400 italic">No features defined</li>
                          )}
                          {Array.isArray(plan.features) && plan.features.length > 3 && (
                            <li className="text-[9px] text-slate-400 italic pl-4">+{plan.features.length - 3} more...</li>
                          )}
                        </ul>
                      </div>
                    </div>

                    {/* Actions bar */}
                    <div className="border-t border-slate-100 pt-3 mt-4 flex justify-between items-center">
                      {plan.deleted ? (
                        <div className="flex items-center gap-2">
                          <span className="bg-rose-50 text-rose-600 text-[10px] font-black px-2 py-1 rounded uppercase border border-rose-100">Archived / Deleted</span>
                          <button
                            type="button"
                            onClick={() => handleRestorePlan(plan.id)}
                            className="text-emerald-600 hover:text-emerald-700 font-bold text-[10px] flex items-center gap-1 uppercase tracking-wider cursor-pointer bg-emerald-50 px-2 py-1 rounded border border-emerald-100"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Restore
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTogglePlanEnabled(plan.id, plan.enabled !== false)}
                          className={`text-[10px] font-bold px-2 py-1 rounded transition-all flex items-center gap-1 cursor-pointer ${
                            plan.enabled !== false 
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" 
                              : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          {plan.enabled !== false ? "Active / Enabled" : "Disabled"}
                        </button>
                      )}

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(plan)}
                          className="px-2.5 py-1 text-[11px] bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-800 border border-slate-200 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePlan(plan.id)}
                          className={`px-2.5 py-1 text-[11px] font-bold border rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                            plan.deleted 
                              ? "bg-rose-600 text-white border-rose-600 hover:bg-rose-700" 
                              : "bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border-slate-200 hover:border-rose-200"
                          }`}
                          title={plan.deleted ? "Permanent Delete" : "Soft Delete"}
                        >
                          <Trash2 className="w-3 h-3" />
                          {plan.deleted ? "Purge" : "Delete"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              {adminPlans.length === 0 && (
                <div className="col-span-full py-12 text-center text-slate-400 text-xs italic bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  No pricing plans found. Click Create New Plan to configure one!
                </div>
              )}
            </div>

            {/* Plan CRUD Modal form */}
            {isPlanModalOpen && (
              <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto flex flex-col">
                  <div className="p-5 border-b border-slate-100 flex justify-between items-center">
                    <h4 className="text-sm font-black text-slate-800">
                      {editingPlan ? "Modify Existing Plan Parameters" : "Create Dynamic Product Tier"}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setIsPlanModalOpen(false)}
                      className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-50 rounded-full transition-all"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleSavePlan} className="p-5 space-y-4 flex-1">
                    {plansError && (
                      <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg text-xs font-bold text-rose-700">
                        {plansError}
                      </div>
                    )}

                    {!editingPlan && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Blueprint Plan Preset (Dynamic Helper)</label>
                        <select
                          value={planPresetType}
                          onChange={(e) => handlePresetChange(e.target.value)}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white font-semibold text-slate-700"
                        >
                          <option value="custom">✨ Custom (Manually Input Parameters)</option>
                          <option value="3days">3 Days Free Trial (Blueprint Preset)</option>
                          <option value="1month">1 Month Premium Plan (Blueprint Preset)</option>
                          <option value="3months">3 Months Premium Plan (Blueprint Preset)</option>
                          <option value="6months">6 Months Premium Plan (Blueprint Preset)</option>
                          <option value="1year">1 Year Premium Plan (Blueprint Preset)</option>
                          <option value="3years">3 Years Premium Plan (Blueprint Preset)</option>
                          <option value="lifetime">Lifetime Elite Agency (Blueprint Preset)</option>
                        </select>
                        <p className="text-[10px] text-slate-400 mt-1">
                          Selecting a preset automatically populates and locks all metadata fields. Only "Custom" allows manual edits.
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Plan Identifier ID</label>
                        <input
                          type="text"
                          required
                          disabled={!!editingPlan}
                          value={planId}
                          onChange={(e) => setPlanId(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
                          placeholder="e.g. 1mon, lifetime"
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-slate-50 disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Price (BDT)</label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={planPrice}
                          onChange={(e) => setPlanPrice(Number(e.target.value))}
                          placeholder="e.g. 49"
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">English Title</label>
                        <input
                          type="text"
                          required
                          value={planName}
                          onChange={(e) => setPlanName(e.target.value)}
                          placeholder="e.g. 1-Month Premium Plan"
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Bengali translation</label>
                        <input
                          type="text"
                          required
                          value={planNameBn}
                          onChange={(e) => setPlanNameBn(e.target.value)}
                          placeholder="e.g. ১-মাস প্রিমিয়াম প্ল্যান"
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Duration text</label>
                        <input
                          type="text"
                          required
                          value={planDuration}
                          onChange={(e) => setPlanDuration(e.target.value)}
                          placeholder="e.g. 1 month, lifetime"
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Default License Match Key</label>
                        <input
                          type="text"
                          required
                          value={planKey}
                          onChange={(e) => setPlanKey(e.target.value?.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
                          placeholder="e.g. WPMS-1MON-PRO1-1111"
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-100 disabled:text-slate-500 font-mono uppercase"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">License Prefix ID</label>
                        <input
                          type="text"
                          required
                          value={planPrefix}
                          onChange={(e) => setPlanPrefix(e.target.value?.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                          placeholder="e.g. 1MON, LIFE"
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-100 disabled:text-slate-500 font-mono uppercase"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">License Pattern Format</label>
                        <input
                          type="text"
                          required
                          value={planPattern}
                          onChange={(e) => setPlanPattern(e.target.value)}
                          placeholder="e.g. WPMS-1MON-XXXX"
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-100 disabled:text-slate-500 font-mono uppercase"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Badge label (Optional)</label>
                        <input
                          type="text"
                          value={planBadge}
                          onChange={(e) => setPlanBadge(e.target.value)}
                          placeholder="e.g. Popular, Best Value"
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Theme visual color</label>
                        <select
                          value={planColor}
                          onChange={(e) => setPlanColor(e.target.value)}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                        >
                          <option value="blue">Blue (Standard)</option>
                          <option value="emerald">Emerald (Green)</option>
                          <option value="purple">Purple (Elite)</option>
                          <option value="rose">Rose (Red Accent)</option>
                          <option value="amber">Amber (Gold Badge)</option>
                          <option value="slate">Slate (Muted Grey)</option>
                        </select>
                      </div>
                    </div>

                    {/* License and Quota Section */}
                    <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-200 space-y-3">
                      <h5 className="text-[10px] font-black text-slate-500 uppercase flex items-center gap-1.5">
                        <ShieldCheck className="w-3 h-3 text-blue-500" />
                        License & Quota Rules (Backend Sync)
                      </h5>
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Days</label>
                          <input
                            type="number"
                            value={planDurationDays}
                            onChange={(e) => setPlanDurationDays(Number(e.target.value))}
                            className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded bg-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">Downloads</label>
                          <input
                            type="number"
                            value={planDownloadLimit}
                            onChange={(e) => setPlanDownloadLimit(Number(e.target.value))}
                            className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded bg-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 uppercase mb-1">AI Quota</label>
                          <input
                            type="number"
                            value={planAiQuota}
                            onChange={(e) => setPlanAiQuota(Number(e.target.value))}
                            className="w-full text-xs px-2 py-1.5 border border-slate-200 rounded bg-white font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Wallet Selection Section */}
                    <div className="bg-indigo-50/30 p-4 rounded-xl border border-indigo-100 space-y-3">
                      <h5 className="text-[10px] font-black text-slate-500 uppercase flex items-center gap-1.5">
                        <CreditCard className="w-3 h-3 text-indigo-500" />
                        Allowed Payment Wallets
                      </h5>
                      <div className="flex flex-wrap gap-2">
                        {allWallets.length === 0 ? (
                          <p className="text-[10px] text-slate-400 italic">No wallets configured in Payment Settings.</p>
                        ) : (
                          allWallets.map(wallet => (
                            <label key={wallet.id} className="flex items-center gap-1.5 bg-white border border-slate-200 px-2 py-1 rounded-lg cursor-pointer hover:border-indigo-300 transition-colors">
                              <input
                                type="checkbox"
                                checked={planAllowedWallets.includes(wallet.id)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setPlanAllowedWallets([...planAllowedWallets, wallet.id]);
                                  } else {
                                    setPlanAllowedWallets(planAllowedWallets.filter(id => id !== wallet.id));
                                  }
                                }}
                                className="h-3 w-3 rounded text-indigo-600 focus:ring-indigo-500"
                              />
                              <span className="text-[10px] font-bold text-slate-700">{wallet.name} ({wallet.number})</span>
                            </label>
                          ))
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Features list (One feature per line)</label>
                      <textarea
                        rows={4}
                        required
                        value={planFeatures}
                        onChange={(e) => setPlanFeatures(e.target.value)}
                        placeholder="1 Authorized Site License&#10;Gemini-powered Paraphrasing&#10;Unlimited Instant Rewrites&#10;Automatic Category Mapping"
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white font-sans whitespace-pre"
                      />
                    </div>

                    <div className="flex items-center gap-2 py-1">
                      <input
                        type="checkbox"
                        id="chk-plan-enabled"
                        checked={planEnabled}
                        onChange={(e) => setPlanEnabled(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <label htmlFor="chk-plan-enabled" className="text-xs text-slate-600 select-none cursor-pointer font-bold">
                        Publish and Enable Plan on Checkout portal
                      </label>
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsPlanModalOpen(false)}
                        className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSavingPlan}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50 flex items-center gap-1.5"
                      >
                        {isSavingPlan && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                        {editingPlan ? "Save Modifications" : "Deploy Product Tier"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* --- ⚙️ CENTRAL CRON MANAGER ADMIN VIEW --- */}
        {role === "admin" && activeTab === "seo-admin" && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <AdminSeoSettings />
          </div>
        )}

        {role === "admin" && activeTab === "plugin-versions-admin" && (
          <div className="mb-6">
            <AdminPluginSettings />
          </div>
        )}

        {role === "admin" && activeTab === "cron-manager" && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6 flex-1 flex flex-col min-h-[500px]">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4">
              <div>
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 font-sans">
                  <Clock className="w-4 h-4 text-indigo-500" />
                  Centralized Background Cron Pinger Control
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Manage background scheduled jobs and ping cycles for activated license domains. Refreshed dynamically from the cloud database.
                </p>
              </div>
              <button
                type="button"
                onClick={loadCronSites}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
                disabled={isCronSitesLoading}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isCronSitesLoading ? "animate-spin" : ""}`} />
                Force Synchronize
              </button>
            </div>

            {/* Stethoscope health dashboard cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/30 flex items-center gap-3">
                <div className="p-2.5 bg-indigo-100 rounded-lg text-indigo-600">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Total Registered Sites</div>
                  <div className="text-xl font-black text-slate-800 font-mono mt-0.5">{cronSites.length}</div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-emerald-100 bg-emerald-50/30 flex items-center gap-3">
                <div className="p-2.5 bg-emerald-100 rounded-lg text-emerald-600">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Active Scheduled Pings</div>
                  <div className="text-xl font-black text-slate-800 font-mono mt-0.5">
                    {cronSites.filter(s => s.active).length}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-amber-100 bg-amber-50/30 flex items-center gap-3">
                <div className="p-2.5 bg-amber-100 rounded-lg text-amber-600">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Central Success Rate</div>
                  <div className="text-xl font-black text-slate-800 font-mono mt-0.5">
                    {cronSites.length > 0 
                      ? Math.round((cronSites.filter(s => s.active && s.last_success).length / Math.max(1, cronSites.filter(s => s.active).length)) * 100) 
                      : 100}%
                  </div>
                </div>
              </div>
            </div>

            {/* Filter controls */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <input
                  type="text"
                  placeholder="Filter by Domain, License Key..."
                  value={cronSitesSearch}
                  onChange={(e) => setCronSitesSearch(e.target.value)}
                  className="w-full text-xs pl-3 pr-8 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white"
                />
              </div>
              <select
                value={cronSitesFilter}
                onChange={(e) => setCronSitesFilter(e.target.value)}
                className="text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white font-semibold text-slate-600 min-w-[140px]"
              >
                <option value="all">🌐 All Statuses</option>
                <option value="active">🟢 Active Pings Only</option>
                <option value="inactive">🔴 Paused / Expired</option>
              </select>
            </div>

            {/* Pinger URL Callout */}
            <div className="p-3 bg-slate-900 text-slate-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs border border-slate-800">
              <div className="space-y-1">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-blue-400" />
                  Central Server Cron Exec Endpoint:
                </span>
                <p className="text-[11px] text-slate-400">
                  Configure your server's system crontab (cPanel / curl pinger) to request this target to trigger automatic batches:
                </p>
              </div>
              <div className="bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 font-mono text-[10px] text-emerald-400 break-all select-all select-none">
                GET /api/cron/targets?key=ziarul_jeehad_pinger_key_993
              </div>
            </div>

            {/* Data Table */}
            <div className="flex-1 overflow-x-auto border border-slate-100 rounded-xl">
              {isCronSitesLoading ? (
                <div className="py-20 text-center flex flex-col items-center justify-center gap-2">
                  <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
                  <p className="text-xs text-slate-500 font-bold">Querying server-side registry...</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-150 text-[10px] font-black text-slate-400 uppercase tracking-wider">
                      <th className="p-3.5">Website / Domain</th>
                      <th className="p-3.5">Active License Key</th>
                      <th className="p-3.5 text-center">Auto-Ping</th>
                      <th className="p-3.5">Server Health</th>
                      <th className="p-3.5">Versions</th>
                      <th className="p-3.5">Last Logged Connection</th>
                      <th className="p-3.5 text-center">Diagnostic Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {cronSites
                      .filter(s => {
                        const searchLower = cronSitesSearch.toLowerCase();
                        const matchesSearch = s.domain.toLowerCase().includes(searchLower) || s.license_key.toLowerCase().includes(searchLower);
                        const matchesFilter = cronSitesFilter === "all" 
                          || (cronSitesFilter === "active" && s.active) 
                          || (cronSitesFilter === "inactive" && !s.active);
                        return matchesSearch && matchesFilter;
                      })
                      .map((site) => {
                        const isExpired = site.status === "expired" || site.status === "inactive";
                        return (
                          <tr key={site.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-3.5">
                              <div className="flex flex-col">
                                <a 
                                  href={site.website_url} 
                                  target="_blank" 
                                  rel="noopener noreferrer" 
                                  className="font-bold text-slate-700 hover:text-blue-600 transition-all flex items-center gap-1"
                                >
                                  <Globe className="w-3.5 h-3.5 text-slate-400" />
                                  {site.domain}
                                </a>
                                <span className="text-[10px] text-slate-400">ID: {site.id}</span>
                              </div>
                            </td>
                            <td className="p-3.5">
                              <div className="flex items-center gap-1.5 font-mono">
                                <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                                <span className="font-bold text-slate-600">{site.license_key}</span>
                              </div>
                            </td>
                            <td className="p-3.5 text-center">
                              <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                site.active 
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200" 
                                  : "bg-rose-50 text-rose-700 border border-rose-200"
                              }`}>
                                {site.active ? "🟢 Enabled" : "🔴 Disabled"}
                              </span>
                            </td>
                            <td className="p-3.5">
                              <div className="flex items-center gap-1.5">
                                <div className={`w-2 h-2 rounded-full ${
                                  isExpired ? "bg-rose-500" : (site.active ? "bg-emerald-500 animate-pulse" : "bg-slate-400")
                                }`} />
                                <span className="font-bold capitalize text-slate-700">{site.status || (site.active ? "active" : "inactive")}</span>
                              </div>
                            </td>
                            <td className="p-3.5">
                              <span className="font-mono text-[10px] text-slate-500">
                                v{site.plugin_version || "1.2.0"} (WP {site.wp_version || "6.5"})
                              </span>
                            </td>
                            <td className="p-3.5">
                              <div className="flex flex-col">
                                <span className="font-semibold text-slate-600">
                                  {site.last_ping ? new Date(site.last_ping).toLocaleTimeString() : "Never"}
                                </span>
                                <span className="text-[9px] text-slate-400">
                                  Success: {site.last_success ? new Date(site.last_success).toLocaleDateString() : "Never"}
                                </span>
                              </div>
                            </td>
                            <td className="p-3.5">
                              <div className="flex justify-center items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => retryCronSite(site.id)}
                                  disabled={!site.active}
                                  className="px-2 py-1 text-[10px] bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 hover:text-slate-900 border border-slate-200 rounded font-bold transition-all flex items-center gap-1 cursor-pointer"
                                  title="Test Diagnostic Trigger on WP"
                                >
                                  <Play className="w-2.5 h-2.5 text-indigo-500" />
                                  Ping
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleCronSite(site.id, site.active)}
                                  className={`px-2 py-1 text-[10px] text-white border rounded font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                    site.active 
                                      ? "bg-amber-600 hover:bg-amber-700 border-amber-600" 
                                      : "bg-emerald-600 hover:bg-emerald-700 border-emerald-600"
                                  }`}
                                  title={site.active ? "Deactivate Pinger" : "Re-activate Pinger"}
                                >
                                  <Power className="w-2.5 h-2.5" />
                                  {site.active ? "Pause" : "Resume"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteCronSite(site.id)}
                                  className="p-1 text-slate-400 hover:text-rose-600 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-150 rounded transition-all cursor-pointer"
                                  title="Remove Website Permanently"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    {cronSites.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 text-xs italic bg-slate-50 rounded-b-xl border-dashed">
                          No websites currently registered. The plugin automatically connects here on activation!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {/* LIVE SIMULATION STREAM FOR CRON PROOF */}
            <div className="mt-8 border-t border-slate-100 pt-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-slate-500" />
                  <h4 className="text-xs font-black text-slate-700 uppercase tracking-tight">WP-Cron Engine Live Stream</h4>
                  <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                </div>
                <button 
                  onClick={loadSimulatedLogs}
                  className="text-[10px] font-bold text-sky-600 hover:text-sky-700 flex items-center gap-1 cursor-pointer"
                  type="button"
                >
                  <RefreshCw className={`w-3 h-3 ${isLogsLoading ? "animate-spin" : ""}`} />
                  Refresh Stream
                </button>
              </div>
              <div className="bg-slate-900 rounded-xl p-4 font-mono text-[11px] leading-relaxed max-h-[300px] overflow-y-auto shadow-inner border border-slate-800">
                {simulatedLogs.length === 0 ? (
                  <div className="text-slate-600 italic py-4 text-center">
                    Initializing real-time simulation stream... Waiting for next cron trigger.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {simulatedLogs.slice().reverse().map((log, i) => (
                      <div key={i} className="flex gap-3 items-start border-b border-slate-800/50 pb-1.5 last:border-0 last:pb-0">
                        <span className="text-slate-500 flex-shrink-0">[{log.time}]</span>
                        <span className={`flex-shrink-0 font-bold uppercase ${
                          log.type === "success" ? "text-emerald-400" :
                          log.type === "error" ? "text-rose-400" :
                          log.type === "warning" ? "text-amber-400" : "text-sky-400"
                        }`}>
                          {log.type}:
                        </span>
                        <span className="text-slate-300">{log.message}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <p className="mt-2 text-[10px] text-slate-400 italic">
                Note: This is a real-time server-side simulation log. Refresh to see the latest automated publishing tasks.
              </p>
            </div>
          </div>
        )}

        {/* --- 💳 PAYMENT MANAGEMENT --- */}
        {role === "admin" && activeTab === "payment-management-admin" && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6 flex-1 flex flex-col min-h-[500px]">
            <div className="border-b border-slate-100 pb-4 mb-2">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 font-sans">
                <CreditCard className="w-4 h-4 text-indigo-500" />
                Payment Management Console
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Configure Cloudinary integration, add/edit payment wallets, set active status, and link allowed plans.
              </p>
            </div>
            <AdminPaymentSettings />
          </div>
        )}

        {/* --- 📝 PERSISTENT AUDIT TRAIL LOGS VIEW --- */}
        {role === "admin" && activeTab === "orders-admin" && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <div className="border-b border-slate-100 pb-4 mb-6">
                <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-600" />
                  Manual Payment & Order Verification
                </h2>
                <p className="text-xs text-slate-500 font-medium">Manage customer purchase orders, verify payments, and activate premium licenses.</p>
              </div>
              <AdminOrderManager />
            </div>
          </div>
        )}

        {role === "admin" && activeTab === "customers-admin" && (
          <div className="space-y-6 animate-fade-in">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <div className="border-b border-slate-100 pb-4 mb-6">
                <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-600" />
                  Wp NewsMaster Customer Registry
                </h2>
                <p className="text-xs text-slate-500 font-medium">View and manage all registered customers, their plans, and license assignments.</p>
              </div>
              <AdminCustomerRegistry />
            </div>
          </div>
        )}

        {role === "admin" && activeTab === "audit-logs" && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6 flex-1 flex flex-col min-h-[500px]">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 pb-4">
              <div>
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 font-sans">
                  <FileText className="w-4 h-4 text-slate-500" />
                  Wp NewsMaster Security Audit Trail
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Chronological log of license triggers, domain migrations, and diagnostic events. Built with absolute integrity.
                </p>
              </div>
              <button
                type="button"
                onClick={loadAuditLogs}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-all flex items-center gap-1.5 cursor-pointer"
                disabled={isAuditLogsLoading}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAuditLogsLoading ? "animate-spin" : ""}`} />
                Refresh Logs
              </button>
            </div>

            {/* Event Filter Select */}
            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={auditLogsFilter}
                onChange={(e) => setAuditLogsFilter(e.target.value)}
                className="text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 bg-white font-semibold text-slate-600 w-full sm:max-w-xs"
              >
                <option value="all">📝 All Audit Events</option>
                <option value="License Activated">🔑 License Activations Only</option>
                <option value="License Deactivated">🔒 License Deactivations Only</option>
                <option value="Website Registered">🌐 Website Registrations Only</option>
                <option value="Website Removed">🗑️ Website Removals Only</option>
                <option value="Cron Registered">⚡ Cron Scheduling Only</option>
                <option value="Cron Disabled">⏸️ Cron Pauses Only</option>
                <option value="Cron Success">✅ Cron Success Triggers</option>
              </select>
            </div>

            {/* Audit Logs Table List */}
            <div className="flex-1 overflow-x-auto border border-slate-100 rounded-xl">
              {isAuditLogsLoading ? (
                <div className="py-20 text-center flex flex-col items-center justify-center gap-2">
                  <RefreshCw className="w-8 h-8 text-slate-400 animate-spin" />
                  <p className="text-xs text-slate-500 font-bold">Loading security ledger...</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-150 text-[10px] font-black text-slate-400 uppercase tracking-wider">
                      <th className="p-3.5">Log Event</th>
                      <th className="p-3.5">Audit Log Severity</th>
                      <th className="p-3.5">Details Summary</th>
                      <th className="p-3.5">Timestamp (UTC)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {auditLogs
                      .filter(log => {
                        if (auditLogsFilter === "all") return true;
                        return log.event === auditLogsFilter;
                      })
                      .map((log) => {
                        const isSuccess = ["License Activated", "Website Registered", "Cron Registered", "Cron Success"].includes(log.event);
                        const isFailure = ["License Deactivated", "Website Removed", "Cron Disabled"].includes(log.event);
                        return (
                          <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-3.5 font-bold text-slate-700">
                              <span className="flex items-center gap-1.5">
                                <span className={`w-2 h-2 rounded-full ${
                                  isSuccess ? "bg-emerald-500" : (isFailure ? "bg-rose-500" : "bg-blue-500")
                                }`} />
                                {log.event}
                              </span>
                            </td>
                            <td className="p-3.5">
                              <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                                isSuccess 
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-100" 
                                  : (isFailure ? "bg-rose-50 text-rose-700 border border-rose-100" : "bg-blue-50 text-blue-700 border border-blue-100")
                              }`}>
                                {isSuccess ? "SUCCESS / INFO" : (isFailure ? "REVOKED / WARN" : "INFO")}
                              </span>
                            </td>
                            <td className="p-3.5 text-slate-600 font-sans tracking-tight">
                              {log.details}
                            </td>
                            <td className="p-3.5 text-slate-400 font-mono text-[10px]">
                              {new Date(log.timestamp).toLocaleString("en-US", { timeZone: "UTC" })} UTC
                            </td>
                          </tr>
                        );
                      })}
                    {auditLogs.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-12 text-center text-slate-400 text-xs italic bg-slate-50 rounded-b-xl border-dashed">
                          No audit trail events recorded in system ledger.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}


      </div>

      {/* Right Column: Logging Monitor Console Terminal (5 cols) & Developer Connections Profile */}
      <div className="lg:col-span-5 flex flex-col gap-6">
        <div className="flex flex-col bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-lg min-h-[420px]">
          {/* Terminal Header */}
          <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span className="font-mono text-xs font-semibold tracking-wide text-slate-300">
                WP-Cron Event Logger Output
              </span>
            </div>

            {role === "admin" && (
              <button
                onClick={onClearLogs}
                className="px-2 py-1 text-[10px] bg-slate-800 hover:bg-slate-700 hover:text-rose-400 rounded text-slate-400 font-semibold transition-all border border-slate-700"
                id="clear-logs-btn"
              >
                Clear Log option
              </button>
            )}
          </div>

          {/* Terminal Console Stream Output */}
          <div className="flex-1 p-4 overflow-y-auto font-mono text-[11px] leading-relaxed text-slate-300 bg-slate-950 custom-scrollbar flex flex-col gap-2 h-[300px]">
            {logs.length === 0 ? (
              <p className="text-slate-600 text-center italic mt-4">Console terminal clear. Activity output is clean.</p>
            ) : (
              [...logs].reverse().map((log, idx) => {
                let textClass = "text-slate-300";
                let typeLabel = "[INFO]";
                
                if (log.type === "success") {
                  textClass = "text-emerald-400 font-semibold";
                  typeLabel = "[SUCCESS]";
                } else if (log.type === "warning") {
                  textClass = "text-yellow-400 font-semibold";
                  typeLabel = "[WARN]";
                } else if (log.type === "error") {
                  textClass = "text-rose-400 font-bold";
                  typeLabel = "[ERROR]";
                }

                return (
                  <div key={idx} className="border-b border-slate-900 pb-1.5 flex gap-1.5 items-start">
                    <span className="text-slate-600 shrink-0">[{log.time}]</span>
                    <span className={`${textClass} shrink-0`}>{typeLabel}</span>
                    <span className="text-slate-200 select-text break-words whitespace-pre-wrap">{log.message}</span>
                  </div>
                );
              })
            )}
          </div>

          {/* Terminal Help banner */}
          <div className="p-3 bg-slate-900 border-t border-slate-800 text-[10px] text-slate-400 flex items-start gap-1.5 font-sans leading-normal">
            <HelpCircle className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
            <span>
              Hourly WordPress schedule runs are simulation-safe. No live WordPress instances will be affected, but all checks, network connections, and Gemini rewrite hashes are accurately simulated!
            </span>
          </div>
        </div>

        {/* Developer Connections Profile Card (as hand-drawn by the user) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col items-center text-center">
          <div className="relative mb-3">
            <img 
              src={jeehadAvatar} 
              alt="Md. Ziarul Islam Jeehad" 
              className="w-20 h-20 rounded-full object-cover border-2 border-blue-500 shadow-sm"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = "https://secure.gravatar.com/avatar/60c0423bb0d970e5b77fb1849a71b12b?s=150&d=mm&r=g";
              }}
              referrerPolicy="no-referrer"
            />
            <span className="absolute bottom-0 right-1 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full animate-pulse" title="Online for support" />
          </div>
          
          <h4 className="text-sm font-bold text-slate-800">Md. Ziarul Islam Jeehad</h4>
          <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full mt-1 mb-2">Full Stack Digital Solution Expert</span>
          
          <p className="text-xs text-slate-600 leading-relaxed max-w-sm mb-3">
            Need help with custom RSS feeds, auto-publishing, API setups, or extending this plugin with premium features? Connect with me directly for expert assistance and tailored WordPress solutions.{"  "}
            <a 
              href="https://wpnewsmaster.netlify.app/about" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-blue-600 hover:text-blue-700 font-bold inline-flex items-center gap-0.5 underline hover:no-underline"
            >
              Check My Portfolio <ArrowUpRight className="w-3 h-3" />
            </a>
          </p>
          
          <div className="w-full border-t border-slate-100 pt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs font-semibold">
            <a 
              href="https://www.facebook.com/wpnewsmaster" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="flex items-center gap-1.5 text-[#1877F2] hover:opacity-80 transition-all"
            >
              <Facebook className="w-3.5 h-3.5" /> Facebook
            </a>
            <a 
              href="https://wa.me/8801631142394" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="flex items-center gap-1.5 text-[#25D366] hover:opacity-80 transition-all"
            >
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
            </a>
            <a 
              href="skype:Jeehad13?chat" 
              className="flex items-center gap-1 text-[#00AFF0] hover:opacity-80 transition-all font-sans"
              title="Skype Username: Jeehad13"
            >
              <span className="font-mono text-xs font-bold mr-0.5">S</span> Skype
            </a>
            <a 
              href="mailto:realtimebd24@gmail.com" 
              className="flex items-center gap-1 text-rose-600 hover:opacity-80 transition-all font-sans"
              title="Email: realtimebd24@gmail.com"
            >
              <Mail className="w-3.5 h-3.5" /> Email
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
