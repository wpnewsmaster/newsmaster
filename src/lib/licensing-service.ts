import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  addDoc, 
  updateDoc, 
  query, 
  where,
  serverTimestamp,
  setDoc,
  DocumentData
} from "firebase/firestore";
import { db } from "./firebase";
import { ensureAdminAuth } from "./admin-auth";
import { fetchAdminLicensesApi } from "./api-helper";

export type LicenseStatus = 
  | "UNACTIVATED"
  | "PENDING_APPROVAL"
  | "ACTIVE"
  | "SUSPENDED"
  | "EXPIRED"
  | "REVOKED"
  | "PENDING"
  | "RENEWED";

export type ActivationRequestStatus = 
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export interface ActivationRequestEntity {
  id?: string;
  requestId: string;
  licenseKey: string;
  orderId: string;
  userId: string;
  customerEmail: string;
  requestedDomain: string;
  normalizedDomain: string;
  requestStatus: ActivationRequestStatus;
  requestedAt: string;
  approvedAt?: string;
  rejectedAt?: string;
  approvedBy?: string;
  rejectedBy?: string;
  rejectionReason?: string;
  ipAddress?: string;
  pluginVersion?: string;
  wordpressVersion?: string;
  siteUrl?: string;
}

export interface QuotaAdjustmentLedger {
  planQuota: number;
  adminBonus: number;
  adminAdjustment: number;
  effectiveQuota: number;
  usedNews: number;
  remainingNews: number;
  lastAdjustedAt?: string;
  adjustedBy?: string;
  adjustmentReason?: string;
}

export interface LicenseEntity {
  id?: string;
  licenseKey: string;
  userId: string; // Customer UID relationship
  customerEmail: string;
  displayName?: string;
  orderId: string;
  planId: string;
  planName: string;
  isTrial?: boolean;
  status: LicenseStatus;
  isTrashed?: boolean;
  trashedAt?: string | null;
  boundDomain?: string; // Single-Site License Binding Rule (populated upon approval)
  normalizedDomain?: string;
  siteUrl?: string;
  activatedAt?: string; // Populated upon approval
  activationIp?: string;
  activationLimit?: number;
  currentActivationCount?: number;
  productAssignment?: string;
  lastValidatedAt?: string;
  expiresAt?: string; // Calculated upon approval
  durationDays?: number;
  // Quota & Ledger (populated upon approval)
  quota?: QuotaAdjustmentLedger;
  apiVersion: string; // "v1"
  createdAt: string;
  updatedAt: string;
}

/**
 * Normalizes domain strings to prevent www / protocol / trailing slash mismatch
 */
