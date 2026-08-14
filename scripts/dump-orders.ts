import { db, auth } from "../src/lib/firebase";
import { signInWithEmailAndPassword } from "firebase/auth";
import { collection, getDocs } from "firebase/firestore";

async function dumpOrdersAndLicenses() {
  await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A").catch(() => {});
  
  const ordersSnap = await getDocs(collection(db, "orders"));
  console.log("=== ORDERS IN FIRESTORE (" + ordersSnap.size + ") ===");
  ordersSnap.docs.forEach(d => {
    console.log(JSON.stringify({ id: d.id, ...d.data() }));
  });

  const licensesSnap = await getDocs(collection(db, "licenses"));
  console.log("=== LICENSES IN FIRESTORE (" + licensesSnap.size + ") ===");
  licensesSnap.docs.forEach(d => {
    console.log(JSON.stringify({ id: d.id, ...d.data() }));
  });
}

dumpOrdersAndLicenses().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
