import React, { useState, useEffect } from "react";
import { CheckoutModal } from "./CheckoutModal";
import { SimulatorService } from "../lib/simulator-service";
import { Plan } from "../types";
import { auth, db } from "../lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { collection, getDocs } from "firebase/firestore";
import { motion } from "motion/react";
import { Check, X, ShieldAlert, Sparkles, HelpCircle, ArrowRight, Star, Zap, Coins, Lock, Image, BadgePercent, ShieldCheck, Activity, Copy, CheckCircle2, Globe, Link, ExternalLink, Database, Shield, FileText, Eye } from "lucide-react";
import { getApiUrl, safeJson } from "../lib/api-helper";
import { CustomerUser } from "../lib/auth-service";

interface LandingPageProps {
  onNavigateToDemo: (planPreset?: string, generatedLicense?: string) => void;
  language: "en" | "bn";
  user: CustomerUser | null;
  onLoginSuccess: (user: CustomerUser) => void;
  onOpenDashboard: () => void;
}

export function LandingPage({ onNavigateToDemo, language, user, onLoginSuccess, onOpenDashboard }: LandingPageProps) {
  const t = {
      en: {
        heroTitle: "Smarter News, Paraphrased and Published",
        heroSub: "Autonomously 24/7",
        heroDesc: "Connect Google News feeds, rewrite articles with Gemini AI in perfect language, and publish directly on your self-hosted WordPress site. No human intervention needed.",
        whyTitle: "Why WP NewsMaster AI is a Game-Changer",
        whySub: "Discover why professional news portal owners trust WP NewsMaster to save huge costs, run safe automated sites, and dominate search engine results.",
        benefit1Title: "Save Huge Hosting Storage & Costs",
        benefit1Desc: "No need to upload massive images onto your server! WP NewsMaster offloads cover/featured images by directly parsing and linking them from reliable CDNs, saving thousands of GBs.",
        benefit2Title: "Unbelievable Page Load Speeds",
        benefit2Desc: "By avoiding bulky local image uploads, your WordPress site's page size is reduced by up to 85%. Pages load almost instantly, boosting SEO and user retention.",
        benefit3Title: "Multi-Language Capability",
        benefit3Desc: "Not just Bengali! WP NewsMaster AI supports multiple languages, allowing you to run international news portals with fluent, high-quality paraphrasing across global markets.",
        benefit4Title: "Human-Like Quality AI Rewriting",
        benefit4Desc: "No robotic spinning! Gemini AI rewrites and paraphrases news into elegant, fluent language with proper journalistic grammar and structural flow.",
        trustTitle: "Trusted by Modern Publishers",
        securePayments: "Secure Payments",
        adminVerified: "Admin Verified",
        uptime: "24/7 Automation",
      },
      bn: {
        heroTitle: "স্মার্ট সংবাদ, প্যারাফ্রেজ এবং পাবলিশ করুন",
        heroSub: "স্বয়ংক্রিয়ভাবে ২৪/৭/৩৬৫",
        heroDesc: "গুগল নিউজ ফিড যুক্ত করুন, জেমিনি এআই দিয়ে নির্ভুল ও মানসম্মত ভাষায় রিরাইট করুন এবং সরাসরি আপনার ওয়ার্ডপ্রেস সাইটে স্বয়ংক্রিয়ভাবে প্রকাশ করুন। কোনো মানুষের হাতের স্পর্শ ছাড়াই!",
        whyTitle: "কেন আপনার সাইটের জন্য WP NewsMaster AI প্রয়োজন?",
        whySub: "জানুন কেন পেশাদার নিউজ পোর্টাল মালিকরা বিপুল অর্থ সাশ্রয় করতে, সুরক্ষিতভাবে অটোমেটেড সাইট চালাতে এবং গুগল সার্চের শীর্ষে থাকতে WP NewsMaster-এর ওপর আস্থা রাখেন।",
        benefit1Title: "বিশাল হোস্টিং স্টোরেজ ও খরচ সাশ্রয়",
        benefit1Desc: "আপনার সার্ভারে কোনো ভারী ইমেজ আপলোড করার ঝামেলা নেই! সোর্স সাইট বা হাই-স্পিড CDN থেকে সরাসরি ইমেজ লিঙ্ক করায় আপনার হোস্টিং খরচ নেমে আসে শূন্যের কোঠায়।",
        benefit2Title: "সুপার-ফাস্ট পেজ লোডিং স্পিড",
        benefit2Desc: "লোকাল সার্ভারে ইমেজ আপলোড না করার কারণে পেজ সাইজ ৮৫% পর্যন্ত কমে যায়। এর ফলে পেজগুলো বিদ্যুৎ গতিতে লোড হয় এবং বাউন্স রেট দূর করে।",
        benefit3Title: "মাল্টি-ল্যাঙ্গুয়েজ সাপোর্ট",
        benefit3Desc: "শুধু বাংলা নয়! WP NewsMaster AI একাধিক ভাষা সমর্থন করে, যা আপনাকে আন্তর্জাতিক নিউজ পোর্টালগুলো অত্যন্ত মানসম্মত প্যারাফ্রেজিংসহ পরিচালনা করতে সাহায্য করবে।",
        benefit4Title: "মানসম্মত ও নির্ভুল এআই রিরাইট",
        benefit4Desc: "কোনো রোবোটিক অনুবাদ নয়! জেমিনি এআই সংবাদগুলোকে চমৎকার পেশাদার সাংবাদিকতাসুলভ ব্যাকরণ, আকর্ষণীয় শিরোনাম এবং সুবিন্যস্ত প্যারাগ্রাফে রিরাইট করে।",
        trustTitle: "আধুনিক পাবলিশারদের বিশ্বস্ত সঙ্গী",
        securePayments: "নিরাপদ পেমেন্ট",
        adminVerified: "অ্যাডমিন ভেরিফাইড",
        uptime: "২৪/৭ অটোমেশন",
      }
  };

  const currentT = t[language] || t.en;

  const [plans, setPlans] = useState<Plan[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);

  useEffect(() => {
    const loadPlans = async () => {
      try {
        const fetchedPlans = await SimulatorService.getPlans() as Plan[];
        // Only show enabled plans
        setPlans(fetchedPlans.filter(p => p.enabled !== false).sort((a, b) => (a.order || 0) - (b.order || 0)));
      } catch (err) {
        console.error("Failed to load plans:", err);
      } finally {
        setLoadingPlans(false);
      }
    };
    loadPlans();
  }, []);

  // ROI Calculator states
  const [articlesPerDay, setArticlesPerDay] = useState(10);
  const [costPerArticle, setCostPerArticle] = useState(150); // in BDT

  // Checkout modal states
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<string>("3mon");

  const handleSelectPlan = (planId: string) => {
    setSelectedTier(planId);
    setCheckoutModalOpen(true);
  };

  return (
    <div className="space-y-16 pb-20 pt-4" id="saas-landing-page">
      
      {/* Hero Section */}
      <div className="text-center max-w-4xl mx-auto space-y-6 px-4">
        <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-100 rounded-full px-3.5 py-1 text-blue-700 text-xs font-bold uppercase tracking-wider animate-pulse">
          <Sparkles className="w-3.5 h-3.5" />
          <span>v1.0.6 Premium Edition</span>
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

        <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => onNavigateToDemo()}
            className="w-full sm:w-auto px-8 py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-sm font-black shadow-xl shadow-slate-900/10 flex items-center justify-center gap-2 group transition-all active:scale-95"
          >
            <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
            <span>Open AI Platform</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </button>
          <button
            onClick={() => {
              const el = document.getElementById("pricing-plans-section");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            }}
            className="w-full sm:w-auto px-8 py-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 hover:border-slate-300 rounded-2xl text-sm font-black shadow-sm flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            <span>View Pricing</span>
          </button>
          <button
            onClick={() => {
              // Set guest session directly and navigate to workspace
              onNavigateToDemo("guest");
            }}
            className="w-full sm:w-auto px-8 py-4 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-100 rounded-2xl text-sm font-black shadow-sm flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            <Eye className="w-4 h-4" />
            <span>Explore Guest Demo</span>
          </button>
        </div>

        {/* Trust Elements */}
        <div className="pt-12 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto opacity-60">
          <div className="flex items-center justify-center gap-2 grayscale hover:grayscale-0 transition-all">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{currentT.securePayments}</span>
          </div>
          <div className="flex items-center justify-center gap-2 grayscale hover:grayscale-0 transition-all">
            <Shield className="w-5 h-5 text-blue-600" />
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{currentT.adminVerified}</span>
          </div>
          <div className="flex items-center justify-center gap-2 grayscale hover:grayscale-0 transition-all">
            <Activity className="w-5 h-5 text-amber-600" />
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{currentT.uptime}</span>
          </div>
          <div className="flex items-center justify-center gap-2 grayscale hover:grayscale-0 transition-all">
            <Globe className="w-5 h-5 text-purple-600" />
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Global Coverage</span>
          </div>
        </div>
      </div>

      {/* ROI Calculator Section */}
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
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-6 space-y-6">
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs font-bold text-slate-700">
                  <span>{language === "bn" ? "প্রতিদিন প্রকাশিত খবরের সংখ্যা" : "Daily News Articles"}</span>
                  <span className="bg-slate-100 px-2 py-1 rounded-lg">
                    {articlesPerDay} {language === "bn" ? "টি" : ""}
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={articlesPerDay}
                  onChange={(e) => setArticlesPerDay(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs font-bold text-slate-700">
                  <span>{language === "bn" ? "প্রতি সংবাদের খরচ (টাকা)" : "Cost per Article (BDT)"}</span>
                  <span className="bg-slate-100 px-2 py-1 rounded-lg">৳{costPerArticle}</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="500"
                  step="10"
                  value={costPerArticle}
                  onChange={(e) => setCostPerArticle(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>
            </div>

            <div className="md:col-span-6 bg-slate-900 text-white rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden">
              <div className="space-y-4">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {language === "bn" ? "আর্থিক তুলনামূলক বিবরণী" : "Financial Comparison"}
                </div>
                
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">{language === "bn" ? "ম্যানুয়াল রাইটার খরচ (প্রতি বছর):" : "Human Writer Cost (Yearly):"}</span>
                  <span className="font-extrabold text-rose-400 text-sm">
                    ৳{Math.round(articlesPerDay * costPerArticle * 365).toLocaleString()}
                  </span>
                </div>

                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">{language === "bn" ? "WP NewsMaster (প্রতি বছর):" : "WP NewsMaster (Yearly):"}</span>
                  <span className="font-extrabold text-blue-400 text-sm">৳14,160</span>
                </div>

                <hr className="border-slate-800" />

                <div className="bg-slate-800/50 border border-slate-700/30 rounded-xl p-3">
                  <div className="text-[10px] text-emerald-400 uppercase font-black tracking-wider flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{language === "bn" ? "আপনার বার্ষিক মোট সাশ্রয়" : "Annual Savings"}</span>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-emerald-400 tracking-tight">
                    ৳{Math.round(Math.max(0, articlesPerDay * costPerArticle * 365 - 14160)).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="pt-4">
                <button
                  onClick={() => {
                    const el = document.getElementById("pricing-plans-section");
                    if (el) el.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition-all"
                >
                  {language === "bn" ? "প্রিমিয়াম লাইসেন্স কিনে সাশ্রয় করুন" : "Lock In These Savings Now"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Benefits Bento Grid */}
      <div className="max-w-6xl mx-auto space-y-10 px-4">
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {currentT.whyTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
            {currentT.whySub}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { title: currentT.benefit1Title, desc: currentT.benefit1Desc, icon: <Database className="w-5 h-5" />, color: "bg-blue-50 text-blue-600" },
            { title: currentT.benefit2Title, desc: currentT.benefit2Desc, icon: <Zap className="w-5 h-5" />, color: "bg-amber-50 text-amber-600" },
            { title: currentT.benefit3Title, desc: currentT.benefit3Desc, icon: <Globe className="w-5 h-5" />, color: "bg-emerald-50 text-emerald-600" },
            { title: currentT.benefit4Title, desc: currentT.benefit4Desc, icon: <Sparkles className="w-5 h-5" />, color: "bg-purple-50 text-purple-600" },
          ].map((benefit, idx) => (
            <div key={idx} className="bg-white border border-slate-200/80 rounded-[2rem] p-8 hover:shadow-xl hover:-translate-y-1 transition-all group">
              <div className={`w-12 h-12 rounded-2xl ${benefit.color} flex items-center justify-center mb-6 group-hover:rotate-12 transition-transform shadow-sm`}>
                {benefit.icon}
              </div>
              <h3 className="text-base font-black text-slate-900 tracking-tight mb-3">
                {benefit.title}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed font-medium">
                {benefit.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Testimonials Section */}
      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="bg-slate-50 border border-slate-200/60 rounded-[3rem] p-10 md:p-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 bg-white px-3 py-1 rounded-full border border-slate-200 shadow-sm">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-600">Top Rated SaaS</span>
              </div>
              <h2 className="text-3xl font-black text-slate-900 tracking-tight leading-tight">
                {language === "bn" ? "নিউজ পোর্টাল মালিকদের প্রথম পছন্দ" : "Loved by News Portal Owners"}
              </h2>
              <p className="text-slate-600 text-sm font-medium leading-relaxed">
                {language === "bn" 
                  ? "সারা বিশ্বের শত শত নিউজ পোর্টাল মালিক এখন WP NewsMaster AI ব্যবহার করে তাদের ব্যবসা পরিচালনা করছেন।" 
                  : "Hundreds of publishers worldwide rely on WP NewsMaster AI to automate their news cycle and scale their audience."}
              </p>
              <div className="flex gap-4">
                <div className="flex -space-x-2">
                  {[1,2,3,4].map(i => (
                    <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-500">
                      U{i}
                    </div>
                  ))}
                </div>
                <div className="text-[10px] font-bold text-slate-400 mt-2">
                  +500 Active Users
                </div>
              </div>
            </div>
            <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-xl relative">
              <div className="absolute -top-4 -left-4 w-10 h-10 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20">
                <FileText className="w-5 h-5 text-white" />
              </div>
              <p className="text-slate-800 font-bold italic leading-relaxed mb-6">
                "WP NewsMaster has completely changed how I run my Bengali news site. I save about 40,000 BDT every month on writers, and the AI content quality is surprisingly good!"
              </p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-slate-100 rounded-xl" />
                <div>
                  <div className="text-sm font-black text-slate-900">Ariful Islam</div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase">CEO, Dhaka News 24</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* AI Workflow Steps */}
      <div className="max-w-6xl mx-auto px-4 py-16 bg-slate-900 rounded-[3rem] text-white">
        <div className="text-center space-y-4 mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {language === "bn" ? "কিভাবে WP NewsMaster কাজ করে?" : "How It Works"}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {[
            { step: "01", title: language === "bn" ? "ফিড সংযুক্ত করুন" : "Connect Feeds", icon: <Globe className="w-6 h-6" />, color: "bg-blue-600" },
            { step: "02", title: language === "bn" ? "AI প্রসেসিং" : "AI Processing", icon: <Sparkles className="w-6 h-6" />, color: "bg-purple-600" },
            { step: "03", title: language === "bn" ? "ইমেজ ও এসইও" : "Image & SEO", icon: <Activity className="w-6 h-6" />, color: "bg-emerald-600" },
            { step: "04", title: language === "bn" ? "অটো পাবলিশ" : "Auto Publish", icon: <CheckCircle2 className="w-6 h-6" />, color: "bg-amber-600" },
          ].map((item, idx) => (
            <div key={idx} className="relative bg-slate-800/50 p-6 rounded-2xl border border-slate-700/50 group">
              <div className={`w-12 h-12 ${item.color} text-white rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                {item.icon}
              </div>
              <div className="absolute top-6 right-6 text-3xl font-black text-white/5 italic">
                {item.step}
              </div>
              <h3 className="text-base font-bold mb-2">{item.title}</h3>
            </div>
          ))}
        </div>
      </div>

      {/* FAQ Section */}
      <div className="max-w-4xl mx-auto px-4 py-10" id="faq-section">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Frequently Asked Questions</h2>
          <p className="text-sm text-slate-500 font-medium mt-2">Everything you need to know about WP NewsMaster AI</p>
        </div>
        
        <div className="space-y-4">
          {[
            { q: "Is the AI content SEO friendly?", a: "Yes, Gemini AI generates high-quality, non-plagiarized content that follows journalistic standards, helping you rank better on search engines." },
            { q: "How many websites can I use?", a: "Each license key is valid for one WordPress domain. You can purchase multiple licenses for multiple sites." },
            { q: "Do I need a high-end server?", a: "No! Since we offload images to CDNs, your server load remains extremely low even with high traffic." },
            { q: "Can I try it for free?", a: "Yes! We offer a one-time free trial per domain so you can test the power of our automation before committing." }
          ].map((item, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-6 transition-all hover:border-blue-200">
              <h3 className="text-sm font-black text-slate-900 mb-2 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-blue-500" />
                {item.q}
              </h3>
              <p className="text-xs text-slate-500 font-medium leading-relaxed ml-6">{item.a}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Pricing Section */}
      <div className="py-20 bg-slate-50/50" id="pricing-plans-section">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-black text-slate-900 tracking-tight sm:text-4xl uppercase">
              Choose Your Plan
            </h2>
            <p className="mt-4 text-lg text-slate-600 font-medium max-w-2xl mx-auto">
              Unlock the full power of WP NewsMaster with our simple, transparent pricing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 items-stretch">
            {loadingPlans ? (
              <div className="col-span-full py-20 flex flex-col items-center justify-center space-y-4">
                <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">Loading Pricing Plans...</p>
              </div>
            ) : plans.length === 0 ? (
              <div className="col-span-full py-20 text-center text-slate-400 italic">
                No active pricing plans found.
              </div>
            ) : (
              plans.map((plan) => (
                <div 
                  key={plan.id}
                  className={`bg-white border rounded-[2rem] p-8 shadow-sm flex flex-col relative overflow-hidden transition-all hover:shadow-xl hover:-translate-y-1 group ${
                    plan.recommended 
                      ? 'border-blue-500 ring-8 ring-blue-500/5' 
                      : 'border-slate-200/80 hover:border-slate-300'
                  }`}
                >
                  {plan.recommended && (
                    <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] font-black px-4 py-2 rounded-bl-2xl uppercase tracking-widest z-10 shadow-lg">
                      {plan.badge || "Best Value"}
                    </div>
                  )}
                  
                  <div className="flex-1 flex flex-col">
                    <div className="mb-8">
                      <h3 className="text-xl font-black text-slate-900 tracking-tight group-hover:text-blue-600 transition-colors">
                        {language === "bn" && plan.nameBn ? plan.nameBn : plan.name}
                      </h3>
                      <div className="mt-4 flex items-baseline gap-1">
                        <span className="text-4xl font-black text-slate-900 tracking-tighter">৳{plan.price.toLocaleString()}</span>
                        <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">/ {plan.duration}</span>
                      </div>
                    </div>

                    <hr className="border-slate-100 mb-8" />

                    <ul className="space-y-4 mb-8">
                      {plan.features.map((feature, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-sm text-slate-600 font-semibold leading-tight">
                          <div className="mt-0.5 p-0.5 bg-emerald-50 rounded-full">
                            <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          </div>
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    onClick={() => handleSelectPlan(plan.id)}
                    className={`w-full py-4 rounded-2xl font-black text-sm uppercase tracking-widest transition-all active:scale-[0.98] shadow-lg ${
                      plan.recommended 
                        ? 'bg-blue-600 text-white shadow-blue-500/25 hover:bg-blue-700 hover:shadow-blue-500/40' 
                        : 'bg-slate-900 text-white shadow-slate-900/10 hover:bg-slate-800'
                    }`}
                  >
                    Select Plan
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Checkout Modal */}
      <CheckoutModal
        isOpen={checkoutModalOpen}
        onClose={() => setCheckoutModalOpen(false)}
        selectedTierId={selectedTier}
        language={language}
        user={user}
        onSuccess={(email, license) => {
          setCheckoutModalOpen(false);
          onOpenDashboard();
        }}
      />
    </div>
  );
}
