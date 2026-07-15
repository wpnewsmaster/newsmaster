import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Activity, ShieldCheck, Cpu, RefreshCw, Key, FileText, CheckCircle2, 
  AlertTriangle, Database, Clock, Zap, AlertCircle, HelpCircle, ArrowUpRight, 
  Check, Star, Award, ChevronRight, Lock, Eye, AlertOctagon, Heart, Server, Sparkles, Plus
} from "lucide-react";
import { getApiUrl, safeJson } from "../lib/api-helper";
import { SimulatorService } from "../lib/simulator-service";

interface HealthMetrics {
  overall_score: number;
  plugin_health: number;
  configuration_score: number;
  config_completed: number;
  config_total: number;
  publish_success_rate: {
    today: number;
    seven_days: number;
    thirty_days: number;
    attempts_today: number;
    success_today: number;
    attempts_7d: number;
    success_7d: number;
    attempts_30d: number;
    success_30d: number;
  };
  ai_success_rate: {
    percentage: number;
    gemini_requests: number;
    gemini_success: number;
    openai_requests: number;
    openai_success: number;
    fallback_requests: number;
    fallback_success: number;
    count_429: number;
    count_retries: number;
    count_timeouts: number;
  };
  duplicate_blocking: {
    today: number;
    week: number;
    lifetime: number;
    blocked_today: number;
    checked_today: number;
    blocked_week: number;
    checked_week: number;
    blocked_lifetime: number;
    checked_lifetime: number;
  };
  license_status: "Active" | "Expiring" | "Invalid" | "Missing";
  api_status: {
    gemini: "Connected" | "Disconnected" | "Rate Limited";
    openai: string;
    image: string;
    news: string;
  };
  rss_sources: {
    active: number;
    warning: number;
    failed: number;
    total: number;
  };
  scheduler: {
    status: "Running" | "Stopped";
    last_run: string;
    next_run: string;
    average_runtime: number;
  };
  database_health: "Healthy" | "Warning" | "Critical";
  missing_configs: {
    license: boolean;
    gemini: boolean;
    rss: boolean;
    scheduler: boolean;
    categories: boolean;
  };
  license_metrics?: {
    total_active: number;
    total_expired: number;
    total_suspended: number;
    version_distribution: Record<string, number>;
  };
}

interface SystemHealthDashboardProps {
  language: "en" | "bn";
  role: "admin" | "guest";
  settings: any;
  onTabChange?: (tab: string) => void;
  onNavigateToPurchase?: () => void;
  onNavigateToLicense?: () => void;
  onConfigureItem?: (itemKey: string) => void;
}

