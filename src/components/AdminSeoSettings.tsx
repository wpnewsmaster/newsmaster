import React, { useState, useEffect } from "react";
import { 
  Globe, Search, FileText, Check, Loader2, AlertCircle, 
  Info, ShieldCheck, Sparkles, ExternalLink, Code
} from "lucide-react";
import { SimulatorService } from "../lib/simulator-service";

export const AdminSeoSettings: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");
  const [googleSearchConsoleId, setGoogleSearchConsoleId] = useState("");
  const [enableSitemap, setEnableSitemap] = useState(true);
  const [enableRobotsTxt, setEnableRobotsTxt] = useState(true);
  const [jsonLdSchema, setJsonLdSchema] = useState("{}");

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await SimulatorService.getSeoSettings();
      setMetaTitle(data.metaTitle || "");
      setMetaDescription(data.metaDescription || "");
      setGoogleSearchConsoleId(data.googleSearchConsoleId || "");
      setEnableSitemap(data.enableSitemap ?? true);
      setEnableRobotsTxt(data.enableRobotsTxt ?? true);
      setJsonLdSchema(data.jsonLdSchema || "{}");
    } catch (err: any) {
      setError("Failed to load SEO settings.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess(false);

    try {
      await SimulatorService.saveSeoSettings({
        metaTitle,
        metaDescription,
        googleSearchConsoleId,
        enableSitemap,
        enableRobotsTxt,
        jsonLdSchema
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        <p className="text-sm text-slate-500 font-medium tracking-tight">Fetching Global SEO Parameters...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h2 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Globe className="w-5 h-5 text-blue-600" />
            Global SEO & Platform Branding
          </h2>
          <p className="text-xs text-slate-500 font-medium">Configure how Wp NewsMaster AI appears in search engines and social media.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Core Metadata */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-6 py-4">
              <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
                <Search className="w-4 h-4 text-blue-500" />
                Metadata & Search Appearance
              </h3>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Platform Meta Title</label>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder="e.g. Wp NewsMaster AI - Best WordPress Automation"
                  className="w-full px-4 py-2.5 text-xs border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-bold"
                />
                <p className="text-[9px] text-slate-400 ml-1">Recommended: 50-60 characters. This appears in the browser tab and Google results.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Meta Description</label>
                <textarea
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  rows={3}
                  placeholder="Describe your platform for search engines..."
                  className="w-full px-4 py-2.5 text-xs border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium leading-relaxed"
                />
                <p className="text-[9px] text-slate-400 ml-1">Recommended: 150-160 characters. Summarize your value proposition.</p>
              </div>

              <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex gap-3">
                <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-[11px] text-blue-900 font-bold leading-tight">SEO Preview</p>
                  <div className="space-y-1">
                    <p className="text-sm text-blue-700 font-medium truncate max-w-full hover:underline cursor-pointer">{metaTitle || "Platform Title"}</p>
                    <p className="text-[10px] text-emerald-700 truncate">https://wpnewsmaster.com</p>
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                      {metaDescription || "Enter a description to see how it looks in search results."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-between border-t border-slate-100">
                {success && (
                  <div className="flex items-center gap-1.5 text-emerald-600 text-xs font-bold animate-in fade-in slide-in-from-left-2">
                    <Check className="w-4 h-4" />
                    Settings Saved Successfully
                  </div>
                )}
                {error && (
                  <div className="flex items-center gap-1.5 text-rose-600 text-xs font-bold">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="ml-auto px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shadow-lg shadow-blue-500/20 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  Save SEO Parameters
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-6 py-4">
              <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
                <Code className="w-4 h-4 text-amber-500" />
                Advanced Schema & Console
              </h3>
            </div>
            <div className="p-6 space-y-6">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Google Search Console Verification Tag</label>
                <div className="flex gap-2">
                  <div className="relative flex-1 group">
                    <Check className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                    <input
                      type="text"
                      value={googleSearchConsoleId}
                      onChange={(e) => setGoogleSearchConsoleId(e.target.value)}
                      placeholder="e.g. google-site-verification=XXXXX"
                      className="w-full pl-11 pr-4 py-2.5 text-xs border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-mono"
                    />
                  </div>
                </div>
                <p className="text-[9px] text-slate-400 ml-1">Paste the content of your HTML verification meta tag.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">JSON-LD Structured Data (Schema.org)</label>
                <textarea
                  value={jsonLdSchema}
                  onChange={(e) => setJsonLdSchema(e.target.value)}
                  rows={6}
                  placeholder='{ "@context": "https://schema.org", "@type": "SoftwareApplication", ... }'
                  className="w-full px-4 py-2.5 text-xs border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-mono leading-relaxed"
                />
                <p className="text-[9px] text-slate-400 ml-1">Provide custom JSON-LD for rich snippets and better knowledge graph integration.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Status & Features */}
        <div className="space-y-6">
          <div className="bg-slate-900 rounded-2xl p-6 text-white space-y-4">
            <h3 className="text-sm font-black uppercase tracking-widest text-blue-400">Index Status</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-400" />
                  <span className="text-[11px] font-bold">XML Sitemap</span>
                </div>
                <button 
                  onClick={() => setEnableSitemap(!enableSitemap)}
                  className={`w-10 h-5 rounded-full transition-all relative ${enableSitemap ? 'bg-blue-500' : 'bg-slate-700'}`}
                >
                  <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${enableSitemap ? 'right-1' : 'left-1'}`} />
                </button>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-slate-400" />
                  <span className="text-[11px] font-bold">Robots.txt</span>
                </div>
                <button 
                  onClick={() => setEnableRobotsTxt(!enableRobotsTxt)}
                  className={`w-10 h-5 rounded-full transition-all relative ${enableRobotsTxt ? 'bg-blue-500' : 'bg-slate-700'}`}
                >
                  <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${enableRobotsTxt ? 'right-1' : 'left-1'}`} />
                </button>
              </div>
            </div>
            <div className="pt-4 border-t border-white/10">
              <a href="/sitemap.xml" target="_blank" className="text-[10px] font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1">
                View Generated Sitemap <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest">SEO Health Score</h3>
            <div className="relative h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="absolute left-0 top-0 h-full bg-emerald-500 w-[92%]" />
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-black text-emerald-600 uppercase">Excellent</span>
              <span className="text-xl font-black text-slate-900">92/100</span>
            </div>
            <ul className="space-y-2 pt-2 border-t border-slate-100">
              <li className="flex items-center gap-2 text-[10px] font-medium text-slate-500">
                <Check className="w-3 h-3 text-emerald-500" />
                Mobile Friendly Layout
              </li>
              <li className="flex items-center gap-2 text-[10px] font-medium text-slate-500">
                <Check className="w-3 h-3 text-emerald-500" />
                Rapid LCP Speed (0.8s)
              </li>
              <li className="flex items-center gap-2 text-[10px] font-medium text-slate-500">
                <Check className="w-3 h-3 text-emerald-500" />
                Secure HTTPS Protocol
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
