import { initializeApp } from "firebase/app";
import { getFirestore, collection, query, where, getDocs } from "firebase/firestore";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";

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
const auth = getAuth(app);

const keys = [
  "WPMS-3DAY-PRO1-3333",
  "WPMS-1MON-PRO1-1111",
  "WPMS-3MON-PRO1-2222",
  "WPMS-6MON-PRO1-3333",
  "WPMS-1YER-PRO1-4444",
  "WPMS-LIFE-PRO1-9999"
];

async function run() {
  await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
  console.log("=== FIRESTORE CURRENT STATE DUMP ===");
  for (const key of keys) {
    const q = query(collection(db, "orders"), where("licenseKey", "==", key));
    const snap = await getDocs(q);
    if (snap.empty) {
      console.log(`Key ${key}: NOT FOUND`);
    } else {
      snap.forEach(doc => {
        const d = doc.data();
        console.log(JSON.stringify({
          licenseKey: d.licenseKey,
          planId: d.planId,
          planName: d.planName,
          aiQuota: d.aiQuota,
          usedNews: d.usedNews,
          remainingNews: d.remainingNews
        }, null, 2));
      });
    }
  }
}

run().catch(console.error);
