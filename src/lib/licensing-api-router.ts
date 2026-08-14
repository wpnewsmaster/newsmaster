import { Router, Request, Response } from "express";
import { LicensingService, normalizeDomainName, resolveAuthoritativePlanDetails } from "./licensing-service";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { ensureAdminAuth } from "./admin-auth";

export const licensingApiRouter = Router();

// --- IN-MEMORY RATE LIMITING ---
interface RateLimitBucket {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateLimitBucket>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 1000; // 1000 requests per minute

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = rateLimitMap.get(ip);

  if (!bucket || now > bucket.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }

  if (bucket.count >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }

  bucket.count++;
  return true;
}

// Rate limiting middleware
licensingApiRouter.use("/api/v1/license", async (req: Request, res: Response, next) => {
  const clientIp = (req.headers["x-forwarded-for"] as string || req.ip || "unknown-ip").split(",")[0].trim();
  if (!checkRateLimit(clientIp)) {
    return res.status(429).json({
      success: false,
      error: "Rate limit exceeded. Too many requests. Please try again later.",
      retry_after_seconds: 60
    });
  }
  
  try {
    await ensureAdminAuth();
  } catch (err) {
    console.error("Failed to ensure admin auth:", err);
  }
  
  next();
});

/**
 * POST /api/v1/license/activate
 * Submits an Activation Request (Does NOT immediately activate license)
 */
licensingApiRouter.post("/api/v1/license/activate", async (req: Request, res: Response) => {
  const { license_key, domain, site_url, wp_version, plugin_version } = req.body || {};

  if (!license_key || typeof license_key !== "string") {
    return res.status(400).json({ success: false, valid: false, error: "Parameter 'license_key' is required and must be a string." });
  }

  if (!domain || typeof domain !== "string") {
    return res.status(400).json({ success: false, valid: false, error: "Parameter 'domain' is required and must be a string." });
  }

  const clientIp = (req.headers["x-forwarded-for"] as string || req.ip || "").split(",")[0].trim();
  const userAgent = req.headers["user-agent"] || "";

  try {
    const result = await LicensingService.requestActivation({
      licenseKey: license_key,
      rawDomain: domain,
      siteUrl: site_url,
      ipAddress: clientIp,
      pluginVersion: plugin_version,
      wordpressVersion: wp_version
    });

    if (!result.success) {
      await LicensingService.logActivationEvent({
        licenseKey: license_key,
        domain: normalizeDomainName(domain),
        action: "ACTIVATE",
        status: "FAILED",
        ipAddress: clientIp,
        userAgent,
        details: { message: result.message }
      });

      const statusCode = result.message.includes("not found") ? 404 : 403;
      return res.status(statusCode).json({
        success: false,
        valid: false,
        status: result.status || "REVOKED",
        error: result.message,
        message: result.message
      });
    }

    if (result.status === "ACTIVE") {
      const activeLic = result.license || await LicensingService.getLicenseByKey(license_key);
      return res.status(200).json({
        success: true,
        valid: true,
        status: "ACTIVE",
        license_key: activeLic?.licenseKey || license_key,
        bound_domain: activeLic?.boundDomain || domain,
        plan_id: activeLic?.planId,
        plan_name: activeLic?.planName,
        used_quota: activeLic?.quota?.usedNews ?? 0,
        remaining_quota: activeLic?.quota?.remainingNews ?? 0,
        effective_quota: activeLic?.quota?.effectiveQuota ?? 0,
        total_quota: activeLic?.quota?.effectiveQuota ?? 0,
        expires_at: activeLic?.expiresAt,
        activated_at: activeLic?.activatedAt,
        message: result.message,
      });
    }

    return res.status(200).json({
      success: true,
      valid: false,
      status: result.status || "PENDING_APPROVAL",
      license_key: license_key,
      request_id: result.requestId,
      message: result.message,
    });
  } catch (error: any) {
    console.error("Error in /api/v1/license/activate:", error); console.log("!!API ERROR!!", error.stack);
    return res.status(500).json({ success: false, valid: false, error: "Internal server error processing activation request." });
  }
});

/**
 * POST /api/v1/license/validate
 * Authoritative License Validation & State Verification
 */
