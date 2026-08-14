import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, getDoc, updateDoc, query, where } from "firebase/firestore";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import * as fs from "fs";

const cfg = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));
const app = initializeApp(cfg);
const db = getFirestore(app);
const auth = getAuth(app);

async function main() {
  console.log("Signing in as admin...");
  try {
    const cred = await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
    console.log("Signed in successfully as:", cred.user.email, cred.user.uid);
  } catch (err: any) {
    console.error("Admin signin failed:", err.message);
  }

  console.log("\n=== 1. SEARCHING LICENSES COLLECTION ===");
  try {
    const lSnap = await getDocs(collection(db, "licenses"));
    console.log(`Found ${lSnap.size} documents in 'licenses':`);
    lSnap.forEach(d => {
      console.log(`ID: ${d.id}`, JSON.stringify(d.data(), null, 2));
    });
  } catch (err: any) {
    console.error("Error fetching licenses:", err.message);
  }

  console.log("\n=== 2. SEARCHING LICENSE-SITES COLLECTION ===");
  try {
    const sSnap = await getDocs(collection(db, "license-sites"));
    console.log(`Found ${sSnap.size} documents in 'license-sites':`);
    sSnap.forEach(d => {
      console.log(`ID: ${d.id}`, JSON.stringify(d.data(), null, 2));
    });
  } catch (err: any) {
    console.error("Error fetching license-sites:", err.message);
  }

  console.log("\n=== 3. SEARCHING ORDERS COLLECTION ===");
  try {
    const oSnap = await getDocs(collection(db, "orders"));
    console.log(`Found ${oSnap.size} documents in 'orders':`);
    oSnap.forEach(d => {
      console.log(`ID: ${d.id}`, JSON.stringify(d.data(), null, 2));
    });
  } catch (err: any) {
    console.error("Error fetching orders:", err.message);
  }

  console.log("\n=== 4. SEARCHING ACTIVATIONS COLLECTION ===");
  try {
    const aSnap = await getDocs(collection(db, "activations"));
    console.log(`Found ${aSnap.size} documents in 'activations':`);
    aSnap.forEach(d => {
      console.log(`ID: ${d.id}`, JSON.stringify(d.data(), null, 2));
    });
  } catch (err: any) {
    console.error("Error fetching activations:", err.message);
  }

  process.exit(0);
}

main().catch(e => {
  console.error("Fatal:", e);
  process.exit(1);
});
