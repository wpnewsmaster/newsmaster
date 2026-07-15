import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, setDoc, collection, getDocs, limit, query } from 'firebase/firestore';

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
  const email = "jeehadwp@gmail.com"; // Hardcoded admin email in rules
  const password = "j0010300A";
  
  try {
    console.log("Creating new whitelisted admin user:", email);
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    console.log("Admin user created! UID:", user.uid);
    
    console.log("Setting user profile with role: admin...");
    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      name: "Jeehad WP",
      email: email,
      role: "admin"
    });
    console.log("Admin profile set!");
  } catch (error) {
    if (error.code === 'auth/email-already-in-use') {
      console.log("User already exists, signing in...");
      const cred = await signInWithEmailAndPassword(auth, email, password);
      console.log("Signed in! UID:", cred.user.uid);
      
      console.log("Updating role to admin...");
      await setDoc(doc(db, "users", cred.user.uid), {
        uid: cred.user.uid,
        name: "Jeehad WP",
        email: email,
        role: "admin"
      }, { merge: true });
      console.log("Admin role updated/verified.");
    } else {
      console.error("Authentication/Setup Error:", error);
      process.exit(1);
    }
  }

  try {
    console.log("Reading licenses collection as whitelisted ADMIN...");
    const q = query(collection(db, "licenses"), limit(5));
    const snap = await getDocs(q);
    console.log("Successfully read licenses! Count:", snap.size);
    snap.forEach(d => {
      console.log(d.id, d.data());
    });
  } catch (err) {
    console.error("Failed to read licenses even as whitelisted admin:", err.message);
  }
  process.exit(0);
}

run();
