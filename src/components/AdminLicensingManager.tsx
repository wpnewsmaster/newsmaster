import React, { useState, useEffect } from "react";
import { 
  LicensingService, 
  LicenseEntity, 
  LicenseStatus, 
  QuotaAdjustmentLedger,
  ActivationRequestEntity,
  ActivationRequestStatus
} from "../lib/licensing-service";
import { 
  collection, 
  query, 
  orderBy, 
  limit, 
  getDocs, 
  onSnapshot 
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { ensureAdminAuth } from "../lib/admin-auth";
import { 
  Key, 
  Search, 
  Filter, 
  PlusCircle, 
  RefreshCw, 
  Sliders, 
  Globe, 
  User, 
  Clock, 
  ShieldCheck, 
  ShieldAlert, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Edit3, 
  Activity, 
  Layers, 
  ChevronRight, 
  X, 
  Sparkles,
  Lock,
  Unlock,
  FileText,
  ExternalLink,
  Eye,
  Check,
  Download,
  Trash2,
  RotateCcw,
  Trash,
  AlertTriangle
} from "lucide-react";

interface ActivationLogEntity {
  id?: string;
  licenseKey: string;
  domain: string;
  action: "ACTIVATE" | "VALIDATE" | "DEACTIVATE" | "RENEW" | "HEARTBEAT";
  status: "SUCCESS" | "FAILED";
  timestamp: string;
  ipAddress?: string;
  userAgent?: string;
  details?: any;
}

export const AdminLicensingManager: React.FC = () => {
  const [licenses, setLicenses] = useState<LicenseEntity[]>([]);
  const [activationRequests, setActivationRequests] = useState<ActivationRequestEntity[]>([]);
  const [logs, setLogs] = useState<ActivationLogEntity[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<"requests" | "licenses" | "logs">("licenses");
  
  // Search & Filters for Licenses
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [planFilter, setPlanFilter] = useState<string>("ALL");
  const [planTypeFilter, setPlanTypeFilter] = useState<"ALL" | "PAID" | "TRIAL">("ALL");

  // Search & Filters for Requests
  const [requestSearchTerm, setRequestSearchTerm] = useState<string>("");
  const [requestStatusFilter, setRequestStatusFilter] = useState<string>("ALL");

  // Selection & Modals - Licenses
  const [selectedLicense, setSelectedLicense] = useState<LicenseEntity | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [isQuotaModalOpen, setIsQuotaModalOpen] = useState<boolean>(false);
  const [isRenewModalOpen, setIsRenewModalOpen] = useState<boolean>(false);

  // Selection & Modals - Requests
  const [selectedRequest, setSelectedRequest] = useState<ActivationRequestEntity | null>(null);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState<boolean>(false);
  const [requestToReject, setRequestToReject] = useState<ActivationRequestEntity | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState<string>("");
  const [rejectMsg, setRejectMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Form States - New License
  const [newUserId, setNewUserId] = useState<string>("");
  const [newCustomerEmail, setNewCustomerEmail] = useState<string>("");
  const [newPlanId, setNewPlanId] = useState<string>("1mon");
  const [newPlanName, setNewPlanName] = useState<string>("1 Month License");
  const [newPlanQuota, setNewPlanQuota] = useState<number>(500);
  const [newDurationDays, setNewDurationDays] = useState<number>(30);
  const [newOrderId, setNewOrderId] = useState<string>("");
  const [customLicenseKey, setCustomLicenseKey] = useState<string>("");
  const [createMsg, setCreateMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Form States - Quota Override
  const [quotaBonus, setQuotaBonus] = useState<number>(0);
  const [quotaAdjustment, setQuotaAdjustment] = useState<number>(0);
  const [quotaReason, setQuotaReason] = useState<string>("");
  const [quotaMsg, setQuotaMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Form States - Renewal
  const [renewDays, setRenewDays] = useState<number>(30);
  const [renewMsg, setRenewMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Action status message
  const [actionMsg, setActionMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Trash / Restore / Permanent Delete States
  const [licenseToTrash, setLicenseToTrash] = useState<LicenseEntity | null>(null);
  const [isTrashModalOpen, setIsTrashModalOpen] = useState<boolean>(false);
  const [licenseToRestore, setLicenseToRestore] = useState<LicenseEntity | null>(null);
  const [isRestoreModalOpen, setIsRestoreModalOpen] = useState<boolean>(false);
  const [licenseToDelete, setLicenseToDelete] = useState<LicenseEntity | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
  const [isActionLoading, setIsActionLoading] = useState<boolean>(false);

  // Load licenses, requests, and logs
  const fetchAllData = async () => {
    setLoading(true);
    try {
      try {
        await ensureAdminAuth();
      } catch (authErr: any) {
        console.warn("ensureAdminAuth in AdminLicensingManager:", authErr?.message);
      }

      const data = await LicensingService.getAllLicenses();
      setLicenses(data);

      const reqs = await LicensingService.getAllActivationRequests();
      // Ensure pending requests are fully included and sorted
      reqs.sort((a, b) => new Date(b.requestedAt || 0).getTime() - new Date(a.requestedAt || 0).getTime());
      setActivationRequests(reqs);

      // Fetch logs from audit-logs
      try {
        const logsRef = collection(db, "audit-logs");
        const qLogs = query(logsRef, orderBy("timestamp", "desc"), limit(100));
        const logSnap = await getDocs(qLogs);
        const logData = logSnap.docs.map(doc => ({ id: doc.id, ...(doc.data() as ActivationLogEntity) }));
        setLogs(logData);
      } catch (logErr: any) {
        console.warn("Could not load audit logs:", logErr?.message);
      }
    } catch (err: any) {
      console.warn("Notice loading licensing data:", err?.message || err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Separate active and trashed licenses
  const activeLicenses = licenses.filter(l => !l.isTrashed);
  const trashedLicenses = licenses.filter(l => l.isTrashed);
  const trashedCount = trashedLicenses.length;

  // Summary Counts (computed directly from non-trashed central database licenses)
  const totalCount = activeLicenses.length;
  const activeCount = activeLicenses.filter(l => l.status === "ACTIVE").length;
  const pendingCount = activeLicenses.filter(l => l.status === "PENDING" || l.status === "UNACTIVATED").length;
  const expiredCount = activeLicenses.filter(l => l.status === "EXPIRED").length;
  const suspendedCount = activeLicenses.filter(l => l.status === "SUSPENDED").length;
  const revokedCount = activeLicenses.filter(l => l.status === "REVOKED").length;
  const trialCount = activeLicenses.filter(l => l.isTrial || l.planId === "3day" || l.licenseKey.includes("3DAY")).length;
  const paidCount = activeLicenses.filter(l => !l.isTrial && l.planId !== "3day" && !l.licenseKey.includes("3DAY")).length;
  
  const pendingRequestsCount = activationRequests.filter(r => {
    const st = (r.requestStatus || "").toString().toUpperCase().trim();
    return st === "PENDING_APPROVAL" || st === "PENDING";
  }).length;

  const rejectedRequestsCount = activationRequests.filter(r => {
    const st = (r.requestStatus || "").toString().toUpperCase().trim();
    return st === "REJECTED";
  }).length;

  // Filtered Licenses (select baseList depending on statusFilter)
  const baseLicenseList = statusFilter === "TRASH" ? trashedLicenses : activeLicenses;
  const filteredLicenses = baseLicenseList.filter(lic => {
    const term = searchTerm.toLowerCase().trim();
    const matchesSearch = !term || 
      lic.licenseKey.toLowerCase().includes(term) ||
      lic.customerEmail.toLowerCase().includes(term) ||
      lic.userId.toLowerCase().includes(term) ||
      (lic.boundDomain && lic.boundDomain.toLowerCase().includes(term)) ||
      (lic.planName && lic.planName.toLowerCase().includes(term));

    const matchesStatus = statusFilter === "ALL" || statusFilter === "TRASH" || 
      (statusFilter === "REVOKED_OR_SUSPENDED" 
        ? (lic.status === "REVOKED" || lic.status === "SUSPENDED")
        : statusFilter === "PENDING"
        ? (lic.status === "PENDING" || lic.status === "UNACTIVATED")
        : lic.status === statusFilter);
        
    const matchesPlan = planFilter === "ALL" || lic.planId === planFilter;
    
    const isLicTrial = lic.isTrial || lic.planId === "3day" || lic.licenseKey.includes("3DAY");
    const matchesType = planTypeFilter === "ALL" || (planTypeFilter === "TRIAL" ? isLicTrial : !isLicTrial);

    return matchesSearch && matchesStatus && matchesPlan && matchesType;
  });

  // Filtered Requests
  const filteredRequests = activationRequests.filter(req => {
    const term = requestSearchTerm.toLowerCase().trim();
    const matchesSearch = !term ||
      (req.licenseKey && req.licenseKey.toLowerCase().includes(term)) ||
      (req.customerEmail && req.customerEmail.toLowerCase().includes(term)) ||
      (req.userId && req.userId.toLowerCase().includes(term)) ||
      (req.orderId && req.orderId.toLowerCase().includes(term)) ||
      (req.requestedDomain && req.requestedDomain.toLowerCase().includes(term)) ||
      (req.normalizedDomain && req.normalizedDomain.toLowerCase().includes(term)) ||
      (req.siteUrl && req.siteUrl.toLowerCase().includes(term));

    const reqStatus = (req.requestStatus || "").toString().toUpperCase().trim();
    const matchesStatus = requestStatusFilter === "ALL" || 
      (requestStatusFilter === "PENDING_APPROVAL" 
        ? (reqStatus === "PENDING_APPROVAL" || reqStatus === "PENDING")
        : reqStatus === requestStatusFilter.toUpperCase().trim());

    return matchesSearch && matchesStatus;
  });

  // Approve Activation Request
  const handleApproveRequest = async (requestId: string) => {
    setActionMsg(null);
    try {
      const res = await LicensingService.approveActivationRequest(requestId, "ADMIN_CONSOLE");
      if (res.success) {
        const txt = typeof res.message === "object" ? ((res.message as any)?.message || JSON.stringify(res.message)) : String(res.message || "");
        setActionMsg({ type: "success", text: txt });
        if (selectedRequest && (selectedRequest.id === requestId || selectedRequest.requestId === requestId)) {
          setSelectedRequest({
            ...selectedRequest,
            requestStatus: "APPROVED",
            approvedBy: "ADMIN_CONSOLE",
            approvedAt: new Date().toISOString()
          });
        }
        await fetchAllData();
      } else {
        const txt = typeof res.message === "object" ? ((res.message as any)?.message || JSON.stringify(res.message)) : String(res.message || "");
        setActionMsg({ type: "error", text: txt });
      }
    } catch (err: any) {
      setActionMsg({ type: "error", text: err.message || "Failed to approve activation request." });
    }
  };

  // Reject Activation Request
  const handleOpenRejectModal = (reqEntity: ActivationRequestEntity) => {
    setRequestToReject(reqEntity);
    setRejectionReasonInput("");
    setRejectMsg(null);
    setIsRejectModalOpen(true);
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestToReject) return;
    setRejectMsg(null);

    if (!rejectionReasonInput.trim()) {
      setRejectMsg({ type: "error", text: "A rejection reason is required." });
      return;
    }

    try {
      const reqId = requestToReject.id || requestToReject.requestId;
      const res = await LicensingService.rejectActivationRequest(reqId, "ADMIN_CONSOLE", rejectionReasonInput.trim());
      if (res.success) {
        setRejectMsg({ type: "success", text: res.message });
        if (selectedRequest && (selectedRequest.id === reqId || selectedRequest.requestId === reqId)) {
          setSelectedRequest({
            ...selectedRequest,
            requestStatus: "REJECTED",
            rejectedBy: "ADMIN_CONSOLE",
            rejectedAt: new Date().toISOString(),
            rejectionReason: rejectionReasonInput.trim()
          });
        }
        setTimeout(() => {
          setIsRejectModalOpen(false);
          setRequestToReject(null);
          setRejectionReasonInput("");
          setRejectMsg(null);
        }, 1200);
        await fetchAllData();
      } else {
        setRejectMsg({ type: "error", text: res.message });
      }
    } catch (err: any) {
      setRejectMsg({ type: "error", text: err.message || "Failed to reject activation request." });
    }
  };

  // Handle Plan Selection preset fill
  const handlePlanChange = (planId: string) => {
    setNewPlanId(planId);
    if (planId === "3day") {
      setNewPlanName("3 Days Free Trial");
      setNewPlanQuota(30);
      setNewDurationDays(3);
    } else if (planId === "1mon") {
      setNewPlanName("1 Month License");
      setNewPlanQuota(500);
      setNewDurationDays(30);
    } else if (planId === "3mon") {
      setNewPlanName("3 Months License");
      setNewPlanQuota(2000);
      setNewDurationDays(90);
    } else if (planId === "6mon") {
      setNewPlanName("6 Months License");
      setNewPlanQuota(5000);
      setNewDurationDays(180);
    } else if (planId === "1yer") {
      setNewPlanName("1 Year License");
      setNewPlanQuota(12000);
      setNewDurationDays(365);
    } else if (planId === "3yer") {
      setNewPlanName("3 Years License");
      setNewPlanQuota(36000);
      setNewDurationDays(1095);
    } else if (planId === "lifetime") {
      setNewPlanName("Lifetime Membership");
      setNewPlanQuota(999999);
      setNewDurationDays(36500); // 100 years
    }
  };

  // Create License Action
  const handleCreateLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateMsg(null);

    if (!newUserId.trim()) {
      setCreateMsg({ type: "error", text: "Customer Firebase UID is required." });
      return;
    }
    if (!newCustomerEmail.trim()) {
      setCreateMsg({ type: "error", text: "Customer Email is required." });
      return;
    }

    try {
      const orderId = newOrderId.trim() || `MANUAL-${Date.now()}`;
      const newLic = await LicensingService.createLicenseForOrder({
        orderId,
        userId: newUserId.trim(),
        customerEmail: newCustomerEmail.trim(),
        planId: newPlanId,
        planName: newPlanName,
        planQuota: newPlanQuota,
        durationDays: newDurationDays,
        customKey: customLicenseKey.trim() || undefined
      });

      setCreateMsg({ type: "success", text: `License created successfully: ${newLic.licenseKey}` });
      setTimeout(() => {
        setIsCreateModalOpen(false);
        setCreateMsg(null);
        setNewUserId("");
        setNewCustomerEmail("");
        setCustomLicenseKey("");
      }, 1500);
      await fetchAllData();
    } catch (err: any) {
      setCreateMsg({ type: "error", text: err.message || "Failed to create license." });
    }
  };

  // Status Change Actions
  const handleStatusChange = async (targetKey: string, newStatus: LicenseStatus) => {
    setActionMsg(null);
    try {
      const res = await LicensingService.updateLicenseStatus(targetKey, newStatus, "ADMIN_CONSOLE", `Status manually updated to ${newStatus}`);
      if (res.success) {
        setActionMsg({ type: "success", text: res.message });
        if (selectedLicense && selectedLicense.licenseKey === targetKey) {
          setSelectedLicense({ ...selectedLicense, status: newStatus });
        }
        await fetchAllData();
      } else {
        setActionMsg({ type: "error", text: res.message });
      }
    } catch (err: any) {
      setActionMsg({ type: "error", text: err.message || "Failed to update status." });
    }
  };

  // Quota Override Action
  const handleSaveQuotaOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLicense) return;
    setQuotaMsg(null);

    try {
      const res = await LicensingService.setCustomerQuotaOverride({
        licenseKey: selectedLicense.licenseKey,
        adminBonus: Number(quotaBonus),
        adminAdjustment: Number(quotaAdjustment),
        adminUserId: "ADMIN_CONSOLE",
        reason: quotaReason.trim() || "Admin Quota Override"
      });

      if (res.success && res.updatedQuota) {
        setQuotaMsg({ type: "success", text: res.message });
        setSelectedLicense({ ...selectedLicense, quota: res.updatedQuota });
        setTimeout(() => {
          setIsQuotaModalOpen(false);
          setQuotaMsg(null);
        }, 1500);
        await fetchAllData();
      } else {
        setQuotaMsg({ type: "error", text: res.message });
      }
    } catch (err: any) {
      setQuotaMsg({ type: "error", text: err.message || "Failed to adjust quota." });
    }
  };

  // Renewal Action
  const handleRenewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLicense) return;
    setRenewMsg(null);

    try {
      const res = await LicensingService.renewLicense(selectedLicense.licenseKey, Number(renewDays));
      if (res.success) {
        setRenewMsg({ type: "success", text: res.message });
        if (res.expiresAt) {
          setSelectedLicense({ ...selectedLicense, expiresAt: res.expiresAt, status: selectedLicense.boundDomain ? "ACTIVE" : "PENDING" });
        }
        setTimeout(() => {
          setIsRenewModalOpen(false);
          setRenewMsg(null);
        }, 1500);
        await fetchAllData();
      } else {
        setRenewMsg({ type: "error", text: res.message });
      }
    } catch (err: any) {
      setRenewMsg({ type: "error", text: err.message || "Failed to renew license." });
    }
  };

  // Domain Release Action
  const handleUnbindDomain = async (targetKey: string, domain: string) => {
    setActionMsg(null);
    if (!confirm(`Are you sure you want to unbind domain ${domain} from license ${targetKey}?`)) return;

    try {
      const res = await LicensingService.deactivateLicense(targetKey, domain, "Admin domain unbind request");
      if (res.success) {
        setActionMsg({ type: "success", text: res.message });
        if (selectedLicense && selectedLicense.licenseKey === targetKey) {
          setSelectedLicense({ ...selectedLicense, boundDomain: "", normalizedDomain: "", siteUrl: "", status: "PENDING" });
        }
        await fetchAllData();
      } else {
        setActionMsg({ type: "error", text: res.message });
      }
    } catch (err: any) {
      setActionMsg({ type: "error", text: err.message || "Failed to unbind domain." });
    }
  };

  // Status Badge Helpers
  const renderStatusBadge = (status: LicenseStatus) => {
    switch (status) {
      case "ACTIVE":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"><CheckCircle2 className="w-3 h-3" /> Active</span>;
      case "PENDING":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20"><Clock className="w-3 h-3" /> Pending</span>;
      case "EXPIRED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20"><AlertCircle className="w-3 h-3" /> Expired</span>;
      case "SUSPENDED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-500/10 text-orange-400 border border-orange-500/20"><ShieldAlert className="w-3 h-3" /> Suspended</span>;
      case "REVOKED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20"><XCircle className="w-3 h-3" /> Revoked</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-700 text-slate-300">{status}</span>;
    }
  };

  // Trash Action Handlers
  const handleConfirmMoveToTrash = async () => {
    if (!licenseToTrash) return;
    setIsActionLoading(true);
    const res = await LicensingService.moveToTrash(licenseToTrash.licenseKey, licenseToTrash.id);
    setIsActionLoading(false);
    setIsTrashModalOpen(false);
    setLicenseToTrash(null);
    if (res.success) {
      setActionMsg({ type: "success", text: res.message || "License moved to Trash successfully." });
      fetchAllData();
    } else {
      setActionMsg({ type: "error", text: res.message || "Failed to move license to Trash." });
    }
  };

  const handleConfirmRestore = async () => {
    if (!licenseToRestore) return;
    setIsActionLoading(true);
    const res = await LicensingService.restoreFromTrash(licenseToRestore.licenseKey, licenseToRestore.id);
    setIsActionLoading(false);
    setIsRestoreModalOpen(false);
    setLicenseToRestore(null);
    if (res.success) {
      setActionMsg({ type: "success", text: res.message || "License restored from Trash successfully." });
      fetchAllData();
    } else {
      setActionMsg({ type: "error", text: res.message || "Failed to restore license." });
    }
  };

  const handleConfirmPermanentDelete = async () => {
    if (!licenseToDelete) return;
    setIsActionLoading(true);
    const res = await LicensingService.permanentDelete(licenseToDelete.licenseKey, licenseToDelete.id);
    setIsActionLoading(false);
    setIsDeleteModalOpen(false);
    if (selectedLicense?.licenseKey === licenseToDelete.licenseKey) {
      setSelectedLicense(null);
    }
    setLicenseToDelete(null);
    if (res.success) {
      setActionMsg({ type: "success", text: res.message || "License permanently deleted." });
      fetchAllData();
    } else {
      setActionMsg({ type: "error", text: res.message || "Failed to permanently delete license." });
    }
  };

  const renderRequestStatusBadge = (status: ActivationRequestStatus) => {
    switch (status) {
      case "PENDING_APPROVAL":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Clock className="w-3 h-3 animate-pulse" /> Pending Approval
          </span>
        );
      case "APPROVED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" /> Approved
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <XCircle className="w-3 h-3" /> Rejected
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">
            <AlertCircle className="w-3 h-3" /> Cancelled
          </span>
        );
      default:
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-700 text-slate-300">{status}</span>;
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto p-4 sm:p-6 space-y-6 text-slate-100 font-sans">
      
      {/* HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider">
            <Key className="w-4 h-4" />
            <span>Authoritative Licensing Engine</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
            Admin Licensing Portal
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Centralized management of activation requests, licenses, Customer UID relationships, Quota Ledgers, domain bindings, and audit telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href="/wp_newsmaster_licensing_update.sql"
            download="wp_newsmaster_licensing_update.sql"
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 rounded-lg text-xs font-semibold border border-emerald-500/30 transition shadow-sm"
            title="Download authoritative MySQL migration SQL for phpMyAdmin"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            Download SQL (.sql)
          </a>

          <button
            onClick={() => fetchAllData()}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium transition border border-slate-700/60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-lg shadow-indigo-600/20 transition"
          >
            <PlusCircle className="w-4 h-4" />
            Generate License
          </button>
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 sm:gap-4">
        {/* TOTAL LICENSES */}
        <button
          type="button"
          id="summary-card-total"
          onClick={() => {
            setActiveTab("licenses");
            setStatusFilter("ALL");
            setPlanTypeFilter("ALL");
            setPlanFilter("ALL");
          }}
          className={`text-left rounded-xl p-4 flex flex-col justify-between transition-all duration-150 transform hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer ${
            activeTab === "licenses" && statusFilter === "ALL" && planTypeFilter === "ALL" && planFilter === "ALL"
              ? "bg-slate-800/90 border-2 border-indigo-500 ring-2 ring-indigo-500/30 shadow-lg shadow-indigo-950/50"
              : "bg-slate-900/80 border border-slate-800 hover:border-slate-700 hover:bg-slate-850"
          }`}
        >
          <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Total Licenses</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-white">{totalCount}</span>
            <Layers className="w-4 h-4 text-indigo-400" />
          </div>
          <span className="text-[10px] text-indigo-400/80 mt-1 font-medium">Show All &rarr;</span>
        </button>

        {/* ACTIVE */}
        <button
          type="button"
          id="summary-card-active"
          onClick={() => {
            setActiveTab("licenses");
            setStatusFilter("ACTIVE");
            setPlanTypeFilter("ALL");
          }}
          className={`text-left rounded-xl p-4 flex flex-col justify-between transition-all duration-150 transform hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer ${
            activeTab === "licenses" && statusFilter === "ACTIVE" && planTypeFilter === "ALL"
              ? "bg-emerald-950/40 border-2 border-emerald-500 ring-2 ring-emerald-500/30 shadow-lg shadow-emerald-950/50"
              : "bg-slate-900/80 border border-emerald-500/20 hover:border-emerald-500/40 hover:bg-slate-850"
          }`}
        >
          <span className="text-[11px] font-medium text-emerald-400 uppercase tracking-wider">Active</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-emerald-400">{activeCount}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <span className="text-[10px] text-emerald-400/80 mt-1 font-medium">Filter Active &rarr;</span>
        </button>

        {/* FREE TRIALS */}
        <button
          type="button"
          id="summary-card-trials"
          onClick={() => {
            setActiveTab("licenses");
            setStatusFilter("ALL");
            setPlanTypeFilter("TRIAL");
          }}
          className={`text-left rounded-xl p-4 flex flex-col justify-between transition-all duration-150 transform hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer ${
            activeTab === "licenses" && planTypeFilter === "TRIAL"
              ? "bg-cyan-950/40 border-2 border-cyan-500 ring-2 ring-cyan-500/30 shadow-lg shadow-cyan-950/50"
              : "bg-slate-900/80 border border-cyan-500/20 hover:border-cyan-500/40 hover:bg-slate-850"
          }`}
        >
          <span className="text-[11px] font-medium text-cyan-400 uppercase tracking-wider">Free Trials</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-cyan-400">{trialCount}</span>
            <Sparkles className="w-4 h-4 text-cyan-400" />
          </div>
          <span className="text-[10px] text-cyan-400/80 mt-1 font-medium">Filter Trials &rarr;</span>
        </button>

        {/* PENDING */}
        <button
          type="button"
          id="summary-card-pending"
          onClick={() => {
            setActiveTab("licenses");
            setStatusFilter("PENDING");
            setPlanTypeFilter("ALL");
          }}
          className={`text-left rounded-xl p-4 flex flex-col justify-between transition-all duration-150 transform hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer ${
            activeTab === "licenses" && statusFilter === "PENDING" && planTypeFilter === "ALL"
              ? "bg-amber-950/40 border-2 border-amber-500 ring-2 ring-amber-500/30 shadow-lg shadow-amber-950/50"
              : "bg-slate-900/80 border border-amber-500/20 hover:border-amber-500/40 hover:bg-slate-850"
          }`}
        >
          <span className="text-[11px] font-medium text-amber-400 uppercase tracking-wider">Pending</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-amber-400">{pendingCount}</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <span className="text-[10px] text-amber-400/80 mt-1 font-medium">Filter Pending &rarr;</span>
        </button>

        {/* EXPIRED */}
        <button
          type="button"
          id="summary-card-expired"
          onClick={() => {
            setActiveTab("licenses");
            setStatusFilter("EXPIRED");
            setPlanTypeFilter("ALL");
          }}
          className={`text-left rounded-xl p-4 flex flex-col justify-between transition-all duration-150 transform hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer ${
            activeTab === "licenses" && statusFilter === "EXPIRED" && planTypeFilter === "ALL"
              ? "bg-slate-800/90 border-2 border-slate-400 ring-2 ring-slate-400/30 shadow-lg shadow-slate-950/50"
              : "bg-slate-900/80 border border-slate-700/60 hover:border-slate-600 hover:bg-slate-850"
          }`}
        >
          <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Expired</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-slate-300">{expiredCount}</span>
            <AlertCircle className="w-4 h-4 text-slate-400" />
          </div>
          <span className="text-[10px] text-slate-400/80 mt-1 font-medium">Filter Expired &rarr;</span>
        </button>

        {/* REVOKED / SUSPENDED */}
        <button
          type="button"
          id="summary-card-revoked-suspended"
          onClick={() => {
            setActiveTab("licenses");
            setStatusFilter("REVOKED_OR_SUSPENDED");
            setPlanTypeFilter("ALL");
          }}
          className={`text-left rounded-xl p-4 flex flex-col justify-between transition-all duration-150 transform hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer ${
            activeTab === "licenses" && (statusFilter === "REVOKED_OR_SUSPENDED" || statusFilter === "REVOKED" || statusFilter === "SUSPENDED") && planTypeFilter === "ALL"
              ? "bg-rose-950/40 border-2 border-rose-500 ring-2 ring-rose-500/30 shadow-lg shadow-rose-950/50"
              : "bg-slate-900/80 border border-rose-500/20 hover:border-rose-500/40 hover:bg-slate-850"
          }`}
        >
          <span className="text-[11px] font-medium text-rose-400 uppercase tracking-wider">Revoked/Susp</span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-rose-400">{revokedCount + suspendedCount}</span>
            <XCircle className="w-4 h-4 text-rose-400" />
          </div>
          <span className="text-[10px] text-rose-400/80 mt-1 font-medium">Filter Revoked &rarr;</span>
        </button>

        {/* 🗑 TRASH */}
        <button
          type="button"
          id="summary-card-trash"
          onClick={() => {
            setActiveTab("licenses");
            setStatusFilter("TRASH");
            setPlanTypeFilter("ALL");
          }}
          className={`text-left rounded-xl p-4 flex flex-col justify-between transition-all duration-150 transform hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer ${
            activeTab === "licenses" && statusFilter === "TRASH"
              ? "bg-amber-950/40 border-2 border-amber-500 ring-2 ring-amber-500/30 shadow-lg shadow-amber-950/50"
              : "bg-slate-900/80 border border-amber-500/20 hover:border-amber-500/40 hover:bg-slate-850"
          }`}
        >
          <span className="text-[11px] font-medium text-amber-400 uppercase tracking-wider flex items-center gap-1">
            <Trash2 className="w-3.5 h-3.5 text-amber-400" /> Trash
          </span>
          <div className="flex items-baseline justify-between mt-2">
            <span className="text-2xl font-bold text-amber-400">{trashedCount}</span>
            <Trash2 className="w-4 h-4 text-amber-400" />
          </div>
          <span className="text-[10px] text-amber-400/80 mt-1 font-medium">View Trash &rarr;</span>
        </button>
      </div>

      {/* NAVIGATION TABS & FILTERS BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-3 rounded-xl border border-slate-800">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("licenses")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === "licenses"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                : "text-slate-400 hover:text-white hover:bg-slate-800/80"
            }`}
          >
            Licenses Registry ({filteredLicenses.length})
          </button>
          <button
            onClick={() => setActiveTab("logs")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === "logs"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                : "text-slate-400 hover:text-white hover:bg-slate-800/80"
            }`}
          >
            Activation & Telemetry Logs ({logs.length})
          </button>
        </div>

        {activeTab === "licenses" && (
          <div className="flex flex-wrap items-center gap-2">
            {/* Quick Plan Type Pills */}
            <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setPlanTypeFilter("ALL")}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                  planTypeFilter === "ALL" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                All ({licenses.length})
              </button>
              <button
                type="button"
                onClick={() => setPlanTypeFilter("PAID")}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                  planTypeFilter === "PAID" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Paid ({paidCount})
              </button>
              <button
                type="button"
                onClick={() => setPlanTypeFilter("TRIAL")}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition flex items-center gap-1 ${
                  planTypeFilter === "TRIAL" ? "bg-cyan-600 text-white" : "text-cyan-400 hover:text-white"
                }`}
              >
                <Sparkles className="w-3 h-3" /> Free Trials ({trialCount})
              </button>
            </div>

            {/* Search Input */}
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search Key, Email, UID, Domain..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="PENDING">PENDING</option>
              <option value="EXPIRED">EXPIRED</option>
              <option value="REVOKED_OR_SUSPENDED">REVOKED / SUSPENDED</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="REVOKED">REVOKED</option>
              <option value="TRASH">🗑 Trash ({trashedCount})</option>
            </select>

            {/* Plan Filter */}
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Plans</option>
              <option value="3day">3 Days Free Trial</option>
              <option value="1mon">1 Month</option>
              <option value="3mon">3 Months</option>
              <option value="6mon">6 Months</option>
              <option value="1yer">1 Year</option>
              <option value="3yer">3 Years</option>
              <option value="lifetime">Lifetime</option>
            </select>
          </div>
        )}
      </div>

      {/* ACTION ALERTS */}
      {actionMsg && (
        <div className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
          actionMsg.type === "success" 
            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" 
            : "bg-rose-500/10 border-rose-500/30 text-rose-400"
        }`}>
          <span>{actionMsg.text}</span>
          <button onClick={() => setActionMsg(null)} className="p-1 hover:bg-slate-800 rounded"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* CONTENT TAB: PENDING ACTIVATION REQUESTS */}
      {activeTab === "requests" && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/80 text-slate-400 text-[11px] font-semibold uppercase tracking-wider border-b border-slate-800">
                  <th className="py-3 px-4">License Key</th>
                  <th className="py-3 px-4">Customer Email / Order ID</th>
                  <th className="py-3 px-4">Requested Domain / Site URL</th>
                  <th className="py-3 px-4">WP / Plugin Ver</th>
                  <th className="py-3 px-4">Request Time</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">
                      Loading activation requests...
                    </td>
                  </tr>
                ) : filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500 font-sans">
                      No activation requests found matching your search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => {
                    const reqId = req.id || req.requestId;
                    return (
                      <tr
                        key={reqId}
                        onClick={() => setSelectedRequest(req)}
                        className="hover:bg-slate-800/40 transition cursor-pointer"
                      >
                        <td className="py-3.5 px-4 font-mono font-semibold text-white">
                          <div className="flex items-center gap-1.5">
                            <Key className="w-3.5 h-3.5 text-amber-400" />
                            <span>{req.licenseKey}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-col">
                            <span className="font-medium text-slate-200">{req.customerEmail || "N/A"}</span>
                            <span className="text-[10px] text-slate-500 font-mono">Order: {req.orderId || "N/A"}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-slate-300">
                          <div className="flex flex-col">
                            <span className="text-emerald-400 font-semibold flex items-center gap-1">
                              <Globe className="w-3 h-3" /> {req.requestedDomain}
                            </span>
                            {req.siteUrl && (
                              <a 
                                href={req.siteUrl} 
                                target="_blank" 
                                rel="noreferrer" 
                                onClick={(e) => e.stopPropagation()}
                                className="text-[10px] text-slate-500 hover:text-indigo-400 truncate max-w-[200px]"
                              >
                                {req.siteUrl}
                              </a>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]">
                          <div>WP: {req.wordpressVersion || "N/A"}</div>
                          <div>Plugin: {req.pluginVersion || "N/A"}</div>
                        </td>

                        <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]">
                          {req.requestedAt ? new Date(req.requestedAt).toLocaleString() : "N/A"}
                        </td>

                        <td className="py-3.5 px-4">
                          {renderRequestStatusBadge(req.requestStatus)}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => setSelectedRequest(req)}
                              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition"
                              title="View Request Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {req.requestStatus === "PENDING_APPROVAL" && (
                              <>
                                <button
                                  onClick={() => handleApproveRequest(reqId)}
                                  className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold text-[11px] transition shadow-sm flex items-center gap-1"
                                  title="Approve Request & Activate License"
                                >
                                  <Check className="w-3 h-3" /> Approve
                                </button>

                                <button
                                  onClick={() => handleOpenRejectModal(req)}
                                  className="px-2.5 py-1.5 bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 border border-rose-500/30 rounded-lg font-semibold text-[11px] transition flex items-center gap-1"
                                  title="Reject Activation Request"
                                >
                                  <X className="w-3 h-3" /> Reject
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ACTION ALERTS */}
      {actionMsg && (
        <div className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
          actionMsg.type === "success" 
            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" 
            : "bg-rose-500/10 border-rose-500/30 text-rose-400"
        }`}>
          <span>{actionMsg.text}</span>
          <button onClick={() => setActionMsg(null)} className="p-1 hover:bg-slate-800 rounded"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* CONTENT TAB 1: LICENSES TABLE & DETAILS */}
      {activeTab === "licenses" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* LICENSES LIST TABLE (2 Cols on Large Screens) */}
          <div className={`${selectedLicense ? "lg:col-span-2" : "lg:col-span-3"} bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-xl`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-950/80 text-slate-400 text-[11px] font-semibold uppercase tracking-wider border-b border-slate-800">
                    <th className="py-3 px-4">License Key</th>
                    <th className="py-3 px-4">Customer Email / UID</th>
                    <th className="py-3 px-4">Plan & Type</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Bound Domain</th>
                    <th className="py-3 px-4">Base / Bonus</th>
                    <th className="py-3 px-4">Effective / Used / Remaining</th>
                    <th className="py-3 px-4">Expiry</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400 font-medium">
                        Loading authoritative records from central MySQL database...
                      </td>
                    </tr>
                  ) : filteredLicenses.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-500">
                        No license records found matching your search query.
                      </td>
                    </tr>
                  ) : (
                    filteredLicenses.map((lic) => {
                      const isSelected = selectedLicense?.licenseKey === lic.licenseKey;
                      const isTrial = lic.isTrial || lic.planId === "3day" || lic.licenseKey.includes("3DAY");
                      const baseQuota = lic.quota?.planQuota ?? (isTrial ? 30 : 500);
                      const bonusQuota = lic.quota?.adminBonus ?? 0;
                      const effectiveQuota = lic.quota?.effectiveQuota ?? (baseQuota + bonusQuota);
                      const usedQuota = lic.quota?.usedNews ?? 0;
                      const remainingQuota = lic.quota?.remainingNews ?? Math.max(0, effectiveQuota - usedQuota);

                      return (
                        <tr
                          key={lic.licenseKey}
                          onClick={() => setSelectedLicense(lic)}
                          className={`cursor-pointer transition hover:bg-slate-800/60 ${
                            isSelected ? "bg-indigo-950/40 border-l-4 border-l-indigo-500" : ""
                          }`}
                        >
                          <td className="py-3.5 px-4 font-mono font-semibold text-white">
                            <div className="flex items-center gap-1.5">
                              <Key className="w-3.5 h-3.5 text-indigo-400" />
                              <span>{lic.licenseKey}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex flex-col">
                              <span className="font-medium text-slate-200">{lic.customerEmail}</span>
                              <span className="text-[10px] text-slate-500 font-mono truncate max-w-[140px]" title={lic.userId}>
                                UID: {lic.userId}
                              </span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-slate-300 font-medium">
                            {isTrial ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                                <Sparkles className="w-3 h-3 text-cyan-400" /> Free Trial (3-Day)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/10 text-indigo-300 border border-indigo-500/30">
                                {lic.planName || lic.planId} (Paid)
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            {renderStatusBadge(lic.status)}
                          </td>

                          <td className="py-3.5 px-4 font-mono text-slate-300">
                            {lic.boundDomain ? (
                              <div className="flex items-center gap-1 text-emerald-400">
                                <Globe className="w-3 h-3" />
                                <span>{lic.boundDomain}</span>
                              </div>
                            ) : (
                              <span className="text-slate-500 italic">Unbound</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 font-mono text-slate-300">
                            <div className="flex flex-col">
                              <span>Base: {baseQuota}</span>
                              {bonusQuota !== 0 && (
                                <span className={`text-[10px] ${bonusQuota > 0 ? "text-emerald-400" : "text-amber-400"}`}>
                                  Bonus: {bonusQuota > 0 ? `+${bonusQuota}` : bonusQuota}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 font-mono text-slate-200">
                            <div className="flex flex-col">
                              <span className="font-semibold text-indigo-300">
                                Effective: {effectiveQuota}
                              </span>
                              <span className="text-[11px] text-emerald-400">
                                {usedQuota} used / <span className="font-bold">{remainingQuota}</span> left
                              </span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-[11px] text-slate-400">
                            {lic.expiresAt ? new Date(lic.expiresAt).toLocaleDateString() : "N/A"}
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {lic.isTrashed || statusFilter === "TRASH" ? (
                                <>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setLicenseToRestore(lic);
                                      setIsRestoreModalOpen(true);
                                    }}
                                    className="p-1.5 text-emerald-400 hover:text-white bg-emerald-950/60 hover:bg-emerald-600 rounded-lg transition border border-emerald-500/30"
                                    title="Restore License from Trash"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setLicenseToDelete(lic);
                                      setIsDeleteModalOpen(true);
                                    }}
                                    className="p-1.5 text-rose-400 hover:text-white bg-rose-950/60 hover:bg-rose-600 rounded-lg transition border border-rose-500/30"
                                    title="Permanently Delete License"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setLicenseToTrash(lic);
                                    setIsTrashModalOpen(true);
                                  }}
                                  className="p-1.5 text-amber-400 hover:text-white bg-amber-950/40 hover:bg-amber-600 rounded-lg transition border border-amber-500/30"
                                  title="Move to Trash"
                                >
                                  <Trash className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedLicense(lic);
                                }}
                                className="p-1.5 text-slate-400 hover:text-white bg-slate-800/60 hover:bg-indigo-600 rounded-lg transition"
                                title="Inspect Details"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* LICENSE DETAILS PANEL (1 Col when row selected) */}
          {selectedLicense && (
            <div className="bg-slate-900 border border-indigo-500/30 rounded-xl p-5 space-y-5 shadow-2xl relative">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-indigo-400" />
                  <h3 className="font-bold text-white text-sm">License Inspection Panel</h3>
                </div>
                <button
                  onClick={() => setSelectedLicense(null)}
                  className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* License Information */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">License Metadata</span>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Key:</span>
                    <span className="text-white font-bold select-all">{selectedLicense.licenseKey}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Status:</span>
                    <span>{renderStatusBadge(selectedLicense.status)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">API Version:</span>
                    <span className="text-slate-300">{selectedLicense.apiVersion || "v1"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Created At:</span>
                    <span className="text-slate-300">{selectedLicense.createdAt ? new Date(selectedLicense.createdAt).toLocaleDateString() : "N/A"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Expires At:</span>
                    <span className="text-amber-400">{selectedLicense.expiresAt ? new Date(selectedLicense.expiresAt).toLocaleDateString() : "Never (Lifetime)"}</span>
                  </div>
                </div>
              </div>

              {/* Customer Info */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Customer Relationship</span>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Customer Email:</span>
                    <span className="text-slate-200 font-medium">{selectedLicense.customerEmail}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Firebase UID:</span>
                    <span className="text-indigo-400 font-mono text-[11px] truncate max-w-[160px]">{selectedLicense.userId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Order Reference:</span>
                    <span className="text-slate-300 font-mono text-[11px]">{selectedLicense.orderId}</span>
                  </div>
                </div>
              </div>

              {/* Quota Ledger Breakdown */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Quota Ledger</span>
                  <button
                    onClick={() => {
                      setQuotaBonus(selectedLicense.quota?.adminBonus || 0);
                      setQuotaAdjustment(selectedLicense.quota?.adminAdjustment || 0);
                      setQuotaReason(selectedLicense.quota?.adjustmentReason || "");
                      setIsQuotaModalOpen(true);
                    }}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1"
                  >
                    <Sliders className="w-3 h-3" /> Adjust Ledger
                  </button>
                </div>
                
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2 text-xs">
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="bg-slate-900 p-2 rounded border border-slate-800/80">
                      <span className="text-slate-500 block">Base Plan Quota:</span>
                      <span className="text-white font-bold">{selectedLicense.quota?.planQuota || 0}</span>
                    </div>
                    <div className="bg-slate-900 p-2 rounded border border-slate-800/80">
                      <span className="text-slate-500 block">Admin Bonus:</span>
                      <span className="text-emerald-400 font-bold">+{selectedLicense.quota?.adminBonus || 0}</span>
                    </div>
                    <div className="bg-slate-900 p-2 rounded border border-slate-800/80">
                      <span className="text-slate-500 block">Admin Adjustment:</span>
                      <span className="text-amber-400 font-bold">{selectedLicense.quota?.adminAdjustment || 0}</span>
                    </div>
                    <div className="bg-slate-900 p-2 rounded border border-slate-800/80">
                      <span className="text-slate-500 block">Effective Quota:</span>
                      <span className="text-indigo-300 font-bold">{selectedLicense.quota?.effectiveQuota || 0}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-xs">
                    <span className="text-slate-400">Used News / Remaining:</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {selectedLicense.quota?.usedNews || 0} Used / {selectedLicense.quota?.remainingNews || 0} Free
                    </span>
                  </div>
                </div>
              </div>

              {/* Domain Binding Telemetry */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Single-Site Domain Binding</span>
                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Bound Domain:</span>
                    {selectedLicense.boundDomain ? (
                      <span className="text-emerald-400 font-mono font-bold flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5" /> {selectedLicense.boundDomain}
                      </span>
                    ) : (
                      <span className="text-slate-500 italic">No domain bound yet</span>
                    )}
                  </div>

                  {selectedLicense.boundDomain && (
                    <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
                      <span className="text-slate-400 text-[11px]">Unbind Domain:</span>
                      <button
                        onClick={() => handleUnbindDomain(selectedLicense.licenseKey, selectedLicense.boundDomain!)}
                        className="px-2.5 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded text-[11px] font-semibold transition"
                      >
                        Unbind & Release
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Admin Actions */}
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status Override Control</span>
                <div className="grid grid-cols-2 gap-2">
                  {selectedLicense.status !== "ACTIVE" && (
                    <button
                      onClick={() => handleStatusChange(selectedLicense.licenseKey, "ACTIVE")}
                      className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-semibold transition"
                    >
                      Activate
                    </button>
                  )}
                  {selectedLicense.status !== "SUSPENDED" && (
                    <button
                      onClick={() => handleStatusChange(selectedLicense.licenseKey, "SUSPENDED")}
                      className="px-3 py-1.5 bg-orange-600/20 hover:bg-orange-600/30 text-orange-300 border border-orange-500/30 rounded-lg text-xs font-semibold transition"
                    >
                      Suspend
                    </button>
                  )}
                  {selectedLicense.status !== "REVOKED" && (
                    <button
                      onClick={() => handleStatusChange(selectedLicense.licenseKey, "REVOKED")}
                      className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 rounded-lg text-xs font-semibold transition"
                    >
                      Revoke
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setRenewDays(30);
                      setIsRenewModalOpen(true);
                    }}
                    className="px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 rounded-lg text-xs font-semibold transition"
                  >
                    Extend / Renew
                  </button>
                </div>

                {/* Trash Controls */}
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Trash & Lifecycle Control</span>
                  {selectedLicense.isTrashed ? (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setLicenseToRestore(selectedLicense);
                          setIsRestoreModalOpen(true);
                        }}
                        className="flex-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 shadow"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restore
                      </button>
                      <button
                        onClick={() => {
                          setLicenseToDelete(selectedLicense);
                          setIsDeleteModalOpen(true);
                        }}
                        className="flex-1 px-3 py-2 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete Permanently
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setLicenseToTrash(selectedLicense);
                        setIsTrashModalOpen(true);
                      }}
                      className="w-full px-3 py-2 bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 border border-amber-500/30 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5"
                    >
                      <Trash className="w-3.5 h-3.5" /> Move to Trash
                    </button>
                  )}
                </div>
              </div>

            </div>
          )}

        </div>
      )}

      {/* CONTENT TAB 2: ACTIVATION LOGS TABLE */}
      {activeTab === "logs" && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/80 text-slate-400 text-[11px] font-semibold uppercase tracking-wider border-b border-slate-800">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">License Key</th>
                  <th className="py-3 px-4">Domain</th>
                  <th className="py-3 px-4">Client IP</th>
                  <th className="py-3 px-4">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500 font-sans">
                      No activation audit logs recorded yet in Firestore.
                    </td>
                  </tr>
                ) : (
                  logs.map((log, idx) => (
                    <tr key={log.id || idx} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-4 text-slate-400 text-[11px]">
                        {log.timestamp ? new Date(log.timestamp).toLocaleString() : "N/A"}
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-semibold text-indigo-400">{log.action}</span>
                      </td>

                      <td className="py-3 px-4 text-white font-bold">
                        {log.licenseKey}
                      </td>

                      <td className="py-3 px-4 text-slate-300">
                        {log.domain || "N/A"}
                      </td>

                      <td className="py-3 px-4 text-slate-400 text-[11px]">
                        {log.ipAddress || "Internal"}
                      </td>

                      <td className="py-3 px-4">
                        {log.status === "SUCCESS" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-sans text-xs font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> SUCCESS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-400 font-sans text-xs font-semibold">
                            <XCircle className="w-3 h-3" /> FAILED
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL 1: CREATE LICENSE */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-white text-base">Generate Authoritative License</h3>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createMsg && (
              <div className={`p-3 rounded-lg border text-xs ${
                createMsg.type === "success" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-rose-500/10 border-rose-500/30 text-rose-400"
              }`}>
                {createMsg.text}
              </div>
            )}

            <form onSubmit={handleCreateLicense} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Customer Firebase UID *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. usr_uid_98765"
                  value={newUserId}
                  onChange={(e) => setNewUserId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Customer Email *</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. customer@example.com"
                  value={newCustomerEmail}
                  onChange={(e) => setNewCustomerEmail(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Select Plan Preset</label>
                  <select
                    value={newPlanId}
                    onChange={(e) => handlePlanChange(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="3day">3 Days Free Trial (30 News)</option>
                    <option value="1mon">1 Month (500 News)</option>
                    <option value="3mon">3 Months (2,000 News)</option>
                    <option value="6mon">6 Months (5,000 News)</option>
                    <option value="1yer">1 Year (12,000 News)</option>
                    <option value="3yer">3 Years (36,000 News)</option>
                    <option value="lifetime">Lifetime Membership (Unlimited)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Base Plan Quota</label>
                  <input
                    type="number"
                    value={newPlanQuota}
                    onChange={(e) => setNewPlanQuota(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Duration (Days)</label>
                  <input
                    type="number"
                    value={newDurationDays}
                    onChange={(e) => setNewDurationDays(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Order Reference ID (Optional)</label>
                  <input
                    type="text"
                    placeholder="Auto-generated if empty"
                    value={newOrderId}
                    onChange={(e) => setNewOrderId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Custom License Key String (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. WP-NM-XXXX-XXXX-XXXX-XXXX"
                  value={customLicenseKey}
                  onChange={(e) => setCustomLicenseKey(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold shadow-lg shadow-indigo-600/20"
                >
                  Generate License Key
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: QUOTA OVERRIDE */}
      {isQuotaModalOpen && selectedLicense && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-white text-base">Adjust Customer Quota Ledger</h3>
              </div>
              <button
                onClick={() => setIsQuotaModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {quotaMsg && (
              <div className={`p-3 rounded-lg border text-xs ${
                quotaMsg.type === "success" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-rose-500/10 border-rose-500/30 text-rose-400"
              }`}>
                {quotaMsg.text}
              </div>
            )}

            <form onSubmit={handleSaveQuotaOverride} className="space-y-4 text-xs">
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 space-y-1.5 font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-400">License Key:</span>
                  <span className="text-white font-bold">{selectedLicense.licenseKey}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Plan Type:</span>
                  <span className={selectedLicense.isTrial ? "text-cyan-400 font-bold" : "text-slate-200"}>
                    {selectedLicense.isTrial ? "3 Days Free Trial (30 Quota)" : (selectedLicense.planName || selectedLicense.planId)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Base Plan Quota:</span>
                  <span className="text-indigo-400 font-bold">{selectedLicense.quota?.planQuota || (selectedLicense.isTrial ? 30 : 500)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Used Articles:</span>
                  <span className="text-amber-400 font-bold">{selectedLicense.quota?.usedNews || 0}</span>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Admin Bonus Quota (+)</label>
                <input
                  type="number"
                  value={quotaBonus}
                  onChange={(e) => setQuotaBonus(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Admin Quota Adjustment (+ / -)</label>
                <input
                  type="number"
                  value={quotaAdjustment}
                  onChange={(e) => setQuotaAdjustment(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              {/* LIVE COMPUTED PREVIEW */}
              <div className="bg-indigo-950/30 border border-indigo-500/30 rounded-lg p-3 space-y-1 font-mono">
                <span className="text-[10px] font-sans font-bold text-indigo-300 uppercase tracking-wider block">Calculated Quota Ledger Preview</span>
                <div className="flex justify-between text-slate-300">
                  <span>New Effective Quota:</span>
                  <span className="text-white font-bold">
                    {(selectedLicense.quota?.planQuota || (selectedLicense.isTrial ? 30 : 500)) + Number(quotaBonus || 0) + Number(quotaAdjustment || 0)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>New Remaining Quota:</span>
                  <span className="text-emerald-400 font-bold">
                    {Math.max(0, ((selectedLicense.quota?.planQuota || (selectedLicense.isTrial ? 30 : 500)) + Number(quotaBonus || 0) + Number(quotaAdjustment || 0)) - (selectedLicense.quota?.usedNews || 0))}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Adjustment Reason</label>
                <input
                  type="text"
                  placeholder="e.g. Courtesy bonus for customer appreciation"
                  value={quotaReason}
                  onChange={(e) => setQuotaReason(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsQuotaModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold shadow-lg shadow-indigo-600/20"
                >
                  Apply Quota Ledger Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: RENEWAL */}
      {isRenewModalOpen && selectedLicense && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-white text-base">Extend License Expiry</h3>
              </div>
              <button
                onClick={() => setIsRenewModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {renewMsg && (
              <div className={`p-3 rounded-lg border text-xs ${
                renewMsg.type === "success" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-rose-500/10 border-rose-500/30 text-rose-400"
              }`}>
                {renewMsg.text}
              </div>
            )}

            <form onSubmit={handleRenewSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Extend Duration (Days)</label>
                <input
                  type="number"
                  required
                  value={renewDays}
                  onChange={(e) => setRenewDays(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsRenewModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold shadow-lg shadow-indigo-600/20"
                >
                  Confirm Renewal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ACTIVATION REQUEST DETAILS */}
      {selectedRequest && !isRejectModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-white text-base">Activation Request Details</h3>
              </div>
              <button
                onClick={() => setSelectedRequest(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-950 p-3.5 rounded-xl border border-slate-800 font-mono">
                <div>
                  <div className="text-slate-500 text-[10px]">LICENSE KEY</div>
                  <div className="text-amber-400 font-bold text-sm">{selectedRequest.licenseKey}</div>
                </div>
                <div>
                  <div className="text-slate-500 text-[10px]">REQUEST STATUS</div>
                  <div>{renderRequestStatusBadge(selectedRequest.requestStatus)}</div>
                </div>
                <div>
                  <div className="text-slate-500 text-[10px]">CUSTOMER EMAIL</div>
                  <div className="text-white">{selectedRequest.customerEmail || "N/A"}</div>
                </div>
                <div>
                  <div className="text-slate-500 text-[10px]">ORDER ID</div>
                  <div className="text-slate-300">{selectedRequest.orderId || "N/A"}</div>
                </div>
              </div>

              <div className="space-y-2 bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                <div className="text-slate-400 font-semibold text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-emerald-400" /> Technical Environment Context
                </div>
                <div className="grid grid-cols-2 gap-2 text-slate-300 font-mono text-[11px]">
                  <div>Requested Domain: <span className="text-emerald-400 font-semibold">{selectedRequest.requestedDomain}</span></div>
                  <div>IP Address: <span className="text-slate-200">{selectedRequest.ipAddress || "N/A"}</span></div>
                  <div>WordPress Ver: <span className="text-slate-200">{selectedRequest.wordpressVersion || "N/A"}</span></div>
                  <div>Plugin Ver: <span className="text-slate-200">{selectedRequest.pluginVersion || "N/A"}</span></div>
                  <div>PHP Version: <span className="text-slate-200">{selectedRequest.phpVersion || "N/A"}</span></div>
                  <div>Requested At: <span className="text-slate-200">{selectedRequest.requestedAt ? new Date(selectedRequest.requestedAt).toLocaleString() : "N/A"}</span></div>
                </div>
                {selectedRequest.siteUrl && (
                  <div className="pt-2 text-slate-400 text-[11px] font-mono border-t border-slate-800/80 truncate">
                    Site URL: <a href={selectedRequest.siteUrl} target="_blank" rel="noreferrer" className="text-indigo-400 underline">{selectedRequest.siteUrl}</a>
                  </div>
                )}
              </div>

              {selectedRequest.requestStatus === "REJECTED" && (
                <div className="bg-rose-500/10 border border-rose-500/30 p-3 rounded-xl text-rose-300 text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1"><XCircle className="w-3.5 h-3.5" /> Rejection Details</div>
                  <div>Reason: {selectedRequest.rejectionReason || "No reason specified."}</div>
                  <div className="text-[10px] text-rose-400/70 font-mono">Rejected At: {selectedRequest.rejectedAt ? new Date(selectedRequest.rejectedAt).toLocaleString() : "N/A"} by {selectedRequest.rejectedBy || "ADMIN"}</div>
                </div>
              )}

              {selectedRequest.requestStatus === "APPROVED" && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 p-3 rounded-xl text-emerald-300 text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Approved Details</div>
                  <div className="text-[10px] text-emerald-400/70 font-mono">Approved At: {selectedRequest.approvedAt ? new Date(selectedRequest.approvedAt).toLocaleString() : "N/A"} by {selectedRequest.approvedBy || "ADMIN"}</div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Close
                </button>

                {selectedRequest.requestStatus === "PENDING_APPROVAL" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenRejectModal(selectedRequest)}
                      className="px-4 py-2 bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 border border-rose-500/30 rounded-lg font-semibold flex items-center gap-1.5"
                    >
                      <X className="w-3.5 h-3.5" /> Reject Request
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const reqId = selectedRequest.id || selectedRequest.requestId;
                        setSelectedRequest(null);
                        handleApproveRequest(reqId);
                      }}
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold shadow-lg shadow-emerald-600/20 flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve & Activate License
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REJECT ACTIVATION REQUEST */}
      {isRejectModalOpen && requestToReject && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <XCircle className="w-5 h-5 text-rose-400" />
                <h3 className="font-bold text-white text-base">Reject Activation Request</h3>
              </div>
              <button
                onClick={() => {
                  setIsRejectModalOpen(false);
                  setRequestToReject(null);
                  setRejectMsg(null);
                }}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {rejectMsg && (
              <div className={`p-3 rounded-lg border text-xs ${
                rejectMsg.type === "success" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-rose-500/10 border-rose-500/30 text-rose-400"
              }`}>
                {rejectMsg.text}
              </div>
            )}

            <div className="space-y-4 text-xs">
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 font-mono space-y-1">
                <div className="text-slate-400">License Key: <span className="text-white font-bold">{requestToReject.licenseKey}</span></div>
                <div className="text-slate-400">Domain: <span className="text-emerald-400 font-bold">{requestToReject.requestedDomain}</span></div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1.5">
                  Rejection Reason <span className="text-rose-400">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Invalid domain format, domain mismatch with order details, or suspicious activation request."
                  value={rejectionReasonInput}
                  onChange={(e) => setRejectionReasonInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsRejectModalOpen(false);
                    setRequestToReject(null);
                    setRejectMsg(null);
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRejectSubmit}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold shadow-lg shadow-rose-600/20"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MOVE TO TRASH */}
      {isTrashModalOpen && licenseToTrash && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <Trash className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-white text-base">Move License to Trash</h3>
              </div>
              <button
                onClick={() => {
                  setIsTrashModalOpen(false);
                  setLicenseToTrash(null);
                }}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 font-mono space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">License Key:</span>
                  <span className="text-amber-400 font-bold">{licenseToTrash.licenseKey}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer Email:</span>
                  <span className="text-white">{licenseToTrash.customerEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Plan Name:</span>
                  <span className="text-indigo-300 font-semibold">{licenseToTrash.planName || licenseToTrash.planId}</span>
                </div>
                {licenseToTrash.boundDomain && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Bound Domain:</span>
                    <span className="text-emerald-400">{licenseToTrash.boundDomain}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Remaining Quota:</span>
                  <span className="text-cyan-400">{licenseToTrash.quota?.remainingNews ?? "N/A"} News</span>
                </div>
              </div>

              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-[11px] leading-relaxed">
                <span className="font-bold block mb-1 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Soft Delete Confirmation:
                </span>
                Moving this license to Trash removes it from active views. All state including used quota, remaining quota, expiry timestamp, and domain bindings are strictly preserved and can be restored anytime from the Trash tab.
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsTrashModalOpen(false);
                    setLicenseToTrash(null);
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={handleConfirmMoveToTrash}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-bold shadow-lg shadow-amber-600/20 flex items-center gap-1.5"
                >
                  {isActionLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash className="w-3.5 h-3.5" />}
                  Confirm Move to Trash
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RESTORE FROM TRASH */}
      {isRestoreModalOpen && licenseToRestore && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-white text-base">Restore License from Trash</h3>
              </div>
              <button
                onClick={() => {
                  setIsRestoreModalOpen(false);
                  setLicenseToRestore(null);
                }}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 font-mono space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">License Key:</span>
                  <span className="text-emerald-400 font-bold">{licenseToRestore.licenseKey}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer Email:</span>
                  <span className="text-white">{licenseToRestore.customerEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Plan:</span>
                  <span className="text-indigo-300">{licenseToRestore.planName || licenseToRestore.planId}</span>
                </div>
              </div>

              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-[11px] leading-relaxed">
                Restoring this item will return it to the active registry with all original quotas, validities, and domain bindings 100% intact.
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsRestoreModalOpen(false);
                    setLicenseToRestore(null);
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={handleConfirmRestore}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold shadow-lg shadow-emerald-600/20 flex items-center gap-1.5"
                >
                  {isActionLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                  Confirm Restore
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: PERMANENT DELETE */}
      {isDeleteModalOpen && licenseToDelete && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-500/50 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-500" />
                <h3 className="font-bold text-rose-400 text-base">Permanently Delete License</h3>
              </div>
              <button
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setLicenseToDelete(null);
                }}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="bg-slate-950 p-3.5 rounded-xl border border-rose-500/30 font-mono space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">License Key:</span>
                  <span className="text-rose-400 font-bold">{licenseToDelete.licenseKey}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer Email:</span>
                  <span className="text-white">{licenseToDelete.customerEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Plan Type:</span>
                  <span className="text-amber-400 font-semibold">{licenseToDelete.isTrial ? "Free Trial (3-Day)" : "Paid Plan"}</span>
                </div>
                {licenseToDelete.boundDomain && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Bound Domain:</span>
                    <span className="text-emerald-400">{licenseToDelete.boundDomain}</span>
                  </div>
                )}
              </div>

              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-[11px] leading-relaxed">
                <span className="font-bold block mb-1 text-rose-400">CRITICAL WARNING: CANNOT BE UNDONE</span>
                This action will permanently purge this license record from the MySQL database.
                {licenseToDelete.isTrial ? (
                  <span className="block mt-1 text-slate-300">
                    * Trial Domain History Protection: Any bound domain (<span className="text-emerald-400 font-bold">{licenseToDelete.boundDomain || "all bound domains"}</span>) will be archived in <code className="bg-slate-950 px-1 py-0.5 rounded text-amber-300">trial_domains_history</code> to permanently block domain fraud and single-trial enforcement.
                  </span>
                ) : (
                  <span className="block mt-1 text-slate-300">
                    Associated domain bindings and quota usage logs will be cascade deleted.
                  </span>
                )}
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsDeleteModalOpen(false);
                    setLicenseToDelete(null);
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={handleConfirmPermanentDelete}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold shadow-lg shadow-rose-600/30 flex items-center gap-1.5"
                >
                  {isActionLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  Delete Permanently
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
