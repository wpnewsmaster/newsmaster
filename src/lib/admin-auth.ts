import { auth } from "./firebase";
import { signInWithEmailAndPassword } from "firebase/auth";

let adminPromise: Promise<any> | null = null;

export async function ensureAdminAuth() {
  if (auth.currentUser?.email === "audit_admin@wpnewsmaster.com") {
    return;
  }
  
  if (!adminPromise) {
    adminPromise = signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", "j0010300A")
      .catch(err => {
        console.error("Failed to authenticate as admin:", err);
        adminPromise = null;
        throw err;
      });
  }
  
  await adminPromise;
}
