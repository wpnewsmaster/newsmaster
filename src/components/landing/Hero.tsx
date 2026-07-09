import React from 'react';
import { motion } from 'motion/react';
import { Zap, ArrowRight, Eye, Sparkles, ShieldCheck, Shield, Activity, Globe } from 'lucide-react';

interface HeroProps {
  t: any;
  onStartTrial: () => void;
  onViewPricing: () => void;
  onExploreDemo: () => void;
  language: 'en' | 'bn';
}

const Hero: React.FC<HeroProps> = ({ t, onStartTrial, onViewPricing, onExploreDemo, language }) => {
  return (
    <section className="relative pt-32 pb-20 overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full -z-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-400/10 rounded-full blur-[120px] animate-pulse"></div>
        <div className="absolute bottom-[10%] right-[-5%] w-[30%] h-[30%] bg-purple-400/10 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '2s' }}></div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 bg-blue-50 border border-blue-100 rounded-full px-4 py-1.5 text-blue-700 text-xs font-bold uppercase tracking-wider mb-8"
        >
          <Sparkles className="w-4 h-4" />
          <span>{t.hero.tag}</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="text-5xl sm:text-6xl md:text-7xl font-black text-slate-900 tracking-tight leading-[1.1] mb-8"
        >
          {t.hero.title}{" "}
          <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            {t.hero.titleAccent}
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="text-lg sm:text-xl text-slate-600 leading-relaxed max-w-3xl mx-auto mb-10"
        >
          {t.hero.description}
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16"
        >
          <button
            onClick={onStartTrial}
            className="w-full sm:w-auto px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-base font-black shadow-xl shadow-blue-600/20 flex items-center justify-center gap-2 group transition-all active:scale-95"
          >
            <Zap className="w-5 h-5 text-amber-400 fill-amber-400" />
            <span>{t.hero.primaryCTA}</span>
            <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
          </button>
          <button
            onClick={onViewPricing}
            className="w-full sm:w-auto px-8 py-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 hover:border-slate-300 rounded-2xl text-base font-black shadow-sm flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            <span>{t.hero.secondaryCTA}</span>
          </button>
          <button
            onClick={onExploreDemo}
            className="w-full sm:w-auto px-8 py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-base font-black shadow-xl shadow-slate-900/10 flex items-center justify-center gap-2 group transition-all active:scale-95"
          >
            <Eye className="w-5 h-5" />
            <span>{language === 'bn' ? 'ডেমো দেখুন' : 'Explore Demo'}</span>
          </button>
        </motion.div>

        {/* Trust Section */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.5 }}
          className="pt-8 border-t border-slate-100"
        >
          <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-8">
            {t.hero.trustText}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-16 opacity-50 grayscale hover:grayscale-0 transition-all duration-500">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-emerald-600" />
              <span className="text-xs font-black uppercase tracking-tighter text-slate-900">Secure Payments</span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="w-6 h-6 text-blue-600" />
              <span className="text-xs font-black uppercase tracking-tighter text-slate-900">Admin Verified</span>
            </div>
            <div className="flex items-center gap-2">
              <Activity className="w-6 h-6 text-amber-600" />
              <span className="text-xs font-black uppercase tracking-tighter text-slate-900">24/7 Automation</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe className="w-6 h-6 text-purple-600" />
              <span className="text-xs font-black uppercase tracking-tighter text-slate-900">Global Scalability</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Floating Elements / Dashboard Preview */}
      <div className="mt-20 max-w-6xl mx-auto px-4 relative">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="relative rounded-[2.5rem] bg-slate-900 p-2 shadow-2xl border border-slate-800"
        >
          <div className="rounded-[2.2rem] overflow-hidden bg-slate-800 aspect-[16/9] relative">
            <img 
              src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?q=80&w=2426&auto=format&fit=crop" 
              alt="Wp NewsMaster Dashboard" 
              className="w-full h-full object-cover opacity-60 mix-blend-luminosity"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent"></div>
            
            {/* Overlay UI Elements */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center w-full px-4">
              <motion.div
                initial={{ scale: 0.9 }}
                whileInView={{ scale: 1 }}
                transition={{ duration: 0.5 }}
                className="bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl p-8 inline-block"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 bg-blue-500 rounded-xl flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-left">
                    <div className="text-white font-black text-lg">AI Content Engine</div>
                    <div className="text-blue-300 text-sm font-bold uppercase tracking-widest">Active & Processing</div>
                  </div>
                </div>
                <div className="space-y-2 text-left">
                  <div className="h-2 w-48 bg-white/20 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      whileInView={{ width: '75%' }}
                      transition={{ duration: 2, repeat: Infinity }}
                      className="h-full bg-blue-500"
                    ></motion.div>
                  </div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Rewriting Article #1,420...</div>
                </div>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
