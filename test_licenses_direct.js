import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, limit, query } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function test() {
  console.log("=== FIRESTORE DIRECT LICENSES READ TEST ===");
  try {
    const q = query(collection(db, "licenses"), limit(5));
    const snap = await getDocs(q);
    console.log("[SUCCESS] Read licenses collection! Docs found:", snap.size);
    snap.forEach(doc => {
      console.log("Doc:", doc.id, "=>", doc.data());
    });
  } catch (err) {
    console.error("[FAILED] Read licenses collection failed:", err.message);
  }
  process.exit(0);
}

test();
