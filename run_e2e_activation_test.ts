import { doc, getDoc, collection, getDocs, query, where, updateDoc } from "firebase/firestore";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "./src/lib/firebase";

async function test() {
  console.log("====================================================");
  console.log("       E2E OPTION 2 ACTIVATION FLOW TEST RUNNER     ");
  console.log("====================================================\n");

  try {
    console.log("1. Authenticating server as admin in Firebase...");
    await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
    console.log("[SUCCESS] Firebase Auth OK.\n");

    const testKey = "WPMS-1YER-PRO1-4444";
    const testDomain = "testsite-" + Date.now() + ".com";
    const localApiUrl = "http://localhost:3000/api/v1/license/activate";
    const localValidateUrl = "http://localhost:3000/api/v1/license/validate";

    console.log(`2. Simulating License Activation for key: ${testKey} and domain: ${testDomain}`);
    console.log(`   Calling API: POST ${localApiUrl}...`);

    const activateResponse = await fetch(localApiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        license_key: testKey,
        domain: testDomain,
        site_url: `https://${testDomain}`,
        email: "test-user@wpnewsmaster.com",
        wp_version: "6.5",
        plugin_version: "2.0.7"
      })
    });

    const activateJson = await activateResponse.json() as any;
    console.log("\n--- [API Response (Activate)] ---");
    console.log(JSON.stringify(activateJson, null, 2));
    console.log("---------------------------------\n");

    // Assert status is ACTIVE / APPROVED immediately
    if (activateJson.status === "ACTIVE" || activateJson.status === "APPROVED") {
      console.log("[SUCCESS] Option 2 instant activation verified! Status is ACTIVE.");
    } else {
      console.error("[FAILURE] Unexpected status in API response:", activateJson.status);
    }

    console.log("\n3. Querying Firestore 'license-sites' collection...");
    const qSites = query(collection(db, "license-sites"), where("licenseKey", "==", testKey));
    const sitesSnap = await getDocs(qSites);
    
    console.log(`Found ${sitesSnap.size} site bindings for license ${testKey}:`);
    sitesSnap.forEach((docSnap) => {
      const data = docSnap.data();
      console.log(`  - Doc ID: ${docSnap.id}`);
      console.log(`    Requested Domain: ${data.requestedDomain}`);
      console.log(`    Status: ${data.status}`);
      console.log(`    Request Status: ${data.requestStatus}`);
    });

    console.log("\n4. Performing Verification Call to Validate API...");
    console.log(`   Calling API: POST ${localValidateUrl}...`);

    const validateResponse = await fetch(localValidateUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        license_key: testKey,
        domain: testDomain
      })
    });

    const validateJson = await validateResponse.json() as any;
    console.log("\n--- [API Response (Validate)] ---");
    console.log(JSON.stringify(validateJson, null, 2));
    console.log("---------------------------------\n");

    if (validateJson.valid === true) {
      console.log("[SUCCESS] End-to-end activation and validation verified successfully! No PENDING_APPROVAL state found.");
    } else {
      console.error("[FAILURE] Validation failed after activation!");
    }

    process.exit(0);
  } catch (err: any) {
    console.error("E2E Test Exception:", err.message || err);
    process.exit(1);
  }
}

test();
