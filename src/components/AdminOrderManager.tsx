import React, { useState, useEffect } from "react";
import { 
  Search, Filter, CheckCircle2, XCircle, Info, Eye, ExternalLink, 
  Clock, CheckCircle, AlertTriangle, FileText, User, Mail, Hash,
  MessageSquare, Loader2, RefreshCw, ChevronRight, Trash2, Calendar,
  CreditCard, ShieldAlert, ShieldCheck, Download, Edit2, Check, Key, HelpCircle, Globe
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Order, OrderStatus } from "../types/orders";
import { SimulatorService } from "../lib/simulator-service";

export const AdminOrderManager: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  
  // Customers database state
  const [subTab, setSubTab] = useState<"orders" | "customers">("orders");
  const [customers, setCustomers] = useState<any[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);

  const fetchCustomers = async () => {
    setCustomersLoading(true);
    try {
      const data = await SimulatorService.getCustomers();
      setCustomers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching admin customers:", err);
    } finally {
      setCustomersLoading(false);
    }
  };
  
  // Interactive modal/action states
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<Order | null>(null);
  const [viewingScreenshotOrder, setViewingScreenshotOrder] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  
  // Inline & Modal Internal Notes state
  const [editingNotesOrderId, setEditingNotesOrderId] = useState<string | null>(null);
  const [adminNotesText, setAdminNotesText] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  const ensureISOString = (val: any): string => {
    if (!val) return new Date().toISOString();
    // If it is a Firestore Timestamp
    if (typeof val === "object") {
      if (typeof val.toDate === "function") {
        return val.toDate().toISOString();
      }
      if (typeof val.seconds === "number") {
        return new Date(val.seconds * 1000).toISOString();
      }
    }
    if (typeof val === "number") {
      return new Date(val).toISOString();
    }
    try {
      const parsed = new Date(val);
      if (!isNaN(parsed.getTime())) {
        return parsed.toISOString();
      }
    } catch (e) {
      // Fallback below
    }
    return new Date().toISOString();
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const data = await SimulatorService.getOrders();
      const rawList = Array.isArray(data) ? data : [];
      const normalizedList = rawList.map((order: any) => ({
        ...order,
        createdAt: ensureISOString(order.createdAt),
        updatedAt: ensureISOString(order.updatedAt),
        approvedAt: order.approvedAt ? ensureISOString(order.approvedAt) : undefined,
        submittedAt: order.submittedAt ? ensureISOString(order.submittedAt) : undefined,
      }));
      setOrders(normalizedList);
    } catch (err) {
      console.error("Error fetching admin orders:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleApprove = async (orderId: string) => {
    setActionLoading(true);
    try {
      const resData = await SimulatorService.approveOrder(orderId, "Approved via Admin Order Table");
      console.log(`Order approved! License generated: ${resData.licenseKey}`);
      fetchOrders();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(prev => prev ? { ...prev, status: "approved", licenseKey: resData.licenseKey } : null);
      }
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Error approving order.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectOpen = (order: Order) => {
    setRejectingOrder(order);
    setRejectReason("");
  };

  const handleRejectSubmit = async () => {
    if (!rejectReason.trim()) {
      console.log("Please provide a reason for rejection.");
      return;
    }
    if (!rejectingOrder) return;

    setActionLoading(true);
    try {
      await SimulatorService.rejectOrder(rejectingOrder.id, rejectReason, `Rejected: ${rejectReason}`);
      console.log("Order rejected successfully.");
      setRejectingOrder(null);
      setRejectReason("");
      fetchOrders();
      if (selectedOrder?.id === rejectingOrder.id) {
        setSelectedOrder(prev => prev ? { ...prev, status: "rejected", rejectionReason: rejectReason } : null);
      }
    } catch (err) {
      console.error(err);
      console.log("Error rejecting order.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setActionLoading(true);
    try {
      await SimulatorService.cancelOrder(orderId);
      fetchOrders();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(prev => prev ? { ...prev, status: "cancelled" } : null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setActionLoading(true);
    try {
      await SimulatorService.deleteOrder(orderId);
      fetchOrders();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateLicense = async (orderId: string) => {
    setActionLoading(true);
    try {
      const data = await SimulatorService.generateLicense(orderId);
      console.log(`License Key generated: ${data.licenseKey}`);
      fetchOrders();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(prev => prev ? { ...prev, licenseKey: data.licenseKey } : null);
      }
    } catch (err) {
      console.error(err);
      console.log("Error generating license.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveNotesInline = async (orderId: string, notes: string) => {
    setSavingNotes(true);
    try {
      await SimulatorService.saveOrderNotes(orderId, notes);
      setEditingNotesOrderId(null);
      fetchOrders();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(prev => prev ? { ...prev, adminNotes: notes } : null);
      }
    } catch (err) {
      console.error(err);
      console.log("Error saving notes.");
    } finally {
      setSavingNotes(false);
    }
  };

  const startEditingNotes = (order: Order) => {
    setEditingNotesOrderId(order.id);
    setAdminNotesText(order.adminNotes || "");
  };

  const filteredOrders = orders.filter(order => {
    const term = search.toLowerCase();
    const emailStr = order.email ? String(order.email).toLowerCase() : "";
    const invoiceStr = order.invoiceNumber ? String(order.invoiceNumber).toLowerCase() : "";
    const matchesSearch = 
      emailStr.includes(term) || 
      invoiceStr.includes(term) ||
      (order.customerName && String(order.customerName).toLowerCase().includes(term)) ||
      (order.username && String(order.username).toLowerCase().includes(term)) ||
      (order.transactionId && String(order.transactionId).toLowerCase().includes(term));
      
    const matchesStatus = statusFilter === "all" || order.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusStyle = (status: OrderStatus) => {
    switch (status) {
      case "approved": return "bg-emerald-50 text-emerald-700 border-emerald-100";
      case "rejected": return "bg-rose-50 text-rose-700 border-rose-100";
      case "under_review": return "bg-amber-50 text-amber-700 border-amber-100";
      case "cancelled": return "bg-slate-100 text-slate-600 border-slate-200";
      default: return "bg-blue-50 text-blue-700 border-blue-100";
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
Customer Name  : ${order.customerName || "N/A"}
Username       : ${order.username || "N/A"}
Client Email   : ${order.email}\nDomain         : ${order.domain || "N/A"}
===========================================================
PRODUCT / PLAN DETAILS:
Item           : Wp NewsMaster Premium License Key
Tier / Plan    : ${order.tier?.toUpperCase()} Plan
Unit Price     : BDT ${order.amount} ৳
===========================================================
TOTAL AMOUNT DUE : BDT ${order.amount} ৳ (Vat Inclusive)
===========================================================
PAYMENT INFORMATION:
Payment Method : ${order.paymentMethod || "N/A"}
Sender Number  : ${order.senderNumber || "N/A"}
Transaction ID : ${order.transactionId || "N/A"}
===========================================================
LICENSE KEY:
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

  return (
    <div className="space-y-6">
      {/* Dynamic Sub Tab Selector */}
      <div className="flex border-b border-slate-200 gap-1 mb-2 bg-slate-50 p-1 rounded-xl">
        <button
          onClick={() => setSubTab("orders")}
          className={`px-4 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
            subTab === "orders"
              ? "bg-white text-blue-600 shadow-sm border border-slate-200/50"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <CreditCard className="w-3.5 h-3.5" />
          Purchase Orders Table ({orders.length})
        </button>
        <button
          onClick={() => {
            setSubTab("customers");
            fetchCustomers();
          }}
          className={`px-4 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
            subTab === "customers"
              ? "bg-white text-blue-600 shadow-sm border border-slate-200/50"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <User className="w-3.5 h-3.5" />
          Customers Registry Database ({customers.length})
        </button>
      </div>

      {subTab === "orders" ? (
        <>
          {/* Revenue Tracking Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(() => {
              const verifiedOrders = orders.filter(o => o.status === "approved" || o.status === "completed");
              const today = new Date();
              const todayStr = today.toISOString().split("T")[0];
              const monthStr = todayStr.substring(0, 7);

              const todayRev = verifiedOrders.filter(o => 
                (o.createdAt && typeof o.createdAt === "string" && o.createdAt.startsWith(todayStr)) || 
                (o.approvedAt && typeof o.approvedAt === "string" && o.approvedAt.startsWith(todayStr))
              ).reduce((acc, curr) => acc + (curr.amount || 0), 0);

              const monthRev = verifiedOrders.filter(o => 
                (o.createdAt && typeof o.createdAt === "string" && o.createdAt.startsWith(monthStr)) || 
                (o.approvedAt && typeof o.approvedAt === "string" && o.approvedAt.startsWith(monthStr))
              ).reduce((acc, curr) => acc + (curr.amount || 0), 0);

              const totalRev = verifiedOrders.reduce((acc, curr) => acc + (curr.amount || 0), 0);

              return (
                <>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Today's Revenue</h3>
                    <p className="text-2xl font-black text-slate-800 mt-1">৳{todayRev.toLocaleString()}</p>
                    <p className="text-[10px] text-emerald-500 font-semibold mt-1">From verified payments today</p>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Monthly Revenue</h3>
                    <p className="text-2xl font-black text-slate-800 mt-1">৳{monthRev.toLocaleString()}</p>
                    <p className="text-[10px] text-emerald-500 font-semibold mt-1">This month ({monthStr})</p>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Lifetime Revenue</h3>
                    <p className="text-2xl font-black text-slate-800 mt-1">৳{totalRev.toLocaleString()}</p>
                    <p className="text-[10px] text-slate-400 font-semibold mt-1">Total across all verified orders</p>
                  </div>
                </>
              );
            })()}
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-96">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text"
                placeholder="Search by name, username, email, transaction ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              />
            </div>
            <div className="flex items-center gap-3 w-full md:w-auto justify-end">
              <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select 
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="text-xs font-bold text-slate-600 bg-transparent outline-none cursor-pointer"
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="under_review">Under Review</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <button 
                onClick={fetchOrders}
                className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all text-slate-600 cursor-pointer"
                title="Refresh database"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Admin Order Table with All Required Columns */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1300px]">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Customer Name</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Username</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Email</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Invoice</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Plan</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Amount</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Payment Method</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Sender Number</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Transaction ID</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Screenshot</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Bound Domain</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Internal Notes</th>
                <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider text-right sticky right-0 bg-slate-50">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr>
                  <td colSpan={13} className="py-20 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-500 mx-auto" />
                    <p className="text-xs text-slate-400 mt-2 font-medium">Fetching orders from ledger...</p>
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-20 text-center">
                    <FileText className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                    <p className="text-xs text-slate-400 font-medium">No orders found.</p>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/50 transition-colors group text-xs text-slate-700">
                    {/* Customer Name */}
                    <td className="px-4 py-4 font-bold text-slate-800">
                      {order.customerName || "N/A"}
                    </td>

                    {/* Username */}
                    <td className="px-4 py-4 font-mono text-[11px] text-slate-600">
                      @{order.username || "N/A"}
                    </td>

                    {/* Email */}
                    <td className="px-4 py-4 font-mono text-[11px]">
                      {order.email}
                    </td>

                    {/* Invoice */}
                    <td className="px-4 py-4">
                      <div className="flex flex-col">
                        <span className="font-mono font-bold text-slate-900">{order.invoiceNumber}</span>
                        <span className="text-[10px] text-slate-400">{new Date(order.createdAt).toLocaleDateString()}</span>
                      </div>
                    </td>

                    {/* Plan */}
                    <td className="px-4 py-4 uppercase font-bold tracking-wider text-[10px] text-slate-600">
                      {order.tier}
                    </td>

                    {/* Amount */}
                    <td className="px-4 py-4 font-black text-blue-600 font-mono">
                      ৳{order.amount}
                    </td>

                    {/* Payment Method */}
                    <td className="px-4 py-4">
                      <span className="font-bold px-2 py-0.5 bg-slate-100 rounded text-slate-700">
                        {order.paymentMethod || "N/A"}
                      </span>
                    </td>

                    {/* Sender Number */}
                    <td className="px-4 py-4 font-mono">
                      {order.senderNumber || "N/A"}
                    </td>

                    {/* Transaction ID */}
                    <td className="px-4 py-4 font-mono font-bold text-indigo-600 select-all">
                      {order.transactionId || "N/A"}
                    </td>

                    {/* Screenshot column with viewer option */}
                    <td className="px-4 py-4">
                      {order.paymentMethod && order.paymentMethod !== "N/A" ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setViewingScreenshotOrder(order)}
                            className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-bold hover:underline cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View Screenshot
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">No Submission</span>
                      )}
                    </td>

                    {/* Status badge */}
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusStyle(order.status)}`}>
                        {order.status?.replace('_', ' ')?.toUpperCase()}
                      </span>
                    </td>

                    {/* Bound Domain Column */}
                    <td className="px-4 py-4">
                      {order.boundDomain ? (
                        <div className="flex flex-col gap-1 min-w-[120px]">
                          <div className="flex items-center gap-1 text-[10px] font-bold text-slate-900 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded shadow-sm">
                            <Globe className="w-3 h-3 text-emerald-600" />
                            {order.boundDomain}
                          </div>
                          <button 
                            onClick={() => {
                              if (window.confirm(`UNBIND domain ${order.boundDomain} for this license?`)) {
                                SimulatorService.resetLicenseBinding(order.id).then(() => {
                                  alert("Domain unbound!");
                                  fetchOrders();
                                });
                              }
                            }}
                            className="text-[9px] font-black text-rose-600 hover:text-rose-700 uppercase text-left pl-1"
                          >
                            Unbind / Transfer
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-300 italic">No domain bound</span>
                      )}
                    </td>

                    {/* Internal Notes edit & view */}
                    <td className="px-4 py-4 max-w-[200px]">
                      {editingNotesOrderId === order.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={adminNotesText}
                            onChange={(e) => setAdminNotesText(e.target.value)}
                            className="bg-white border border-slate-300 rounded px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-blue-500 w-full"
                            placeholder="Type internal note..."
                          />
                          <button
                            onClick={() => handleSaveNotesInline(order.id, adminNotesText)}
                            disabled={savingNotes}
                            className="p-1 bg-slate-900 hover:bg-slate-800 text-white rounded cursor-pointer disabled:opacity-50"
                            title="Save"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-1 group/note">
                          <span className="truncate italic text-slate-500 text-[11px]" title={order.adminNotes}>
                            {order.adminNotes || "No internal logs."}
                          </span>
                          <button
                            onClick={() => startEditingNotes(order)}
                            className="opacity-0 group-hover/note:opacity-100 p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition-all cursor-pointer"
                            title="Edit notes"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </td>

                    {/* Horizontal actions sticky col */}
                    <td className="px-4 py-4 text-right sticky right-0 bg-white shadow-[-4px_0_12px_rgba(0,0,0,0.02)] group-hover:bg-slate-50/50 transition-colors">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Approve Button */}
                        <button
                          onClick={() => handleApprove(order.id)}
                          disabled={actionLoading || order.status === "approved" || order.status === "cancelled"}
                          className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                            order.status === "approved"
                              ? "bg-emerald-50 text-emerald-400 border-emerald-100 cursor-not-allowed"
                              : "bg-white border-emerald-100 text-emerald-600 hover:bg-emerald-50 hover:border-emerald-200"
                          }`}
                          title="Approve Order"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>

                        {/* Reject Button */}
                        <button
                          onClick={() => handleRejectOpen(order)}
                          disabled={actionLoading || order.status === "rejected" || order.status === "approved" || order.status === "cancelled"}
                          className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                            order.status === "rejected"
                              ? "bg-rose-50 text-rose-400 border-rose-100 cursor-not-allowed"
                              : "bg-white border-rose-100 text-rose-600 hover:bg-rose-50 hover:border-rose-200"
                          }`}
                          title="Reject Order"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>

                        {/* Cancel Button */}
                        <button
                          onClick={() => handleCancelOrder(order.id)}
                          disabled={actionLoading || order.status === "cancelled" || order.status === "approved"}
                          className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                            order.status === "cancelled"
                              ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                              : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                          }`}
                          title="Cancel Order"
                        >
                          <Clock className="w-4 h-4" />
                        </button>

                        {/* Standalone Generate License button */}
                        <button
                          onClick={() => handleGenerateLicense(order.id)}
                          disabled={actionLoading}
                          className="p-1.5 bg-white border border-indigo-100 rounded-lg text-indigo-600 hover:bg-indigo-50 hover:border-indigo-200 transition-all cursor-pointer"
                          title="Generate License Key"
                        >
                          <Key className="w-4 h-4" />
                        </button>

                        {/* View Details modal launcher */}
                        <button 
                          onClick={() => setSelectedOrder(order)}
                          className="p-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-all text-slate-500 hover:text-blue-600 cursor-pointer"
                          title="View Ledger Verification & Invoice Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Delete Button (Soft Delete) */}
                        <button 
                          onClick={() => handleDeleteOrder(order.id)}
                          disabled={actionLoading}
                          className="p-1.5 bg-white border border-rose-100 rounded-lg text-rose-500 hover:bg-rose-50 hover:border-rose-200 transition-all cursor-pointer"
                          title="Delete Order (Soft Delete)"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      ) : (
        <>
          {/* Search bar for Customers */}
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-96">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text"
                placeholder="Search customers by name, username, email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              />
            </div>
            <button 
              onClick={fetchCustomers}
              className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all text-slate-600 cursor-pointer flex items-center gap-1.5 font-bold text-xs"
              title="Refresh Customers Database"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${customersLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Registry</span>
            </button>
          </div>

          {/* Customers Registry Database Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1000px]">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100">
                    <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Customer Info</th>
                    <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Username</th>
                    <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Email</th>
                    <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Plan & Role</th>
                    <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Trial Progress</th>
                    <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">License Key</th>
                    <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider">Registered (UTC)</th>
                    <th className="px-4 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-wider text-right">Actions / Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-xs">
                  {customersLoading ? (
                    <tr>
                      <td colSpan={7} className="py-16 text-center">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
                          <p className="text-slate-500 font-bold">Querying customer profiles...</p>
                        </div>
                      </td>
                    </tr>
                  ) : customers.filter(cust => {
                      const term = search.toLowerCase();
                      return (
                        cust.email?.toLowerCase().includes(term) ||
                        cust.name?.toLowerCase().includes(term) ||
                        cust.username?.toLowerCase().includes(term)
                      );
                    }).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-16 text-center text-slate-400 italic">
                        No customer registry profiles found matching criteria.
                      </td>
                    </tr>
                  ) : (
                    customers.filter(cust => {
                      const term = search.toLowerCase();
                      return (
                        cust.email?.toLowerCase().includes(term) ||
                        cust.name?.toLowerCase().includes(term) ||
                        cust.username?.toLowerCase().includes(term)
                      );
                    }).map((cust) => (
                      <tr key={cust.uid} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-4 py-3.5 font-bold text-slate-800">
                          <div className="flex items-center gap-2">
                            <User className="w-4 h-4 text-slate-400 shrink-0" />
                            <span>{cust.name || "N/A"}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-slate-600">
                          @{cust.username || "N/A"}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-slate-500 select-all">
                          {cust.email}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                            cust.premiumStatus === "active" 
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-100" 
                              : "bg-slate-50 text-slate-600 border border-slate-150"
                          }`}>
                            {cust.premiumStatus === "active" ? "PREMIUM ACTIVE" : "FREE TRIAL"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          {cust.planId === "trial" || cust.planId === "3day" || (cust.premiumStatus !== "active" && !cust.licenseKey) ? (
                            <div className="flex flex-col gap-1.5">
                              <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase">
                                <span>Articles</span>
                                <span>{cust.published_count || 0} / {cust.publish_limit || 30}</span>
                              </div>
                              <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                                <div 
                                  className={`h-full transition-all ${
                                    (cust.published_count || 0) >= (cust.publish_limit || 30) ? "bg-rose-500" : "bg-blue-500"
                                  }`}
                                  style={{ width: `${Math.min(100, ((cust.published_count || 0) / (cust.publish_limit || 30)) * 100)}%` }}
                                />
                              </div>
                              <div className="flex items-center gap-1 text-[9px] font-bold text-slate-500">
                                <Clock className="w-2.5 h-2.5" />
                                <span>Expires: {cust.license_expiry || 'N/A'}</span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-300 text-[10px] italic">N/A (Paid)</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-mono font-bold text-slate-700">
                          {cust.licenseKey ? (
                            <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-100">
                              {cust.licenseKey}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-normal italic">No License Keys</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-slate-400 font-mono text-[11px]">
                          {cust.createdAt ? new Date(cust.createdAt).toLocaleString("en-US", { timeZone: "UTC" }) : "N/A"} UTC
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-slate-600">
                          <div className="flex justify-end gap-2 items-center">
                            {cust.screenshotUrl && (
                              <button
                                onClick={() => {
                                  // Construct mock order object so viewing screenshot modal works flawlessly
                                  setViewingScreenshotOrder({
                                    id: cust.uid,
                                    invoiceNumber: `CUSTOMER-RECEIPT`,
                                    email: cust.email,
                                    senderNumber: cust.senderNumber || "N/A",
                                    transactionId: cust.transactionId || "N/A",
                                    paymentMethod: cust.paymentMethod || "N/A",
                                    screenshotUrl: cust.screenshotUrl,
                                    amount: cust.amountPaid || 0,
                                    tier: "premium",
                                    status: "approved",
                                    createdAt: cust.createdAt || new Date().toISOString()
                                  } as any);
                                }}
                                className="px-2 py-1 bg-blue-50 text-blue-600 border border-blue-100 rounded text-[10px] hover:bg-blue-100 font-extrabold flex items-center gap-1 transition-all cursor-pointer"
                                title="View Payment Screenshot"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>VIEW RECEIPT</span>
                              </button>
                            )}
                            
                            <button
                              onClick={async () => {
                                if (window.confirm(`Are you sure you want to RESET the license usage for ${cust.email}? This will set published count to 0 and reset trial duration if applicable.`)) {
                                  setActionLoading(true);
                                  try {
                                    await SimulatorService.resetLicense(cust.uid);
                                    fetchCustomers();
                                    console.log("License reset successful.");
                                  } catch (err) {
                                    console.error(err);
                                  } finally {
                                    setActionLoading(false);
                                  }
                                }
                              }}
                              disabled={actionLoading}
                              className="p-1.5 bg-white border border-amber-100 rounded-lg text-amber-600 hover:bg-amber-50 transition-all cursor-pointer"
                              title="Reset License Usage & Expiry"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${actionLoading ? 'animate-spin' : ''}`} />
                            </button>

                            <span className="text-[10px] text-slate-400 italic">Verified ID</span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* REJECTION REASON MODAL (REQUIRED FOR REJECTION) */}
      <AnimatePresence>
        {rejectingOrder && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 border border-slate-100 flex flex-col space-y-4"
            >
              <div className="flex items-center gap-2 text-rose-600 border-b border-slate-100 pb-3">
                <XCircle className="w-5 h-5 shrink-0" />
                <h3 className="text-sm font-black uppercase tracking-tight">Rejection Reason Required</h3>
              </div>
              
              <div className="text-xs text-slate-500 leading-relaxed font-medium">
                Please enter a descriptive reason why the manual payment verification failed for order <span className="font-mono font-bold text-slate-800">{rejectingOrder.invoiceNumber}</span>. This reason will be instantly notified to the customer dashboard.
              </div>

              <textarea 
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Example: The Transaction ID 'TXN-9988' was not found in our Bkash ledger records. Please resubmit."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs focus:ring-2 focus:ring-rose-500 outline-none transition-all resize-none font-medium min-h-[90px]"
                rows={3}
              />

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  onClick={() => setRejectingOrder(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleRejectSubmit}
                  disabled={actionLoading || !rejectReason.trim()}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50 flex items-center gap-1 cursor-pointer shadow-md shadow-rose-200"
                >
                  {actionLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                  Confirm Rejection
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* VIEW SCREENSHOT MODAL */}
      <AnimatePresence>
        {viewingScreenshotOrder && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100 flex flex-col"
            >
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-500" />
                  <div>
                    <h3 className="text-xs font-bold text-slate-800">Payment Verification Receipt Screenshot</h3>
                    <p className="text-[10px] text-slate-400 font-mono">{viewingScreenshotOrder.invoiceNumber}</p>
                  </div>
                </div>
                <button onClick={() => setViewingScreenshotOrder(null)} className="p-1.5 hover:bg-slate-200 rounded-full transition-colors cursor-pointer">
                  <XCircle className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {/* Meta details */}
                <div className="grid grid-cols-2 gap-3 text-[11px] bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-slate-400 block text-[9px] uppercase font-black">Payment Method</span>
                    <span className="font-bold text-slate-800">{viewingScreenshotOrder.paymentMethod || "N/A"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[9px] uppercase font-black">Transaction ID</span>
                    <span className="font-bold text-indigo-700 font-mono">{viewingScreenshotOrder.transactionId || "N/A"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[9px] uppercase font-black">Sender Number</span>
                    <span className="font-bold text-slate-800 font-mono">{viewingScreenshotOrder.senderNumber || "N/A"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[9px] uppercase font-black">Amount</span>
                    <span className="font-bold text-blue-600">৳{viewingScreenshotOrder.amount} BDT</span>
                  </div>
                </div>

                {/* Screenshot Display or Simulated Receipt Receipt */}
                <div className="relative border border-slate-200 rounded-2xl overflow-hidden bg-slate-900 aspect-video flex items-center justify-center">
                  {viewingScreenshotOrder.screenshotUrl && viewingScreenshotOrder.screenshotUrl.startsWith("http") ? (
                    <img 
                      src={viewingScreenshotOrder.screenshotUrl} 
                      alt="Customer payment receipt screenshot" 
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    // Beautiful High-Fidelity Mock receipt generator
                    <div className="absolute inset-0 bg-slate-950 p-6 flex flex-col justify-between text-white font-mono select-none">
                      <div className="space-y-1 text-center border-b border-dashed border-white/20 pb-3">
                        <div className="text-sm font-bold tracking-widest text-blue-400">bKash Transaction Receipt</div>
                        <div className="text-[9px] text-white/50">MOBILE PAYMENT TRANSACTION VERIFIED</div>
                      </div>
                      
                      <div className="space-y-1.5 text-[11px] py-3">
                        <div className="flex justify-between">
                          <span className="text-white/40">MERCHANT:</span>
                          <span className="font-bold text-emerald-400">Wp NewsMaster Premium</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/40">INVOICE:</span>
                          <span>{viewingScreenshotOrder.invoiceNumber}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/40">SENDER:</span>
                          <span>{viewingScreenshotOrder.senderNumber}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/40">TXN ID:</span>
                          <span className="text-yellow-300 font-bold">{viewingScreenshotOrder.transactionId}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/40">METHOD:</span>
                          <span>{viewingScreenshotOrder.paymentMethod} Mobile Cash-In</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-white/40">DATE:</span>
                          <span>{new Date(viewingScreenshotOrder.createdAt).toLocaleString()}</span>
                        </div>
                      </div>

                      <div className="border-t border-dashed border-white/20 pt-3 flex items-center justify-between">
                        <span className="text-white/40 text-[10px]">TOTAL VERIFIED:</span>
                        <span className="text-md font-bold text-blue-400">৳{viewingScreenshotOrder.amount} BDT</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end">
                <button
                  onClick={() => setViewingScreenshotOrder(null)}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Close Receipt
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ADMIN DETAILED LEDGER VERIFICATION MODAL */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[95vh]"
            >
              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center text-white">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Admin Ledger Verification</h3>
                    <p className="text-[10px] text-slate-500 font-mono font-medium">{selectedOrder.invoiceNumber}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedOrder(null)} className="p-2 hover:bg-slate-200 rounded-full transition-colors cursor-pointer">
                  <XCircle className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Visual Invoice info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Customer / User Info</p>
                    <p className="text-xs font-bold text-slate-800 truncate">{selectedOrder.customerName || "N/A"} (@{selectedOrder.username || "N/A"})</p>
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5">{selectedOrder.email}</p>\n                    {selectedOrder.domain && <p className="text-[10px] text-slate-500 font-mono mt-0.5">Domain: {selectedOrder.domain}</p>}
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <p className="text-[9px] font-black text-slate-400 uppercase mb-1">Plan / BDT Price</p>
                    <p className="text-xs font-bold text-slate-800 uppercase">{selectedOrder.tier} - <span className="text-blue-600 font-mono">৳{selectedOrder.amount} BDT</span></p>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">Generated: {new Date(selectedOrder.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>

                {/* Verification History Log */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4.5 space-y-2">
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Ledger Verification History
                  </p>
                  <div className="space-y-1.5 text-[11px] text-slate-600">
                    <div className="flex items-center justify-between">
                      <span>● Invoice initialized automatically</span>
                      <span className="font-mono text-slate-400">{new Date(selectedOrder.createdAt).toLocaleString()}</span>
                    </div>
                    {selectedOrder.paymentMethod && selectedOrder.paymentMethod !== "N/A" && (
                      <div className="flex items-center justify-between border-t border-slate-100 pt-1.5">
                        <span>● Payment submitted manually by customer</span>
                        <span className="font-mono text-slate-400">{selectedOrder.submittedAt ? new Date(selectedOrder.submittedAt).toLocaleString() : "Pending review"}</span>
                      </div>
                    )}
                    {(selectedOrder.status === "approved" || selectedOrder.status === "rejected") && (
                      <div className="flex items-center justify-between border-t border-slate-100 pt-1.5 font-bold">
                        <span>● Administrator verified & marked as ({selectedOrder.status?.toUpperCase()})</span>
                        <span className="font-mono text-slate-400">{new Date(selectedOrder.updatedAt).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Customer Payment Submission Details */}
                <div className="space-y-3">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Manual Payment Details</h4>
                  {selectedOrder.paymentMethod && selectedOrder.paymentMethod !== "N/A" ? (
                    <div className="bg-blue-50/50 border border-blue-100 p-4 rounded-xl space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-medium text-slate-700">
                        <div>
                          <p className="text-[9px] font-black text-blue-600 uppercase mb-0.5">Payment Method</p>
                          <p className="font-bold text-slate-900 bg-white px-2 py-1 rounded border border-blue-50 inline-block">{selectedOrder.paymentMethod}</p>
                        </div>
                        <div>
                          <p className="text-[9px] font-black text-blue-600 uppercase mb-0.5">Transaction ID</p>
                          <p className="font-bold font-mono text-blue-800 bg-white px-2 py-1 rounded border border-blue-50 select-all">{selectedOrder.transactionId}</p>
                        </div>
                        <div>
                          <p className="text-[9px] font-black text-blue-600 uppercase mb-0.5">Sender Number</p>
                          <p className="font-bold font-mono text-slate-900 bg-white px-2 py-1 rounded border border-blue-50">{selectedOrder.senderNumber}</p>
                        </div>
                        <div>
                          <p className="text-[9px] font-black text-blue-600 uppercase mb-0.5">Submission Date</p>
                          <p className="font-bold text-slate-900 bg-white px-2 py-1 rounded border border-blue-50">{selectedOrder.submittedAt ? new Date(selectedOrder.submittedAt).toLocaleDateString() : "N/A"}</p>
                        </div>
                      </div>

                      {selectedOrder.screenshotUrl && (
                        <div className="pt-2">
                          <button
                            onClick={() => setViewingScreenshotOrder(selectedOrder)}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                            Open Receipt Screenshot Popup
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center">
                      <Clock className="w-5 h-5 text-slate-300 mx-auto mb-1.5" />
                      <p className="text-xs font-bold text-slate-600">No payment details submitted yet.</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">The customer hasn't completed the transaction flow for this invoice number.</p>
                    </div>
                  )}
                </div>

                {/* If approved display active license and Quota Management */}
                {selectedOrder.status === "approved" && (
                  <div className="space-y-4">
                    <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                        <CheckCircle className="w-5 h-5" />
                      </div>
                      <div className="space-y-1 w-full">
                        <div className="flex items-center justify-between">
                           <h5 className="text-xs font-bold text-emerald-950">License Issued Successfully</h5>
                           {selectedOrder.boundDomain && (
                             <div className="flex items-center gap-1.5 px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-lg text-[9px] font-black uppercase">
                               <Globe className="w-3 h-3" />
                               Bound to: {selectedOrder.boundDomain}
                             </div>
                           )}
                        </div>
                        <p className="text-[11px] text-emerald-700">Cryptographic validation key is active on client dashboard.</p>
                        <div className="flex items-center gap-2 mt-2">
                          {selectedOrder.licenseKey && (
                            <div className="flex-1 font-mono text-xs font-bold text-indigo-900 bg-white border border-indigo-100 px-3 py-2 rounded-lg select-all truncate">
                              {selectedOrder.licenseKey}
                            </div>
                          )}
                          {selectedOrder.boundDomain && (
                            <button
                              onClick={async () => {
                                if (window.confirm(`Force UNBIND license from ${selectedOrder.boundDomain}?`)) {
                                  await SimulatorService.resetLicenseBinding(selectedOrder.id);
                                  alert("License unbound successfully!");
                                  setSelectedOrder({...selectedOrder, boundDomain: null});
                                  fetchOrders();
                                }
                              }}
                              className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black uppercase transition-all shadow-sm"
                            >
                              Unbind
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* NEW Quota Management UI */}
                    <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-2xl space-y-3">
                      <div className="flex items-center gap-2 mb-2">
                        <RefreshCw className="w-4 h-4 text-indigo-600" />
                        <h5 className="text-[10px] font-black text-indigo-950 uppercase tracking-wider">News Rewrite Quota (Plan Based)</h5>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Included Quota</p>
                          <div className="bg-white border border-indigo-100 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900">
                            {selectedOrder.includedNews || 0} Articles
                          </div>
                        </div>
                        <div>
                          <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Bonus Quota</p>
                          <div className="bg-white border border-indigo-100 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900">
                            {selectedOrder.bonusNews || 0} Articles
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-2">
                        <button 
                          onClick={async () => {
                            if (!selectedOrder.licenseKey) return;
                            if (window.confirm("Are you sure you want to reset this customer's news rewrite quota?")) {
                              setActionLoading(true);
                              try {
                                await SimulatorService.resetNewsQuota(selectedOrder.licenseKey);
                                alert("Quota reset successful!");
                              } catch (e: any) {
                                alert(e.message);
                              } finally {
                                setActionLoading(false);
                              }
                            }
                          }}
                          className="flex-1 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Reset Used Quota
                        </button>
                        <button 
                          onClick={async () => {
                            if (!selectedOrder.licenseKey) return;
                            const newPlan = window.prompt("Enter new Plan ID (3day, 1mon, 3mon, 6mon, 1yer):", selectedOrder.planId);
                            if (newPlan) {
                              setActionLoading(true);
                              try {
                                await SimulatorService.upgradeNewsQuota(selectedOrder.licenseKey, newPlan);
                                alert("Plan upgrade/downgrade successful!");
                                fetchOrders();
                              } catch (e: any) {
                                alert(e.message);
                              } finally {
                                setActionLoading(false);
                              }
                            }
                          }}
                          className="flex-1 px-3 py-2 bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 rounded-xl text-[10px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" />
                          Modify Quota / Plan
                        </button>
                      </div>
                    </div>

                    {/* NEW License Binding & Security Section */}
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3 mt-4">
                      <div className="flex items-center gap-2 mb-2">
                        <ShieldCheck className="w-4 h-4 text-slate-600" />
                        <h5 className="text-[10px] font-black text-slate-900 uppercase tracking-wider">License Server Security & Binding</h5>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Bound Domain</p>
                          <div className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900 flex justify-between items-center">
                            <span className="truncate">{selectedOrder.boundDomain || "Unbound (Awaiting First Activation)"}</span>
                          </div>
                        </div>
                        <div>
                          <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Plugin Version</p>
                          <div className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900">
                            {selectedOrder.pluginVersion || "Unknown"}
                          </div>
                        </div>
                        <div>
                          <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Activated At</p>
                          <div className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900">
                            {selectedOrder.activatedAt ? new Date(selectedOrder.activatedAt).toLocaleString() : "N/A"}
                          </div>
                        </div>
                        <div>
                          <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Expires At</p>
                          <div className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900 text-rose-600">
                            {selectedOrder.expiresAt ? (selectedOrder.expiresAt === "Lifetime" ? "Lifetime" : new Date(selectedOrder.expiresAt).toLocaleString()) : "N/A"}
                          </div>
                        </div>
                        <div>
                          <p className="text-[9px] font-bold text-slate-500 uppercase mb-1">Last Validated</p>
                          <div className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-900 text-emerald-600">
                            {selectedOrder.lastValidatedAt ? new Date(selectedOrder.lastValidatedAt).toLocaleString() : "Never"}
                          </div>
                        </div>
                      </div>

                      {selectedOrder.failedAttemptsLog && selectedOrder.failedAttemptsLog.length > 0 && (
                         <div className="mt-3">
                           <p className="text-[9px] font-bold text-slate-500 uppercase mb-1 flex items-center gap-1"><ShieldAlert className="w-3 h-3 text-rose-500"/> Security Audit Logs ({selectedOrder.failedAttemptsLog.length})</p>
                           <div className="max-h-32 overflow-y-auto bg-white border border-slate-200 rounded-lg text-[10px] divide-y divide-slate-100">
                             {selectedOrder.failedAttemptsLog.slice(0, 5).map((log: any, i: number) => (
                               <div key={i} className="p-2 flex flex-col gap-1">
                                 <span className="font-bold text-rose-700">{log.reason}</span>
                                 <span className="text-slate-500">Domain: {log.domain} | IP: {log.ip} | v{log.pluginVersion} | {new Date(log.timestamp).toLocaleString()}</span>
                               </div>
                             ))}
                             {selectedOrder.failedAttemptsLog.length > 5 && (
                               <div className="p-2 text-center text-slate-400 italic">Showing 5 most recent...</div>
                             )}
                           </div>
                         </div>
                      )}

                      <div className="pt-2 border-t border-slate-200">
                        <button 
                          onClick={async () => {
                            if (!selectedOrder.boundDomain) {
                               alert("This license is not bound to any domain yet.");
                               return;
                            }
                            if (window.confirm(`Are you sure you want to unbind this license from ${selectedOrder.boundDomain}? The customer will be able to activate it on a new domain.`)) {
                              setActionLoading(true);
                              try {
                                await SimulatorService.resetLicenseBinding(selectedOrder.id);
                                alert("License binding reset successfully!");
                                fetchOrders();
                              } catch (e: any) {
                                alert(e.message);
                              } finally {
                                setActionLoading(false);
                              }
                            }
                          }}
                          disabled={!selectedOrder.boundDomain || actionLoading}
                          className="w-full px-3 py-2 bg-slate-900 hover:bg-black text-white rounded-xl text-[10px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Key className="w-3 h-3" />
                          {selectedOrder.boundDomain ? `Unbind from ${selectedOrder.boundDomain}` : "Unbound (Awaiting First Activation)"}
                        </button>
                      </div>
                    </div>

                  </div>
                )}

                {/* If rejected display rejection note */}
                {selectedOrder.status === "rejected" && (
                  <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl space-y-2">
                    <div className="flex items-center gap-2">
                      <XCircle className="w-4 h-4 text-rose-600" />
                      <h5 className="text-xs font-bold text-rose-950">Order Rejected</h5>
                    </div>
                    <p className="text-[11px] text-rose-800 font-medium italic">" {selectedOrder.rejectionReason || "No details provided" } "</p>
                  </div>
                )}

                {/* Admin Notes update sector */}
                <div className="space-y-2 border-t border-slate-100 pt-4">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Administrator Logs / Custom Notes</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={editingNotesOrderId === selectedOrder.id ? adminNotesText : (selectedOrder.adminNotes || "")}
                      onChange={(e) => {
                        setEditingNotesOrderId(selectedOrder.id);
                        setAdminNotesText(e.target.value);
                      }}
                      placeholder="Add an internal comment or verification trace note..."
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                    />
                    <button
                      onClick={() => handleSaveNotesInline(selectedOrder.id, adminNotesText)}
                      disabled={savingNotes}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 disabled:opacity-50 cursor-pointer"
                    >
                      {savingNotes ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Edit2 className="w-3 h-3" />}
                      Save Notes
                    </button>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row justify-between gap-3 shrink-0">
                <div className="flex gap-2">
                  <button
                    onClick={() => handleDownloadInvoice(selectedOrder)}
                    className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-3xs cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-400" />
                    Download Invoice
                  </button>
                  
                  {selectedOrder.status !== "cancelled" && selectedOrder.status !== "approved" && (
                    <button
                      onClick={() => handleCancelOrder(selectedOrder.id)}
                      className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    >
                      Force Cancel
                    </button>
                  )}
                </div>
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
    </div>
  );
};
