/**
 * API Helper utility for WP NewsMaster 5
 * Implements strict response verification, content-type checks, 
 * and external API routing.
 */

// Production backend fallback URLs
const DEV_BACKEND_URL = "https://ais-dev-xtfcjofsbxglfzqeyabt2v-284245979662.asia-southeast1.run.app";
const PRE_BACKEND_URL = "https://ais-pre-xtfcjofsbxglfzqeyabt2v-284245979662.asia-southeast1.run.app";

/**
 * Gets the correct API base URL based on the current context.
 * Prepend this to relative API endpoints when backend is hosted externally.
 */
export function getApiUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  
  if (typeof window === "undefined") {
    return cleanPath;
  }

  // Extract origin from window.location.href if origin is null or invalid
  try {
    const parsed = new URL(window.location.href);
    if (parsed.origin && parsed.origin !== "null") {
      return `${parsed.origin}${cleanPath}`;
    }
  } catch (e) {
    // Fallback to manual parsing if URL constructor isn't supported or fails
  }

  const origin = window.location.origin;
  const hostname = window.location.hostname;

  // If window has a valid, non-null origin, use it directly (e.g. within same container)
  if (origin && origin !== "null" && (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.includes("run.app") ||
    hostname.includes("webcontainer")
  )) {
    return `${origin}${cleanPath}`;
  }

  // If running inside a sandboxed iframe with null origin, check window location URL
  const href = window.location.href || "";
  const isDev = href.includes("-dev-");
  const fallbackUrl = isDev ? DEV_BACKEND_URL : PRE_BACKEND_URL;

  return `${fallbackUrl}${cleanPath}`;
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
