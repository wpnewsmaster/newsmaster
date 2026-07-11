import express from "express";
import path from "path";
import cors from "cors";
import dotenv from "dotenv";
import md5 from "md5";
import { createServer as createViteServer } from "vite";
import { initializeApp as initWeb, getApps as getWebApps } from "firebase/app";
import { 
  getFirestore as getWebFirestore, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  query, 
  where, 
  limit, 
  getDocs, 
  runTransaction as runWebTransaction,
  serverTimestamp
} from "firebase/firestore";

dotenv.config();

// Config for Web Client SDK
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const webApp = !getWebApps().length ? initWeb(firebaseConfig) : getWebApps()[0];
const webDb = getWebFirestore(webApp, "ai-studio-remixremixremixw-69fd81d1-4d81-42da-af41-88a9fb01c05f");

const FieldValue = {
  serverTimestamp() {
    return serverTimestamp();
  }
};

const db = {
  collection(colName: string) {
    return {
      doc(docId?: string) {
        const actualDocId = docId || doc(collection(webDb, colName)).id;
        return {
          colName,
          docId: actualDocId,
          id: actualDocId,
          async get() {
            const snap = await getDoc(doc(webDb, colName, actualDocId));
            return {
              exists: snap.exists(),
              data: () => snap.data()
            };
          },
          async set(data: any) {
            await setDoc(doc(webDb, colName, actualDocId), data);
          },
          async update(data: any) {
            await updateDoc(doc(webDb, colName, actualDocId), data);
          }
        };
      },
      where(field: string, op: string, value: any) {
        const constraints: any[] = [where(field, op as any, value)];
        return {
          where(field2: string, op2: string, value2: any) {
            constraints.push(where(field2, op2 as any, value2));
            return this;
          },
          limit(n: number) {
            constraints.push(limit(n));
            return this;
          },
          async get() {
            const q = query(collection(webDb, colName), ...constraints);
            const snap = await getDocs(q);
            return {
              empty: snap.empty,
              docs: snap.docs.map(d => ({
                id: d.id,
                data: () => d.data()
              }))
            };
          }
        };
      }
    };
  },
  async runTransaction(cb: (transaction: any) => Promise<any>) {
    return await runWebTransaction(webDb, async (webTx) => {
      const wrappedTx = {
        async get(refObj: any) {
          const docRef = doc(webDb, refObj.colName, refObj.docId);
          const snap = await webTx.get(docRef);
          return {
            exists: snap.exists(),
            data: () => snap.data()
          };
        },
        set(refObj: any, data: any) {
          const docRef = doc(webDb, refObj.colName, refObj.docId);
          webTx.set(docRef, data);
        },
        update(refObj: any, data: any) {
          const docRef = doc(webDb, refObj.colName, refObj.docId);
          webTx.update(docRef, data);
        },
        delete(refObj: any) {
          const docRef = doc(webDb, refObj.colName, refObj.docId);
          webTx.delete(docRef);
        }
      };
      return await cb(wrappedTx);
    });
  }
};

/**
 * Normalizes a domain by removing protocols, www, and trailing slashes.
 */
function normalizeDomain(input: string): string {
  if (!input) return "unknown";
  let domain = input.toLowerCase().trim();
  domain = domain.replace(/^(https?:\/\/)/, "");
  domain = domain.replace(/^www\./, "");
  domain = domain.split("/")[0]; // Remove path
  domain = domain.split(":")[0]; // Remove port
  return domain;
}

/**
 * Verifies if a license key is in the correct format and has a valid checksum.
 */
