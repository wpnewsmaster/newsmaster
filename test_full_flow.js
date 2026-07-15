import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function run() {
  console.log("=== FULL TRACE ===");
  try {
      // 1. Generate key via API
      console.log("1. Calling API to generate free license...");
      const res = await fetch("http://localhost:3000/api/simulator/free-license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: "test-client@newsauto.com",
            tier: "1mon",
            license_key: "WPMS-1MON-AUTO-12345"
        })
      });
      const data = await res.json();
      console.log("API Response:", data);
      
      if (!data.success) {
          console.error("API failed to generate!");
          process.exit(1);
      }
      
      // 2. Client logs in as admin
      console.log("2. Client authenticating as admin...");
      await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
      console.log("Client logged in as admin.");
      
      // 3. Client activates license (queries orders)
      console.log("3. Client querying for the generated license...");
      const q = query(collection(db, "orders"), where("licenseKey", "==", "WPMS-1MON-AUTO-12345"));
      const snap = await getDocs(q);
      
      if (snap.empty) {
          console.error("[FAILED] License key not found or invalid!");
      } else {
          console.log(`[SUCCESS] Found ${snap.size} document(s).`);
          snap.forEach(doc => {
             console.log("Document Data:", doc.data()); 
          });
      }
  } catch (err) {
      console.error(err);
  }
  process.exit(0);
}
run();
