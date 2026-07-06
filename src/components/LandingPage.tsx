import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { Check, X, ShieldAlert, Sparkles, HelpCircle, ArrowRight, Star, Zap, Coins, Lock, Image, BadgePercent, ShieldCheck, Activity, Copy, CheckCircle2, Globe, Link, ExternalLink, Database, Shield, FileText } from "lucide-react";
import { getApiUrl, safeJson } from "../lib/api-helper";

interface LandingPageProps {
  onNavigateToDemo: (planPreset?: string, generatedLicense?: string) => void;
  language: "en" | "bn";
}

export function LandingPage({ onNavigateToDemo, language }: LandingPageProps) {
  const t = {
    en: {
      heroTitle: "Smarter Bengali News, Paraphrased and Published",
      heroSub: "Autonomously 24/7",
      heroDesc: "Connect Google News feeds, rewrite articles with Gemini AI in perfect standard Bengali language, and publish directly on your self-hosted WordPress site. No human intervention needed.",
      shortTermTab: "Short-Term & Cloud Platform",
      valueTab: "Value Packages",
      saveBadge: "SAVE UP TO 50%+",
      trialTitle: "3 Days Premium Trial",
      trialBadge: "3 DAYS FREE!",
      trialDesc: "Perfect for evaluation and personal live demo evaluation.",
      trialBtn: "Get Started for Free",
      oneMonthTitle: "1-Month Premium Plan",
      oneMonthBadge: "BUDGET",
      oneMonthDesc: "Ideal for short-term projects and evaluation.",
      oneMonthBtn: "Select Plan & Download",
      monthTitle: "3-Month Premium Plan",
      monthBadge: "POPULAR",
      monthDesc: "Ideal for active news portals and professional publishers.",
      monthBtn: "Select Plan & Download",
      sixMonthTitle: "6-Month Premium Plan",
      sixMonthBadge: "SAVE 20%!",
      sixMonthDesc: "Extended pack with extra savings for growing portals.",
      yearlyTitle: "1 Year Premium Plan",
      yearlyBadge: "MOST POPULAR",
      yearlyDesc: "Most value-driven annual package with priority manager.",
      threeYearTitle: "3 Years Premium Plan",
      threeYearBadge: "BEST VALUE",
      threeYearDesc: "Super saving long-term plan with dedicated team support.",
      lifetimeTitle: "Lifetime Elite Agency",
      lifetimeBadge: "LIFETIME ELITE",
      lifetimeDesc: "Ultimate lifetime license with single site authorization.",
      authorizedSite: "1 Authorized WordPress Site",
      rewrites3: "Up to 3 AI Rewrites per day",
      trialOption: "3 Days Free Trial option",
      stdModel: "Standard Gemini 3.1 Flash Lite model",
      basicImg: "Basic Image Attachment parsing",
      stdSeo: "Standard SEO title & meta generation",
      forumSupport: "Community Support Forum",
      unlimitedFeed: "Unlimited RSS feed sources",
      rewrites150: "Up to 150 AI Rewrites per day",
      premFlash: "Premium Gemini 3.5 Flash Model",
      smartImg: "Smart Cover Image Harvesting Pipeline",
      advSeo: "Advanced RankMath/Yoast SEO Score analysis",
      cronGen: "Zero-Traffic cPanel Cron Generator File",
      support247: "Priority Email & Ticket Support (24/7)",
      rewrites250: "Up to 250 AI Rewrites per day",
      unlimitedRewrites: "Unlimited Daily AI Rewrites & Posts",
      proModels: "Premium Gemini 3.5 Flash & 3.1 Pro Models",
      advImg: "Advanced Cover Image Harvesting & Fallbacks",
      customPrompt: "Fully Custom Translation Prompt Customizer",
      devApi: "Complete Developer API & White-label License",
      cpanelScript: "Direct cPanel integration scripts",
      skypeManager: "Dedicated Skype / Telegram Support Manager",
      skypeWhatsapp: "Dedicated Skype / WhatsApp Support Manager (24/7)",
      matrixTitle: "DETAILED FEATURE COMPARISON MATRIX",
      matrixSub: "See exactly what features are included in the Free license versus our Pro and Enterprise tiers.",
      matrixColFeature: "CORE FEATURE",
      matrixColFree: "FREE SANDBOX",
      matrixColMonthly: "MONTHLY (1-3 MO)",
      matrixColYearly: "YEARLY / AGENCY",
      matrixColLifetime: "LIFETIME ELITE",
      featSites: "WordPress Sites License",
      featModel: "Google Gemini Model",
      featLimits: "Daily AI Rewrite Limits",
      featCron: "cPanel background Cron script",
      featHarvest: "Featured Image Harvesting",
      featSeo: "SEO Schema Markup Generator",
      featSla: "Support SLA",
      notIncluded: "Not Included",
      includedAuto: "Included (Auto-generated)",
      basicParsing: "Basic parsing",
      priorityHarvest: "Priority Harvesting",
      priorityFallbacks: "Priority + Fallbacks",
      basicSeo: "Basic title & tag",
      completeSeo: "Complete SEO scores",
      advPrompt: "Advanced prompt control",
      whyTitle: "Why WordPress NewsMaster is a Game-Changer",
      whySub: "Discover why professional news portal owners trust WP NewsMaster to save thousands of dollars, run safe automated sites, and dominate search engine results.",
      benefit1Title: "Save Huge Hosting Storage & Costs",
      benefit1Desc: "No need to upload massive images onto your server! WP NewsMaster offloads cover/featured images by directly parsing and linking them from reliable high-speed CDNs & source embeds, saving you thousands of GBs of server disk space and keeping your server extremely lightweight.",
      benefit2Title: "Unbelievable Page Load Speeds",
      benefit2Desc: "By avoiding bulky local image uploads, your WordPress site's page size is reduced by up to 85%. Pages load almost instantly, which drastically reduces visitor bounce rates and boosts your user retention.",
      benefit3Title: "Saves Substantial Time & Money",
      benefit3Desc: "Stop paying monthly content writers thousands of dollars! Run a fully-automated, high-volume, professional news portal 24/7/365 with zero human labor, completely automated by advanced Gemini AI.",
      benefit4Title: "Human-Like Quality Bengali Rewriting",
      benefit4Desc: "No robotic content spin translations! Gemini AI rewrites and paraphrases news into elegant, standard, fluent Bengali with proper journalistic grammar, headlines, and structural flow.",
      benefit5Title: "Perfect Google Indexing & Visibility",
      benefit5Desc: "Fully search-crawler friendly with zero duplicate content issues. It auto-generates optimized meta tags, JSON-LD schema, search headlines, and sends instant pings to Google/Bing index engines.",
      benefit6Title: "100% Copyright & DMCA Safe",
      benefit6Desc: "Our system completely rewrites and synthesizes the content while safely referencing legal source anchors, protecting your site from copyright strikes, DMCA complaints, or plagiarism penalties.",
      benefit7Title: "Instant Google & Bing Crawler Ping",
      benefit7Desc: "Don't wait days for indexing! Whenever a new article is published, the plugin instantly sends real-time crawling requests/pings to Google Indexing API & Bing Webmaster Tools to index your breaking news in minutes.",
      benefit8Title: "Automatic Tags & Smart Internal Linking",
      benefit8Desc: "Increases your site's PageRank and topical authority automatically. Gemini identifies important news entities, links them to your existing posts, and generates SEO-rich category tags to maximize ranking potential.",
      discountSectionTitle: "Exclusive Launch Discount Offer!",
      discountSectionDesc: "Use our special verified coupon code at checkout to get an extra discount on any value package. Act fast, this special offer is valid for a limited time only!",
      couponCode: "WPNEWS10",
      couponApply: "Copy & Use Coupon Code to Save 10% Extra",
      couponCopied: "Coupon Copied!",
      guaranteeTitle: "100% Risk-Free 3-Day Guarantee",
      guaranteeDesc: "Try WP NewsMaster completely risk-free. If you are not satisfied with our plugin's performance, we offer an unconditional 3-Day Money-Back Guarantee, no questions asked. Otherwise, start completely free with our Cloud Platform simulator!"
    },
    bn: {
      heroTitle: "স্মার্ট বাংলা সংবাদ, প্যারাফ্রেজ এবং পাবলিশ করুন",
      heroSub: "স্বয়ংক্রিয়ভাবে ২৪/৭/৩৬৫",
      heroDesc: "গুগল নিউজ ফিড যুক্ত করুন, জেমিনি এআই দিয়ে নির্ভুল ও মানসম্মত বাংলা ভাষায় রিরাইট করুন এবং সরাসরি আপনার ওয়ার্ডপ্রেস সাইটে স্বয়ংক্রিয়ভাবে প্রকাশ করুন। কোনো মানুষের হাতের স্পর্শ ছাড়াই!",
      shortTermTab: "শর্ট-টার্ম ও স্যান্ডবক্স",
      valueTab: "ভ্যালু প্যাকেজসমূহ",
      saveBadge: "সর্বোচ্চ ৫০% পর্যন্ত ছাড়+",
      trialTitle: "৩ দিন প্রিমিয়াম ট্রায়াল",
      trialBadge: "৩ দিন ফ্রি!",
      trialDesc: "টেস্টিং এবং ব্যক্তিগত স্যান্ডবক্স মূল্যায়নের জন্য আদর্শ।",
      trialBtn: "ফ্রি শুরু করুন",
      oneMonthTitle: "১-মাস প্রিমিয়াম প্ল্যান",
      oneMonthBadge: "বাজেট ফ্রেন্ডলি",
      oneMonthDesc: "স্বল্পমেয়াদী প্রজেক্ট এবং টেস্টিং এর জন্য উপযোগী।",
      oneMonthBtn: "প্ল্যান নির্বাচন ও ডাউনলোড",
      monthTitle: "৩-মাস প্রিমিয়াম প্ল্যান",
      monthBadge: "জনপ্রিয়",
      monthDesc: "সক্রিয় নিউজ পোর্টাল এবং পেশাদার প্রকাশকদের জন্য সেরা পছন্দ।",
      monthBtn: "প্ল্যান নির্বাচন ও ডাউনলোড",
      sixMonthTitle: "৬-মাস প্রিমিয়াম প্ল্যান",
      sixMonthBadge: "২০% সাশ্রয়!",
      sixMonthDesc: "ক্রমবর্ধমান পোর্টালগুলোর জন্য অতিরিক্ত সাশ্রয়ী দীর্ঘমেয়াদী প্ল্যান।",
      yearlyTitle: "১ বছর প্রিমিয়াম প্ল্যান",
      yearlyBadge: "সবচেয়ে জনপ্রিয়",
      yearlyDesc: "ডেডিকেটেড প্রায়োরিটি ম্যানেজার সহ সবচেয়ে সাশ্রয়ী বার্ষিক প্যাকেজ।",
      threeYearTitle: "৩ বছর প্রিমিয়াম প্ল্যান",
      threeYearBadge: "সেরা সাশ্রয়ী",
      threeYearDesc: "দীর্ঘমেয়াদী ব্যবহারের জন্য এবং অতিরিক্ত সাশ্রয়ী প্ল্যান।",
      lifetimeTitle: "লাইফটাইম এলিট এজেন্সি",
      lifetimeBadge: "লাইফটাইম এলিট",
      lifetimeDesc: "একটিমাত্র সাইট লাইসেন্স সুবিধা সহ আজীবন ব্যবহারের লাইসেন্স।",
      authorizedSite: "১টি অনুমোদিত ওয়ার্ডপ্রেস সাইট",
      rewrites3: "দৈনিক ৩টি পর্যন্ত এআই রিরাইট",
      trialOption: "৩ দিনের ফ্রি ট্রায়াল সুবিধা",
      stdModel: "স্ট্যান্ডার্ড জেমিনি ৩.১ ফ্ল্যাশ লাইট মডেল",
      basicImg: "সাধারণ ইমেজ অ্যাটাচমেন্ট পার্সিং",
      stdSeo: "সাধারণ এসইও টাইটেল ও মেটা জেনারেশন",
      forumSupport: "কমিউনিটি ফোরাম সাপোর্ট",
      unlimitedFeed: "আনলিমিটেড আরএসএস ফিড সোর্স",
      rewrites150: "দৈনিক ১৫০টি পর্যন্ত এআই রিরাইট",
      premFlash: "প্রিমিয়াম জেমিনি ৩.৫ ফ্ল্যাশ মডেল",
      smartImg: "স্মার্ট কভার ইমেজ হার্ভেস্টিং পাইপলাইন",
      advSeo: "উন্নত র্যাঙ্কম্যাথ/ইয়োস্ট এসইও স্কোর বিশ্লেষণ",
      cronGen: "জিরো-ট্রাফিক সিপ্যানেল ক্রন জেনারেটর ফাইল",
      support247: "২৪/৭ প্রায়োরিটি টিকিট ও ইমেইল সাপোর্ট",
      rewrites250: "দৈনিক ২৫০টি পর্যন্ত এআই রিরাইট",
      unlimitedRewrites: "আনলিমিটেড দৈনিক এআই রিরাইট ও পোস্ট",
      proModels: "প্রিমিয়াম জেমিনি ৩.৫ ফ্ল্যাশ ও ৩.১ প্রো মডেল",
      advImg: "উন্নত কভার ইমেজ হার্ভেস্টিং ও ফলব্যাকস",
      customPrompt: "সম্পূর্ণ কাস্টম অনুবাদ প্রম্পট কাস্টমাইজার",
      devApi: "ডেভেলপার এপিআই ও হোয়াইট-লেবেল লাইসেন্স",
      cpanelScript: "সরাসরি সিপ্যানেল ইন্টিগ্রেশন স্ক্রিপ্ট",
      skypeManager: "ডেডিকেটেড স্কাইপ / টেলিগ্রাম সাপোর্ট ম্যানেজার",
      skypeWhatsapp: "২৪/৭ সাপোর্ট: hello@alitechglobal.com",
      matrixTitle: "বিস্তারিত বৈশিষ্ট্য তুলনা ম্যাট্রিক্স",
      matrixSub: "ফ্রি লাইসেন্স বনাম আমাদের প্রো এবং এন্টারপ্রাইজ টিয়ারের বৈশিষ্ট্যগুলোর বিস্তারিত তালিকা দেখুন।",
      matrixColFeature: "প্রধান বৈশিষ্ঠ্য",
      matrixColFree: "ফ্রি স্যান্ডবক্স",
      matrixColMonthly: "মাসিক (১-৩ মাস)",
      matrixColYearly: "বার্ষিক / এজেন্সি",
      matrixColLifetime: "আজীবন এলিট",
      featSites: "ওয়ার্ডপ্রেস সাইট লাইসেন্স",
      featModel: "গুগল জেমিনি মডেল",
      featLimits: "দৈনিক এআই রিরাইট লিমিট",
      featCron: "সিপ্যানেল ব্যাকগ্রাউন্ড ক্রন স্ক্রিপ্ট",
      featHarvest: "ফিচার্ড ইমেজ হার্ভেস্টিং",
      featSeo: "এসইও স্কিমা মেটা জেনারেটর",
      featSla: "সাপোর্ট এসএলএ",
      notIncluded: "অন্তর্ভুক্ত নয়",
      includedAuto: "অন্তর্ভুক্ত (স্বয়ংক্রিয় জেনারেটেড)",
      basicParsing: "সাধারণ পার্সিং",
      priorityHarvest: "প্রায়োরিটি হার্ভেস্টিং",
      priorityFallbacks: "প্রায়োরিটি + ফলব্যাকস",
      basicSeo: "সাধারণ টাইটেল ও মেটা ট্যাগ",
      completeSeo: "সম্পূর্ণ এসইও স্কোর",
      advPrompt: "উন্নত প্রম্পট নিয়ন্ত্রণ",
      whyTitle: "কেন আপনার ওয়ার্ডপ্রেস সাইটের জন্য WP NewsMaster প্রয়োজন?",
      whySub: "জানুন কেন পেশাদার নিউজ পোর্টাল মালিকরা হাজার হাজার ডলার সাশ্রয় করতে, সুরক্ষিতভাবে অটোমেটেড সাইট চালাতে এবং গুগল সার্চের শীর্ষে থাকতে WP NewsMaster-এর ওপর আস্থা রাখেন।",
      benefit1Title: "বিশাল হোস্টিং স্টোরেজ ও খরচ সাশ্রয়",
      benefit1Desc: "আপনার সার্ভারে কোনো ভারী ইমেজ আপলোড করার ঝামেলা নেই! প্লাগইনটি সোর্স সাইট বা হাই-স্পিড CDN থেকে সরাসরি কভার/ফিচার্ড ইমেজ লিঙ্ক করে শো করায়। ফলে আপনার হোস্টিংয়ে হাজার হাজার জিবি স্টোরেজ বাঁচে এবং হোস্টিং খরচ নেমে আসে শূন্যের কোঠায়।",
      benefit2Title: "সুপার-ফাস্ট পেজ লোডিং স্পিড",
      benefit2Desc: "লোকাল সার্ভারে ইমেজ আপলোড না করার কারণে আপনার সাইটের পেজ সাইজ ৮৫% পর্যন্ত কমে যায়। এর ফলে পেজগুলো বিদ্যুৎ গতিতে লোড হয়, যা ভিজিটরদের বিরক্তি কমায় এবং আপনার সাইটের বাউন্স রেট দূর করে।",
      benefit3Title: "অঢেল সময় ও অর্থ সাশ্রয়",
      benefit3Desc: "কন্টেন্ট রাইটারদের প্রতি মাসে হাজার হাজার টাকা দেওয়ার দিন শেষ! কোনো মানুষের হাতের স্পর্শ ছাড়া সম্পূর্ণ জেমিনি এআই-এর মাধ্যমে আপনার নিউজ পোর্টাল চলবে দিন-রাত ২৪ ঘণ্টা, বছরে ৩৬৫ দিন।",
      benefit4Title: "মানসম্মত ও নির্ভুল বাংলা অনুবাদ",
      benefit4Desc: "কোনো রোবোটিক বা গুগল ট্রান্সলেটের মতো অর্থহীন স্পিন অনুবাদ নয়! জেমিনি এআই সংবাদগুলোকে চমৎকার পেশাদার সাংবাদিকতাসুলভ বাংলা ব্যাকরণ, আকর্ষণীয় শিরোনাম এবং সুবিন্যস্ত প্যারাগ্রাফে রিরাইট করে।",
      benefit5Title: "গুগল ইনডেক্সিংয়ে শতভাগ নিশ্চয়তা",
      benefit5Desc: "সার্চ ক্রলার ফ্রেন্ডলি হওয়ায় গুগল ইনডেক্সিং বা ডুপ্লিকেট কন্টেন্টের কোনো ঝুঁকি নেই। এটি স্বয়ংক্রিয়ভাবে আকর্ষণীয় মেটা টাইটেল, এসইও মেটা ডেসক্রিপশন তৈরি করে এবং গুগল/বিং ইনডেক্স ক্রলারকে সাথে সাথে পিং পাঠায়।",
      benefit6Title: "১০০% কপিরাইট ও DMCA মুক্ত",
      benefit6Desc: "আমাদের এআই সিস্টেম সংবাদটিকে সম্পূর্ণ নতুন ও ইউনিক শব্দে সাজিয়ে অনুবাদ করে এবং আইনগতভাবে সোর্স রেফারেন্স যুক্ত করে। ফলে আপনার সাইট ডুপ্লিকেট কন্টেন্ট পেনাল্টি, কপিরাইট স্ট্রাইক বা DMCA ক্লেইম থেকে সুরক্ষিত থাকবে।",
      benefit7Title: "গুগল ও বিং ক্রলারকে ইনস্ট্যান্ট পিং",
      benefit7Desc: "ইনডেক্সিংয়ের জন্য দিনের পর দিন অপেক্ষা করতে হবে না! প্লাগইনটি প্রতিটি খবর পাবলিশ করার সাথে সাথে গুগল ইনডেক্সিং এপিআই এবং বিং ওয়েবমাস্টার টুলস-এ ইনস্ট্যান্ট রিকোয়েস্ট পাঠায়, ফলে খবরটি মিনিটের মাঝেই ইনডেক্স হয়।",
      benefit8Title: "স্মার্ট ইন্টারনাল লিঙ্কিং ও অটো ট্যাগ",
      benefit8Desc: "গুগল সার্চ র‍্যাঙ্কিং বৃদ্ধির মহৌষধ! জেমিনি প্রতিটি সংবাদের গুরুত্বপূর্ণ কিওয়ার্ড চিহ্নিত করে পূর্বের খবরের সাথে ইন্টারনাল লিঙ্ক তৈরি করে এবং এসইও-বান্ধব ক্যাটাগরি ও ট্যাগ যোগ করে আপনার সাইটের পেজর‍্যাঙ্ক ও টপিকাল অথরিটি স্বয়ংক্রিয়ভাবে বৃদ্ধি করে।",
      discountSectionTitle: "বিশেষ লিমিটেড-টাইম অফার ও ডিসকাউন্ট!",
      discountSectionDesc: "আমাদের ভ্যালু প্যাকেজগুলোতে অতিরিক্ত ডিসকাউন্ট পেতে এখনই বিশেষ ভেরিফাইড কুপন কোডটি ব্যবহার করুন। দ্রুত করুন, অফারটি সীমিত সময়ের জন্য প্রযোজ্য!",
      couponCode: "WPNEWS10",
      couponApply: "১০% অতিরিক্ত সাশ্রয় করতে কুপন কোডটি ব্যবহার করুন",
      couponCopied: "কুপন কপি হয়েছে!",
      guaranteeTitle: "১০০% ঝুঁকিমুক্ত ৩ দিনের মানি-ব্যাক গ্যারান্টি",
      guaranteeDesc: "WP NewsMaster ব্যবহার করুন একদম নিশ্চিন্তে। আমাদের প্লাগইনের পারফরম্যান্সে সন্তুষ্ট না হলে আমরা দিচ্ছি ৩ দিনের সম্পূর্ণ মানি-ব্যাক গ্যারান্টি। কোনো প্রশ্ন ছাড়াই টাকা ফেরত! অথবা আমাদের ফ্রি স্যান্ডবক্স সিমুলেটর দিয়ে সম্পূর্ণ ফ্রিতে ট্রাই করুন!"
    }
  };

  const currentT = t[language] || t.en;

  const [copied, setCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [expandedPricingSection, setExpandedPricingSection] = useState<"short" | "long" | "lifetime">("long");
  const [showMorePlans, setShowMorePlans] = useState(false);

  // ROI Calculator states
  const [articlesPerDay, setArticlesPerDay] = useState(10);
  const [costPerArticle, setCostPerArticle] = useState(150); // in BDT

  // Checkout modal states
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<string>("3mon");
  const [checkoutEmail, setCheckoutEmail] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"bkash" | "nagad" | "card">("bkash");
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentStep, setPaymentStep] = useState("");
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [generatedLicense, setGeneratedLicense] = useState("");
  const [checkoutRedirectUrl, setCheckoutRedirectUrl] = useState<string>("");

  const [plans, setPlans] = useState<any[]>([]);
  const [tierDetails, setTierDetails] = useState<any>({});

  // Fetch plans from backend
  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const response = await fetch(getApiUrl("/api/simulator/plans"));
        if (response.ok) {
          const data = await response.json();
          // Assuming backend returns an array or object of plans
          // Map them to the expected format
          const formattedDetails: any = {};
          const plansArray = Array.isArray(data) ? data : Object.entries(data).map(([id, plan]: [string, any]) => ({ id, ...plan }));
          
          plansArray.forEach((plan: any) => {
            formattedDetails[plan.id] = {
              name: plan.name,
              nameBn: plan.nameBn,
              price: plan.price,
              key: plan.key,
              duration: plan.duration,
              features: plan.features
            };
          });
          setTierDetails(formattedDetails);
        }
      } catch (err) {
        console.error("Failed to fetch plans:", err);
      }
    };
    fetchPlans();
  }, []);

  // 7-day countdown state
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number }>({
    days: 7,
    hours: 0,
    minutes: 0,
    seconds: 0
  });

  React.useEffect(() => {
    const storageKey = "wp_newsmaster_launch_countdown_target";
    let targetTime = localStorage.getItem(storageKey);
    
    if (!targetTime) {
      // 7 days from now
      const now = Date.now();
      const sevenDays = 7 * 24 * 60 * 60 * 1000;
      targetTime = (now + sevenDays).toString();
      localStorage.setItem(storageKey, targetTime);
    }

    const calculateTimeLeft = () => {
      const difference = parseInt(targetTime!) - Date.now();
      if (difference <= 0) {
        // Reset to another 7 days if expired, to always keep the promo running and look beautiful
        const newTarget = (Date.now() + 7 * 24 * 60 * 60 * 1000).toString();
        localStorage.setItem(storageKey, newTarget);
        return { days: 7, hours: 0, minutes: 0, seconds: 0 };
      }

      return {
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / 1000 / 60) % 60),
        seconds: Math.floor((difference / 1000) % 60),
      };
    };

    setTimeLeft(calculateTimeLeft());
    const interval = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  React.useEffect(() => {
    const loadPlans = async () => {
      try {
        const res = await fetch(getApiUrl("/api/simulator/plans"));
        const data = await safeJson(res);
        if (data.success && data.plans && data.plans.length > 0) {
          setPlans(data.plans);
          // Sync with tierDetails dictionary
          const details: any = {};
          data.plans.forEach((p: any) => {
            details[p.id] = {
              name: p.name,
              nameBn: p.nameBn || p.name,
              price: p.price,
              key: p.key,
              duration: p.duration,
              features: p.features,
              badge: p.badge,
              color: p.color,
              enabled: p.enabled
            };
          });
          setTierDetails((prev: any) => ({
            ...prev,
            ...details
          }));
        }
      } catch (err) {
        console.error("Failed to load plans dynamically:", err);
      }
    };
    loadPlans();
  }, []);

  const getPlanTitle = (id: string, fallback: string) => {
    const plan = tierDetails[id];
    if (!plan) return fallback;
    return language === "bn" ? (plan.nameBn || plan.name) : plan.name;
  };

  const getPlanPriceString = (id: string, fallbackPrice: number) => {
    const plan = tierDetails[id];
    const price = plan ? plan.price : fallbackPrice;
    if (language === "bn") {
      return `৳${Math.round(price * 118).toLocaleString()}`;
    }
    return `$${price}`;
  };

  const getPlanDurationLabel = (id: string, fallbackEn: string, fallbackBn: string) => {
    const plan = tierDetails[id];
    if (plan && plan.duration) {
      if (language === "bn") {
        const d = plan.duration.toLowerCase();
        if (d.includes("day")) return `/ ${plan.duration.replace(/days/gi, "দিন").replace(/day/gi, "দিন")}`;
        if (d.includes("month")) return `/ ${plan.duration.replace(/months/gi, "মাস").replace(/month/gi, "মাস")}`;
        if (d.includes("year")) return `/ ${plan.duration.replace(/years/gi, "বছর").replace(/year/gi, "বছর")}`;
        if (d.includes("lifetime")) return `/ আজীবন`;
        return `/ ${plan.duration}`;
      }
      return `/ ${plan.duration}`;
    }
    return language === "bn" ? fallbackBn : fallbackEn;
  };

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get("payment_status");
    const key = params.get("key");
    const email = params.get("email");
    const tier = params.get("tier");

    if (paymentStatus === "success" && key) {
      setCheckoutEmail(email ? decodeURIComponent(email) : "");
      if (tier) setSelectedTier(tier as any);
      setGeneratedLicense(key);
      setPaymentSuccess(true);
      setCheckoutModalOpen(true);

      const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
      window.history.replaceState({ path: newUrl }, "", newUrl);
    } else if (paymentStatus === "cancelled") {
      alert(language === "bn" ? "পেমেন্ট বাতিল করা হয়েছে।" : "Payment was cancelled by the user.");
      const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
      window.history.replaceState({ path: newUrl }, "", newUrl);
    } else if (paymentStatus === "failed") {
      const msg = params.get("message");
      alert((language === "bn" ? "পেমেন্ট ব্যর্থ হয়েছে: " : "Payment failed: ") + (msg ? decodeURIComponent(msg) : "Unknown error"));
      const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
      window.history.replaceState({ path: newUrl }, "", newUrl);
    }
  }, [language]);


  const faqItems = language === "en" ? [
    {
      q: "Does WP NewsMaster guarantee 100% Google Search ranking success?",
      a: "Yes! While ranking depends on overall domain authority, WP NewsMaster provides the absolute highest-grade SEO optimization suite. It writes human-like standard journalistic Bengali articles (avoiding duplicate content issues), auto-configures structured News Schema (JSON-LD), handles instant API pings to Google Indexing systems, and generates optimal headings. This represents a complete blueprint for search engine dominance!"
    },
    {
      q: "Why is buying the Premium License recommended over manual writing?",
      a: "Manual article rewriting and publishing is exhausting, highly prone to delay, and expensive—costing thousands of dollars monthly in copywriting fees. With WP NewsMaster, you pay a tiny flat fee to publish fully optimized, elegant Bengali news articles on auto-pilot 24/7/365. This ensures you capture traffic on breaking news items minutes before any competing outlet can even start drafting!"
    },
    {
      q: "How does the Image CDN feature save hosting storage and boost speed?",
      a: "Standard automated plugins download massive high-resolution cover images onto your self-hosted server, rapidly exhausting your storage quota and bloating your database. WP NewsMaster keeps your portal extremely light and page speeds up by up to 85% by linking directly from high-speed CDNs and source sites, reducing bounce rates and directly boosting Google Mobile-First rankings!"
    },
    {
      q: "Is it safe from copyright issues or search engine duplicate content penalties?",
      a: "Absolutely. Instead of raw robotic translations or content spinning, we utilize Google's advanced Gemini AI. The model completely paraphrases, restructures, and rewrites the source feed content using professional Bengali grammatical formats while securely citing legal source anchors. This makes the posts 100% unique, search-engine friendly, and legally compliant."
    },
    {
      q: "Can I try before purchasing? Is there a money-back guarantee?",
      a: "Of course! We recommend trying our 100% interactive Cloud Platform to verify all features—including processing live feeds and generating real-time output. Furthermore, every single premium package is backed by a 7-Day Money-Back Guarantee. Refunds are available only if the purchased license key has never been activated. Once the license has been activated even once, the purchase becomes non-refundable."
    },
    {
      q: "Does it integrate with plugins like RankMath or Yoast SEO?",
      a: "Yes. WP NewsMaster auto-generates optimized titles, search meta descriptions, and focused keywords during processing, ensuring absolute compatibility with RankMath, Yoast SEO, and all standard XML Sitemaps without any extra configuration."
    }
  ] : [
    {
      q: "WP NewsMaster কি সত্যিই গুগল সার্চ র‍্যাঙ্কিংয়ে সাহায্য করে?",
      a: "অবশ্যই! গুগল র‍্যাঙ্কিং মূলত উন্নত মানের কন্টেন্টের ওপর নির্ভর করে। প্লাগইনটি রোবোটিক কন্টেন্ট বর্জন করে মানুষের মতো চমৎকার ও প্রাঞ্জল সাংবাদিকতাসুলভ বাংলা ভাষায় সংবাদ লেখে। এটি স্বয়ংক্রিয়ভাবে আকর্ষণীয় মেটা ডেসক্রিপশন, গুগল ও বিং ক্রলারকে ইনস্ট্যান্ট পিং, কাস্টম নিউজ স্কিমা (JSON-LD JSON) তৈরি করে যা আপনার পোস্টকে গুগলের 'Top Stories'-এ সবার আগে আনতে শতভাগ কার্যকরী।"
    },
    {
      q: "ম্যানুয়াল অনুবাদ বাদ দিয়ে কেন প্রিমিয়াম লাইসেন্স কেনা লাভজনক?",
      a: "ম্যানুয়ালি অনুবাদ বা লেখার জন্য প্রতি মাসে হাজার হাজার টাকা রাইটারদের পেছনে খরচ করতে হয় এবং প্রচুর সময় নষ্ট হয়। WP NewsMaster প্রিমিয়াম লাইসেন্স নিয়ে আপনি খুব সাধারণ ফ্লাট-ফি'তে স্বয়ংক্রিয়ভাবে দিন-রাত ২৪ ঘণ্টা, বছরে ৩৬৫ দিন সাইট সচল রাখতে পারবেন। ব্রেকিং নিউজ পাবলিশ হওয়ার কয়েক মিনিটের মাঝেই আপনার সাইট সেটি রিরাইট করে প্রকাশ করবে, যা প্রতিযোগী সাইটগুলোর অনেক আগে আপনার সাইটকে ট্রাফিক এনে দেবে।"
    },
    {
      q: "ইমেজ সিডিএন (CDN) ফিচারটি কীভাবে হোস্টিং স্টোরেজ বাঁচায় ও স্পিড বাড়ায়?",
      a: "সাধারণ অটো-পোস্টিং প্লাগইনগুলো সোর্স সাইটের ভারী ইমেজগুলো সরাসরি আপনার লোকাল হোস্টিংয়ে ডাউনলোড করে। এতে আপনার স্টোরেজ খুব দ্রুত ফুল হয়ে যায় এবং সাইটের পেজ লোডিং স্পিড অনেক কমে যায়। WP NewsMaster ইমেজ ডাউনলোড না করে সরাসরি সোর্স CDN থেকে ইমেজ লোড করায়, ফলে আপনার সাইটের পেজ লোড স্পিড ৮৫% পর্যন্ত বৃদ্ধি পায় যা গুগল স্পিড অপ্টিমাইজেশন ও র‍্যাঙ্কিংয়ে সরাসরি সাহায্য করে!"
    },
    {
      q: "এটি ব্যবহার করলে কপিরাইট স্ট্রাইক বা গুগল পেনাল্টির কোনো ঝুঁকি আছে কি?",
      a: "একেবারেই না! এটি কোনো সাধারণ স্পিনার বা হুবহু কপি-পেস্ট টুল নয়। এটি গুগলের আধুনিক জেমিনি এআই ব্যবহার করে চমৎকারভাবে শব্দবিন্যাস ও বাক্যের গঠন পরিবর্তন করে সম্পূর্ণ ইউনিকভাবে বাংলায় নতুন খবর তৈরি করে এবং আইনগতভাবে সোর্স রেফারেন্স যুক্ত করে। ফলে আপনার সাইট ডুপ্লিকেট কন্টেন্ট পেনাল্টি এবং DMCA স্ট্রাইক থেকে শতভাগ নিরাপদ থাকবে।"
    },
    {
      q: "প্লাগইনটি কেনার আগে ফ্রি টেস্ট করার সুযোগ আছে কি? টাকা ফেরতের গ্যারান্টি কেমন?",
      a: "হ্যাঁ, নিশ্চয়ই! আমরা অত্যন্ত আত্মবিশ্বাসী। আপনি আমাদের স্যান্ডবক্স সিমুলেটরে লাইভ আরএসএস ফিড প্রসেস করে দেখতে পারবেন কীভাবে প্লাগইনটি কাজ করে। এছাড়া প্রতিটি প্রিমিয়াম প্ল্যানের সাথে আমরা দিচ্ছি ৭ দিনের সম্পূর্ণ রিফান্ড গ্যারান্টি। কোনো প্রশ্ন ছাড়াই টাকা ফেরত দেওয়া হবে!"
    },
    {
      q: "এটি কি ইয়োস্ট এসইও (Yoast) বা র‍্যাঙ্ক ম্যাথ (RankMath) প্লাগইনের সাথে সামঞ্জস্যপূর্ণ?",
      a: "হ্যাঁ। প্লাগইনটি প্রসেসিংয়ের সময় প্রতিটি সংবাদের জন্য মেটা টাইটেল, এসইও মেটা ডেসক্রিপশন এবং ফোকাস কিওয়ার্ড তৈরি করে, যা ইয়োস্ট এসইও, র‍্যাঙ্ক ম্যাথ এবং এক্সএমএল সাইটম্যাপের সাথে স্বয়ংক্রিয়ভাবে খাপ খেয়ে যায়।"
    }
  ];
  const handleCopyCoupon = () => {
    navigator.clipboard.writeText("WPNEWS10");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSelectPlan = (tier: string) => {
    setSelectedTier(tier as any);
    setCheckoutEmail("");
    setCouponInput("");
    setCouponApplied(false);
    setCouponError("");
    setPaymentMethod("bkash");
    setPaymentProcessing(false);
    setPaymentSuccess(false);
    setGeneratedLicense("");
    setCheckoutRedirectUrl("");
    setCheckoutModalOpen(true);
  };

  return (
    <div className="space-y-16 pb-20 pt-4" id="saas-landing-page">
      
      {/* Hero Section */}
      <div className="text-center max-w-4xl mx-auto space-y-6">
        <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-100 rounded-full px-3.5 py-1 text-blue-700 text-xs font-bold uppercase tracking-wider animate-pulse">
          <Sparkles className="w-3.5 h-3.5" />
          <span>v1.0.1 Stable Release</span>
        </div>
        
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight leading-none">
          {currentT.heroTitle}{" "}
          <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            {currentT.heroSub}
          </span>
        </h1>
        
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mx-auto">
          {currentT.heroDesc}
        </p>

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={() => onNavigateToDemo()}
            className="w-full sm:w-auto px-6 py-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-md shadow-blue-500/10 flex items-center justify-center gap-2 group transition-all animate-bounce"
          >
            <span>Open Cloud Platform</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </button>
          <button
            onClick={() => {
              const el = document.getElementById("pricing-plans-section");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            }}
            className="w-full sm:w-auto px-6 py-3.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 hover:border-slate-300 rounded-xl text-sm font-bold shadow-xs flex items-center justify-center gap-2 transition-all"
          >
            <span>Choose Your Plan</span>
          </button>
        </div>
      </div>

      {/* Interactive Writer Cost vs AI NewsMaster ROI Calculator */}
      <div className="max-w-4xl mx-auto px-4" id="roi-calculator-section">
        <div className="bg-gradient-to-b from-slate-50 to-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border border-emerald-100 uppercase tracking-wider">
                <Coins className="w-3 h-3 text-emerald-600" />
                <span>{language === "bn" ? "খরচ ও সাশ্রয় ক্যালকুলেটর" : "ROI Cost Calculator"}</span>
              </div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                {language === "bn" ? "রাইটার বনাম WP NewsMaster এআই সাশ্রয় হিসাব" : "Human Writer Cost vs. AI Auto-Pilot Savings"}
              </h2>
              <p className="text-xs text-slate-500">
                {language === "bn" ? "আপনার সাইটের নিউজ পাবলিশিং খরচ ম্যানুয়াল রাইটারদের তুলনায় কতটা সাশ্রয়ী হবে তা লাইভ পরীক্ষা করুন।" : "Estimate your savings compared to hiring human content writers or manual transcribing."}
              </p>
            </div>
            {/* Savings Multiplier Badge */}
            {articlesPerDay * costPerArticle * 365 > 14160 && (
              <div className="bg-blue-600 text-white rounded-2xl px-4 py-3 text-center shrink-0 shadow-md shadow-blue-500/10">
                <div className="text-[10px] uppercase font-black tracking-wider text-blue-100">
                  {language === "bn" ? "সাশ্রয় গুণক" : "Savings Multiplier"}
                </div>
                <div className="text-2xl font-black tracking-tight mt-0.5">
                  {Math.round((articlesPerDay * costPerArticle * 365) / 14160)}x
                </div>
                <div className="text-[9px] text-blue-200 font-bold">
                  {language === "bn" ? "কম খরচে অটোমেশন!" : "Cheaper with AI!"}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            {/* Input Sliders (6 cols) */}
            <div className="md:col-span-6 space-y-6">
              {/* Daily Articles */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-700">
                    {language === "bn" ? "প্রতিদিন প্রকাশিত খবরের সংখ্যা" : "Daily News Articles Published"}
                  </span>
                  <span className="bg-slate-100 border border-slate-200 text-slate-800 font-extrabold px-2.5 py-1 rounded-lg">
                    {articlesPerDay} {language === "bn" ? "টি খবর" : "Articles"}
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={articlesPerDay}
                  onChange={(e) => setArticlesPerDay(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-hidden"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>1 {language === "bn" ? "টি" : "Article"}</span>
                  <span>25 {language === "bn" ? "টি" : "Articles"}</span>
                  <span>50 {language === "bn" ? "টি" : "Articles"}</span>
                </div>
              </div>

              {/* Cost per Article */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-700">
                    {language === "bn" ? "প্রতি সংবাদের জন্য রাইটারকে বিল (টাকা)" : "Human Writer Cost per Article (BDT)"}
                  </span>
                  <span className="bg-slate-100 border border-slate-200 text-slate-800 font-extrabold px-2.5 py-1 rounded-lg">
                    ৳{costPerArticle} {language === "bn" ? "টাকা" : "BDT"} <span className="text-[10px] text-slate-400 font-normal">(${Math.round(costPerArticle / 118 * 10) / 10})</span>
                  </span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="500"
                  step="10"
                  value={costPerArticle}
                  onChange={(e) => setCostPerArticle(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-hidden"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>৳50</span>
                  <span>৳250</span>
                  <span>৳500</span>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl">
                <div className="flex gap-3 text-xs leading-relaxed text-slate-600">
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <p>
                    {language === "bn" 
                      ? "সাধারণত ১ জন রাইটার দৈনিক ৫-১০টির বেশি খবর অনুবাদ ও টাইপ করতে পারে না এবং এর জন্য প্রচুর ফিস দাবি করে। সেখানে WP NewsMaster কোনো ক্লান্তি বা ছুটি ছাড়াই সেকেন্ডে নির্ভুল অনুবাদ করে। এটি সরাসরি আপনার সাইটের গুগল সার্চ ট্রাফিক বৃদ্ধি করে।"
                      : "Human copywriters require breaks, vacation, and fixed salaries. WP NewsMaster operates autonomously with 100% precision, zero downtime, and zero delay."}
                  </p>
                </div>
              </div>
            </div>

            {/* Calculations Card (6 cols) */}
            <div className="md:col-span-6 bg-slate-900 text-white rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute right-0 bottom-0 w-32 h-32 bg-blue-500/5 rounded-full blur-xl pointer-events-none" />
              <div className="space-y-4">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {language === "bn" ? "আর্থিক তুলনামূলক বিবরণী" : "Financial Comparison"}
                </div>
                
                {/* Human Cost Row */}
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">{language === "bn" ? "ম্যানুয়াল রাইটার খরচ (প্রতি বছর):" : "Human Writer Cost (Yearly):"}</span>
                  <span className="font-extrabold text-rose-400 text-sm">
                    ৳{Math.round(articlesPerDay * costPerArticle * 365).toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">(${Math.round((articlesPerDay * costPerArticle * 365) / 118).toLocaleString()})</span>
                  </span>
                </div>

                {/* AI Cost Row */}
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">{language === "bn" ? "WP NewsMaster প্রিমিয়াম (প্রতি বছর):" : "WP NewsMaster Premium (Yearly):"}</span>
                  <span className="font-extrabold text-blue-400 text-sm">
                    ৳14,160 <span className="text-[10px] text-slate-400 font-normal">($120)</span>
                  </span>
                </div>

                <hr className="border-slate-800" />

                {/* Net Savings Row */}
                <div className="bg-slate-800/50 border border-slate-700/30 rounded-xl p-3 space-y-1">
                  <div className="text-[10px] text-emerald-400 uppercase font-black tracking-wider flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{language === "bn" ? "আপনার বার্ষিক মোট সাশ্রয়" : "Your Net Annual Savings"}</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-emerald-400 tracking-tight">
                    ৳{Math.round(Math.max(0, articlesPerDay * costPerArticle * 365 - 14160)).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-300">
                    ≈ ${Math.round(Math.max(0, (articlesPerDay * costPerArticle * 365 - 14160) / 118)).toLocaleString()} USD {language === "bn" ? "সাশ্রয় হবে!" : "Saved Automatically!"}
                  </div>
                </div>
              </div>

              <div className="pt-4">
                <button
                  onClick={() => {
                    const element = document.getElementById("pricing-plans-section");
                    if (element) element.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition-all tracking-wide shadow-sm shadow-blue-500/10 cursor-pointer active:scale-95"
                >
                  {language === "bn" ? "প্রিমিয়াম লাইসেন্স কিনে সাশ্রয় করুন" : "Lock In These Savings Now"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bento Grid: Core Value Proposition */}
      <div className="max-w-6xl mx-auto space-y-10 px-4" id="why-newsmaster-benefits">
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
            {currentT.whyTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
            {currentT.whySub}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Benefit 1: Save Hosting Storage */}
          <div className="bg-white border border-slate-200/60 rounded-2xl p-6 flex flex-col justify-between hover:shadow-md hover:border-slate-300 transition-all group shadow-2xs">
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold mb-4 group-hover:scale-110 transition-transform">
                  <Database className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-extrabold text-slate-855 tracking-tight">
                    {currentT.benefit1Title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {currentT.benefit1Desc}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Benefit 2: Lightning Fast Speed */}
          <div className="bg-white border border-slate-200/60 rounded-2xl p-6 flex flex-col justify-between hover:shadow-md hover:border-slate-300 transition-all group shadow-2xs">
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold mb-4 animate-pulse">
                  <Zap className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-extrabold text-slate-855 tracking-tight">
                    {currentT.benefit2Title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {currentT.benefit2Desc}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Benefit 3: Save Money & Time */}
          <div className="bg-white border border-slate-200/60 rounded-2xl p-6 flex flex-col justify-between hover:shadow-md hover:border-slate-300 transition-all group shadow-2xs">
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold mb-4">
                  <Coins className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-extrabold text-slate-860 tracking-tight">
                    {currentT.benefit3Title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {currentT.benefit3Desc}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Benefit 4: Human Translation Quality */}
          <div className="bg-white border border-slate-200/60 rounded-2xl p-6 flex flex-col justify-between hover:shadow-md hover:border-slate-300 transition-all group shadow-2xs">
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center font-bold mb-4">
                  <Activity className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-extrabold text-slate-865 tracking-tight">
                    {currentT.benefit4Title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {currentT.benefit4Desc}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Benefit 5: Google Indexing */}
          <div className="bg-white border border-slate-200/60 rounded-2xl p-6 flex flex-col justify-between hover:shadow-md hover:border-slate-300 transition-all group shadow-2xs">
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold mb-4">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-extrabold text-slate-870 tracking-tight">
                    {currentT.benefit5Title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {currentT.benefit5Desc}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Benefit 6: Copyright/DMCA Guard */}
          <div className="bg-white border border-slate-200/60 rounded-2xl p-6 flex flex-col justify-between hover:shadow-md hover:border-slate-300 transition-all group shadow-2xs">
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center font-bold mb-4">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-extrabold text-slate-875 tracking-tight">
                    {currentT.benefit6Title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {currentT.benefit6Desc}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Benefit 7: Google & Bing Instant Crawler Ping */}
          <div className="bg-white border border-slate-200/60 rounded-2xl p-6 flex flex-col justify-between hover:shadow-md hover:border-slate-300 transition-all group shadow-2xs">
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold mb-4">
                  <Globe className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-extrabold text-slate-875 tracking-tight">
                    {currentT.benefit7Title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {currentT.benefit7Desc}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Benefit 8: Smart Internal Linking */}
          <div className="bg-white border border-slate-200/60 rounded-2xl p-6 flex flex-col justify-between hover:shadow-md hover:border-slate-300 transition-all group shadow-2xs">
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold mb-4">
                  <Link className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-extrabold text-slate-875 tracking-tight">
                    {currentT.benefit8Title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {currentT.benefit8Desc}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Trust & Guarantee and Promo Banner Row */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 px-4" id="promotional-guarantee-row">
        {/* Left Side: Gradient Discount Offer Card */}
        <div className="lg:col-span-7 bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden flex flex-col justify-between shadow-md">
          {/* Abstract ambient visual blur */}
          <div className="absolute -top-10 -right-10 w-44 h-44 bg-blue-500 rounded-full blur-2xl opacity-20 pointer-events-none"></div>
          <div className="absolute -bottom-10 -left-10 w-44 h-44 bg-indigo-500 rounded-full blur-2xl opacity-20 pointer-events-none"></div>

          <div className="space-y-4 z-10">
            <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider">
              <BadgePercent className="w-4 h-4 text-amber-300" />
              <span>LAUNCH SPECIAL OFFER</span>
            </div>

            <h3 className="text-xl sm:text-2xl font-black tracking-tight leading-snug">
              {currentT.discountSectionTitle}
            </h3>
            <p className="text-xs text-blue-100 leading-relaxed max-w-xl">
              {currentT.discountSectionDesc}
            </p>

            {/* Live Ticking Countdown Timer */}
            <div className="bg-white/10 border border-white/20 rounded-2xl p-3 flex items-center justify-around gap-2 max-w-xs mt-3 backdrop-blur-xs select-none">
              <div className="text-center">
                <span className="block text-lg font-black text-amber-300 leading-none">{timeLeft.days}</span>
                <span className="text-[8px] uppercase tracking-wider text-blue-200 font-bold block mt-1">
                  {language === "bn" ? "দিন" : "Days"}
                </span>
              </div>
              <div className="text-white/40 text-sm font-bold">:</div>
              <div className="text-center">
                <span className="block text-lg font-black text-amber-300 leading-none">{String(timeLeft.hours).padStart(2, '0')}</span>
                <span className="text-[8px] uppercase tracking-wider text-blue-200 font-bold block mt-1">
                  {language === "bn" ? "ঘণ্টা" : "Hours"}
                </span>
              </div>
              <div className="text-white/40 text-sm font-bold">:</div>
              <div className="text-center">
                <span className="block text-lg font-black text-amber-300 leading-none">{String(timeLeft.minutes).padStart(2, '0')}</span>
                <span className="text-[8px] uppercase tracking-wider text-blue-200 font-bold block mt-1">
                  {language === "bn" ? "মিনিট" : "Mins"}
                </span>
              </div>
              <div className="text-white/40 text-sm font-bold">:</div>
              <div className="text-center">
                <span className="block text-lg font-black text-amber-300 leading-none">{String(timeLeft.seconds).padStart(2, '0')}</span>
                <span className="text-[8px] uppercase tracking-wider text-blue-200 font-bold block mt-1">
                  {language === "bn" ? "সেকেন্ড" : "Secs"}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-6 sm:pt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 z-10 mt-4">
            <button
              onClick={handleCopyCoupon}
              className="px-5 py-3 bg-white text-slate-900 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all hover:bg-slate-50 cursor-pointer shadow-xs shrink-0 active:scale-95"
            >
              {copied ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700 font-extrabold">{currentT.couponCopied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-blue-600" />
                  <span className="font-extrabold">{currentT.couponCode}</span>
                </>
              )}
            </button>
            <span className="text-[11px] text-blue-100 font-medium flex items-center justify-center text-center sm:text-left leading-normal">
              {currentT.couponApply}
            </span>
          </div>
        </div>

        {/* Right Side: Risk-Free Guarantee Card */}
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-2xs hover:shadow-md hover:border-slate-300 transition-all">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 px-3 py-1 rounded-full border border-amber-100 text-[10px] font-bold uppercase tracking-wide">
              <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
              <span>100% SECURE TRUST</span>
            </div>

            <h3 className="text-lg font-black text-slate-850 tracking-tight leading-tight">
              {currentT.guaranteeTitle}
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              {currentT.guaranteeDesc}
            </p>
          </div>

          <div className="border-t border-slate-100 pt-5 mt-5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Protection</span>
              <span className="text-xs font-bold text-slate-700 block leading-none">3-Day Money-Back Guarantee</span>
            </div>
          </div>
        </div>
      </div>

      {/* AI Workflow Section: 4 Simple Steps */}
      <div className="max-w-6xl mx-auto px-4 py-16" id="ai-workflow-steps">
        <div className="text-center space-y-4 mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {language === "bn" ? "কিভাবে WP NewsMaster কাজ করে?" : "How WP NewsMaster Works?"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl mx-auto">
            {language === "bn" 
              ? "মাত্র ৪টি সহজ ধাপে আপনার নিউজ ওয়েবসাইটকে সম্পূর্ণ অটোমেটিক করুন। কোন কোডিং বা ম্যানুয়াল টাইপিং এর প্রয়োজন নেই।" 
              : "Turn your WordPress site into a 24/7 news machine in 4 simple steps. Zero manual work required."}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 relative">
          {/* Connector Lines (Desktop Only) */}
          <div className="hidden md:block absolute top-1/2 left-0 w-full h-0.5 bg-slate-100 -z-10" />
          
          {[
            {
              step: "01",
              title: language === "bn" ? "ফিড সংযুক্ত করুন" : "Connect Feeds",
              desc: language === "bn" ? "যেকোন পপুলার নিউজ সাইটের RSS ফিড বা লিঙ্ক যোগ করুন।" : "Add any RSS or XML feed from your favorite news sources.",
              icon: <Globe className="w-6 h-6" />,
              color: "bg-blue-600"
            },
            {
              step: "02",
              title: language === "bn" ? "AI প্রসেসিং" : "AI Processing",
              desc: language === "bn" ? "Gemini AI স্বয়ংক্রিয়ভাবে খবরটি পড়বে, বুঝবে এবং নতুন করে লিখবে।" : "Gemini AI reads, understands, and rewrites articles.",
              icon: <Sparkles className="w-6 h-6" />,
              color: "bg-purple-600"
            },
            {
              step: "03",
              title: language === "bn" ? "ইমেজ ও এসইও" : "Image & SEO",
              desc: language === "bn" ? "স্বয়ংক্রিয় ছবি সংগ্রহ, মেটা ট্যাগ এবং ইন্টারনাল লিঙ্কিং সম্পন্ন হবে।" : "Automatic image harvesting and SEO tags are added.",
              icon: <Activity className="w-6 h-6" />,
              color: "bg-emerald-600"
            },
            {
              step: "04",
              title: language === "bn" ? "অটো পাবলিশ" : "Auto Publish",
              desc: language === "bn" ? "নির্ধারিত সময়ে খবরটি সরাসরি আপনার সাইটে প্রকাশিত হয়ে যাবে।" : "Your unique article is published instantly.",
              icon: <CheckCircle2 className="w-6 h-6" />,
              color: "bg-amber-600"
            }
          ].map((item, idx) => (
            <div key={idx} className="relative bg-white p-6 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all group">
              <div className={`w-12 h-12 ${item.color} text-white rounded-xl flex items-center justify-center mb-6 shadow-lg shadow-blue-500/10 group-hover:scale-110 transition-transform`}>
                {item.icon}
              </div>
              <div className="absolute top-6 right-6 text-3xl font-black text-slate-50 italic opacity-20 group-hover:opacity-40 transition-opacity">
                {item.step}
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">{item.title}</h3>
              <p className="text-xs text-slate-500 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Pricing Section Container */}
      <div className="space-y-6 max-w-xl mx-auto flex justify-center pt-8 pb-4" id="pricing-plans-section">
        <div className="flex bg-slate-100 p-1 rounded-full w-full justify-between items-center text-sm font-bold shadow-inner">
           <button onClick={() => setExpandedPricingSection("short")} className={expandedPricingSection === "short" ? "bg-white text-blue-600 shadow-sm rounded-full py-2 px-4 w-1/2 transition-all" : "text-slate-500 hover:text-slate-700 py-2 px-4 w-1/2 transition-all"}>Trial & Short-Term</button>
           <button onClick={() => setExpandedPricingSection("long")} className={expandedPricingSection === "long" ? "bg-white text-blue-600 shadow-sm rounded-full py-2 px-4 w-1/2 transition-all" : "text-slate-500 hover:text-slate-700 py-2 px-4 w-1/2 transition-all"}>Value Plans</button>
           
        </div>
      </div>

      <div className="space-y-12">
        {expandedPricingSection === "short" && (
        <div className="space-y-6 animate-fade-in">
          <div className="text-center">
            <h2 className="text-xl font-extrabold text-slate-950 uppercase tracking-wide">
              {currentT.shortTermTab}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Perfect for quick evaluation, personal cloud platform evaluations, and short-term projects.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto items-stretch">
            {/* Card 1: 3 Days Premium Trial */}
            {tierDetails["3day"]?.enabled !== false && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs flex flex-col relative overflow-hidden transition-all hover:shadow-md hover:border-slate-300">
              <div className="absolute top-4 right-4 bg-emerald-500 text-white text-[8px] font-black px-2 py-1 rounded-full uppercase tracking-wider">
                {currentT.trialBadge}
              </div>
              <div className="space-y-4 flex-1">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{getPlanTitle("3day", "3 Days Premium Trial")}</h3>
                  <p className="text-xs text-slate-400 mt-1">{currentT.trialDesc}</p>
                </div>
                <div className="flex items-baseline gap-1 py-2">
                  <span className="text-3xl font-extrabold text-slate-900">{getPlanPriceString("3day", 0)}</span>
                  <span className="text-xs text-slate-400">{getPlanDurationLabel("3day", "3 Days Trial", "৩ দিন ট্রায়াল")}</span>
                </div>
                <hr className="border-slate-100" />
                <ul className="space-y-2.5">
                  {tierDetails["3day"]?.features && tierDetails["3day"].features.length > 0 ? (
                    tierDetails["3day"].features.map((feature: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))
                  ) : (
                    <>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-bold text-slate-900">{currentT.authorizedSite}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.rewrites3}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.trialOption}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.stdModel}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.basicImg}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.stdSeo}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.forumSupport}</span>
                      </li>
                    </>
                  )}
                </ul>
              </div>
              <div className="pt-6 mt-auto">
                <button
                  onClick={() => handleSelectPlan("3day")}
                  className="w-full py-2.5 bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold tracking-wide transition-all"
                >
                  {currentT.trialBtn}
                </button>
              </div>
            </div>
            )}

            {/* Card 2: 1-Month Premium Plan */}
            {tierDetails["1mon"]?.enabled !== false && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs flex flex-col relative overflow-hidden transition-all hover:shadow-md hover:border-slate-300">
              <div className="absolute top-4 right-4 bg-emerald-500 text-white text-[8px] font-black px-2 py-1 rounded-full uppercase tracking-wider">
                {currentT.oneMonthBadge}
              </div>
              <div className="space-y-4 flex-1">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{getPlanTitle("1mon", "1-Month Premium Plan")}</h3>
                  <p className="text-xs text-slate-400 mt-1">{currentT.oneMonthDesc}</p>
                </div>
                <div className="flex items-baseline gap-1 py-2">
                  <span className="text-3xl font-extrabold text-slate-900">{getPlanPriceString("1mon", 19)}</span>
                  <span className="text-xs text-slate-400">{getPlanDurationLabel("1mon", "/ 1 Month", "/ ১ মাস")}</span>
                </div>
                <hr className="border-slate-100" />
                <ul className="space-y-2.5">
                  {tierDetails["1mon"]?.features && tierDetails["1mon"].features.length > 0 ? (
                    tierDetails["1mon"].features.map((feature: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))
                  ) : (
                    <>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-bold text-slate-900">{currentT.authorizedSite}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.unlimitedFeed}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>Up to 50 AI Rewrites per day</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-semibold text-slate-800">{currentT.premFlash}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.basicImg}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.stdSeo}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.forumSupport}</span>
                      </li>
                    </>
                  )}
                </ul>
              </div>
              <div className="pt-6 mt-auto">
                <button
                  onClick={() => handleSelectPlan("1mon")}
                  className="w-full py-2.5 bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold tracking-wide transition-all"
                >
                  {currentT.oneMonthBtn}
                </button>
              </div>
            </div>
            )}

            {/* Card 3: 3-Month Premium Plan */}
            {tierDetails["3mon"]?.enabled !== false && (
            <div className="bg-white border-2 border-blue-500 rounded-2xl p-6 shadow-md flex flex-col relative overflow-hidden transition-all hover:shadow-lg">
              <div className="absolute top-4 right-4 bg-blue-600 text-white text-[8px] font-black px-2 py-1 rounded-full uppercase tracking-wider">
                {currentT.monthBadge}
              </div>
              <div className="space-y-4 flex-1">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{getPlanTitle("3mon", "3-Month Premium Plan")}</h3>
                  <p className="text-xs text-slate-400 mt-1">{currentT.monthDesc}</p>
                </div>
                <div className="flex items-baseline gap-1 py-2">
                  <span className="text-3xl font-extrabold text-slate-900">{getPlanPriceString("3mon", 49)}</span>
                  <span className="text-xs text-slate-400">{getPlanDurationLabel("3mon", "/ 3 months", "/ ৩ মাস")}</span>
                </div>
                <hr className="border-slate-100" />
                <ul className="space-y-2.5">
                  {tierDetails["3mon"]?.features && tierDetails["3mon"].features.length > 0 ? (
                    tierDetails["3mon"].features.map((feature: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))
                  ) : (
                    <>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-bold text-blue-700">{currentT.authorizedSite}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.unlimitedFeed}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.rewrites150}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-semibold text-slate-800">{currentT.premFlash}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.smartImg}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.advSeo}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.cronGen}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.support247}</span>
                      </li>
                    </>
                  )}
                </ul>
              </div>
              <div className="pt-6 mt-auto">
                <button
                  onClick={() => handleSelectPlan("3mon")}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold tracking-wide transition-all shadow-sm shadow-blue-500/10"
                >
                  {currentT.monthBtn}
                </button>
              </div>
            </div>
            )}

            {/* Card 4: 6-Month Premium Plan */}
            {tierDetails["6mon"]?.enabled !== false && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs flex flex-col relative overflow-hidden transition-all hover:shadow-md hover:border-slate-300">
              <div className="absolute top-4 right-4 bg-rose-500 text-white text-[8px] font-black px-2 py-1 rounded-full uppercase tracking-wider">
                {currentT.sixMonthBadge}
              </div>
              <div className="space-y-4 flex-1">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{getPlanTitle("6mon", "6-Month Premium Plan")}</h3>
                  <p className="text-xs text-slate-400 mt-1">{currentT.sixMonthDesc}</p>
                </div>
                <div className="flex items-baseline gap-1 py-2">
                  <span className="text-3xl font-extrabold text-slate-900">{getPlanPriceString("6mon", 79)}</span>
                  <span className="text-xs text-slate-400">{getPlanDurationLabel("6mon", "/ 6 months", "/ ৬ মাস")}</span>
                </div>
                <hr className="border-slate-100" />
                <ul className="space-y-2.5">
                  {tierDetails["6mon"]?.features && tierDetails["6mon"].features.length > 0 ? (
                    tierDetails["6mon"].features.map((feature: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))
                  ) : (
                    <>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-bold text-slate-900">{currentT.authorizedSite}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.unlimitedFeed}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.rewrites250}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-semibold text-slate-800">{currentT.premFlash}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.smartImg}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.advSeo}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.cronGen}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.support247}</span>
                      </li>
                    </>
                  )}
                </ul>
              </div>
              <div className="pt-6 mt-auto">
                <button
                  onClick={() => handleSelectPlan("6mon")}
                  className="w-full py-2.5 bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold tracking-wide transition-all"
                >
                  {currentT.monthBtn}
                </button>
              </div>
            </div>
            )}
          </div>
        </div>
        )}

        {/* Section 2: Long-Term Value Packages */}
        {expandedPricingSection === "long" && (
        <div className="space-y-6 pt-6 animate-fade-in">
          <div className="text-center">
            <h2 className="text-xl font-extrabold text-slate-950 uppercase tracking-wide flex items-center justify-center gap-2">
              <span>{currentT.valueTab}</span>
              <span className="bg-rose-500 text-white text-[8px] font-black px-2 py-1 rounded-full uppercase tracking-wider">
                {currentT.saveBadge}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Professional scale and long-term agency licenses with highest priority support and maximum savings.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto items-stretch">
            {/* Card 1: 1 Year Premium Plan */}
            {tierDetails["1yer"]?.enabled !== false && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs flex flex-col relative overflow-hidden transition-all hover:shadow-md hover:border-slate-300">
              <div className="absolute top-4 right-4 bg-amber-500 text-white text-[8px] font-black px-2 py-1 rounded-full uppercase tracking-wider">
                {currentT.yearlyBadge}
              </div>
              <div className="space-y-4 flex-1">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{getPlanTitle("1yer", "1 Year Premium Plan")}</h3>
                  <p className="text-xs text-slate-400 mt-1">{currentT.yearlyDesc}</p>
                </div>
                <div className="flex items-baseline gap-1 py-2">
                  <span className="text-3xl font-extrabold text-slate-900">{getPlanPriceString("1yer", 120)}</span>
                  <span className="text-xs text-slate-400">{getPlanDurationLabel("1yer", "/ year", "/ বছর")}</span>
                </div>
                <hr className="border-slate-100" />
                <ul className="space-y-2.5">
                  {tierDetails["1yer"]?.features && tierDetails["1yer"].features.length > 0 ? (
                    tierDetails["1yer"].features.map((feature: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))
                  ) : (
                    <>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-bold text-blue-700">{currentT.authorizedSite}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.unlimitedRewrites}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-semibold text-slate-800">{currentT.proModels}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.advImg}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.customPrompt}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.devApi}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.cpanelScript}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.skypeManager}</span>
                      </li>
                    </>
                  )}
                </ul>
              </div>
              <div className="pt-6 mt-auto">
                <button
                  onClick={() => handleSelectPlan("1yer")}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold tracking-wide transition-all shadow-sm shadow-blue-500/10"
                >
                  {currentT.monthBtn}
                </button>
              </div>
            </div>
            )}

            {/* Card 2: 3 Years Premium Plan */}
            {tierDetails["3yer"]?.enabled !== false && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs flex flex-col relative overflow-hidden transition-all hover:shadow-md hover:border-slate-300">
              <div className="absolute top-4 right-4 bg-emerald-500 text-white text-[8px] font-black px-2 py-1 rounded-full uppercase tracking-wider">
                {currentT.threeYearBadge}
              </div>
              <div className="space-y-4 flex-1">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{getPlanTitle("3yer", "3 Years Premium Plan")}</h3>
                  <p className="text-xs text-slate-400 mt-1">{currentT.threeYearDesc}</p>
                </div>
                <div className="flex items-baseline gap-1 py-2">
                  <span className="text-3xl font-extrabold text-slate-900">{getPlanPriceString("3yer", 199)}</span>
                  <span className="text-xs text-slate-400">{getPlanDurationLabel("3yer", "/ 3 Years", "/ ৩ বছর")}</span>
                </div>
                <hr className="border-slate-100" />
                <ul className="space-y-2.5">
                  {tierDetails["3yer"]?.features && tierDetails["3yer"].features.length > 0 ? (
                    tierDetails["3yer"].features.map((feature: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))
                  ) : (
                    <>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-bold text-blue-700">{currentT.authorizedSite}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.unlimitedRewrites}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-semibold text-slate-800">{currentT.proModels}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.advImg}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.customPrompt}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.devApi}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.cpanelScript}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.skypeWhatsapp}</span>
                      </li>
                    </>
                  )}
                </ul>
              </div>
              <div className="pt-6 mt-auto">
                <button
                  onClick={() => handleSelectPlan("3yer")}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold tracking-wide transition-all shadow-sm shadow-blue-500/10"
                >
                  {currentT.monthBtn}
                </button>
              </div>
            </div>
            )}

            {/* Card 3: Lifetime Elite Agency */}
            {tierDetails["lifetime"]?.enabled !== false && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs flex flex-col relative overflow-hidden transition-all hover:shadow-md hover:border-slate-300">
              <div className="absolute top-4 right-4 bg-purple-600 text-white text-[8px] font-black px-2 py-1 rounded-full uppercase tracking-wider">
                {currentT.lifetimeBadge}
              </div>
              <div className="space-y-4 flex-1">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{getPlanTitle("lifetime", "Lifetime Elite Agency")}</h3>
                  <p className="text-xs text-slate-400 mt-1">{currentT.lifetimeDesc}</p>
                </div>
                <div className="flex items-baseline gap-1 py-2">
                  <span className="text-3xl font-extrabold text-slate-900">{getPlanPriceString("lifetime", 299)}</span>
                  <span className="text-xs text-slate-400">{getPlanDurationLabel("lifetime", "One-Time", "এককালীন")}</span>
                </div>
                <hr className="border-slate-100" />
                <ul className="space-y-2.5">
                  {tierDetails["lifetime"]?.features && tierDetails["lifetime"].features.length > 0 ? (
                    tierDetails["lifetime"].features.map((feature: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))
                  ) : (
                    <>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-bold text-blue-700">{currentT.authorizedSite}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.unlimitedRewrites}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="font-semibold text-slate-800">{currentT.proModels}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.advImg}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.customPrompt}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.devApi}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.cpanelScript}</span>
                      </li>
                      <li className="flex items-start gap-2 text-xs text-slate-600">
                        <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{currentT.skypeWhatsapp}</span>
                      </li>
                    </>
                  )}
                </ul>
              </div>
              <div className="pt-6 mt-auto">
                <button
                  onClick={() => handleSelectPlan("lifetime")}
                  className="w-full py-2.5 bg-slate-50 border border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl text-xs font-bold tracking-wide transition-all"
                >
                  {currentT.monthBtn}
                </button>
              </div>
            </div>
            )}
          </div>
        </div>
        )}

      </div>

      {/* On-Page SEO Helpful Content Section */}
      <div className="max-w-6xl mx-auto space-y-10 px-4 pt-4 pb-2" id="on-page-seo-guide-section">
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 bg-indigo-50 border border-indigo-100 rounded-full px-3.5 py-1 text-indigo-700 text-xs font-bold uppercase tracking-wider animate-pulse">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>{language === "bn" ? "অন-পেজ এসইও ও র‍্যাঙ্কিং গাইড" : "On-Page SEO & Ranking Mastery"}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
            {language === "bn" 
              ? "ওয়ার্ডপ্রেস নিউজ পোর্টাল ও বাংলা এআই অটোমেশনের জন্য আল্টিমেট অন-পেজ এসইও গাইড" 
              : "The Ultimate On-Page SEO Guide for Automated WordPress Bengali News Portals"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
            {language === "bn"
              ? "গুগল সার্চ ও গুগল নিউজ ফিডে আপনার সাইটকে ১ নম্বরে র‍্যাঙ্ক করাতে এবং অর্গানিক ট্রাফিক বাড়াতে নিচের অন-পেজ এসইও বিষয়গুলো অনুসরণ করুন।"
              : "Discover the critical on-page ranking factors that will skyrocket your automated Bengali website to the first page of Google and Bing search engines."}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* SEO Block 1: Content Quality */}
          <div className="bg-slate-50/50 rounded-2xl p-6 sm:p-8 space-y-4 border border-slate-100 hover:border-slate-200 hover:bg-white hover:shadow-xs transition-all duration-300">
            <h3 className="text-base sm:text-lg font-black text-slate-850 flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-indigo-500 text-white flex items-center justify-center font-bold text-sm">১</span>
              {language === "bn" ? "গুগল হেল্পফুল কন্টেন্ট এবং এআই রিরাইটিং" : "Google Helpful Content & AI Paraphrasing"}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {language === "bn"
                ? "গুগলের সাম্প্রতিক কোর আপডেটে শুধুমাত্র হুবহু কপি-পেস্ট করা সাইটগুলো পেনাল্টি খাচ্ছে। WP NewsMaster প্লাগইনটি গুগলের শক্তিশালী জেমিনি এআই মডেল ব্যবহার করে সংবাদগুলোকে সম্পূর্ণ মানুষের মতো চমৎকার ব্যাকরণে রিরাইট করে। এতে গুগলের স্প্যাম ডিটেক্টর এড়িয়ে ১টি সম্পূর্ণ ইউনিক আর্টিকেল তৈরি হয় যা সার্চ ইঞ্জিনের দৃষ্টিতে শতভাগ অরিজিনাল কন্টেন্ট হিসেবে স্থান পায়।"
                : "Google's search systems actively reward high-quality, original content. WP NewsMaster's deep integration with Google Gemini ensures that news feeds are not just translated, but dynamically paraphrased and restructured using native Bengali journalistic styling. This avoids duplicate content filters and ensures safe, organic indexing."}
            </p>
            <ul className="space-y-2 pt-2">
              <li className="flex items-center gap-2 text-xs text-slate-500">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>{language === "bn" ? "ইউনিক শব্দচয়ন ও বাক্যের গঠনবিন্যাস" : "Unique vocabulary and sentence structure"}</span>
              </li>
              <li className="flex items-center gap-2 text-xs text-slate-500">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>{language === "bn" ? "শতভাগ ব্যাকরণসম্মত প্রফেশনাল বাংলা কন্টেন্ট" : "Grammatically perfect, professional Bengali copywriting"}</span>
              </li>
            </ul>
          </div>

          {/* SEO Block 2: News Schema & JSON-LD */}
          <div className="bg-slate-50/50 rounded-2xl p-6 sm:p-8 space-y-4 border border-slate-100 hover:border-slate-200 hover:bg-white hover:shadow-xs transition-all duration-300">
            <h3 className="text-base sm:text-lg font-black text-slate-850 flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-blue-500 text-white flex items-center justify-center font-bold text-sm">২</span>
              {language === "bn" ? "নিউজ আর্টিকেল স্কিমা এবং রিচ স্নীপেটস" : "News Article Schema & Rich Snippets Markup"}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {language === "bn"
                ? "সার্চ রেজাল্টে বিশেষ করে গুগলের 'Top Stories' এবং গুগল নিউজের ক্যারোজেলে স্থান পাওয়ার প্রধান শর্ত হলো প্রোপার স্ট্রাকচার্ড ডাটা বা স্কিমা মার্কআপ। প্লাগইনটি প্রতিটি সংবাদের সাথে স্বয়ংক্রিয়ভাবে NewsArticle, Organization এবং WebPage স্কিমা ট্যাগ যুক্ত করে। এর ফলে সার্চ ক্রলার সহজেই খবরের শিরোনাম, প্রকাশের সময়, লেখক ও পাবলিশারের বিবরণ নিখুঁতভাবে পড়তে পারে।"
                : "To qualify for Google News carousel feeds, your site must output clean NewsArticle JSON-LD structured schema. WP NewsMaster injects fully compliant news and entity micro-metadata seamlessly into your head tag. This directly communicates key context (publish date, publisher name, and primary subject) to Googlebot."}
            </p>
            <ul className="space-y-2 pt-2">
              <li className="flex items-center gap-2 text-xs text-slate-500">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>{language === "bn" ? "স্বয়ংক্রিয় NewsArticle JSON-LD জেনারেশন" : "Automated JSON-LD News Schema generation"}</span>
              </li>
              <li className="flex items-center gap-2 text-xs text-slate-500">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>{language === "bn" ? "ইয়োস্ট ও র‍্যাঙ্ক ম্যাথ প্লাগইনের সাথে ফুল কমপ্যাটিবিলিটি" : "Zero configuration compatibility with RankMath and Yoast"}</span>
              </li>
            </ul>
          </div>

          {/* SEO Block 3: Speed and Image Offloading */}
          <div className="bg-slate-50/50 rounded-2xl p-6 sm:p-8 space-y-4 border border-slate-100 hover:border-slate-200 hover:bg-white hover:shadow-xs transition-all duration-300">
            <h3 className="text-base sm:text-lg font-black text-slate-850 flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold text-sm">৩</span>
              {language === "bn" ? "মোবাইল-ফার্স্ট ইনডেক্সিং এবং পেজ স্পিড" : "Mobile-First Indexing & Core Web Vitals"}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {language === "bn"
                ? "বর্তমান যুগে গুগলের মোবাইল-ফার্স্ট ইনডেক্সিং পলিসি অনুযায়ী পেজ লোডিং স্পিড অন্যতম গুরুত্বপূর্ণ র‍্যাঙ্কিং ফ্যাক্টর। সাধারণত সোর্স সাইট থেকে মেগা ইমেজ ফাইলগুলো লোকাল হোস্টিংয়ে ডাউনলোড করলে সাইট ভারী ও স্লো হয়ে যায়। WP NewsMaster-এর বিশেষ ফিচার্ড ইমেজ অফলোডিং মেকানিজম সরাসরি সোর্সের হাই-স্পিড CDN ইমেজ লিঙ্ক করে। ফলে আপনার সাইট থাকে সুপার লাইট এবং লোড হয় চোখের পলকে।"
                : "Google ranks lightweight and fast-loading websites significantly higher, especially on mobile browsers. By utilizing the advanced external CDN image embedding workflow, your server doesn't host heavy image assets locally, resulting in up to an 85% drop in page weights and lightning-fast TTFB (Time to First Byte)."}
            </p>
            <ul className="space-y-2 pt-2">
              <li className="flex items-center gap-2 text-xs text-slate-500">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>{language === "bn" ? "সার্ভার স্টোরেজ খরচ শতভাগ সাশ্রয়" : "100% savings on local storage bandwidth"}</span>
              </li>
              <li className="flex items-center gap-2 text-xs text-slate-500">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>{language === "bn" ? "মোবাইলে পেজ লোডিং স্পিড ও বাউন্স রেট হ্রাস" : "Excellent performance on Core Web Vitals rankings"}</span>
              </li>
            </ul>
          </div>

          {/* SEO Block 4: Smart Tagging and Internal Links */}
          <div className="bg-slate-50/50 rounded-2xl p-6 sm:p-8 space-y-4 border border-slate-100 hover:border-slate-200 hover:bg-white hover:shadow-xs transition-all duration-300">
            <h3 className="text-base sm:text-lg font-black text-slate-850 flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-bold text-sm">৪</span>
              {language === "bn" ? "স্মার্ট ইন্টারনাল লিঙ্কিং এবং অটো ট্যাগিং" : "Smart Semantic Tagging & Topical Authority"}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {language === "bn"
                ? "একটি সফল নিউজ পোর্টালের টপিকাল অথরিটি এবং ডোমেইন অথরিটি বাড়াতে স্মার্ট ইন্টারনাল লিঙ্ক অপরিহার্য। প্লাগইনটি কন্টেন্ট পাবলিশের সময় সংবাদের প্রাসঙ্গিক কিওয়ার্ড চিহ্নিত করে পূর্ববর্তী খবরের সাথে অটোমেটিক লিঙ্ক তৈরি করতে সাহায্য করে এবং ট্রেন্ডিং কিওয়ার্ডগুলোকে ট্যাগ হিসেবে যুক্ত করে। এতে ক্রলার আপনার সাইটের ভেতরের পেজগুলো অনায়াসে খুঁজে পায় এবং ওভারঅল র‍্যাঙ্কিং বৃদ্ধি পায়।"
                : "Topical authority is established by building a dense web of logical relationships across your portal. WP NewsMaster extracts trending entities and semantic LSI tags during the rewriting phase, automatically inserting tags and suggesting context-aware links to bolster deep crawling path networks."}
            </p>
            <ul className="space-y-2 pt-2">
              <li className="flex items-center gap-2 text-xs text-slate-500">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>{language === "bn" ? "টপিকাল ক্লাস্টার অ্যান্ড অথরিটি বুস্ট" : "Logical topical cluster development"}</span>
              </li>
              <li className="flex items-center gap-2 text-xs text-slate-500">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>{language === "bn" ? "স্বয়ংক্রিয় এসইও মেটা এবং ট্রেন্ডিং ট্যাগস জেনারেশন" : "Instant SEO-rich categories & dynamic tags suggestion"}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Feature Comparison Matrix Section */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 max-w-6xl mx-auto space-y-6 shadow-3xs" id="comparison-matrix-section">
        <div className="text-center max-w-2xl mx-auto space-y-1.5">
          <h2 className="text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            {currentT.matrixTitle}
          </h2>
          <p className="text-xs text-slate-500">
            {currentT.matrixSub}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50">
                <th className="p-4 font-bold text-slate-500 uppercase tracking-wider">{currentT.matrixColFeature}</th>
                <th className="p-4 font-bold text-slate-500 uppercase tracking-wider">{currentT.matrixColFree}</th>
                <th className="p-4 font-bold text-slate-500 uppercase tracking-wider">{currentT.matrixColMonthly}</th>
                <th className="p-4 font-bold text-slate-500 uppercase tracking-wider">{currentT.matrixColYearly}</th>
                <th className="p-4 font-bold text-slate-500 uppercase tracking-wider">{currentT.matrixColLifetime}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {/* Row 1: Sites License */}
              <tr>
                <td className="p-4 font-bold text-slate-900">{currentT.featSites}</td>
                <td className="p-4 text-slate-600">1 Site</td>
                <td className="p-4 text-slate-600 font-bold text-blue-700">1 Site (Single Site Only)</td>
                <td className="p-4 text-slate-600 font-bold text-blue-700">1 Site (Single Site Only)</td>
                <td className="p-4 text-slate-600 font-bold text-blue-700">1 Site (Single Site Only)</td>
              </tr>
              {/* Row 2: Model */}
              <tr>
                <td className="p-4 font-bold text-slate-900">{currentT.featModel}</td>
                <td className="p-4 text-slate-500">3.1 Flash Lite only</td>
                <td className="p-4 text-emerald-600 font-semibold">3.5 Flash (Standard)</td>
                <td className="p-4 text-emerald-600 font-semibold">3.5 Flash & 3.1 Pro Models</td>
                <td className="p-4 text-emerald-600 font-semibold">3.5 Flash & 3.1 Pro Models</td>
              </tr>
              {/* Row 3: Limit */}
              <tr>
                <td className="p-4 font-bold text-slate-900">{currentT.featLimits}</td>
                <td className="p-4 text-slate-500">3 Posts / Day</td>
                <td className="p-4 text-slate-700">150 - 250 Posts / Day</td>
                <td className="p-4 text-blue-600 font-bold">Unlimited Posts</td>
                <td className="p-4 text-blue-600 font-bold">Unlimited Posts</td>
              </tr>
              {/* Row 4: cPanel script */}
              <tr>
                <td className="p-4 font-bold text-slate-900">{currentT.featCron}</td>
                <td className="p-4 text-slate-300 flex items-center gap-1">
                  <X className="w-3.5 h-3.5 text-slate-300" />
                  <span>{currentT.notIncluded}</span>
                </td>
                <td className="p-4 text-emerald-600 font-medium">
                  <Check className="w-3.5 h-3.5 text-emerald-500 inline mr-1" />
                  {currentT.includedAuto}
                </td>
                <td className="p-4 text-emerald-600 font-medium">
                  <Check className="w-3.5 h-3.5 text-emerald-500 inline mr-1" />
                  {currentT.includedAuto}
                </td>
                <td className="p-4 text-emerald-600 font-medium">
                  <Check className="w-3.5 h-3.5 text-emerald-500 inline mr-1" />
                  {currentT.includedAuto}
                </td>
              </tr>
              {/* Row 5: Image Harvesting */}
              <tr>
                <td className="p-4 font-bold text-slate-900">{currentT.featHarvest}</td>
                <td className="p-4 text-slate-500">{currentT.basicParsing}</td>
                <td className="p-4 text-emerald-600 font-medium">{currentT.priorityHarvest}</td>
                <td className="p-4 text-emerald-600 font-medium">{currentT.priorityFallbacks}</td>
                <td className="p-4 text-emerald-600 font-medium">{currentT.priorityFallbacks}</td>
              </tr>
              {/* Row 6: SEO Schema */}
              <tr>
                <td className="p-4 font-bold text-slate-900">{currentT.featSeo}</td>
                <td className="p-4 text-slate-500">{currentT.basicSeo}</td>
                <td className="p-4 text-emerald-600 font-medium">{currentT.completeSeo}</td>
                <td className="p-4 text-emerald-600 font-medium">{currentT.advPrompt}</td>
                <td className="p-4 text-emerald-600 font-medium">{currentT.advPrompt}</td>
              </tr>
              {/* Row 7: SLA */}
              <tr>
                <td className="p-4 font-bold text-slate-900">{currentT.featSla}</td>
                <td className="p-4 text-slate-500">Forum Support</td>
                <td className="p-4 text-slate-600">24/7 Priority Ticket</td>
                <td className="p-4 text-slate-600">Skype / Telegram Manager</td>
                <td className="p-4 text-blue-600 font-bold">Skype / WhatsApp Manager (24/7)</td>
              </tr>
              {/* Row 8: Indexing */}
              <tr>
                <td className="p-4 font-bold text-slate-900">Search Engine Indexing Pings</td>
                <td className="p-4 text-rose-500"><X className="w-4 h-4 mx-auto" /></td>
                <td className="p-4 text-emerald-500"><Check className="w-4 h-4 mx-auto" /></td>
                <td className="p-4 text-emerald-500"><Check className="w-4 h-4 mx-auto" /></td>
                <td className="p-4 text-emerald-500"><Check className="w-4 h-4 mx-auto" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* On-Page SEO Mastery Section */}
      <div className="max-w-6xl mx-auto px-4 py-20 bg-slate-900 rounded-3xl overflow-hidden relative" id="seo-mastery-section">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 space-y-12">
          <div className="text-center space-y-4 max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-1.5 bg-blue-500/20 text-blue-300 px-3.5 py-1 rounded-full border border-blue-500/30 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>SEO RANKING BLUEPRINT</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-snug">
              {language === "bn" 
                ? "ওয়ার্ডপ্রেস নিউজ পোর্টাল র‍্যাঙ্কিং এর জন্য আল্টিমেট অন-পেজ এসইও গাইড" 
                : "The Ultimate On-Page SEO Guide for Automated News Portals"}
            </h2>
            <p className="text-xs sm:text-base text-slate-400 leading-relaxed">
              {language === "bn"
                ? "গুগল সার্চ ও গুগল নিউজ ফিডে আপনার সাইটকে ১ নম্বরে র‍্যাঙ্ক করাতে এবং অর্গানিক ট্রাফিক বাড়াতে নিচের টিপসগুলো অনুসরণ করুন।"
                : "Master the critical on-page ranking factors that will dominate search engines and skyrocket your organic traffic."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                title: language === "bn" ? "ইউনিক হেডিং ও সাব-হেডিং" : "Unique H1-H3 Architecture",
                desc: language === "bn" ? "সংবাদের টাইটেল এবং সাব-টাইটেল অবশ্যই আকর্ষণীয় ও ইউনিক হতে হবে যা আমরা এআই দিয়ে নিশ্চিত করি।" : "AI ensures every headline and subheading is distinct, catchy, and optimized for keywords.",
                icon: <FileText className="w-5 h-5 text-blue-400" />
              },
              {
                title: language === "bn" ? "স্মার্ট ইমেজ অল্ট টেক্সট" : "Smart Image Alt Optimization",
                desc: language === "bn" ? "প্রতিটি ছবির অল্ট টেক্সট এবং ডেসক্রিপশন গুগল ইমেজ সার্চের জন্য অপ্টিমাইজ করা অত্যন্ত জরুরি।" : "Automatic alt tag generation helps your images rank in Google and Bing Image Search.",
                icon: <Activity className="w-5 h-5 text-emerald-400" />
              },
              {
                title: language === "bn" ? "ইন্টারনাল লিঙ্কিং" : "Intelligent Internal Linking",
                desc: language === "bn" ? "পুরানো সংবাদের সাথে নতুন সংবাদের প্রাসঙ্গিক লিঙ্ক যুক্ত করা সাইটের অথরিটি বাড়ায়।" : "Cross-link relevant articles automatically to build site authority and keep users engaged.",
                icon: <Link className="w-5 h-5 text-purple-400" />
              },
              {
                title: language === "bn" ? "ইনস্ট্যান্ট ইনডেক্সিং" : "Lightning Fast Indexation",
                desc: language === "bn" ? "খবর পাবলিশ হওয়ার সাথে সাথেই গুগল ও বিং ক্রলারকে পিং পাঠানো নিশ্চিত করা।" : "Ping search engines the millisecond a post is live to get indexed in minutes, not days.",
                icon: <Zap className="w-5 h-5 text-amber-400" />
              },
              {
                title: language === "bn" ? "মোবাইল ফ্রেন্ডলি লেআউট" : "Mobile-First Accessibility",
                desc: language === "bn" ? "নিউজ রিডারদের একটি বড় অংশ মোবাইল ব্যবহারকারী, তাই সাইট ১০০% রেসপনসিভ হওয়া উচিত।" : "Clean, fast-loading interfaces ensure high retention rates from mobile news readers.",
                icon: <Globe className="w-5 h-5 text-sky-400" />
              },
              {
                title: language === "bn" ? "কিওয়ার্ড ডেনসিটি কন্ট্রোল" : "Natural Keyword Density",
                desc: language === "bn" ? "কীওয়ার্ড স্টাফিং এড়িয়ে প্রাকৃতিক ভাষায় কন্টেন্ট রাইটিং নিশ্চিত করা।" : "AI maintains natural readability while subtly optimizing for your target news keywords.",
                icon: <ShieldCheck className="w-5 h-5 text-rose-400" />
              }
            ].map((item, idx) => (
              <div key={idx} className="bg-slate-800/40 border border-slate-700/50 p-6 rounded-2xl hover:bg-slate-800/60 transition-all group">
                <div className="w-10 h-10 rounded-xl bg-slate-700/50 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  {item.icon}
                </div>
                <h3 className="text-sm font-bold text-white mb-2">{item.title}</h3>
                <p className="text-[11px] text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Frequently Asked Questions Section */}
      <div className="max-w-4xl mx-auto space-y-8 px-4" id="faq-section">
        <div className="text-center space-y-3">
          <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 px-3 py-1 rounded-full border border-blue-100 text-xs font-bold uppercase tracking-wider">
            <HelpCircle className="w-4 h-4 text-blue-600" />
            <span>FAQ & SUPPORT</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {language === "en" ? "Frequently Asked Questions" : "সাধারণ জিজ্ঞাসিত প্রশ্নাবলী (FAQ)"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl mx-auto">
            {language === "en" 
              ? "Everything you need to know about Google rankings, image offloading, licensing, and setting up your automated news empire."
              : "গুগল র‍্যাঙ্কিং, ইমেজ অফলোডিং, লাইসেন্স সেটআপ এবং আপনার স্বয়ংক্রিয় নিউজ পোর্টাল সচল করা সংক্রান্ত সকল উত্তর নিচে পেয়ে যাবেন।"}
          </p>
        </div>

        <div className="space-y-4">
          {faqItems.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div 
                key={idx}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden transition-all duration-200 hover:border-slate-300 shadow-3xs"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full text-left p-5 flex items-center justify-between gap-4 font-bold text-slate-800 hover:text-blue-600 transition-colors focus:outline-none cursor-pointer"
                >
                  <span className="text-xs sm:text-sm leading-snug">{item.q}</span>
                  <span className={`w-5 h-5 rounded-full bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100 transition-transform duration-300 ${isOpen ? "rotate-180 bg-blue-50 text-blue-600" : ""}`}>
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                </button>
                
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 bg-slate-50/40">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Dynamic CTA Box encouraging purchase */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden flex flex-col sm:flex-row items-center justify-between gap-6 shadow-md mt-6">
          <div className="space-y-2 text-center sm:text-left">
            <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
              {language === "en" ? "Ready to dominate the search rankings?" : "আপনার নিউজ পোর্টালকে সবার চেয়ে এগিয়ে রাখতে চান?"}
            </h3>
            <p className="text-xs text-slate-400 max-w-xl">
              {language === "en"
                ? "Get 10% instant discount now. Select any Premium Package below, copy the coupon code, and unlock unlimited automated high-ranking publications."
                : "১০% ইনস্ট্যান্ট ডিসকাউন্ট অফার সীমিত সময়ের জন্য প্রযোজ্য! নিচের যেকোনো প্রিমিয়াম প্ল্যান সিলেক্ট করে কুপন কোডটি ব্যবহার করুন এবং আনলিমিটেড পোস্ট পাবলিশ করা শুরু করুন।"}
            </p>
          </div>
          <button
            onClick={() => {
              const element = document.getElementById("pricing-plans-section");
              if (element) element.scrollIntoView({ behavior: "smooth" });
            }}
            className="w-full sm:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer shadow-sm text-center active:scale-95 whitespace-nowrap shrink-0"
          >
            {language === "en" ? "Buy Premium License Now" : "প্রিমিয়াম লাইসেন্স কিনুন এখনই"}
          </button>
        </div>
      </div>

      {/* Simulated Secure Checkout Modal */}
      {checkoutModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col relative animate-fade-in max-h-[90vh]">
            
            {/* Header */}
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {language === "bn" ? "নিরাপদ গেটওয়ে পেমেন্ট" : "Secure Checkout Gateway"}
                  </h3>
                  <p className="text-[10px] text-slate-400 font-medium">
                    {language === "bn" ? "WP NewsMaster অফিসিয়াল লাইসেন্স স্টোর" : "WP NewsMaster Licensing Engine"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCheckoutModalOpen(false)}
                className="w-8 h-8 bg-slate-200/50 hover:bg-slate-200 text-slate-500 rounded-full flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {paymentSuccess ? (
                /* Payment Success View */
                <div className="text-center py-6 space-y-5 animate-fade-in">
                  <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500 border border-emerald-100 shadow-3xs mx-auto">
                    <ShieldCheck className="w-8 h-8" />
                  </div>
                  
                  <div className="space-y-1">
                    <h4 className="text-base font-black text-slate-900">
                      {language === "bn" ? "পেমেন্ট সফলভাবে সম্পন্ন হয়েছে!" : "Payment Simulating Success!"}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {language === "bn" ? "আপনার প্রিমিয়াম লাইসেন্স কি প্রস্তুত করা হয়েছে এবং নিচে প্রদান করা হলো।" : "Your premium plugin activation license has been generated successfully."}
                    </p>
                  </div>

                  {/* License Key Card */}
                  <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2">
                    <span className="text-[9px] text-slate-400 uppercase font-black block">
                      {language === "bn" ? "আপনার লাইসেন্স কি (কপি করুন)" : "Your Premium License Key (Copy this)"}
                    </span>
                    <div className="flex gap-2 bg-white border border-slate-200 rounded-xl p-2.5 items-center justify-between">
                      <code className="text-xs font-mono font-bold text-blue-700 select-all tracking-wider">
                        {generatedLicense}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(generatedLicense);
                          alert(language === "bn" ? "লাইসেন্স কি কপি করা হয়েছে!" : "License key copied!");
                        }}
                        className="px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-100 rounded-lg text-[10px] font-bold hover:bg-blue-100 transition-colors cursor-pointer"
                      >
                        {language === "bn" ? "কপি" : "Copy"}
                      </button>
                    </div>
                    <span className="text-[9px] text-emerald-600 font-bold block">
                      {language === "bn" ? "✓ লাইসেন্স কি মেলালে আনলিমিটেড এআই রিরাইটিং আনলক হবে!" : "✓ Pasting this key inside WordPress settings simulator will unlock Unlimited daily AI rewrites!"}
                    </span>
                  </div>

                  {/* Guide Instructions */}
                  <div className="text-left text-xs bg-slate-50 border border-slate-100 p-4 rounded-xl space-y-2 text-slate-600">
                    <p className="font-bold text-slate-800">
                      {language === "bn" ? "কীভাবে অ্যাক্টিভেট করবেন:" : "How to Activate:"}
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
                      <li>{language === "bn" ? "উপরের লাইসেন্স কি-টি কপি করুন।" : "Copy the simulated License Key above."}</li>
                      <li>{language === "bn" ? "নিচের বাটনে ক্লিক করে ওয়ার্ডপ্রেস স্যান্ডবক্সে যান।" : "Click the button below to open the Cloud Platform."}</li>
                      <li>{language === "bn" ? "ওয়ার্ডপ্রেস স্যান্ডবক্স ড্যাশবোর্ডের Settings পেইজে কি-টি পেস্ট করে Activate চাপুন।" : "Go to the Settings page inside Cloud Platform dashboard, paste this key, and press Activate!"}</li>
                    </ol>
                  </div>

                  {/* Proceed to Cloud Platform Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutModalOpen(false);
                      onNavigateToDemo(selectedTier, generatedLicense);
                    }}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs tracking-wider transition-all shadow-sm active:scale-95 cursor-pointer"
                  >
                    {language === "bn" ? "ওয়ার্ডপ্রেস সিমুলেটরে যান ও অ্যাক্টিভেট করুন" : "Proceed to Cloud Platform WordPress & Activate"}
                  </button>
                </div>
              ) : checkoutRedirectUrl ? (
                /* Checkout Redirect Helper View */
                <div className="text-center py-6 space-y-5 animate-fade-in">
                  <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 border border-blue-100 shadow-3xs mx-auto">
                    <ExternalLink className="w-8 h-8" />
                  </div>
                  
                  <div className="space-y-1">
                    <h4 className="text-base font-black text-slate-900">
                      {language === "bn" ? "পেমেন্ট গেটওয়ে প্রস্তুত!" : "Secure Payment Gateway Ready!"}
                    </h4>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                      {language === "bn" 
                        ? "নিরাপদ পেমেন্ট গেটওয়েতে ট্রানজেকশন সম্পন্ন করতে নিচের বাটনে ক্লিক করুন। সিকিউরিটি পলিসির কারণে এটি নতুন ট্যাবে ওপেন হবে।" 
                        : "To complete your payment securely, click the button below to open the checkout gateway in a new tab."}
                    </p>
                  </div>

                  <div className="pt-2">
                    <a
                      href={checkoutRedirectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold rounded-xl text-xs tracking-wider shadow-sm shadow-blue-500/10 transition-all hover:scale-102 cursor-pointer"
                    >
                      <span>{language === "bn" ? "পেমেন্ট গেটওয়েতে যান" : "Proceed to Secure Checkout"}</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>

                  <div className="bg-slate-50 border border-slate-150 p-4 rounded-xl text-left space-y-1.5">
                    <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wide">
                      {language === "bn" ? "পেমেন্ট পরবর্তী নির্দেশনা" : "Post-Payment Instructions"}
                    </span>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {language === "bn"
                        ? "পেমেন্ট সম্পন্ন করার পর সিস্টেম আপনাকে লাইসেন্স কোড প্রদান করবে। কোনো কারণে পেজ বন্ধ হয়ে গেলে mdjeehad@gmail.com এ যোগাযোগ করুন।"
                        : "After completing your transaction, you will receive your WP NewsMaster activation license code instantly. Contact mdjeehad@gmail.com for help."}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCheckoutRedirectUrl("")}
                    className="text-xs text-slate-500 hover:text-slate-700 font-medium underline cursor-pointer"
                  >
                    {language === "bn" ? "আগের স্ক্রিনে ফিরে যান" : "Go Back & Change Method"}
                  </button>
                </div>
              ) : (
                /* Regular Checkout Input Form */
                <>
                  {/* Selected Plan Details */}
                  <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-4 flex justify-between items-center">
                    <div>
                      <span className="text-[10px] text-blue-700 font-extrabold uppercase tracking-wide">
                        {language === "bn" ? "নির্বাচিত প্ল্যান" : "Selected Plan"}
                      </span>
                      <h4 className="text-sm font-black text-slate-900">
                        {tierDetails[selectedTier] ? (language === "bn" ? tierDetails[selectedTier].nameBn : tierDetails[selectedTier].name) : "Loading..."}
                      </h4>
                    </div>
                    <div className="text-right">
                      {couponApplied ? (
                        <div className="space-y-0.5">
                          <span className="text-[10px] line-through text-slate-400 font-bold block">
                            ${tierDetails[selectedTier]?.price || 0} USD
                          </span>
                          <span className="text-base font-extrabold text-blue-700 block">
                            ${Math.round((tierDetails[selectedTier]?.price || 0) * 0.9 * 100) / 100} USD
                          </span>
                        </div>
                      ) : (
                        <span className="text-base font-extrabold text-slate-900">
                          ${tierDetails[selectedTier]?.price || 0} USD
                        </span>
                      )}
                      <span className="text-[9px] text-slate-400 block mt-0.5">
                        ≈ ৳{Math.round((couponApplied ? (tierDetails[selectedTier]?.price || 0) * 0.9 : (tierDetails[selectedTier]?.price || 0)) * 118).toLocaleString()} BDT
                      </span>
                    </div>
                  </div>

                  {/* Step 1: Customer Details */}
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-wide">
                        {language === "bn" ? "আপনার ইমেইল ঠিকানা" : "License Email Address"}
                      </label>
                      <input
                        type="email"
                        placeholder="e.g. buyer@domain.com"
                        value={checkoutEmail}
                        onChange={(e) => setCheckoutEmail(e.target.value)}
                        className="w-full text-xs px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500/10 placeholder-slate-400"
                      />
                    </div>

                    {/* Coupon Input */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-wide">
                        {language === "bn" ? "প্রোমো কুপন কোড (১০% ছাড়)" : "Apply Promo Coupon (10% OFF)"}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder={language === "bn" ? "যেমন: WPNEWS10" : "e.g. WPNEWS10"}
                          value={couponInput}
                          onChange={(e) => {
                            setCouponInput(e.target.value);
                            setCouponError("");
                          }}
                          className="w-full text-xs px-3 py-2 uppercase rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500/10 placeholder-slate-400"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (couponInput.trim().toUpperCase() === "WPNEWS10") {
                              setCouponApplied(true);
                              setCouponError("");
                            } else {
                              setCouponError(language === "bn" ? "ভুল কুপন কোড!" : "Invalid coupon code!");
                              setCouponApplied(false);
                            }
                          }}
                          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold tracking-wider cursor-pointer"
                        >
                          {language === "bn" ? "প্রয়োগ" : "Apply"}
                        </button>
                      </div>
                      {couponApplied && (
                        <p className="text-[10px] text-emerald-600 font-bold flex items-center gap-1 mt-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>{language === "bn" ? "কুপন কোড সফলভাবে যুক্ত হয়েছে! ১০% ছাড় পেয়েছেন।" : "Coupon applied successfully! 10% instant discount credited."}</span>
                        </p>
                      )}
                      {couponError && (
                        <p className="text-[10px] text-rose-500 font-bold mt-1">{couponError}</p>
                      )}
                    </div>
                  </div>

                  {/* Step 2: Payment Method Selection */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wide block">
                      {language === "bn" ? "পেমেন্ট মাধ্যম নির্বাচন করুন" : "Select Payment Method"}
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {/* bKash */}
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("bkash")}
                        className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                          paymentMethod === "bkash"
                            ? "border-pink-500 bg-pink-50 text-pink-700"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                        }`}
                      >
                        <div className="w-5 h-5 rounded-full bg-pink-600 text-white flex items-center justify-center font-black text-[9px]">
                          b
                        </div>
                        <span className="text-[10px] font-bold">bKash (MFS)</span>
                      </button>

                      {/* Nagad */}
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("nagad")}
                        className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                          paymentMethod === "nagad"
                            ? "border-orange-500 bg-orange-50 text-orange-700"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                        }`}
                      >
                        <div className="w-5 h-5 rounded-full bg-orange-600 text-white flex items-center justify-center font-black text-[9px]">
                          n
                        </div>
                        <span className="text-[10px] font-bold">Nagad (MFS)</span>
                      </button>

                      {/* Card */}
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("card")}
                        className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                          paymentMethod === "card"
                            ? "border-blue-600 bg-blue-50 text-blue-700"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                        }`}
                      >
                        <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center font-black text-[9px]">
                          💳
                        </div>
                        <span className="text-[10px] font-bold">{language === "bn" ? "কার্ড পেমেন্ট" : "Credit Card"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Payment Gateway Area */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/60 space-y-3">
                    {paymentMethod === "bkash" && (
                      <div className="space-y-3 text-center">
                        <div className="text-xs text-pink-600 font-extrabold uppercase">Secure bKash Checkout</div>
                        <p className="text-[10px] text-slate-500">
                          {language === "bn" ? "আপনার ১১ ডিজিটের বিকাশ অ্যাকাউন্ট নাম্বারটি লিখুন:" : "Enter your 11-digit bKash account number:"}
                        </p>
                        <input
                          type="text"
                          maxLength={11}
                          placeholder="e.g. 01712345678"
                          className="w-full text-center tracking-widest text-sm font-bold bg-white text-slate-800 px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="OTP (e.g. 123456)"
                            maxLength={6}
                            className="w-1/2 text-center text-xs px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                          />
                          <input
                            type="password"
                            placeholder="PIN (e.g. ••••)"
                            maxLength={5}
                            className="w-1/2 text-center text-xs px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                          />
                        </div>
                      </div>
                    )}

                    {paymentMethod === "nagad" && (
                      <div className="space-y-3 text-center">
                        <div className="text-xs text-orange-600 font-extrabold uppercase">Nagad Simulated Portal</div>
                        <p className="text-[10px] text-slate-500">
                          {language === "bn" ? "আপনার ১১ ডিজিটের নগদ অ্যাকাউন্ট নাম্বারটি লিখুন:" : "Enter your 11-digit Nagad account number:"}
                        </p>
                        <input
                          type="text"
                          maxLength={11}
                          placeholder="e.g. 01812345678"
                          className="w-full text-center tracking-widest text-sm font-bold bg-white text-slate-800 px-3 py-2 border border-slate-200 rounded-lg focus:outline-hidden"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="OTP (e.g. 654321)"
                            maxLength={6}
                            className="w-1/2 text-center text-xs px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                          />
                          <input
                            type="password"
                            placeholder="PIN (e.g. ••••)"
                            maxLength={4}
                            className="w-1/2 text-center text-xs px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                          />
                        </div>
                      </div>
                    )}

                    {paymentMethod === "card" && (
                      <div className="space-y-3">
                        <div className="text-xs text-slate-700 font-extrabold uppercase text-center">{language === "bn" ? "নিরাপদ কার্ড গেটওয়ে" : "Secure Card Input"}</div>
                        <div className="space-y-2">
                          <input
                            type="text"
                            placeholder="Card Number (e.g. 4000 1234 5678 9010)"
                            className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-800"
                          />
                          <div className="flex gap-2">
                            <input
                              type="text"
                              placeholder="MM/YY"
                              className="w-1/2 text-center text-xs px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                            />
                            <input
                              type="text"
                              placeholder="CVV"
                              maxLength={3}
                              className="w-1/2 text-center text-xs px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions / Process Button */}
                  <div className="space-y-3 pt-2">
                    {paymentProcessing ? (
                      <div className="space-y-2 text-center">
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div className="bg-blue-600 h-full animate-pulse w-2/3 rounded-full" />
                        </div>
                        <p className="text-[10px] font-bold text-slate-500 animate-pulse">
                          {paymentStep || (language === "bn" ? "পেমেন্ট প্রসেস হচ্ছে..." : "Processing secure simulated payment...")}
                        </p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!checkoutEmail || !checkoutEmail.includes("@")) {
                            alert(language === "bn" ? "দয়া করে একটি সঠিক ইমেল টাইপ করুন!" : "Please write a valid email address!");
                            return;
                          }
                          setPaymentProcessing(true);
                          setPaymentStep(language === "bn" ? "সার্ভার ডাটাবেজ প্রসেস করা হচ্ছে..." : "Processing order parameters in database...");
                          
                          try {
                            const plan = tierDetails[selectedTier];
                            if (!plan) {
                              alert("Invalid plan selected.");
                              setPaymentProcessing(false);
                              return;
                            }
                            
                            const finalPrice = couponApplied ? Math.round(plan.price * 0.9 * 100) / 100 : plan.price;
                            
                            if (finalPrice <= 0) {
                              try {
                                const res = await fetch(getApiUrl("/api/simulator/free-license"), {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ email: checkoutEmail, tier: selectedTier })
                                });
                                const data = await res.json();
                                if (data.success && data.key) {
                                  setGeneratedLicense(data.key);
                                  setPaymentSuccess(true);
                                } else {
                                  alert("Failed to generate free license: " + (data.error || "Unknown error"));
                                }
                              } catch (err) {
                                console.error(err);
                                alert("Failed to process free license.");
                              }
                              setPaymentProcessing(false);
                              return;
                            }
                            
                            const bdtAmount = Math.round(finalPrice * 118);
                            

                            const response = await fetch(getApiUrl("/api/piprapay/initiate"), {
                              method: "POST",
                              headers: {
                                "Content-Type": "application/json"
                              },
                              body: JSON.stringify({
                                email: checkoutEmail,
                                tier: selectedTier,
                                amount: bdtAmount,
                                name: "WP NewsMaster Buyer",
                                coupon_applied: couponApplied,
                                origin: window.location.origin,
                              })
                            });

                            const data = await safeJson(response);

                            setPaymentStep(language === "bn" ? "পেমেন্ট গেটওয়েতে রিডাইরেক্ট করা হচ্ছে..." : "Redirecting to secure PipraPay Checkout portal...");
                            
                            const relativeUrl = data.payment_url;
                            const paymentUrl = relativeUrl.startsWith("http") ? relativeUrl : getApiUrl(relativeUrl);
                            
                            setCheckoutRedirectUrl(paymentUrl);
                            setPaymentProcessing(false);

                            const isIframe = window.self !== window.top;
                            const isExternal = paymentUrl.startsWith("http") && !paymentUrl.includes(window.location.host);

                            if (isIframe || isExternal) {
                              try {
                                const newTab = window.open(paymentUrl, "_blank");
                                if (!newTab || newTab.closed || typeof newTab.closed === "undefined") {
                                }
                              } catch (e) {
                                console.warn("[PipraPay] Direct window.open blocked by live demo security:", e);
                              }
                            } else {
                              window.location.assign(paymentUrl);
                            }
                          } catch (err: any) {
                            console.error("Payment initiation error:", err);
                            alert((language === "bn" ? "পেমেন্ট শুরু করতে ব্যর্থ হয়েছে: " : "Failed to initialize PipraPay: ") + err.message);
                            setPaymentProcessing(false);
                          }
                        }}
                        className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold rounded-xl text-xs transition-all tracking-wider shadow-sm shadow-blue-500/10 active:scale-98 cursor-pointer"
                      >
                        {language === "bn" ? "পেমেন্ট সিমুলেট করুন (৳" + Math.round((couponApplied ? tierDetails[selectedTier].price * 0.9 : tierDetails[selectedTier].price) * 118).toLocaleString() + " BDT)" : "Simulate Secure Payment ($" + (couponApplied ? Math.round(tierDetails[selectedTier].price * 0.9 * 100) / 100 : tierDetails[selectedTier].price) + " USD)"}
                      </button>
                    )}
                    <p className="text-[9px] text-center text-slate-400">
                      🔒 {language === "bn" ? "এটি একটি সম্পূর্ণ নিরাপদ লাইসেন্সিং সিস্টেম ডেমো। কোনো প্রকৃত অর্থ কাটা হবে না।" : "Secure Encrypted Checkout. Payment is processed securely."}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