function verifyLicenseChecksum(key: string): boolean {
  if (!key) return false;
  const parts = key.split("-");
  if (parts.length !== 5 || parts[0] !== "WPMS") return false;
  
  const block1 = parts[1];
  const block2 = parts[2];
  const block3 = parts[3];
  const block4 = parts[4];
  
  const salt = "WPMS_SEC_SALT_2026";
  const stringToHash = block1 + block2 + block3 + salt;
  
  // Use official md5 library
  const hash = md5(stringToHash);
  const expectedChecksum = hash.substring(0, 4).toUpperCase();
  
  return block4 === expectedChecksum;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // API Routes
  
  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // 1. Firestore runTransaction() for Atomic Activation
  // 10. Transaction prevents simultaneous activation
  app.post("/api/simulator/activate-license", async (req, res) => {
    const { license_key, license_email, domain, site_url, installation_id } = req.body;
    
    if (!license_key) {
      return res.status(400).json({ success: false, error: "License key is required." });
    }

    if (!verifyLicenseChecksum(license_key)) {
      return res.status(400).json({ success: false, error: "Invalid license key format." });
    }

    // 2. Domain normalization logic
    const targetDomain = normalizeDomain(domain || req.hostname);

    try {
      const result = await db.runTransaction(async (transaction) => {
        const licenseRef = db.collection("licenses").doc(license_key);
        const licenseSnap = await transaction.get(licenseRef);

        if (!licenseSnap.exists) {
          // First time activation. Verify against approved orders.
          const ordersSnap = await db.collection("orders")
            .where("licenseKey", "==", license_key)
            .where("status", "==", "approved")
            .limit(1)
            .get();
          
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
            createdAt: FieldValue.serverTimestamp()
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
        if (!licenseData) throw new Error("License data corrupted.");

        // 3. Domain comparison logic
        if (licenseData.status === "active") {
          if (normalizeDomain(licenseData.boundDomain) === targetDomain) {
            // Same domain - Successful reactivation (supports reinstalls/updates)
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
            // Different domain - REJECT with required error message
            throw new Error(`This license is already activated on another website (${licenseData.boundDomain}). Please deactivate it from the previous website before using it on a new domain.`);
          }
        } else {
          // Inactive - Re-bind to current domain (License Transfer)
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

      res.json(result);
    } catch (err: any) {
      console.error("License activation failed:", err.message);
      res.status(400).json({ success: false, error: err.message });
    }
  });

  app.post("/api/simulator/free-license", async (req, res) => {
    const { license_key, email, tier } = req.body;
    console.log(`[FREE LICENSE] Received request to save key: ${license_key}, email: ${email}, tier: ${tier}`);

    if (!license_key || !email) {
      return res.status(400).json({ success: false, error: "License key and email are required." });
    }

    try {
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

      const orderRef = db.collection("orders").doc();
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

      await orderRef.set(orderData);
      console.log(`[FREE LICENSE] Successfully created approved order in 'orders' for ${license_key}`);
      
      res.json({ success: true, key: license_key });
    } catch (err: any) {
      console.error("[FREE LICENSE] Failed to save license:", err.message);
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.post("/api/license/heartbeat", async (req, res) => {
    const { license_key } = req.body;
    if (!license_key) {
      return res.status(400).json({ success: false, error: "License key is required." });
    }
    try {
      const licenseRef = db.collection("licenses").doc(license_key);
      const licenseSnap = await licenseRef.get();
      if (licenseSnap.exists) {
        return res.json({ success: true, status: licenseSnap.data()?.status || "inactive" });
      }
      
      const ordersSnap = await db.collection("orders")
        .where("licenseKey", "==", license_key)
        .where("status", "==", "approved")
        .limit(1)
        .get();
      if (!ordersSnap.empty) {
        return res.json({ success: true, status: "approved" });
      }
      return res.json({ success: false, status: "not_found" });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  app.get("/api/export-zip", (req, res) => {
    const zipPath = path.join(process.cwd(), "wp-newsmaster.zip");
    res.download(zipPath, "wp-newsmaster.zip", (err) => {
      if (err) {
        console.error("Failed to download zip:", err);
        res.status(500).json({ success: false, error: "Plugin ZIP archive not found or could not be sent." });
      }
    });
  });

  // 5. Deactivate endpoint security validation
  app.post("/api/simulator/deactivate-license", async (req, res) => {
    const { license_key, domain } = req.body;
    console.log(`[DEACTIVATE] Received request for key: ${license_key}, domain: ${domain}`);

    if (!license_key) {
      console.log("[DEACTIVATE] Missing license key.");
      return res.status(400).json({ success: false, error: "License key is required for deactivation." });
    }

    const currentDomain = normalizeDomain(domain || req.hostname);
    console.log(`[DEACTIVATE] Normalized request domain: ${currentDomain}`);

    try {
      const result = await db.runTransaction(async (transaction) => {
        const licenseRef = db.collection("licenses").doc(license_key);
        const licenseSnap = await transaction.get(licenseRef);

        if (!licenseSnap.exists) {
          console.error(`[DEACTIVATE] License ${license_key} NOT FOUND in Firestore.`);
          throw new Error("License record not found.");
        }

        const licenseData = licenseSnap.data();
        if (!licenseData) throw new Error("License data corrupted.");
        
        console.log(`[DEACTIVATE] DB license status: ${licenseData.status}, boundDomain: ${licenseData.boundDomain}`);

        if (licenseData.status !== "active") {
          console.log("[DEACTIVATE] License is already inactive in DB.");
          return { success: true, message: "License is already inactive." };
        }

        const storedBoundDomain = normalizeDomain(licenseData.boundDomain || "");
        console.log(`[DEACTIVATE] COMPARING: Stored Normalized='${storedBoundDomain}' vs Current Normalized='${currentDomain}'`);

        // Security check: Only the bound domain can deactivate itself
        if (storedBoundDomain !== currentDomain) {
          const errMsg = `Domain mismatch. License is bound to '${licenseData.boundDomain}' (norm: '${storedBoundDomain}'). Attempted deactivation from domain '${domain}' (norm: '${currentDomain}').`;
          console.error(`[DEACTIVATE] ${errMsg}`);
          throw new Error(errMsg);
        }

        transaction.update(licenseRef, {
          status: "inactive",
          boundDomain: null,
          deactivatedAt: new Date().toISOString()
        });

        console.log("[DEACTIVATE] Successfully updated Firestore status to inactive.");
        return {
          success: true,
          message: "License deactivated successfully."
        };
      });

      res.json(result);
    } catch (err: any) {
      const errMsg = err?.message || (err && typeof err.toString === "function" ? err.toString() : "An unexpected error occurred during deactivation.");
      res.status(400).json({ success: false, error: errMsg });
    }
  });

  // 11. Atomic Quota Increment
  app.post("/api/simulator/increment-quota", async (req, res) => {
    const { license_key, domain } = req.body;
    const currentDomain = normalizeDomain(domain || req.hostname);

    try {
      const result = await db.runTransaction(async (transaction) => {
        const licenseRef = db.collection("licenses").doc(license_key);
        const licenseSnap = await transaction.get(licenseRef);

        if (!licenseSnap.exists) throw new Error("License not found.");
        const data = licenseSnap.data();
        if (!data || data.status !== "active") throw new Error("License not active.");
        if (normalizeDomain(data.boundDomain) !== currentDomain) throw new Error("Domain mismatch.");

        const newCount = (data.publishedCount || 0) + 1;
        transaction.update(licenseRef, { publishedCount: newCount });
        return { success: true, published_count: newCount };
      });
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message });
    }
  });

  // Vite Middleware for Development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
