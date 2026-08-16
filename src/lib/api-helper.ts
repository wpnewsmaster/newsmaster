/**
 * API Helper utility for Wp NewsMaster 5
 * Implements strict response verification, content-type checks, 
 * and external API routing.
 */

/**
 * Gets the correct API base URL based on the current context.
 * For Netlify: If VITE_PRODUCTION_API_URL is set, it uses that.
 * Otherwise, it returns the relative path so Netlify's local proxy (/api/*) can handle it.
 */
export function getApiUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  
  if (typeof window === "undefined") {
    return cleanPath;
  }

  const hostname = window.location.hostname;
  const prodApiUrl = (import.meta as any).env.VITE_PRODUCTION_API_URL;

  // 1. If we have a dedicated production API URL set, use it.
  // We exclude AIS preview domains to allow local testing to continue using AIS backend.
  if (prodApiUrl && !hostname.includes("run.app") && !hostname.includes("webcontainer")) {
    return `${prodApiUrl.replace(/\/$/, "")}${cleanPath}`;
  }

  // 2. Default: Return relative path.
  // This allows the browser to hit /api/login on the SAME domain.
  // Netlify will then use its _redirects or netlify.toml to proxy this request to the backend.
  return cleanPath;
}

/**
 * Gets the administrative headers required for restricted API endpoints.
 * Pulls workspaceRole and workspaceToken from localStorage.
 */
export function getAdminHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  
  const role = localStorage.getItem("workspaceRole") || "";
  const token = localStorage.getItem("workspaceToken") || "";
  
  return {
    "x-sandbox-role": role,
    "x-sandbox-token": token,
    "x-workspace-role": role,
    "x-workspace-token": token
  };
}

/**
 * Safely parses response JSON after strictly validating response status
 * and verifying that the Content-Type header contains "application/json".
 * Prevents the "Unexpected token '<', '<!DOCTYPE...' is not valid JSON" parsing crash.
 */
export async function safeJson<T = any>(res: Response): Promise<T> {
  if (!res.ok) {
    let errText = "";
    try {
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        const errJson = await res.json();
        errText = errJson.error || errJson.message;
      } else {
        errText = await res.text();
      }
    } catch {
      errText = `HTTP status ${res.status}`;
    }
    throw new Error(errText || `Server returned error status ${res.status}`);
  }

  const contentType = res.headers.get("content-type");
  if (!contentType || !contentType.includes("application/json")) {
    throw new Error(
      "The server returned an HTML or non-JSON response instead of valid JSON. " +
      "This typically occurs when hitting a broken or misconfigured API endpoint " +
      "which triggers a 404 SPA fallback page."
    );
  }

  return res.json() as Promise<T>;
}

/**
 * Resilient Central Admin API Fetcher
 * Tries local proxy first, then seamlessly falls back to direct cPanel MySQL backend
 * with proper authorization headers and JSON validation.
 */
export async function fetchAdminLicensesApi<T = any>(
  options?: {
    method?: string;
    body?: any;
  }
): Promise<{ success: boolean; data?: T; error?: string }> {
  const method = options?.method || "GET";
  const adminSecret = "WPMS_ADMIN_SECRET_KEY_CHANGE_ME";

  let bodyPayload = options?.body;
  if (bodyPayload && typeof bodyPayload === "object") {
    bodyPayload = { ...bodyPayload, admin_secret: adminSecret, token: adminSecret };
  }
  const bodyString = bodyPayload ? JSON.stringify(bodyPayload) : undefined;

  const headers: Record<string, string> = {
    "Accept": "application/json",
    "Authorization": `Bearer ${adminSecret}`,
    "X-Admin-Key": adminSecret,
    ...getAdminHeaders()
  };
  if (method === "POST" || method === "PUT") {
    headers["Content-Type"] = "application/json";
  }

  const querySuffix = `?admin_secret=${encodeURIComponent(adminSecret)}&token=${encodeURIComponent(adminSecret)}`;

  // Attempt 1: Local / Netlify proxy endpoint
  try {
    const localRes = await fetch(`/api/admin/licenses${querySuffix}`, {
      method,
      headers,
      body: bodyString
    });

    const cType = localRes.headers.get("content-type") || "";
    if (localRes.ok && cType.includes("application/json")) {
      const data = await localRes.json();
      return { success: true, data };
    }
  } catch (err) {
    // Local fetch failed or was blocked, proceed to Attempt 2
  }

  // Attempt 2: Direct cPanel backend
  try {
    const directRes = await fetch(`https://chayanews.com/newsmaster/api/v1/admin/licenses.php${querySuffix}`, {
      method,
      headers,
      body: bodyString
    });

    const cType = directRes.headers.get("content-type") || "";
    if (cType.includes("application/json")) {
      const data = await directRes.json();
      if (directRes.ok && data.success !== false) {
        return { success: true, data };
      }
      return { success: false, error: data.message || data.error || `Server status ${directRes.status}` };
    }
  } catch (err: any) {
    return { success: false, error: err?.message || "Direct backend connection failed" };
  }

  return { success: false, error: "Admin licenses API endpoint unreachable" };
}
