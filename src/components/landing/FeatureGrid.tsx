import React from 'react';
import { motion } from 'motion/react';
import { Sparkles, Globe, Rss, Search, Image, Calendar, ShieldCheck, Zap } from 'lucide-react';

interface FeatureGridProps {
  t: any;
}

const icons = [
  <Sparkles key="1" className="w-6 h-6" />,
  <Globe key="2" className="w-6 h-6" />,
  <Rss key="3" className="w-6 h-6" />,
  <Search key="4" className="w-6 h-6" />,
  <Image key="5" className="w-6 h-6" />,
  <Calendar key="6" className="w-6 h-6" />,
  <ShieldCheck key="7" className="w-6 h-6" />,
  <Zap key="8" className="w-6 h-6" />
];

const colors = [
  "bg-blue-50 text-blue-600",
  "bg-purple-50 text-purple-600",
  "bg-emerald-50 text-emerald-600",
  "bg-amber-50 text-amber-600",
  "bg-rose-50 text-rose-600",
  "bg-indigo-50 text-indigo-600",
  "bg-cyan-50 text-cyan-600",
  "bg-orange-50 text-orange-600"
];

const FeatureGrid: React.FC<FeatureGridProps> = ({ t }) => {
  return (
    <section className="py-24 bg-slate-50/50" id="features">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-blue-600 font-black uppercase tracking-widest text-sm mb-4"
          >
            {t.features.tag}
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight mb-6"
          >
            {t.features.title}
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-lg text-slate-600 max-w-2xl mx-auto"
          >
            {t.features.description}
          </motion.p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {t.features.list.map((feature: any, idx: number) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.05 }}
              className="bg-white border border-slate-200/80 rounded-3xl p-8 hover:shadow-xl hover:-translate-y-1 transition-all group"
            >
              <div className={`w-14 h-14 rounded-2xl ${colors[idx % colors.length]} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-sm`}>
                {icons[idx % icons.length]}
              </div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight mb-4">
                {feature.title}
              </h3>
              <p className="text-slate-500 font-semibold leading-relaxed">
                {feature.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeatureGrid;
