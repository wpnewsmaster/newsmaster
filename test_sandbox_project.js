import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, limit, query } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: "ais-asia-southeast1-671e2a8dda", // Using the sandbox project ID
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const collectionsToTest = [
  "plans",
  "licenses",
  "users",
  "orders",
  "payment-methods",
  "trialDomains",
  "audit-logs"
];

async function run() {
  console.log("Testing read access on sandbox project: ais-asia-southeast1-671e2a8dda...");
  for (const name of collectionsToTest) {
    try {
      const q = query(collection(db, name), limit(1));
      const snap = await getDocs(q);
      console.log(`[PASS] Collection "${name}" is readable. Docs found:`, snap.size);
    } catch (err) {
      console.log(`[FAIL] Collection "${name}" failed to read. Error:`, err.message);
    }
  }
  process.exit(0);
}

run();
