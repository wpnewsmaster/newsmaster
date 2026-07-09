import React, { useState, useEffect } from "react";
import { 
  X, CreditCard, CheckCircle2, ChevronRight, Hash, Copy, Loader2, ArrowRight, Mail, Lock, User, KeyRound, Check, Info, ShieldCheck, Eye, EyeOff, QrCode, Phone, UploadCloud, Trash2, FileText, AlertCircle, Zap, ExternalLink, Sparkles
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { SimulatorService } from "../lib/simulator-service";
import { CustomerUser } from "../lib/auth-service";
import { Plan, PaymentMethod } from "../types";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedTierId: string;
  language: "en" | "bn";
  user: CustomerUser | null;
  onSuccess: (email: string, license: string) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  selectedTierId,
  language,
  user,
  onSuccess
}) => {
  const [step, setStep] = useState<"form" | "success">("form");
  const [loading, setLoading] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [allWallets, setAllWallets] = useState<PaymentMethod[]>([]);
  const [filteredWallets, setFilteredWallets] = useState<PaymentMethod[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [instantLicenseKey, setInstantLicenseKey] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const [formData, setFormData] = useState({
    username: "",
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    domain: "",
    transactionId: "",
    senderNumber: "",
    notes: ""
  });

  const [paymentMethod, setPaymentMethod] = useState<string>("");

  const plan = plans.find(p => p.id === selectedTierId) || plans[0] || { id: "trial", name: "Loading...", price: 0, duration: "..." };
  const isTrial = plan.price === 0;

  useEffect(() => {
    const loadData = async () => {
      try {
        const [fetchedPlans, fetchedWallets] = await Promise.all([
          SimulatorService.getPlans() as Promise<Plan[]>,
          SimulatorService.getPaymentMethods() as Promise<PaymentMethod[]>
        ]);
        setPlans(fetchedPlans);
        setAllWallets(fetchedWallets);
      } catch (err) {
        console.error("Failed to load checkout data:", err);
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    if (plan && allWallets.length > 0) {
      const allowed = plan.allowedWallets || [];
      const filtered = allWallets.filter(w => 
        w.status === "active" && 
        (allowed.length === 0 || allowed.includes(w.id)) &&
        (!w.allowedPlans || w.allowedPlans.length === 0 || w.allowedPlans.includes(plan.id))
      );
      setFilteredWallets(filtered);
      if (filtered.length > 0) {
        setPaymentMethod(filtered[0].id);
      }
    }
  }, [plan, allWallets]);

  useEffect(() => {
    if (isOpen) {
      const fetchInvoice = async () => {
        const inv = await SimulatorService.generateInvoiceNumber();
        setInvoiceNumber(inv);
      };
      fetchInvoice();
      
      // Pre-fill if user is logged in
      if (user) {
        setFormData(prev => ({
          ...prev,
          fullName: user.name || "",
          email: user.email || "",
          username: user.username || ""
        }));
      }
    }
  }, [isOpen, user]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement> | React.DragEvent) => {
    let file: File | undefined;
    
    if ('dataTransfer' in e) {
      e.preventDefault();
      setIsDragging(false);
      file = e.dataTransfer.files[0];
    } else {
      file = (e.target as HTMLInputElement).files?.[0];
    }

    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setScreenshot(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (user?.isGuest) {
      alert("Guest Mode: Ordering and payments are disabled.");
      return;
    }

    if (!user && formData.password !== formData.confirmPassword) {
      alert(language === "bn" ? "পাসওয়ার্ড ম্যাচ করেনি!" : "Passwords do not match!");
      return;
    }

    setLoading(true);
    try {
      const result = await SimulatorService.submitOrder({
        ...formData,
        userId: user?.uid || null,
        planId: plan.id,
        planName: plan.name,
        amount: plan.price,
        paymentMethodId: paymentMethod,
        paymentMethodName: filteredWallets.find(w => w.id === paymentMethod)?.name || paymentMethod,
        screenshot,
        invoiceNumber,
        durationDays: plan.durationDays,
        downloadLimit: plan.downloadLimit,
        aiQuota: plan.aiQuota,
        prefix: plan.prefix,
        pattern: plan.pattern,
        status: isTrial ? "approved" : "under_review",
        timestamp: new Date().toISOString()
      });

      if (isTrial && result.licenseKey) {
        setInstantLicenseKey(result.licenseKey);
      }

      setStep("success");
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Checkout failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert(language === "bn" ? "কপি করা হয়েছে!" : "Copied to clipboard!");
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
      />
      
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-5xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col md:flex-row max-h-[90vh]"
      >
        <div className="absolute top-6 right-6 z-10">
          <button 
            onClick={onClose}
            className="p-2 bg-white/80 hover:bg-white rounded-full text-slate-400 hover:text-slate-900 shadow-sm border border-slate-100 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === "form" ? (
          <>
            {/* Left Column: Register Form */}
            <div className="flex-1 p-8 md:p-12 overflow-y-auto border-r border-slate-100">
              <div className="mb-8 space-y-2">
                <h2 className="text-3xl font-black text-slate-900 tracking-tight">
                  {user ? (language === "bn" ? "অর্ডার তথ্য" : "Order Information") : (language === "bn" ? "একাউন্ট তৈরি করুন" : "Create Your Account")}
                </h2>
                <p className="text-slate-500 text-sm font-medium">
                  {user 
                    ? (language === "bn" ? "আপনার প্রোফাইল তথ্য ব্যবহার করা হচ্ছে।" : "Using your existing profile information.") 
                    : (language === "bn" ? "আপনার ব্যক্তিগত কাস্টমার পোর্টাল একাউন্ট সেটআপ করুন।" : "Set up your personal customer portal account.")
                  }
                </p>
              </div>

              <form id="checkout-registration-form" onSubmit={handleSubmit} className="space-y-5">
                {user ? (
                  <div className="bg-blue-50 border border-blue-100 rounded-2xl p-6 space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-blue-600 shadow-sm">
                        <User className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="text-xs font-black text-blue-400 uppercase tracking-widest">Logged In As</div>
                        <div className="text-lg font-black text-slate-900 leading-tight">{user.name}</div>
                        <div className="text-xs text-slate-500 font-medium">{user.email}</div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Username</label>
                        <div className="relative group">
                          <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                          <input
                            type="text"
                            name="username"
                            required
                            placeholder="e.g. newsmaster71"
                            value={formData.username}
                            onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                            className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Full Name</label>
                        <div className="relative group">
                          <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                          <input
                            type="text"
                            name="fullName"
                            required
                            placeholder="e.g. Rakib Ahmed"
                            value={formData.fullName}
                            onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                            className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all text-sm font-semibold"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Email Address</label>
                      <div className="relative group">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                        <input
                          type="email"
                          name="email"
                          required
                          placeholder="rakib@example.com"
                          value={formData.email}
                          onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                          className="w-full pl-11 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all text-sm font-semibold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Password</label>
                        <div className="relative group">
                          <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                          <input
                            type={showPassword ? "text" : "password"}
                            name="password"
                            required
                            placeholder="••••••••"
                            value={formData.password}
                            onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                            className="w-full pl-11 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all text-sm font-semibold"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Confirm Password</label>
                        <div className="relative group">
                          <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                          <input
                            type={showPassword ? "text" : "password"}
                            name="confirmPassword"
                            required
                            placeholder="••••••••"
                            value={formData.confirmPassword}
                            onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                            className="w-full pl-11 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all text-sm font-semibold"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {!isTrial && (
                  <div className="pt-8 space-y-6">
                    <div className="flex items-center gap-3">
                      <div className="h-px flex-1 bg-slate-100" />
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">Payment Guide</span>
                      <div className="h-px flex-1 bg-slate-100" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {filteredWallets.length === 0 ? (
                        <div className="col-span-full py-4 text-center text-xs text-slate-400 italic">
                          No payment wallets assigned to this plan. Please contact support.
                        </div>
                      ) : (
                        filteredWallets.map((wallet) => (
                          <div key={wallet.id} className={`bg-slate-50 border rounded-2xl p-4 space-y-3 transition-all ${paymentMethod === wallet.id ? 'border-blue-500 shadow-sm' : 'border-slate-200'}`}>
                            <div className="flex justify-between items-start">
                              <div className="text-[10px] font-black text-blue-600 uppercase tracking-wider">{wallet.name}</div>
                              <QrCode className="w-4 h-4 text-slate-300" />
                            </div>
                            
                            {wallet.qrCodeUrl && (
                              <div className="flex justify-center py-1">
                                <img 
                                  src={wallet.qrCodeUrl} 
                                  alt={`${wallet.name} QR Code`} 
                                  className="w-24 h-24 object-contain rounded-lg border border-slate-100 bg-white p-1"
                                />
                              </div>
                            )}

                            <div className="space-y-1">
                              <div className="text-xs font-black text-slate-900">{wallet.number}</div>
                              <div className="text-[8px] text-slate-400 font-bold uppercase">{wallet.type}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setPaymentMethod(wallet.id);
                                copyToClipboard(wallet.number);
                              }}
                              className="w-full py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-black text-slate-600 hover:bg-slate-50 transition-colors flex items-center justify-center gap-1.5"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copy & Select</span>
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl flex gap-3">
                      <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-amber-800 font-medium leading-relaxed">
                        প্রথমে আপনার পছন্দের ওয়ালেটে গিয়ে উপরোক্ত নাম্বারে <b>৳{plan.price.toLocaleString()}</b> পেমেন্ট করুন। তারপর নিচের ফরমে পেমেন্ট তথ্য দিন।
                      </p>
                    </div>
                  </div>
                )}
              </form>
            </div>

            {/* Right Column: Plan Summary & Payment */}
            <div className="w-full md:w-[450px] bg-slate-50/50 p-8 md:p-12 overflow-y-auto flex flex-col">
              <div className="mb-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-black text-slate-900 tracking-tight">Order Summary</h3>
                  <span className="text-[10px] font-mono font-bold text-slate-400 bg-white border border-slate-100 px-2 py-0.5 rounded-lg">{invoiceNumber}</span>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/10">
                      <Zap className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{plan.name}</h4>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{plan.duration}</p>
                    </div>
                    <div className="ml-auto text-right">
                      <div className="text-lg font-black text-slate-900">৳{plan.price.toLocaleString()}</div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">TOTAL BDT</div>
                    </div>
                  </div>
                </div>

                {/* Primary Domain Field (Visible for both Trial and Paid) */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Primary Domain (Required)</label>
                  <div className="relative group">
                    <ExternalLink className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                    <input
                      type="text"
                      name="domain"
                      required
                      placeholder="example.com"
                      value={formData.domain}
                      onChange={handleInputChange}
                      className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all text-sm font-semibold"
                    />
                  </div>
                  {isTrial ? (
                    <p className="text-[10px] text-slate-400 mt-1 ml-1">One free trial is allowed per domain.</p>
                  ) : (
                    <p className="text-[10px] text-slate-400 mt-1 ml-1">Your license will be permanently linked to this domain.</p>
                  )}
                </div>
              </div>

              {!isTrial && (
                <div className="flex-1 space-y-6">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Select Payment Method</label>
                    <div className="grid grid-cols-4 gap-2">
                      {filteredWallets.map(method => (
                        <button
                          key={method.id}
                          onClick={() => setPaymentMethod(method.id)}
                          className={`py-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 group ${
                            paymentMethod === method.id 
                              ? 'border-blue-600 bg-blue-50/50 shadow-sm' 
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center ${paymentMethod === method.id ? 'text-blue-600' : 'text-slate-300'}`}>
                            {method.name.toLowerCase().includes("bkash") && <div className="text-[10px] font-black">b</div>}
                            {method.name.toLowerCase().includes("nagad") && <div className="text-[10px] font-black">n</div>}
                            {method.name.toLowerCase().includes("rocket") && <div className="text-[10px] font-black">r</div>}
                            {!["bkash", "nagad", "rocket"].some(n => method.name.toLowerCase().includes(n)) && <CreditCard className="w-4 h-4" />}
                          </div>
                          <span className={`text-[8px] font-black uppercase tracking-wider truncate w-full px-1 text-center ${paymentMethod === method.id ? 'text-blue-700' : 'text-slate-400'}`}>
                            {method.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Sender Number</label>
                        <div className="relative group">
                          <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                          <input
                            type="text"
                            name="senderNumber"
                            required={!isTrial}
                            placeholder="01XXXXXXXXX"
                            value={formData.senderNumber}
                            onChange={(e) => setFormData(prev => ({ ...prev, senderNumber: e.target.value }))}
                            className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all text-sm font-semibold"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Transaction ID</label>
                        <div className="relative group">
                          <Hash className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                          <input
                            type="text"
                            name="transactionId"
                            required={!isTrial}
                            placeholder="e.g. TRX12345678"
                            value={formData.transactionId}
                            onChange={(e) => setFormData(prev => ({ ...prev, transactionId: e.target.value }))}
                            className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all text-sm font-semibold"
                          />
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Notes (Optional)</label>
                      <div className="relative group">
                        <FileText className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                        <input
                          type="text"
                          name="notes"
                          placeholder="Any extra info..."
                          value={formData.notes}
                          onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                          className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none transition-all text-sm font-semibold"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Proof of Payment</label>
                      <div 
                        className={`relative group border-2 border-dashed rounded-xl transition-all ${
                          isDragging ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'
                        }`}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleScreenshotChange}
                      >
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleScreenshotChange}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          id="screenshot-upload"
                          required={!isTrial && !screenshot}
                        />
                        <div className="flex flex-col items-center justify-center py-6">
                          {screenshot ? (
                            <div className="relative group/img">
                              <img src={screenshot} alt="Payment proof" className="h-20 w-20 object-cover rounded-lg border border-slate-200" />
                              <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover/img:opacity-100 flex items-center justify-center transition-opacity rounded-lg">
                                <Trash2 className="w-5 h-5 text-white" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setScreenshot(null); }} />
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 group-hover:text-blue-500 group-hover:bg-blue-50 transition-colors mb-2">
                                <UploadCloud className="w-6 h-6" />
                              </div>
                              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                Drag & Drop or Click
                              </span>
                              <span className="text-[8px] text-slate-400 font-bold mt-1">PNG, JPG up to 5MB</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-8">
                <button
                  form="checkout-registration-form"
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-black text-sm uppercase tracking-widest rounded-2xl shadow-xl shadow-blue-500/25 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      <ShieldCheck className="w-5 h-5" />
                      <span>{isTrial ? "Start Free Trial" : "Pay & Register"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="w-full p-12 text-center space-y-8 flex flex-col items-center justify-center">
            <div className="w-24 h-24 bg-emerald-50 text-emerald-600 rounded-[2rem] flex items-center justify-center shadow-lg shadow-emerald-500/10 border border-emerald-100">
              <CheckCircle2 className="w-12 h-12" />
            </div>
            
            <div className="max-w-md space-y-4">
              <h2 className="text-3xl font-black text-slate-900 tracking-tight">Registration Complete!</h2>
              <p className="text-slate-600 font-medium leading-relaxed">
                {isTrial 
                  ? "We've received your Free Trial request. Our team will verify your domain and approve your license shortly." 
                  : "We've received your manual payment details. Our team will verify and approve your license shortly."}
              </p>
            </div>

            {isTrial && instantLicenseKey && (
              <div className="w-full max-w-sm p-6 bg-slate-50 rounded-[2rem] border border-slate-200 space-y-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Your License Key</p>
                <div className="flex items-center justify-between bg-white border border-slate-200 rounded-2xl p-4 font-mono shadow-inner">
                  <span className="text-sm font-bold text-slate-800">{instantLicenseKey}</span>
                  <button onClick={() => copyToClipboard(instantLicenseKey)} className="p-2 hover:bg-slate-50 rounded-lg text-blue-600 transition-colors">
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={() => {
                setStep("form");
                onSuccess(formData.email, instantLicenseKey);
              }}
              className="px-12 py-4 bg-slate-900 hover:bg-slate-800 text-white font-black text-sm uppercase tracking-widest rounded-2xl transition-all shadow-lg"
            >
              Continue to Platform
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
