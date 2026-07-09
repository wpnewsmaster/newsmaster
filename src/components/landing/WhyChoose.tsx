import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Zap, Brain, Rocket, Clock, ShieldCheck } from 'lucide-react';

interface WhyChooseProps {
  language: 'en' | 'bn';
}

const WhyChoose: React.FC<WhyChooseProps> = ({ language }) => {
  const content = {
    en: {
      tag: "Why Choose Us",
      title: "Why Choose Wp NewsMaster?",
      description: "Unlike simple article spinners, our platform understands context, maintains editorial tone, and guarantees 100% uniqueness.",
      reasons: [
        {
          title: "Intelligent Paraphrasing",
          desc: "Powered by Gemini AI, it rewrites articles intelligently, not just replacing synonyms.",
          icon: <Brain className="w-5 h-5" />
        },
        {
          title: "Set and Forget",
          desc: "Connect your RSS feeds once, and let the system fetch, rewrite, and publish on autopilot.",
          icon: <Clock className="w-5 h-5" />
        },
        {
          title: "Plagiarism-Free Guarantee",
          desc: "Every article is dynamically restructured to pass all plagiarism and AI-content detectors.",
          icon: <ShieldCheck className="w-5 h-5" />
        },
        {
          title: "Lightning Fast Speed",
          desc: "Publish breaking news faster than human editors, securing the top spot in search results.",
          icon: <Zap className="w-5 h-5" />
        }
      ]
    },
    bn: {
      tag: "আমাদের কেন বেছে নেবেন",
      title: "কেন Wp NewsMaster ব্যবহার করবেন?",
      description: "সাধারণ আর্টিকেল স্পিনারদের মত নয়, আমাদের প্ল্যাটফর্ম খবরের অর্থ বোঝে, সম্পাদকীয় টোন বজায় রাখে এবং ১০০% ইউনিক কন্টেন্ট নিশ্চিত করে।",
      reasons: [
        {
          title: "ইন্টেলিজেন্ট প্যারাফ্রেজিং",
          desc: "জেমিনি এআই দ্বারা চালিত, এটি শুধু সমার্থক শব্দ প্রতিস্থাপন না করে বুদ্ধিমানভাবে আর্টিকেল পুনরায় লেখে।",
          icon: <Brain className="w-5 h-5" />
        },
        {
          title: "সেট অ্যান্ড ফরগেট",
          desc: "একবার আরএসএস ফিড কানেক্ট করুন এবং সিস্টেমকে নিজে নিজে ফেচ, রিরাইট এবং পাবলিশ করতে দিন।",
          icon: <Clock className="w-5 h-5" />
        },
        {
          title: "চুরিমুক্ত কন্টেন্ট গ্যারান্টি",
          desc: "প্রতিটি আর্টিকেল সম্পূর্ণ নতুনভাবে তৈরি করা হয় যা যেকোনো প্লেজিয়ারিজম ডিটেক্টরে পাস করে।",
          icon: <ShieldCheck className="w-5 h-5" />
        },
        {
          title: "বিদ্যুৎ গতির পারফরম্যান্স",
          desc: "মানুষ সম্পাদকের চেয়ে দ্রুত ব্রেকিং নিউজ পাবলিশ করুন এবং সার্চ ইঞ্জিনে প্রথম স্থানে থাকুন।",
          icon: <Zap className="w-5 h-5" />
        }
      ]
    }
  };

  const currentContent = content[language];

  return (
    <section className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <div className="text-blue-600 font-black uppercase tracking-widest text-sm mb-4">{currentContent.tag}</div>
          <h2 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight">{currentContent.title}</h2>
          <p className="mt-6 text-lg text-slate-600 max-w-2xl mx-auto font-medium">
            {currentContent.description}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {currentContent.reasons.map((reason, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: idx % 2 === 0 ? -20 : 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              className="flex items-start gap-4 p-6 rounded-3xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition-colors"
            >
              <div className="w-12 h-12 rounded-2xl bg-white shadow-sm border border-slate-200 flex items-center justify-center shrink-0 text-blue-600">
                {reason.icon}
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">{reason.title}</h3>
                <p className="text-slate-600 font-medium leading-relaxed">{reason.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default WhyChoose;
