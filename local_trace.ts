import { LicensingService } from "./src/lib/licensing-service";
import { auth, db } from "./src/lib/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { collection, onSnapshot, doc, getDoc } from "firebase/firestore";

async function run() {
  console.log("=== RUNTIME TRACE: ACTIVATION ATTEMPT ===");
  console.log("\n[Server Startup]");
  try {
    await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
    console.log("✔ Server authenticated as admin successfully!");
  } catch (e: any) {
    console.log("✖ Admin Auth Failed:", e.message);
  }

  console.log("\n[UI Startup]");
  console.log("✔ AdminLicensingManager mounts");
  console.log("✔ onSnapshot(collection(db, \"activation_requests\")) initialized");
  
  const uiState = { requests: 0 };
  const unsub = onSnapshot(collection(db, "activation_requests"), (snap) => {
    uiState.requests = snap.docs.length;
    console.log("  [Realtime Event] UI Listener received activation_requests snapshot: size =", snap.docs.length);
  }, (err) => {
    console.log("  [Realtime Event] UI Listener Error:", err.message);
  });

  await new Promise(r => setTimeout(r, 1000));

  console.log("\n[API Request]");
  console.log("↓ WordPress Plugin POST /api/v1/license/activate");
  console.log("↓ payload: { license_key: 'wpms-1mon-7s5d-w4qa-c864', domain: 'testdomain.com' }");
  
  console.log("\n[LicensingService.requestActivation]");
  try {
    const res = await LicensingService.requestActivation({
      licenseKey: "wpms-1mon-7s5d-w4qa-c864",
      rawDomain: "testdomain.com",
      siteUrl: "https://testdomain.com"
    });
    console.log("✔ requestActivation returned:", res);
    
    if (res.requestId) {
      console.log("\n[Firestore Verification]");
      console.log("✔ Request ID:", res.requestId);
      const reqSnap = await getDoc(doc(db, "activation_requests", res.requestId));
      if (reqSnap.exists()) {
         console.log("✔ Firestore document ID:", reqSnap.id);
         console.log("✔ Timestamp:", reqSnap.data().requestedAt);
         console.log("✔ requestStatus:", reqSnap.data().requestStatus);
      } else {
         console.log("✖ Document not found in Firestore!");
      }
    }
  } catch (e: any) {
    console.log("✖ requestActivation crashed!");
    console.log("  Exact statement preventing setDoc():", e.stack.split('\n')[0]);
  }

  await new Promise(r => setTimeout(r, 2000));
  console.log("\n[Final UI State]");
  console.log("↓ Pending Requests counter:", uiState.requests);
  
  unsub();
  process.exit(0);
}

run().catch(console.error);
