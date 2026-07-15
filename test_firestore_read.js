import { initializeApp } from 'firebase/app';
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
const db = getFirestore(app);

async function test() {
    const q = query(collection(db, "orders"), where("licenseKey", "==", "WPMS-1MON-TEST123"));
    const snap = await getDocs(q);
    
    if (snap.empty) {
        console.error("NOT FOUND");
    } else {
        snap.forEach(doc => {
          console.log("Doc:", doc.id, "=>", doc.data());
        });
    }
  process.exit(0);
}
test();
