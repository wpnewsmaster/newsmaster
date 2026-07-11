import { initializeApp, getApps } from "firebase/app";
import { 
  getFirestore, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  query, 
  where, 
  limit, 
  getDocs, 
  runTransaction 
} from "firebase/firestore";
import md5 from "md5";

// Config for Web Client SDK
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const webApp = !getApps().length ? initializeApp(firebaseConfig) : getApps()[0];
const webDb = getFirestore(webApp, "ai-studio-remixremixremixw-69fd81d1-4d81-42da-af41-88a9fb01c05f");

function normalizeDomain(input) {
  if (!input) return "unknown";
  let domain = input.toLowerCase().trim();
  domain = domain.replace(/^(https?:\/\/)/, "");
  domain = domain.replace(/^www\./, "");
  domain = domain.split("/")[0]; // Remove path
  domain = domain.split(":")[0]; // Remove port
  return domain;
}

function verifyLicenseChecksum(key) {
  if (!key) return false;
  const parts = key.split("-");
  if (parts.length !== 5 || parts[0] !== "WPMS") return false;
  
  const block1 = parts[1];
  const block2 = parts[2];
  const block3 = parts[3];
  const block4 = parts[4];
  
  const salt = "WPMS_SEC_SALT_2026";
  const stringToHash = block1 + block2 + block3 + salt;
  
  const hash = md5(stringToHash);
  const expectedChecksum = hash.substring(0, 4).toUpperCase();
  
  return block4 === expectedChecksum;
}

