import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, query } from "firebase/firestore";

// Read environment variables
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

console.log("Firebase configuration:", { ...firebaseConfig, apiKey: "REDACTED" });

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function runDiagnostics() {
  try {
    console.log("Attempting admin login...");
    const userCredential = await signInWithEmailAndPassword(
      auth,
      "audit_admin@wpnewsmaster.com",
      "j0010300A"
    );
    const user = userCredential.user;
    console.log("Admin login SUCCESS!");
    console.log("UID:", user.uid);
    console.log("Email:", user.email);

    // Test Firestore Operations
    console.log("\n--- Testing 'licenses' collection ---");
    try {
      const q = query(collection(db, "licenses"));
      const snap = await getDocs(q);
      console.log("Read licenses size:", snap.size);
    } catch (err: any) {
      console.error("Read licenses FAILED:", err.message, err.code);
    }

    console.log("\n--- Testing 'license-sites' collection ---");
    try {
      const q = query(collection(db, "license-sites"));
      const snap = await getDocs(q);
      console.log("Read license-sites size:", snap.size);
    } catch (err: any) {
      console.error("Read license-sites FAILED:", err.message, err.code);
    }

    console.log("\n--- Testing 'audit-logs' collection ---");
    try {
      const q = query(collection(db, "audit-logs"));
      const snap = await getDocs(q);
      console.log("Read audit-logs size:", snap.size);
    } catch (err: any) {
      console.error("Read audit-logs FAILED:", err.message, err.code);
    }

    console.log("\n--- Testing 'orders' collection ---");
    try {
      const q = query(collection(db, "orders"));
      const snap = await getDocs(q);
      console.log("Read orders size:", snap.size);
    } catch (err: any) {
      console.error("Read orders FAILED:", err.message, err.code);
    }

  } catch (err: any) {
    console.error("Admin login FAILED:", err.message);
  }
}

runDiagnostics();
