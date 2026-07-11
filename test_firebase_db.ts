import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import dotenv from "dotenv";

dotenv.config();

console.log("Firebase Env Project ID:", process.env.VITE_FIREBASE_PROJECT_ID);

async function testDbs() {
  if (!getApps().length) {
    initializeApp({
      projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    });
  }

  const dbDefault = getFirestore();
  const dbNamed = getFirestore(undefined, "ai-studio-remixremixremixw-69fd81d1-4d81-42da-af41-88a9fb01c05f");

  console.log("\nTesting (default) database...");
  try {
    const snap = await dbDefault.collection("orders").limit(1).get();
    console.log("✓ (default) database connection successful! Number of docs:", snap.size);
  } catch (err: any) {
    console.error("❌ (default) database failed:", err.message);
  }

  console.log("\nTesting named database...");
  try {
    const snap = await dbNamed.collection("orders").limit(1).get();
    console.log("✓ Named database connection successful! Number of docs:", snap.size);
  } catch (err: any) {
    console.error("❌ Named database failed:", err.message);
  }
}

testDbs();