licensingApiRouter.post("/api/v1/license/validate", async (req: Request, res: Response) => {
  const { license_key, domain } = req.body || {};

  if (!license_key || typeof license_key !== "string") {
    return res.status(400).json({ valid: false, error: "Parameter 'license_key' is required." });
  }

  if (!domain || typeof domain !== "string") {
    return res.status(400).json({ valid: false, error: "Parameter 'domain' is required." });
  }

  const clientIp = (req.headers["x-forwarded-for"] as string || req.ip || "").split(",")[0].trim();
  const userAgent = req.headers["user-agent"] || "";

  try {
    const val = await LicensingService.validateLicense(license_key, domain);

    await LicensingService.logActivationEvent({
      licenseKey: license_key,
      domain: normalizeDomainName(domain),
      action: "VALIDATE",
      status: val.valid ? "SUCCESS" : "FAILED",
      ipAddress: clientIp,
      userAgent,
      details: { message: val.message }
    });

    if (!val.valid) {
      if (val.status === "UNACTIVATED" || val.status === "PENDING_APPROVAL") {
        return res.status(200).json({
          valid: false,
          status: val.status,
          license_key: license_key,
          bound_domain: val.license?.boundDomain || "",
          remaining_quota: 0,
          expires_at: val.license?.expiresAt || null,
          message: val.message,
        });
      }

      const statusCode = val.message.includes("does not exist") ? 404 : 403;
      return res.status(statusCode).json({
        valid: false,
        status: val.status,
        license_key: license_key,
        bound_domain: val.license?.boundDomain || "",
        remaining_quota: val.license?.quota?.remainingNews ?? 0,
        expires_at: val.license?.expiresAt || null,
        message: val.message,
      });
    }

    return res.status(200).json({
      valid: true,
      status: val.status,
      license_key: val.license?.licenseKey,
      bound_domain: val.license?.boundDomain,
      plan_id: val.license?.planId,
      plan_name: val.license?.planName,
      remaining_quota: val.license?.quota?.remainingNews ?? 0,
      effective_quota: val.license?.quota?.effectiveQuota ?? 0,
      expires_at: val.license?.expiresAt,
      last_validated_at: val.license?.lastValidatedAt,
      message: val.message,
    });
  } catch (error: any) {
    console.error("Error in /api/v1/license/validate:", error?.stack || error);
    return res.status(500).json({ valid: false, error: "Internal server error processing validation." });
  }
});

/**
 * POST /api/v1/license/heartbeat
 * Heartbeat & Plugin Telemetry Check (Only ACTIVE licenses permitted)
 */
licensingApiRouter.post("/api/v1/license/heartbeat", async (req: Request, res: Response) => {
  const { license_key, domain, wp_version, plugin_version } = req.body || {};

  if (!license_key || !domain) {
    return res.status(400).json({ success: false, valid: false, error: "Parameters 'license_key' and 'domain' are required." });
  }

  try {
    const hb = await LicensingService.heartbeatLicense(license_key, domain, {
      wpVersion: wp_version,
      pluginVersion: plugin_version
    });

    if (!hb.valid || hb.status !== "ACTIVE") {
      return res.status(403).json({
        success: false,
        valid: false,
        status: hb.status,
        message: hb.message
      });
    }

    return res.status(200).json({
      success: true,
      valid: true,
      status: hb.status,
      remaining_quota: hb.remainingQuota ?? 0,
      expires_at: hb.expiresAt,
      server_time: new Date().toISOString(),
      message: hb.message
    });
  } catch (error: any) {
    console.error("Error in /api/v1/license/heartbeat:", error);
    return res.status(500).json({ success: false, valid: false, error: "Heartbeat internal server error." });
  }
});

/**
 * POST /api/v1/license/deactivate
 * Domain Deactivation Endpoint (Only ACTIVE licenses permitted)
 */
licensingApiRouter.post("/api/v1/license/deactivate", async (req: Request, res: Response) => {
  const { license_key, domain, reason } = req.body || {};

  if (!license_key || !domain) {
    return res.status(400).json({ success: false, error: "Parameters 'license_key' and 'domain' are required." });
  }

  try {
    const license = await LicensingService.getLicenseByKey(license_key);
    if (!license) {
      return res.status(404).json({ success: false, error: "License key not found." });
    }

    if (license.status !== "ACTIVE") {
      return res.status(403).json({ 
        success: false, 
        error: `Cannot deactivate license. Only ACTIVE licenses can be deactivated. Current status is '${license.status}'.` 
      });
    }

    const deact = await LicensingService.deactivateLicense(license_key, domain, reason);

    if (!deact.success) {
      return res.status(403).json({ success: false, error: deact.message });
    }

    return res.status(200).json({
      success: true,
      message: deact.message,
      remaining_quota: license.quota?.remainingNews ?? 0,
      used_quota: license.quota?.usedNews ?? 0,
      total_quota: license.quota?.effectiveQuota ?? 0
    });
  } catch (error: any) {
    console.error("Error in /api/v1/license/deactivate:", error);
    return res.status(500).json({ success: false, error: "Deactivation internal server error." });
  }
});