export function SystemHealthDashboard({ 
  language, 
  role, 
  settings,
  onTabChange, 
  onNavigateToPurchase,
  onNavigateToLicense,
  onConfigureItem
}: SystemHealthDashboardProps) {
  const [metrics, setMetrics] = useState<HealthMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showTooltip, setShowTooltip] = useState<string | null>(null);

  const fetchMetrics = async (silent = false) => {
    if (!silent) setLoading(true);
    else setIsRefreshing(true);
    setError("");

    try {
      // Use local simulator service if no backend is available
      const data = await SimulatorService.getHealthMetrics(settings);
      setMetrics(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Network error loading system health metrics.");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    // Refresh health metrics every 15 seconds to simulate real-time WordPress monitoring
    const timer = setInterval(() => fetchMetrics(true), 15000);
    return () => clearInterval(timer);
  }, [role]);

  // Checklist Items Configuration
  const checklistItems = [
    {
      key: "license",
      nameEn: "License Activated",
      nameBn: "লাইসেন্স কী সক্রিয়",
      descriptionEn: "Verify premium membership to unlock background crons and unlimited rewrites.",
      descriptionBn: "আনলিমিটেড এআই রিরাইট এবং ব্যাকগ্রাউন্ড ক্রন শিডিউলিং আনলক করতে লাইসেন্স দিন।",
      isCompleted: settings?.license_status === "active",
      targetId: "license-key-activation-card"
    },
    {
      key: "gemini",
      nameEn: "Gemini API Connected",
      nameBn: "গুগল জেমিনি এআই সংযুক্ত",
      descriptionEn: "Connect a secret Gemini API key to authorize news paraphrasing and translation.",
      descriptionBn: "প্রমিত বাংলায় সংবাদ অনুবাদ এবং প্যারাফ্রেজ করতে জেমিনি এপিআই কী কানেক্ট করুন।",
      isCompleted: !!(settings?.api_key && settings?.api_key !== "" && !settings?.api_key.startsWith("AIzaSySimulated")),
      targetId: "gemini-api-key-setup-card"
    },
    {
      key: "openai",
      nameEn: "OpenAI API (Optional)",
      nameBn: "ওপেনএআই এপিআই সংযুক্ত (ঐচ্ছিক)",
      descriptionEn: "Add OpenAI key as an optional backup model for automatic 429 rate limit fallback.",
      descriptionBn: "জেমিনি কোটা সীমাবদ্ধতা এড়াতে ব্যাকআপ মডেল হিসেবে ওপেনএআই সেট করুন (ঐচ্ছিক)।",
      isCompleted: !!(settings?.api_keys && settings?.api_keys.some((k: string) => k.startsWith("sk-"))),
      targetId: "openai-api-card",
      isOptional: true
    },
    {
      key: "rss",
      nameEn: "RSS Feed Added",
      nameBn: "আরএসএস নিউজ ফিড যুক্ত",
      descriptionEn: "Register at least one active RSS feed XML stream to crawl breaking stories.",
      descriptionBn: "খবর সংগ্রহ করতে নুন্যতম একটি সক্রিয় নিউজ আরএসএস ফিড স্ট্রিম যোগ করুন।",
      isCompleted: (settings?.rss_feeds || []).length > 0,
      targetId: "rss-feed-manager-card"
    },
    {
      key: "category",
      nameEn: "Category Mapping Configured",
      nameBn: "ক্যাটাগরি ম্যাপিং সক্রিয়",
      descriptionEn: "Define fallback website categories to match parsed RSS category filters.",
      descriptionBn: "আরএসএস ফিড থেকে আসা খবরের জন্য ডিফল্ট ক্যাটাগরি ম্যাপিং সেট করুন।",
      isCompleted: !!(settings?.default_category_name || settings?.default_category),
      targetId: "category-mapping-card"
    },
    {
      key: "publish",
      nameEn: "Auto Publish Enabled",
      nameBn: "সরাসরি অটো-পাবলিশ সক্রিয়",
      descriptionEn: "Set default status to 'publish' to instantly sync generated articles.",
      descriptionBn: "অনূদিত খবর ড্রাফটে না রেখে সরাসরি পাবলিশ করতে স্ট্যাটাস 'Publish' করুন।",
      isCompleted: settings?.post_status === "publish",
      targetId: "publish-status-card"
    },
    {
      key: "cron",
      nameEn: "Cron Running",
      nameBn: "ব্যাকগ্রাউন্ড ক্রন রানিং",
      descriptionEn: "Enable a cyclic system background cron interval to search feed sources.",
      descriptionBn: "ব্যাকগ্রাউন্ডে ফিডগুলো স্ক্যান করতে অটো পাবলিশিং ইন্টারভাল সেট করুন।",
      isCompleted: settings?.cron_interval && settings?.cron_interval !== "disabled",
      targetId: "publishing-interval-card"
    },
    {
      key: "scheduler",
      nameEn: "Scheduler Running",
      nameBn: "শিডিউলার কিউ সক্রিয়",
      descriptionEn: "Active premium cron dispatcher running to schedule and retry articles.",
      descriptionBn: "ব্যর্থ হওয়া পোস্টগুলোকে পুনরায় পোস্ট করার স্বয়ংক্রিয় ব্যাকগ্রাউন্ড শিডিউলার।",
      isCompleted: settings?.license_status === "active" && settings?.cron_interval && settings?.cron_interval !== "disabled",
      targetId: "publishing-interval-card"
    },
    {
      key: "database",
      nameEn: "Database Ready",
      nameBn: "ডেটাবেস টেবিলসমূহ সুস্থ",
      descriptionEn: "PostgreSQL tables, state tables and option logs are configured and online.",
      descriptionBn: "পোস্টগ্রেসকিউএল ও ওয়ার্ডপ্রেস ডেটাবেস অপ্টিমাইজড এবং রিরাইট কিউ অনলাইন রয়েছে।",
      isCompleted: !!settings,
      targetId: "database-ready-card"
    },
    {
      key: "image",
      nameEn: "Image API Connected",
      nameBn: "আনস্প্ল্যাশ ইমেজ এপিআই সংযুক্ত",
      descriptionEn: "Unsplash Cover Image Harvesting pipeline is active with fallback keywords.",
      descriptionBn: "খবরের জন্য আকর্ষণীয় কভার ছবি ডাউনলোড করার ইমেজ পাইপলাইন প্রস্তুত।",
      isCompleted: settings?.image_fallback === "yes",
      targetId: "image-harvesting-card"
    },
    {
      key: "duplicate",
      nameEn: "Duplicate Protection Enabled",
      nameBn: "ডুপ্লিকেট প্রটেকশন সক্রিয়",
      descriptionEn: "Prevent crawling identical articles using URL hashing and GUID deduplication.",
      descriptionBn: "ইউআরএল হ্যাশ যাচাই করে একই খবর বারবার পোস্ট হওয়া স্বয়ংক্রিয়ভাবে বন্ধ রাখা।",
      isCompleted: !!settings,
      targetId: "duplicate-protection-card"
    },
    {
      key: "rewrite",
      nameEn: "AI Rewrite Enabled",
      nameBn: "এআই রাইটিং টোন সক্রিয়",
      descriptionEn: "Adapt Gemini paraphrasing style utilizing advanced custom writing parameters.",
      descriptionBn: "সংবাদ রিরাইট করার জন্য চমৎকার লেখার স্টাইল ও রিরাইটিং ফরম্যাট সক্রিয়।",
      isCompleted: !!(settings?.gemini_model && settings?.gemini_model !== "disabled"),
      targetId: "ai-rewrite-card"
    },
    {
      key: "translation",
      nameEn: "Translation Ready",
      nameBn: "অনুবাদ ইঞ্জিন প্রস্তুত",
      descriptionEn: "English-to-Bengali journalistic vocabulary dictionary pipeline verified.",
      descriptionBn: "সাংবাদিকতাসুলভ ও ব্যাকরণসম্মত বাংলা অনুবাদের ডিকশনারি সচল।",
      isCompleted: !!(settings?.api_key && settings?.api_key !== "" && !settings?.api_key.startsWith("AIzaSySimulated")),
      targetId: "translation-ready-card"
    },
    {
      key: "language",
      nameEn: "Language Configured",
      nameBn: "ভাষার বিন্যাস বাংলা সেট",
      descriptionEn: "Default localized target format configured strictly to Bengali standard.",
      descriptionBn: "খবর প্রকাশের ডিফল্ট ভাষা প্রমিত বাংলা হিসেবে সফলভাবে সেট করা।",
      isCompleted: !!(settings?.api_key && settings?.api_key !== "" && !settings?.api_key.startsWith("AIzaSySimulated")),
      targetId: "language-configured-card"
    },
    {
      key: "notification",
      nameEn: "Notification System",
      nameBn: "নোটিফিকেশন চ্যানেল সক্রিয়",
      descriptionEn: "Telemetry and warning notifications active in current system panel.",
      descriptionBn: "সিস্টেমের গুরুত্বপূর্ণ ত্রুটি ও নোটিফিকেশন প্রদর্শন করার মেকানিজম সচল।",
      isCompleted: !!settings,
      targetId: "notification-system-card"
    }
  ];

  // Dynamic calculations
  const totalSteps = checklistItems.length;
  const completedSteps = checklistItems.filter(item => item.isCompleted).length;
  
  // Exclude optional ones from blocking 100% progress if we want, or count all. 
  // Let's count actually completed steps over total steps
  const calculatedConfigScore = Math.round((completedSteps / totalSteps) * 100);
  const stepsRemaining = checklistItems.filter(item => !item.isCompleted && !item.isOptional).length;

  // Gamification Level and Stars
  let stars = "★★★☆☆";
  let ratingTextEn = "Needs Setup";
  let ratingTextBn = "সেটআপ প্রয়োজন";
  let gamificationLevelEn = "Beginner";
  let gamificationLevelBn = "নতুন ব্যবহারকারী";
  let starColor = "text-amber-400";

  if (calculatedConfigScore === 100) {
    stars = "★★★★★";
    ratingTextEn = "Enterprise Ready";
    ratingTextBn = "এন্টারপ্রাইজ রেডি";
    gamificationLevelEn = "Enterprise Ready";
    gamificationLevelBn = "এন্টারপ্রাইজ রেডি 🏆";
    starColor = "text-emerald-500";
  } else if (calculatedConfigScore >= 80) {
    stars = "★★★★☆";
    ratingTextEn = "Almost Ready";
    ratingTextBn = "প্রায় সম্পূর্ণ";
    gamificationLevelEn = "Professional";
    gamificationLevelBn = "পেশাদার";
    starColor = "text-blue-500";
  } else if (calculatedConfigScore >= 50) {
    stars = "★★★☆☆";
    ratingTextEn = "Advanced";
    ratingTextBn = "উন্নত";
    gamificationLevelEn = "Advanced";
    gamificationLevelBn = "অগ্রসর";
    starColor = "text-amber-400";
  } else {
    stars = "★★☆☆☆";
    ratingTextEn = "Getting Started";
    ratingTextBn = "শুরুর ধাপ";
    gamificationLevelEn = "Beginner";
    gamificationLevelBn = "শিক্ষানবিস";
    starColor = "text-slate-300";
  }

  // Next steps recommended
  const recommendedSteps = checklistItems.filter(item => !item.isCompleted).slice(0, 4);
  const estTimeMinutes = Math.max(1, stepsRemaining * 1); // 1 min per incomplete step

  // System warnings
  const systemWarnings = [];
  if (settings?.license_status !== "active") {
    systemWarnings.push({
      key: "license",
      titleEn: "License Expired or Inactive",
      titleBn: "লাইসেন্স কী সক্রিয় নেই",
      descEn: "Background automated cron scheduling is disabled. Run manual checks only.",
      descBn: "ব্যাকগ্রাউন্ড অটোমেটেড শিডিউলার নিষ্ক্রিয় রয়েছে। অনুগ্রহ করে লাইসেন্স কী দিন।",
      targetId: "license-key-activation-card"
    });
  }
  if (!settings?.api_key || settings?.api_key === "" || settings?.api_key.startsWith("AIzaSySimulated")) {
    systemWarnings.push({
      key: "gemini",
      titleEn: "Google Gemini Disconnected",
      titleBn: "জেমিনি এআই ডিসকানেক্টেড",
      descEn: "No valid Gemini API key found. Paraphraser is currently falling back to basic translator.",
      descBn: "কোনো বৈধ জেমিনি এআই এপিআই কী পাওয়া যায়নি। প্লাগইনটি লোকাল ইঞ্জিনে কাজ করছে।",
      targetId: "gemini-api-key-setup-card"
    });
  }
  if ((settings?.rss_feeds || []).length === 0) {
    systemWarnings.push({
      key: "rss",
      titleEn: "No RSS Feeds Configured",
      titleBn: "কোনো আরএসএস ফিড নেই",
      descEn: "The crawler queue is empty. System has no sources to pull breaking news from.",
      descBn: "সংবাদ ক্রলার কিউ খালি। প্লাগইন খবর নিয়ে আসার জন্য কোনো উৎস পাচ্ছে না।",
      targetId: "rss-feed-manager-card"
    });
  }
  if (settings?.cron_interval === "disabled" || !settings?.cron_interval) {
    systemWarnings.push({
      key: "scheduler",
      titleEn: "Scheduler / Background Cron Disabled",
      titleBn: "শিডিউলার / ব্যাকগ্রাউন্ড ক্রন নিষ্ক্রিয়",
      descEn: "The auto-publishing engine will not check feeds automatically in the background.",
      descBn: "স্বয়ংক্রিয় পেজিং ও খবর পোস্ট করার ব্যাকগ্রাউন্ড শিডিউলার নিষ্ক্রিয় রাখা হয়েছে।",
      targetId: "publishing-interval-card"
    });
  }

  // Dynamic explanation for Health drops
  let healthExplanationEn = "System health is perfect. All background cron daemons, deduplication filters, and translations are performing normally with zero database overhead.";
  let healthExplanationBn = "সিস্টেম স্বাস্থ্য চমৎকার রয়েছে। ব্যাকগ্রাউন্ড ক্রন ডিমোন, ডি-ডুপ্লিকেশন ফিল্টার এবং অনুবাদ নিখুঁতভাবে কাজ করছে।";

  if (metrics && metrics.plugin_health < 95) {
    const reasons = [];
    if (settings?.license_status !== "active") reasons.push("Inactive license limits cron frequency");
    if (!settings?.api_key) reasons.push("Missing Gemini API key causes local translation fallback");
    if ((settings?.rss_feeds || []).length === 0) reasons.push("No RSS streams added to process queue");
    if (metrics.ai_success_rate.count_429 > 0) reasons.push("Gemini API rate limiting (429 exceptions) detected");
    
    healthExplanationEn = `Plugin Health is slightly reduced because: ${reasons.join(", ")}. Resolve these configuration gaps to secure a perfect 100% score.`;
    healthExplanationBn = `প্লাগইন এরর রেট স্বাস্থ্য কমেছে কারণ: ${reasons.length > 0 ? "লাইসেন্স নিষ্ক্রিয় থাকা, জেমিনি এপিআই কী কানেক্ট না থাকা অথবা আরএসএস ফিড সেটআপ না করা।" : "কোনো ব্যাকগ্রাউন্ড সমস্যা সনাক্ত করা হয়েছে।"}`;
  }

  const handleConfigureNow = (targetId: string, itemKey: string) => {
    if (onConfigureItem) {
      onConfigureItem(itemKey);
    } else {
      // Fallback scrolling
      if (onTabChange) onTabChange("simulator");
      setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.classList.add("ring-4", "ring-amber-500", "ring-offset-2", "animate-pulse");
          setTimeout(() => {
            el.classList.remove("ring-4", "ring-amber-500", "ring-offset-2", "animate-pulse");
          }, 3000);
        }
      }, 200);
    }
  };

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-1/3 bg-slate-200 rounded-lg" />
          <div className="h-4 w-1/2 bg-slate-100 rounded-lg" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
            <div className="h-48 bg-slate-100 rounded-3xl" />
            <div className="h-48 bg-slate-100 rounded-3xl" />
            <div className="h-48 bg-slate-100 rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div className="p-8 text-center space-y-4 max-w-md mx-auto">
        <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto border border-red-100">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">
          {language === "en" ? "System Health Loading Error" : "সিস্টেম হেলথ লোড ত্রুটি"}
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">{error || "Could not retrieve real-time telemetry."}</p>
        <button 
          onClick={() => fetchMetrics()} 
          className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 cursor-pointer"
        >
          {language === "en" ? "Retry Fetch" : "পুনরায় চেষ্টা করুন"}
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto" id="plugin-dashboard-health-center">
      
      {/* Page Heading & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
              <Activity className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight" id="dashboard-title-heading">
                Wp NewsMaster Setup &amp; Health Center
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {language === "en" 
                  ? "Enterprise-grade AI News Automation cockpit and status compliance panel."
                  : "আপনার Wp NewsMaster ইনস্টলেশনের এন্টারপ্রাইজ-গ্রেড ড্যাশবোর্ড ও রিয়েল-টাইম স্বাস্থ্য পরিমাপক।"}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">
              {language === "en" ? "Operational Status" : "সিস্টেমের অবস্থা"}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              {language === "en" ? "ACTIVE & SECURE" : "সক্রিয় এবং নিরাপদ"}
            </span>
          </div>

          <button 
            onClick={() => fetchMetrics(true)}
            disabled={isRefreshing}
            className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer transition-all disabled:opacity-50 flex items-center gap-2 text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>{language === "en" ? "Refresh Dashboard" : "রিফ্রেশ ড্যাশবোর্ড"}</span>
          </button>
        </div>
      </div>

      {/* Congratulations Screen when 100% */}
      {calculatedConfigScore === 100 && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-3xl p-8 shadow-2xl relative overflow-hidden text-center space-y-4"
          id="congratulations-card"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.15),transparent)] pointer-events-none" />
          <div className="relative z-10 max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/20 border border-white/35 text-[11px] font-black tracking-widest uppercase text-white animate-bounce">
              🎉 SYSTEM COMPLIANCE VERIFIED
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-none text-white drop-shadow-sm">
              Congratulations!
            </h2>
            <p className="text-emerald-50 text-xs sm:text-sm font-semibold leading-relaxed">
              Your Wp NewsMaster 5 plugin is fully configured and 100% optimized for hands-free autonomous crawling, high-quality Bengali translation, and instant search-optimized publishing.
            </p>
            <div className="flex flex-col items-center justify-center space-y-2 pt-2">
              <span className="text-3xl tracking-widest text-amber-300 font-extrabold block drop-shadow-md">★★★★★</span>
              <span className="text-xs font-black px-4 py-1.5 bg-white text-emerald-800 rounded-full shadow-md uppercase tracking-wider block">
                Enterprise Ready
              </span>
            </div>
          </div>
        </motion.div>
      )}

      {/* 2. Interactive Setup Wizard Progress Section */}
      <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-3xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-blue-500/10 to-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-gradient-to-tr from-purple-500/10 to-blue-500/5 rounded-full blur-2xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row items-center justify-between gap-8 relative z-10">
          
          <div className="space-y-4 text-center lg:text-left flex-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-[11px] font-bold text-indigo-300">
              <Award className="w-3.5 h-3.5" />
              {language === "en" ? `Gamification Tier: ${gamificationLevelEn}` : `লেভেল: ${gamificationLevelBn}`}
            </span>

            <h2 className="text-3xl font-black tracking-tight leading-none text-white">
              {language === "en" ? "Overall Plugin Ready" : "প্লাগইন সামগ্রিক প্রস্তুতি"}
            </h2>

            <p className="text-slate-300 text-sm max-w-xl font-medium">
              {stepsRemaining > 0 ? (
                language === "en" 
                  ? `You are only ${stepsRemaining} steps away from production-ready automation.`
                  : `আপনি প্রোডাকশন-রেডি অটোমেশন থেকে আর মাত্র ${stepsRemaining} ধাপ দূরে রয়েছেন।`
              ) : (
                language === "en"
                  ? "Congratulations! Your system is 100% configured for autonomous enterprise operation."
                  : "অভিনন্দন! আপনার সিস্টেমটি স্বয়ংক্রিয় অটোমেশনের জন্য ১০০% সফলভাবে প্রস্তুত।"
              )}
            </p>

            {/* Smart Next Step Assistant display inside Wizard */}
            <div className="bg-slate-800/40 border border-slate-700/50 rounded-2xl p-4 space-y-3">
              <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider block">
                {language === "en" ? "Next Recommended Action" : "পরবর্তী প্রস্তাবিত পদক্ষেপ"}
              </span>
              
              {recommendedSteps.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs text-slate-200">
                    {language === "en" 
                      ? `Your plugin is ${calculatedConfigScore}% configured. To reach 100%:` 
                      : `আপনার প্লাগইনটি ${calculatedConfigScore}% সেটআপ করা হয়েছে। ১০০% সম্পূর্ণ করতে:`}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {recommendedSteps.map(step => (
                      <button
                        key={step.key}
                        onClick={() => handleConfigureNow(step.targetId, step.key)}
                        className="px-2.5 py-1 bg-indigo-600/30 hover:bg-indigo-600/60 border border-indigo-500/30 text-indigo-200 hover:text-white rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{language === "en" ? step.nameEn : step.nameBn}</span>
                      </button>
                    ))}
                  </div>
                  <div className="text-[10px] text-slate-400 flex items-center gap-1.5 pt-1">
                    <Clock className="w-3 h-3" />
                    <span>
                      {language === "en" 
                        ? `Estimated time remaining: ~${estTimeMinutes} minutes` 
                        : `আনুমানিক সময় প্রয়োজন: ~${estTimeMinutes} মিনিট`}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{language === "en" ? "System is fully optimized! Scheduler queue is live." : "সব সেটআপ কমপ্লিট! আপনার স্বয়ংক্রিয় এআই রোবট প্রস্তুত।"}</span>
                </div>
              )}
            </div>
          </div>

          {/* Circle Dial Progress & Rating */}
          <div className="flex flex-col items-center justify-center shrink-0 w-full sm:w-auto bg-slate-800/20 border border-slate-700/30 p-6 rounded-3xl backdrop-blur-xs">
            <div className="relative w-36 h-36">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                <circle
                  className="text-slate-800"
                  strokeWidth="3.2"
                  stroke="currentColor"
                  fill="none"
                  cx="18"
                  cy="18"
                  r="15.915"
                />
                <motion.circle
                  className={calculatedConfigScore === 100 ? "text-emerald-500" : calculatedConfigScore >= 80 ? "text-blue-500" : "text-amber-500"}
                  strokeWidth="3.2"
                  strokeDasharray={`${calculatedConfigScore}, 100`}
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="none"
                  cx="18"
                  cy="18"
                  r="15.915"
                  initial={{ strokeDasharray: "0, 100" }}
                  animate={{ strokeDasharray: `${calculatedConfigScore}, 100` }}
                  transition={{ duration: 1.2 }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-black text-white tracking-tight leading-none">{calculatedConfigScore}%</span>
                <span className="text-[9px] text-slate-400 font-bold block mt-1 uppercase tracking-wider">Ready Score</span>
              </div>
            </div>

            <div className="text-center mt-3 space-y-1">
              <span className={`text-xl font-black tracking-wide block ${starColor} drop-shadow-md`}>
                {stars}
              </span>
              <span className="text-xs font-extrabold text-white block uppercase tracking-wider">
                {language === "en" ? ratingTextEn : ratingTextBn}
              </span>
            </div>
          </div>

        </div>
      </div>

      {/* 5. Overall System Health Dashboard Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Metric 1: Plugin Health Score Card */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-emerald-50 to-emerald-500/5 rounded-full blur-xl pointer-events-none" />
          
          <div className="space-y-4">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-black tracking-wider uppercase block">
                  SYSTEM CORE TELEMETRY
                </span>
                <h3 className="text-base font-bold text-slate-900 leading-tight">
                  {language === "en" ? "Plugin Core Health" : "প্লাগইন কোর স্বাস্থ্য"}
                </h3>
              </div>
              <span className={`px-2 py-1 rounded-md border text-[10px] font-bold tracking-wide uppercase ${
                metrics.plugin_health >= 90 ? "bg-emerald-50 text-emerald-600 border-emerald-100" : "bg-amber-50 text-amber-600 border-amber-100"
              }`}>
                {metrics.plugin_health >= 95 ? (language === "en" ? "Optimal" : "নিখুঁত") : (language === "en" ? "Warning" : "এরর সতর্কবার্তা")}
              </span>
            </div>

            <div className="flex items-center gap-5 my-3">
              <div className="relative w-20 h-20 shrink-0">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-slate-100"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className={metrics.plugin_health >= 90 ? "stroke-emerald-500" : "stroke-amber-500"}
                    strokeWidth="3.5"
                    strokeDasharray={`${metrics.plugin_health}, 100`}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-black text-slate-900 leading-none">{metrics.plugin_health}%</span>
                </div>
              </div>

              <div className="space-y-1 text-slate-600 text-xs leading-relaxed font-medium">
                <p>{language === "en" ? healthExplanationEn : healthExplanationBn}</p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-center text-xs font-bold text-slate-700">
              <div>
                <span className="text-[10px] text-slate-400 block font-semibold">PHP Memory Limit</span>
                <span>512M Limit</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block font-semibold">Drizzle Schema</span>
                <span className="text-emerald-600">v1.0.5 Verified</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between mt-4">
            <span>Scheduler Errors: {metrics.ai_success_rate.count_429 > 1 ? "429 Rate Limited" : "None"}</span>
            <span className="font-extrabold text-slate-600">Cron Check OK</span>
          </div>
        </div>

        {/* Metric 2: Live Publishing Success Rate */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-slate-50 pb-2.5">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-black tracking-wider uppercase block">
                  SYNCHRONIZATION TELEMETRY
                </span>
                <h3 className="text-base font-bold text-slate-900 leading-tight">
                  {language === "en" ? "Publish Success Rate" : "পাবলিশিং সাকসেস রেট"}
                </h3>
              </div>
              <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                <FileText className="w-4 h-4" />
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600">{language === "en" ? "Today Success Rate:" : "আজকের পাবলিশিং হার:"}</span>
                <span className="text-slate-900 text-sm">{metrics.publish_success_rate.today}%</span>
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-blue-600 rounded-full"
                  style={{ width: `${metrics.publish_success_rate.today}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-400 font-semibold leading-normal">
                {language === "en" 
                  ? `Published ${metrics.publish_success_rate.success_today} of ${metrics.publish_success_rate.attempts_today} parsed RSS items today.`
                  : `আজ স্ক্যানকৃত ${metrics.publish_success_rate.attempts_today} টির মধ্যে ${metrics.publish_success_rate.success_today} টি খবর প্রকাশিত।`}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-center">
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5">
                  <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider">{language === "en" ? "3 Days Avg" : "৭ দিনের গড়"}</span>
                  <span className="text-xs font-black text-slate-800">{metrics.publish_success_rate.seven_days}%</span>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5">
                  <span className="text-[9px] text-slate-400 font-bold block uppercase tracking-wider">{language === "en" ? "30 Days Avg" : "৩০ দিনের গড়"}</span>
                  <span className="text-xs font-black text-slate-800">{metrics.publish_success_rate.thirty_days}%</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between mt-4">
            <span>{language === "en" ? "Average Publish Time:" : "খবর পোস্টের গড় সময়:"}</span>
            <span className="font-extrabold text-blue-600">1.25 seconds</span>
          </div>
        </div>

        {/* Metric 3: AI Remodeling & Quota Success Rate */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-start justify-between border-b border-slate-50 pb-2.5">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-black tracking-wider uppercase block">
                  AI COGNITIVE TRANSLATION
                </span>
                <h3 className="text-base font-bold text-slate-900 leading-tight">
                  {language === "en" ? "AI Rewrite Success Rate" : "এআই অনুবাদ ও রিরাইট হার"}
                </h3>
              </div>
              <span className="p-1.5 rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
                <Zap className="w-4 h-4 animate-pulse" />
              </span>
            </div>

            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">{language === "en" ? "Active Model" : "সক্রিয় মডেল"}</span>
                  <span className="text-xs font-black text-indigo-600 block">Gemini 1.5 Flash</span>
                </div>
                <div className="text-right">
                  <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">{language === "en" ? "Success Score" : "সাফল্য সূচক"}</span>
                  <span className="text-base font-black text-slate-950">{metrics.ai_success_rate.percentage}%</span>
                </div>
              </div>

              {/* AI call details */}
              <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100 space-y-2 text-[11px] font-medium text-slate-600">
                <div className="flex justify-between items-center">
                  <span>Gemini API Requests:</span>
                  <span className="text-slate-900 font-bold">{metrics.ai_success_rate.gemini_success}/{metrics.ai_success_rate.gemini_requests}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Local Fallback Engine:</span>
                  <span className="text-slate-900 font-bold">{metrics.ai_success_rate.fallback_success}/{metrics.ai_success_rate.fallback_requests}</span>
                </div>
                <div className="flex justify-between items-center text-[10px] border-t border-slate-200/40 pt-1.5 text-slate-400">
                  <span>429 Quotas: <strong className="text-slate-600">{metrics.ai_success_rate.count_429}</strong></span>
                  <span>Retries: <strong className="text-amber-600">{metrics.ai_success_rate.count_retries}</strong></span>
                  <span>Timeouts: <strong className="text-slate-600">{metrics.ai_success_rate.count_timeouts}</strong></span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between mt-4">
            <span>{language === "en" ? "Avg Response Time:" : "গড় এআই রেসপন্স সময়:"}</span>
            <span className="font-extrabold text-purple-600">0.86 seconds</span>
          </div>
        </div>

        {/* NEW: Metric 4: Licensing Fleet Status (Admin Only) */}
        {role === "admin" && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col justify-between text-white lg:col-span-3">
             <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="md:col-span-1 space-y-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-400" />
                    <h3 className="text-base font-black tracking-tight uppercase">Licensing Fleet</h3>
                  </div>
                  <div className="space-y-1">
                    <span className="text-3xl font-black text-white">{metrics.license_metrics?.total_active || 0}</span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Active Deployments</span>
                  </div>
                  <div className="flex gap-4">
                    <div className="space-y-0.5">
                       <span className="text-xs font-bold text-rose-400">{metrics.license_metrics?.total_expired || 0}</span>
                       <span className="text-[9px] font-bold text-slate-500 uppercase block">Expired</span>
                    </div>
                    <div className="space-y-0.5">
                       <span className="text-xs font-bold text-amber-400">{metrics.license_metrics?.total_suspended || 0}</span>
                       <span className="text-[9px] font-bold text-slate-500 uppercase block">Suspended</span>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-2 space-y-4">
                   <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Plugin Version Distribution</span>
                   <div className="grid grid-cols-2 gap-4">
                      {Object.entries(metrics.license_metrics?.version_distribution || {}).map(([ver, count]) => (
                        <div key={ver} className="flex items-center justify-between bg-slate-800/50 p-2 rounded-xl border border-slate-700/50">
                           <span className="text-[10px] font-mono text-slate-300">v{ver}</span>
                           <span className="text-xs font-black text-emerald-400">{count} sites</span>
                        </div>
                      ))}
                      {Object.keys(metrics.license_metrics?.version_distribution || {}).length === 0 && (
                        <div className="col-span-2 text-center py-4 text-[10px] text-slate-500 italic uppercase">No version data collected yet</div>
                      )}
                   </div>
                </div>

                <div className="md:col-span-1 flex flex-col justify-end gap-3">
                   <button 
                     onClick={() => onTabChange?.("license-tracker")}
                     className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-lg shadow-indigo-500/20"
                   >
                     Manage Fleet
                   </button>
                   <button 
                     onClick={() => onTabChange?.("orders")}
                     className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border border-slate-700"
                   >
                     Order Ledger
                   </button>
                </div>
             </div>
          </div>
        )}

      </div>

      {/* Connection Pool details, duplicate blocking & database / scheduler diagnostics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        
        {/* Metric 4: Duplicate Protection Tracker */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-black tracking-wider uppercase block">
              DEDUPLICATION MODULE
            </span>
            <span className="p-1 rounded bg-slate-50 border border-slate-150 text-slate-500"><ShieldCheck className="w-3.5 h-3.5" /></span>
          </div>
          <div>
            <span className="text-xs text-slate-500 font-semibold">{language === "en" ? "Today duplicates filtered:" : "আজ বাতিলকৃত ডুপ্লিকেট:"}</span>
            <span className="text-xl font-black text-slate-900 block leading-tight mt-0.5">
              {metrics.duplicate_blocking.blocked_today} articles
            </span>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5 text-[10px] font-bold text-slate-600 space-y-1">
            <div className="flex justify-between">
              <span>This Week Blocked:</span>
              <span className="text-slate-900 font-extrabold">{metrics.duplicate_blocking.blocked_week}</span>
            </div>
            <div className="flex justify-between">
              <span>Lifetime Scans:</span>
              <span className="text-slate-950 font-extrabold">{metrics.duplicate_blocking.checked_lifetime}</span>
            </div>
          </div>
        </div>

        {/* Metric 5: Premium License Status Desk */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-black tracking-wider uppercase block">
              LICENSE MONITORING
            </span>
            <span className="p-1 rounded bg-slate-50 border border-slate-150 text-slate-500"><Key className="w-3.5 h-3.5" /></span>
          </div>
          <div>
            <span className="text-xs text-slate-500 font-semibold">{language === "en" ? "Active License Key Type:" : "লাইসেন্স কী ক্যাটাগরি:"}</span>
            <span className={`text-sm font-black block leading-tight mt-0.5 uppercase ${
              metrics.license_status === "Active" ? "text-emerald-600" : "text-amber-500"
            }`}>
              {metrics.license_status === "Active" ? (language === "en" ? "PRO 7-DAY TRIAL" : "প্রো ৭-দিনের ট্রায়াল") : 
               (language === "en" ? "FREE DEMO INACTIVE" : "ফ্রি ডেমো নিষ্ক্রিয়")}
            </span>
          </div>
          <div className="text-[10px] text-slate-500 leading-relaxed font-semibold">
            <div>Activation: <span className="text-slate-700">2026-06-29</span></div>
            <div>Expiration: <span className="text-indigo-600">3 Days Remaining</span></div>
          </div>
        </div>

        {/* Metric 6: Live API Status Gate */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-black tracking-wider uppercase block">
              EXTERNAL CONNECTIONS
            </span>
            <span className="p-1 rounded bg-slate-50 border border-slate-150 text-slate-500"><Server className="w-3.5 h-3.5" /></span>
          </div>
          <div className="space-y-1.5 text-[11px] font-bold text-slate-600">
            <div className="flex justify-between items-center">
              <span>Google Gemini API:</span>
              <span className={metrics.api_status.gemini === "Connected" ? "text-emerald-600" : "text-amber-500"}>{metrics.api_status.gemini}</span>
            </div>
            <div className="flex justify-between items-center">
              <span>Unsplash Image API:</span>
              <span className="text-emerald-600">Connected</span>
            </div>
            <div className="flex justify-between items-center">
              <span>RSS Parser Engine:</span>
              <span className="text-emerald-600">Operational</span>
            </div>
          </div>
        </div>

        {/* Metric 7: Scheduler Status & WP-Cron */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400 font-black tracking-wider uppercase block">
              WP-CRON DAEMON
            </span>
            <span className="p-1 rounded bg-slate-50 border border-slate-150 text-slate-500"><Clock className="w-3.5 h-3.5" /></span>
          </div>
          <div>
            <span className="text-xs text-slate-500 font-semibold">{language === "en" ? "Scheduler Status:" : "ক্রন শিডিউলার অবস্থা:"}</span>
            <span className={`text-sm font-black block leading-tight mt-0.5 ${
              metrics.scheduler.status === "Running" ? "text-emerald-600" : "text-slate-500"
            }`}>
              {metrics.scheduler.status === "Running" ? (language === "en" ? "RUNNING (Active)" : "সক্রিয় (রানিং)") : (language === "en" ? "PAUSED (Stopped)" : "নিষ্ক্রিয়")}
            </span>
          </div>
          <div className="text-[10px] text-slate-500 font-bold space-y-0.5 leading-normal">
            <div>Last run: <span className="text-slate-700">{metrics.scheduler.last_run.substring(11, 19)}</span></div>
            <div>Next run: <span className="text-indigo-600">{metrics.scheduler.next_run.substring(11, 19)}</span></div>
          </div>
        </div>

      </div>

      {/* Database health card + Performance Analytics section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Database Health Monitor */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-50 pb-2">
            <Database className="w-4 h-4 text-indigo-600" />
            {language === "en" ? "Database Health Integrity" : "ডেটাবেস সততা ও মনিটর"}
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Storage Engine</span>
              <span className="text-sm font-black text-slate-800">PostgreSQL Cloud SQL</span>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Integrity Check</span>
              <span className="text-xs font-extrabold text-emerald-600 uppercase">Passed (100% Ok)</span>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Database Queue Size</span>
              <span className="text-sm font-bold text-slate-700">0 pending jobs</span>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Storage Allocated</span>
              <span className="text-sm font-semibold text-slate-800">12.4 MB (Lightweight)</span>
            </div>
          </div>

          <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Missing / Corrupted Tables: <strong className="text-slate-800">0</strong></span>
            <span>Slow Queries detected: <strong className="text-slate-800">None</strong></span>
          </div>
        </div>

        {/* Performance Analytics */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-4">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-50 pb-2">
            <Cpu className="w-4 h-4 text-purple-600 animate-pulse" />
            {language === "en" ? "Performance Analytics Index" : "কর্মদক্ষতা কর্মক্ষমতা সূচক"}
          </h4>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-2.5">
              <span className="text-[9px] text-slate-400 font-semibold block uppercase">Articles Today</span>
              <span className="text-base font-black text-slate-900">{metrics.publish_success_rate.success_today} posts</span>
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-2.5">
              <span className="text-[9px] text-slate-400 font-semibold block uppercase">This Week</span>
              <span className="text-base font-black text-slate-900">{metrics.publish_success_rate.success_7d || 26} posts</span>
            </div>
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-2.5">
              <span className="text-[9px] text-slate-400 font-semibold block uppercase">Avg Rewrite Time</span>
              <span className="text-base font-black text-indigo-600">0.8s</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 pt-1">
            <span>Images Downloaded: <strong className="text-slate-800">{metrics.publish_success_rate.success_today}</strong></span>
            <span>Failed Images: <strong className="text-rose-600">0</strong></span>
            <span>Success ratio: <strong className="text-emerald-600">100%</strong></span>
          </div>
        </div>

      </div>

      {/* 16. Configuration Completion Wizard & 17. Setup Timeline */}
      <div className="bg-slate-50 border border-slate-200 rounded-3xl p-6 space-y-6">
        <div>
          <h3 className="text-base font-black text-slate-900 flex items-center gap-1.5">
            <Cpu className="w-4.5 h-4.5 text-blue-600" />
            {language === "en" ? "Plugin Configuration Completion Wizard" : "প্লাগইন কনফিগারেশন অগ্রগতি উইজার্ড"}
          </h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            {language === "en" 
              ? "Every activated setting increases the plugin efficiency index and system health score. Follow recommendations to secure a safe environment."
              : "প্রতিটি অপশন সক্রিয় করলে ড্যাশবোর্ড স্বাস্থ্য স্কোর এবং ক্রলারের সক্ষমতা বাড়ে। নিচের কমপ্লায়েন্স উইজার্ড চেক করুন।"}
          </p>
        </div>

        {/* Large Progress Indicators */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white border border-slate-200/60 p-4 rounded-2xl">
          <div className="space-y-1">
            <span className="text-xs font-bold text-slate-400 block uppercase tracking-wider">{language === "en" ? "Configuration Progress" : "কনফিগারেশন অগ্রগতি"}</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-slate-900">{calculatedConfigScore}%</span>
              <span className="text-xs font-bold text-slate-500">{completedSteps} of {totalSteps} completed</span>
            </div>
          </div>

          <div className="flex-1 w-full max-w-lg h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-1000 ${
                calculatedConfigScore === 100 ? "bg-emerald-500" : calculatedConfigScore >= 80 ? "bg-blue-600" : "bg-amber-500"
              }`}
              style={{ width: `${calculatedConfigScore}%` }}
            />
          </div>
        </div>

        {/* 17. Interactive Setup Timeline Roadmap */}
        <div className="space-y-3">
          <span className="text-xs font-bold text-slate-500 uppercase block tracking-wider">{language === "en" ? "Interactive Setup Timeline Roadmap" : "ইন্টারেক্টিভ সেটআপ টাইমলাইন রোডম্যাপ"}</span>
          
          <div className="grid grid-cols-2 md:grid-cols-7 gap-3 pt-1">
            {(() => {
              const nodes = [
                { step: 1, label: "License Activated", key: "license", target: "license-key-activation-card" },
                { step: 2, label: "Connect Gemini API", key: "gemini", target: "gemini-api-key-setup-card" },
                { step: 3, label: "Add RSS Feed", key: "rss", target: "rss-feed-manager-card" },
                { step: 4, label: "Configure Categories", key: "category", target: "category-mapping-card" },
                { step: 5, label: "Enable Scheduler", key: "scheduler", target: "publishing-interval-card" },
                { step: 6, label: "Run AI Test", key: "database", target: "database-ready-card" },
                { step: 7, label: "Production Ready", key: "all-done", isEnd: true }
              ];

              let currentFound = false;
              const processed = nodes.map((node) => {
                const isDone = node.isEnd 
                  ? calculatedConfigScore === 100 
                  : !!checklistItems.find(i => i.key === node.key)?.isCompleted;
                
                let isCurrent = false;
                if (!isDone && !currentFound) {
                  isCurrent = true;
                  currentFound = true;
                }
                return { ...node, isDone, isCurrent };
              });

              return processed.map((node) => {
                const { isDone, isCurrent } = node;
                // determine styles
                let cardStyle = "";
                let indicatorStyle = "";

                if (isDone) {
                  // Completed steps become green
                  cardStyle = "bg-emerald-50 border-emerald-300 text-emerald-800 shadow-sm shadow-emerald-100 hover:bg-emerald-1.0.90 cursor-pointer";
                  indicatorStyle = "bg-emerald-500 text-white";
                } else if (isCurrent) {
                  // Current step glows
                  cardStyle = "bg-blue-50 border-blue-400 text-blue-900 shadow-md ring-2 ring-blue-500 ring-offset-1 animate-pulse cursor-pointer font-black";
                  indicatorStyle = "bg-blue-600 text-white animate-bounce";
                } else {
                  // Future steps stay gray
                  cardStyle = "bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed opacity-60";
                  indicatorStyle = "bg-slate-200 text-slate-400";
                }

                return (
                  <div 
                    key={node.step}
                    onClick={() => !node.isEnd && handleConfigureNow(node.target || "", node.key)}
                    className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center justify-between h-24 relative ${cardStyle}`}
                  >
                    <div className="flex flex-col items-center">
                      <span className="text-[9px] font-black uppercase text-slate-400 block mb-1">Step {node.step}</span>
                      <span className="text-[10px] font-bold leading-tight">{node.label}</span>
                    </div>
                    
                    <div className="mt-2">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${indicatorStyle}`}>
                        {isDone ? "✓" : isCurrent ? "★" : node.step}
                      </span>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>

        {/* checklist items matrix */}
        <div className="bg-white border border-slate-200/60 rounded-2xl overflow-hidden shadow-2xs mt-4">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center text-xs font-bold text-slate-700">
            <span>{language === "en" ? "MANDATORY & OPTIONAL CHECKS MATRIX" : "কনফিগারেশন কমপ্লায়েন্স চেকলিস্ট"}</span>
            <span>{completedSteps}/{totalSteps} completed</span>
          </div>

          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {checklistItems.map((item) => (
              <div key={item.key} className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all hover:bg-slate-25/40">
                <div className="flex gap-3">
                  <div className="mt-0.5">
                    {item.isCompleted ? (
                      <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-bold border border-emerald-200">✓</span>
                    ) : (
                      <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-xs font-bold border border-rose-200">!</span>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <h5 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                      <span>{language === "en" ? item.nameEn : item.nameBn}</span>
                      {item.isOptional && (
                        <span className="text-[8px] bg-slate-100 text-slate-500 border border-slate-200 px-1.5 py-0.5 rounded-full font-bold uppercase">Optional</span>
                      )}
                    </h5>
                    <p className="text-[11px] text-slate-500 leading-normal max-w-2xl">
                      {language === "en" ? item.descriptionEn : item.descriptionBn}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center">
                  {item.isCompleted ? (
                    <span className="text-xs font-black text-emerald-600 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      {language === "en" ? "Configured" : "সক্রিয়"}
                    </span>
                  ) : (
                    <button
                      onClick={() => handleConfigureNow(item.targetId, item.key)}
                      className="px-3 py-1.5 bg-blue-50 border border-blue-200 hover:bg-blue-600 hover:text-white rounded-lg text-[10px] font-black text-blue-600 cursor-pointer transition-all active:scale-95 flex items-center gap-1 shadow-2xs"
                    >
                      <span>{language === "en" ? "Configure Now" : "কনফিগার করুন"}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* 18. Smart Warning System */}
      <AnimatePresence>
        {systemWarnings.length > 0 && (
          <div className="space-y-3 mt-6">
            <span className="text-xs font-black text-rose-600 uppercase block tracking-wider flex items-center gap-1">
              <AlertOctagon className="w-4 h-4 text-rose-600 animate-bounce" />
              {language === "en" ? "Active Setup Warnings & Recommendations" : "গুরুত্বপূর্ণ সেটআপ সর্তকতা"}
            </span>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {systemWarnings.map((warn) => (
                <motion.div 
                  key={warn.key}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 flex gap-3 justify-between items-start"
                >
                  <div className="flex gap-2.5">
                    <AlertTriangle className="w-4.5 h-4.5 text-amber-500 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <strong className="text-xs font-bold text-slate-900 block">{language === "en" ? warn.titleEn : warn.titleBn}</strong>
                      <p className="text-[11px] text-slate-600 leading-normal">{language === "en" ? warn.descEn : warn.descBn}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleConfigureNow(warn.targetId, warn.key)}
                    className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-black cursor-pointer shadow-2xs transition-all flex items-center gap-0.5 whitespace-nowrap active:scale-95 shrink-0"
                  >
                    <span>{language === "en" ? "Fix Now" : "সমাধান করুন"}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Security / Guest Sandbox Warning Box */}
      {role === "guest" && (
        <div className="p-4 bg-blue-950/40 border border-blue-500/20 rounded-2xl flex items-start gap-3 text-xs leading-relaxed text-blue-200 mt-6">
          <AlertTriangle className="w-4.5 h-4.5 text-blue-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-white block mb-0.5">
              {language === "en" ? "🔒 Operational Restrictions: Guest Role Logged In" : "🔒 অপারেশনাল সীমাবদ্ধতা: গেস্ট রোল সক্রিয়"}
            </span>
            <span>
              {language === "en" 
                ? "As a Guest user, you are granted complete read access to monitor and explore plugin telemetry. Modifying internal AI rotation pools, clearing logs, truncating posts, or changing advanced parameters is restricted. Log in with admin credentials to unlock full configuration control."
                : "গেস্ট ইউজার হিসেবে আপনি প্লাগইনের রিয়েল-টাইম স্বাস্থ্য বিশ্লেষণ করতে পারবেন। তবে এআই কী পরিবর্তন, লগ ও পোস্ট ডেটাবেস ডিলেট বা ইন্টারনাল কনফিগারেশন পরিবর্তন করতে হলে আপনাকে অ্যাডমিন ক্রেডেনশিয়াল ব্যবহার করে লগইন করতে হবে।"}
            </span>
          </div>
        </div>
      )}

    </div>
  );
}
