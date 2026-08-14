import { db, auth } from "./src/lib/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { LicensingService } from "./src/lib/licensing-service";
import { doc, getDoc } from "firebase/firestore";

async function run() {
  await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
  
  const licenseKey = "WPMS-1MON-7S5D-W4QA-C864";
  const submittedKey = licenseKey.toLowerCase();
  
  console.log("=== RUNTIME PROOF ===");
  console.log("Stored key:", licenseKey);
  console.log("Search key:", submittedKey);
  console.log("Normalized search key:", submittedKey.trim().toUpperCase());
  
  const license = await LicensingService.getLicenseByKey(submittedKey);
  console.log("\ngetLicenseByKey() returned entitlement:", license ? license.id : "null");
  
  console.log("\nCalling requestActivation()...");
  try {
    const res = await LicensingService.requestActivation({
      licenseKey: submittedKey,
      rawDomain: "testdomain.com"
    });
    console.log("requestActivation response:", res);
    
    if (res.requestId) {
       console.log("activation_requests is created with ID:", res.requestId);
       console.log("Calling approveActivationRequest()...");
       const approveRes = await LicensingService.approveActivationRequest(res.requestId, "audit_admin");
       console.log("approveActivationRequest response:", approveRes);
    }
  } catch (e: any) {
    console.log("requestActivation failed with:", e.message);
  }
}

run().catch(console.error);
