import React, { useState, useEffect } from "react";
import { 
  FileText, Clock, CheckCircle2, XCircle, AlertCircle, 
  ExternalLink, Download, Hash, Calendar, CreditCard,
  MessageSquare, ChevronRight, Loader2, RefreshCw, Trash2,
  ShieldCheck, ListTodo, Copy, Info, Gem, Bell, ShieldAlert,
  Sliders, Terminal, HelpCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Order, OrderStatus, PaymentSubmission, Notification } from "../types/orders";
import { SimulatorService } from "../lib/simulator-service";
import { OrderService } from "../lib/order-service";
import JSZip from "jszip";
import { wordpressPluginFiles } from "../plugin-files";

interface UserOrderHistoryProps {
  userId: string;
}

export const UserOrderHistory: React.FC<UserOrderHistoryProps> = ({ userId }) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showPaymentForm, setShowPaymentForm] = useState<Order | null>(null);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  
  // Payment Form Fields
  const [paymentData, setPaymentData] = useState({
    method: "bKash",
    transactionId: "",
    senderNumber: "",
    paymentDate: new Date().toISOString().split("T")[0],
    notes: ""
  });

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const data = await OrderService.getUserOrders(userId);
      setOrders(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchNotifications = async () => {
    setLoadingAlerts(true);
    try {
      const data = await OrderService.getNotifications(userId);
      setNotifications(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAlerts(false);
    }
  };

  useEffect(() => {
    if (userId) {
      fetchOrders();
      fetchNotifications();
    }
  }, [userId]);

  const handleCancelOrder = async (orderId: string) => {
    if (!confirm("Are you sure you want to cancel this order?")) return;
    try {
      await SimulatorService.cancelOrder(orderId);
      alert("Order cancelled successfully!");
      fetchOrders();
      fetchNotifications();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(prev => prev ? { ...prev, status: "cancelled" } : null);
      }
    } catch (err) {
      console.error(err);
      alert("Error cancelling order.");
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!confirm("Are you sure you want to delete this order record? This cannot be undone.")) return;
    try {
      await SimulatorService.deleteOrder(orderId);
      alert("Order record removed successfully.");
      fetchOrders();
      fetchNotifications();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(null);
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting order.");
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showPaymentForm) return;
    if (!paymentData.transactionId || !paymentData.senderNumber) {
      alert("Please fill in all required payment details.");
      return;
    }

    setSubmittingPayment(true);
    try {
      await OrderService.submitPayment({
        orderId: showPaymentForm.id,
        userId: userId,
        paymentMethod: paymentData.method,
        transactionId: paymentData.transactionId,
        senderNumber: paymentData.senderNumber,
        paymentDate: paymentData.paymentDate,
        customerNotes: paymentData.notes
      });
      
      alert("Payment details submitted successfully! Our administrators will verify and activate your premium license key soon.");
      setShowPaymentForm(null);
      setPaymentData({
        method: "bKash",
        transactionId: "",
        senderNumber: "",
        paymentDate: new Date().toISOString().split("T")[0],
        notes: ""
      });
      fetchOrders();
      fetchNotifications();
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

  const getPluginVersionFromSource = (): string => {
    const mainPluginFile = wordpressPluginFiles.find((f) => f.path === "wp-newsmaster.php");
    if (mainPluginFile) {
      const match = mainPluginFile.content.match(/define\(\s*['"]AINAP_VERSION['"]\s*,\s*['"]([^'"]+)['"]\s*\);/);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
    return "2.0.6";
  };

  const handleDownloadPremiumPlugin = async () => {
    setDownloadingZip(true);
    try {
      const currentVer = getPluginVersionFromSource();
      const folderName = "wp-newsmaster-premium";
      const zip = new JSZip();
      const rootFolder = zip.folder(folderName);

      if (!rootFolder) {
        throw new Error("Failed to compile directory structure.");
      }

      // Populate file structures
      wordpressPluginFiles.forEach((file) => {
        let finalContent = file.content;
        // Check for license variables or version variables to insert
        if (file.path === "wp-newsmaster.php") {
          finalContent = file.content
            .replace("Simulation Mode Only", "Cryptographic Premium License Active");
        }
        rootFolder.file(file.path, finalContent);
      });

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `wpnewsmaster-v${currentVer}.zip`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error(err);
      alert("Failed to package ZIP: " + err.message);
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleDownloadInvoice = (order: Order) => {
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
Unit Price     : BDT ${order.amount} ৳
===========================================================
TOTAL AMOUNT DUE : BDT ${order.amount} ৳ (Vat Inclusive)
===========================================================
LICENSE KEY (IF ACTIVATED):
License Key    : ${order.licenseKey || "Awaiting Verification / Pending Approval"}
===========================================================
Thank you for supporting Wp NewsMaster.
If you have questions, contact us with your Invoice Number.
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
    alert("Copied to clipboard!");
  };

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case "approved":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-100">✓ APPROVED</span>;
      case "rejected":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-100">✗ REJECTED</span>;
      case "under_review":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-50 text-amber-700 border border-amber-100 animate-pulse">⚙ UNDER REVIEW</span>;
      case "cancelled":
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-slate-100 text-slate-600 border border-slate-200">⊘ CANCELLED</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-100">● PENDING</span>;
    }
  };

  // Find any active premium license
  const activeOrder = orders.find(o => o.status === "approved" && o.licenseKey);
  const isPremium = !!activeOrder;

  return (
    <div className="space-y-6">
      {/* Dynamic Upper Premium Hub Banner */}
      <div className={`p-6 rounded-2xl border transition-all ${
        isPremium 
          ? "bg-slate-900 border-indigo-500/30 text-white shadow-xl shadow-indigo-950/20" 
          : "bg-slate-50 border-slate-200 text-slate-900"
      }`}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
              isPremium ? "bg-indigo-600 text-white animate-pulse" : "bg-slate-200 text-slate-600"
            }`}>
              <Gem className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black tracking-tight">
                  {isPremium ? "Premium Status: ACTIVATED" : "Premium Status: INACTIVE"}
                </h2>
                {isPremium && (
                  <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                    LIFETIME
                  </span>
                )}
              </div>
              <p className={`text-xs ${isPremium ? "text-slate-300" : "text-slate-500"} leading-relaxed font-medium`}>
                {isPremium 
                  ? "Your cryptographic premium key is verified. Enjoy limitless automatic article pings, site synchronization, and automatic tags."
                  : "Ready to scale your WordPress site with real-time automatic posting? Secure a premium license key and activate in one click!"}
              </p>
            </div>
          </div>

          {isPremium ? (
            <div className="flex flex-col gap-1.5 w-full sm:w-auto shrink-0">
              <button 
                onClick={handleDownloadPremiumPlugin}
                disabled={downloadingZip}
                className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {downloadingZip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Download Premium ZIP
              </button>
              <div className="text-[10px] text-slate-400 font-medium text-center font-mono">
                Version 1.0.5 Stable
              </div>
            </div>
          ) : (
            <div className="text-xs bg-white border border-slate-200 rounded-xl p-3 shadow-3xs w-full sm:w-auto shrink-0">
              <span className="font-bold text-slate-600 block mb-0.5">Official Wallet Address (bKash/Nagad):</span>
              <span className="font-mono font-black text-blue-700 block text-sm select-all">01600294494</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Column & Sidebar Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Columns: Orders List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-blue-600" />
              Invoice Logs & Statements
            </h3>
            <button 
              onClick={fetchOrders}
              className="p-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-600 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="py-16 text-center border border-slate-200 rounded-2xl bg-slate-50/50">
                <Loader2 className="w-5 h-5 animate-spin text-blue-600 mx-auto" />
                <p className="text-[11px] text-slate-400 mt-2 font-bold font-mono">Connecting billing database...</p>
              </div>
            ) : orders.length === 0 ? (
              <div className="py-16 text-center border border-slate-200 rounded-2xl bg-slate-50/50 space-y-2">
                <CreditCard className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-700">No Statements Found</p>
                <p className="text-[10px] text-slate-400 max-w-xs mx-auto">
                  You haven't placed any manual verification orders. Select a package from our main landing page and hit Place Order!
                </p>
              </div>
            ) : (
              orders.map((order) => (
                <motion.div 
                  key={order.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-slate-300 transition-all shadow-3xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-150 flex items-center justify-center text-slate-400 shrink-0">
                        <FileText className="w-4.5 h-4.5 text-slate-400" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-mono font-bold text-slate-900">{order.invoiceNumber}</span>
                          {getStatusBadge(order.status)}
                        </div>
                        <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-[10px] text-slate-500 font-medium font-sans">
                          <span className="flex items-center gap-1 font-mono"><Calendar className="w-3 h-3 text-slate-400" /> {new Date(order.createdAt).toLocaleDateString()}</span>
                          <span className="font-bold text-indigo-600 uppercase tracking-tight">{order.tier?.toUpperCase()}</span>
                          <span className="font-bold text-slate-700">৳{order.amount} BDT</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                      <button
                        onClick={() => setSelectedOrder(order)}
                        className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                      >
                        Details
                      </button>

                      {order.status === "pending" && (
                        <>
                          <button
                            onClick={() => setShowPaymentForm(order)}
                            className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-black transition-all cursor-pointer"
                          >
                            Pay
                          </button>
                          <button
                            onClick={() => handleCancelOrder(order.id)}
                            className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-500 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      {order.status === "approved" && order.licenseKey && (
                        <button
                          onClick={() => copyToClipboard(order.licenseKey!)}
                          className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 rounded-lg text-[10px] font-black transition-all cursor-pointer"
                        >
                          Copy Key
                        </button>
                      )}

                      {(order.status === "cancelled" || order.status === "rejected") && (
                        <button
                          onClick={() => handleDeleteOrder(order.id)}
                          className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-all cursor-pointer border border-transparent hover:border-rose-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>

        {/* Right 1 Column: System Notifications & Alerts Feed */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-purple-600" />
              Recent System Alerts
            </h3>
            <button 
              onClick={fetchNotifications}
              className="p-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-600 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loadingAlerts ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
            {loadingAlerts ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-2xl">
                <Loader2 className="w-4 h-4 animate-spin text-purple-600 mx-auto" />
                <p className="text-[10px] text-slate-400 mt-1 font-bold">Connecting pinger...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl text-slate-400 text-[10px] font-medium leading-relaxed px-3">
                <Bell className="w-5 h-5 text-slate-300 mx-auto mb-1" />
                No messages or verification reports available yet.
              </div>
            ) : (
              notifications.map((notif) => (
                <div 
                  key={notif.id}
                  className={`p-3 rounded-xl border text-[11px] leading-relaxed transition-all relative ${
                    notif.read 
                      ? "bg-slate-50 border-slate-150 text-slate-500" 
                      : "bg-purple-50/50 border-purple-150 text-slate-800 font-bold"
                  }`}
                >
                  <div className="flex justify-between items-start gap-1">
                    <span className="font-bold flex items-center gap-1 uppercase tracking-tight text-[9px] text-purple-700">
                      ● {notif.title}
                    </span>
                    {!notif.read && (
                      <button 
                        onClick={() => handleMarkNotificationRead(notif.id)}
                        className="text-[9px] text-purple-600 hover:text-purple-800 underline uppercase font-black cursor-pointer shrink-0"
                      >
                        Read
                      </button>
                    )}
                  </div>
                  <p className="mt-1 font-sans">{notif.message}</p>
                  <span className="block mt-1 text-[9px] text-slate-400 font-mono">
                    {new Date(notif.createdAt).toLocaleDateString()} {new Date(notif.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Quick Sandbox Guide */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
            <h5 className="text-[10px] font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-blue-600" />
              Sandbox Integration
            </h5>
            <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
              Copy your active key and head to the <strong>WordPress Simulator</strong> settings tab. Paste the key to instantly validate and unlock 100% premium publishing modes.
            </p>
          </div>
        </div>

      </div>

      {/* 1. View Detailed Invoice Modal */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-100 flex flex-col max-h-[90vh]"
            >
              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-900 uppercase">Statement Invoice</h4>
                    <p className="text-[10px] text-slate-500 font-mono font-medium">{selectedOrder.invoiceNumber}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedOrder(null)} className="p-1.5 hover:bg-slate-200 rounded-full transition-colors cursor-pointer">
                  <XCircle className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <h3 className="text-sm font-black text-blue-700 tracking-wider">Wp NewsMaster Ltd</h3>
                    <p className="text-[9px] text-slate-400 leading-normal">
                      Security Licensing Desk<br />
                      Dhaka, Bangladesh
                    </p>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">Payment Status</p>
                    <div>{getStatusBadge(selectedOrder.status)}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-[11px] leading-relaxed">
                  <div>
                    <p className="font-bold text-slate-400 uppercase text-[9px] tracking-wider mb-0.5">Billed To</p>
                    <p className="font-black text-slate-800">{selectedOrder.email}</p>
                    <p className="text-slate-400 font-mono font-medium text-[10px] mt-0.5">ID: {selectedOrder.userId}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-400 uppercase text-[9px] tracking-wider mb-0.5">Invoice Date</p>
                    <p className="font-black text-slate-800">{new Date(selectedOrder.createdAt).toLocaleDateString()}</p>
                    <p className="font-bold text-slate-400 uppercase text-[9px] tracking-wider mt-2 mb-0.5">Currency</p>
                    <p className="font-black text-blue-600 font-mono">{selectedOrder.currency} (৳ BDT Only)</p>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase border-b border-slate-200">
                        <th className="px-4 py-2.5">Item Description</th>
                        <th className="px-4 py-2.5 text-right">Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="px-4 py-3">
                          <p className="font-black text-slate-800">Wp NewsMaster Premium License Key</p>
                          <p className="text-[9px] text-slate-400 mt-0.5">Plan Type: {selectedOrder.tier?.toUpperCase()} (Continuous automated updates & security pings)</p>
                        </td>
                        <td className="px-4 py-3 text-right font-black text-slate-950 font-mono">৳{selectedOrder.amount}</td>
                      </tr>
                      <tr className="bg-slate-50/50 font-black text-slate-900 border-t border-slate-200">
                        <td className="px-4 py-2.5 text-right text-[10px] text-slate-400 uppercase tracking-wider">Total Due</td>
                        <td className="px-4 py-2.5 text-right text-blue-600 font-mono text-xs">৳{selectedOrder.amount}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {selectedOrder.status === "approved" && selectedOrder.licenseKey && (
                  <div className="bg-emerald-50/70 border border-emerald-100 p-4 rounded-xl space-y-1.5">
                    <p className="text-[9px] font-black text-emerald-700 uppercase tracking-wider flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Active Cryptographic License Key
                    </p>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 font-mono text-xs font-bold text-blue-800 bg-white px-3 py-2 rounded border border-blue-100 select-all tracking-wide truncate">
                        {selectedOrder.licenseKey}
                      </div>
                      <button 
                        onClick={() => copyToClipboard(selectedOrder.licenseKey!)}
                        className="px-2.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] rounded-lg shadow-sm transition-all cursor-pointer"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                )}

                {selectedOrder.status === "rejected" && selectedOrder.rejectionReason && (
                  <div className="bg-rose-50 border border-rose-100 p-4 rounded-xl space-y-1">
                    <h5 className="text-[10px] font-black text-rose-700 uppercase tracking-wider flex items-center gap-1.5">
                      <XCircle className="w-3.5 h-3.5" />
                      Payment Verification Declined
                    </h5>
                    <p className="text-[11px] text-rose-800 leading-relaxed font-sans italic">
                      " {selectedOrder.rejectionReason} "
                    </p>
                  </div>
                )}

                {selectedOrder.adminNotes && (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-150 space-y-1">
                    <p className="text-[9px] font-black text-slate-400 uppercase">Administrator Notes</p>
                    <p className="text-[11px] text-slate-600 font-sans leading-normal">{selectedOrder.adminNotes}</p>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-between gap-3 shrink-0">
                <button
                  onClick={() => handleDownloadInvoice(selectedOrder)}
                  className="px-3 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-3xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Receipt
                </button>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 2. Submit Manual Payment Details Modal */}
      <AnimatePresence>
        {showPaymentForm && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-100 flex flex-col max-h-[95vh]"
            >
              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-900 uppercase">Submit Manual Payment Details</h4>
                    <p className="text-[10px] text-slate-500 font-mono font-medium">{showPaymentForm.invoiceNumber}</p>
                  </div>
                </div>
                <button onClick={() => setShowPaymentForm(null)} className="p-1.5 hover:bg-slate-200 rounded-full transition-colors cursor-pointer">
                  <XCircle className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmitPayment} className="flex-1 overflow-y-auto p-6 space-y-5">
                <div className="p-4 bg-blue-50 border border-blue-100 rounded-2xl flex items-center justify-between">
                  <div>
                    <span className="text-[9px] font-black text-blue-600 uppercase tracking-wider">Plan Due</span>
                    <h5 className="text-xs font-black text-slate-900 uppercase">{showPaymentForm.tier?.toUpperCase()} PLAN</h5>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Amount</span>
                    <p className="text-sm font-black text-blue-700">৳{showPaymentForm.amount} BDT</p>
                  </div>
                </div>

                <div className="p-4 bg-amber-50/60 border border-amber-200/50 rounded-2xl space-y-2">
                  <h5 className="text-[10px] font-black text-amber-800 uppercase tracking-wider flex items-center gap-1.5 font-sans">
                    <Info className="w-3.5 h-3.5" />
                    Complete wallet money transfer
                  </h5>
                  <div className="text-[11px] text-amber-900/80 space-y-1 font-medium leading-relaxed">
                    <p>1. Send <strong>৳{showPaymentForm.amount} BDT</strong> to our personal bKash/Nagad wallet:</p>
                    <div className="bg-white/75 p-2.5 rounded-lg border border-amber-200/50 flex items-center justify-between my-1">
                      <span className="font-black font-mono text-slate-800 text-sm">01600294494</span>
                      <button 
                        type="button" 
                        onClick={() => copyToClipboard("01600294494")}
                        className="px-2 py-1 bg-amber-700 text-white rounded text-[9px] font-black hover:bg-amber-800 transition-colors cursor-pointer"
                      >
                        Copy
                      </button>
                    </div>
                    <p>2. Put Reference / Reference Code as: <strong className="font-mono">{showPaymentForm.invoiceNumber}</strong></p>
                    <p>3. Submit the transaction ID and sender details below to notify administrators.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Payment Method</label>
                    <select 
                      value={paymentData.method}
                      onChange={(e) => setPaymentData({...paymentData, method: e.target.value})}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold"
                    >
                      <option value="bKash">bKash</option>
                      <option value="Nagad">Nagad</option>
                      <option value="Rocket">Rocket</option>
                      <option value="Upay">Upay</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Transaction ID (Required)</label>
                    <input 
                      type="text"
                      placeholder="Ex: 9A82D19XQ8"
                      required
                      value={paymentData.transactionId}
                      onChange={(e) => setPaymentData({...paymentData, transactionId: e.target.value})}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold font-mono uppercase"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Sender Mobile No. (Required)</label>
                    <input 
                      type="text"
                      placeholder="017XXXXXXXX"
                      required
                      value={paymentData.senderNumber}
                      onChange={(e) => setPaymentData({...paymentData, senderNumber: e.target.value})}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Payment Date</label>
                    <input 
                      type="date"
                      required
                      value={paymentData.paymentDate}
                      onChange={(e) => setPaymentData({...paymentData, paymentDate: e.target.value})}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 transition-all outline-none font-bold"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Additional Customer Message (Optional)</label>
                    <textarea 
                      placeholder="Any transaction detail, request, or reference notes..."
                      value={paymentData.notes}
                      onChange={(e) => setPaymentData({...paymentData, notes: e.target.value})}
                      rows={2}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 transition-all outline-none resize-none font-medium"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button 
                    type="submit"
                    disabled={submittingPayment}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-100 disabled:opacity-50 cursor-pointer"
                  >
                    {submittingPayment ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Submit payment details
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
