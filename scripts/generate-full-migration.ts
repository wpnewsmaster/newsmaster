import { db, auth } from "../src/lib/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { collection, getDocs } from "firebase/firestore";

async function generateFullMigrationSql() {
  await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A").catch(() => {});
  
  const usersSnap = await getDocs(collection(db, "users"));
  const ordersSnap = await getDocs(collection(db, "orders"));
  const sitesSnap = await getDocs(collection(db, "license-sites"));

  console.log(`Found ${usersSnap.size} users, ${ordersSnap.size} orders, ${sitesSnap.size} sites.`);

  const userMap = new Map<string, { email: string; name: string; role: string; firebase_uid: string }>();
  const licenseMap = new Map<string, {
    key: string;
    email: string;
    planId: string;
    isTrial: number;
    quota: number;
    used: number;
    durationDays: number;
    expiresAt: string;
    status: string;
    boundDomain?: string;
    siteUrl?: string;
  }>();

  // 1. Process Users
  usersSnap.docs.forEach(d => {
    const data = d.data();
    const email = (data.email || `${d.id}@placeholder.com`).toLowerCase().trim();
    userMap.set(email, {
      email,
      name: data.name || data.username || data.displayName || "Customer",
      role: data.role === "admin" ? "admin" : "customer",
      firebase_uid: d.id
    });

    if (data.licenseKey) {
      const key = data.licenseKey.trim();
      const plan = (data.planId || "1mon").toLowerCase();
      const isTrial = (plan === "3day" || key.includes("3DAY")) ? 1 : 0;
      let quota = isTrial ? 30 : 500;
      if (plan === "3mon") quota = 2000;
      if (plan === "6mon") quota = 5000;
      if (plan === "1yer" || plan === "1year") quota = 12000;

      let duration = isTrial ? 3 : 30;
      if (plan === "3mon") duration = 90;
      if (plan === "6mon") duration = 180;
      if (plan === "1yer" || plan === "1year") duration = 365;

      licenseMap.set(key, {
        key,
        email,
        planId: isTrial ? "3day" : (plan === "1mon" ? "1month" : (plan === "3mon" ? "3month" : (plan === "6mon" ? "6month" : (plan === "1yer" ? "1year" : plan)))),
        isTrial,
        quota,
        used: data.usedNews || 0,
        durationDays: duration,
        expiresAt: data.licenseExpiry || new Date(Date.now() + duration * 86400000).toISOString(),
        status: data.premiumStatus === "active" ? "active" : "unactivated"
      });
    }
  });

  // 2. Process Orders
  ordersSnap.docs.forEach(d => {
    const data = d.data();
    const key = data.licenseKey ? data.licenseKey.trim() : "";
    if (!key) return;
    const email = (data.email || "").toLowerCase().trim();
    if (email && !userMap.has(email)) {
      userMap.set(email, {
        email,
        name: data.fullName || data.username || "Customer",
        role: "customer",
        firebase_uid: data.userId || ""
      });
    }

    const plan = (data.planId || "1mon").toLowerCase();
    const isTrial = (plan === "3day" || key.includes("3DAY")) ? 1 : 0;
    let quota = isTrial ? 30 : 500;
    if (plan === "3mon") quota = 2000;
    if (plan === "6mon") quota = 5000;
    if (plan === "1yer" || plan === "1year") quota = 12000;

    let duration = isTrial ? 3 : (data.durationDays || 30);
    if (plan === "3mon") duration = 90;
    if (plan === "6mon") duration = 180;
    if (plan === "1yer" || plan === "1year") duration = 365;

    const existing: {
      key: string;
      email: string;
      planId: string;
      isTrial: number;
      quota: number;
      used: number;
      durationDays: number;
      expiresAt: string;
      status: string;
      boundDomain?: string;
      siteUrl?: string;
    } = licenseMap.get(key) || {
      key,
      email: email || "customer@wpnewsmaster.com",
      planId: isTrial ? "3day" : (plan === "1mon" ? "1month" : (plan === "3mon" ? "3month" : (plan === "6mon" ? "6month" : (plan === "1yer" ? "1year" : plan)))),
      isTrial,
      quota,
      used: data.usedNews || 0,
      durationDays: duration,
      expiresAt: new Date(Date.now() + duration * 86400000).toISOString(),
      status: data.status === "approved" ? "active" : "unactivated"
    };

    if (data.domain) {
      existing.boundDomain = data.domain;
      existing.siteUrl = data.domain.startsWith("http") ? data.domain : `https://${data.domain}`;
      existing.status = "active";
    }

    licenseMap.set(key, existing);
  });

  // 3. Process Sites
  sitesSnap.docs.forEach(d => {
    const data = d.data();
    const key = data.licenseKey ? data.licenseKey.trim() : "";
    if (!key) return;
    if (licenseMap.has(key)) {
      const lic = licenseMap.get(key)!;
      if (data.requestedDomain || data.normalizedDomain || data.boundDomain) {
        lic.boundDomain = data.normalizedDomain || data.boundDomain || data.requestedDomain;
        lic.siteUrl = data.siteUrl || `https://${lic.boundDomain}`;
        lic.status = data.requestStatus === "APPROVED" || data.status === "ACTIVE" ? "active" : lic.status;
      }
    }
  });

  console.log("\n--- COMPILED MIGRATION ENTITIES ---");
  console.log(`Total Unique Users to Migrate: ${userMap.size}`);
  console.log(`Total Unique Licenses to Migrate: ${licenseMap.size}`);

  for (const [key, lic] of licenseMap.entries()) {
    console.log(`- License: ${key} | Plan: ${lic.planId} | Trial: ${lic.isTrial} | Quota: ${lic.quota} | User: ${lic.email} | Bound: ${lic.boundDomain || 'none'}`);
  }
}

generateFullMigrationSql().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
