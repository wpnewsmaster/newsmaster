import React, { useState } from "react";
import { 
  BookOpen, Download, KeyRound, Sparkles, Sliders, CheckCircle2, 
  HelpCircle, MessageCircle, RefreshCw, AlertCircle, ShieldCheck, 
  Layers, Image, ChevronDown, ChevronUp, ExternalLink
} from "lucide-react";
import { motion } from "motion/react";

interface FAQItem {
  questionEn: string;
  questionBn: string;
  answerEn: string;
  answerBn: string;
}

export function UserGuidePage({ language }: { language: "en" | "bn" }) {
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  const steps = [
    {
      titleEn: "1. Plugin Installation",
      titleBn: "১. প্লাগইন ইনস্টলেশন প্রক্রিয়া",
      descEn: "Download the compiled plugin ZIP archive from our developer dashboard, log in to your WordPress Admin Area, navigate to Plugins > Add New > Upload Plugin, select the ZIP file, and click 'Activate'.",
      descBn: "আমাদের ডেভেলপার ড্যাশবোর্ড থেকে কম্পাইলকৃত প্লাগইন ZIP ফাইলটি ডাউনলোড করুন। আপনার ওয়ার্ডপ্রেস অ্যাডমিন প্যানেলে প্রবেশ করে Plugins > Add New > Upload Plugin-এ গিয়ে ফাইলটি আপলোড করে অ্যাক্টিভেট (Activate) করুন।",
      icon: <Download className="w-5 h-5 text-blue-600" />
    },
    {
      titleEn: "2. Connect Gemini API",
      titleBn: "২. জেমিনি এপিআই সংযোগ",
      descEn: "Obtain a free Gemini API key from Google AI Studio, paste it into the 'Gemini API Token' input under the plugin settings, and click Save. This authenticates your automated rewriting pipeline.",
      descBn: "গুগল এআই স্টুডিও (Google AI Studio) থেকে একটি ফ্রি জেমিনি এপিআই কি (API Key) সংগ্রহ করুন। প্লাগইন সেটিংসের 'Gemini API Token' বক্সে এটি পেস্ট করে সেভ করুন। এটি আপনার অটোমেটিক কন্টেন্ট রাইটিং সিস্টেম চালু করবে।",
      icon: <KeyRound className="w-5 h-5 text-indigo-600" />
    },
    {
      titleEn: "3. Choose Category Mapping",
      titleBn: "৩. সঠিক ক্যাটাগরি ম্যাপিং",
      descEn: "To prevent news from publishing in wrong categories (which reduces site trust), configure existing categories. Gemini will strictly evaluate and map parsed feed articles to your exact WP categories.",
      descBn: "ভুল ক্যাটাগরিতে নিউজ পাবলিশ হওয়া ঠেকাতে এবং ওয়েবসাইটের ট্রাস্ট বজায় রাখতে আপনার এক্সিস্টিং ক্যাটাগরি সেটিংস নিশ্চিত করুন। জেমিনি স্বয়ংক্রিয়ভাবে ফিল্টার করে সঠিক ক্যাটাগরিতেই নিউজ ম্যাপ করবে।",
      icon: <Layers className="w-5 h-5 text-emerald-600" />
    },
    {
      titleEn: "4. Trigger Automation / Cron",
      titleBn: "৪. অটোমেশন ও ক্রন সচল করা",
      descEn: "Configure RSS feed URLs, specify maximum posts per cycle, and set the interval. The plugin runs in the background using WP-Cron, fetching, rewriting, and index-pinging automatically.",
      descBn: "আরএসএস ফিড লিংক যুক্ত করুন, প্রতি সাইকেলে সর্বোচ্চ পোস্টের সংখ্যা নির্ধারণ করুন এবং ক্রন সেট করুন। প্লাগইনটি ব্যাকগ্রাউন্ডে নিয়মিত আরএসএস ফিড রিরাইট করে পাবলিশ ও ইনডেক্সিং রিকোয়েস্ট পাঠাবে।",
      icon: <Sliders className="w-5 h-5 text-amber-600" />
    }
  ];

  const features = [
    {
      nameEn: "AI Writing Tone & Styles",
      nameBn: "এআই রাইটিং টোন ও স্টাইল",
      descEn: "Adapt content perfectly using 4 pre-designed writing personas: Standard Report, In-Depth Editorial, Short Bulletins, or Creative Headline Style.",
      descBn: "৪টি প্রি-ডিজাইনড লেখার টোন বেছে নিন: স্ট্যান্ডার্ড রিপোর্ট, ইন-ডেপ্থ সম্পাদকীয়, আকর্ষণীয় বুলেটিন বা ক্রিয়েটিভ হেডলাইন স্টাইল।",
      icon: <Sparkles className="w-4 h-4 text-purple-600" />
    },
    {
      nameEn: "Unique Layout Formats",
      nameBn: "অনন্য লেআউট ফরম্যাট",
      descEn: "Control post structuring using multiple layouts including Bullet Key Takeaways, Q&A Explainer, Timeline, and Editorial Quotes.",
      descBn: "মাল্টিপল লেআউট ফরম্যাট যেমন বোল্ড কি হাইলাইটস, প্রশ্নোত্তর ব্যাখ্যামূলক ডিরেক্টরি, ধারাবাহিক টাইমলাইন বা রিচ কোটস এডিটর ব্যবহার করুন।",
      icon: <Layers className="w-4 h-4 text-blue-600" />
    },
    {
      nameEn: "Image & Media Prioritization",
      nameBn: "মিডিয়া ও ইমেজ অগ্রাধিকার",
      descEn: "Sorts RSS articles to prioritize real image posts first. If missing, it auto-scrapes OG metadata images or matches beautiful topic-relevant Bengali news cover images.",
      descBn: "ছবিসহ নিউজকে আগে পাবলিশ করার জন্য সর্টিং করে। ইমেজ না থাকলে মূল সাইটের og:image স্ক্র্যাপ করে অথবা রিলেভেন্ট বাংলা থিম কভার যুক্ত করে দেয়।",
      icon: <Image className="w-4 h-4 text-emerald-600" />
    },
    {
      nameEn: "Instant Indexing Engine",
      nameBn: "ইনস্ট্যান্ট সার্চ ইনডেক্সিং",
      descEn: "Pings Google Indexing API and IndexNow Protocol instantly upon publishing. Generates a valid Google News XML sitemap at /news-sitemap.xml automatically.",
      descBn: "নিউজ পাবলিশ হওয়া মাত্র গুগল ইনডেক্সিং এপিআই এবং ইনডেক্সনাও-এ রিকোয়েস্ট পাঠায় ও নিউজ এক্সএমএল সাইটম্যাপ জেনারেট করে ইনডেক্সিং ফাস্ট করে।",
      icon: <ExternalLink className="w-4 h-4 text-rose-600" />
    }
  ];

  const faqs: FAQItem[] = [
    {
      questionEn: "Why is correct category selection so critical for news sites?",
      questionBn: "নিউজ সাইটের জন্য সঠিক ক্যাটাগরি সিলেকশন কেন এত গুরুত্বপূর্ণ?",
      answerEn: "Publishing news in incorrect categories (e.g., sports news appearing in business) confuses readers and damages search engine authority, leading to loss of organic rank and audience trust. Our plugin passes your website's exact category names into Gemini, forcing the AI to strictly classify articles within your real categories.",
      answerBn: "ভুল ক্যাটাগরিতে নিউজ প্রকাশিত হলে (যেমন খেলার খবর ব্যবসা ক্যাটাগরিতে) রিডাররা বিভ্রান্ত হয় এবং সার্চ ইঞ্জিনের অথরিটি নষ্ট হয়, ফলে সাইটের ট্রাস্ট ও অর্গানিক র‍্যাংক কমে যায়। আমাদের প্লাগইন জেমিনিকে আপনার সাইটের আসল ক্যাটাগরি লিস্ট পাঠিয়ে দেয়, যাতে এআই শুধুমাত্র আপনার নির্দিষ্ট করা ক্যাটাগরিতেই কন্টেন্ট পাবলিশ করতে বাধ্য হয়।"
    },
    {
      questionEn: "How does the plugin prioritize news with high-quality images?",
      questionBn: "প্লাগইনটি কীভাবে ছবিযুক্ত খবরগুলোকে অগ্রাধিকার দিয়ে থাকে?",
      answerEn: "The system fetches a larger pool of RSS articles (up to 25 items) and runs an internal sorting algorithm that identifies and pushes articles containing real source/og:image metadata to the top of the queue. This ensures visual-rich news is published first, while text-only or sourceless entries are deprioritized.",
      answerBn: "প্লাগইনটি আরএসএস ফিড থেকে একসাথে ২৫টি পর্যন্ত খবর নিয়ে প্রথমে সেগুলোকে অ্যানালাইসিস করে। যে খবরগুলোতে সোর্স ইমেজ বা ভালো রেজ্যুলেশনের মিডিয়া ফাইল থাকে, সেগুলোকে সর্টিং অ্যালগরিদমের মাধ্যমে তালিকার শীর্ষে নিয়ে আসে এবং আগে পাবলিশ করে। ছবি ছাড়া বা সোর্সহীন খবরগুলোকে নিচে নামিয়ে দেওয়া হয়।"
    },
    {
      questionEn: "Why do Google indexation and rankings take time, and how do we solve this?",
      questionBn: "গুগল ইনডেক্সিং হতে কেন সময় নেয় এবং প্লাগইনটি কীভাবে এটি দ্রুত করে?",
      answerEn: "Standard WordPress feeds rely on slow, passive search engine crawls which can take days. Our premium setup integrates the Google Indexing API and IndexNow protocol. The millisecond a post is published, the plugin directly pings Google and Bing to request instant crawl bots, bringing indexation time down to under 15 minutes.",
      answerBn: "সাধারণত গুগল বা অন্যান্য সার্চ ইঞ্জিন প্যাসিভ ক্রলিং এর ওপর নির্ভর করে যা অনেক সময় কয়েকদিন পর্যন্ত নিতে পারে। আমাদের প্রিমিয়াম সেটআপে গুগল ইনডেক্সিং এপিআই এবং ইনডেক্সনাও প্রোটোকল সরাসরি যুক্ত করা আছে। ফলে পোস্ট পাবলিশ হওয়া মাত্র কয়েক মিলি-সেকেন্ডে গুগল ও বিং-কে নোটিফাই করা হয় এবং ১৫ মিনিটের মধ্যে ইনডেক্স হয়ে যায়।"
    },
    {
      questionEn: "How can I verify if my automated news processes are working correctly?",
      questionBn: "আমার নিউজ অটোমেশন ঠিকঠাক কাজ করছে কিনা তা কীভাবে নিশ্চিত করব?",
      answerEn: "You can fully verify operations by inspecting the 'Logs' tab in the WordPress admin dashboard, which records feed connections, API response statuses, duplication warnings, and metadata outputs in real-time. You can also view simulated results live in our Development Sandbox workspace.",
      answerBn: "আপনার ওয়ার্ডপ্রেস ড্যাশবোর্ডের 'Logs' ট্যাবে গিয়ে আপনি পুরো প্রসেস রিয়েল-টাইমে দেখতে পাবেন। সেখানে আরএসএস কানেকশন, এপিআই রেসপন্স কোড, ডুপ্লিকেট চেকিং এবং মেটাডাটা প্রসেসের পুঙ্খানুপুঙ্খ রেকর্ড থাকে। এছাড়া আমাদের ইন্টারেক্টিভ স্যান্ডবক্স ড্যাশবোর্ডে লাইভ সিমুলেশন দেখতে পারেন।"
    },
    {
      questionEn: "How do I upgrade from the Free Trial to a Premium Package?",
      questionBn: "আমি কীভাবে ফ্রি ট্রায়াল থেকে প্রিমিয়াম প্যাকেজে আপগ্রেড করতে পারি?",
      answerEn: "While the Free Trial allows 3 rewrites per 24 hours with a standard model, our Premium Packages offer up to 20 articles per run, 5-minute cron triggers, custom tones, advanced layouts, and full instant indexing features. Go to the pricing section on our main page, purchase a plan, copy your license key, paste it into the plugin dashboard under 'License Key' field, and click Activate.",
      answerBn: "ফ্রি ট্রায়ালে ২৪ ঘণ্টায় মাত্র ৩টি নিউজ স্ট্যান্ডার্ড মডেলে রিরাইট করা যায়। প্রিমিয়াম প্যাকেজ নিলে প্রতি সাইকেলে ২০টি পোস্ট, ৫ মিনিট পর পর অটো-ক্রন, কাস্টম রাইটিং টোন, লেআউট ফরম্যাট এবং কমপ্লিট ইনস্ট্যান্ট ইনডেক্সিং এপিআই ফিচার সচল হবে। আমাদের ল্যান্ডিং পেজে গিয়ে আপনার পছন্দমতো প্যাকেজ কিনে লাইসেন্স কি-টি প্লাগইন ড্যাশবোর্ডের 'License Key' বক্সে বসিয়ে অ্যাক্টিভেট করুন।"
    }
  ];

  return (
    <div className="bg-slate-50 min-h-screen pb-16">
      {/* Title Header */}
      <div className="bg-white border-b border-slate-200 py-10">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest block mb-2">
            {language === "bn" ? "অফিসিয়াল ডকুমেন্টেশন ও গাইড" : "Official Documentation & Setup Guide"}
          </span>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight sm:text-4xl">
            {language === "bn" ? "ইউজার গাইড এবং বেস্ট প্র্যাকটিস ম্যানুয়াল" : "User Guide & Best Practices Manual"}
          </h1>
          <p className="mt-4 text-base text-slate-500 max-w-2xl mx-auto leading-relaxed">
            {language === "bn" 
              ? "ওয়ার্ডপ্রেস প্লাগইন ইনস্টলেশন, জেমিনি এপিআই সংযোগ, প্রপার ক্যাটাগরি সিলেকশন, গুগল ইনডেক্সিং বুস্টিং এবং প্রিমিয়াম আপগ্রেড সহ সকল তথ্য বিস্তারিত জানুন।" 
              : "Learn how to successfully install, configure API keys, map categories correctly, accelerate Google indexation, and upgrade your news site performance effortlessly."}
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 mt-12 grid grid-cols-1 gap-10">
        
        {/* Quick Start Steps */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm">
          <div className="flex items-center gap-2 mb-6 border-b border-slate-100 pb-4">
            <BookOpen className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900">
              {language === "bn" ? "ধাপ-ভিত্তিক কুইক স্টার্ট গাইড" : "Step-by-Step Quick Start Setup"}
            </h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {steps.map((step, idx) => (
              <div key={idx} className="p-5 rounded-xl bg-slate-50 border border-slate-200/60 flex gap-4">
                <div className="w-10 h-10 bg-white rounded-lg border border-slate-200 shrink-0 flex items-center justify-center shadow-xs">
                  {step.icon}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 mb-1">
                    {language === "bn" ? step.titleBn : step.titleEn}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {language === "bn" ? step.descBn : step.descEn}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Feature Explainer */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm">
          <div className="flex items-center gap-2 mb-6 border-b border-slate-100 pb-4">
            <Layers className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">
              {language === "bn" ? "প্রো-ফিচারসমূহ কীভাবে কাজ করে ও ব্যবহারের নিয়ম" : "How Core Features Work & Best Practice Suggestions"}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {features.map((feat, idx) => (
              <div key={idx} className="border border-slate-100 p-5 rounded-xl hover:bg-slate-50/50 transition-all">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 bg-indigo-50 rounded-md flex items-center justify-center shrink-0">
                    {feat.icon}
                  </div>
                  <h3 className="text-sm font-bold text-slate-800">
                    {language === "bn" ? feat.nameBn : feat.nameEn}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {language === "bn" ? feat.descBn : feat.descEn}
                </p>
                <div className="mt-3 text-[10px] text-blue-600 font-bold uppercase tracking-wider flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                  <span>{language === "bn" ? "সঠিক ব্যবহারের পরামর্শ" : "Best Practice Suggested"}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Dynamic Verification Section */}
        <section className="bg-gradient-to-br from-slate-900 to-blue-950 text-white rounded-2xl p-6 md:p-8 shadow-md">
          <div className="flex items-center gap-2 mb-4 border-b border-white/10 pb-4">
            <ShieldCheck className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-bold">
              {language === "bn" ? "পোস্ট ও ইনডেক্সিং ভেরিফিকেশন করার গাইড" : "How to Verify Post Processing & Indexing Performance"}
            </h2>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed mb-6">
            {language === "bn" 
              ? "আপনার সাইটে নিউজ রিরাইটিং এবং পাবলিশিং শতভাগ সচল রয়েছে কিনা এবং গুগল এটি সঠিকভাবে রিড করছে কিনা তা নিশ্চিত করতে নিচের ৩টি পদ্ধতি অনুসরণ করুন:"
              : "To ensure your Bengali news site's automatic pipeline is working smoothly and Google indexing is fully optimized, check these three verification steps:"}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs text-slate-300">
            <div className="bg-white/5 border border-white/10 p-4 rounded-xl">
              <strong className="text-white block mb-1">
                {language === "bn" ? "১. অ্যাডমিন লগ চেক করুন" : "1. Inspect WP Logs"}
              </strong>
              {language === "bn" 
                ? "ওয়ার্ডপ্রেস ড্যাশবোর্ড থেকে AI News Publisher > Logs স্ক্রিনে গিয়ে ক্রন রান, এপিআই রেসপন্স ও সোর্সিং সফল হয়েছে কিনা পরীক্ষা করুন।" 
                : "Open the plugin menu, click 'Logs' to see real-time chron records of successful API rewrites and any blocked duplicate link checks."}
            </div>
            <div className="bg-white/5 border border-white/10 p-4 rounded-xl">
              <strong className="text-white block mb-1">
                {language === "bn" ? "২. নিউজ সাইটম্যাপ যাচাই" : "2. Verify /news-sitemap.xml"}
              </strong>
              {language === "bn" 
                ? "আপনার ব্রাউজারে ডোমেইনের শেষে /news-sitemap.xml লিখে প্রবেশ করুন। পাবলিশ হওয়া শেষ খবরগুলো সেখানে সঠিক ট্যাগসহ ম্যাপ হয়েছে কিনা নিশ্চিত হোন।" 
                : "Navigate to yourdomain.com/news-sitemap.xml in a new tab. Verify newly posted drafts or published articles list correctly there."}
            </div>
            <div className="bg-white/5 border border-white/10 p-4 rounded-xl">
              <strong className="text-white block mb-1">
                {language === "bn" ? "৩. ইনডেক্সিং রিকোয়েস্ট রিপোর্ট" : "3. GSC Indexing Console"}
              </strong>
              {language === "bn" 
                ? "গুগল সার্চ কনসোলে সাইটম্যাপটি সাবমিট করুন। প্লাগইনটি প্রতি পাবলিশে গুগল ইনডেক্সিং এপিআই-তে ইনস্ট্যান্ট পিং পাঠাবে যা আপনার সার্চ কনসোলে দৃশ্যমান হবে।" 
                : "Submit the news sitemap in Google Search Console. View API ping requests count in GSC console to track immediate bot crawling progress."}
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm">
          <div className="flex items-center gap-2 mb-6 border-b border-slate-100 pb-4">
            <HelpCircle className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900">
              {language === "bn" ? "সচরাচর জিজ্ঞাসিত প্রশ্ন ও সমাধান (FAQ)" : "Frequently Asked Questions & Answers"}
            </h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => {
              const isOpen = activeFaq === idx;
              return (
                <div key={idx} className="border border-slate-200 rounded-xl overflow-hidden">
                  <button
                    onClick={() => setActiveFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 bg-slate-50 hover:bg-slate-100/75 text-left flex justify-between items-center transition-all"
                  >
                    <span className="text-sm font-bold text-slate-800">
                      {language === "bn" ? faq.questionBn : faq.questionEn}
                    </span>
                    {isOpen ? <ChevronUp className="w-4 h-4 text-slate-500 shrink-0 ml-3" /> : <ChevronDown className="w-4 h-4 text-slate-500 shrink-0 ml-3" />}
                  </button>
                  {isOpen && (
                    <div className="px-5 py-4 bg-white border-t border-slate-200/80 text-xs text-slate-600 leading-relaxed">
                      {language === "bn" ? faq.answerBn : faq.answerEn}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Live Support Widget */}
        <section className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-6 md:p-8 shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-emerald-500 rounded-xl flex items-center justify-center text-white shrink-0 shadow-md shadow-emerald-500/20">
              <MessageCircle className="w-6 h-6 fill-current" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {language === "bn" ? "লাইভ কাস্টমার সাপোর্ট (হোয়াটসঅ্যাপ)" : "Direct Live Customer Support via WhatsApp"}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed mt-1">
                {language === "bn" 
                  ? "ইনস্টলেশন করতে সমস্যা হচ্ছে বা কোড আপডেট করতে পরামর্শ দরকার? যেকোনো প্রয়োজনে আমাদের ডেডিকেটেড সাপোর্ট লাইনে সরাসরি হোয়াটসঅ্যাপে নক দিন।" 
                  : "Experiencing setup problems or need advice on configuring Google API keys? Directly message or call our support specialists instantly."}
              </p>
              <span className="inline-block mt-2 font-mono text-xs text-blue-700 font-bold bg-blue-100/70 px-2 py-1 rounded">
                +8801600294494
              </span>
            </div>
          </div>
          <a
            href="https://wa.me/8801600294494"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full md:w-auto px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-600/10 flex items-center justify-center gap-2 tracking-wide transition-all cursor-pointer whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0 fill-current" />
            <span>{language === "bn" ? "হোয়াটসঅ্যাপে সরাসরি যোগাযোগ করুন" : "Chat on WhatsApp"}</span>
          </a>
        </section>

      </div>
    </div>
  );
}
