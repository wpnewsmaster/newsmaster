import React, { useState, useEffect } from "react";
import { CheckoutModal } from "./CheckoutModal";
import { SimulatorService } from "../lib/simulator-service";
import { Plan } from "../types";
import { motion, AnimatePresence } from "motion/react";
import { Check, X, ShieldAlert, Sparkles, HelpCircle, ArrowRight, Star, Zap, Coins, Lock, Image, BadgePercent, ShieldCheck, Activity, Copy, CheckCircle2, Globe, Link, ExternalLink, Database, Shield, FileText, Eye, AlertCircle, Quote } from "lucide-react";
import { getApiUrl, safeJson } from "../lib/api-helper";
import { CustomerUser } from "../lib/auth-service";
import FAQSection from './FAQSection';
import { landingTranslations } from "../data/landing-translations";

// Sub-components
import Hero from "./landing/Hero";
import FeatureGrid from "./landing/FeatureGrid";
import ComparisonTable from "./landing/ComparisonTable";
import StatsSection from "./landing/StatsSection";
import ProcessTimeline from "./landing/ProcessTimeline";
import WhoIsItFor from "./landing/WhoIsItFor";
import WhyChoose from "./landing/WhyChoose";

interface LandingPageProps {
  onNavigateToDemo: (planPreset?: string, generatedLicense?: string) => void;
  language: "en" | "bn";
  user: CustomerUser | null;
  onLoginSuccess: (user: CustomerUser) => void;
  onOpenDashboard: () => void;
}

