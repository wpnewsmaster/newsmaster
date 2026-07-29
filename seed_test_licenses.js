import { initializeApp } from "firebase/app";
import { getFirestore, collection, addDoc, query, where, getDocs, deleteDoc, doc, serverTimestamp } from "firebase/firestore";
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

const testPlans = [
  { id: "3day", key: "WPMS-3DAY-PRO1-3333", name: "3 Days Premium Trial", quota: 50 },
  { id: "1mon", key: "WPMS-1MON-PRO1-1111", name: "1-Month Premium Plan", quota: 500 },
  { id: "3mon", key: "WPMS-3MON-PRO1-2222", name: "3-Month Premium Plan", quota: 2000 },
  { id: "6mon", key: "WPMS-6MON-PRO1-3333", name: "6-Month Premium Plan", quota: 5000 },
  { id: "1yer", key: "WPMS-1YER-PRO1-4444", name: "1 Year Premium Plan", quota: 12000 },
  { id: "lifetime", key: "WPMS-LIFE-PRO1-9999", name: "Lifetime Premium Plan", quota: 999999 }
];

async function run() {
  console.log("Authenticating as admin...");
  await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
  console.log("Authenticated successfully.");

  for (const plan of testPlans) {
    console.log(`Checking existing license for ${plan.key}...`);
    const q = query(collection(db, "orders"), where("licenseKey", "==", plan.key));
    const snap = await getDocs(q);
    
    // Delete if exists to get clean test
    for (const docSnap of snap.docs) {
      console.log(`Deleting existing doc ${docSnap.id}`);
      await deleteDoc(doc(db, "orders", docSnap.id));
    }

    console.log(`Seeding plan ${plan.name} (Key: ${plan.key}) with quota ${plan.quota}...`);
    const docRef = await addDoc(collection(db, "orders"), {
      email: "audit_test@wpnewsmaster.com",
      planId: plan.id,
      planName: plan.name,
      licenseKey: plan.key,
      status: "approved",
      amount: 0,
      aiQuota: plan.quota,
      usedNews: 0,
      remainingNews: plan.quota,
      userId: "audit-admin-test",
      invoiceNumber: `AUDIT-${plan.id.toUpperCase()}-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      timestamp: serverTimestamp()
    });
    console.log(`[SUCCESS] Seeded plan ${plan.id}. Doc ID: ${docRef.id}`);
  }
}

run().catch(err => {
  console.error("Failed to seed test licenses:", err);
  process.exit(1);
});
