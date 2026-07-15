import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { SimulatorService } from "./src/lib/simulator-service";
import { auth, db } from "./src/lib/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Authenticate server as admin to bypass client rules
  try {
    console.log("Authenticating server as admin...");
    await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
    console.log("Server authenticated as admin successfully!");
  } catch (authError: any) {
    console.error("Failed to authenticate server as admin:", authError.message);
  }

  app.use(express.json());

  // --- API ENDPOINTS ---

  // Legacy endpoint hit by existing plugin
  app.post("/api/license/increment-quota", async (req, res) => {
    const { license_key, domain } = req.body;
    try {
      const result = await SimulatorService.consumeNewsQuota(license_key, domain);
      res.json({ success: true, new_count: result.usedNews, remaining: result.remainingNews });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  });

  app.post("/api/license/activate", async (req, res) => {
    const { license_key, domain, plugin_version } = req.body;
    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
    console.log(`License Activation Attempt: Key=${license_key}, Domain=${domain}, Version=${plugin_version}, IP=${ip}`);
    try {
      const result = await SimulatorService.activateLicense(license_key, domain, plugin_version, ip as string);
      console.log(`Activation Result for ${license_key}:`, result.success ? "SUCCESS" : `FAILED: ${result.error}`);
      res.json(result);
    } catch (error: any) {
      console.error(`Activation Error:`, error);
      res.json({ success: false, error: error.message });
    }
  });

  app.post("/api/license/validate", async (req, res) => {
    const { license_key, domain, plugin_version } = req.body;
    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
    try {
      const result = await SimulatorService.validateLicense(license_key, domain, plugin_version, ip as string);
      res.json(result);
    } catch (error: any) {
      res.json({ success: false, error: error.message });
    }
  });

  // Legacy fallback
  app.post("/api/license/register-cron", async (req, res) => {
    const { license_key, domain, plugin_version } = req.body;
    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
    try {
      const result = await SimulatorService.activateLicense(license_key, domain, plugin_version || "legacy", ip as string);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  });

  app.post("/api/license/unregister-cron", async (req, res) => {
    const { license_key, domain } = req.body;
    try {
      console.log(`Unregistering cron for ${license_key} on ${domain}`);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  });

  // New Isolated API Endpoints
  app.post("/api/simulator/free-license", async (req, res) => {
    const { email, tier, license_key } = req.body;
    try {
      const { collection, addDoc, serverTimestamp } = await import("firebase/firestore");
      
      await addDoc(collection(db, "orders"), {
        email: email || "test-client@newsauto.com",
        planId: tier || "1mon",
        licenseKey: license_key,
        status: "approved",
        amount: 0,
        userId: "admin-generated-mock",
        invoiceNumber: `FREE-${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        timestamp: serverTimestamp()
      });
      
      res.json({ success: true, key: license_key });
    } catch (error: any) {
      console.error("Free license creation failed:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/license/quota", async (req, res) => {
    const { key } = req.query;
    if (!key) return res.status(400).json({ error: "License key required" });
    try {
      const quota = await SimulatorService.getNewsQuota(key as string);
      res.json(quota);
    } catch (error: any) {
      res.status(404).json({ error: error.message });
    }
  });

  app.post("/api/license/consume", async (req, res) => {
    const { license_key, domain } = req.body;
    try {
      const result = await SimulatorService.consumeNewsQuota(license_key, domain);
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  });

  app.post("/api/license/reset", async (req, res) => {
    const { license_key } = req.body;
    try {
      await SimulatorService.resetNewsQuota(license_key);
      res.json({ success: true, message: "Quota reset successful" });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  });

  app.post("/api/license/upgrade", async (req, res) => {
    const { license_key, planId } = req.body;
    try {
      await SimulatorService.upgradeNewsQuota(license_key, planId);
      res.json({ success: true, message: "Plan upgraded successful" });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  });

  // --- VITE MIDDLEWARE ---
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

startServer().catch(console.error);
