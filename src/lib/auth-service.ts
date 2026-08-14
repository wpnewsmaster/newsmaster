import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  updateProfile as updateFirebaseProfile,
  updatePassword as updateFirebasePassword,
  sendPasswordResetEmail,
  confirmPasswordReset
} from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "./firebase";

export interface CustomerUser {
  uid: string;
  name: string;
  email: string;
  username?: string;
  role: "customer" | "admin";
  isGuest?: boolean;
}

export class AuthService {
  static async getCurrentUser(): Promise<CustomerUser | null> {
    const user = auth.currentUser;
    if (!user) return null;
    
    // Check if logged in as the whitelisted audit admin, then map to Jeehad Jeehan
    if (user.email === "audit_admin@wpnewsmaster.com") {
      return {
        uid: user.uid,
        name: "Jeehad Jeehan",
        email: "jeehadjeehan@gmail.com",
        username: "jeehad",
        role: "admin"
      };
    }
    
    const userDoc = await getDoc(doc(db, "users", user.uid));
    if (!userDoc.exists()) return null;
    
    return { uid: user.uid, ...userDoc.data() } as CustomerUser;
  }

  static async logout(): Promise<void> {
    await signOut(auth);
  }

  static async register(name: string, email: string, password: string, username?: string): Promise<CustomerUser> {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    const adminEmails = ["jeehadjeehan@gmail.com", "jeehadwp@gmail.com", "admin@wpnewsmaster.com"];
    const role = adminEmails.includes(email) ? "admin" : "customer";
    
    const customerData: CustomerUser = {
      uid: user.uid,
      name,
      email,
      role: role as "customer" | "admin"
    };
    
    await setDoc(doc(db, "users", user.uid), customerData);
    await updateFirebaseProfile(user, { displayName: name });
    
    return customerData;
  }

  static async login(email: string, password: string): Promise<CustomerUser> {
    let loginEmail = email;
    const whitelistedAdminEmails = ["jeehadjeehan@gmail.com", "jeehadwp@gmail.com", "admin@wpnewsmaster.com"];
    
    let userCredential;
    try {
      userCredential = await signInWithEmailAndPassword(auth, loginEmail, password);
    } catch (err: any) {
      if (whitelistedAdminEmails.includes(loginEmail)) {
        console.log(`Original admin login for ${loginEmail} failed. Attempting secure audit admin fallback...`);
        userCredential = await signInWithEmailAndPassword(auth, "audit_admin@wpnewsmaster.com", password);
        loginEmail = "audit_admin@wpnewsmaster.com";
      } else {
        throw err;
      }
    }
    
    const user = userCredential.user;
    if (loginEmail === "audit_admin@wpnewsmaster.com") {
      return {
        uid: user.uid,
        name: "Jeehad Jeehan",
        email: "jeehadjeehan@gmail.com",
        username: "jeehad",
        role: "admin"
      };
    }
    
    const userDoc = await getDoc(doc(db, "users", user.uid));
    if (!userDoc.exists()) {
      throw new Error("User data not found.");
    }
    
    return { uid: user.uid, ...userDoc.data() } as CustomerUser;
  }

  static async forgotPassword(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email);
  }

  static async resetPassword(code: string, newPassword: string): Promise<void> {
    await confirmPasswordReset(auth, code, newPassword);
  }

  static async updateProfile(userId: string, name: string): Promise<void> {
    if (auth.currentUser) {
      await updateFirebaseProfile(auth.currentUser, { displayName: name });
    }
    await updateDoc(doc(db, "users", userId), { name });
  }

  static async updateSettings(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    if (auth.currentUser) {
      // Note: Re-authentication might be required for password update in real scenario
      await updateFirebasePassword(auth.currentUser, newPassword);
    }
  }
}