export function LandingPage({ onNavigateToDemo, language, user, onLoginSuccess, onOpenDashboard }: LandingPageProps) {
  const t = landingTranslations[language] || landingTranslations.en;

  const [plans, setPlans] = useState<Plan[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [selectedTier, setSelectedTier] = useState<string>("3mon");

  // ROI Calculator states
  const [articlesPerDay, setArticlesPerDay] = useState(10);
  const [costPerArticle, setCostPerArticle] = useState(150);

  useEffect(() => {
    const loadPlans = async () => {
      try {
        const fetchedPlans = await SimulatorService.getPlans() as Plan[];
        setPlans(fetchedPlans.filter(p => p.enabled !== false).sort((a, b) => (a.order || 0) - (b.order || 0)));
      } catch (err) {
        console.error("Failed to load plans:", err);
      } finally {
        setLoadingPlans(false);
      }
    };
    loadPlans();
  }, []);

  const handleSelectPlan = (planId: string) => {
    setSelectedTier(planId);
    setCheckoutModalOpen(true);
  };

  const scrollToPricing = () => {
    const el = document.getElementById("pricing");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleStartTrial = () => {
    onNavigateToDemo("trial");
  };

  const handleExploreDemo = () => {
    onNavigateToDemo("guest");
  };

  return (
    <div className="bg-white selection:bg-blue-100 selection:text-blue-900" id="saas-landing-page">
      
      <Hero 
        t={t} 
        onStartTrial={handleStartTrial} 
        onViewPricing={scrollToPricing} 
        onExploreDemo={handleExploreDemo}
        language={language}
      />

      {/* Problem Section */}
      <section className="py-24 bg-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="space-y-8"
            >
              <div>
                <div className="text-rose-600 font-black uppercase tracking-widest text-sm mb-4">{t.problem.tag}</div>
                <h2 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight leading-tight">
                  {t.problem.title}
                </h2>
                <p className="mt-6 text-lg text-slate-600 font-medium leading-relaxed">
                  {t.problem.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {t.problem.points.map((point: any, idx: number) => (
                  <div key={idx} className="flex gap-4">
                    <div className="mt-1 w-5 h-5 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                      <AlertCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900">{point.title}</h4>
                      <p className="text-sm text-slate-500 font-medium">{point.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="relative"
            >
              <div className="bg-slate-900 rounded-[3rem] p-10 text-white relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl -mr-32 -mt-32"></div>
                <div className="relative z-10 space-y-8">
                  <div className="inline-flex items-center gap-2 bg-blue-600/20 border border-blue-500/30 rounded-full px-4 py-1 text-blue-400 text-xs font-black uppercase tracking-widest">
                    <Sparkles className="w-4 h-4" />
                    <span>{t.problem.solution.tag}</span>
                  </div>
                  <h3 className="text-3xl font-black tracking-tight">{t.problem.solution.title}</h3>
                  <p className="text-slate-400 font-medium leading-relaxed">
                    {t.problem.solution.description}
                  </p>
                  
                  <div className="space-y-4 pt-4">
                    <div className="flex items-center gap-4 bg-white/5 p-4 rounded-2xl border border-white/10">
                      <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
                        <Activity className="w-5 h-5 text-white" />
                      </div>
                      <div className="text-sm font-bold">Autonomous Rewriting</div>
                    </div>
                    <div className="flex items-center gap-4 bg-white/5 p-4 rounded-2xl border border-white/10">
                      <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center">
                        <Globe className="w-5 h-5 text-white" />
                      </div>
                      <div className="text-sm font-bold">Instant Multilingual Publishing</div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <FeatureGrid t={t} />

      {/* ROI Calculator */}
      <section className="py-24 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-slate-50 border border-slate-200/60 rounded-[3rem] p-8 md:p-12 shadow-sm">
            <div className="text-center mb-12">
              <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 text-xs font-black px-4 py-1 rounded-full border border-emerald-100 uppercase tracking-widest mb-4">
                <Coins className="w-4 h-4" />
                <span>{language === "bn" ? "আর্থিক সাশ্রয় ক্যালকুলেটর" : "ROI Calculator"}</span>
              </div>
              <h2 className="text-3xl font-black text-slate-900 tracking-tight">
                {language === "bn" ? "Wp NewsMaster কত টাকা বাঁচাবে?" : "Calculate Your Annual Savings"}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
              <div className="space-y-8">
                <div className="space-y-4">
                  <div className="flex justify-between items-center text-sm font-bold text-slate-900 uppercase tracking-wider">
                    <span>{language === "bn" ? "প্রতিদিন খবরের সংখ্যা" : "Daily Articles"}</span>
                    <span className="bg-white px-3 py-1 rounded-lg border border-slate-200">{articlesPerDay}</span>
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

                <div className="space-y-4">
                  <div className="flex justify-between items-center text-sm font-bold text-slate-900 uppercase tracking-wider">
                    <span>{language === "bn" ? "রাইটার খরচ (টাকা)" : "Writer Cost (BDT)"}</span>
                    <span className="bg-white px-3 py-1 rounded-lg border border-slate-200">৳{costPerArticle}</span>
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

              <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white relative overflow-hidden">
                <div className="relative z-10 space-y-6">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 font-bold text-xs uppercase tracking-widest">{language === "bn" ? "মানুষ রাইটার খরচ" : "Human Team Cost"}</span>
                    <span className="text-rose-400 font-black text-lg">৳{Math.round(articlesPerDay * costPerArticle * 365).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 font-bold text-xs uppercase tracking-widest">Wp NewsMaster</span>
                    <span className="text-blue-400 font-black text-lg">৳14,160</span>
                  </div>
                  <div className="pt-6 border-t border-slate-800">
                    <div className="text-emerald-400 text-xs font-black uppercase tracking-widest mb-2 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{language === "bn" ? "মোট বাৎসরিক সাশ্রয়" : "Total Annual Savings"}</span>
                    </div>
                    <div className="text-4xl font-black text-emerald-400 tracking-tighter">
                      ৳{Math.round(Math.max(0, articlesPerDay * costPerArticle * 365 - 14160)).toLocaleString()}
                    </div>
                  </div>
                  <button onClick={scrollToPricing} className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-2xl text-sm uppercase tracking-widest transition-all mt-4">
                    {language === "bn" ? "সাশ্রয় শুরু করুন" : "Start Saving Today"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <WhyChoose language={language} />
      <WhoIsItFor language={language} />
      <StatsSection t={t} />

      <ComparisonTable t={t} />

      <ProcessTimeline t={t} />

      {/* Testimonials */}
      <section className="py-24 bg-slate-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-black text-slate-900 tracking-tight">Voices of Trust</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { name: "Rafiqul Islam", role: "CEO, Prothom Barta", text: "Wp NewsMaster has transformed our workflow. We now publish 200% more content with zero extra staff.", avatar: "RI" },
              { name: "Sarah Johnson", role: "Digital Director, TechNews", text: "The AI paraphrasing is incredibly human-like. Our SEO rankings have actually improved since automating.", avatar: "SJ" },
              { name: "Anisur Rahman", role: "Founder, Bangla News Hub", text: "Saving ৳50,000 every month on manual writing. This is the best investment I've made this year.", avatar: "AR" }
            ].map((item, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm relative group hover:border-blue-300 transition-all"
              >
                <Quote className="absolute top-6 right-8 w-8 h-8 text-slate-100 group-hover:text-blue-50 transition-colors" />
                <p className="text-slate-600 font-semibold italic mb-8 relative z-10 leading-relaxed">
                  "{item.text}"
                </p>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-slate-900 rounded-xl flex items-center justify-center text-white font-black text-sm">
                    {item.avatar}
                  </div>
                  <div>
                    <div className="text-slate-900 font-black tracking-tight">{item.name}</div>
                    <div className="text-slate-400 font-bold text-xs uppercase">{item.role}</div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-24 bg-white" id="pricing">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <div className="text-blue-600 font-black uppercase tracking-widest text-sm mb-4">{t.pricing.tag}</div>
            <h2 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight">{t.pricing.title}</h2>
            <p className="mt-6 text-lg text-slate-600 max-w-2xl mx-auto font-medium">
              {t.pricing.description}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {loadingPlans ? (
              <div className="col-span-full py-20 flex flex-col items-center justify-center gap-4">
                <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-slate-400 font-black uppercase tracking-widest text-xs">Syncing Plans...</p>
              </div>
            ) : (
              plans.map((plan) => (
                <motion.div
                  key={plan.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className={`bg-white border rounded-[2.5rem] p-8 shadow-sm flex flex-col relative transition-all group hover:shadow-2xl hover:-translate-y-2 ${
                    plan.recommended ? 'border-blue-500 ring-8 ring-blue-500/5' : 'border-slate-200'
                  }`}
                >
                  {plan.recommended && (
                    <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] font-black px-6 py-2 rounded-bl-3xl uppercase tracking-widest z-10">
                      {plan.badge || t.pricing.bestValue}
                    </div>
                  )}

                  <div className="mb-8">
                    <h3 className="text-2xl font-black text-slate-900 tracking-tight group-hover:text-blue-600 transition-colors">
                      {language === 'bn' && plan.nameBn ? plan.nameBn : plan.name}
                    </h3>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-4xl font-black text-slate-900 tracking-tighter">৳{plan.price.toLocaleString()}</span>
                      <span className="text-xs text-slate-400 font-black uppercase tracking-widest">/ {plan.duration}</span>
                    </div>
                  </div>

                  <ul className="space-y-4 mb-10 flex-1">
                    {(plan.features || []).map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-sm text-slate-600 font-bold leading-tight">
                        <Check className="w-5 h-5 text-emerald-500 shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    onClick={() => handleSelectPlan(plan.id)}
                    className={`w-full py-5 rounded-2xl font-black text-sm uppercase tracking-widest transition-all active:scale-[0.98] ${
                      plan.recommended 
                        ? 'bg-blue-600 text-white shadow-xl shadow-blue-500/25 hover:bg-blue-700' 
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {t.pricing.buyNow}
                  </button>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </section>

      <FAQSection language={language} />

      {/* CTA Section */}
      <section className="py-24 bg-white px-4">
        <div className="max-w-6xl mx-auto">
          <div className="bg-slate-900 rounded-[3rem] p-12 md:p-20 text-center text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full blur-[120px] -mr-48 -mt-48"></div>
            <div className="absolute bottom-0 left-0 w-96 h-96 bg-purple-600/10 rounded-full blur-[120px] -ml-48 -mb-48"></div>
            
            <div className="relative z-10 max-w-3xl mx-auto">
              <h2 className="text-4xl md:text-5xl font-black tracking-tight mb-8">
                {t.cta.title}
              </h2>
              <p className="text-xl text-slate-400 font-medium mb-12">
                {t.cta.description}
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                <button onClick={handleStartTrial} className="w-full sm:w-auto px-10 py-5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-2xl text-lg uppercase tracking-widest transition-all shadow-2xl shadow-blue-600/20">
                  {t.cta.primary}
                </button>
                <button onClick={scrollToPricing} className="w-full sm:w-auto px-10 py-5 bg-white/10 hover:bg-white/20 text-white font-black rounded-2xl text-lg uppercase tracking-widest transition-all backdrop-blur-md border border-white/20">
                  {t.cta.secondary}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>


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
