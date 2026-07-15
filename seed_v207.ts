import { db, auth } from "./src/lib/firebase";
import { doc, setDoc } from "firebase/firestore";
import { signInWithEmailAndPassword } from "firebase/auth";

async function seed() {
  console.log("Authenticating...");
  await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A");
  console.log("Seeding plugin version settings for 2.0.7...");
  const docRef = doc(db, "settings", "pluginVersions");
  await setDoc(docRef, {
    gracePeriodEnabled: true,
    gracePeriodDays: 30,
    gracePeriodExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    minSupportedVersion: "1.0.0",
    latestVersion: "2.0.7", 
    updatedAt: new Date().toISOString()
  });
  console.log("Seeding completed!");
  process.exit(0);
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
