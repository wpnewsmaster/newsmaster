import { db, auth } from "../src/lib/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { collection, getDocs } from "firebase/firestore";

async function inspectFirestore() {
  await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A").catch(() => {});
  console.log("--- INSPECTING FIRESTORE COLLECTIONS ---");
  
  const collections = ["licenses", "orders", "license-sites", "users", "activation-requests"];
  for (const colName of collections) {
    try {
      const snap = await getDocs(collection(db, colName));
      console.log(`\nCollection: '${colName}' (Total docs: ${snap.size})`);
      snap.docs.forEach(doc => {
        console.log(`- ID: ${doc.id} =>`, JSON.stringify(doc.data()));
      });
    } catch (e: any) {
      console.error(`Error querying ${colName}:`, e.message);
    }
  }
}

inspectFirestore().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
