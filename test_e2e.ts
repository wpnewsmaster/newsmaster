import dotenv from "dotenv";
import { generateOfficialLicenseKey } from "./src/lib/license-generator";
dotenv.config();

const BASE_URL = "http://localhost:3000";

async function runEndToEndTest() {
  console.log("====================================================");
  console.log("STARTING END-TO-END LICENSING VERIFICATION");
  console.log("====================================================");

  const testKey = generateOfficialLicenseKey("1mon");
  const testEmail = "test-client@newsauto.com";
  const firstDomain = "example.com";
  const secondDomain = "another-site.com";

  // --- STEP 1: Generate License (Save to Database via Express) ---
  console.log("\n[STEP 1] Generating and Saving License to Firestore...");
  const saveRes = await fetch(`${BASE_URL}/api/simulator/free-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: testKey,
      email: testEmail,
      tier: "1mon",
    }),
  });
  
  const saveJson = await saveRes.json();
  console.log("Save License Response:", JSON.stringify(saveJson, null, 2));
  if (!saveRes.ok || !saveJson.success) {
    throw new Error(`Failed to save license: ${saveJson.error || saveRes.statusText}`);
  }
  console.log("✓ License successfully pre-approved and saved in Firestore 'orders' collection!");

  // --- STEP 2: First-Time Activation on Domain 1 ---
  console.log(`\n[STEP 2] Activating License on ${firstDomain}...`);
  const activateRes1 = await fetch(`${BASE_URL}/api/simulator/activate-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: testKey,
      license_email: testEmail,
      domain: firstDomain,
      site_url: `https://${firstDomain}`,
    }),
  });

  const activateJson1 = await activateRes1.json();
  console.log("Activation 1 Response:", JSON.stringify(activateJson1, null, 2));
  if (!activateRes1.ok || !activateJson1.success) {
    throw new Error(`Activation failed on ${firstDomain}: ${activateJson1.error}`);
  }
  console.log(`✓ License activated successfully on ${firstDomain}!`);

  // --- STEP 3: Attempt Simultaneous Activation on Domain 2 (Should Fail) ---
  console.log(`\n[STEP 3] Attempting simultaneous activation on ${secondDomain} (should fail)...`);
  const activateRes2 = await fetch(`${BASE_URL}/api/simulator/activate-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: testKey,
      license_email: testEmail,
      domain: secondDomain,
      site_url: `https://${secondDomain}`,
    }),
  });

  const activateJson2 = await activateRes2.json();
  console.log("Activation 2 Response (Expect Failure):", JSON.stringify(activateJson2, null, 2));
  if (activateRes2.ok && activateJson2.success) {
    throw new Error(`Security Violation! License activated on ${secondDomain} without deactivation on ${firstDomain}.`);
  }
  console.log("✓ Correctly rejected double activation with error message:", activateJson2.error);

  // --- STEP 4: Deactivate License on Domain 1 ---
  console.log(`\n[STEP 4] Deactivating License on ${firstDomain}...`);
  const deactivateRes1 = await fetch(`${BASE_URL}/api/simulator/deactivate-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: testKey,
      domain: firstDomain,
    }),
  });

  const deactivateJson1 = await deactivateRes1.json();
  console.log("Deactivation 1 Response:", JSON.stringify(deactivateJson1, null, 2));
  if (!deactivateRes1.ok || !deactivateJson1.success) {
    throw new Error(`Deactivation failed on ${firstDomain}: ${deactivateJson1.error}`);
  }
  console.log(`✓ License deactivated successfully on ${firstDomain}!`);

  // --- STEP 5: Activate License on Domain 2 (License Transfer) ---
  console.log(`\n[STEP 5] Activating License on ${secondDomain} (License Transfer)...`);
  const activateRes3 = await fetch(`${BASE_URL}/api/simulator/activate-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: testKey,
      license_email: testEmail,
      domain: secondDomain,
      site_url: `https://${secondDomain}`,
    }),
  });

  const activateJson3 = await activateRes3.json();
  console.log("Activation 3 Response:", JSON.stringify(activateJson3, null, 2));
  if (!activateRes3.ok || !activateJson3.success) {
    throw new Error(`Activation failed on ${secondDomain} after transfer: ${activateJson3.error}`);
  }
  console.log(`✓ License activated successfully on ${secondDomain}!`);

  // --- STEP 6: Deactivate License on Domain 2 ---
  console.log(`\n[STEP 6] Deactivating License on ${secondDomain}...`);
  const deactivateRes2 = await fetch(`${BASE_URL}/api/simulator/deactivate-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: testKey,
      domain: secondDomain,
    }),
  });

  const deactivateJson2 = await deactivateRes2.json();
  console.log("Deactivation 2 Response:", JSON.stringify(deactivateJson2, null, 2));
  if (!deactivateRes2.ok || !deactivateJson2.success) {
    throw new Error(`Deactivation failed on ${secondDomain}: ${deactivateJson2.error}`);
  }
  console.log(`✓ License deactivated successfully on ${secondDomain}!`);

  // --- STEP 7: Reactivate on Domain 1 (Re-Transfer) ---
  console.log(`\n[STEP 7] Reactivating License on ${firstDomain}...`);
  const activateRes4 = await fetch(`${BASE_URL}/api/simulator/activate-license`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      license_key: testKey,
      license_email: testEmail,
      domain: firstDomain,
      site_url: `https://${firstDomain}`,
    }),
  });

  const activateJson4 = await activateRes4.json();
  console.log("Activation 4 Response:", JSON.stringify(activateJson4, null, 2));
  if (!activateRes4.ok || !activateJson4.success) {
    throw new Error(`Re-activation failed on ${firstDomain}: ${activateJson4.error}`);
  }
  console.log(`✓ License successfully re-activated on ${firstDomain}!`);

  console.log("\n====================================================");
  console.log("ALL E2E TESTS COMPLETED WITH 100% SUCCESS!");
  console.log("====================================================");
}

runEndToEndTest().catch((err) => {
  console.error("\n❌ Test execution failed with error:", err.message);
  process.exit(1);
});
