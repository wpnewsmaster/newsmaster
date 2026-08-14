import { collection, getDocs } from "firebase/firestore";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "./src/lib/firebase";

async function inspect() {
  console.log("=== DIAGNOSTIC FIRESTORE INSPECTION ===");
  try {
    console.log("Authenticating as admin...");
    await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
    console.log("Authentication successful!");

    const collections = ["orders"];
    for (const coll of collections) {
      try {
        console.log(`\nQuerying collection: "${coll}"...`);
        const snap = await getDocs(collection(db, coll));
        console.log(`Found ${snap.size} documents in "${coll}".`);
        snap.docs.forEach((d) => {
          const data = d.data();
          console.log(`Order ID: ${d.id} | LicenseKey: ${data.licenseKey} | Status: ${data.status} | Email: ${data.email || data.customerEmail}`);
        });
      } catch (err: any) {
        console.error(`Error querying "${coll}":`, err.message || err);
      }
    }

    process.exit(0);
  } catch (error: any) {
    console.error("Failed to query Firestore:", error.message || error);
    process.exit(1);
  }
}

inspect();

