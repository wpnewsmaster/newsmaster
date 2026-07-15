import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, getDocs, query, where, serverTimestamp } from 'firebase/firestore';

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
  console.log("=== FIRESTORE LICENSE FLOW TEST ===");
  const testKey = "WPMS-TEST-" + Date.now();
  console.log("Generating key:", testKey);
  
  try {
    const docRef = await addDoc(collection(db, "orders"), {
        email: "test@example.com",
        planId: "1mon",
        licenseKey: testKey,
        status: "approved",
        amount: 0,
        userId: "test-generated-mock",
        invoiceNumber: `FREE-${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        timestamp: serverTimestamp()
    });
    console.log("[SUCCESS] Wrote to orders. Doc ID:", docRef.id);
    
    // Now try to read it back
    const q = query(collection(db, "orders"), where("licenseKey", "==", testKey));
    const snap = await getDocs(q);
    
    if (snap.empty) {
        console.error("[FAILED] Read orders collection by licenseKey returned empty!");
    } else {
        console.log("[SUCCESS] Read orders collection! Docs found:", snap.size);
        snap.forEach(doc => {
          console.log("Doc:", doc.id, "=>", doc.data());
        });
    }
  } catch (err) {
    console.error("[FAILED] Flow failed:", err.message);
  }
  process.exit(0);
}
test();
