import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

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

async function run() {
  console.log("Config project ID:", firebaseConfig.projectId);
  try {
    console.log("Reading licenses collection...");
    const snap = await getDocs(collection(db, "licenses"));
    console.log("Successfully read licenses! Count:", snap.size);
    snap.forEach(d => {
      console.log(d.id, d.data());
    });
  } catch (err) {
    console.error("Firestore test read licenses failed:", err);
  }
  process.exit(0);
}

run();
