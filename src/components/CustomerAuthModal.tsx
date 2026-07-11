import React, { useState, useEffect } from "react";
import { X, Lock, Mail, User, ShieldCheck, KeyRound, ArrowRight, Eye, EyeOff, Loader2, Info } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { AuthService, CustomerUser } from "../lib/auth-service";

interface CustomerAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user: CustomerUser) => void;
  onLoginSuccess?: (user: CustomerUser) => void;
  initialMode?: "login" | "register" | "forgot";
  initialTab?: "login" | "register" | "forgot";
}

export const CustomerAuthModal: React.FC<CustomerAuthModalProps> = ({ 
  isOpen, 
  onClose, 
  onSuccess,
  onLoginSuccess,
  initialMode = "login",
  initialTab
}) => {
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  
  // Input fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  
  // Password reset fields
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [simulatedResetCode, setSimulatedResetCode] = useState<string | null>(null);

  // Sync mode when modal opens or initialTab/initialMode changes
  useEffect(() => {
    if (isOpen) {
      const startingMode = initialTab || initialMode || "login";
      setMode(startingMode as any);
      setError(null);
      setSuccessMsg(null);
    }
  }, [isOpen, initialTab, initialMode]);

  const togglePasswordVisibility = () => setShowPassword(!showPassword);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) {
      setError("Please fill in all registration fields.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const user = await AuthService.register(name, email, password, remember);
      if (onSuccess) {
        onSuccess(user);
      } else if (onLoginSuccess) {
        onLoginSuccess(user);
      }
      onClose();
    } catch (err: any) {
      setError(err.message || "Registration failed. Try a different email.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const user = await AuthService.login(email, password);
      if (onSuccess) {
        onSuccess(user);
      } else if (onLoginSuccess) {
        onLoginSuccess(user);
      }
      onClose();
    } catch (err: any) {
      setError(err.message || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError("Please enter your email address.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const code = await AuthService.forgotPassword(email);
      setSimulatedResetCode(code);
      setSuccessMsg("Verification code has been generated! For development, we've filled it in below.");
      setResetCode(code); // Pre-fill reset code for convenience in sandbox env
      setTimeout(() => {
        setMode("reset");
        setSuccessMsg(null);
      }, 2500);
    } catch (err: any) {
      setError(err.message || "No account associated with this email.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !resetCode || !newPassword) {
      setError("All fields are required to reset password.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await AuthService.resetPassword(resetCode, newPassword);
      setSuccessMsg("Your password was updated successfully! Redirecting to Login...");
      setTimeout(() => {
        setMode("login");
        setSuccessMsg(null);
        setPassword("");
        setResetCode("");
        setNewPassword("");
        setSimulatedResetCode(null);
      }, 2000);
    } catch (err: any) {
      setError(err.message || "Invalid or expired verification code.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="bg-white border border-slate-200 shadow-2xl rounded-3xl w-full max-w-md overflow-hidden flex flex-col relative"
        id="customer-auth-modal-card"
      >
        {/* Close Button */}
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-xl transition-all cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="p-6 sm:p-8 flex-1">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 mb-3">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-black text-slate-900 tracking-tight">
              {mode === "login" && "Sign In to Portal"}
              {mode === "register" && "Create Customer Account"}
              {mode === "forgot" && "Forgot Your Password?"}
              {mode === "reset" && "Reset Your Password"}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {mode === "login" && "Access your premium licenses, download plugins, and verify invoices."}
              {mode === "register" && "Register to secure your premium trial and place order invoices."}
              {mode === "forgot" && "Enter your email address to generate a secure reset verification code."}
              {mode === "reset" && "Enter the 6-digit verification code and your new password."}
            </p>
          </div>

          {/* Feedback Messages */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div 
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-100 text-xs text-rose-600 font-medium"
              >
                {error}
              </motion.div>
            )}
            {successMsg && (
              <motion.div 
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-100 text-xs text-emerald-600 font-semibold"
              >
                {successMsg}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Form Content */}
          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="email"
                    required
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Password</label>
                  <button 
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-700 transition-all cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-10 py-2.5 text-xs focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium"
                  />
                  <button
                    type="button"
                    onClick={togglePasswordVisibility}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center">
                <input 
                  type="checkbox"
                  id="remember-login-chk"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-3.5 h-3.5 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="remember-login-chk" className="ml-2 text-xs text-slate-500 font-medium cursor-pointer">
                  Remember this login on this device
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs tracking-wide shadow-sm shadow-blue-500/15 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Sign In to My Account"}
              </button>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-100"></div>
                </div>
                <div className="relative flex justify-center text-[10px] uppercase font-black tracking-widest text-slate-400">
                  <span className="bg-white px-3">or</span>
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  setLoading(true);
                  setError(null);
                  try {
                    const user = { uid: "guest-uid-12345", email: "guest@demo.com", name: "Guest Explorer", username: "guest", role: "customer", isGuest: true } as any;
                    if (onSuccess) onSuccess(user);
                    else if (onLoginSuccess) onLoginSuccess(user);
                    onClose();
                  } catch (err: any) {
                    setError("Guest login failed.");
                  } finally {
                    setLoading(false);
                  }
                }}
                className="w-full py-3 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold rounded-xl text-xs tracking-wide flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <Eye className="w-4 h-4 text-blue-500" />
                Explore Guest Demo (Read Only)
              </button>

              <div className="text-center pt-2">
                <p className="text-xs text-slate-500">
                  New client?{" "}
                  <button 
                    type="button"
                    onClick={() => setMode("register")}
                    className="font-bold text-blue-600 hover:text-blue-700"
                  >
                    Create an account
                  </button>
                </p>
              </div>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text"
                    required
                    placeholder="Your Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="email"
                    required
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="Create a strong password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-10 py-2.5 text-xs focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium"
                  />
                  <button
                    type="button"
                    onClick={togglePasswordVisibility}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center">
                <input 
                  type="checkbox"
                  id="remember-reg-chk"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-3.5 h-3.5 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="remember-reg-chk" className="ml-2 text-xs text-slate-500 font-medium cursor-pointer">
                  Remember this login on this device
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs tracking-wide shadow-sm shadow-blue-500/15 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Register & Get Auto-Logged In"}
              </button>

              <div className="text-center pt-2">
                <p className="text-xs text-slate-500">
                  Already have an account?{" "}
                  <button 
                    type="button"
                    onClick={() => setMode("login")}
                    className="font-bold text-blue-600 hover:text-blue-700"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Account Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="email"
                    required
                    placeholder="Enter your registered email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs tracking-wide shadow-sm shadow-blue-500/15 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Request Reset verification code"}
              </button>

              <div className="text-center pt-2">
                <button 
                  type="button"
                  onClick={() => setMode("login")}
                  className="text-xs font-bold text-slate-500 hover:text-slate-700"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleReset} className="space-y-4">
              {simulatedResetCode && (
                <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl flex items-start gap-2 text-[11px] text-amber-700 mb-2">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Sandbox reset code: </span>
                    <span className="font-mono bg-white border border-amber-200 rounded px-1.5 py-0.5 text-xs font-black">{simulatedResetCode}</span>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Reset verification code</label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text"
                    required
                    placeholder="6-Digit Code"
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="Enter your new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-10 py-2.5 text-xs focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all font-medium"
                  />
                  <button
                    type="button"
                    onClick={togglePasswordVisibility}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs tracking-wide shadow-sm shadow-emerald-500/15 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify Code & Change Password"}
              </button>

              <div className="text-center pt-2">
                <button 
                  type="button"
                  onClick={() => setMode("login")}
                  className="text-xs font-bold text-slate-500 hover:text-slate-700"
                >
                  Cancel and Sign In
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
};
