import React, { useState, useEffect } from "react";
import { 
  FileText, Clock, CheckCircle2, XCircle, AlertCircle, Copy, Download, Hash, Calendar, CreditCard,
  MessageSquare, ChevronRight, Loader2, RefreshCw, Trash2, ShieldCheck, ListTodo, Info, Gem, Bell,
  ShieldAlert, Sliders, Terminal, HelpCircle, User, Settings, KeyRound, Save, Check, Eye
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Order, OrderStatus, Notification, PaymentSubmission } from "../types/orders";
import { getApiUrl } from "../lib/api-helper";
import { OrderService } from "../lib/order-service";
import { AuthService, CustomerUser } from "../lib/auth-service";

interface CustomerDashboardPortalProps {
  user: CustomerUser;
  onLogout: () => void;
  language?: "en" | "bn";
}

export const CustomerDashboardPortal: React.FC<CustomerDashboardPortalProps> = ({ 
  user, 
  onLogout, 
  language = "en" 
}) => {
  const [activeTab, setActiveTab] = useState<
    "overview" | "orders" | "invoices" | "payments" | "notifications" | "licenses" | "profile" | "security"
  >("overview");
  
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [submissions, setSubmissions] = useState<{ [orderId: string]: PaymentSubmission }>({});
  const [loading, setLoading] = useState(true);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);

  // Modal States
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<Order | null>(null);
  const [selectedStatusOrder, setSelectedStatusOrder] = useState<Order | null>(null);
  const [selectedScreenshotUrl, setSelectedScreenshotUrl] = useState<string | null>(null);
  const [showPaymentForm, setShowPaymentForm] = useState<Order | null>(null);

  // Profile Inputs
  const [profileName, setProfileName] = useState(user.name);
  const [profileMsg, setProfileMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  
  // Settings Inputs
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [settingsMsg, setSettingsMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Payment Form Fields
  const [paymentData, setPaymentData] = useState({
    method: "bKash",
    transactionId: "",
    senderNumber: "",
    paymentDate: new Date().toISOString().split("T")[0],
    notes: "",
    screenshotUrl: ""
  });

  // Translation Map
  const t = {
    en: {
      overview: "Overview",
      myOrders: "My Orders",
      invoices: "Invoices",
      paymentHistory: "Payment History",
      notifications: "Notifications",
      myLicenses: "My Licenses",
      profile: "Profile",
      security: "Security",
      logout: "Logout",
      pendingMessage: "Your payment is waiting for admin verification.",
      welcome: "Welcome back",
      activeLicenses: "Active Licenses",
      pendingPayments: "Pending Payments",
      totalSpent: "Total Spent",
      unreadNotifications: "Unread Notifications",
      recentOrders: "Recent Orders",
      noOrders: "You don't have any orders yet.",
      orderId: "Order ID",
      invoiceNumber: "Invoice Number",
      date: "Date",
      tier: "Plan / Tier",
      amount: "Amount",
      status: "Status",
      actions: "Actions",
      viewInvoice: "View Invoice",
      viewStatus: "View Payment Status",
      downloadReceipt: "Download Receipt",
      viewScreenshot: "View Screenshot",
      submittedScreenshot: "Submitted Screenshot",
      paymentMethod: "Payment Method",
      senderNumber: "Sender Number",
      transactionId: "Transaction ID",
      submittedAt: "Submitted At",
      copyKey: "Copy Key",
      copied: "Copied!",
      validActive: "Valid & Active",
      awaitingVerification: "Awaiting Verification",
      noLicenses: "No active licenses yet.",
      trialDesc: "Trial licenses are approved immediately.",
      premiumDesc: "Premium licenses will appear here after admin approval.",
      payNow: "Pay Now",
      cancel: "Cancel",
      submitPayment: "Submit Payment Details",
      senderWallet: "Sender Wallet Number",
      trxId: "Transaction ID (TrxID)",
      paymentDate: "Payment Date",
      notes: "Optional notes / References",
      profileUpdate: "Update Display Name",
      passwordUpdate: "Update Account Password",
      displayName: "Display Name",
      currentPassword: "Current Password",
      newPassword: "New Password",
      confirmPassword: "Confirm New Password",
    },
    bn: {
      overview: "ওভারভিউ",
      myOrders: "আমার অর্ডারসমূহ",
      invoices: "ইনভয়েসসমূহ",
      paymentHistory: "পেমেন্ট হিস্ট্রি",
      notifications: "নোটিফিকেশনসমূহ",
      myLicenses: "আমার লাইসেন্সসমূহ",
      profile: "আমার প্রোফাইল",
      security: "সিকিউরিটি সেটিংস",
      logout: "লগ আউট",
      pendingMessage: "Your payment is waiting for admin verification.",
      welcome: "স্বাগতম",
      activeLicenses: "সক্রিয় লাইসেন্স",
      pendingPayments: "পেন্ডিং পেমেন্ট",
      totalSpent: "মোট খরচ",
      unreadNotifications: "অপঠিত নোটিফিকেশন",
      recentOrders: "সাম্প্রতিক অর্ডারসমূহ",
      noOrders: "আপনার কোনো অর্ডার নেই।",
      orderId: "অর্ডার আইডি",
      invoiceNumber: "ইনভয়েস নম্বর",
      date: "তারিখ",
      tier: "প্ল্যান / টায়ার",
      amount: "মূল্য",
      status: "অবস্থা",
      actions: "অ্যাকশন",
      viewInvoice: "ইনভয়েস দেখুন",
      viewStatus: "পেমেন্ট স্ট্যাটাস দেখুন",
      downloadReceipt: "রিসিপ্ট ডাউনলোড",
      viewScreenshot: "স্ক্রিনশট দেখুন",
      submittedScreenshot: "জমা দেওয়া স্ক্রিনশট",
      paymentMethod: "পেমেন্ট মাধ্যম",
      senderNumber: "প্রেরক নম্বর",
      transactionId: "ট্রানজেকশন আইডি",
      submittedAt: "জমা দেওয়ার সময়",
      copyKey: "কি কপি করুন",
      copied: "কপি হয়েছে!",
      validActive: "সক্রিয় ও বৈধ",
      awaitingVerification: "ভেরিফিকেশন অপেক্ষমাণ",
      noLicenses: "কোনো সক্রিয় লাইসেন্স নেই।",
      trialDesc: "ট্রায়াল লাইসেন্স অবিলম্বে সক্রিয় হয়।",
      premiumDesc: "এডমিন অনুমোদনের পর প্রিমিয়াম লাইসেন্স এখানে দেখা যাবে।",
      payNow: "পেমেন্ট করুন",
      cancel: "বাতিল",
      submitPayment: "পেমেন্ট তথ্য জমা দিন",
      senderWallet: "প্রেরক ওয়ালেট নম্বর",
      trxId: "ট্রানজেকশন আইডি (TrxID)",
      paymentDate: "পেমেন্টের তারিখ",
      notes: "ঐচ্ছিক নোট / রেফারেন্স",
      profileUpdate: "ডিসপ্লে নাম পরিবর্তন",
      passwordUpdate: "পাসওয়ার্ড পরিবর্তন",
      displayName: "ডিসপ্লে নাম",
      currentPassword: "বর্তমান পাসওয়ার্ড",
      newPassword: "নতুন পাসওয়ার্ড",
      confirmPassword: "নতুন পাসওয়ার্ড নিশ্চিত করুন",
    }
  };

  const currentLang = language === "bn" ? "bn" : "en";
  const translations = t[currentLang];

  // Helper to format BDT dynamically to USD if language is "en"
  const formatCurrency = (amountInBdt: number) => {
    if (language === "en") {
      const usdAmount = amountInBdt / 118;
      return `$${usdAmount.toFixed(2)}`;
    }
    return `৳${amountInBdt.toLocaleString()}`;
  };

  useEffect(() => {
    setLoading(true);
    setNotifLoading(true);

    const unsubOrders = OrderService.listenToUserOrders(user.uid, (userOrders) => {
      setOrders(userOrders);
      
      const submissionsMap: { [orderId: string]: PaymentSubmission } = {};
      userOrders.forEach((order) => {
        if (order.transactionId || order.paymentMethod) {
          submissionsMap[order.id] = {
            id: order.id,
            orderId: order.id,
            userId: order.userId,
            paymentMethod: order.paymentMethod || "Unknown",
            transactionId: order.transactionId || "",
            senderNumber: order.senderNumber || "",
            paymentDate: order.submittedAt || order.createdAt,
            screenshotUrl: order.screenshotUrl,
            submittedAt: order.submittedAt || order.createdAt
          } as PaymentSubmission;
        }
      });
      setSubmissions(submissionsMap);
      setLoading(false);
    });

    const unsubNotifs = OrderService.listenToNotifications(user.uid, (data) => {
      setNotifications(data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setNotifLoading(false);
    });

    return () => {
      unsubOrders();
      unsubNotifs();
    };
  }, [user.uid]);

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user.isGuest) {
      alert("Guest Mode: Payment submission is disabled.");
      return;
    }
    if (!showPaymentForm) return;
    if (!paymentData.transactionId || !paymentData.senderNumber) {
      alert(language === "bn" ? "দয়া করে ট্রানজেকশন আইডি এবং প্রেরক নম্বর দিন।" : "Please fill in the Transaction ID and Sender Number.");
      return;
    }

    setSubmittingPayment(true);
    try {
      await OrderService.submitPayment({
        orderId: showPaymentForm.id,
        userId: user.uid,
        paymentMethod: paymentData.method,
        transactionId: paymentData.transactionId,
        senderNumber: paymentData.senderNumber,
        paymentDate: paymentData.paymentDate,
        customerNotes: paymentData.notes,
        screenshotUrl: paymentData.screenshotUrl // Optional
      });
      
      alert(language === "bn" 
        ? "পেমেন্ট তথ্য সফলভাবে আপলোড হয়েছে! এডমিন প্যানেল থেকে যাচাই করার পর প্রিমিয়াম লাইসেন্স সক্রিয় হবে।" 
        : "Payment details uploaded successfully! Our administrators will verify and activate your premium license key soon."
      );
      setShowPaymentForm(null);
      setPaymentData({
        method: "bKash",
        transactionId: "",
        senderNumber: "",
        paymentDate: new Date().toISOString().split("T")[0],
        notes: "",
        screenshotUrl: ""
      });
      
      
    } catch (err: any) {
      console.error(err);
      alert("Failed to submit payment details: " + err.message);
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await OrderService.markNotificationAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user.isGuest) {
      setProfileMsg({ type: "error", text: "Guest Mode: Profile updates are disabled." });
      return;
    }
    if (!profileName.trim()) {
      setProfileMsg({ 
        type: "error", 
        text: language === "bn" ? "নাম খালি হতে পারবে না।" : "Name cannot be empty." 
      });
      return;
    }
    try {
      await AuthService.updateProfile(user.uid, profileName);
      setProfileMsg({ 
        type: "success", 
        text: language === "bn" ? "প্রোফাইল সফলভাবে আপডেট হয়েছে!" : "Display name updated successfully!" 
      });
    } catch (err: any) {
      setProfileMsg({ type: "error", text: err.message || "Failed to update profile." });
    }
  };

  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user.isGuest) {
      setSettingsMsg({ type: "error", text: "Guest Mode: Security settings are disabled." });
      return;
    }
    if (!currentPassword || !newPassword || !confirmPassword) {
      setSettingsMsg({ 
        type: "error", 
        text: language === "bn" ? "সবগুলো ঘর পূরণ করা আবশ্যক।" : "All fields are required." 
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setSettingsMsg({ 
        type: "error", 
        text: language === "bn" ? "নতুন পাসওয়ার্ড দুটি মেলেনি।" : "New passwords do not match." 
      });
      return;
    }
    try {
      await AuthService.updateSettings(user.uid, currentPassword, newPassword);
      setSettingsMsg({ 
        type: "success", 
        text: language === "bn" ? "পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে!" : "Password changed successfully!" 
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setSettingsMsg({ type: "error", text: err.message || "Failed to update security password." });
    }
  };

  const handleDownloadInvoice = (order: Order) => {
    const calculatedAmount = language === "en" ? `${(order.amount / 118).toFixed(2)} USD` : `${order.amount} BDT`;
    const invoiceContent = `===========================================================
                   Wp NewsMaster RECEIPT / INVOICE
===========================================================
Invoice Number : ${order.invoiceNumber}
Date Generated : ${new Date(order.createdAt).toLocaleString()}
Status         : ${order.status?.toUpperCase()}
===========================================================
CUSTOMER DETAILS:
Client ID      : ${order.userId}
Client Email   : ${order.email}
===========================================================
PRODUCT / PLAN DETAILS:
Item           : Wp NewsMaster Premium License Key
Tier / Plan    : ${order.tier?.toUpperCase()} Plan
Unit Price     : ৳${calculatedAmount}
===========================================================
TOTAL AMOUNT DUE : ৳${calculatedAmount} (Vat Inclusive)
===========================================================
LICENSE KEY (IF ACTIVATED):
License Key    : ${order.licenseKey || "Awaiting Verification / Pending Approval"}
===========================================================
Thank you for supporting Wp NewsMaster.
===========================================================`;

    const blob = new Blob([invoiceContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Invoice_${order.invoiceNumber}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert(language === "bn" ? "ক্লিপবোর্ডে কপি করা হয়েছে!" : "Copied key to clipboard!");
  };

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-100">
            ✓ {language === "bn" ? "অনুমোদিত ও সক্রিয়" : "APPROVED & ACTIVE"}
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-100">
            ✗ {language === "bn" ? "প্রত্যাখ্যাত" : "REJECTED"}
          </span>
        );
      case "under_review":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-50 text-amber-700 border border-amber-100 animate-pulse">
            ⚙ {language === "bn" ? "পর্যালোচনার অধীনে" : "UNDER REVIEW"}
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-slate-100 text-slate-600 border border-slate-200">
            ⊘ {language === "bn" ? "বাতিলকৃত" : "CANCELLED"}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-100">
            ● {language === "bn" ? "পেমেন্ট পেন্ডিং" : "PENDING PAYMENT"}
          </span>
        );
    }
  };

  // Check if user is a pending customer
  const isPendingCustomer = orders.some(o => o.status === "under_review");

  return (
    <div className="bg-slate-50 min-h-[550px] rounded-3xl border border-slate-200 shadow-xs overflow-hidden flex flex-col md:flex-row">
      
      {/* Sidebar Navigation */}
      <div className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-200 p-6 flex flex-col justify-between shrink-0">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-sm">
              {user.name?.charAt(0)?.toUpperCase()}
            </div>
            <div>
              <h3 className="text-xs font-black text-slate-900 tracking-tight leading-none">{user.name}</h3>
              <p className="text-[10px] text-slate-400 mt-1 truncate max-w-[150px] font-mono">{user.email}</p>
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Navigation Items */}
          <div className="space-y-1">
            <button
              id="tab-overview"
              onClick={() => { setActiveTab("overview"); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "overview" ? "bg-blue-50 text-blue-700 font-black" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>{translations.overview}</span>
            </button>

            <button
              id="tab-orders"
              onClick={() => { setActiveTab("orders"); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "orders" ? "bg-blue-50 text-blue-700 font-black" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <ListTodo className="w-4 h-4" />
              <span>{translations.myOrders}</span>
            </button>

            <button
              id="tab-invoices"
              onClick={() => { setActiveTab("invoices"); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "invoices" ? "bg-blue-50 text-blue-700 font-black" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>{translations.invoices}</span>
            </button>

            <button
              id="tab-payments"
              onClick={() => { setActiveTab("payments"); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "payments" ? "bg-blue-50 text-blue-700 font-black" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <CreditCard className="w-4 h-4" />
              <span>{translations.paymentHistory}</span>
            </button>

            <button
              id="tab-notifications"
              onClick={() => { setActiveTab("notifications"); }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "notifications" ? "bg-blue-50 text-blue-700 font-black" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4" />
                <span>{translations.notifications}</span>
              </div>
              {notifications.filter(n => !n.read).length > 0 && (
                <span className="w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] flex items-center justify-center font-black">
                  {notifications.filter(n => !n.read).length}
                </span>
              )}
            </button>

            <button
              id="tab-licenses"
              onClick={() => { setActiveTab("licenses"); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "licenses" ? "bg-blue-50 text-blue-700 font-black" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Gem className="w-4 h-4" />
              <span>{translations.myLicenses}</span>
            </button>

            <button
              id="tab-profile"
              onClick={() => { setActiveTab("profile"); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "profile" ? "bg-blue-50 text-blue-700 font-black" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <User className="w-4 h-4" />
              <span>{translations.profile}</span>
            </button>

            <button
              id="tab-security"
              onClick={() => { setActiveTab("security"); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "security" ? "bg-blue-50 text-blue-700 font-black" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>{translations.security}</span>
            </button>
          </div>
        </div>

        <div className="pt-6">
          <button 
            id="btn-logout"
            onClick={onLogout}
            className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-[11px] transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <span>{translations.logout}</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 bg-white p-6 sm:p-8 flex flex-col justify-between overflow-y-auto max-h-[80vh]">
        <div className="space-y-6">
          
          {/* Guest Demo Banner */}
          {user.isGuest && (
            <div id="alert-guest-demo" className="bg-blue-600 border-2 border-blue-700 rounded-2xl p-4 flex items-center justify-between gap-3 text-white shadow-lg shadow-blue-500/20 mb-6">
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-5 h-5 text-blue-200 shrink-0" />
                <div>
                  <p className="text-xs font-black uppercase tracking-wider">Demo Account - Read Only Mode</p>
                  <p className="text-[10px] text-blue-100 mt-0.5">
                    You are exploring the customer portal in guest mode. Data modification and payments are disabled.
                  </p>
                </div>
              </div>
              <div className="hidden sm:block">
                <span className="px-2 py-1 bg-white/10 rounded-lg text-[9px] font-black uppercase tracking-tighter border border-white/20">Guest View</span>
              </div>
            </div>
          )}

          {/* Global verification alert banner if user is a pending customer */}
          {isPendingCustomer && (
            <div id="alert-pending-verification" className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 flex items-start gap-3">
              <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-black text-amber-900">
                  {translations.pendingMessage}
                </p>
                <p className="text-[10px] text-amber-600 mt-1">
                  {language === "bn" 
                    ? "আপনার ম্যানুয়াল পেমেন্ট তথ্য জমা দেওয়া হয়েছে। আমাদের এডমিন প্যানেল এটি যাচাই করে লাইসেন্স অ্যাক্টিভেট করবে।" 
                    : "Your payment reference was submitted. Once verified by our administrators, your premium licenses will instantly activate here."}
                </p>
              </div>
            </div>
          )}

          <AnimatePresence mode="wait">
            
            {/* OVERVIEW TAB */}
            {activeTab === "overview" && (
              <motion.div key="overview" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-base font-black text-slate-900">{translations.welcome}, {user.name}!</h2>
                    <p className="text-xs text-slate-400">
                      {language === "bn" ? "আপনার কাস্টমার পোর্টাল এবং প্রিমিয়াম মেম্বারশিপ হাব।" : "Your secure customer membership and premium licensing hub."}
                    </p>
                  </div>
                  <button onClick={() => {}} className="p-2 border border-slate-100 hover:bg-slate-50 rounded-lg">
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                  </button>
                </div>

                {/* Stats grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="border border-slate-100 bg-slate-50/40 rounded-2xl p-4">
                    <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">{translations.activeLicenses}</span>
                    <span className="text-xl font-black text-slate-900 mt-1 block">
                      {orders.filter(o => o.status === "approved").length}
                    </span>
                  </div>
                  <div className="border border-slate-100 bg-slate-50/40 rounded-2xl p-4">
                    <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">{translations.pendingPayments}</span>
                    <span className="text-xl font-black text-slate-900 mt-1 block">
                      {orders.filter(o => o.status === "under_review" || o.status === "pending").length}
                    </span>
                  </div>
                  <div className="border border-slate-100 bg-slate-50/40 rounded-2xl p-4">
                    <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">{translations.totalSpent}</span>
                    <span className="text-xl font-black text-slate-900 mt-1 block">
                      {formatCurrency(orders.filter(o => o.status === "approved").reduce((acc, o) => acc + o.amount, 0))}
                    </span>
                  </div>
                  <div className="border border-slate-100 bg-slate-50/40 rounded-2xl p-4">
                    <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">{translations.unreadNotifications}</span>
                    <span className="text-xl font-black text-slate-900 mt-1 block">
                      {notifications.filter(n => !n.read).length}
                    </span>
                  </div>
                </div>

                {/* Recent Orders Overview */}
                <div className="border border-slate-200/80 rounded-2xl overflow-hidden">
                  <div className="bg-slate-50/50 px-5 py-3 border-b border-slate-200">
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-wide">{translations.recentOrders}</h3>
                  </div>
                  <div className="p-4">
                    {loading ? (
                      <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-blue-500" /></div>
                    ) : orders.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-4">{translations.noOrders}</p>
                    ) : (
                      <div className="space-y-3">
                        {orders.slice(0, 3).map((order) => (
                          <div key={order.id} className="flex justify-between items-center p-3 bg-slate-50/20 hover:bg-slate-50/50 rounded-xl border border-slate-150 transition-all">
                            <div>
                              <p className="text-xs font-black text-slate-900">{order.tier?.toUpperCase()} Plan</p>
                              <p className="text-[9px] text-slate-400 mt-0.5">{translations.invoiceNumber}: {order.invoiceNumber}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs font-bold text-slate-950">{formatCurrency(order.amount)}</p>
                              <div className="mt-1">{getStatusBadge(order.status)}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {/* MY ORDERS TAB */}
            {activeTab === "orders" && (
              <motion.div key="orders" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-base font-black text-slate-900">{translations.myOrders}</h2>
                    <p className="text-xs text-slate-400">
                      {language === "bn" ? "আপনার সাবস্ক্রিপশন প্ল্যানসমূহ এবং পারচেজ রেকর্ড।" : "Monitor and trace your active purchased subscription orders."}
                    </p>
                  </div>
                  <button onClick={() => {}} className="p-2 border border-slate-100 hover:bg-slate-50 rounded-lg">
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                  </button>
                </div>

                {loading ? (
                  <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-blue-500" /></div>
                ) : orders.length === 0 ? (
                  <div className="text-center py-12 border-2 border-dashed border-slate-100 rounded-2xl">
                    <ListTodo className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs text-slate-500">{translations.noOrders}</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => (
                      <div key={order.id} className="border border-slate-200/80 rounded-2xl p-5 hover:border-slate-300 transition-all bg-slate-50/30 space-y-4">
                        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-slate-900 uppercase tracking-wide">{order.tier} License Plan</span>
                              {getStatusBadge(order.status)}
                            </div>
                            <p className="text-[10px] text-slate-400 font-medium">
                              Invoice: <span className="font-mono">{order.invoiceNumber}</span> • {translations.date}: {new Date(order.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => setSelectedInvoiceOrder(order)}
                              className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            >
                              {translations.viewInvoice}
                            </button>
                            
                            <button
                              onClick={() => setSelectedStatusOrder(order)}
                              className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            >
                              {translations.viewStatus}
                            </button>

                            {order.status === "pending" && (
                              <button 
                                onClick={() => { setShowPaymentForm(order); setActiveTab("invoices"); }}
                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>{translations.payNow}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Customer restrictions constraint guarantee */}
                        {/* ABSOLUTELY NO DELETE, CANCEL, OR LICENSE GENERATION CONTROLS SHOWN */}
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* INVOICES TAB */}
            {activeTab === "invoices" && (
              <motion.div key="invoices" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-base font-black text-slate-900">{translations.invoices}</h2>
                    <p className="text-xs text-slate-400">
                      {language === "bn" ? "অর্ডার ইনভয়েসসমূহ দেখুন এবং পেমেন্ট সম্পন্ন করুন।" : "Manage your billings, check balance, and download textual billing receipts."}
                    </p>
                  </div>
                  <button onClick={() => {}} className="p-2 border border-slate-100 hover:bg-slate-50 rounded-lg">
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                  </button>
                </div>

                {showPaymentForm ? (
                  /* PAYMENT SUBMISSION FORM (ONLY FOR PENDING INVOICES) */
                  <form onSubmit={handleSubmitPayment} className="border border-blue-100 bg-blue-50/10 rounded-2xl p-6 space-y-4">
                    <div className="flex justify-between items-center">
                      <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-blue-600" />
                        <span>{translations.submitPayment} — Invoice {showPaymentForm.invoiceNumber}</span>
                      </h3>
                      <button type="button" onClick={() => setShowPaymentForm(null)} className="text-xs text-slate-500 hover:text-slate-700 font-bold">{translations.cancel}</button>
                    </div>

                    <div className="p-4 bg-slate-900 text-slate-100 rounded-2xl space-y-2.5 text-xs">
                      <p className="font-bold text-amber-400 uppercase tracking-wider text-[10px]">Manual payment steps:</p>
                      <p>1. Please transfer <span className="text-emerald-400 font-black text-sm">৳{showPaymentForm.amount} BDT</span> to our official payment nodes:</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 py-1 font-mono">
                        <div className="bg-slate-800 p-2 rounded-xl border border-slate-700">
                          <span className="text-pink-400 font-bold text-[9px] block uppercase">bKash Personal</span>
                          <span className="font-black text-xs select-all">01782592292</span>
                        </div>
                        <div className="bg-slate-800 p-2 rounded-xl border border-slate-700">
                          <span className="text-orange-400 font-bold text-[9px] block uppercase">Nagad Personal</span>
                          <span className="font-black text-xs select-all">01962325983</span>
                        </div>
                        <div className="bg-slate-800 p-2 rounded-xl border border-slate-700">
                          <span className="text-red-400 font-bold text-[9px] block uppercase">Rocket Personal</span>
                          <span className="font-black text-xs select-all">01824958372</span>
                        </div>
                      </div>
                      <p>2. Paste your transaction reference ID and wallet details below.</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{translations.paymentMethod}</label>
                        <select 
                          value={paymentData.method}
                          onChange={(e) => setPaymentData(prev => ({ ...prev, method: e.target.value }))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-700"
                        >
                          <option value="bKash">bKash Wallet</option>
                          <option value="Nagad">Nagad Wallet</option>
                          <option value="Rocket">Rocket Wallet</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{translations.senderWallet}</label>
                        <input 
                          type="text"
                          required
                          placeholder="e.g. 017XXXXXXXX"
                          value={paymentData.senderNumber}
                          onChange={(e) => setPaymentData(prev => ({ ...prev, senderNumber: e.target.value }))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{translations.trxId}</label>
                        <input 
                          type="text"
                          required
                          placeholder="e.g. AMK92JK8L"
                          value={paymentData.transactionId}
                          onChange={(e) => setPaymentData(prev => ({ ...prev, transactionId: e.target.value }))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none font-mono font-black"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{translations.paymentDate}</label>
                        <input 
                          type="date"
                          required
                          value={paymentData.paymentDate}
                          onChange={(e) => setPaymentData(prev => ({ ...prev, paymentDate: e.target.value }))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{translations.notes}</label>
                      <textarea 
                        placeholder="Add optional payment details..."
                        value={paymentData.notes}
                        onChange={(e) => setPaymentData(prev => ({ ...prev, notes: e.target.value }))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs min-h-[60px]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingPayment}
                      className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2"
                    >
                      {submittingPayment ? <Loader2 className="w-4 h-4 animate-spin" /> : translations.submitPayment}
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => (
                      <div key={order.id} className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/20">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-slate-900 font-mono">Invoice: {order.invoiceNumber}</span>
                            {getStatusBadge(order.status)}
                          </div>
                          <p className="text-[10px] text-slate-400">{formatCurrency(order.amount)} for Wp NewsMaster {order.tier?.toUpperCase()} license key</p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => setSelectedInvoiceOrder(order)}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition-all cursor-pointer"
                          >
                            {translations.viewInvoice}
                          </button>
                          
                          <button 
                            onClick={() => handleDownloadInvoice(order)}
                            className="p-1.5 text-slate-500 hover:text-slate-700 border border-slate-200 rounded-lg transition-all cursor-pointer"
                            title={translations.downloadReceipt}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>

                          {order.status === "pending" && (
                            <button 
                              onClick={() => setShowPaymentForm(order)}
                              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
                            >
                              {translations.payNow}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* PAYMENT HISTORY TAB */}
            {activeTab === "payments" && (
              <motion.div key="payments" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-base font-black text-slate-900">{translations.paymentHistory}</h2>
                    <p className="text-xs text-slate-400">
                      {language === "bn" ? "আপনার জমা দেওয়া ম্যানুয়াল পেমেন্ট ট্রানজেকশন রেকর্ড।" : "Audit trail of your manual payment submissions."}
                    </p>
                  </div>
                  <button onClick={() => {}} className="p-2 border border-slate-100 hover:bg-slate-50 rounded-lg">
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                  </button>
                </div>

                {loading ? (
                  <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-blue-500" /></div>
                ) : Object.keys(submissions).length === 0 ? (
                  <div className="text-center py-12 border border-slate-100 rounded-xl bg-slate-50/20">
                    <CreditCard className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs text-slate-500">{language === "bn" ? "কোনো পেমেন্ট তথ্য জমা দেওয়া হয়নি।" : "No payment submissions found."}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {Object.values(submissions).map((sub: any) => {
                      const relatedOrder = orders.find(o => o.id === sub.orderId);
                      return (
                        <div key={sub.id} className="p-4 border border-slate-150 rounded-2xl bg-slate-50/40 hover:bg-slate-50/70 transition-all space-y-3">
                          <div className="flex justify-between items-center flex-wrap gap-2">
                            <div>
                              <p className="text-xs font-black text-slate-900">
                                {sub.paymentMethod} • TrxID: <span className="font-mono text-blue-600 font-extrabold select-all">{sub.transactionId}</span>
                              </p>
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                {translations.invoiceNumber}: {relatedOrder?.invoiceNumber || "N/A"} • Plan: {relatedOrder?.tier?.toUpperCase()} Plan • {translations.senderWallet}: {sub.senderNumber}
                              </p>
                            </div>
                            <div className="text-right flex items-center gap-2">
                              <span className="text-[10px] text-slate-500 font-mono font-bold block">{new Date(sub.submittedAt).toLocaleDateString()}</span>
                              {relatedOrder && getStatusBadge(relatedOrder.status)}
                            </div>
                          </div>

                          <div className="flex items-center justify-between border-t border-slate-200/60 pt-2 flex-wrap gap-2">
                            <span className="text-[11px] text-slate-500">
                              {translations.amount}: <span className="font-extrabold text-slate-900">{relatedOrder ? formatCurrency(relatedOrder.amount) : "N/A"}</span>
                            </span>
                            
                            {/* View Screenshot action - supporting user uploaded screenshots */}
                            {sub.screenshotUrl ? (
                              <button
                                onClick={() => setSelectedScreenshotUrl(sub.screenshotUrl)}
                                className="px-2.5 py-1 text-[10px] font-black bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-all flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>{translations.viewScreenshot}</span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 italic">No screenshot uploaded</span>
                            )}
                          </div>
                          {relatedOrder?.status === "rejected" && relatedOrder.rejectionReason && (
                            <div className="mt-3 text-[10px] text-rose-600 bg-rose-50 p-2 rounded-lg border border-rose-100">
                              <strong>Rejected:</strong> {relatedOrder.rejectionReason}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {/* NOTIFICATIONS TAB */}
            {activeTab === "notifications" && (
              <motion.div key="notifications" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-base font-black text-slate-900">{translations.notifications}</h2>
                    <p className="text-xs text-slate-400">Important billing notices, update reports, and system announcements.</p>
                  </div>
                  <button onClick={() => {}} className="p-2 border border-slate-100 hover:bg-slate-50 rounded-lg">
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                  </button>
                </div>

                {notifLoading ? (
                  <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-blue-500" /></div>
                ) : notifications.length === 0 ? (
                  <div className="text-center py-12 border border-slate-100 rounded-xl bg-slate-50/20">
                    <Bell className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs text-slate-500">No notifications to display.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {notifications.map((notif) => (
                      <div 
                        key={notif.id} 
                        onClick={() => !notif.read && handleMarkNotificationRead(notif.id)}
                        className={`p-4 rounded-xl border transition-all ${
                          notif.read 
                            ? "bg-slate-50/50 border-slate-150 text-slate-600" 
                            : "bg-blue-50/20 border-blue-100 text-slate-950 font-medium cursor-pointer hover:bg-blue-50/30"
                        }`}
                      >
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <div className="flex items-center gap-2">
                              {!notif.read && <span className="w-2 h-2 rounded-full bg-blue-600 inline-block animate-pulse"></span>}
                              <h4 className="text-xs font-black">{notif.title}</h4>
                            </div>
                            <p className="text-xs mt-1 text-slate-500 leading-relaxed">{notif.message}</p>
                          </div>
                          <span className="text-[9px] font-mono text-slate-400 whitespace-nowrap">{new Date(notif.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* MY LICENSES TAB */}
            {activeTab === "licenses" && (
              <motion.div key="licenses" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-base font-black text-slate-900">{translations.myLicenses}</h2>
                    <p className="text-xs text-slate-400">View and copy your authorized plugin license keys.</p>
                  </div>
                  <button onClick={() => {}} className="p-2 border border-slate-100 hover:bg-slate-50 rounded-lg">
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                  </button>
                </div>

                <div className="p-4 bg-blue-50/30 border border-blue-100 rounded-2xl text-xs text-blue-700 leading-relaxed">
                  <p className="font-bold flex items-center gap-1"><Info className="w-4 h-4 shrink-0" /> License rules:</p>
                  <ul className="list-disc pl-5 mt-1.5 space-y-1">
                    <li>{translations.trialDesc}</li>
                    <li>{translations.premiumDesc}</li>
                  </ul>
                </div>

                {loading ? (
                  <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-blue-500" /></div>
                ) : orders.filter(o => o.status === "approved").length === 0 ? (
                  <div className="text-center py-12 border border-slate-100 rounded-xl bg-slate-50/20">
                    <Gem className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs text-slate-500">{translations.noLicenses}</p>
                    {orders.some(o => o.status === "pending" || o.status === "under_review") && (
                      <p className="text-xs text-amber-600 font-bold mt-2 bg-amber-50 inline-block px-3 py-1 rounded-full border border-amber-100">
                        {translations.pendingMessage}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => {
                      const isLicenseAvailable = order.status === "approved";
                      
                      if (!isLicenseAvailable) return null;

                      return (
                        <div key={order.id} className="border border-slate-200 rounded-2xl p-5 bg-white space-y-4">
                          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-black uppercase text-slate-900">{order.tier} Plan</span>
                                <span className="text-[9px] font-black uppercase tracking-wide bg-emerald-50 text-emerald-700 border border-emerald-100 px-2 py-0.5 rounded-full">
                                  {translations.validActive}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-400 mt-1">Invoice: {order.invoiceNumber} • Issued on {new Date(order.createdAt).toLocaleDateString()}</p>
                            </div>

                            {order.licenseKey && (
                              <div className="flex items-center gap-2">
                                <a
                                  href={`/api/download/${order.id}`} // Dummy API link to show intent
                                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-lg text-xs flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
                                  onClick={(e) => { e.preventDefault(); alert(language === "bn" ? "প্লাগিন ডাউনলোড শুরু হচ্ছে..." : "Plugin download started..."); }}
                                >
                                  <Download className="w-3 h-3" />
                                  <span>{language === "bn" ? "প্লাগিন ডাউনলোড" : "Download Plugin"}</span>
                                </a>
                                <button
                                  onClick={() => copyToClipboard(order.licenseKey!)}
                                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
                                >
                                  <Copy className="w-3 h-3" />
                                  <span>{translations.copyKey}</span>
                                </button>
                              </div>
                            )}
                          </div>

                          {order.licenseKey ? (
                            <div className="space-y-4">
                              <div className="bg-slate-50 border border-slate-150 rounded-xl p-3 flex items-center justify-between font-mono">
                                <span className="text-xs text-slate-700 font-bold select-all overflow-x-auto whitespace-nowrap scrollbar-none">{order.licenseKey}</span>
                                <span className="text-[9px] text-emerald-600 font-black tracking-wider uppercase ml-2 flex items-center gap-1 shrink-0 bg-emerald-50 px-2 py-0.5 rounded-full">
                                  <Check className="w-3 h-3" /> LIVE
                                </span>
                              </div>

                              {/* NEW Quota Section for Customer Dashboard */}
                              <div className="bg-white border border-slate-100 rounded-xl p-4 shadow-sm space-y-3">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <div className="p-1.5 bg-indigo-50 rounded-lg text-indigo-600">
                                      <RefreshCw className="w-3.5 h-3.5" />
                                    </div>
                                    <h4 className="text-[10px] font-black text-slate-900 uppercase">News Rewrite Quota</h4>
                                  </div>
                                  <div className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                                    {order.tier} Plan
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                  <div className="space-y-1">
                                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wide">Consumed</p>
                                    <p className="text-sm font-black text-slate-900">{order.usedNews || 0}</p>
                                  </div>
                                  <div className="space-y-1">
                                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wide">Remaining</p>
                                    <p className="text-sm font-black text-emerald-600">{order.remainingNews || 0}</p>
                                  </div>
                                </div>

                                <div className="pt-1">
                                  <div className="flex justify-between items-center mb-1.5">
                                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter">Usage Progress</span>
                                    <span className="text-[9px] font-black text-slate-900 uppercase tracking-tighter">
                                      {Math.round(((order.usedNews || 0) / (order.totalNewsQuota || 1)) * 100)}%
                                    </span>
                                  </div>
                                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden border border-slate-100">
                                    <div 
                                      className="h-full bg-indigo-500 rounded-full transition-all duration-1000"
                                      style={{ width: `${Math.min(100, ((order.usedNews || 0) / (order.totalNewsQuota || 1)) * 100)}%` }}
                                    ></div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-400 italic">Key generation in progress...</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {/* PROFILE TAB */}
            {activeTab === "profile" && (
              <motion.div key="profile" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div>
                  <h2 className="text-base font-black text-slate-900">{translations.profile}</h2>
                  <p className="text-xs text-slate-400">View and update your registered account profile preferences.</p>
                </div>

                {profileMsg && (
                  <div className={`p-3.5 rounded-xl border text-xs ${
                    profileMsg.type === "success" ? "bg-emerald-50 border-emerald-100 text-emerald-700" : "bg-rose-50 border-rose-100 text-rose-700"
                  }`}>
                    {profileMsg.text}
                  </div>
                )}

                <form onSubmit={handleUpdateProfile} className="border border-slate-200 rounded-2xl p-6 space-y-4 max-w-md bg-white shadow-3xs">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Registered Email</label>
                    <input 
                      type="email"
                      disabled
                      value={user.email}
                      className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-500 cursor-not-allowed"
                    />
                    <p className="text-[10px] text-slate-400">Email addresses cannot be modified to protect active license keys.</p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{translations.displayName}</label>
                    <input 
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-3xs"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{translations.profileUpdate}</span>
                  </button>
                </form>
              </motion.div>
            )}

            {/* SECURITY TAB */}
            {activeTab === "security" && (
              <motion.div key="security" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                <div>
                  <h2 className="text-base font-black text-slate-900">{translations.security}</h2>
                  <p className="text-xs text-slate-400">Update your customer account portal access password.</p>
                </div>

                {settingsMsg && (
                  <div className={`p-3.5 rounded-xl border text-xs ${
                    settingsMsg.type === "success" ? "bg-emerald-50 border-emerald-100 text-emerald-700" : "bg-rose-50 border-rose-100 text-rose-700"
                  }`}>
                    {settingsMsg.text}
                  </div>
                )}

                <form onSubmit={handleUpdateSettings} className="border border-slate-200 rounded-2xl p-6 space-y-4 max-w-md bg-white shadow-3xs">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{translations.currentPassword}</label>
                    <input 
                      type="password"
                      required
                      placeholder="Enter current password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{translations.newPassword}</label>
                    <input 
                      type="password"
                      required
                      placeholder="At least 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{translations.confirmPassword}</label>
                    <input 
                      type="password"
                      required
                      placeholder="Confirm new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-3xs"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{translations.passwordUpdate}</span>
                  </button>
                </form>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>

      {/* ----------------- MODALS ----------------- */}

      {/* VIEW INVOICE MODAL */}
      <AnimatePresence>
        {selectedInvoiceOrder && (
          <div id="modal-invoice" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-xl rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            >
              <div className="bg-slate-900 p-6 text-white flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-black tracking-wide uppercase">Wp NewsMaster Invoice</h3>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">Invoice No: {selectedInvoiceOrder.invoiceNumber}</p>
                </div>
                <button 
                  onClick={() => setSelectedInvoiceOrder(null)}
                  className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-all cursor-pointer"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6 overflow-y-auto max-h-[60vh] text-xs leading-relaxed text-slate-600">
                <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">Billed To:</span>
                    <p className="font-bold text-slate-800 mt-1">{user.name}</p>
                    <p className="font-mono text-slate-500">{selectedInvoiceOrder.email}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">Date Issued:</span>
                    <p className="font-bold text-slate-800 mt-1">{new Date(selectedInvoiceOrder.createdAt).toLocaleString()}</p>
                    <p className="mt-1 font-mono">{getStatusBadge(selectedInvoiceOrder.status)}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">Plan Itemization:</span>
                  <div className="border border-slate-150 rounded-xl overflow-hidden">
                    <div className="grid grid-cols-3 bg-slate-50 p-2.5 font-bold text-slate-700 border-b border-slate-150">
                      <span>Description</span>
                      <span className="text-center">Term</span>
                      <span className="text-right">Total</span>
                    </div>
                    <div className="grid grid-cols-3 p-2.5 border-b border-slate-100">
                      <span className="font-black text-slate-800">Wp NewsMaster {selectedInvoiceOrder.tier?.toUpperCase()} Plan</span>
                      <span className="text-center">{selectedInvoiceOrder.tier}</span>
                      <span className="text-right font-bold text-slate-900">{formatCurrency(selectedInvoiceOrder.amount)}</span>
                    </div>
                    <div className="grid grid-cols-3 p-2.5 bg-slate-50/50 font-bold text-slate-800">
                      <span className="col-span-2 text-right text-slate-500">Total (Vat Included) :</span>
                      <span className="text-right text-slate-900 font-extrabold text-sm">{formatCurrency(selectedInvoiceOrder.amount)}</span>
                    </div>
                  </div>
                </div>

                {selectedInvoiceOrder.licenseKey && (
                  <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl space-y-1">
                    <span className="text-[9px] font-bold text-emerald-600 uppercase tracking-wider block">Authorized License Key:</span>
                    <code className="font-mono text-emerald-700 font-black block select-all break-all">{selectedInvoiceOrder.licenseKey}</code>
                  </div>
                )}
              </div>

              <div className="bg-slate-50 p-4 border-t border-slate-100 flex justify-end gap-2 shrink-0">
                <button
                  onClick={() => handleDownloadInvoice(selectedInvoiceOrder)}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download txt Receipt</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* VIEW PAYMENT STATUS MODAL */}
      <AnimatePresence>
        {selectedStatusOrder && (
          <div id="modal-status" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-md rounded-2xl overflow-hidden shadow-2xl p-6 space-y-6"
            >
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-black text-slate-900 uppercase">Payment Verification Status</h3>
                  <p className="text-[10px] text-slate-400 font-mono">Invoice: {selectedStatusOrder.invoiceNumber}</p>
                </div>
                <button 
                  onClick={() => setSelectedStatusOrder(null)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg transition-all cursor-pointer"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              {/* Status Stepper */}
              <div className="space-y-6 relative pl-6 border-l border-slate-200">
                
                {/* Step 1: Order Created */}
                <div className="relative">
                  <div className="absolute -left-[31px] top-0 w-4.5 h-4.5 rounded-full bg-blue-600 border-4 border-white flex items-center justify-center shadow-xs"></div>
                  <h4 className="text-xs font-black text-slate-900">Order Placed</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">Invoice created on {new Date(selectedStatusOrder.createdAt).toLocaleDateString()}</p>
                </div>

                {/* Step 2: Payment Submitted */}
                <div className="relative">
                  <div className={`absolute -left-[31px] top-0 w-4.5 h-4.5 rounded-full border-4 border-white shadow-xs flex items-center justify-center ${
                    selectedStatusOrder.status !== "pending" && selectedStatusOrder.status !== "cancelled" ? "bg-blue-600" : "bg-slate-300"
                  }`}></div>
                  <h4 className="text-xs font-black text-slate-900">Payment Reference Uploaded</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {submissions[selectedStatusOrder.id] 
                      ? `Submitted via ${submissions[selectedStatusOrder.id].paymentMethod} on ${new Date(submissions[selectedStatusOrder.id].submittedAt).toLocaleDateString()}`
                      : "Awaiting submission of payment transaction ID"}
                  </p>
                </div>

                {/* Step 3: Admin Review */}
                <div className="relative">
                  <div className={`absolute -left-[31px] top-0 w-4.5 h-4.5 rounded-full border-4 border-white shadow-xs flex items-center justify-center ${
                    selectedStatusOrder.status === "under_review" 
                      ? "bg-amber-500 animate-pulse" 
                      : selectedStatusOrder.status === "approved" || selectedStatusOrder.status === "rejected" ? "bg-blue-600" : "bg-slate-300"
                  }`}></div>
                  <h4 className="text-xs font-black text-slate-900">Admin Review / Audit</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {selectedStatusOrder.status === "under_review" 
                      ? "Your payment is waiting for admin verification." 
                      : selectedStatusOrder.status === "approved" 
                      ? "Audited and verified" 
                      : selectedStatusOrder.status === "rejected" ? "Verification failed" : "Awaiting review steps"}
                  </p>
                </div>

                {/* Step 4: License Issued */}
                <div className="relative pb-2">
                  <div className={`absolute -left-[31px] top-0 w-4.5 h-4.5 rounded-full border-4 border-white shadow-xs flex items-center justify-center ${
                    selectedStatusOrder.status === "approved" ? "bg-emerald-600" : "bg-slate-300"
                  }`}></div>
                  <h4 className="text-xs font-black text-slate-900">Premium Key Provisioned</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {selectedStatusOrder.status === "approved" 
                      ? "Premium license generated and added to your Licenses hub." 
                      : "Pending review completion"}
                  </p>
                </div>
              </div>

              {selectedStatusOrder.status === "rejected" && selectedStatusOrder.rejectionReason && (
                <div className="p-3.5 bg-rose-50 border border-rose-100 text-xs text-rose-600 rounded-xl">
                  <span className="font-bold block mb-1">Rejection Reason:</span>
                  <p>{selectedStatusOrder.rejectionReason}</p>
                </div>
              )}

              <div className="pt-2">
                <button 
                  onClick={() => setSelectedStatusOrder(null)}
                  className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition-all cursor-pointer"
                >
                  Close Tracer
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SCREENSHOT LIGHTBOX MODAL */}
      <AnimatePresence>
        {selectedScreenshotUrl && (
          <div id="modal-screenshot" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} 
              animate={{ opacity: 1, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl overflow-hidden shadow-2xl max-w-lg w-full flex flex-col"
            >
              <div className="p-4 border-b border-slate-100 flex justify-between items-center">
                <span className="text-xs font-black text-slate-900 uppercase tracking-wider">{translations.submittedScreenshot}</span>
                <button 
                  onClick={() => setSelectedScreenshotUrl(null)}
                  className="text-xs text-slate-500 hover:text-slate-800 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <XCircle className="w-5 h-5 text-slate-400" />
                </button>
              </div>
              <div className="p-6 bg-slate-100 flex items-center justify-center max-h-[60vh] overflow-y-auto">
                <img 
                  src={selectedScreenshotUrl} 
                  alt="Payment Receipt Screenshot" 
                  className="max-w-full max-h-[50vh] object-contain rounded-xl border border-slate-200"
                  referrerPolicy="no-referrer"
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};