export async function handler(event, context) {
  // Normalize path to always start with /api
  let path = event.path;
  if (path.includes(".netlify/functions/api")) {
    path = path.substring(path.indexOf(".netlify/functions/api") + 22);
    if (!path.startsWith("/")) path = "/" + path;
    path = "/api" + path;
  }
  // Trim trailing slash for path matching
  if (path.length > 1 && path.endsWith("/")) {
    path = path.slice(0, -1);
  }

  const method = event.httpMethod;

  // Set CORS headers
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Content-Type": "application/json"
  };

  if (method === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  try {
    // 1. GET /api/health
    if (path === "/api/health" && method === "GET") {
      return { statusCode: 200, headers, body: JSON.stringify({ status: "ok" }) };
    }

    // Redirect to static ZIP for central export-zip requests
    if (path === "/api/export-zip" && method === "GET") {
      return {
        statusCode: 302,
        headers: {
          "Location": "/wp-newsmaster.zip"
        },
        body: ""
      };
    }

    // Parse body for POST requests
    let body = {};
    if (method === "POST" && event.body) {
      try {
        body = JSON.parse(event.body);
      } catch (e) {
        return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: "Invalid JSON in request body." }) };
      }
    }

    // 2. POST /api/simulator/activate-license
    if (path === "/api/simulator/activate-license" && method === "POST") {
      const { license_key, license_email, domain, site_url, installation_id } = body;
      
      if (!license_key) {
        return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: "License key is required." }) };
      }

      if (!verifyLicenseChecksum(license_key)) {
        return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: "Invalid license key format." }) };
      }

      const targetDomain = normalizeDomain(domain);

      const result = await runTransaction(webDb, async (transaction) => {
        const licenseRef = doc(webDb, "licenses", license_key);
        const licenseSnap = await transaction.get(licenseRef);

        if (!licenseSnap.exists()) {
          // First time activation. Verify against approved orders.
          const ordersRef = collection(webDb, "orders");
          const q = query(ordersRef, where("licenseKey", "==", license_key), where("status", "==", "approved"), limit(1));
          const ordersSnap = await getDocs(q);
          
          if (ordersSnap.empty) {
            throw new Error("Invalid or unapproved license key.");
          }
          
          const orderData = ordersSnap.docs[0].data();
          const planName = orderData.planName || "Premium";
          const expiry = orderData.licenseExpiry || "Never Expires";

          const newLicense = {
            licenseKey: license_key,
            plan: planName,
            status: "active",
            boundDomain: targetDomain,
            siteUrl: site_url || "",
            activatedAt: new Date().toISOString(),
            installationId: installation_id || `inst-${Math.random().toString(36).substring(2, 11)}`,
            lastSeen: new Date().toISOString(),
            expiresAt: expiry,
            email: license_email || orderData.email || "",
            createdAt: new Date().toISOString()
          };

          transaction.set(licenseRef, newLicense);
          
          return {
            success: true,
            settings: {
              license_key,
              license_status: "active",
              license_type: planName,
              license_email: newLicense.email,
              license_expiry: expiry,
              publish_limit: 999999,
              published_count: 0
            }
          };
        }

        const licenseData = licenseSnap.data();
        if (licenseData.status === "active") {
          if (normalizeDomain(licenseData.boundDomain) === targetDomain) {
            transaction.update(licenseRef, {
              lastSeen: new Date().toISOString(),
              siteUrl: site_url || licenseData.siteUrl,
              installationId: installation_id || licenseData.installationId
            });

            return {
              success: true,
              settings: {
                license_key,
                license_status: "active",
                license_type: licenseData.plan,
                license_email: licenseData.email,
                license_expiry: licenseData.expiresAt,
                publish_limit: 999999,
                published_count: 0
              }
            };
          } else {
            throw new Error(`This license is already activated on another website (${licenseData.boundDomain}). Please deactivate it from the previous website before using it on a new domain.`);
          }
        } else {
          transaction.update(licenseRef, {
            status: "active",
            boundDomain: targetDomain,
            siteUrl: site_url || "",
            activatedAt: new Date().toISOString(),
            installationId: installation_id || licenseData.installationId,
            lastSeen: new Date().toISOString()
          });

          return {
            success: true,
            settings: {
              license_key,
              license_status: "active",
              license_type: licenseData.plan,
              license_email: licenseData.email,
              license_expiry: licenseData.expiresAt,
              publish_limit: 999999,
              published_count: 0
            }
          };
        }
      });

      return { statusCode: 200, headers, body: JSON.stringify(result) };
    }

    // 3. POST /api/simulator/deactivate-license
    if (path === "/api/simulator/deactivate-license" && method === "POST") {
      const { license_key, domain } = body;
      if (!license_key) {
        return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: "License key is required for deactivation." }) };
      }

      const currentDomain = normalizeDomain(domain);

      const result = await runTransaction(webDb, async (transaction) => {
        const licenseRef = doc(webDb, "licenses", license_key);
        const licenseSnap = await transaction.get(licenseRef);

        if (!licenseSnap.exists()) {
          throw new Error("License record not found.");
        }

        const licenseData = licenseSnap.data();
        if (licenseData.status !== "active") {
          return { success: true, message: "License is already inactive." };
        }

        const storedBoundDomain = normalizeDomain(licenseData.boundDomain || "");
        if (storedBoundDomain !== currentDomain) {
          throw new Error(`Domain mismatch. License is bound to '${licenseData.boundDomain}'. Attempted deactivation from domain '${domain}'.`);
        }

        transaction.update(licenseRef, {
          status: "inactive",
          boundDomain: null,
          deactivatedAt: new Date().toISOString()
        });

        return { success: true, message: "License deactivated successfully." };
      });

      return { statusCode: 200, headers, body: JSON.stringify(result) };
    }

    // 4. POST /api/simulator/increment-quota
    if (path === "/api/simulator/increment-quota" && method === "POST") {
      const { license_key, domain } = body;
      const currentDomain = normalizeDomain(domain);

      const result = await runTransaction(webDb, async (transaction) => {
        const licenseRef = doc(webDb, "licenses", license_key);
        const licenseSnap = await transaction.get(licenseRef);

        if (!licenseSnap.exists()) throw new Error("License not found.");
        const data = licenseSnap.data();
        if (!data || data.status !== "active") throw new Error("License not active.");
        if (normalizeDomain(data.boundDomain) !== currentDomain) throw new Error("Domain mismatch.");

        const newCount = (data.publishedCount || 0) + 1;
        transaction.update(licenseRef, { publishedCount: newCount });
        return { success: true, published_count: newCount };
      });

      return { statusCode: 200, headers, body: JSON.stringify(result) };
    }

    // 5. POST /api/license/heartbeat
    if (path === "/api/license/heartbeat" && method === "POST") {
      const { license_key } = body;
      if (!license_key) {
        return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: "License key is required." }) };
      }

      const licenseRef = doc(webDb, "licenses", license_key);
      const licenseSnap = await getDoc(licenseRef);
      if (licenseSnap.exists()) {
        return { statusCode: 200, headers, body: JSON.stringify({ success: true, status: licenseSnap.data()?.status || "inactive" }) };
      }
      
      const ordersRef = collection(webDb, "orders");
      const q = query(ordersRef, where("licenseKey", "==", license_key), where("status", "==", "approved"), limit(1));
      const ordersSnap = await getDocs(q);
      if (!ordersSnap.empty) {
        return { statusCode: 200, headers, body: JSON.stringify({ success: true, status: "approved" }) };
      }
      return { statusCode: 200, headers, body: JSON.stringify({ success: false, status: "not_found" }) };
    }

    // 6. POST /api/simulator/free-license
    if (path === "/api/simulator/free-license" && method === "POST") {
      const { license_key, email, tier } = body;
      if (!license_key || !email) {
        return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: "License key and email are required." }) };
      }

      let planName = "Premium Plan";
      let licenseExpiry = "Never Expires";
      const now = new Date();

      if (tier === "lifetime" || tier === "LIFE") {
        planName = "Lifetime Elite Agency (Premium Membership)";
        licenseExpiry = "Lifetime License (Never Expires)";
      } else if (tier === "3day" || tier === "3DAY") {
        planName = "3-Day Trial License";
        const exp = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
        licenseExpiry = exp.toISOString();
      } else if (tier === "1mon" || tier === "1MON") {
        planName = "1 Month Premium Plan";
        const exp = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        licenseExpiry = exp.toISOString();
      } else if (tier === "3mon" || tier === "3MON") {
        planName = "3 Months Premium Plan";
        const exp = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
        licenseExpiry = exp.toISOString();
      } else if (tier === "6mon" || tier === "6MON") {
        planName = "6 Months Premium Plan";
        const exp = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000);
        licenseExpiry = exp.toISOString();
      } else if (tier === "1yer" || tier === "1YER") {
        planName = "Pro Yearly Plan (1 Year)";
        const exp = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
        licenseExpiry = exp.toISOString();
      } else if (tier === "3yer" || tier === "3YER") {
        planName = "Pro 3 Years Plan (3 Years)";
        const exp = new Date(now.getTime() + 3 * 365 * 24 * 60 * 60 * 1000);
        licenseExpiry = exp.toISOString();
      }

      const orderRef = doc(collection(webDb, "orders"));
      const orderData = {
        licenseKey: license_key,
        status: "approved",
        email: email,
        planName: planName,
        licenseExpiry: licenseExpiry,
        invoiceNumber: "INV-" + Math.floor(100000 + Math.random() * 900000),
        amount: "$0.00",
        createdAt: now.toISOString(),
        updatedAt: now.toISOString()
      };

      await setDoc(orderRef, orderData);
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, key: license_key }) };
    }

    return { statusCode: 404, headers, body: JSON.stringify({ error: `Endpoint not found: ${path} [${method}]` }) };
  } catch (error) {
    return { statusCode: 400, headers, body: JSON.stringify({ success: false, error: error.message || error.toString() }) };
  }
}
