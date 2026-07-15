import { db, auth } from "./src/lib/firebase";
import { collection, query, where, getDocs, updateDoc, doc } from "firebase/firestore";
import { signInWithEmailAndPassword } from "firebase/auth";

async function reset() {
  console.log("Authenticating...");
  await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
  
  const licenseKey = "WPMS-1MON-P5QS-CB8E-6290";
  console.log(`Resetting license binding for: ${licenseKey}`);
  
  const q = query(collection(db, "orders"), where("licenseKey", "==", licenseKey));
  const snap = await getDocs(q);
  
  if (!snap.empty) {
    const orderDoc = snap.docs[0];
    await updateDoc(doc(db, "orders", orderDoc.id), {
      boundDomain: null,
      updatedAt: new Date().toISOString()
    });
    console.log("License binding reset successful!");
  } else {
    console.log("License not found in orders.");
  }
  process.exit(0);
}

reset().catch(err => {
  console.error(err);
  process.exit(1);
});
