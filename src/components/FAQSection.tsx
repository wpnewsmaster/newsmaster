import React, { useState } from 'react';
import { Plus, Minus, HelpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface FAQItem {
  question: string;
  answer: string;
}

interface FAQSectionProps {
  language?: 'en' | 'bn';
}

const faqsEn: FAQItem[] = [
  {
    question: "What is Wp NewsMaster, and who is it for?",
    answer: "Wp NewsMaster is a sophisticated, AI-driven WordPress plugin designed specifically for news publishers, magazine sites, and high-volume content creators who need to maintain an active editorial presence without the manual overhead. By leveraging advanced artificial intelligence models like Google Gemini, it automates the entire content lifecycle—from discovery and retrieval via RSS feeds to rewriting, translating, and publishing. It is the ideal solution for digital agencies managing multiple news portals, solo entrepreneurs looking to scale their reach, or established news organizations aiming to supplement their primary reporting with localized or niche coverage."
  },
  {
    question: "How does Wp NewsMaster work?",
    answer: "The plugin operates as a centralized hub for content automation within your WordPress dashboard. First, you connect your desired news sources via RSS feeds. Wp NewsMaster continuously monitors these feeds for new updates. Once a new article is detected, the plugin uses integrated AI models to perform a comprehensive rewrite, ensuring the content is unique, human-readable, and free from plagiarism. During this process, it can also translate the content into multiple languages, generate SEO-optimized titles and meta descriptions, and even fetch high-quality featured images from CDNs."
  },
  {
    question: "Do I need coding knowledge to use the plugin?",
    answer: "Absolutely not. Wp NewsMaster was built with a \"user-first\" philosophy, ensuring that both beginners and experienced developers can leverage its full potential without writing a single line of code. The intuitive dashboard provides a clean, visual interface for managing API keys, RSS feeds, rewriting prompts, and publishing schedules. Setup is as simple as installing a standard WordPress plugin and following our guided configuration wizard."
  },
  {
    question: "Which AI models does Wp NewsMaster support?",
    answer: "Wp NewsMaster is primarily optimized for the Google Gemini ecosystem, including Gemini 1.5 Flash and Gemini 1.5 Pro. These models were selected for their exceptional reasoning capabilities, large context windows, and efficient processing speeds, which are critical for high-volume news rewriting. By focusing on the Gemini API, we can offer superior performance and cost-effectiveness compared to other generic AI integrations."
  },
  {
    question: "Can I use my own Gemini API key?",
    answer: "Yes, Wp NewsMaster fully supports the use of your own Google Gemini API key. This is a core feature designed to give you complete control over your AI usage and costs. By integrating your own API key, you bypass any middleman limitations and interact directly with Google’s infrastructure. This setup ensures maximum security, as your sensitive API credentials remain encrypted within your own WordPress database and are never shared with our servers."
  },
  {
    question: "Can it automatically rewrite and publish news?",
    answer: "Full automation is the cornerstone of Wp NewsMaster. Once configured, the plugin operates autonomously in the background using WordPress's internal cron system. It doesn't just \"copy-paste\"; it analyzes the source material and reconstructs the narrative in a fresh, unique way. The auto-publish feature ensures that as soon as the AI completes its work, the article is live on your site, complete with tags, categories, and SEO data."
  },
  {
    question: "How does AI translation work?",
    answer: "Our AI translation engine goes far beyond simple word-for-word replacement. By utilizing the advanced linguistic capabilities of Google Gemini, Wp NewsMaster understands the cultural nuances and technical jargon of both the source and target languages. This results in translations that read naturally and professionally, as if they were written by a native speaker."
  },
  {
    question: "Does it prevent duplicate content?",
    answer: "Duplicate content is a major concern for SEO, which is why Wp NewsMaster includes a robust, multi-layered duplicate detection system. First, it tracks source URLs and GUIDs from RSS feeds to ensure that the same story isn't processed twice. Second, because each article is rewritten by advanced AI, the resulting text is fundamentally different from the original source material. For publishers running multiple sites, the plugin can be configured to check for content overlap across your network."
  },
  {
    question: "Which news sources are supported?",
    answer: "Wp NewsMaster is compatible with any standard RSS or Atom feed, which means you can source content from virtually any news organization, blog, or press release portal in the world. Our advanced feed parser can handle complex XML structures and even extract full content from source pages using custom CSS selectors if the RSS feed only provides a summary."
  },
  {
    question: "Does it work with Rank Math and Yoast SEO?",
    answer: "Yes, Wp NewsMaster is fully compatible with the industry’s leading SEO plugins, including Rank Math and Yoast SEO. The plugin is designed to automatically populate SEO titles, meta descriptions, and even focus keywords directly into the fields used by Rank Math and Yoast. This ensures that every automated post is perfectly optimized for search engines right out of the box."
  }
];

const faqsBn: FAQItem[] = [
  {
    question: "Wp NewsMaster কি এবং এটি কাদের জন্য?",
    answer: "Wp NewsMaster একটি অত্যাধুনিক, এআই-চালিত ওয়ার্ডপ্রেস প্লাগইন যা বিশেষ করে সংবাদ প্রকাশক, ম্যাগাজিন সাইট এবং উচ্চ-ভলিউম কন্টেন্ট ক্রিয়েটরদের জন্য ডিজাইন করা হয়েছে। গুগল জেমিনির মতো উন্নত কৃত্রিম বুদ্ধিমত্তা মডেল ব্যবহার করে, এটি আরএসএস ফিডের মাধ্যমে কন্টেন্ট খুঁজে বের করা থেকে শুরু করে পুনরায় লেখা, অনুবাদ করা এবং প্রকাশ করা পর্যন্ত পুরো প্রক্রিয়াটি স্বয়ংক্রিয় করে। এটি ডিজিটাল এজেন্সি, একক উদ্যোক্তা বা প্রতিষ্ঠিত সংবাদ সংস্থাগুলির জন্য একটি আদর্শ সমাধান।"
  },
  {
    question: "Wp NewsMaster কিভাবে কাজ করে?",
    answer: "এই প্লাগইনটি আপনার ওয়ার্ডপ্রেস ড্যাশবোর্ডের মধ্যে কন্টেন্ট অটোমেশনের জন্য একটি কেন্দ্রীয় হাব হিসেবে কাজ করে। প্রথমে, আপনি আরএসএস ফিডের মাধ্যমে আপনার পছন্দের সংবাদের উৎসগুলো সংযুক্ত করেন। Wp NewsMaster প্রতিনিয়ত নতুন আপডেটের জন্য এই ফিডগুলো মনিটর করে। একবার একটি নতুন নিবন্ধ পাওয়া গেলে, প্লাগইনটি কন্টেন্টটি ইউনিক, মানুষের পাঠযোগ্য এবং প্লেজিয়ারিজম-মুক্ত করার জন্য ইন্টিগ্রেটেড এআই মডেল ব্যবহার করে। অবশেষে, নিবন্ধটি সাথে সাথে প্রকাশিত হয় বা শিডিউল করা হয়।"
  },
  {
    question: "প্লাগইনটি ব্যবহার করার জন্য কি কোডিং জ্ঞান প্রয়োজন?",
    answer: "একেবারেই না। Wp NewsMaster একটি \"ইউজার-ফার্স্ট\" দর্শন নিয়ে তৈরি করা হয়েছে, যা নিশ্চিত করে যে নতুন এবং অভিজ্ঞ ডেভেলপার উভয়ই কোডের একটি লাইন না লিখেও এর পূর্ণ সম্ভাবনা কাজে লাগাতে পারেন। সেটআপ করা একটি সাধারণ ওয়ার্ডপ্রেস প্লাগইন ইনস্টল করার মতোই সহজ। অ্যাডভান্সড ইউজাররা কাস্টম এআই প্রম্পট ব্যবহার করতে পারলেও, ডিফল্ট কনফিগারেশনগুলো অবিলম্বে ব্যবহারের জন্য অপ্টিমাইজ করা আছে।"
  },
  {
    question: "Wp NewsMaster কোন এআই মডেল সমর্থন করে?",
    answer: "Wp NewsMaster মূলত গুগল জেমিনি ইকোসিস্টেমের জন্য অপ্টিমাইজ করা হয়েছে, যার মধ্যে জেমিনি ১.৫ ফ্ল্যাশ এবং জেমিনি ১.৫ প্রো অন্তর্ভুক্ত। এই মডেলগুলো তাদের অসাধারণ রিজনিং ক্ষমতা এবং দ্রুত প্রসেসিং গতির জন্য নির্বাচন করা হয়েছে। জেমিনি এপিআই-এর উপর ফোকাস করে, আমরা অন্যান্য জেনেরিক এআই ইন্টিগ্রেশনের তুলনায় উন্নত পারফরম্যান্স এবং সাশ্রয়ী মূল্য প্রদান করতে পারি।"
  },
  {
    question: "এটি কি আপনার নিজস্ব এপিআই কি ব্যবহার করতে দেয়?",
    answer: "হ্যাঁ, Wp NewsMaster আপনার নিজস্ব গুগল জেমিনি এপিআই কি ব্যবহারের সুবিধা প্রদান করে। এটি আপনার এআই ব্যবহার এবং খরচের ওপর পূর্ণ নিয়ন্ত্রণ দেওয়ার জন্য ডিজাইন করা একটি মূল বৈশিষ্ট্য। আপনার নিজস্ব এপিআই কি ব্যবহার করে আপনি সরাসরি গুগলের ইনফ্রাস্ট্রাকচারের সাথে যোগাযোগ করেন। এই সেটআপটি সর্বোচ্চ নিরাপত্তা নিশ্চিত করে, কারণ আপনার এপিআই ক্রেডেনশিয়াল আপনার নিজস্ব ডাটাবেসে এনক্রিপ্ট করা থাকে।"
  },
  {
    question: "এটি কি স্বয়ংক্রিয়ভাবে সংবাদ প্রকাশ করতে পারে?",
    answer: "সম্পূর্ণ অটোমেশন হলো Wp NewsMaster-এর প্রধান স্তম্ভ। একবার কনফিগার করা হলে, প্লাগইনটি ওয়ার্ডপ্রেসের অভ্যন্তরীণ ক্রন সিস্টেম ব্যবহার করে ব্যাকগ্রাউন্ডে স্বায়ত্তশাসিতভাবে কাজ করে। এটি কেবল \"কপি-পেস্ট\" করে না; এটি সোর্স কন্টেন্ট বিশ্লেষণ করে এবং একটি নতুন, অনন্য উপায়ে বর্ণনা পুনর্গঠন করে। অটো-পাবলিশ বৈশিষ্ট্যটি নিশ্চিত করে যে এআই কাজ শেষ করার সাথে সাথেই নিবন্ধটি আপনার সাইটে লাইভ হয়ে যায়।"
  },
  {
    question: "এআই ট্রান্সলেশন কিভাবে কাজ করে?",
    answer: "আমাদের এআই ট্রান্সলেশন ইঞ্জিন সাধারণ শব্দ-টু-শব্দ অনুবাদের চেয়ে অনেক বেশি উন্নত। গুগল জেমিনির উন্নত ভাষাগত ক্ষমতা ব্যবহার করে, Wp NewsMaster সোর্স এবং টার্গেট উভয় ভাষার সাংস্কৃতিক সূক্ষ্মতা এবং প্রযুক্তিগত শব্দগুলো বুঝতে পারে। এর ফলে এমন অনুবাদ তৈরি হয় যা প্রাকৃতিকভাবে এবং পেশাদারভাবে পড়া যায়, যেন এটি একজন নেটিভ স্পিকার দ্বারা লেখা হয়েছে।"
  },
  {
    question: "এটি কি ডুপ্লিকেট কন্টেন্ট প্রতিরোধ করে?",
    answer: "ডুপ্লিকেট কন্টেন্ট এসইও-এর জন্য একটি বড় উদ্বেগের বিষয়, তাই Wp NewsMaster-এ একটি শক্তিশালী ডুপ্লিকেট ডিটেকশন সিস্টেম রয়েছে। প্রথমত, এটি আরএসএস ফিড থেকে সোর্স ইউআরএল এবং ইউনিক আইডি ট্র্যাক করে যাতে একই স্টোরি দুইবার প্রসেস না হয়। দ্বিতীয়ত, যেহেতু প্রতিটি নিবন্ধ উন্নত এআই দ্বারা পুনরায় লেখা হয়, তাই প্রাপ্ত টেক্সটটি মূল সোর্স থেকে সম্পূর্ণ আলাদা হয়।"
  },
  {
    question: "কোন সংবাদ উৎসগুলো সমর্থিত?",
    answer: "Wp NewsMaster যেকোনো স্ট্যান্ডার্ড আরএসএস বা অ্যাটম ফিডের সাথে সামঞ্জস্যপূর্ণ, যার মানে আপনি বিশ্বের যেকোনো সংবাদ সংস্থা, ব্লগ বা প্রেস রিলিজ পোর্টাল থেকে কন্টেন্ট নিতে পারেন। আমাদের উন্নত ফিড পার্সার জটিল এক্সএমএল স্ট্রাকচার হ্যান্ডেল করতে পারে এবং এমনকি আরএসএস ফিড যদি শুধু সারাংশ দেয়, তবে কাস্টম সিএসএস সিলেক্টর ব্যবহার করে পূর্ণ কন্টেন্ট বের করতে পারে।"
  },
  {
    question: "এটি কি র‍্যাঙ্ক ম্যাথ এবং ইয়োস্ট এসইও-এর সাথে কাজ করে?",
    answer: "হ্যাঁ, Wp NewsMaster র‍্যাঙ্ক ম্যাথ এবং ইয়োস্ট এসইও-এর মতো শীর্ষস্থানীয় এসইও প্লাগইনগুলির সাথে সম্পূর্ণ সামঞ্জস্যপূর্ণ। প্লাগইনটি স্বয়ংক্রিয়ভাবে এসইও শিরোনাম, মেটা ডেসক্রিপশন এবং ফোকাস কিওয়ার্ডগুলি সরাসরি র‍্যাঙ্ক ম্যাথ এবং ইয়োস্টের ফিল্ডে ইনপুট করে। এটি নিশ্চিত করে যে প্রতিটি স্বয়ংক্রিয় পোস্ট সার্চ ইঞ্জিনের জন্য নিখুঁতভাবে অপ্টিমাইজ করা হয়েছে।"
  }
];

const FAQSection: React.FC<FAQSectionProps> = ({ language = 'en' }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [searchQuery, setSearchQuery] = useState("");
  const currentFaqs = language === 'bn' ? faqsBn : faqsEn;

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  const filteredFaqs = currentFaqs.filter(faq => 
    (faq.question || "").toLowerCase().includes(searchQuery.toLowerCase()) || 
    (faq.answer || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const schemaData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": currentFaqs.map(faq => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.answer
      }
    }))
  };

  const titles = {
    en: {
      tag: "Support Center",
      title: "Frequently Asked Questions",
      desc: "Find answers to the most common questions about Wp NewsMaster AI and learn how to optimize your news automation workflow.",
      stillHaveQuestions: "Still have questions?",
      contactDesc: "If you couldn't find the answer you were looking for, please feel free to contact our specialized support team for assistance.",
      contactBtn: "Contact Support",
      searchPlaceholder: "Search for answers...",
      noResults: "No questions found matching your search."
    },
    bn: {
      tag: "সাপোর্ট সেন্টার",
      title: "সচরাচর জিজ্ঞাসিত প্রশ্নাবলী",
      desc: "Wp NewsMaster AI সম্পর্কে সাধারণ প্রশ্নগুলোর উত্তর খুঁজুন এবং আপনার নিউজ অটোমেশন ওয়ার্কফ্লো উন্নত করতে শিখুন।",
      stillHaveQuestions: "আরও কিছু জানার আছে?",
      contactDesc: "আপনি যদি আপনার কাঙ্ক্ষিত উত্তরটি খুঁজে না পান, তবে সাহায্যের জন্য আমাদের বিশেষজ্ঞ সাপোর্ট টিমের সাথে যোগাযোগ করতে দ্বিধা করবেন পণ্ডিত।",
      contactBtn: "সাপোর্ট টিমের সাথে যোগাযোগ করুন",
      searchPlaceholder: "উত্তর খুঁজুন...",
      noResults: "আপনার অনুসন্ধানের সাথে মিলে এমন কোনো প্রশ্ন পাওয়া যায়নি।"
    }
  };

  const currentTitles = titles[language];

  return (
    <section className="py-24 bg-slate-50 border-y border-slate-200" id="faq">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-sm font-black text-blue-600 uppercase tracking-widest mb-4">
            {currentTitles.tag}
          </h2>
          <h3 className="text-4xl font-black text-slate-900 tracking-tight sm:text-5xl">
            {currentTitles.title}
          </h3>
          <p className="mt-6 text-lg text-slate-600 font-medium max-w-2xl mx-auto mb-8">
            {currentTitles.desc}
          </p>

          <div className="relative max-w-xl mx-auto mb-8">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="block w-full pl-11 pr-4 py-4 border border-slate-200 rounded-2xl leading-5 bg-white placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-medium"
              placeholder={currentTitles.searchPlaceholder}
            />
          </div>
        </div>

        <div className="space-y-4">
          {filteredFaqs.length > 0 ? (
            filteredFaqs.map((faq, index) => (
              <div
                key={index}
                className={`border rounded-2xl transition-all duration-300 shadow-sm ${
                  openIndex === index 
                   ? 'border-blue-500 ring-4 ring-blue-500/5 bg-white' 
                   : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <button
                  onClick={() => toggleFAQ(index)}
                  className="w-full px-6 py-5 flex items-center justify-between text-left focus:outline-none group"
                  aria-expanded={openIndex === index}
                >
                  <div className="flex items-center gap-4">
                    <div className={`p-2 rounded-xl transition-colors ${
                      openIndex === index ? 'bg-blue-100 text-blue-600' : 'bg-slate-50 text-slate-400 group-hover:text-slate-600 group-hover:bg-slate-100'
                    }`}>
                      <HelpCircle className="w-5 h-5" />
                    </div>
                    <span className={`text-lg font-bold tracking-tight transition-colors ${
                      openIndex === index ? 'text-blue-700' : 'text-slate-900'
                    }`}>
                      {faq.question}
                    </span>
                  </div>
                  <div className={`transition-transform duration-300 p-1.5 rounded-lg ${openIndex === index ? 'bg-blue-50 rotate-180' : 'group-hover:bg-slate-50'}`}>
                    {openIndex === index ? (
                      <Minus className="w-4 h-4 text-blue-600" />
                    ) : (
                      <Plus className="w-4 h-4 text-slate-400 group-hover:text-slate-600" />
                    )}
                  </div>
                </button>
                
                <AnimatePresence>
                  {openIndex === index && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <div className="px-6 pb-6 pt-2 ml-14">
                        <div className="text-slate-600 font-medium leading-relaxed prose prose-slate max-w-none">
                          {faq.answer}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))
          ) : (
            <div className="text-center py-12 bg-white rounded-3xl border border-slate-200 border-dashed">
              <HelpCircle className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">{currentTitles.noResults}</p>
            </div>
          )}
        </div>

        <div className="mt-16 p-8 bg-gradient-to-br from-slate-900 to-slate-800 rounded-[2.5rem] text-center text-white relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/20 rounded-full blur-3xl -mr-32 -mt-32"></div>
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl -ml-32 -mb-32"></div>
          
          <div className="relative z-10">
            <h4 className="text-2xl font-black mb-4">{currentTitles.stillHaveQuestions}</h4>
            <p className="text-slate-300 font-medium mb-8 max-w-xl mx-auto leading-relaxed">
              {currentTitles.contactDesc}
            </p>
            <a 
               href="mailto:realtimebd24@gmail.com" 
               className="inline-flex items-center gap-2 px-8 py-4 bg-white text-slate-900 font-black rounded-2xl hover:bg-blue-50 transition-colors uppercase tracking-widest text-sm shadow-xl hover:shadow-2xl hover:-translate-y-1 active:scale-95"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              {currentTitles.contactBtn}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FAQSection;