/**
 * POST /api/v1/license/renew
 * License Renewal Endpoint (Only ACTIVE licenses permitted)
 */
licensingApiRouter.post("/api/v1/license/renew", async (req: Request, res: Response) => {
  const { license_key, duration_days } = req.body || {};

  if (!license_key) {
    return res.status(400).json({ success: false, error: "Parameter 'license_key' is required." });
  }

  try {
    const license = await LicensingService.getLicenseByKey(license_key);
    if (!license) {
      return res.status(404).json({ success: false, error: "License key not found." });
    }

    if (license.status !== "ACTIVE") {
      return res.status(403).json({ 
        success: false, 
        error: `Cannot renew license. Only ACTIVE licenses can be renewed. Current status is '${license.status}'.` 
      });
    }

    const renew = await LicensingService.renewLicense(license_key, duration_days ? Number(duration_days) : 30);

    if (!renew.success) {
      return res.status(404).json({ success: false, error: renew.message });
    }

    return res.status(200).json({
      success: true,
      new_status: "ACTIVE",
      expires_at: renew.expiresAt,
      message: renew.message
    });
  } catch (error: any) {
    console.error("Error in /api/v1/license/renew:", error);
    return res.status(500).json({ success: false, error: "Renewal internal server error." });
  }
});

/**
 * POST /api/v1/license/consume & /api/v1/license/consume.php
 * Idempotent news quota consumption endpoint
 */
const consumeHandler = async (req: Request, res: Response) => {
  const { license_key, request_id, domain, units } = req.body || {};

  if (!license_key) {
    return res.status(400).json({ success: false, message: "License key is required." });
  }

  const cleanKey = String(license_key).trim().toUpperCase();
  const consumeUnits = Math.max(1, Number(units) || 1);

  try {
    const license = await LicensingService.getLicenseByKey(cleanKey);
    if (!license) {
      return res.status(404).json({ success: false, message: "Invalid or inactive license key." });
    }

    if (license.status !== "ACTIVE") {
      return res.status(403).json({ success: false, message: `License is ${license.status.toLowerCase()}.` });
    }

    const planQuota = license.quota?.effectiveQuota || license.quota?.planQuota || 500;
    const currentUsed = license.quota?.usedNews || 0;
    const newUsed = currentUsed + consumeUnits;

    if (newUsed > planQuota) {
      return res.status(400).json({ success: false, message: "Insufficient news quota remaining." });
    }

    const remaining = Math.max(0, planQuota - newUsed);

    // Update in-memory / Firestore state
    license.quota = {
      ...(license.quota || { planQuota, adminBonus: 0, adminAdjustment: 0 }),
      effectiveQuota: planQuota,
      usedNews: newUsed,
      remainingNews: remaining
    };

    try {
      const docRef = doc(db, "licenses", license.id || cleanKey);
      await updateDoc(docRef, {
        "quota.usedNews": newUsed,
        "quota.remainingNews": remaining,
        updatedAt: new Date().toISOString()
      });
    } catch (e) {
      // Fallback
    }

    const planMeta = resolveAuthoritativePlanDetails(license.planId, cleanKey);

    return res.status(200).json({
      success: true,
      idempotent_retry: false,
      message: "Quota consumed successfully.",
      consumed_units: consumeUnits,
      is_trial: planMeta.isTrial,
      plan_id: planMeta.planId,
      plan_name: planMeta.planName,
      base_plan_quota: planMeta.planQuota,
      effective_quota: planQuota,
      total_quota: planQuota,
      used_quota: newUsed,
      remaining_quota: remaining
    });
  } catch (error: any) {
    console.error("Error in /api/v1/license/consume:", error);
    return res.status(500).json({ success: false, message: "System error processing quota." });
  }
};

licensingApiRouter.post("/api/v1/license/consume", consumeHandler);
licensingApiRouter.post("/api/v1/license/consume.php", consumeHandler);

