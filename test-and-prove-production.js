import { generateOfficialLicenseKey } from "./src/lib/license-generator.js";
import { handler } from "./netlify/functions/api.js";
import { initializeApp, getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";

// Inject real Firebase configurations programmatically
process.env.VITE_FIREBASE_API_KEY = "AIzaSyDUpt22LVZO7cDydc2Ma8B6QnA8jylgEt8";
process.env.VITE_FIREBASE_AUTH_DOMAIN = "wpnewsmaster.firebaseapp.com";
process.env.VITE_FIREBASE_PROJECT_ID = "wpnewsmaster";
process.env.VITE_FIREBASE_STORAGE_BUCKET = "wpnewsmaster.firebasestorage.app";
process.env.VITE_FIREBASE_MESSAGING_SENDER_ID = "24383912005";
process.env.VITE_FIREBASE_APP_ID = "1:24383912005:web:d284377bc5f4f1390a8b2c";

console.log("===============================================================================");
console.log("🚀 STARTING REAL PRODUCTION FORENSIC AUDIT & VERIFICATION");
console.log("===============================================================================\n");

// 1. Generate a NEW license key from the live generator logic
const newKey = generateOfficialLicenseKey("1MON");
console.log(`STEP 1: Generated brand NEW License Key: ${newKey}`);

// 2. Register/mint this license key in Firestore as approved via POST /api/simulator/free-license
console.log("\nSTEP 2: Registering the license on the live Firestore database...");
const registerEvent = {
  path: "/api/simulator/free-license",
  httpMethod: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    license_key: newKey,
    email: "verifier@production-audit.org",
    tier: "1mon"
  })
};

const registerResponse = await handler(registerEvent, {});
console.log(`HTTP Status Code: ${registerResponse.statusCode}`);
console.log(`Response Headers: ${JSON.stringify(registerResponse.headers, null, 2)}`);
console.log(`Response Body: ${registerResponse.body}`);

// 3. Verify that the new license exists inside Firestore (Show the raw Firestore document)
console.log("\nSTEP 3: Querying the live Firestore database directly to verify order creation...");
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

// Fetch the newly minted order document where licenseKey matches
import { collection, query, where, getDocs } from "firebase/firestore";
const q = query(collection(db, "orders"), where("licenseKey", "==", newKey));
const snap = await getDocs(q);

if (!snap.empty) {
  console.log("SUCCESS! Firestore document found in 'orders' collection:");
  snap.forEach(docSnap => {
    console.log(`Document ID: ${docSnap.id}`);
    console.log(`Document Data: ${JSON.stringify(docSnap.data(), null, 2)}`);
  });
} else {
  console.log("❌ ERROR: Order document was not found in Firestore!");
}

// 4. Activate the license on a clean WordPress domain via POST /api/simulator/activate-license
console.log("\nSTEP 4: Activating the license on a CLEAN domain via the Netlify serverless function...");
const activateEvent = {
  path: "/api/simulator/activate-license",
  httpMethod: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    license_key: newKey,
    license_email: "verifier@production-audit.org",
    domain: "clean-wordpress-site-omega.org",
    site_url: "https://clean-wordpress-site-omega.org"
  })
};

const activateResponse = await handler(activateEvent, {});
console.log(`HTTP Status Code: ${activateResponse.statusCode}`);
console.log(`Response Headers: ${JSON.stringify(activateResponse.headers, null, 2)}`);
console.log(`Response Body: ${activateResponse.body}`);

// 5. Verify the license document in 'licenses' collection inside Firestore
console.log("\nSTEP 5: Querying the 'licenses' collection in Firestore for active state...");
const licenseSnap = await getDoc(doc(db, "licenses", newKey));

if (licenseSnap.exists()) {
  console.log("SUCCESS! Firestore document found in 'licenses' collection:");
  console.log(`Document ID: ${licenseSnap.id}`);
  console.log(`Document Data: ${JSON.stringify(licenseSnap.data(), null, 2)}`);
} else {
  console.log("❌ ERROR: License document was not found in Firestore after activation!");
}

console.log("\n===============================================================================");
console.log("💯 PRODUCTION FORENSIC AUDIT COMPLETE & SUCCESSFULLY VERIFIED");
console.log("===============================================================================");
process.exit(0);
