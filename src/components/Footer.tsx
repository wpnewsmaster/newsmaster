import React, { useState } from "react";
import { Sparkles, ShieldCheck, Mail, Phone, ExternalLink, Scale, Check, Printer, X, FileText, Landmark } from "lucide-react";
import { BUILD_INFO } from "../version";

interface FooterProps {
  language: "en" | "bn";
  onNavigatePage: (page: "home" | "about" | "contact" | "guide" | "sandbox") => void;
  externalDocId?: string | null;
  onSelectDoc?: (docId: string | null) => void;
}

interface LegalDoc {
  id: string;
  titleEn: string;
  titleBn: string;
  icon: React.ReactNode;
  contentEn: string[];
  contentBn: string[];
}

export function Footer({ language, onNavigatePage, externalDocId, onSelectDoc }: FooterProps) {
  const [localDocId, setLocalDocId] = useState<string | null>(null);

  const selectedDocId = externalDocId !== undefined ? externalDocId : localDocId;
  const setSelectedDocId = (id: string | null) => {
    if (onSelectDoc) {
      onSelectDoc(id);
    } else {
      setLocalDocId(id);
    }
  };

  const legalDocs: LegalDoc[] = [
    {
      id: "privacy",
      titleEn: "Privacy Policy",
      titleBn: "প্রাইভেসি পলিসি",
      icon: <ShieldCheck className="w-5 h-5 text-indigo-600" />,
      contentEn: [
        "1. Information Collection: We value your privacy. Wp NewsMaster does not collect or transmit any personal data from your WordPress site or RSS feeds to external servers, except the RSS URLs you explicitly specify to the Google Gemini API proxy for paraphrasing.",
        "2. API Authentication: Your Google Gemini API key is securely saved in your local WordPress database using secure encryption and standard option salts. It is never shared, sold, or distributed to third parties.",
        "3. Cookies & Local Storage: Our landing portal and sandbox application use local browser storage purely to remember your UI configurations, active sessions, and promo countdown states.",
        "4. Policy Updates: Any changes to this policy will be posted on this page. For inquiries or questions regarding privacy protocols, contact realtimebd24@gmail.com."
      ],
      contentBn: [
        "১. তথ্য সংগ্রহ: আমরা আপনার গোপনীয়তাকে সর্বোচ্চ গুরুত্ব দিই। আপনার ওয়ার্ডপ্রেস সাইট বা আরএসএস ফিড থেকে কোনো ব্যক্তিগত তথ্য আমাদের সার্ভারে সংরক্ষিত হয় না। প্লাগইনটি শুধু আপনার নির্দেশিত ফিড সোর্স গুগলের অফিসিয়াল এআই এপিআইতে পাঠায় রিরাইট করার জন্য।",
        "২. এপিআই নিরাপত্তা: আপনার গুগল জেমিনি এপিআই কি ওয়ার্ডপ্রেস ডাটাবেজে অত্যন্ত নিরাপদে এবং এনক্রিপ্ট করা অবস্থায় সংরক্ষিত থাকে। এটি কোনো তৃতীয় পক্ষের সাথে শেয়ার বা বিক্রি করা হয় না।",
        "৩. কুকিজ ও লোকাল স্টোরেজ: আমাদের পোর্টাল এবং স্যান্ডবক্স অ্যাপ্লিকেশন শুধুমাত্র আপনার ইউজার সেটিংস ও কুপন কাউন্টডাউন টাইমার সেশন ট্র্যাক করতে ব্রাউজারের লোকাল স্টোরেজ ব্যবহার করে।",
        "৪. পলিসি আপডেট: এই নীতিমালায় যেকোনো পরিবর্তন আনা হলে তা সরাসরি এই পেজে আপডেট করা হবে। যেকোনো বিষয়ে জানতে মেইল করুন: realtimebd24@gmail.com"
      ]
    },
    {
      id: "terms",
      titleEn: "Terms of Service",
      titleBn: "টার্মস অফ সার্ভিস",
      icon: <Scale className="w-5 h-5 text-indigo-600" />,
      contentEn: [
        "1. License Grant: By purchasing or activating a Wp NewsMaster license key, you are granted a non-exclusive, non-transferable right to use the plugin on the number of sites specified in your purchase plan.",
        "2. Acceptable Use: Automated content generation must comply with Google Search Helpful Content policies. You must not use this plugin to generate spam, malicious material, or violate copyright laws without appropriate legally cited source anchors.",
        "3. Service Limitation: We do not guarantee Google Search ranking positions as SEO depends on several off-page and technical variables. The plugin is provided 'as is' with 100% commitment to standard performance updates.",
        "4. Contact Support: If you violate these terms, your license key may be suspended immediately. For legal compliance inquiries, contact us at realtimebd24@gmail.com."
      ],
      contentBn: [
        "১. লাইসেন্স অনুমোদন: Wp NewsMaster লাইসেন্স কেনার পর আপনি আপনার প্ল্যান অনুযায়ী নির্দিষ্ট সংখ্যক ওয়ার্ডপ্রেস ওয়েবসাইটে আমাদের প্লাগইনটি ব্যবহারের একক ও অ-হস্তান্তরযোগ্য অধিকার লাভ করবেন।",
        "২. যথাযথ ব্যবহার: আমাদের প্লাগইন দিয়ে স্বয়ংক্রিয় কন্টেন্ট জেনারেশন অবশ্যই গুগলের 'হেল্পফুল কন্টেন্ট' পলিসি মেনে হতে হবে। কোনো কপিরাইট লঙ্ঘন বা স্প্যাম ছড়ানোর কাজে এই প্লাগইন ব্যবহার করা যাবে না এবং মূল সংবাদের সোর্স অ্যাঙ্কর সবসময় যুক্ত রাখতে হবে।",
        "৩. সেবার সীমাবদ্ধতা: গুগল সার্চে যেকোনো স্থান অর্জনের বিষয়টি সম্পূর্ণ সার্চ ক্রলারের অ্যালগরিদমের উপর নির্ভরশীল। আমরা প্লাগইনের শতভাগ বাতিঘর পারফরম্যান্স আপডেট নিশ্চিত করলেও র‍্যাঙ্কিংয়ের কোনো পরম গ্যারান্টি দিই না।",
        "৪. যোগাযোগ: নিয়মাবলী লঙ্ঘন করলে যেকোনো মুহূর্তে লাইসেন্স বাতিল হতে পারে। আইনি পরামর্শের জন্য যোগাযোগ করুন: realtimebd24@gmail.com"
      ]
    },
    {
      id: "refund",
      titleEn: "7-Day Money-Back Guarantee Policy",
      titleBn: "৭ দিনের রিফান্ড পলিসি",
      icon: <Landmark className="w-5 h-5 text-indigo-600" />,
      contentEn: [
        "1. No-Questions-Asked Guarantee: We are fully confident in our plugin. If you decide that Wp NewsMaster does not meet your business needs, you can claim a 100% full refund within 3 days of your purchase.",
        "2. Activation Constraint: Refunds are available only if the purchased license key has never been activated. Once the license has been activated even once, the purchase becomes non-refundable.",
        "3. Easy Refund Request: To initiate a refund request, simply write an email to realtimebd24@gmail.com with your Order ID. No complicated forms or sales pitches.",
        "5. Fair Play: Refund policies are designed to protect genuine buyers. Repetitive purchases and refund cycles by the same customer are subject to restriction."
      ],
      contentBn: [
        "১. কোনো প্রশ্ন ছাড়াই রিফান্ড: আমরা প্লাগইনের গুণগত মান নিয়ে আত্মবিশ্বাসী। প্লাগইন ক্রয়ের প্রথম ৭ দিনের মধ্যে আপনার যদি মনে হয় এটি আপনার সাইটের জন্য উপযুক্ত নয়, তবে আপনি ১০০% রিফান্ড দাবি করতে পারবেন।",
        "২. লাইসেন্স অ্যাক্টিভেশন শর্ত: রিফান্ড শুধুমাত্র তখনই প্রযোজ্য হবে যদি লাইসেন্স কি-টি কোনো ওয়েবসাইটে অ্যাক্টিভেট করা না হয়ে থাকে। একবার লাইসেন্সটি যেকোনো ওয়েবসাইটে অ্যাক্টিভেট হয়ে গেলে, উক্ত ক্রয়টি আর রিফান্ডযোগ্য থাকবে না।",
        "৩. সহজ রিফান্ড আবেদন: রিফান্ড দাবি করার জন্য কোনো জটিল ফর্ম পূরণ করতে হবে না। শুধু আপনার অর্ডার আইডি উল্লেখ করে মেইল করুন: realtimebd24@gmail.com",
        "৪. দ্রুত প্রসেসিং: আপনার রিফান্ড আবেদন পাওয়ার পর আমরা সাথে সাথে প্লাগইন লাইসেন্সটি ডিঅ্যাক্টিভেট করে দেব এবং ২-৩ কার্যদিবসের মধ্যে আপনার অরিজিনাল পেমেন্ট চ্যানেলে টাকা ফেরত পাঠিয়ে দেওয়া হবে।",
        "৫. নিয়মাবলী: রিফান্ড পলিসিটি শুধুমাত্র প্রকৃত ক্রেতাদের সুরক্ষার জন্য প্রণীত। একই গ্রাহক দ্বারা বারবার ক্রয় এবং রিফান্ড করার চেষ্টা গ্রহণযোগ্য নয়।"
      ]
    },
    {
      id: "license",
      titleEn: "End User License Agreement (EULA)",
      titleBn: "এন্ড ইউজার লাইসেন্স এগ্রিমেন্ট",
      icon: <FileText className="w-5 h-5 text-indigo-600" />,
      contentEn: [
        "1. Ownership: Wp NewsMaster is owned, designed, and maintained by Md Ziarul Islam Jeehad and team. All source codes, designs, and brand elements are protected under copyright laws.",
        "2. Redistribution Prohibited: Reselling, modifying for public redistribution, cracking, or copying source components is strictly forbidden and subject to international copyright claims.",
        "3. Automatic Updates: Active premium keys receive lifetime automated security, model optimization, and compatibility updates directly inside the WordPress plugin dashboard.",
        "4. Contact & Audits: We reserve the right to audit license activations. For licensing questions or volume agency plans, contact realtimebd24@gmail.com."
      ],
      contentBn: [
        "১. মালিকানা সত্ত্ব: Wp NewsMaster প্লাগইনের সম্পূর্ণ মালিকানা মোঃ জিয়ারুল ইসলাম জিহাদ এবং ডেভেলপমেন্ট টিমের। প্লাগইনের সমস্ত সোর্স কোড ও ডিজাইন কপিরাইট আইন দ্বারা সুরক্ষিত।",
        "২. পুনরুৎপাদন নিষিদ্ধ: আমাদের প্লাগইন বা এর কোনো কোড মডিফাই করে অন্য কোথাও বিক্রি করা, ক্র্যাক করা বা ডিস্ট্রিবিউট করা কঠোরভাবে নিষিদ্ধ এবং এটি আইনত দণ্ডনীয় অপরাধ।",
        "৩. স্বয়ংক্রিয় আপডেট: সচল লাইসেন্স কি সমৃদ্ধ ওয়েবসাইটগুলো ওয়ার্ডপ্রেস ড্যাশবোর্ড থেকেই লাইফটাইম নিরাপত্তা এবং জেমিনি এআই মডেলের রেগুলার আপডেট স্বয়ংক্রিয়ভাবে লাভ করবে।",
        "৪. অডিট ও এজেন্সি লাইসেন্স: আমরা প্লাগইন অ্যাক্টিভেশন সাইটগুলো মনিটর করার অধিকার রাখি। এজেন্সি বা কাস্টম লাইসেন্স এগ্রিমেন্টের জন্য যোগাযোগ করুন: realtimebd24@gmail.com"
      ]
    }
  ];

  const activeDoc = legalDocs.find((doc) => doc.id === selectedDocId);

  return (
    <footer className="bg-slate-900 text-slate-400 mt-20 border-t border-slate-800" id="global-saas-footer">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        
        {/* Main Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 pb-12 border-b border-slate-800">
          
          {/* Column 1: Brand details */}
          <div className="md:col-span-5 space-y-6">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/10">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="font-black text-white tracking-tight text-sm uppercase block">
                  Wp NewsMaster
                </span>
                <span className="text-[10px] text-blue-500 font-extrabold uppercase tracking-wider block -mt-0.5">
                  AI News Automation Platform
                </span>
              </div>
            </div>
            
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              {language === "bn"
                ? "Wp NewsMaster হলো ওয়ার্ডপ্রেস প্রকাশকদের জন্য একটি পেশাদার সফটওয়্যার সমাধান, যা কন্টেন্ট উৎপাদন বৃদ্ধি করতে এআই-চালিত অটোমেশন অফার করে।"
                : "Wp NewsMaster is a professional software solution for WordPress publishers, offering AI-powered automation to scale content production and dominate digital news landscapes."}
            </p>

            <div className="flex gap-4">
              <a href="https://www.facebook.com/wpnewsmaster" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400 hover:bg-blue-600 hover:text-white transition-all hover:-translate-y-1">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M22.675 0h-21.35C.597 0 0 .597 0 1.325v21.351C0 23.403.597 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.597 1.323-1.324V1.325C24 .597 23.403 0 22.675 0z"/></svg>
              </a>
              <a href="https://www.youtube.com/@Wp NewsMaster" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400 hover:bg-red-600 hover:text-white transition-all hover:-translate-y-1">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
              </a>
              <a href="https://wa.me/8801631142394" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400 hover:bg-emerald-500 hover:text-white transition-all hover:-translate-y-1">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>
              </a>
              <a href="mailto:realtimebd24@gmail.com" className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-slate-400 hover:bg-slate-700 hover:text-white transition-all hover:-translate-y-1">
                <Mail className="w-4 h-4" />
              </a>
            </div>

            <div className="space-y-1.5 pt-2">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Mail className="w-4 h-4 text-blue-500 shrink-0" />
                <a href="mailto:realtimebd24@gmail.com" className="hover:text-blue-400 transition-all font-semibold underline">
                  realtimebd24@gmail.com
                </a>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Phone className="w-4 h-4 text-blue-500 shrink-0" />
                <span>+880 1631-142394 (WhatsApp Support)</span>
              </div>
            </div>
          </div>

          {/* Column 2: Navigation Links */}
          <div className="md:col-span-3 space-y-4">
            <h4 className="text-xs uppercase font-extrabold text-slate-200 tracking-wider">
              {language === "bn" ? "নেভিগেশন পেজ" : "Quick Navigation"}
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li>
                <button onClick={() => onNavigatePage("home")} className="hover:text-white transition-all text-slate-400 font-bold cursor-pointer">
                  {language === "bn" ? "হোম পেজ" : "Home Portal"}
                </button>
              </li>
              <li>
                <button onClick={() => onNavigatePage("about")} className="hover:text-white transition-all text-slate-400 font-bold cursor-pointer">
                  {language === "bn" ? "আমাদের সম্পর্কে" : "About Wp NewsMaster"}
                </button>
              </li>
              <li>
                <button onClick={() => onNavigatePage("contact")} className="hover:text-white transition-all text-slate-400 font-bold cursor-pointer">
                  {language === "bn" ? "যোগাযোগ ও সাপোর্ট" : "Contact & Support"}
                </button>
              </li>
              <li>
                <button onClick={() => onNavigatePage("guide")} className="hover:text-white transition-all text-slate-400 font-bold cursor-pointer flex items-center gap-1.5">
                  <span>{language === "bn" ? "ইউজার ও ইন্সটলেশন গাইড" : "Installation Guide"}</span>
                  <ExternalLink className="w-3 h-3 text-slate-500" />
                </button>
              </li>
              <li>
                <button onClick={() => onNavigatePage("sandbox")} className="hover:text-white transition-all text-slate-400 font-bold cursor-pointer text-blue-400">
                  {language === "bn" ? "লাইভ স্যান্ডবক্স" : "Live Sandbox"}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Required Policy Pages */}
          <div className="md:col-span-4 space-y-4">
            <h4 className="text-xs uppercase font-extrabold text-slate-200 tracking-wider">
              {language === "bn" ? "প্রয়োজনীয় আইনি পেজসমূহ" : "Required Policy Pages"}
            </h4>
            <ul className="space-y-2.5 text-xs">
              {legalDocs.map((doc) => (
                <li key={doc.id}>
                  <button
                    onClick={() => setSelectedDocId(doc.id)}
                    className="hover:text-white text-slate-400 transition-all font-bold flex items-center gap-1.5 cursor-pointer text-left"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>{language === "bn" ? doc.titleBn : doc.titleEn}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="bg-slate-800/50 border border-slate-800 rounded-xl p-3.5 space-y-2 mt-4">
              <span className="text-[10px] font-extrabold text-amber-400 uppercase tracking-widest block">
                {language === "bn" ? "৭ দিনের মানি-ব্যাক গ্যারান্টি" : "7-Day Money-Back Guarantee"}
              </span>
              <p className="text-[11px] text-slate-400 leading-normal">
                {language === "bn"
                  ? "আমাদের প্লাগইনে কোনো লুকানো শর্ত নেই। প্রথম ৭ দিনের মধ্যে যেকোনো সময় রিফান্ড দাবি করতে পারবেন, যদি লাইসেন্স কি-টি কোথাও অ্যাক্টিভেট না করে থাকেন।"
                  : "Try our plugin risk-free for 3 days. Refunds are available only if the purchased license key has never been activated. Once the license has been activated even once, the purchase becomes non-refundable."}
              </p>
            </div>
          </div>

        </div>

        {/* Footer Bottom copyright info */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="text-center sm:text-left space-y-1">
            <span className="block text-slate-300 font-medium">
              Wp NewsMaster &copy; {new Date().getFullYear()}. Designed & Managed by {" "}
              <span className="text-white font-extrabold">Md Ziarul Islam Jeehad</span>.
            </span>
            <span className="block text-slate-500 text-[10px]">
              All rights reserved. Powered by Google Gemini Pro & WordPress OOP.
            </span>
          </div>

          <div className="flex items-center gap-4 text-[10px] text-slate-500">
            <span className="flex items-center gap-1 bg-slate-800 px-2 py-1 rounded-md text-slate-400">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
              <span>Server Online</span>
            </span>
            <span className="bg-slate-800 px-2 py-1 rounded-md text-slate-400">Version {BUILD_INFO.version} (Build {BUILD_INFO.commitHash})</span>
          </div>
        </div>

      </div>

      {/* Dynamic Required Policy Modals */}
      {selectedDocId && activeDoc && (
        <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in select-none">
          <div 
            className="w-full max-w-2xl bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh] animate-slide-up"
            id={`policy-modal-${selectedDocId}`}
          >
            {/* Header */}
            <div className="p-6 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                  {activeDoc.icon}
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    {language === "bn" ? activeDoc.titleBn : activeDoc.titleEn}
                  </h3>
                  <span className="text-[10px] font-extrabold text-indigo-600 uppercase tracking-widest block">
                    {language === "bn" ? "অফিসিয়াল পলিসি ডকুমেন্ট" : "Official Policy Document"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all cursor-pointer"
                  title="Print Policy Document"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSelectedDocId(null)}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all cursor-pointer"
                >
                  <X className="w-4.5 h-4.5 font-bold" />
                </button>
              </div>
            </div>

            {/* Content Body */}
            <div className="p-6 sm:p-8 overflow-y-auto space-y-6 text-xs sm:text-sm text-slate-600 leading-relaxed bg-white">
              <div className="border border-slate-100 bg-slate-50/50 p-4 rounded-xl text-[11px] sm:text-xs text-slate-500 mb-2">
                <strong>{language === "bn" ? "সর্বশেষ সংস্করণ:" : "Last Updated:"}</strong> {new Date().toLocaleDateString(language === "bn" ? "bn-BD" : "en-US", { year: 'numeric', month: 'long', day: 'numeric' })} | <strong>{language === "bn" ? "অনুমোদিত কর্মকর্তা:" : "Authorized officer:"}</strong> Md Ziarul Islam Jeehad
              </div>

              {(language === "bn" ? activeDoc.contentBn : activeDoc.contentEn).map((paragraph, index) => (
                <p key={index} className="pl-2 border-l-2 border-indigo-500 py-1 font-medium">
                  {paragraph}
                </p>
              ))}

              <div className="border-t border-slate-100 pt-6 mt-6 text-center space-y-2">
                <p className="text-xs text-slate-500">
                  {language === "bn"
                    ? "এই পলিসি নিয়ে কোনো জিজ্ঞাসা থাকলে অনুগ্রহ করে সরাসরি যোগাযোগ করুন:"
                    : "For legal, licensing, or compliance queries, please reach out to:"}
                </p>
                <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-100 text-blue-700 px-3 py-1 rounded-xl font-bold">
                  <Mail className="w-4 h-4 text-blue-600" />
                  <a href="mailto:realtimebd24@gmail.com" className="hover:underline">realtimebd24@gmail.com</a>
                </div>
              </div>
            </div>

            {/* Actions Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedDocId(null)}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm active:scale-95"
              >
                {language === "bn" ? "বন্ধ করুন" : "Close Document"}
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
