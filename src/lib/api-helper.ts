/**
 * API Helper utility for WP NewsMaster 5
 * Implements strict response verification, content-type checks, 
 * and external API routing.
 */

// Production backend running on Cloud Run
const BACKEND_BASE_URL = "https://ais-pre-xtfcjofsbxglfzqeyabt2v-284245979662.asia-southeast1.run.app";

/**
 * Gets the correct API base URL based on the current context.
 * Prepend this to relative API endpoints when backend is hosted externally.
 */
export function getApiUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const hostname = window.location.hostname;
  
  // If running locally or already on the Cloud Run container domain, keep relative
  if (
    hostname === "localhost" || 
    hostname === "127.0.0.1" || 
    hostname.includes("run.app") || 
    hostname.includes("webcontainer")
  ) {
    return cleanPath;
  }
  
  // If running externally (e.g. Netlify), route to the active Cloud Run backend
  return `${BACKEND_BASE_URL}${cleanPath}`;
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
