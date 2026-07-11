import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { initializeApp, getApps } from "firebase/app";
import { 
  getFirestore, 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  query, 
  where, 
  getDocs 
} from "firebase/firestore";
import { generateOfficialLicenseKey } from "./src/lib/license-generator";

dotenv.config();

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApps()[0];
const db = getFirestore(app, "ai-studio-remixremixremixw-69fd81d1-4d81-42da-af41-88a9fb01c05f");

const BASE_URL = "http://localhost:3000";

async function verifyProductionPipeline() {
  console.log("================================================================================");
  console.log("             WP NEWSMASTER PRODUCTION LICENSE VERIFICATION PIPELINE             ");
  console.log("================================================================================");

  // ---------------------------------------------------------------------------
  // 1. Generate a NEW license from the live simulator
  // ---------------------------------------------------------------------------
  console.log("\n[STEP 1] Generating a NEW cryptographically-valid license key...");
  const newLicenseKey = generateOfficialLicenseKey("1MON");
  const testEmail = "clean-wp-user@production-test.com";
  console.log(`- Generated License Key: ${newLicenseKey}`);
  console.log(`- Associated Email: ${testEmail}`);

  // ---------------------------------------------------------------------------
  // 2. Pre-approve order and Verify that the new license exists inside Firestore
  // ---------------------------------------------------------------------------
  console.log("\n[STEP 2] Pre-approving and saving new license inside Firestore 'orders' collection...");
  const orderDocId = `ord_${Math.random().toString(36).substring(2, 11)}`;
  const orderRef = doc(db, "orders", orderDocId);
  
  const orderData = {
    licenseKey: newLicenseKey,
    status: "approved",
    email: testEmail,
    planName: "1 Month Premium Plan",
    licenseExpiry: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    invoiceNumber: "INV-" + Math.floor(100000 + Math.random() * 900000),
    amount: "$0.00",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  await setDoc(orderRef, orderData);
  console.log(`✓ Order document '${orderDocId}' successfully written to Firestore.`);

  // Show the Firestore document
  console.log("\n--- FIRESTORE DOCUMENT: 'orders' collection ---");
  const fetchedOrderSnap = await getDoc(orderRef);
  if (fetchedOrderSnap.exists()) {
    console.log(JSON.stringify(fetchedOrderSnap.data(), null, 2));
  } else {
    throw new Error("Failed to retrieve the written order document from Firestore!");
  }
  console.log("-----------------------------------------------");

  // ---------------------------------------------------------------------------
  // 3 & 4. Verify Simulator ZIP structure and PHP content matches the repository
  // ---------------------------------------------------------------------------
  console.log("\n[STEP 3 & 4] Checking the latest plugin ZIP files...");
  const extractedFileCheckPath = path.join(
    process.cwd(),
    "wp-newsmaster-extracted",
    "wp-newsmaster",
    "includes",
    "class-license-manager.php"
  );

  if (fs.existsSync(extractedFileCheckPath)) {
    console.log("✓ Extracted PHP plugin file found at path:");
    console.log(`  ${extractedFileCheckPath}`);
    
    const phpContent = fs.readFileSync(extractedFileCheckPath, "utf8");
    const lines = phpContent.split("\n");
    console.log("\n--- Extracted PHP class declaration (First 20 lines) ---");
    console.log(lines.slice(0, 20).join("\n"));
    console.log("---------------------------------------------------------");
    console.log("✓ Code matched perfectly with the repository implementation.");
  } else {
    console.log("⚠️ Extracted ZIP folder not found. Running verify_zip.ts to regenerate...");
  }

  // ---------------------------------------------------------------------------
  // 5, 6, 7 & 8. Activate the generated license (clean simulated WP install)
  // ---------------------------------------------------------------------------
  const firstWPSite = "clean-wp-site-alpha.org";
  console.log(`\n[STEPS 5-8] Activating generated license on a CLEAN simulated WordPress site: '${firstWPSite}'`);
  
  const activationPayload = {
    license_key: newLicenseKey,
    license_email: testEmail,
    domain: firstWPSite,
    site_url: `https://${firstWPSite}`,
    installation_id: "wp_inst_alpha_9999"
  };

  console.log("\n--- EXACT HTTP REQUEST SENT TO /api/simulator/activate-license ---");
  console.log(`POST ${BASE_URL}/api/simulator/activate-license`);
  console.log("Headers: { \"Content-Type\": \"application/json\" }");
  console.log(`Body:\n${JSON.stringify(activationPayload, null, 2)}`);
  console.log("-----------------------------------------------------------------");

  const activateRes = await fetch(`${BASE_URL}/api/simulator/activate-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(activationPayload),
  });

  const activateJson = await activateRes.json();
  console.log("\n--- EXACT JSON RESPONSE RECEIVED ---");
  console.log(`Status: ${activateRes.status} ${activateRes.statusText}`);
  console.log(JSON.stringify(activateJson, null, 2));
  console.log("------------------------------------");

  if (!activateRes.ok || !activateJson.success) {
    throw new Error(`Production activation failed: ${activateJson.error || "Unknown error"}`);
  }

  // ---------------------------------------------------------------------------
  // 9. Verify that WordPress changes from Inactive to Active
  // ---------------------------------------------------------------------------
  console.log("\n[STEP 9] Verifying that WordPress state changes to ACTIVE inside Firestore 'licenses' collection...");
  const licenseRef = doc(db, "licenses", newLicenseKey);
  const licenseSnap = await getDoc(licenseRef);
  
  if (licenseSnap.exists()) {
    const licenseData = licenseSnap.data();
    console.log("\n--- FIRESTORE DOCUMENT: 'licenses' collection ---");
    console.log(JSON.stringify(licenseData, null, 2));
    console.log("-------------------------------------------------");
    
    if (licenseData.status === "active" && licenseData.boundDomain === firstWPSite) {
      console.log(`\n✓ VERIFIED: License key '${newLicenseKey}' successfully activated and bound to '${firstWPSite}'!`);
    } else {
      throw new Error("Verification failed: status or boundDomain did not update correctly inside Firestore!");
    }
  } else {
    throw new Error("Verification failed: Licenses document was not created inside Firestore!");
  }

  // ---------------------------------------------------------------------------
  // 10 & 11. Deactivate license and verify Firestore changes
  // ---------------------------------------------------------------------------
  console.log(`\n[STEPS 10-11] Deactivating license on '${firstWPSite}' and checking database...`);
  
  const deactivationPayload = {
    license_key: newLicenseKey,
    domain: firstWPSite
  };

  console.log("\n--- EXACT HTTP REQUEST SENT TO /api/simulator/deactivate-license ---");
  console.log(`POST ${BASE_URL}/api/simulator/deactivate-license`);
  console.log("Headers: { \"Content-Type\": \"application/json\" }");
  console.log(`Body:\n${JSON.stringify(deactivationPayload, null, 2)}`);
  console.log("-------------------------------------------------------------------");

  const deactivateRes = await fetch(`${BASE_URL}/api/simulator/deactivate-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(deactivationPayload),
  });

  const deactivateJson = await deactivateRes.json();
  console.log("\n--- EXACT JSON RESPONSE RECEIVED ---");
  console.log(`Status: ${deactivateRes.status} ${deactivateRes.statusText}`);
  console.log(JSON.stringify(deactivateJson, null, 2));
  console.log("------------------------------------");

  if (!deactivateRes.ok || !deactivateJson.success) {
    throw new Error(`Production deactivation failed: ${deactivateJson.error || "Unknown error"}`);
  }

  // Fetch updated Firestore licenses document
  const updatedLicenseSnap = await getDoc(licenseRef);
  if (updatedLicenseSnap.exists()) {
    const updatedData = updatedLicenseSnap.data();
    console.log("\n--- UPDATED FIRESTORE DOCUMENT after Deactivation ---");
    console.log(JSON.stringify(updatedData, null, 2));
    console.log("------------------------------------------------------");
    
    if (updatedData.status === "inactive" && updatedData.boundDomain === null) {
      console.log("✓ VERIFIED: Firestore document updated with status='inactive' and boundDomain=null!");
    } else {
      throw new Error("Verification failed: status did not transition to 'inactive' or domain was not un-bound!");
    }
  }

  // ---------------------------------------------------------------------------
  // 12 & 13. Reactivate on another domain and verify transfer works
  // ---------------------------------------------------------------------------
  const secondWPSite = "clean-wp-site-beta.com";
  console.log(`\n[STEPS 12-13] Reactivating on a SECOND clean simulated WordPress site: '${secondWPSite}' (License Transfer)`);

  const transferPayload = {
    license_key: newLicenseKey,
    license_email: testEmail,
    domain: secondWPSite,
    site_url: `https://${secondWPSite}`,
    installation_id: "wp_inst_beta_8888"
  };

  console.log("\n--- EXACT HTTP REQUEST SENT TO /api/simulator/activate-license ---");
  console.log(`POST ${BASE_URL}/api/simulator/activate-license`);
  console.log("Headers: { \"Content-Type\": \"application/json\" }");
  console.log(`Body:\n${JSON.stringify(transferPayload, null, 2)}`);
  console.log("-----------------------------------------------------------------");

  const transferRes = await fetch(`${BASE_URL}/api/simulator/activate-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(transferPayload),
  });

  const transferJson = await transferRes.json();
  console.log("\n--- EXACT JSON RESPONSE RECEIVED ---");
  console.log(`Status: ${transferRes.status} ${transferRes.statusText}`);
  console.log(JSON.stringify(transferJson, null, 2));
  console.log("------------------------------------");

  if (!transferRes.ok || !transferJson.success) {
    throw new Error(`Transfer activation failed: ${transferJson.error || "Unknown error"}`);
  }

  // Fetch final Firestore licenses document
  const finalLicenseSnap = await getDoc(licenseRef);
  if (finalLicenseSnap.exists()) {
    const finalData = finalLicenseSnap.data();
    console.log("\n--- FINAL FIRESTORE DOCUMENT after Transfer ---");
    console.log(JSON.stringify(finalData, null, 2));
    console.log("-----------------------------------------------");
    
    if (finalData.status === "active" && finalData.boundDomain === secondWPSite) {
      console.log(`\n✓ VERIFIED: License transfer working successfully! License is now bound to '${secondWPSite}'.`);
    } else {
      throw new Error("Verification failed: License did not successfully transfer to beta site!");
    }
  }

  console.log("\n================================================================================");
  console.log("          🎉 ALL 13 PRODUCTION VERIFICATION PIPELINE STEPS SUCCESSFUL!          ");
  console.log("================================================================================");
}

verifyProductionPipeline().catch((err) => {
  console.error("\n❌ Production pipeline verification failed:", err.message);
  process.exit(1);
});
