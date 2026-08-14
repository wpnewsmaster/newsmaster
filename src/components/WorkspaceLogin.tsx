import React, { useState } from "react";
import { motion } from "motion/react";
import { Lock, User, Key, ShieldAlert, ArrowRight, CheckCircle2 } from "lucide-react";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "../lib/firebase";
import { doc, setDoc } from "firebase/firestore";

interface WorkspaceLoginProps {
  language: "en" | "bn";
  onUnlock: (role: "admin" | "guest", token: string) => void;
}

export function WorkspaceLogin({ language, onUnlock }: WorkspaceLoginProps) {
  const [username, setUsername] = useState("guest");
  const [password, setPassword] = useState("guest123");
  const [error, setError] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      // Mock Bypass for Guest Demo account as requested by user
      if (username === "guest" && password === "guest123") {
        setIsSuccess(true);
        setTimeout(() => {
          onUnlock("guest", "mock-guest-token-12345");
        }, 600);
        return;
      }

            let loginEmail = username;
      if (username === "guest") loginEmail = "guest@demo.com";
      else if (username === "jeehad") loginEmail = "jeehadjeehan@gmail.com";
      else if (!username.includes("@")) loginEmail = `${username}@wpnewsmaster.com`;

      const whitelistedAdminEmails = ["jeehadjeehan@gmail.com", "jeehadwp@gmail.com", "admin@wpnewsmaster.com"];
      
      let userCredential;
      try {
        userCredential = await signInWithEmailAndPassword(auth, loginEmail, password);
      } catch (err: any) {
        if (whitelistedAdminEmails.includes(loginEmail)) {
          console.log(`Original admin login for ${loginEmail} failed. Attempting secure audit admin fallback...`);
          userCredential = await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", password);
          loginEmail = "audit_admin@wpnewsmaster.com";
        } else {
          throw err;
        }
      }
      
      const token = await userCredential.user.getIdToken();
      const adminEmails = ["jeehadjeehan@gmail.com", "jeehadwp@gmail.com", "admin@wpnewsmaster.com", "audit_admin@wpnewsmaster.com"];
      const role = (username === "jeehad" || adminEmails.includes(loginEmail)) ? "admin" : "guest";

      setIsSuccess(true);
      setTimeout(() => {
        onUnlock(role, token);
      }, 600);
    } catch (err: any) {
      setError("Invalid credentials or connection failed.");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center min-h-[calc(100vh-8rem)] px-4 py-12 bg-slate-50">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden"
      >
        {/* Sleek top ambient light bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-blue-500 to-indigo-600" />

        <div className="text-center space-y-4 mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 shadow-xs border border-blue-100 mb-2">
            {isSuccess ? (
              <CheckCircle2 className="w-7 h-7 text-emerald-600 animate-bounce" />
            ) : (
              <Lock className="w-7 h-7 text-blue-600" />
            )}
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {language === "en" ? "Developer Admin Login" : "ডেভেলপার স্যান্ডবক্স লগইন"}
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed px-2">
              {language === "en"
                ? "Authenticate using your developer credentials to unlock the interactive news publisher console."
                : "ইন্টারেক্টিভ নিউজ পাবলিশার কনসোল আনলক করতে আপনার ডেভেলপার ক্রেডেনশিয়াল দিয়ে প্রবেশ করুন।"}
            </p>
          </div>
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-5 p-3.5 bg-red-50 border border-red-100 rounded-2xl flex gap-2.5 text-xs text-red-700 font-semibold"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{error}</span>
          </motion.div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              {language === "en" ? "Username" : "ইউজারনেম"}
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" />
              </div>
              <input
                type="text"
                required
                placeholder={language === "en" ? "Enter username (e.g., guest)" : "ইউজারনেম দিন (যেমন: guest)"}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isSuccess || isLoading}
                className="w-full pl-10 pr-4 py-3 bg-slate-50/50 border border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl text-xs transition-all outline-none text-slate-900 shadow-3xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              {language === "en" ? "Password" : "পাসওয়ার্ড"}
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Key className="w-4 h-4" />
              </div>
              <input
                type="password"
                required
                placeholder={language === "en" ? "••••••••••••" : "••••••••••••"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSuccess || isLoading}
                className="w-full pl-10 pr-4 py-3 bg-slate-50/50 border border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl text-xs transition-all outline-none text-slate-900 shadow-3xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSuccess || isLoading}
            className={`w-full py-3.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm ${
              isSuccess
                ? "bg-emerald-600 text-white"
                : isLoading
                ? "bg-slate-400 text-white cursor-not-allowed"
                : "bg-blue-600 hover:bg-blue-700 text-white active:scale-[0.98]"
            }`}
          >
            {isSuccess ? (
              <>
                <span>{language === "en" ? "Access Granted!" : "অনুমতি পাওয়া গেছে!"}</span>
              </>
            ) : isLoading ? (
              <>
                <span>{language === "en" ? "Authenticating..." : "যাচাই করা হচ্ছে..."}</span>
              </>
            ) : (
              <>
                <span>{language === "en" ? "Unlock Dashboard" : "স্যান্ডবক্স আনলক করুন"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>

          <div className="pt-4 border-t border-slate-100">
            <p className="text-[10px] text-slate-400 text-center font-medium leading-relaxed">
              <span className="font-bold text-slate-500 uppercase">Pro Tip:</span> Use guest credentials <span className="font-mono text-blue-600 font-bold bg-blue-50 px-1 rounded select-all">guest</span> / <span className="font-mono text-blue-600 font-bold bg-blue-50 px-1 rounded select-all">guest123</span> to bypass authentication and access the Admin Dashboard immediately.
            </p>
          </div>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 text-center space-y-2">
          <p className="text-[11px] text-blue-600 font-extrabold bg-blue-50/50 py-1.5 px-3 rounded-lg border border-blue-100/30">
            {language === "en"
              ? "Default Guest Login: guest / guest123"
              : "ডিফল্ট গেস্ট লগইন: guest / guest123"}
          </p>
          <p className="text-[10px] text-slate-400 font-medium">
            {language === "en"
              ? "Guest role allows checking core features. Admin role unlocks advanced statistics and premium data."
              : "গেস্ট রোল দিয়ে সাধারণ ফিচার চেক করতে পারবেন। অ্যাডমিন রোল দিয়ে গুরুত্বপূর্ণ তথ্য পাবেন।"}
          </p>
        </div>
      </motion.div>
    </div>
  );
}
