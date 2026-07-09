import React from 'react';
import { motion } from 'motion/react';
import { Download, Settings, Rss, Rocket } from 'lucide-react';

interface ProcessTimelineProps {
  t: any;
}

const icons = [
  <Download key="1" className="w-6 h-6" />,
  <Settings key="2" className="w-6 h-6" />,
  <Rss key="3" className="w-6 h-6" />,
  <Rocket key="4" className="w-6 h-6" />
];

const ProcessTimeline: React.FC<ProcessTimelineProps> = ({ t }) => {
  return (
    <section className="py-24 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-20">
          <h2 className="text-4xl font-black text-slate-900 tracking-tight">
            {t.journey.title}
          </h2>
        </div>

        <div className="relative">
          {/* Connector Line */}
          <div className="absolute top-1/2 left-0 w-full h-0.5 bg-slate-100 -translate-y-1/2 hidden lg:block"></div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 relative z-10">
            {t.journey.steps.map((step: any, idx: number) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: idx % 2 === 0 ? -20 : 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.15 }}
                className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm text-center relative"
              >
                <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto mb-6 shadow-xl shadow-blue-600/20 relative z-20">
                  {icons[idx]}
                </div>
                <div className="absolute top-8 left-1/2 -translate-x-1/2 text-8xl font-black text-slate-50 italic -z-10 leading-none">
                  {idx + 1}
                </div>
                <h3 className="text-xl font-black text-slate-900 mb-4 tracking-tight">
                  {step.title}
                </h3>
                <p className="text-slate-500 font-semibold text-sm leading-relaxed">
                  {step.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ProcessTimeline;
