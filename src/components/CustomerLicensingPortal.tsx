import React, { useState, useEffect } from "react";
import { 
  LicensingService, 
  LicenseEntity, 
  LicenseStatus,
  ActivationRequestEntity,
  ActivationRequestStatus
} from "../lib/licensing-service";
import { CustomerUser } from "../lib/auth-service";
import { collection, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { db } from "../lib/firebase";
import { 
  Key, 
  Globe, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Copy, 
  Eye, 
  EyeOff, 
  Download, 
  RefreshCw, 
  ChevronRight, 
  X, 
  Check, 
  Info, 
  HelpCircle, 
  Sparkles, 
  ShieldAlert
} from "lucide-react";

interface CustomerLicensingPortalProps {
  user: CustomerUser;
  language?: "en" | "bn";
}

export const CustomerLicensingPortal: React.FC<CustomerLicensingPortalProps> = ({ 
  user, 
  language = "en" 
}) => {
  const [licenses, setLicenses] = useState<LicenseEntity[]>([]);
  const [activationRequestsMap, setActivationRequestsMap] = useState<Map<string, ActivationRequestEntity>>(new Map());
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedLicense, setSelectedLicense] = useState<{ lic: LicenseEntity; req?: ActivationRequestEntity } | null>(null);
  
  // Visibility toggles for keys (map of licenseKey -> boolean)
  const [visibleKeys, setVisibleKeys] = useState<{ [key: string]: boolean }>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState<string | null>(null);

  // Active sub-tab
  const [subTab, setSubTab] = useState<"licenses" | "guide" | "orders">("licenses");
  const [customerOrders, setCustomerOrders] = useState<any[]>([]);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);

  // Fetch licenses and activation requests for current authenticated user
  const fetchCustomerLicenses = async () => {
    setLoading(true);
    try {
      // 1. Fetch licenses by Firebase UID
      const uidLicenses = await LicensingService.getLicensesByUserId(user.uid);
      
      // 2. Fetch by email if user email exists
      let emailLicenses: LicenseEntity[] = [];
      if (user.email) {
        const qEmail = query(
          collection(db, "licenses"),
          where("customerEmail", "==", user.email.toLowerCase().trim())
        );
        const snap = await getDocs(qEmail);
        emailLicenses = snap.docs.map(d => ({ id: d.id, ...(d.data() as LicenseEntity) }));
      }

      // Combine and deduplicate by licenseKey
      const mergedMap = new Map<string, LicenseEntity>();
      [...uidLicenses, ...emailLicenses].forEach(lic => {
        if (lic.licenseKey) {
          mergedMap.set(lic.licenseKey, lic);
        }
      });

      // 3. Fetch activation requests for this customer
      let reqList: ActivationRequestEntity[] = [];
      if (user.uid) {
        const qReqUid = query(collection(db, "license-sites"), where("userId", "==", user.uid));
        const reqUidSnap = await getDocs(qReqUid);
        reqList.push(...reqUidSnap.docs.map(d => ({ id: d.id, ...(d.data() as ActivationRequestEntity) })));
      }
      if (user.email) {
        const qReqEmail = query(collection(db, "license-sites"), where("customerEmail", "==", user.email.toLowerCase().trim()));
        const reqEmailSnap = await getDocs(qReqEmail);
        reqList.push(...reqEmailSnap.docs.map(d => ({ id: d.id, ...(d.data() as ActivationRequestEntity) })));
      }

      const reqMap = new Map<string, ActivationRequestEntity>();
      reqList.forEach(r => {
        const key = r.licenseKey;
        const existing = reqMap.get(key);
        if (!existing || new Date(r.requestedAt || 0) > new Date(existing.requestedAt || 0)) {
          reqMap.set(key, r);
        }
      });

      setActivationRequestsMap(reqMap);
      setLicenses(Array.from(mergedMap.values()));

      // Fetch linked orders
      if (user.email || user.uid) {
        const qOrders = query(
          collection(db, "orders"),
          where("customerEmail", "==", user.email.toLowerCase().trim())
        );
        const orderSnap = await getDocs(qOrders);
        const ordersData = orderSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        setCustomerOrders(ordersData);
      }
    } catch (err: any) {
      console.error("Error fetching customer licenses:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomerLicenses();

    // Subscribe to realtime updates for user's licenses
    let unsubLic: (() => void) | undefined;
    let unsubReq: (() => void) | undefined;

    if (user.uid) {
      const qLic = query(collection(db, "licenses"), where("userId", "==", user.uid));
      unsubLic = onSnapshot(qLic, (snap) => {
        const real = snap.docs.map(d => ({ id: d.id, ...(d.data() as LicenseEntity) }));
        if (real.length > 0) {
          setLicenses(prev => {
            const map = new Map<string, LicenseEntity>();
            prev.forEach(p => map.set(p.licenseKey, p));
            real.forEach(r => map.set(r.licenseKey, r));
            return Array.from(map.values());
          });
        }
        setLoading(false);
      }, (err) => {
        console.warn("Realtime licenses fallback:", err.message);
      });

      const qReq = query(collection(db, "license-sites"), where("userId", "==", user.uid));
      unsubReq = onSnapshot(qReq, (snap) => {
        const reqs = snap.docs.map(d => ({ id: d.id, ...(d.data() as ActivationRequestEntity) }));
        setActivationRequestsMap(prev => {
          const next = new Map<string, ActivationRequestEntity>(prev);
          reqs.forEach(r => {
            const existing = next.get(r.licenseKey);
            if (!existing || new Date(r.requestedAt || 0) >= new Date(existing.requestedAt || 0)) {
              next.set(r.licenseKey, r);
            }
          });
          return next;
        });
      }, (err) => {
        console.warn("Realtime activation requests fallback:", err.message);
      });
    }

    return () => {
      if (unsubLic) unsubLic();
      if (unsubReq) unsubReq();
    };
  }, [user.uid, user.email]);

  // Determine Effective License Status across frozen workflow
  const getEffectiveStatus = (lic: LicenseEntity, req?: ActivationRequestEntity): LicenseStatus | "PENDING_APPROVAL" | "REJECTED" => {
    if (lic.status === "ACTIVE" || lic.status === "SUSPENDED" || lic.status === "EXPIRED" || lic.status === "REVOKED") {
      return lic.status;
    }
    if (req) {
      if (req.requestStatus === "PENDING_APPROVAL") return "PENDING_APPROVAL";
      if (req.requestStatus === "REJECTED") return "REJECTED";
      if (req.requestStatus === "APPROVED") return "ACTIVE";
    }
    return lic.status || "UNACTIVATED";
  };

  // Utility to mask key
  const maskKey = (key: string) => {
    if (!key || key.length < 10) return "••••••••••••••••";
    const prefix = key.substring(0, 6);
    const suffix = key.substring(key.length - 4);
    return `${prefix}••••-••••-••••-${suffix}`;
  };

  const toggleKeyVisibility = (key: string) => {
    setVisibleKeys(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCopyDomain = (domain: string) => {
    navigator.clipboard.writeText(domain);
    setCopiedDomain(domain);
    setTimeout(() => setCopiedDomain(null), 2000);
  };

  // Status Badge Renderer
  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"><CheckCircle2 className="w-3 h-3" /> Active</span>;
      case "PENDING_APPROVAL":
      case "PENDING":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20"><Clock className="w-3 h-3 animate-pulse" /> Pending Approval</span>;
      case "UNACTIVATED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/10 text-indigo-600 border border-indigo-500/20"><Key className="w-3 h-3" /> Unactivated</span>;
      case "REJECTED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20"><XCircle className="w-3 h-3" /> Rejected</span>;
      case "EXPIRED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-500/10 text-slate-600 border border-slate-500/20"><AlertCircle className="w-3 h-3" /> Expired</span>;
      case "SUSPENDED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-500/10 text-orange-600 border border-orange-500/20"><ShieldAlert className="w-3 h-3" /> Suspended</span>;
      case "REVOKED":
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20"><XCircle className="w-3 h-3" /> Revoked</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200 text-slate-700">{status}</span>;
    }
  };

  // Helper for Expiration Days
  const getDaysRemaining = (expiresAt?: string) => {
    if (!expiresAt) return null;
    const diff = new Date(expiresAt).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="w-full space-y-6 text-slate-800 font-sans">
      
      {/* HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 text-xs font-bold uppercase tracking-wider">
            <Key className="w-4 h-4" />
            <span>Customer Licensing Management</span>
          </div>
          <h2 className="text-xl font-black text-slate-900 mt-1">
            {language === "bn" ? "আমার লাইসেন্সসমূহ" : "My Plugin Licenses"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            View, copy, and monitor your single-site WordPress WP NewsMaster plugin licenses and rewrite quotas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchCustomerLicenses()}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition border border-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          
          <button
            onClick={() => setGuideOpen(!guideOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-bold transition border border-indigo-200"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Activation Guide
          </button>
        </div>
      </div>

      {/* SUB TABS NAVIGATION */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setSubTab("licenses")}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold transition ${
            subTab === "licenses"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          My Licenses ({licenses.length})
        </button>

        <button
          onClick={() => setSubTab("guide")}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold transition ${
            subTab === "guide"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          WordPress Setup Guide
        </button>

        <button
          onClick={() => setSubTab("orders")}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold transition ${
            subTab === "orders"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          Order References ({customerOrders.length})
        </button>
      </div>

      {/* EXPANDABLE ACTIVATION GUIDE BANNER */}
      {(guideOpen || subTab === "guide") && (
        <div className="bg-gradient-to-r from-indigo-900 to-slate-900 text-white rounded-2xl p-5 border border-indigo-500/30 shadow-xl space-y-4 animate-fade-in">
          <div className="flex items-center justify-between border-b border-indigo-800/80 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <h3 className="font-bold text-sm text-white">How to Activate WP NewsMaster Plugin on Your WordPress Site</h3>
            </div>
            {guideOpen && (
              <button onClick={() => setGuideOpen(false)} className="p-1 hover:bg-indigo-800 rounded">
                <X className="w-4 h-4 text-indigo-300" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
            <div className="bg-slate-800/80 p-3 rounded-xl border border-indigo-500/20 space-y-1">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold inline-flex items-center justify-center text-[10px]">1</span>
              <h4 className="font-bold text-indigo-300 mt-1">Download Zip</h4>
              <p className="text-[11px] text-slate-300 leading-snug">Download the WP NewsMaster plugin package from your portal.</p>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-xl border border-indigo-500/20 space-y-1">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold inline-flex items-center justify-center text-[10px]">2</span>
              <h4 className="font-bold text-indigo-300 mt-1">Upload to WP</h4>
              <p className="text-[11px] text-slate-300 leading-snug">Go to Plugins &gt; Add New &gt; Upload Plugin in WordPress.</p>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-xl border border-indigo-500/20 space-y-1">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold inline-flex items-center justify-center text-[10px]">3</span>
              <h4 className="font-bold text-indigo-300 mt-1">Open Settings</h4>
              <p className="text-[11px] text-slate-300 leading-snug">Navigate to WP NewsMaster sidebar &gt; License Settings.</p>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-xl border border-indigo-500/20 space-y-1">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold inline-flex items-center justify-center text-[10px]">4</span>
              <h4 className="font-bold text-indigo-300 mt-1">Paste License Key</h4>
              <p className="text-[11px] text-slate-300 leading-snug">Enter your key into WordPress and click Submit Activation Request.</p>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-xl border border-indigo-500/20 space-y-1">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-bold inline-flex items-center justify-center text-[10px]">5</span>
              <h4 className="font-bold text-indigo-300 mt-1">Instant Activation</h4>
              <p className="text-[11px] text-slate-300 leading-snug">The server immediately validates and activates your license on the domain.</p>
            </div>
          </div>
        </div>
      )}

      {/* SUB TAB 1: LICENSES CARDS LIST */}
      {subTab === "licenses" && (
        <div className="space-y-4">
          {loading ? (
            <div className="py-16 text-center text-slate-500 font-medium">
              Loading your authoritative plugin licenses from Firestore...
            </div>
          ) : licenses.length === 0 ? (
            <div className="text-center py-16 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
              <Key className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="font-bold text-slate-800 text-sm">No Active Licenses Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                You do not have any issued plugin licenses tied to your account yet. Complete an order to generate your license automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {licenses.map((lic) => {
                const req = activationRequestsMap.get(lic.licenseKey);
                const effectiveStatus = getEffectiveStatus(lic, req);
                const isVisible = visibleKeys[lic.licenseKey];
                const daysLeft = getDaysRemaining(lic.expiresAt);
                
                const effective = lic.quota?.effectiveQuota || lic.quota?.planQuota || 0;
                const used = lic.quota?.usedNews || 0;
                const remaining = lic.quota?.remainingNews || 0;
                const bonus = lic.quota?.adminBonus || 0;
                const pctUsed = effective > 0 ? Math.min(100, Math.round((used / effective) * 100)) : 0;

                return (
                  <div 
                    key={lic.licenseKey} 
                    className="bg-white border border-slate-200 hover:border-indigo-300 rounded-2xl p-5 shadow-sm space-y-4 transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-4">
                      {/* CARD HEADER */}
                      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-extrabold text-slate-900 text-sm">
                              {lic.planName || lic.planId}
                            </h3>
                            {renderStatusBadge(effectiveStatus)}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Order ID: <span className="font-mono text-slate-600 font-semibold">{lic.orderId}</span>
                          </p>
                        </div>

                        {daysLeft !== null && effectiveStatus === "ACTIVE" && (
                          <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                            daysLeft <= 5 
                              ? "bg-rose-50 text-rose-600 border-rose-200" 
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}>
                            {daysLeft <= 0 ? "Expired" : `${daysLeft} days remaining`}
                          </div>
                        )}
                      </div>

                      {/* MASKED LICENSE KEY FIELD */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">License Key</span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => toggleKeyVisibility(lic.licenseKey)}
                              className="p-1 text-slate-400 hover:text-slate-700 rounded transition"
                              title={isVisible ? "Hide Key" : "Show Key"}
                            >
                              {isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              onClick={() => handleCopyKey(lic.licenseKey)}
                              className="p-1 text-indigo-600 hover:bg-indigo-50 rounded transition flex items-center gap-1 text-[11px] font-bold"
                            >
                              {copiedKey === lic.licenseKey ? (
                                <span className="text-emerald-600 flex items-center gap-0.5"><Check className="w-3.5 h-3.5" /> Copied!</span>
                              ) : (
                                <span className="flex items-center gap-0.5"><Copy className="w-3.5 h-3.5" /> Copy</span>
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="bg-slate-900 text-white font-mono text-xs px-3 py-2.5 rounded-xl border border-slate-800 flex items-center justify-between select-all">
                          <span>{isVisible ? lic.licenseKey : maskKey(lic.licenseKey)}</span>
                          <Key className="w-3.5 h-3.5 text-indigo-400 shrink-0 ml-2" />
                        </div>
                      </div>

                      {/* STATUS-SPECIFIC DESCRIPTION & DETAILS */}

                      {/* 1. UNACTIVATED STATUS */}
                      {effectiveStatus === "UNACTIVATED" && (
                        <div className="bg-indigo-50/80 border border-indigo-200/80 p-3.5 rounded-xl space-y-1.5 text-xs text-indigo-950">
                          <div className="font-bold text-indigo-900 flex items-center gap-1.5">
                            <Info className="w-4 h-4 text-indigo-600" />
                            Unactivated License
                          </div>
                          <p className="text-[11px] text-indigo-900/90 leading-relaxed font-medium">
                            Your license has been generated. Install the WP NewsMaster plugin and submit an activation request.
                          </p>
                        </div>
                      )}

                      {/* 2. PENDING_APPROVAL STATUS */}
                      {effectiveStatus === "PENDING_APPROVAL" && req && (
                        <div className="bg-amber-50/90 border border-amber-200 p-3.5 rounded-xl space-y-2 text-xs text-amber-950">
                          <div className="font-bold text-amber-900 flex items-center gap-1.5">
                            <Clock className="w-4 h-4 text-amber-600 animate-pulse" />
                            Activation Request Pending Approval
                          </div>
                          <p className="text-[11px] text-amber-900/90 leading-relaxed font-medium">
                            Your activation request has been submitted. Please wait for administrator approval.
                          </p>
                          <div className="pt-2 border-t border-amber-200/80 grid grid-cols-2 gap-2 font-mono text-[11px]">
                            <div>
                              <span className="text-amber-800 font-sans text-[10px] block font-bold">Requested Domain</span>
                              <span className="font-bold text-emerald-700 flex items-center gap-1 truncate">
                                <Globe className="w-3 h-3 shrink-0" /> {req.requestedDomain}
                              </span>
                            </div>
                            <div>
                              <span className="text-amber-800 font-sans text-[10px] block font-bold">Request Time</span>
                              <span className="text-slate-800 font-semibold">{req.requestedAt ? new Date(req.requestedAt).toLocaleString() : "N/A"}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* 3. REJECTED STATUS */}
                      {effectiveStatus === "REJECTED" && req && (
                        <div className="bg-rose-50/90 border border-rose-200 p-3.5 rounded-xl space-y-2 text-xs text-rose-950">
                          <div className="font-bold text-rose-900 flex items-center gap-1.5">
                            <XCircle className="w-4 h-4 text-rose-600" />
                            Activation Request Rejected
                          </div>
                          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                            <div>
                              <span className="text-rose-800 font-sans text-[10px] block font-bold">Rejection Reason</span>
                              <span className="font-bold text-rose-950">{req.rejectionReason || "No reason specified."}</span>
                            </div>
                            <div>
                              <span className="text-rose-800 font-sans text-[10px] block font-bold">Rejected Time</span>
                              <span className="text-slate-800 font-semibold">{req.rejectedAt ? new Date(req.rejectedAt).toLocaleString() : "N/A"}</span>
                            </div>
                          </div>
                          <div className="pt-2 border-t border-rose-200/80 text-[11px] font-sans text-slate-700 leading-snug">
                            <span className="font-bold text-rose-900">Guidance:</span> You may submit a new activation request directly from your WordPress plugin settings after verifying your domain details or resolving the rejection issue.
                          </div>
                        </div>
                      )}

                      {/* 4. ACTIVE STATUS (WITH DETAILED METRICS & QUOTA LEDGER) */}
                      {effectiveStatus === "ACTIVE" && (
                        <div className="space-y-3">
                          {/* USAGE & QUOTA TRACKER */}
                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-bold text-slate-700">Rewrite Quota Ledger</span>
                              <span className="font-mono text-[11px] font-bold text-indigo-600">
                                {remaining} / {effective} News
                              </span>
                            </div>

                            <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full transition-all duration-500 ${
                                  pctUsed > 85 ? "bg-rose-500" : pctUsed > 60 ? "bg-amber-500" : "bg-indigo-600"
                                }`}
                                style={{ width: `${pctUsed}%` }}
                              />
                            </div>

                            <div className="grid grid-cols-4 gap-1.5 text-[10px] pt-1 font-mono text-center">
                              <div className="bg-white p-1.5 rounded border border-slate-200">
                                <span className="text-slate-400 font-sans block text-[9px]">Used</span>
                                <span className="font-bold text-slate-800">{used}</span>
                              </div>
                              <div className="bg-white p-1.5 rounded border border-slate-200">
                                <span className="text-slate-400 font-sans block text-[9px]">Remaining</span>
                                <span className="font-bold text-emerald-600">{remaining}</span>
                              </div>
                              <div className="bg-white p-1.5 rounded border border-slate-200">
                                <span className="text-slate-400 font-sans block text-[9px]">Bonus</span>
                                <span className="font-bold text-amber-600">+{bonus}</span>
                              </div>
                              <div className="bg-white p-1.5 rounded border border-slate-200">
                                <span className="text-slate-400 font-sans block text-[9px]">Effective</span>
                                <span className="font-bold text-indigo-600">{effective}</span>
                              </div>
                            </div>
                          </div>

                          {/* ACTIVATED & DATES GRID */}
                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1.5 font-mono text-[11px]">
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500 font-sans">Activated Date:</span>
                              <span className="font-bold text-slate-800">
                                {lic.activatedAt ? new Date(lic.activatedAt).toLocaleDateString() : "N/A"}
                              </span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500 font-sans">Expiry Date:</span>
                              <span className="font-bold text-amber-600">
                                {lic.expiresAt ? new Date(lic.expiresAt).toLocaleDateString() : "Never"}
                              </span>
                            </div>
                            <div className="flex justify-between items-center pt-1 border-t border-slate-200">
                              <span className="text-slate-500 font-sans">Bound Domain:</span>
                              <div className="flex items-center gap-1 font-bold text-emerald-600">
                                <Globe className="w-3.5 h-3.5" />
                                <span>{lic.boundDomain || "Unbound"}</span>
                                {lic.boundDomain && (
                                  <button
                                    onClick={() => handleCopyDomain(lic.boundDomain!)}
                                    className="p-1 hover:bg-slate-200 rounded text-slate-400 hover:text-slate-600"
                                    title="Copy Domain"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* 5. SUSPENDED STATUS */}
                      {effectiveStatus === "SUSPENDED" && (
                        <div className="bg-orange-50/90 border border-orange-200 p-3.5 rounded-xl space-y-1.5 text-xs text-orange-950">
                          <div className="font-bold text-orange-900 flex items-center gap-1.5">
                            <ShieldAlert className="w-4 h-4 text-orange-600" />
                            License Suspended
                          </div>
                          <p className="text-[11px] text-orange-900/90 leading-relaxed font-medium">
                            This license has been temporarily suspended by an administrator. Please contact support for assistance.
                          </p>
                        </div>
                      )}

                      {/* 6. EXPIRED STATUS */}
                      {effectiveStatus === "EXPIRED" && (
                        <div className="bg-slate-100 border border-slate-300 p-3.5 rounded-xl space-y-1.5 text-xs text-slate-900">
                          <div className="font-bold text-slate-800 flex items-center gap-1.5">
                            <AlertCircle className="w-4 h-4 text-slate-600" />
                            License Expired
                          </div>
                          <p className="text-[11px] text-slate-600 leading-relaxed font-medium">
                            This license has expired. Please renew your plan to continue using WP NewsMaster plugin features.
                          </p>
                        </div>
                      )}

                      {/* 7. REVOKED STATUS */}
                      {effectiveStatus === "REVOKED" && (
                        <div className="bg-rose-50/90 border border-rose-200 p-3.5 rounded-xl space-y-1.5 text-xs text-rose-950">
                          <div className="font-bold text-rose-900 flex items-center gap-1.5">
                            <XCircle className="w-4 h-4 text-rose-600" />
                            License Revoked
                          </div>
                          <p className="text-[11px] text-rose-900/90 leading-relaxed font-medium">
                            This license has been revoked and is no longer valid.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* CARD FOOTER ACTIONS */}
                    <div className="pt-3 flex items-center justify-between gap-2 border-t border-slate-100 mt-2">
                      <button
                        onClick={() => setSelectedLicense({ lic, req })}
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                      >
                        Inspect Full Details <ChevronRight className="w-3.5 h-3.5" />
                      </button>

                      <a
                        href="/wpnewsmaster-v2.0.7.zip"
                        download="wpnewsmaster-v2.0.7.zip"
                        className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold rounded-lg flex items-center gap-1.5 shadow-2xs cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Plugin
                      </a>
                    </div>

                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB TAB 3: ORDER REFERENCES */}
      {subTab === "orders" && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 bg-slate-50">
            <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Linked Order References</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                  <th className="py-2.5 px-4">Order ID</th>
                  <th className="py-2.5 px-4">Plan / Tier</th>
                  <th className="py-2.5 px-4">Purchase Date</th>
                  <th className="py-2.5 px-4">Payment Status</th>
                  <th className="py-2.5 px-4">License Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {customerOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 font-sans">
                      No linked order references found.
                    </td>
                  </tr>
                ) : (
                  customerOrders.map(order => (
                    <tr key={order.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold text-slate-900">{order.id}</td>
                      <td className="py-3 px-4 font-sans font-bold text-indigo-600">{order.tier || order.planName}</td>
                      <td className="py-3 px-4 text-slate-500">{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "N/A"}</td>
                      <td className="py-3 px-4 font-sans">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          order.status === "approved" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                        }`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {order.licenseKey ? (
                          <span className="text-emerald-600 font-bold">Issued</span>
                        ) : (
                          <span className="text-slate-400 italic">Processing</span>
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

      {/* INSPECT DETAILS MODAL */}
      {selectedLicense && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl relative text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Key className="w-5 h-5 text-indigo-600" />
                <h3 className="font-extrabold text-slate-900 text-sm">Detailed License Inspection</h3>
              </div>
              <button
                onClick={() => setSelectedLicense(null)}
                className="p-1 text-slate-400 hover:text-slate-800 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* License String */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase">License Key</span>
              <div className="bg-slate-900 text-white font-mono p-3 rounded-xl border border-slate-800 flex justify-between items-center select-all font-bold">
                <span>{selectedLicense.lic.licenseKey}</span>
                <button
                  onClick={() => handleCopyKey(selectedLicense.lic.licenseKey)}
                  className="p-1 text-indigo-400 hover:text-white"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quota Ledger Detailed Breakdown */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Authoritative Quota Ledger</span>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="bg-white p-2 rounded border border-slate-200">
                    <span className="text-slate-400 block font-sans text-[10px]">Base Plan Quota</span>
                    <span className="font-bold text-slate-900">{selectedLicense.lic.quota?.planQuota || 0}</span>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200">
                    <span className="text-slate-400 block font-sans text-[10px]">Admin Bonus</span>
                    <span className="font-bold text-emerald-600">+{selectedLicense.lic.quota?.adminBonus || 0}</span>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200">
                    <span className="text-slate-400 block font-sans text-[10px]">Admin Adjustment</span>
                    <span className="font-bold text-amber-600">{selectedLicense.lic.quota?.adminAdjustment || 0}</span>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200">
                    <span className="text-slate-400 block font-sans text-[10px]">Effective Quota</span>
                    <span className="font-bold text-indigo-600">{selectedLicense.lic.quota?.effectiveQuota || selectedLicense.lic.quota?.planQuota || 0}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 flex justify-between text-[11px] font-mono font-bold">
                  <span className="text-slate-600 font-sans">Consumed vs Remaining:</span>
                  <span className="text-emerald-600">
                    {selectedLicense.lic.quota?.usedNews || 0} Used / {selectedLicense.lic.quota?.remainingNews || 0} Free
                  </span>
                </div>
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1.5 font-mono text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">Plan Name:</span>
                <span className="font-bold text-indigo-600 font-sans">{selectedLicense.lic.planName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">Effective Status:</span>
                <span>{renderStatusBadge(getEffectiveStatus(selectedLicense.lic, selectedLicense.req))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">Bound Domain:</span>
                <span className="text-emerald-600 font-bold">{selectedLicense.lic.boundDomain || selectedLicense.req?.requestedDomain || "Unbound"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">Activated At:</span>
                <span className="text-slate-700">{selectedLicense.lic.activatedAt ? new Date(selectedLicense.lic.activatedAt).toLocaleString() : "Not activated yet"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-sans">Expires At:</span>
                <span className="text-amber-600">{selectedLicense.lic.expiresAt ? new Date(selectedLicense.lic.expiresAt).toLocaleDateString() : "Never"}</span>
              </div>
            </div>

            {selectedLicense.req && (
              <div className="bg-indigo-50/50 p-3 rounded-xl border border-indigo-100 space-y-1 font-mono text-[11px]">
                <div className="text-indigo-900 font-sans font-bold text-[10px] uppercase">Latest Activation Request</div>
                <div>Domain: <span className="text-emerald-700 font-bold">{selectedLicense.req.requestedDomain}</span></div>
                <div>Submitted At: <span className="text-slate-700">{selectedLicense.req.requestedAt ? new Date(selectedLicense.req.requestedAt).toLocaleString() : "N/A"}</span></div>
                {selectedLicense.req.rejectionReason && (
                  <div className="text-rose-700">Rejection Reason: {selectedLicense.req.rejectionReason}</div>
                )}
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-200">
              <button
                onClick={() => setSelectedLicense(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

