import React from "react";
import { ShieldCheck, Cpu, Layers, Award, Sparkles, CheckCircle2 } from "lucide-react";
import jeehadAvatar from "../assets/images/jeehad_avatar_1782592292327.jpg";

interface AboutPageProps {
  language: "en" | "bn";
}

export function AboutPage({ language }: AboutPageProps) {
  const t = {
    en: {
      title: "About Wp NewsMaster",
      subtitle: "The Next-Generation Automated News Paraphrasing & Auto-Publishing Suite",
      description: "Wp NewsMaster is engineered to revolutionize digital publishing for Bengali media outlets. By leveraging advanced artificial intelligence, this solution autonomously crawls RSS feeds, translates/paraphrases articles into high-quality standard Bengali, and publishes optimized posts directly to self-hosted WordPress sites.",
      whyChooseUs: "Why Choose Wp NewsMaster?",
      sectionTitle1: "Pristine Paraphrasing",
      sectionDesc1: "No literal or robotic translations. Our customized Gemini-tuned prompts generate highly natural, readable, and elegant standard Bengali prose.",
      sectionTitle2: "Autopilot Efficiency",
      sectionDesc2: "Runs quietly in the background 24/7/365 using high-precision cPanel cron triggers. Fully autonomous content pipeline from source to publication.",
      sectionTitle3: "SEO-Ready Output",
      sectionDesc3: "Automatically crafts optimized titles, tags, RankMath/Yoast-compatible meta tags, and generates instant sitemap pings for lightning-fast search indexing.",
      stackTitle: "Our Technology Stack",
      stackDesc: "Built on enterprise-grade OOP PHP architecture and compliant with WordPress VIP coding standards.",
      teamTitle: "Our Team & Craftsmanship",
      teamDesc: "Wp NewsMaster is crafted and maintained by top-tier solution architects specializing in AI integration, SEO optimization, and high-performance WordPress systems.",
      authorName: "Md Ziarul Islam Jeehad",
      authorRole: "Full Stack Digital Solution Expert",
      authorTagline: "Committed to delivering rock-solid digital solutions with flawless code design and robust architectures."
    },
    bn: {
      title: "Wp NewsMaster সম্পর্কে",
      subtitle: "নেক্সট-জেনারেশন অটোমেটেড নিউজ প্যারাফ্রেজিং এবং ওয়ার্ডপ্রেস অটো-পাবলিশিং স্যুট",
      description: "Wp NewsMaster মূলত বাংলা নিউজ পোর্টালগুলোর জন্য তৈরি একটি স্বয়ংক্রিয় এআই সিস্টেম। এই সমাধানটি স্বয়ংক্রিয়ভাবে বিভিন্ন আরএসএস সোর্স থেকে সংবাদ সংগ্রহ করে, জেমিনি এআই-এর মাধ্যমে নির্ভুল ও সাবলীল বাংলা ভাষায় রিরাইট করে এবং সরাসরি আপনার ওয়ার্ডপ্রেস সাইটে প্রকাশ করে। কোনো মানুষের সাহায্য ছাড়াই!",
      whyChooseUs: "কেন Wp NewsMaster বেছে নেবেন?",
      sectionTitle1: "নির্ভুল ও সাবলীল অনুবাদ",
      sectionDesc1: "কোনো আক্ষরিক বা রোবোটিক অনুবাদ নয়। আমাদের কাস্টমাইজড জেমিনি প্রম্পট অত্যন্ত সাবলীল, প্রাঞ্জল এবং চমৎকার বাংলা ভাষার সংবাদ তৈরি করে।",
      sectionTitle2: "২৪/৭ সম্পূর্ণ স্বয়ংক্রিয়",
      sectionDesc2: "সিপ্যানেল ক্রন জব ট্রিগারের মাধ্যমে ব্যাকগ্রাউন্ডে দিন-রাত ২৪ ঘণ্টা কাজ করে। নিউজ সোর্স রিডিং থেকে পাবলিশিং পর্যন্ত পুরো প্রক্রিয়া সম্পূর্ণ অটোমেটেড।",
      sectionTitle3: "এসইও ফ্রেন্ডলি পাবলিশিং",
      sectionDesc3: "স্বয়ংক্রিয়ভাবে গুগল এসইও উপযোগী টাইটেল, ট্যাগ, মেটা ডেসক্রিপশন জেনারেট করে এবং দ্রুত গুগল ইনডেক্সিংয়ের জন্য ইনস্ট্যান্ট পিং সুবিধা প্রদান করে।",
      stackTitle: "আমাদের টেকনোলজি স্ট্যাক",
      stackDesc: "এন্টারপ্রাইজ-গ্রেড ওওপি (OOP) পিএইচপি আর্কিটেকচার এবং ওয়ার্ডপ্রেস ভিআইপি কোডিং স্ট্যান্ডার্ড অনুসরণ করে সম্পূর্ণ নিরাপদ কোডে তৈরি।",
      teamTitle: "আমাদের লক্ষ্য ও কারিগর",
      teamDesc: "Wp NewsMaster তৈরি করেছেন এবং দেখভাল করছেন এমন অভিজ্ঞ ইঞ্জিনিয়াররা যারা এআই ইন্টিগ্রেশন এবং হাই-পারফরম্যান্স ওয়ার্ডপ্রেস ডেভেলপমেন্টে পারদর্শী।",
      authorName: "মোঃ জিয়ারুল ইসলাম জিহাদ",
      authorRole: "ফুল স্ট্যাক ডিজিটাল সলিউশন এক্সপার্ট",
      authorTagline: "ফ্ললেস কোড ডিজাইন এবং শক্তিশালী সফটওয়্যার আর্কিটেকচারের মাধ্যমে সেরা ডিজিটাল সলিউশন প্রদানে প্রতিশ্রুতিবদ্ধ।"
    }
  };

  const currentT = t[language] || t.en;

  return (
    <div className="max-w-5xl mx-auto px-4 py-12 space-y-16" id="about-page-container">
      {/* Hero Header */}
      <div className="text-center space-y-4 max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-100 rounded-full px-3.5 py-1 text-blue-700 text-xs font-bold uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          <span>ABOUT US</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
          {currentT.title}
        </h1>
        <p className="text-sm sm:text-base font-semibold text-blue-600">
          {currentT.subtitle}
        </p>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-2">
          {currentT.description}
        </p>
      </div>

      {/* Why Choose Us */}
      <div className="space-y-8">
        <div className="text-center">
          <h2 className="text-xl font-bold text-slate-900 tracking-tight uppercase">
            {currentT.whyChooseUs}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-3xs hover:shadow-sm transition-all space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">{currentT.sectionTitle1}</h3>
            <p className="text-xs text-slate-500 leading-relaxed">{currentT.sectionDesc1}</p>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-3xs hover:shadow-sm transition-all space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">{currentT.sectionTitle2}</h3>
            <p className="text-xs text-slate-500 leading-relaxed">{currentT.sectionDesc2}</p>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-3xs hover:shadow-sm transition-all space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">{currentT.sectionTitle3}</h3>
            <p className="text-xs text-slate-500 leading-relaxed">{currentT.sectionDesc3}</p>
          </div>
        </div>
      </div>

      {/* Technology Stack Card */}
      <div className="bg-slate-900 text-white rounded-3xl p-8 shadow-md flex flex-col md:flex-row items-center justify-between gap-8 overflow-hidden relative">
        <div className="absolute -right-12 -bottom-12 w-48 h-48 bg-blue-600/10 rounded-full blur-2xl" />
        <div className="space-y-4 max-w-xl">
          <h2 className="text-lg font-extrabold tracking-wider text-blue-400 uppercase">
            {currentT.stackTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {currentT.stackDesc}
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {["PHP 8.2+", "WordPress OOP", "Gemini Pro", "RankMath/Yoast API", "XML Sitemaps", "cPanel Cron Engine"].map((item) => (
              <span key={item} className="bg-slate-800 text-[10px] font-mono px-2.5 py-1 rounded-md border border-slate-700/50">
                {item}
              </span>
            ))}
          </div>
        </div>
        <div className="shrink-0 bg-slate-800 border border-slate-700 rounded-2xl p-6 flex items-center justify-center gap-4">
          <Award className="w-10 h-10 text-amber-500" />
          <div>
            <div className="text-xs font-bold">100% Clean Code</div>
            <div className="text-[10px] text-slate-400">Zero Security Exploits</div>
          </div>
        </div>
      </div>

      {/* Author Profile */}
      <div className="border border-slate-200 bg-white rounded-3xl p-8 shadow-xs max-w-3xl mx-auto space-y-6">
        <div className="text-center space-y-1.5">
          <h2 className="text-lg font-extrabold text-slate-900 uppercase">
            {currentT.teamTitle}
          </h2>
          <p className="text-xs text-slate-500">
            {currentT.teamDesc}
          </p>
        </div>

        <hr className="border-slate-100" />

        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-blue-600/20 shadow-md shadow-blue-500/10 shrink-0">
            <img 
              src={jeehadAvatar} 
              alt="Md Ziarul Islam Jeehad" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="space-y-2 text-center sm:text-left flex-1">
            <div>
              <h3 className="text-base font-bold text-slate-900">{currentT.authorName}</h3>
              <p className="text-xs text-blue-600 font-semibold">{currentT.authorRole}</p>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed italic">
              "{currentT.authorTagline}"
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
