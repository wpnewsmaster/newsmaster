import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';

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

async function run() {
  console.log("Attempting unauthenticated write to 'licenses'...");
  try {
    const docRef = await addDoc(collection(db, "licenses"), {
      licenseKey: "TEST-UNAUTH-1234",
      status: "active",
      boundDomain: "test-unauth.com",
      activatedAt: new Date()
    });
    console.log("[PASS] Unauthenticated write succeeded! ID:", docRef.id);
  } catch (err) {
    console.log("[FAIL] Unauthenticated write failed:", err.message);
  }

  try {
    console.log("Signing in as audit_admin@wpnewsmaster.com...");
    const cred = await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
    console.log("Signed in! UID:", cred.user.uid);
    
    console.log("Attempting authenticated write to 'licenses'...");
    const docRef = await addDoc(collection(db, "licenses"), {
      licenseKey: "TEST-AUTH-1234",
      status: "active",
      boundDomain: "test-auth.com",
      activatedAt: new Date()
    });
    console.log("[PASS] Authenticated write succeeded! ID:", docRef.id);
  } catch (err) {
    console.log("[FAIL] Authenticated write failed:", err.message);
  }
  process.exit(0);
}

run();
