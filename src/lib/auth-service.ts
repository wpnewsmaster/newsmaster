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
    
    const role = email === "jeehadwp@gmail.com" ? "admin" : "customer";
    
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
    if (email === "guest" && password === "admin123") {
      return {
        uid: "guest-user-id",
        name: "Guest Explorer",
        email: "guest@demo.com",
        role: "customer",
        isGuest: true
      };
    }
    
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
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
