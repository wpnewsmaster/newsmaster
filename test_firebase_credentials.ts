import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import pkg from "firebase-admin";
import dotenv from "dotenv";

dotenv.config();

const { cert } = pkg;

async function testWithCredentials() {
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
    ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    : undefined;

  console.log("Private key present?", !!privateKey);
  console.log("Client email present?", !!process.env.FIREBASE_CLIENT_EMAIL);

  if (privateKey && process.env.FIREBASE_CLIENT_EMAIL) {
    initializeApp({
      credential: cert({
        projectId: process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || "wpnewsmaster",
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: privateKey,
      }),
    });
  } else {
    initializeApp({
      projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    });
  }

  const dbNamed = getFirestore(undefined, "ai-studio-remixremixremixw-69fd81d1-4d81-42da-af41-88a9fb01c05f");

  console.log("\nTesting named database with credentials...");
  try {
    const snap = await dbNamed.collection("orders").limit(1).get();
    console.log("✓ Named database connection successful! Number of docs:", snap.size);
  } catch (err: any) {
    console.error("❌ Named database failed:", err.message);
  }
}

testWithCredentials();
