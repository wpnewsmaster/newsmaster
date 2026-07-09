import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import { config } from 'dotenv';
config();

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
  const email = "jeehadjeehan@gmail.com";
  const password = "j0010300A";
  
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      name: "Jeehad Jeehan",
      email: email,
      role: "admin"
    });
    console.log("Admin user created successfully!");
  } catch (error) {
    if (error.code === 'auth/email-already-in-use') {
      console.log("User already exists, attempting to login and verify admin status...");
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await setDoc(doc(db, "users", cred.user.uid), {
        uid: cred.user.uid,
        name: "Jeehad Jeehan",
        email: email,
        role: "admin"
      }, { merge: true });
      console.log("Admin user verified and role set to admin.");
    } else {
      console.error("Error:", error);
    }
  }
  process.exit(0);
}
run();
