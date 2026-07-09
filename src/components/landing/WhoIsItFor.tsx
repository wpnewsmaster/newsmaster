import React from 'react';
import { motion } from 'motion/react';
import { Briefcase, Rss, Layers, Target, Globe } from 'lucide-react';

interface WhoIsItForProps {
  language: 'en' | 'bn';
}

const WhoIsItFor: React.FC<WhoIsItForProps> = ({ language }) => {
  const content = {
    en: {
      tag: "Target Audience",
      title: "Who Is Wp NewsMaster For?",
      description: "Built specifically for modern digital publishers who need to scale their content production without compromising on quality.",
      audiences: [
        {
          title: "News Portals",
          desc: "Automate your breaking news coverage and fill your site with relevant stories 24/7.",
          icon: <Globe className="w-6 h-6" />
        },
        {
          title: "Niche Bloggers",
          desc: "Curate content from top industry sources and let AI rewrite it in your unique voice.",
          icon: <Target className="w-6 h-6" />
        },
        {
          title: "SEO Agencies",
          desc: "Build massive content networks and PBNs automatically to rank faster on search engines.",
          icon: <Layers className="w-6 h-6" />
        },
        {
          title: "Affiliate Marketers",
          desc: "Auto-generate product reviews and news to drive organic traffic to your affiliate links.",
          icon: <Briefcase className="w-6 h-6" />
        }
      ]
    },
    bn: {
      tag: "টার্গেট অডিয়েন্স",
      title: "Wp NewsMaster কাদের জন্য?",
      description: "বিশেষভাবে তৈরি করা হয়েছে ডিজিটাল প্রকাশকদের জন্য যারা গুণমান বজায় রেখে তাদের কন্টেন্ট উৎপাদন বাড়াতে চান।",
      audiences: [
        {
          title: "নিউজ পোর্টাল",
          desc: "আপনার ব্রেকিং নিউজ কভারেজ স্বয়ংক্রিয় করুন এবং ২৪/৭ প্রাসঙ্গিক খবরের সাথে আপনার সাইট আপডেট রাখুন।",
          icon: <Globe className="w-6 h-6" />
        },
        {
          title: "নিশ ব্লগার",
          desc: "শীর্ষস্থানীয় সোর্স থেকে কন্টেন্ট কিউরেট করুন এবং আপনার নিজস্ব স্টাইলে এআই দিয়ে পুনরায় লেখান।",
          icon: <Target className="w-6 h-6" />
        },
        {
          title: "এসইও এজেন্সি",
          desc: "সার্চ ইঞ্জিনে দ্রুত র‍্যাঙ্ক করতে স্বয়ংক্রিয়ভাবে বিশাল কন্টেন্ট নেটওয়ার্ক এবং পিবিএন তৈরি করুন।",
          icon: <Layers className="w-6 h-6" />
        },
        {
          title: "অ্যাফিলিয়েট মার্কেটার",
          desc: "আপনার অ্যাফিলিয়েট লিঙ্কে অর্গানিক ট্রাফিক বাড়াতে স্বয়ংক্রিয়ভাবে প্রোডাক্ট রিভিউ এবং খবর তৈরি করুন।",
          icon: <Briefcase className="w-6 h-6" />
        }
      ]
    }
  };

  const currentContent = content[language];

  return (
    <section className="py-24 bg-slate-50 border-y border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <div className="text-blue-600 font-black uppercase tracking-widest text-sm mb-4">{currentContent.tag}</div>
          <h2 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight">{currentContent.title}</h2>
          <p className="mt-6 text-lg text-slate-600 max-w-2xl mx-auto font-medium">
            {currentContent.description}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {currentContent.audiences.map((audience, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm hover:shadow-xl transition-all group hover:-translate-y-2"
            >
              <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                {audience.icon}
              </div>
              <h3 className="text-xl font-black text-slate-900 mb-3">{audience.title}</h3>
              <p className="text-slate-600 font-medium leading-relaxed">{audience.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default WhoIsItFor;