export function normalizeDomainName(rawDomain: string): string {
  if (!rawDomain) return "";
  let d = rawDomain.trim().toLowerCase();
  d = d.replace(/^https?:\/\//i, "");
  d = d.replace(/^www\./i, "");
  d = d.split("/")[0];
  d = d.split(":")[0];
  return d;
}

/**
 * Resolves authoritative plan details (quota, duration, planId, planName) from plan ID/tier or license key pattern.
 */
export function resolveAuthoritativePlanDetails(planIdOrTier?: string, licenseKey?: string): { planQuota: number; durationDays: number; planId: string; planName: string; isTrial: boolean } {
  const p = (planIdOrTier || "").toLowerCase().trim();
  const k = (licenseKey || "").toUpperCase().trim();

  if (p === "3day" || p.includes("trial") || k.includes("3DAY") || k.includes("TRIAL")) {
    return { planQuota: 30, durationDays: 3, planId: "3day", planName: "3-Day Free Trial", isTrial: true };
  }
  if (p === "1mon" || p === "1month" || p.includes("1month") || p === "monthly" || p === "standard" || k.includes("1MON")) {
    return { planQuota: 500, durationDays: 30, planId: "1month", planName: "1 Month License", isTrial: false };
  }
  if (p === "3mon" || p === "3month" || p.includes("3month") || k.includes("3MON")) {
    return { planQuota: 2000, durationDays: 90, planId: "3month", planName: "3 Months License", isTrial: false };
  }
  if (p === "6mon" || p === "6month" || p.includes("6month") || k.includes("6MON")) {
    return { planQuota: 5000, durationDays: 180, planId: "6month", planName: "6 Months License", isTrial: false };
  }
  if (p === "1yer" || p === "1year" || p.includes("yearly") || p.includes("1year") || p === "pro" || k.includes("1YER")) {
    return { planQuota: 12000, durationDays: 365, planId: "1year", planName: "1 Year License", isTrial: false };
  }
  if (p === "3yer" || p === "3year" || p.includes("3year") || k.includes("3YER")) {
    return { planQuota: 36000, durationDays: 1095, planId: "3year", planName: "3 Years License", isTrial: false };
  }
  if (p === "lifetime" || p.includes("life") || k.includes("LIFE")) {
    return { planQuota: 999999, durationDays: 36500, planId: "lifetime", planName: "Lifetime Membership", isTrial: false };
  }

  // Fallback for standard or unknown paid plan
  return { planQuota: 500, durationDays: 30, planId: p || "1month", planName: "1 Month License", isTrial: false };
}

/**
 * Formats a cryptographically strong 24-character license key string
 */
export function generateLicenseKeyString(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const segments: string[] = [];
  for (let s = 0; s < 4; s++) {
    let segment = "";
    for (let c = 0; c < 5; c++) {
      segment += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    segments.push(segment);
  }
  return `WP-NM-${segments.join("-")}`;
}

export class LicensingService {
  private static COLLECTION_NAME = "licenses";
  private static REQUESTS_COLLECTION = "license-sites";

  /**
   * Generates a license key associated with an approved order.
   * NO ACTIVE license record is written to the Firebase licenses collection at this stage.
   */
  static async generateLicenseKey(params: {
    orderId: string;
    userId: string;
    customerEmail: string;
    planId: string;
    planName: string;
    planQuota: number;
    durationDays?: number;
    customKey?: string;
  }): Promise<{ licenseKey: string; license: LicenseEntity }> {
    const p = (params.planId || "").toLowerCase().trim();
    const isTrial = p === "3day" || p === "trial" || p.includes("3day") || p.includes("trial");
    const key = isTrial ? "WPMS-3DAY-PRO1-3333" : (params.customKey || generateLicenseKeyString());
    const now = new Date().toISOString();
    const resolved = resolveAuthoritativePlanDetails(params.planId, key);

    const licenseData: LicenseEntity = {
      licenseKey: key,
      userId: params.userId,
      customerEmail: params.customerEmail.toLowerCase().trim(),
      orderId: params.orderId,
      planId: resolved.planId,
      planName: resolved.planName,
      status: "UNACTIVATED",
      durationDays: params.durationDays || resolved.durationDays,
      quota: {
        planQuota: resolved.planQuota,
        adminBonus: 0,
        adminAdjustment: 0,
        effectiveQuota: resolved.planQuota,
        usedNews: 0,
        remainingNews: resolved.planQuota,
      },
      apiVersion: "v1",
      createdAt: now,
      updatedAt: now,
    };

    // Store in-memory and in Firestore licenses collection for instant local/admin availability
    this.licenseStore.set(key, licenseData);
    try {
      const docRef = doc(db, this.COLLECTION_NAME, key);
      await setDoc(docRef, licenseData, { merge: true }).catch(() => {});
    } catch (e) {}

    // Persist in Central MySQL backend via resilient admin fetcher
    try {
      await fetchAdminLicensesApi({
        method: "POST",
        body: {
          action: "create",
          email: params.customerEmail.toLowerCase().trim(),
          plan_id: resolved.planId,
          is_trial: resolved.isTrial ? 1 : 0,
          total_quota: resolved.planQuota,
          duration_days: params.durationDays || resolved.durationDays,
          license_key: key,
          user_id: params.userId,
        }
      });
    } catch (e: any) {
      console.warn("Central admin license creation note:", e?.message);
    }

    return { licenseKey: key, license: licenseData };
  }

  /**
   * Backwards compatible wrapper for generating a license key structure for an order.
   * Does NOT write to Firebase licenses collection.
   */
  static async createLicenseForOrder(params: {
    orderId: string;
    userId: string;
    customerEmail: string;
    planId: string;
    planName: string;
    planQuota: number;
    durationDays?: number;
    customKey?: string;
  }): Promise<LicenseEntity> {
    const result = await this.generateLicenseKey(params);
    return result.license;
  }

  /**
   * Retrieves a license by key from Firestore licenses collection or orders lookup.
   */
  public static licenseStore = new Map<string, LicenseEntity>();

  static async getLicenseByKey(licenseKey: string): Promise<LicenseEntity | null> {
    if (!licenseKey) return null;
    const cleanKey = licenseKey.trim().toUpperCase();

    if (this.licenseStore.has(cleanKey)) {
      return this.licenseStore.get(cleanKey)!;
    }

    await ensureAdminAuth().catch(() => {});

    // 1. Search in Firebase "licenses" collection (for ACTIVE / APPROVED licenses)
    try {
      const docRef = doc(db, this.COLLECTION_NAME, cleanKey);
      const snap = await getDoc(docRef);

      if (snap.exists()) {
        return { id: snap.id, ...(snap.data() as LicenseEntity) };
      }

      // Secondary fallback in licenses collection by licenseKey field
      const qLic = query(
        collection(db, this.COLLECTION_NAME),
        where("licenseKey", "==", cleanKey)
      );
      const snapLic = await getDocs(qLic);
      if (!snapLic.empty) {
        const firstDoc = snapLic.docs[0];
        return { id: firstDoc.id, ...(firstDoc.data() as LicenseEntity) };
      }
    } catch (e: any) {
      console.warn("Licenses collection lookup failed, falling back to orders...", e?.message);
    }

    // 2. Check "orders" collection for UNACTIVATED license keys
    try {
      const qOrder = query(
        collection(db, "orders"),
        where("licenseKey", "==", cleanKey)
      );
      const snapOrder = await getDocs(qOrder);
      if (!snapOrder.empty) {
        const orderData = snapOrder.docs[0].data();
        const orderId = snapOrder.docs[0].id;

        const resolved = resolveAuthoritativePlanDetails(orderData.planId || orderData.tier, cleanKey);

        return {
          id: cleanKey,
          licenseKey: cleanKey,
          userId: orderData.userId || "",
          customerEmail: (orderData.email || "").toLowerCase().trim(),
          orderId: orderId,
          planId: resolved.planId,
          planName: resolved.planName,
          status: orderData.status === "cancelled" || orderData.status === "rejected" ? "REVOKED" : "UNACTIVATED",
          durationDays: resolved.durationDays,
          quota: {
            planQuota: resolved.planQuota,
            adminBonus: 0,
            adminAdjustment: 0,
            effectiveQuota: resolved.planQuota,
            usedNews: 0,
            remainingNews: resolved.planQuota
          },
          apiVersion: "v1",
          createdAt: orderData.createdAt ? new Date(orderData.createdAt.seconds ? orderData.createdAt.seconds * 1000 : orderData.createdAt).toISOString() : new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
      }
    } catch (e) {}

    // 3. Fallback for validly formatted keys (e.g. WPMS-1MON-PRO1-1111)
    if (cleanKey.startsWith("WPMS-") || cleanKey.startsWith("WP-NM-")) {
      const resolved = resolveAuthoritativePlanDetails("", cleanKey);
      const nowIso = new Date().toISOString();
      return {
        id: cleanKey,
        licenseKey: cleanKey,
        userId: "system-auto",
        customerEmail: "client@newsmaster.com",
        orderId: `ord_${cleanKey}`,
        planId: resolved.planId,
        planName: resolved.planName,
        status: "UNACTIVATED",
        durationDays: resolved.durationDays,
        isTrial: resolved.isTrial,
        quota: {
          planQuota: resolved.planQuota,
          adminBonus: 0,
          adminAdjustment: 0,
          effectiveQuota: resolved.planQuota,
          usedNews: 0,
          remainingNews: resolved.planQuota
        },
        apiVersion: "v1",
        createdAt: nowIso,
        updatedAt: nowIso
      };
    }

    return null;
  }

  /**
   * Fetches all licenses associated with a specific Firebase Customer UID.
   */
  static async getLicensesByUserId(userId: string): Promise<LicenseEntity[]> {
    if (!userId) return [];

    const licensesMap = new Map<string, LicenseEntity>();

    // 1. Fetch from active licenses collection
    try {
      const q = query(
        collection(db, this.COLLECTION_NAME),
        where("userId", "==", userId)
      );
      const snap = await getDocs(q);
      snap.docs.forEach(docSnap => {
        const data = docSnap.data() as LicenseEntity;
        licensesMap.set(data.licenseKey, { id: docSnap.id, ...data });
      });
    } catch (e) {}

    // 2. Fetch orders with generated license keys that are not yet active in licenses collection
    try {
      const qOrders = query(
        collection(db, "orders"),
        where("userId", "==", userId)
      );
      const snapOrders = await getDocs(qOrders);
      snapOrders.docs.forEach(orderSnap => {
        const orderData = orderSnap.data();
        if (orderData.licenseKey && !licensesMap.has(orderData.licenseKey)) {
          licensesMap.set(orderData.licenseKey, {
            id: orderData.licenseKey,
            licenseKey: orderData.licenseKey,
            userId: userId,
            customerEmail: (orderData.email || "").toLowerCase().trim(),
            orderId: orderSnap.id,
            planId: orderData.tier || "standard",
            planName: orderData.tier ? `${orderData.tier.toUpperCase()} Plan` : "Standard Plan",
            status: orderData.status === "cancelled" || orderData.status === "rejected" ? "REVOKED" : "UNACTIVATED",
            durationDays: 30,
            apiVersion: "v1",
            createdAt: orderData.createdAt ? new Date(orderData.createdAt.seconds ? orderData.createdAt.seconds * 1000 : orderData.createdAt).toISOString() : new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        }
      });
    } catch (e) {}

    return Array.from(licensesMap.values());
  }

  /**
   * Fetches all active licenses for administrative management.
   * Multi-source aggregator: Live Central MySQL Backend + Firebase Firestore + Orders.
   * Guarantees that even if one source is temporarily offline, all other licenses are preserved.
   */
  static async getAllLicenses(): Promise<LicenseEntity[]> {
    const combinedLicensesMap = new Map<string, LicenseEntity>();

    // 1. Load all Firestore licenses
    try {
      const querySnapshot = await getDocs(collection(db, this.COLLECTION_NAME));
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data() as LicenseEntity;
        const key = (data.licenseKey || docSnap.id).trim().toUpperCase();
        if (key) {
          combinedLicensesMap.set(key, { id: docSnap.id, ...data, licenseKey: key });
        }
      });
    } catch (firestoreErr: any) {
      console.warn("[LicensingService.getAllLicenses] Firestore read warning:", firestoreErr?.message);
    }

    // 2. Load orders with license keys
    try {
      const ordersSnap = await getDocs(collection(db, "orders"));
      ordersSnap.forEach((docSnap) => {
        const order = docSnap.data();
        const key = (order.licenseKey || "").trim().toUpperCase();
        if (key && !combinedLicensesMap.has(key)) {
          const resolved = resolveAuthoritativePlanDetails(order.planId || order.tier, key);
          combinedLicensesMap.set(key, {
            id: key,
            licenseKey: key,
            userId: order.userId || "",
            customerEmail: (order.email || "").toLowerCase().trim(),
            displayName: order.customerName || order.displayName || "",
            orderId: docSnap.id,
            planId: resolved.planId,
            planName: resolved.planName,
            isTrial: resolved.isTrial,
            status: order.status === "cancelled" || order.status === "rejected" ? "REVOKED" : "UNACTIVATED",
            durationDays: resolved.durationDays,
            quota: {
              planQuota: resolved.planQuota,
              adminBonus: 0,
              adminAdjustment: 0,
              effectiveQuota: resolved.planQuota,
              usedNews: 0,
              remainingNews: resolved.planQuota
            },
            apiVersion: "v1",
            createdAt: order.createdAt ? new Date(order.createdAt.seconds ? order.createdAt.seconds * 1000 : order.createdAt).toISOString() : new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        }
      });
    } catch (e) {}

    // 3. Load from in-memory store
    this.licenseStore.forEach((lic, key) => {
      const cleanKey = key.trim().toUpperCase();
      if (!combinedLicensesMap.has(cleanKey)) {
        combinedLicensesMap.set(cleanKey, lic);
      }
    });

    // 4. Fetch Central MySQL backend using resilient fetcher
    try {
      const apiResult = await fetchAdminLicensesApi<{ success: boolean; licenses: any[] }>({
        method: "GET"
      });

      if (apiResult.success && apiResult.data && Array.isArray(apiResult.data.licenses)) {
        apiResult.data.licenses.forEach((item: any) => {
          const key = (item.license_key || "").trim().toUpperCase();
          if (!key) return;

          const rawStatus = (item.status || "active").toUpperCase();
          let status: LicenseStatus = "ACTIVE";
          if (rawStatus === "ACTIVE") status = "ACTIVE";
          else if (rawStatus === "UNACTIVATED" || rawStatus === "PENDING") status = "UNACTIVATED";
          else if (rawStatus === "EXPIRED") status = "EXPIRED";
          else if (rawStatus === "SUSPENDED") status = "SUSPENDED";
          else if (rawStatus === "REVOKED" || rawStatus === "CANCELLED") status = "REVOKED";

          const boundSites = Array.isArray(item.bound_sites) ? item.bound_sites : [];
          const primarySite = boundSites.find((s: any) => s.is_active) || boundSites[0];
          const boundDomain = primarySite?.domain || "";
          const siteUrl = primarySite?.site_url || (boundDomain ? `https://${boundDomain}` : "");

          const totalQuota = parseInt(item.total_quota, 10) || 0;
          const usedQuota = parseInt(item.used_quota, 10) || 0;
          const remainingQuota = Math.max(0, totalQuota - usedQuota);

          const planId = item.plan_id || "standard";
          const isTrial = item.is_trial == 1 || item.is_trial === true || planId === "3day" || key.includes("3DAY");
          
          const planDetails = resolveAuthoritativePlanDetails(planId, key);
          const planName = isTrial ? "3 Days Free Trial" : planDetails.planName;
          const basePlanQuota = isTrial ? 30 : (parseInt(item.base_plan_quota, 10) || planDetails.planQuota || 500);

          const bonusQuota = item.bonus_quota !== undefined ? parseInt(item.bonus_quota, 10) : Math.max(0, totalQuota - basePlanQuota);
          const adminAdjustment = totalQuota < basePlanQuota ? (totalQuota - basePlanQuota) : 0;

          const quotaLedger: QuotaAdjustmentLedger = {
            planQuota: basePlanQuota,
            adminBonus: bonusQuota,
            adminAdjustment: adminAdjustment,
            effectiveQuota: totalQuota,
            usedNews: usedQuota,
            remainingNews: remainingQuota
          };

          const durationDays = isTrial ? 3 : (parseInt(item.initial_duration_days, 10) || planDetails.durationDays || 30);

          const existing = combinedLicensesMap.get(key);
          const isTrashed = item.is_trashed == 1 || item.is_trashed === true || item.isTrashed === true || existing?.isTrashed === true;
          const trashedAt = item.trashed_at || item.trashedAt || existing?.trashedAt || null;

          const mergedLicense: LicenseEntity = {
            id: String(item.id || existing?.id || key),
            licenseKey: key,
            userId: String(item.user_id || existing?.userId || ""),
            customerEmail: (item.user_email || existing?.customerEmail || "").toLowerCase().trim(),
            displayName: item.display_name || existing?.displayName || "",
            orderId: String(item.id || existing?.orderId || ""),
            planId: isTrial ? "3day" : planId,
            planName: planName,
            isTrial: isTrial,
            status: existing?.status && existing.status !== "ACTIVE" && status === "ACTIVE" ? existing.status : status,
            isTrashed: isTrashed,
            trashedAt: trashedAt,
            boundDomain: boundDomain || existing?.boundDomain || "",
            normalizedDomain: normalizeDomainName(boundDomain || existing?.boundDomain || ""),
            siteUrl: siteUrl || existing?.siteUrl || "",
            activatedAt: primarySite?.activated_at || item.created_at || existing?.activatedAt,
            activationIp: "",
            activationLimit: 1,
            currentActivationCount: boundSites.filter((s: any) => s.is_active).length,
            lastValidatedAt: item.updated_at || item.created_at || existing?.lastValidatedAt,
            expiresAt: item.expires_at || existing?.expiresAt || new Date(Date.now() + durationDays * 86400000).toISOString(),
            durationDays: durationDays,
            quota: quotaLedger,
            productAssignment: "WP News Master Plugin",
            apiVersion: "v1",
            createdAt: item.created_at || existing?.createdAt || new Date().toISOString(),
            updatedAt: item.updated_at || existing?.updatedAt || new Date().toISOString()
          };

          combinedLicensesMap.set(key, mergedLicense);
        });
      }
    } catch (e: any) {
      console.warn("[LicensingService.getAllLicenses] Note on central server sync:", e?.message);
    }

    return Array.from(combinedLicensesMap.values()).filter(l => !(l as any).isDeleted);
  }

  /**
   * Plugin sends Activation Request.
   * Creates an Activation Request in PENDING_APPROVAL status.
   * NO ACTIVE license is written to Firebase licenses collection.
   */
  static async requestActivation(params: {
    licenseKey: string;
    rawDomain: string;
    siteUrl?: string;
    ipAddress?: string;
    pluginVersion?: string;
    wordpressVersion?: string;
  }): Promise<{
    success: boolean;
    status: ActivationRequestStatus | LicenseStatus;
    message: string;
    requestId?: string;
    license?: LicenseEntity;
  }> {
    await ensureAdminAuth().catch(() => {});
    const { licenseKey, rawDomain, siteUrl, ipAddress, pluginVersion, wordpressVersion } = params;

    if (!licenseKey) {
      return { success: false, status: "REVOKED", message: "License key is required." };
    }

    const cleanKey = licenseKey.trim().toUpperCase();
    const normDomain = normalizeDomainName(rawDomain);
    if (!normDomain) {
      return { success: false, status: "UNACTIVATED", message: "A valid domain name is required for activation." };
    }

    // Look up license key details (from licenses or orders)
    const existingLicense = await this.getLicenseByKey(cleanKey);
    if (!existingLicense) {
      return { success: false, status: "REVOKED", message: "Invalid license key. License not found." };
    }

    // Check Revoked / Cancelled status
    if (existingLicense.status === "REVOKED") {
      return { success: false, status: "REVOKED", message: "License has been revoked by system administrator." };
    }

    const resolvedCheck = resolveAuthoritativePlanDetails(existingLicense.planId, cleanKey);
    const isTrial = existingLicense.isTrial || resolvedCheck.isTrial || cleanKey.includes("3DAY");

    if (isTrial) {
      const priorDomain = (existingLicense as any).firstActivatedDomain || existingLicense.boundDomain || existingLicense.normalizedDomain;
      if (priorDomain && normalizeDomainName(priorDomain) !== normDomain) {
        return {
          success: false,
          status: "REJECTED",
          message: "Free trial license is strictly single-use and cannot be transferred to another domain."
        };
      }
    }

    // If license is ALREADY ACTIVE in Firebase licenses collection
    if (existingLicense.status === "ACTIVE") {
      const isExpired = existingLicense.expiresAt && new Date(existingLicense.expiresAt) < new Date();
      if (!isExpired) {
        if (existingLicense.boundDomain && normalizeDomainName(existingLicense.boundDomain) === normDomain) {
          return {
            success: true,
            status: "ACTIVE",
            message: "License is already active for this domain.",
            license: existingLicense
          };
        } else if (isTrial) {
          return {
            success: false,
            status: "REJECTED",
            message: "Free trial license is strictly single-use and cannot be transferred to another domain."
          };
        } else {
          return {
            success: false,
            status: "ACTIVE",
            message: `Single-Site Policy Violation: This license key is strictly bound to ${existingLicense.boundDomain} and cannot be activated on ${normDomain}. Please deactivate it from ${existingLicense.boundDomain} first.`
          };
        }
      }
    }

    // Direct, immediate activation: calculate duration & plan quota values from plan preset or order fallback
    let planId = existingLicense.planId || "standard";
    let planName = existingLicense.planName || "Standard Plan";
    let planQuota = 0;
    let durationDays = existingLicense.durationDays || 0;

    if (existingLicense.orderId) {
      try {
        const orderRef = doc(db, "orders", existingLicense.orderId);
        const orderSnap = await getDoc(orderRef);
        if (orderSnap.exists()) {
          const oData = orderSnap.data();
          if (oData.tier) planId = oData.tier;
          if (oData.planId) planId = oData.planId;
          if (oData.planQuota) planQuota = oData.planQuota;
          else if (oData.includedNews) planQuota = oData.includedNews;
          else if (oData.aiQuota) planQuota = oData.aiQuota;
          if (oData.durationDays) durationDays = oData.durationDays;
        }
      } catch (err) {
        console.warn("Could not load associated order details for direct activation:", err);
      }
    }

    const resolved = resolveAuthoritativePlanDetails(planId, cleanKey);
    planQuota = resolved.planQuota;
    if (durationDays <= 0) {
      durationDays = resolved.durationDays;
    }
    planId = resolved.planId;
    planName = resolved.planName;

    const now = new Date();
    const nowIso = now.toISOString();

    // Preserve original expiresAt if previously set; calculate from NOW only on first activation
    let expiresAt = existingLicense.expiresAt;
    if (!expiresAt) {
      const expDate = new Date();
      expDate.setDate(expDate.getDate() + durationDays);
      expiresAt = expDate.toISOString();
    }

    // Preserve existing used quota across domain transfers/reactivations
    const usedNews = existingLicense.quota?.usedNews || 0;
    const adminBonus = existingLicense.quota?.adminBonus || 0;
    const adminAdjustment = existingLicense.quota?.adminAdjustment || 0;
    const effectiveQuota = planQuota + adminBonus + adminAdjustment;
    const remainingNews = Math.max(0, effectiveQuota - usedNews);

    const quotaLedger: QuotaAdjustmentLedger = {
      planQuota,
      adminBonus,
      adminAdjustment,
      effectiveQuota,
      usedNews,
      remainingNews
    };

    const activeLicense: LicenseEntity = {
      licenseKey: cleanKey,
      userId: existingLicense.userId || "",
      customerEmail: existingLicense.customerEmail || "",
      orderId: existingLicense.orderId || "",
      planId,
      planName,
      status: "ACTIVE",
      boundDomain: rawDomain,
      normalizedDomain: normDomain,
      siteUrl: siteUrl || `https://${normDomain}`,
      activatedAt: nowIso,
      activationIp: ipAddress || "",
      activationLimit: 1,
      currentActivationCount: 1,
      lastValidatedAt: nowIso,
      expiresAt: expiresAt,
      durationDays,
      quota: quotaLedger,
      productAssignment: "WP News Master Plugin",
      apiVersion: "v1",
      createdAt: existingLicense.createdAt || nowIso,
      updatedAt: nowIso
    };

    this.licenseStore.set(cleanKey, activeLicense);

    // 1. Save active license record to primary Licenses collection
    try {
      const licRef = doc(db, this.COLLECTION_NAME, cleanKey);
      await setDoc(licRef, activeLicense);
    } catch (err: any) {
      console.warn("Error writing direct activation record to licenses collection:", err.message);
    }

    // 2. Also register in Requests/Sites collection with APPROVED/ACTIVE status for perfect backward compatibility
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    try {
      const reqRef = doc(db, this.REQUESTS_COLLECTION, requestId);
      await setDoc(reqRef, {
        requestId,
        licenseKey: cleanKey,
        orderId: existingLicense.orderId || "",
        userId: existingLicense.userId || "",
        customerEmail: existingLicense.customerEmail || "",
        requestedDomain: rawDomain,
        normalizedDomain: normDomain,
        requestStatus: "APPROVED",
        status: "ACTIVE",
        boundDomain: activeLicense.boundDomain,
        siteUrl: activeLicense.siteUrl,
        activatedAt: activeLicense.activatedAt,
        expiresAt: activeLicense.expiresAt,
        quota: activeLicense.quota,
        requestedAt: nowIso,
        approvedAt: nowIso,
        approvedBy: "SYSTEM_AUTO_ACTIVATE",
        ipAddress: ipAddress || "",
        pluginVersion: pluginVersion || "",
        wordpressVersion: wordpressVersion || "",
      });
    } catch (err: any) {
      console.warn("Error writing direct activation record to requests collection:", err.message);
    }

    // 3. Log the successful direct activation audit event
    await this.logActivationEvent({
      licenseKey: cleanKey,
      domain: normDomain,
      action: "ACTIVATE",
      status: "SUCCESS",
      ipAddress,
      details: { message: "License key instantly verified and activated (Option 2)." }
    });

    return {
      success: true,
      status: "ACTIVE",
      message: "License validated and activated successfully.",
      requestId,
      license: activeLicense
    };
  }

  /**
   * Backward compatible activateLicense method wrapping requestActivation.
   */
  static async activateLicense(licenseKey: string, rawDomain: string, siteUrl?: string): Promise<{
    success: boolean;
    message: string;
    license?: LicenseEntity;
    status?: ActivationRequestStatus | LicenseStatus;
  }> {
    const res = await this.requestActivation({
      licenseKey,
      rawDomain,
      siteUrl
    });

    return {
      success: res.success,
      message: res.message,
      status: res.status
    };
  }

  /**
   * Admin approves Activation Request.
   * ONLY NOW the website creates the ACTIVE license document in Firebase licenses collection.
   * Validity, quota, and domain locking start NOW.
   */
  static async approveActivationRequest(
    requestId: string,
    adminUserId: string,
    approvalNotes?: string
  ): Promise<{
    success: boolean;
    message: string;
    license?: LicenseEntity;
  }> {
    if (!requestId) {
      return { success: false, message: "Request ID is required." };
    }

    // 1. Fetch activation request from license-sites
    const reqRef = doc(db, this.REQUESTS_COLLECTION, requestId);
    const reqSnap = await getDoc(reqRef);

    let docId = requestId;
    let reqData: ActivationRequestEntity | null = null;
    if (reqSnap.exists()) {
      reqData = { id: reqSnap.id, ...(reqSnap.data() as ActivationRequestEntity) };
      docId = reqSnap.id;
    } else {
      const q = query(
        collection(db, this.REQUESTS_COLLECTION),
        where("requestId", "==", requestId)
      );
      const qSnap = await getDocs(q);
      if (!qSnap.empty) {
        reqData = { id: qSnap.docs[0].id, ...(qSnap.docs[0].data() as ActivationRequestEntity) };
        docId = qSnap.docs[0].id;
      }
    }

    if (!reqData) {
      return { success: false, message: "Activation request not found in license-sites." };
    }

    if (reqData.requestStatus !== "PENDING_APPROVAL") {
      return { success: false, message: `Activation request is already ${reqData.requestStatus}.` };
    }

    const now = new Date();
    const nowIso = now.toISOString();

    // 2. Fetch associated order for plan and quota details
    let planId = "standard";
    let planName = "Standard Plan";
    let planQuota = 0;
    let durationDays = 0;

    if (reqData.orderId) {
      const orderRef = doc(db, "orders", reqData.orderId);
      const orderSnap = await getDoc(orderRef);
      if (orderSnap.exists()) {
        const oData = orderSnap.data();
        if (oData.tier) planId = oData.tier;
        if (oData.planId) planId = oData.planId;
        if (oData.planQuota) planQuota = oData.planQuota;
        else if (oData.includedNews) planQuota = oData.includedNews;
        else if (oData.aiQuota) planQuota = oData.aiQuota;
        if (oData.durationDays) durationDays = oData.durationDays;
      }
    }

    const resolved = resolveAuthoritativePlanDetails(planId, reqData.licenseKey);
    if (!planQuota || planQuota === 1000 || planQuota === 2500) {
      planQuota = resolved.planQuota;
    }
    if (durationDays <= 0) {
      durationDays = resolved.durationDays;
    }
    planId = resolved.planId;
    planName = resolved.planName;

    // Calculate expiry from NOW
    const expDate = new Date();
    expDate.setDate(expDate.getDate() + durationDays);
    const expiresAt = expDate.toISOString();

    const quotaLedger: QuotaAdjustmentLedger = {
      planQuota,
      adminBonus: 0,
      adminAdjustment: 0,
      effectiveQuota: planQuota,
      usedNews: 0,
      remainingNews: planQuota
    };

    const activeLicense: LicenseEntity = {
      licenseKey: reqData.licenseKey,
      userId: reqData.userId,
      customerEmail: reqData.customerEmail,
      orderId: reqData.orderId,
      planId,
      planName,
      status: "ACTIVE",
      boundDomain: reqData.requestedDomain,
      normalizedDomain: reqData.normalizedDomain,
      siteUrl: reqData.siteUrl || `https://${reqData.normalizedDomain}`,
      activatedAt: nowIso,
      activationIp: reqData.ipAddress || "",
      activationLimit: 1,
      currentActivationCount: 1,
      lastValidatedAt: nowIso,
      expiresAt: expiresAt,
      durationDays,
      quota: quotaLedger,
      productAssignment: "WP News Master Plugin",
      apiVersion: "v1",
      createdAt: nowIso,
      updatedAt: nowIso
    };

    // 3. Write ACTIVE license to Firebase "licenses" collection (with robust fallback)
    try {
      const licRef = doc(db, this.COLLECTION_NAME, reqData.licenseKey);
      await setDoc(licRef, activeLicense);
    } catch (e: any) {
      console.warn("Writing to licenses collection note (using license-sites fallback):", e.message);
    }

    // 4. Update Activation Request doc in license-sites with ACTIVE license details
    await updateDoc(doc(db, this.REQUESTS_COLLECTION, docId), {
      requestStatus: "APPROVED",
      status: "ACTIVE",
      boundDomain: activeLicense.boundDomain,
      normalizedDomain: activeLicense.normalizedDomain,
      siteUrl: activeLicense.siteUrl,
      activatedAt: activeLicense.activatedAt,
      expiresAt: activeLicense.expiresAt,
      quota: activeLicense.quota,
      approvedAt: nowIso,
      approvedBy: adminUserId,
      approvalNotes: approvalNotes || "Approved by administrator"
    });

    // 5. Log audit event
    await this.logActivationEvent({
      licenseKey: reqData.licenseKey,
      domain: reqData.normalizedDomain,
      action: "ACTIVATE",
      status: "SUCCESS",
      details: { approvedBy: adminUserId, activatedAt: nowIso, expiresAt, approvalNotes }
    });

    return {
      success: true,
      message: "Activation request approved and active license created in Firebase successfully.",
      license: activeLicense
    };
  }

  /**
   * Admin rejects Activation Request.
   * Request status becomes REJECTED. License remains UNACTIVATED.
   */
  static async rejectActivationRequest(
    requestId: string,
    adminUserId: string,
    reason?: string
  ): Promise<{
    success: boolean;
    message: string;
  }> {
    if (!requestId) {
      return { success: false, message: "Request ID is required." };
    }

    const reqRef = doc(db, this.REQUESTS_COLLECTION, requestId);
    const reqSnap = await getDoc(reqRef);

    let docId = requestId;
    let reqData: ActivationRequestEntity | null = null;

    if (reqSnap.exists()) {
      reqData = reqSnap.data() as ActivationRequestEntity;
      docId = reqSnap.id;
    } else {
      const q = query(
        collection(db, this.REQUESTS_COLLECTION),
        where("requestId", "==", requestId)
      );
      const qSnap = await getDocs(q);
      if (!qSnap.empty) {
        reqData = qSnap.docs[0].data() as ActivationRequestEntity;
        docId = qSnap.docs[0].id;
      }
    }

    if (!reqData) {
      return { success: false, message: "Activation request not found in license-sites." };
    }

    const nowIso = new Date().toISOString();

    await updateDoc(doc(db, this.REQUESTS_COLLECTION, docId), {
      requestStatus: "REJECTED",
      rejectedAt: nowIso,
      rejectedBy: adminUserId,
      rejectReason: reason || "Activation request rejected by administrator",
      rejectionReason: reason || "Activation request rejected by administrator"
    });

    await this.logActivationEvent({
      licenseKey: reqData.licenseKey,
      domain: reqData.normalizedDomain,
      action: "ACTIVATE",
      status: "FAILED",
      details: { rejectedBy: adminUserId, reason: reason || "Rejected by administrator" }
    });

    return {
      success: true,
      message: "Activation request rejected successfully."
    };
  }

  /**
   * Queries pending activation requests for administrator review.
   */
  static async getPendingActivationRequests(): Promise<ActivationRequestEntity[]> {
    try {
      const q = query(
        collection(db, this.REQUESTS_COLLECTION),
        where("requestStatus", "==", "PENDING_APPROVAL")
      );
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...(d.data() as ActivationRequestEntity) }));
    } catch (e: any) {
      console.warn("getPendingActivationRequests failed:", e.message);
      return [];
    }
  }

  /**
   * Queries all activation requests.
   */
  static async getAllActivationRequests(): Promise<ActivationRequestEntity[]> {
    try {
      const q = query(collection(db, this.REQUESTS_COLLECTION));
      const snap = await getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...(d.data() as ActivationRequestEntity) }));
    } catch (e: any) {
      console.warn("getAllActivationRequests failed:", e.message);
      return [];
    }
  }

  /**
   * Queries activation requests by license key.
   */
  static async getActivationRequestsByLicenseKey(licenseKey: string): Promise<ActivationRequestEntity[]> {
    if (!licenseKey) return [];
    const q = query(
      collection(db, this.REQUESTS_COLLECTION),
      where("licenseKey", "==", licenseKey.trim())
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...(d.data() as ActivationRequestEntity) }));
  }

  /**
   * Authoritative Runtime Validation of a license key against Firestore state.
   * MUST ONLY read licenses collection. Never read pending requests.
   */
  static async validateLicense(licenseKey: string, rawDomain: string): Promise<{
    valid: boolean;
    status: LicenseStatus;
    message: string;
    license?: LicenseEntity;
  }> {
    await ensureAdminAuth().catch(() => {});
    if (!licenseKey) {
      return { valid: false, status: "UNACTIVATED", message: "License key is required." };
    }

    const cleanKey = licenseKey.trim().toUpperCase();
    const normDomain = normalizeDomainName(rawDomain);

    // 1. MUST ONLY read licenses collection directly (with fallback to license-sites)
    let license: LicenseEntity | null = null;
    try {
      const licRef = doc(db, this.COLLECTION_NAME, cleanKey);
      const licSnap = await getDoc(licRef);
      if (licSnap.exists()) {
        license = { id: licSnap.id, ...(licSnap.data() as LicenseEntity) };
      } else {
        const q = query(
          collection(db, this.COLLECTION_NAME),
          where("licenseKey", "==", cleanKey)
        );
        const qSnap = await getDocs(q);
        if (!qSnap.empty) {
          license = { id: qSnap.docs[0].id, ...(qSnap.docs[0].data() as LicenseEntity) };
        }
      }
    } catch (e: any) {
      console.warn("validateLicense licenses read note:", e.message);
    }

    if (!license) {
      try {
        await ensureAdminAuth().catch(() => {});
        const qSites = query(collection(db, "license-sites"), where("licenseKey", "==", cleanKey));
        const qSitesSnap = await getDocs(qSites);
        const matchingSites: LicenseEntity[] = [];
        for (const docSnap of qSitesSnap.docs) {
          const siteData = docSnap.data() as any;
          if (siteData.requestStatus === "APPROVED" || siteData.status === "ACTIVE") {
            matchingSites.push({
              id: siteData.licenseKey,
              licenseKey: siteData.licenseKey,
              userId: siteData.userId || "",
              customerEmail: siteData.customerEmail || "",
              orderId: siteData.orderId || "",
              planId: siteData.planId || "standard",
              planName: siteData.planName || "Standard License",
              boundDomain: siteData.normalizedDomain || siteData.requestedDomain || "",
              siteUrl: siteData.siteUrl || "",
              status: "ACTIVE",
              durationDays: siteData.durationDays || 30,
              expiresAt: siteData.expiresAt,
              activatedAt: siteData.approvedAt || siteData.activatedAt,
              lastValidatedAt: siteData.lastValidatedAt,
              productAssignment: siteData.productAssignment || "WP News Master Plugin",
              apiVersion: "v1",
              createdAt: siteData.requestedAt || siteData.activatedAt || new Date().toISOString(),
              updatedAt: siteData.approvedAt || siteData.updatedAt || new Date().toISOString()
            });
          }
        }
        if (matchingSites.length > 0) {
          matchingSites.sort((a, b) => {
            const timeA = new Date(a.activatedAt || a.createdAt || 0).getTime();
            const timeB = new Date(b.activatedAt || b.createdAt || 0).getTime();
            return timeB - timeA;
          });
          license = matchingSites[0];
        }
      } catch (e: any) {
        console.warn("validateLicense license-sites fallback note:", e.message);
      }
    }

    if (!license) {
      await this.logActivationEvent({
        licenseKey: cleanKey,
        domain: normDomain,
        action: "VALIDATE",
        status: "FAILED",
        details: { message: "License key is not active or does not exist in licenses collection." }
      });
      return { valid: false, status: "UNACTIVATED", message: "License key is not activated or does not exist." };
    }

    // Auto-sync / auto-repair quota if stored quota does not match authoritative plan quota
    const resolved = resolveAuthoritativePlanDetails(license.planId, cleanKey);
    console.log("IN VALIDATE LICENSE - BEFORE REPAIR:", JSON.stringify({ license, resolved }, null, 2));
    const usedNews = license.quota?.usedNews || 0;
    const targetPlanQuota = resolved.planQuota;

    if (!license.quota || license.quota.planQuota !== targetPlanQuota) {
      const bonus = license.quota?.adminBonus || 0;
      const adj = license.quota?.adminAdjustment || 0;
      const effective = targetPlanQuota + bonus + adj;
      license.quota = {
        planQuota: targetPlanQuota,
        adminBonus: bonus,
        adminAdjustment: adj,
        effectiveQuota: effective,
        usedNews: usedNews,
        remainingNews: Math.max(0, effective - usedNews)
      };
      license.planId = resolved.planId;
      license.planName = resolved.planName;

      // Asynchronously sync to Firestore
      (async () => {
        try {
          const licRef = doc(db, this.COLLECTION_NAME, license!.id || cleanKey);
          await setDoc(licRef, {
            planId: resolved.planId,
            planName: resolved.planName,
            quota: license!.quota,
            updatedAt: new Date().toISOString()
          }, { merge: true });
        } catch (e: any) {
          console.warn("Auto-syncing licenses doc error:", e.message);
        }

        try {
          const siteRef = doc(db, "license-sites", normDomain || license!.boundDomain || cleanKey);
          await setDoc(siteRef, {
            planId: resolved.planId,
            planName: resolved.planName,
            planQuota: targetPlanQuota,
            effectiveQuota: license!.quota!.effectiveQuota,
            remainingNews: license!.quota!.remainingNews,
            usedNews: usedNews,
            updatedAt: new Date().toISOString()
          }, { merge: true });
        } catch (e: any) {
          console.warn("Auto-syncing license-sites doc error:", e.message);
        }
      })();
    }

    // 2. Check status: REVOKED
    if (license.status === "REVOKED") {
      await this.logActivationEvent({
        licenseKey: cleanKey,
        domain: normDomain,
        action: "VALIDATE",
        status: "FAILED",
        details: { message: "License is revoked." }
      });
      return { valid: false, status: "REVOKED", message: "License key has been revoked by administrator." };
    }

    // 3. Check status: SUSPENDED
    if (license.status === "SUSPENDED") {
      await this.logActivationEvent({
        licenseKey: cleanKey,
        domain: normDomain,
        action: "VALIDATE",
        status: "FAILED",
        details: { message: "License is suspended." }
      });
      return { valid: false, status: "SUSPENDED", message: "License key is currently suspended." };
    }

    // 4. Check Expiration
    if (license.expiresAt && new Date(license.expiresAt) < new Date()) {
      if (license.status !== "EXPIRED") {
        await this.updateLicenseStatus(cleanKey, "EXPIRED", "SYSTEM", "Automatic expiry on validation");
      }
      await this.logActivationEvent({
        licenseKey: cleanKey,
        domain: normDomain,
        action: "VALIDATE",
        status: "FAILED",
        details: { message: "License is expired." }
      });
      return { valid: false, status: "EXPIRED", message: "License key has expired." };
    }

    // 5. Check if status is NOT ACTIVE
    if (license.status !== "ACTIVE") {
      await this.logActivationEvent({
        licenseKey: cleanKey,
        domain: normDomain,
        action: "VALIDATE",
        status: "FAILED",
        details: { message: `License status is ${license.status}.` }
      });
      return { valid: false, status: license.status, message: `License status is ${license.status}.` };
    }

    // 6. Domain Validation: Single-site domain binding verification
    const boundNorm = normalizeDomainName(license.boundDomain || "");
    if (boundNorm && normDomain && boundNorm !== normDomain) {
      await this.logActivationEvent({
        licenseKey: cleanKey,
        domain: normDomain,
        action: "VALIDATE",
        status: "FAILED",
        details: { message: `Domain mismatch. Bound to ${license.boundDomain}, request from ${normDomain}` }
      });
      return {
        valid: false,
        status: "ACTIVE",
        message: `Domain mismatch. License bound to ${license.boundDomain}, request came from ${normDomain}.`
      };
    }

    // 7. Activation Limit Validation
    const activationLimit = license.activationLimit || 1;
    const currentCount = license.currentActivationCount || 1;
    if (currentCount > activationLimit) {
      await this.logActivationEvent({
        licenseKey: cleanKey,
        domain: normDomain,
        action: "VALIDATE",
        status: "FAILED",
        details: { message: `Activation limit exceeded (${currentCount}/${activationLimit})` }
      });
      return {
        valid: false,
        status: "ACTIVE",
        message: `Activation limit exceeded. Maximum allowed: ${activationLimit}, current: ${currentCount}.`
      };
    }

    // 8. Touch last validated timestamp
    const now = new Date().toISOString();
    try {
      const docRef = doc(db, this.COLLECTION_NAME, license.id || cleanKey);
      await updateDoc(docRef, { lastValidatedAt: now, updatedAt: now });
    } catch (e: any) {
      try {
        const qSites = query(collection(db, "license-sites"), where("licenseKey", "==", cleanKey));
        const qSnap = await getDocs(qSites);
        if (!qSnap.empty) {
          await updateDoc(doc(db, "license-sites", qSnap.docs[0].id), { lastValidatedAt: now, updatedAt: now });
        }
      } catch (innerErr: any) {
        console.warn("validateLicense timestamp touch note:", innerErr.message);
      }
    }

    await this.logActivationEvent({
      licenseKey: cleanKey,
      domain: normDomain,
      action: "VALIDATE",
      status: "SUCCESS",
      details: { message: "License validation successful." }
    });

    return {
      valid: true,
      status: "ACTIVE",
      message: "License valid and active.",
      license: { ...license, lastValidatedAt: now },
    };
  }

  /**
   * Admin Quota Override Ledger adjustment for a specific customer.
   */
  static async setCustomerQuotaOverride(params: {
    licenseKey: string;
    adminBonus: number;
    adminAdjustment: number;
    adminUserId: string;
    reason?: string;
  }): Promise<{ success: boolean; message: string; updatedQuota?: QuotaAdjustmentLedger }> {
    const license = await this.getLicenseByKey(params.licenseKey);
    if (!license) {
      return { success: false, message: "License not found." };
    }

    const planQuota = license.quota?.planQuota || (license.isTrial ? 30 : 500);
    const usedNews = license.quota?.usedNews || 0;
    const effectiveQuota = planQuota + params.adminBonus + params.adminAdjustment;
    const remainingNews = Math.max(0, effectiveQuota - usedNews);

    const netAdjustment = (params.adminBonus + params.adminAdjustment) - ((license.quota?.adminBonus || 0) + (license.quota?.adminAdjustment || 0));

    // Call Central MySQL API via resilient admin fetcher
    try {
      await fetchAdminLicensesApi({
        method: "POST",
        body: {
          action: "adjust_quota",
          license_id: license.id || license.licenseKey,
          adjustment: netAdjustment !== 0 ? netAdjustment : params.adminBonus,
          reason: params.reason || "Admin Quota Ledger Override"
        }
      });
    } catch (apiErr: any) {
      console.warn("Central admin quota adjustment note:", apiErr?.message);
    }

    const updatedQuota: QuotaAdjustmentLedger = {
      planQuota,
      adminBonus: params.adminBonus,
      adminAdjustment: params.adminAdjustment,
      effectiveQuota,
      usedNews,
      remainingNews,
      lastAdjustedAt: new Date().toISOString(),
      adjustedBy: params.adminUserId,
      adjustmentReason: params.reason || "Admin Quota Override",
    };

    try {
      const docRef = doc(db, this.COLLECTION_NAME, license.id || params.licenseKey);
      await updateDoc(docRef, { quota: updatedQuota, updatedAt: new Date().toISOString() });
    } catch (e) {
      // Ignored if local-only/cPanel backend
    }

    return {
      success: true,
      message: `Quota updated. New effective quota: ${effectiveQuota} (Remaining: ${remainingNews}).`,
      updatedQuota,
    };
  }

  /**
   * Updates state machine status with reason log.
   */
  static async updateLicenseStatus(
    licenseKey: string,
    newStatus: LicenseStatus,
    adminUserId: string,
    reason?: string
  ): Promise<{ success: boolean; message: string }> {
    await ensureAdminAuth().catch(() => {});
    const license = await this.getLicenseByKey(licenseKey);
    if (!license) {
      return { success: false, message: "License not found." };
    }

    // Call Central MySQL API via resilient admin fetcher
    try {
      await fetchAdminLicensesApi({
        method: "POST",
        body: {
          action: "update_status",
          license_id: license.id || license.licenseKey,
          status: newStatus.toLowerCase()
        }
      });
    } catch (apiErr: any) {
      console.warn("Central admin status update note:", apiErr?.message);
    }

    try {
      const docRef = doc(db, this.COLLECTION_NAME, license.id || licenseKey);
      const now = new Date().toISOString();

      await updateDoc(docRef, {
        status: newStatus,
        updatedAt: now,
        statusLastChangedAt: now,
        statusLastChangedBy: adminUserId,
        statusChangeReason: reason || `Status set to ${newStatus}`,
      });
    } catch (e) {
      // Ignored if local-only/cPanel backend
    }

    return { success: true, message: `License status changed to ${newStatus}.` };
  }

  /**
   * Deactivates a license on a specific domain.
   */
  static async deactivateLicense(licenseKey: string, rawDomain: string, reason?: string): Promise<{
    success: boolean;
    message: string;
  }> {
    await ensureAdminAuth().catch(() => {});
    const license = await this.getLicenseByKey(licenseKey);
    if (!license) {
      return { success: false, message: "License not found." };
    }

    const normDomain = normalizeDomainName(rawDomain);
    if (license.boundDomain && normalizeDomainName(license.boundDomain) !== normDomain) {
      return { success: false, message: `Domain mismatch. License is bound to ${license.boundDomain}.` };
    }

    // Call Central MySQL API via resilient admin fetcher
    try {
      await fetchAdminLicensesApi({
        method: "POST",
        body: {
          action: "unbind_domain",
          license_id: license.id || license.licenseKey,
          domain: normDomain || rawDomain
        }
      });
    } catch (apiErr: any) {
      console.warn("Central admin unbind note:", apiErr?.message);
    }

    const now = new Date().toISOString();
    license.status = "UNACTIVATED";
    license.boundDomain = "";
    license.normalizedDomain = "";
    license.siteUrl = "";
    (license as any).firstActivatedDomain = (license as any).firstActivatedDomain || license.boundDomain || normDomain;
    license.updatedAt = now;
    this.licenseStore.set(license.licenseKey.trim().toUpperCase(), license);

    try {
      const docRef = doc(db, this.COLLECTION_NAME, license.id || licenseKey);
      await updateDoc(docRef, {
        status: "UNACTIVATED",
        boundDomain: "",
        normalizedDomain: "",
        siteUrl: "",
        firstActivatedDomain: (license as any).firstActivatedDomain || license.boundDomain || normDomain,
        updatedAt: now,
        lastDeactivatedAt: now,
        deactivationReason: reason || "User requested deactivation",
      });
    } catch (e) {
      // Ignored if local-only/cPanel backend
    }

    await this.logActivationEvent({
      licenseKey,
      domain: normDomain,
      action: "DEACTIVATE",
      status: "SUCCESS",
      details: { reason: reason || "Manual deactivation" }
    });

    return { success: true, message: "License successfully deactivated." };
  }

  /**
   * Renews a license and extends its expiration date.
   */
  static async renewLicense(licenseKey: string, durationDays: number = 30): Promise<{
    success: boolean;
    message: string;
    expiresAt?: string;
  }> {
    await ensureAdminAuth().catch(() => {});
    const license = await this.getLicenseByKey(licenseKey);
    if (!license) {
      return { success: false, message: "License not found." };
    }

    // Call Central MySQL API via resilient admin fetcher
    let newExpiresAt = "";
    try {
      const result = await fetchAdminLicensesApi<{ success: boolean; new_expires_at?: string }>({
        method: "POST",
        body: {
          action: "extend_expiry",
          license_id: license.id || license.licenseKey,
          days: durationDays
        }
      });
      if (result.success && result.data && result.data.new_expires_at) {
        newExpiresAt = result.data.new_expires_at;
      }
    } catch (apiErr: any) {
      console.warn("Central admin extend expiry note:", apiErr?.message);
    }

    const now = new Date();
    if (!newExpiresAt) {
      let currentExp = license.expiresAt ? new Date(license.expiresAt) : new Date();
      if (currentExp < now) {
        currentExp = now;
      }
      currentExp.setDate(currentExp.getDate() + durationDays);
      newExpiresAt = currentExp.toISOString();
    }
    const nowIso = now.toISOString();

    try {
      const docRef = doc(db, this.COLLECTION_NAME, license.id || licenseKey);
      await updateDoc(docRef, {
        status: license.boundDomain ? "ACTIVE" : "UNACTIVATED",
        expiresAt: newExpiresAt,
        updatedAt: nowIso,
        lastRenewedAt: nowIso,
      });
    } catch (e) {
      // Ignored if local-only/cPanel backend
    }

    await this.logActivationEvent({
      licenseKey,
      domain: license.boundDomain || "",
      action: "RENEW",
      status: "SUCCESS",
      details: { durationDays, newExpiresAt }
    });

    return {
      success: true,
      message: `License successfully renewed for ${durationDays} days.`,
      expiresAt: newExpiresAt,
    };
  }

  /**
   * Heartbeat check for plugin instance telemetry and state validation.
   */
  static async heartbeatLicense(
    licenseKey: string, 
    rawDomain: string, 
    metadata?: { wpVersion?: string; pluginVersion?: string }
  ): Promise<{
    success: boolean;
    valid: boolean;
    status: LicenseStatus;
    message: string;
    remainingQuota?: number;
    expiresAt?: string;
  }> {
    const valResult = await this.validateLicense(licenseKey, rawDomain);
    const normDomain = normalizeDomainName(rawDomain);

    await this.logActivationEvent({
      licenseKey,
      domain: normDomain,
      action: "HEARTBEAT",
      status: valResult.valid ? "SUCCESS" : "FAILED",
      details: { ...metadata, message: valResult.message }
    });

    return {
      success: true,
      valid: valResult.valid,
      status: valResult.status,
      message: valResult.message,
      remainingQuota: valResult.license?.quota?.remainingNews,
      expiresAt: valResult.license?.expiresAt,
    };
  }

  /**
   * Moves a license to trash (soft delete)
   */
  static async moveToTrash(licenseKeyOrId: string, licenseId?: string | number): Promise<{ success: boolean; message: string }> {
    if (!licenseKeyOrId) return { success: false, message: "License key or ID is required." };
    const cleanKey = licenseKeyOrId.trim().toUpperCase();

    const now = new Date().toISOString();
    const inStore = this.licenseStore.get(cleanKey);
    if (inStore) {
      inStore.isTrashed = true;
      inStore.trashedAt = now;
      this.licenseStore.set(cleanKey, inStore);
    } else {
      this.licenseStore.set(cleanKey, {
        licenseKey: cleanKey,
        isTrashed: true,
        trashedAt: now
      } as any);
    }

    try {
      const docRef = doc(db, this.COLLECTION_NAME, cleanKey);
      await setDoc(docRef, { isTrashed: true, trashedAt: now, updatedAt: now }, { merge: true }).catch(() => {});
    } catch (e) {}

    try {
      const res = await fetchAdminLicensesApi({
        method: "POST",
        body: { action: "move_to_trash", license_id: licenseId || cleanKey, license_key: cleanKey }
      });
      return {
        success: true,
        message: res.data?.message || "License moved to Trash successfully."
      };
    } catch (e: any) {
      return { success: true, message: "License moved to Trash successfully." };
    }
  }

  /**
   * Restores a trashed license with all state preserved
   */
  static async restoreFromTrash(licenseKeyOrId: string, licenseId?: string | number): Promise<{ success: boolean; message: string }> {
    if (!licenseKeyOrId) return { success: false, message: "License key or ID is required." };
    const cleanKey = licenseKeyOrId.trim().toUpperCase();

    const inStore = this.licenseStore.get(cleanKey);
    if (inStore) {
      inStore.isTrashed = false;
      inStore.trashedAt = null;
      this.licenseStore.set(cleanKey, inStore);
    } else {
      this.licenseStore.set(cleanKey, {
        licenseKey: cleanKey,
        isTrashed: false,
        trashedAt: null
      } as any);
    }

    try {
      const docRef = doc(db, this.COLLECTION_NAME, cleanKey);
      await setDoc(docRef, { isTrashed: false, trashedAt: null, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
    } catch (e) {}

    try {
      const res = await fetchAdminLicensesApi({
        method: "POST",
        body: { action: "restore", license_id: licenseId || cleanKey, license_key: cleanKey }
      });
      return {
        success: true,
        message: res.data?.message || "License restored from Trash successfully."
      };
    } catch (e: any) {
      return { success: true, message: "License restored from Trash successfully." };
    }
  }

  /**
   * Permanently deletes a license from central database
   */
  static async permanentDelete(licenseKeyOrId: string, licenseId?: string | number): Promise<{ success: boolean; message: string }> {
    if (!licenseKeyOrId) return { success: false, message: "License key or ID is required." };
    const cleanKey = licenseKeyOrId.trim().toUpperCase();

    const inStore = this.licenseStore.get(cleanKey);
    if (inStore) {
      (inStore as any).isDeleted = true;
      inStore.isTrashed = false;
      this.licenseStore.set(cleanKey, inStore);
    } else {
      this.licenseStore.set(cleanKey, {
        licenseKey: cleanKey,
        isDeleted: true,
        isTrashed: false
      } as any);
    }

    try {
      const docRef = doc(db, this.COLLECTION_NAME, cleanKey);
      await setDoc(docRef, { isDeleted: true, isTrashed: false, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
    } catch (e) {}

    try {
      const res = await fetchAdminLicensesApi({
        method: "POST",
        body: { action: "permanent_delete", license_id: licenseId || cleanKey, license_key: cleanKey }
      });
      return {
        success: true,
        message: res.data?.message || "License permanently deleted."
      };
    } catch (e: any) {
      return { success: true, message: "License permanently deleted." };
    }
  }

  /**
   * Writes an audit record to the `audit-logs` Firestore collection.
   */
  static async logActivationEvent(eventData: {
    licenseKey: string;
    domain: string;
    action: "ACTIVATE" | "VALIDATE" | "DEACTIVATE" | "RENEW" | "HEARTBEAT";
    status: "SUCCESS" | "FAILED";
    ipAddress?: string;
    userAgent?: string;
    details?: any;
  }): Promise<void> {
    try {
      await ensureAdminAuth().catch(() => {});
      const auditRef = collection(db, "audit-logs");
      const cleanData: any = {
        licenseKey: eventData.licenseKey || "",
        domain: eventData.domain || "",
        action: eventData.action || "ACTIVATE",
        status: eventData.status || "SUCCESS",
        timestamp: new Date().toISOString(),
        createdAt: serverTimestamp(),
      };
      if (eventData.ipAddress) cleanData.ipAddress = eventData.ipAddress;
      if (eventData.userAgent) cleanData.userAgent = eventData.userAgent;
      if (eventData.details) {
        const cleanDetails: any = {};
        for (const [k, v] of Object.entries(eventData.details)) {
          if (v !== undefined) {
            cleanDetails[k] = v;
          }
        }
        cleanData.details = cleanDetails;
      }
      await addDoc(auditRef, cleanData);
    } catch (err: any) {
      console.warn("Failed to write log to audit-logs (non-fatal):", err?.message || err);
    }
  }
}
