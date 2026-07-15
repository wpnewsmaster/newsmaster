import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function run() {
  console.log("Fetching licenses...");
  const snap = await getDocs(collection(db, "licenses"));
  if (snap.empty) {
    console.log("No documents found in 'licenses' collection.");
  } else {
    snap.forEach(doc => {
      console.log(doc.id, doc.data());
    });
  }
}
run().catch(console.error);
