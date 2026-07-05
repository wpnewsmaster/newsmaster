with open("src/components/LandingPage.tsx", "r") as f:
    content = f.read()

lines = content.split('\n')

replacement = """  const handleCopyCoupon = () => {
    navigator.clipboard.writeText("WPNEWS10");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSelectPlan = (tier: string) => {
    setSelectedTier(tier as any);
    setCheckoutEmail("");
    setCouponInput("");
    setCouponApplied(false);
    setCouponError("");
    setPaymentMethod("bkash");
    setPaymentProcessing(false);
    setPaymentSuccess(false);
    setGeneratedLicense("");
    setCheckoutRedirectUrl("");
    setCheckoutModalOpen(true);
  };

  return (
    <div className="space-y-16 pb-20 pt-4" id="saas-landing-page">
      
      {/* Hero Section */}
      <div className="text-center max-w-4xl mx-auto space-y-6">
        <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-100 rounded-full px-3.5 py-1 text-blue-700 text-xs font-bold uppercase tracking-wider animate-pulse">
          <Sparkles className="w-3.5 h-3.5" />
          <span>v1.0.1 Stable Release</span>
        </div>
        
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 tracking-tight leading-none">
          {currentT.heroTitle}{" "}
          <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            {currentT.heroSub}
          </span>
        </h1>
        
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mx-auto">
          {currentT.heroDesc}
        </p>

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={() => onNavigateToDemo()}
            className="w-full sm:w-auto px-6 py-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-md shadow-blue-500/10 flex items-center justify-center gap-2 group transition-all animate-bounce"
          >
            <span>Open Cloud Platform</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </button>
          <button
            onClick={() => {
              const el = document.getElementById("pricing-plans-section");
              if (el) el.scrollIntoView({ behavior: "smooth" });
            }}
            className="w-full sm:w-auto px-6 py-3.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 hover:border-slate-300 rounded-xl text-sm font-bold shadow-xs flex items-center justify-center gap-2 transition-all"
          >
            <span>Choose Your Plan</span>
          </button>
        </div>
      </div>"""

# Remove lines 467 to 509
new_content = '\n'.join(lines[:466]) + '\n' + replacement + '\n' + '\n'.join(lines[510:])

with open("src/components/LandingPage.tsx", "w") as f:
    f.write(new_content)
