import { doc, getDoc, collection, getDocs, query, where, setDoc, addDoc, serverTimestamp } from "firebase/firestore";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "./src/lib/firebase";
import { normalizeDomainName } from "./src/lib/licensing-service";

async function run() {
  console.log("=== FORENSIC LINE-BY-LINE TRACE OF ACTIVATION REQUEST ===");
  try {
    console.log("Authenticating server as admin...");
    await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
    console.log("Authenticated successfully.");

    const testKey = "WPMS-1MON-7S5D-W4QA-C864";
    const cleanKey = testKey.trim();
    const rawDomain = "localhost";
    const normDomain = normalizeDomainName(rawDomain);

    // STEP 1: getDoc(doc(db, "licenses", cleanKey))
    try {
      console.log(`\n[STEP 1] Fetching license doc directly from "/licenses/${cleanKey}"...`);
      const docRef = doc(db, "licenses", cleanKey);
      const snap = await getDoc(docRef);
      console.log(`[STEP 1 RESULT] Success! Exists: ${snap.exists()}`);
      if (snap.exists()) {
        console.log("License Data:", snap.data());
      }
    } catch (err: any) {
      console.error("[STEP 1 FAILED]:", err.message || err);
    }

    // STEP 2: getDocs(query(collection(db, "licenses"), where("licenseKey", "==", cleanKey)))
    try {
      console.log(`\n[STEP 2] Querying licenses by field "licenseKey" === "${cleanKey}"...`);
      const qLic = query(collection(db, "licenses"), where("licenseKey", "==", cleanKey));
      const snapLic = await getDocs(qLic);
      console.log(`[STEP 2 RESULT] Success! Found ${snapLic.size} documents.`);
    } catch (err: any) {
      console.error("[STEP 2 FAILED]:", err.message || err);
    }

    // STEP 3: getDocs(query(collection(db, "orders"), where("licenseKey", "==", cleanKey)))
    try {
      console.log(`\n[STEP 3] Querying orders by field "licenseKey" === "${cleanKey}"...`);
      const qOrder = query(collection(db, "orders"), where("licenseKey", "==", cleanKey));
      const snapOrder = await getDocs(qOrder);
      console.log(`[STEP 3 RESULT] Success! Found ${snapOrder.size} documents.`);
      if (!snapOrder.empty) {
        console.log("Order Data:", snapOrder.docs[0].data());
      }
    } catch (err: any) {
      console.error("[STEP 3 FAILED]:", err.message || err);
    }

    // STEP 4: Querying activation_requests for duplicates
    try {
      console.log(`\n[STEP 4] Querying activation_requests for duplicates...`);
      const pendingRequestsQ = query(
        collection(db, "activation_requests"),
        where("licenseKey", "==", cleanKey),
        where("requestStatus", "==", "PENDING_APPROVAL")
      );
      const pendingSnap = await getDocs(pendingRequestsQ);
      console.log(`[STEP 4 RESULT] Success! Found ${pendingSnap.size} documents.`);
    } catch (err: any) {
      console.error("[STEP 4 FAILED]:", err.message || err);
    }

    // STEP 5: Writing activation request using setDoc
    const requestId = `req_trace_${Date.now()}`;
    const requestData = {
      requestId,
      licenseKey: cleanKey,
      orderId: "14xgPJ5eMEIUZoinkHoX",
      userId: "trace-user-id",
      customerEmail: "chayanews24@gmail.com",
      requestedDomain: rawDomain,
      normalizedDomain: normDomain,
      requestStatus: "PENDING_APPROVAL",
      requestedAt: new Date().toISOString(),
      ipAddress: "127.0.0.1",
      pluginVersion: "2.0.20",
      wordpressVersion: "6.5",
      siteUrl: "http://localhost"
    };

    try {
      console.log(`\n[STEP 5] Attempting to setDoc in "/activation_requests/${requestId}"...`);
      const reqRef = doc(db, "activation_requests", requestId);
      await setDoc(reqRef, requestData);
      console.log(`[STEP 5 RESULT] Success! Document set successfully.`);
    } catch (err: any) {
      console.error("[STEP 5 FAILED]:", err.message || err);
    }

    // STEP 6: Writing log using addDoc
    const logData = {
      licenseKey: cleanKey,
      domain: normDomain,
      action: "ACTIVATE",
      status: "SUCCESS",
      ipAddress: "127.0.0.1",
      details: { message: "Trace test log" },
      timestamp: new Date().toISOString(),
      createdAt: serverTimestamp()
    };

    try {
      console.log(`\n[STEP 6] Attempting to addDoc in "activation_logs"...`);
      const logsRef = collection(db, "activation_logs");
      await addDoc(logsRef, logData);
      console.log(`[STEP 6 RESULT] Success! Document added successfully.`);
    } catch (err: any) {
      console.error("[STEP 6 FAILED]:", err.message || err);
    }

    process.exit(0);
  } catch (error: any) {
    console.error("GLOBAL TRACE EXCEPTION:", error);
    process.exit(1);
  }
}

run();
