import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, getDoc, setDoc } from "firebase/firestore";
import dotenv from "dotenv";

dotenv.config();

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
};

console.log("Firebase Config:", {
  apiKey: !!firebaseConfig.apiKey,
  projectId: firebaseConfig.projectId,
});

async function testWebSdk() {
  const app = initializeApp(firebaseConfig);
  // Specify custom database ID as we did with Admin SDK:
  // In the Web SDK, we can pass database ID as third argument of getFirestore or as part of app settings,
  // or we can just initialize getFirestore(app, "ai-studio-remixremixremixw-69fd81d1-4d81-42da-af41-88a9fb01c05f")!
  const db = getFirestore(app, "ai-studio-remixremixremixw-69fd81d1-4d81-42da-af41-88a9fb01c05f");

  console.log("\nTesting database connection with Web SDK...");
  try {
    const docRef = doc(db, "orders", "test-doc-id");
    await setDoc(docRef, { testField: "hello_from_node_web_sdk", timestamp: new Date().toISOString() });
    console.log("✓ Web SDK write successful!");

    const snap = await getDoc(docRef);
    console.log("✓ Web SDK read successful! Data:", snap.data());
  } catch (err: any) {
    console.error("❌ Web SDK failed:", err.message);
  }
}

testWebSdk();
