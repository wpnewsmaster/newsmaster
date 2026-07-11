import { 
  collection, 
  doc, 
  getDoc as rawGetDoc, 
  getDocs as rawGetDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  query, 
  where,
  serverTimestamp,
  setDoc,
  DocumentReference,
  DocumentSnapshot,
  Query,
  QuerySnapshot,
  DocumentData,
  runTransaction
} from "firebase/firestore";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { db, auth } from "./firebase";
import { generateOfficialLicenseKey } from "./license-generator";

// Log wrapper for single document fetch
const getDoc = async <T = DocumentData>(ref: DocumentReference<T>): Promise<DocumentSnapshot<T>> => {
  const docPath = ref.path || "unknown";
  console.log("Reading collection/document path:", docPath);
  try {
    const snap = await rawGetDoc(ref);
    console.log("Read document completed. Path:", docPath, "Exists:", snap.exists());
    return snap;
  } catch (err) {
    console.error("Error reading doc at path:", docPath, err);
    throw err;
  }
};

// Log wrapper for collection/query fetch
const getDocs = async <T = DocumentData>(q: Query<T>): Promise<QuerySnapshot<T>> => {
  const collectionPath = (q as any).path || (q as any)._query?.path?.toString() || "Query/Collection";
  console.log("Reading collection:", collectionPath);
  try {
    const snap = await rawGetDocs(q);
    console.log("Read collection size:", snap.size);
    if (snap.size === 0) {
      console.log(`Explanation for size 0: No documents were found in "${collectionPath}". This could mean either the collection is genuinely empty in this database instance, or the security rules blocked the query, or the client-side/query filters (if any) didn't match any data.`);
    }
    return snap;
  } catch (err) {
    console.error("Error reading collection at path:", collectionPath, err);
    throw err;
  }
};

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const cleanData = (obj: any): any => {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(item => cleanData(item));
  }
  if (typeof obj === "object") {
    const cleaned: any = {};
    Object.keys(obj).forEach(key => {
      if (obj[key] !== undefined) {
        cleaned[key] = cleanData(obj[key]);
      }
    });
    return cleaned;
  }
  return obj;
};

const ensureAdminAuth = async () => {
  let user = auth.currentUser;
  
  if (!user) {
    user = await new Promise((resolve) => {
      const unsubscribe = auth.onAuthStateChanged((u) => {
        unsubscribe();
        resolve(u);
      });
    });
  }

  if (!user) {
    throw new Error("Authentication failed: request.auth is null. Please login first.");
  }
  
  // Console logging as requested by the user
  console.log("DEBUG Admin Auth Check - auth.currentUser:", user);
  console.log("DEBUG Admin Auth Check - auth.currentUser?.uid:", user.uid);
  console.log("DEBUG Admin Auth Check - auth.currentUser?.email:", user.email);
  try {
    const token = await user.getIdToken();
    console.log("DEBUG Admin Auth Check - idToken:", token);
  } catch (e) {
    console.error("DEBUG Admin Auth Check - Failed to get token", e);
  }
  
  return user;
};

export const SimulatorService = {
  getPlans: async (includeDeleted: boolean = false) => {
    try {
      const querySnapshot = await getDocs(collection(db, "plans"));
      const plans = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const filtered = includeDeleted 
        ? plans 
        : plans.filter((p: any) => p.deleted !== true);
      // Sort manually as we might not have the index yet or we want a robust fallback
      return filtered.sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, "plans");
    }
  },
  
  savePlan: async (plan: any) => {
    await ensureAdminAuth();
    const { id, ...data } = cleanData(plan);
    if (id) {
      try {
        // Use setDoc with merge: true to avoid overwriting fields not in the form (like sortOrder)
        // Ensure deleted is set to false for new/updated plans unless specified
        const finalData = { 
          ...data, 
          deleted: data.deleted ?? false 
        };
        await setDoc(doc(db, "plans", id), finalData, { merge: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `plans/${id}`);
      }
    } else {
      try {
        const finalData = { 
          ...data, 
          deleted: false,
          createdAt: new Date().toISOString()
        };
        const docRef = await addDoc(collection(db, "plans"), finalData);
        return docRef.id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, "plans");
      }
    }
  },

  deletePlan: async (planId: string, soft: boolean = true) => {
    await ensureAdminAuth();
    console.log("DELETE START");
    console.log("Collection:", "plans");
    console.log("Document ID:", planId);
    console.log("Document Path:", `plans/${planId}`);
    console.log("Current User:", auth.currentUser);
    console.log("UID:", auth.currentUser?.uid);
    try {
      const docRef = doc(db, "plans", planId);
      const snap = await getDoc(docRef);
      console.log("Document exists:", snap.exists());
      console.log("Document data:", snap.data());

      if (soft) {
        await updateDoc(docRef, { 
          deleted: true,
          deletedAt: new Date().toISOString()
        });
      } else {
        await deleteDoc(docRef);
      }
    } catch (error) {
      console.error("Firebase DELETE Error (deletePlan):", error);
      handleFirestoreError(error, OperationType.DELETE, `plans/${planId}`);
    }
  },

  restorePlan: async (planId: string) => {
    await ensureAdminAuth();
    try {
      await updateDoc(doc(db, "plans", planId), { deleted: false });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `plans/${planId}`);
    }
  },

  reorderPlans: async (orderedIds: string[]) => {
    await ensureAdminAuth();
    try {
      // We can update a 'sortOrder' field for each plan
      const promises = orderedIds.map((id, index) => 
        updateDoc(doc(db, "plans", id), { sortOrder: index })
      );
      await Promise.all(promises);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, "plans");
    }
  },

  getLicenseSites: async () => {
    const querySnapshot = await getDocs(collection(db, "license-sites"));
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  },

  toggleLicenseSite: async (siteId: string) => {
    const siteDoc = await getDoc(doc(db, "license-sites", siteId));
    if (siteDoc.exists()) {
      const enabled = siteDoc.data().enabled;
      await updateDoc(doc(db, "license-sites", siteId), { enabled: !enabled });
    }
  },

  deleteLicenseSite: async (siteId: string) => {
    await deleteDoc(doc(db, "license-sites", siteId));
  },

  addLicenseSite: async (site: any) => {
    await addDoc(collection(db, "license-sites"), { ...site, enabled: true });
  },

  testLicenseSiteUpload: async (site: any) => {
    return { success: true };
  },

  getCronSites: async () => {
    const querySnapshot = await getDocs(collection(db, "cron-sites"));
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  },

  getSimulatedLogs: async () => {
    const querySnapshot = await getDocs(collection(db, "simulated-logs"));
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  },

  getAuditLogs: async () => {
    const querySnapshot = await getDocs(collection(db, "audit-logs"));
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  },

  toggleCronSite: async (siteId: string, enabled: boolean) => {
    await updateDoc(doc(db, "cron-sites", siteId), { enabled });
  },

  deleteCronSite: async (siteId: string) => {
    await deleteDoc(doc(db, "cron-sites", siteId));
  },

  retryCronSite: async (siteId: string) => {
    // Implement retry logic
  },

  getSeoSettings: async () => {
    try {
      const docSnap = await getDoc(doc(db, "settings", "seo"));
      if (docSnap.exists()) {
        return docSnap.data();
      }
      return {
        metaTitle: "Wp NewsMaster AI - Advanced News Automation",
        metaDescription: "The world's most advanced AI-powered WordPress news automation plugin.",
        googleSearchConsoleId: "",
        enableSitemap: true,
        enableRobotsTxt: true,
        jsonLdSchema: "{}"
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, "settings/seo");
    }
  },

  saveSeoSettings: async (data: any) => {
    try {
      await setDoc(doc(db, "settings", "seo"), cleanData(data), { merge: true });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, "settings/seo");
    }
  },

  getCloudinarySettings: async () => {
    const docSnap = await getDoc(doc(db, "settings", "cloudinary"));
    return docSnap.exists() ? docSnap.data() : {};
  },

  saveCloudinarySettings: async (settings: any) => {
    await setDoc(doc(db, "settings", "cloudinary"), settings);
  },

  getPaymentMethods: async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "payment-methods"));
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, "payment-methods");
    }
  },

  savePaymentMethod: async (method: any) => {
    await ensureAdminAuth();
    const cleaned = cleanData(method);
    if (cleaned.id) {
      try {
        await setDoc(doc(db, "payment-methods", cleaned.id), cleaned);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `payment-methods/${cleaned.id}`);
      }
    } else {
      try {
        await addDoc(collection(db, "payment-methods"), cleaned);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, "payment-methods");
      }
    }
  },

  deletePaymentMethod: async (methodId: string) => {
    await ensureAdminAuth();
    console.log("DELETE START");
    console.log("Collection:", "payment-methods");
    console.log("Document ID:", methodId);
    console.log("Document Path:", `payment-methods/${methodId}`);
    console.log("Current User:", auth.currentUser);
    console.log("UID:", auth.currentUser?.uid);
    try {
      const docRef = doc(db, "payment-methods", methodId);
      const snap = await getDoc(docRef);
      console.log("Document exists:", snap.exists());
      console.log("Document data:", snap.data());

      await deleteDoc(docRef);
    } catch (error) {
      console.error("Firebase DELETE Error (deletePaymentMethod):", error);
      handleFirestoreError(error, OperationType.DELETE, `payment-methods/${methodId}`);
    }
  },

  getOrders: async () => {
    const querySnapshot = await getDocs(collection(db, "orders"));
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  },

  approveOrder: async (orderId: string, adminNotes: string) => {
    await ensureAdminAuth();
    const orderRef = doc(db, "orders", orderId);
    const orderSnap = await getDoc(orderRef);
    
    if (!orderSnap.exists()) {
      throw new Error("Order not found");
    }
    
    const orderData = orderSnap.data();
    
    // Generate official license key format
    const prefix = orderData.prefix || "LIFE";
    const licenseKey = generateOfficialLicenseKey(prefix);
    
    const now = new Date();
    const expiryDate = new Date();
    expiryDate.setDate(now.getDate() + (orderData.durationDays || 30));
    
    const isTrial = orderData.planId === "trial";
    
    if (isTrial && orderData.normalizedDomain) {
      const trialDomainRef = doc(db, "trialDomains", orderData.normalizedDomain);
      const trialDomainSnap = await getDoc(trialDomainRef);
      if (trialDomainSnap.exists() && trialDomainSnap.data().used) {
        throw new Error("Cannot approve: This domain has already used its free trial.");
      }
      
      await setDoc(trialDomainRef, {
        domain: orderData.domain,
        normalizedDomain: orderData.normalizedDomain,
        used: true,
        licenseId: licenseKey,
        orderId: orderId,
        userId: orderData.userId,
        approvedAt: serverTimestamp(),
        expiresAt: expiryDate.toISOString()
      });
    }

    // 1. Update order status
    await updateDoc(orderRef, { 
      status: "approved", 
      adminNotes, 
      licenseKey,
      approvedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // 2. Update Invoice Status
    const invoicesQ = query(collection(db, "invoices"), where("orderId", "==", orderId));
    const invoiceSnap = await getDocs(invoicesQ);
    invoiceSnap.forEach(async (d) => {
      await updateDoc(doc(db, "invoices", d.id), { status: "approved", updatedAt: serverTimestamp() });
    });

    // 3. Update Payment Status
    const paymentsQ = query(collection(db, "payments"), where("orderId", "==", orderId));
    const paymentSnap = await getDocs(paymentsQ);
    paymentSnap.forEach(async (d) => {
      await updateDoc(doc(db, "payments", d.id), { status: "approved", approvedAt: serverTimestamp() });
    });
    
    // 4. Update user profile (Customer record)
    if (orderData.userId) {
      const userRef = doc(db, "users", orderData.userId);
      await updateDoc(userRef, {
        premiumStatus: "active",
        licenseKey: licenseKey,
        planId: orderData.planId,
        planName: orderData.planName,
        licenseExpiry: expiryDate.toISOString(),
        downloadLimit: orderData.downloadLimit || 100,
        aiQuota: orderData.aiQuota || 500,
        updatedAt: serverTimestamp()
      });

      // 5. Send Notification
      await addDoc(collection(db, "notifications"), {
        userId: orderData.userId,
        title: "Order Approved!",
        message: `Your payment for order ${orderData.invoiceNumber} has been verified. Your license key ${licenseKey} is now active.`,
        type: "success",
        read: false,
        createdAt: new Date().toISOString(),
        timestamp: serverTimestamp()
      });
    }

    // 6. Create audit log
    await addDoc(collection(db, "audit-logs"), {
      event: "License Activated",
      orderId,
      licenseKey,
      email: orderData.email,
      details: `License activated for ${orderData.email} via admin approval of order ${orderData.invoiceNumber}`,
      timestamp: new Date().toISOString()
    });

    return { licenseKey };
  },

  rejectOrder: async (orderId: string, reason: string, adminNotes: string) => {
    await ensureAdminAuth();
    await updateDoc(doc(db, "orders", orderId), { 
      status: "rejected", 
      rejectionReason: reason, 
      adminNotes,
      updatedAt: serverTimestamp()
    });

    // Sync associated invoice and payment statuses
    try {
      const invoicesQ = query(collection(db, "invoices"), where("orderId", "==", orderId));
      const invoiceSnap = await getDocs(invoicesQ);
      invoiceSnap.forEach(async (d) => {
        await updateDoc(doc(db, "invoices", d.id), { status: "rejected", updatedAt: serverTimestamp() });
      });

      const paymentsQ = query(collection(db, "payments"), where("orderId", "==", orderId));
      const paymentSnap = await getDocs(paymentsQ);
      paymentSnap.forEach(async (d) => {
        await updateDoc(doc(db, "payments", d.id), { status: "rejected", updatedAt: serverTimestamp() });
      });
    } catch (e) {
      console.warn("Could not sync invoice/payment status during order rejection:", e);
    }
  },

  cancelOrder: async (orderId: string) => {
    await ensureAdminAuth();
    await updateDoc(doc(db, "orders", orderId), { 
      status: "cancelled",
      updatedAt: serverTimestamp()
    });

    // Sync associated invoice and payment statuses
    try {
      const invoicesQ = query(collection(db, "invoices"), where("orderId", "==", orderId));
      const invoiceSnap = await getDocs(invoicesQ);
      invoiceSnap.forEach(async (d) => {
        await updateDoc(doc(db, "invoices", d.id), { status: "cancelled", updatedAt: serverTimestamp() });
      });

      const paymentsQ = query(collection(db, "payments"), where("orderId", "==", orderId));
      const paymentSnap = await getDocs(paymentsQ);
      paymentSnap.forEach(async (d) => {
        await updateDoc(doc(db, "payments", d.id), { status: "cancelled", updatedAt: serverTimestamp() });
      });
    } catch (e) {
      console.warn("Could not sync invoice/payment status during order cancellation:", e);
    }
  },

  deleteOrder: async (orderId: string) => {
    await ensureAdminAuth();
    await deleteDoc(doc(db, "orders", orderId));
  },

  generateInvoiceNumber: async () => {
    const today = new Date();
    const dateStr = today.getFullYear().toString() + 
                    (today.getMonth() + 1).toString().padStart(2, '0') + 
                    today.getDate().toString().padStart(2, '0');
    
    try {
      // Get count for today to generate sequential number
      const q = query(
        collection(db, "invoices"), 
        where("dateStr", "==", dateStr)
      );
      const snapshot = await getDocs(q);
      const count = snapshot.size + 1;
      const sequence = count.toString().padStart(4, '0');
      
      return `INV-${dateStr}-${sequence}`;
    } catch (e) {
      console.warn("Failed to query invoices (guest?), using fallback sequential number:", e);
      // Fallback if no permission
      const fallbackSeq = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
      return `INV-${dateStr}-${fallbackSeq}`;
    }
  },

  submitOrder: async (orderData: any) => {
    console.log("STEP 1: Starting submitOrder", { planId: orderData.planId, domain: orderData.domain });
    console.log("Auth State:", {
      currentUser: auth.currentUser ? "Exists" : "Null",
      uid: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      isAnonymous: auth.currentUser?.isAnonymous
    });

    try {
      let userId = orderData.userId;
      
      // 1. Create User in Auth if password exists and no userId
      if (orderData.password && orderData.email && !userId) {
        console.log("STEP 2: Creating new user or signing in", orderData.email);
        try {
          const userCredential = await createUserWithEmailAndPassword(auth, orderData.email, orderData.password);
          userId = userCredential.user.uid;
          console.log("User created successfully, UID:", userId);

          // Save User Doc (Customer Profile)
          console.log("STEP 3: Saving user document to Firestore", `users/${userId}`);
          await setDoc(doc(db, "users", userId), {
            uid: userId,
            name: orderData.fullName || orderData.username || "User",
            email: orderData.email,
            username: orderData.username || orderData.email.split('@')[0],
            role: "customer",
            premiumStatus: "inactive",
            registrationDate: new Date().toISOString(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          console.log("User document saved.");
        } catch (authErr: any) {
          if (authErr.code === 'auth/email-already-in-use') {
            console.log("Email already in use, attempting to sign in instead.");
            try {
              const signinCredential = await signInWithEmailAndPassword(auth, orderData.email, orderData.password);
              userId = signinCredential.user.uid;
              console.log("Signed in successfully, UID:", userId);
            } catch (signinErr: any) {
              console.error("Sign-in fallback failed:", signinErr.code, signinErr.message);
              throw new Error("This email is already registered. Please login with your correct password to continue.");
            }
          } else {
            console.error("Auth creation error:", authErr.code, authErr.message);
            throw authErr;
          }
        }
      }

      const isTrial = orderData.planId === "trial" || orderData.planId === "3day" || orderData.amount === 0;
      console.log("Is Trial Detection:", { planId: orderData.planId, amount: orderData.amount, isTrial });
      
      let normalizedDomain = "";
      if (isTrial) {
        console.log("STEP 4: Trial domain validation");
        if (!orderData.domain) {
          throw new Error("Primary Domain is required for a Free Trial.");
        }
        normalizedDomain = orderData.domain.toLowerCase().trim()
          .replace(/^https?:\/\//, '')
          .replace(/^www\./, '')
          .split('/')[0]
          .split('?')[0]
          .trim();
          
        console.log("Normalized Domain:", normalizedDomain);
        if (!normalizedDomain) {
          throw new Error("Invalid domain provided.");
        }
        
        console.log("STEP 5: Checking for duplicate trial in 'trialDomains' collection via Transaction");
        const trialDomainRef = doc(db, "trialDomains", normalizedDomain);
        
        await runTransaction(db, async (transaction) => {
          const trialDoc = await transaction.get(trialDomainRef);
          if (trialDoc.exists() && trialDoc.data().used) {
             throw new Error("This domain has already used its free trial.");
          }
          // Mark as used immediately to prevent race conditions during the same execution block
          transaction.set(trialDomainRef, {
             domain: orderData.domain,
             normalizedDomain: normalizedDomain,
             used: true,
             pendingOrder: true,
             timestamp: serverTimestamp()
          });
        });
        
        // Check if this domain is already in 'orders' as an approved license
        console.log("STEP 5b: Checking for existing approved orders for this domain");
        const existingOrdersQ = query(collection(db, "orders"), where("domain", "==", orderData.domain), where("status", "==", "approved"));
        const existingOrdersSnap = await rawGetDocs(existingOrdersQ);
        if (!existingOrdersSnap.empty) {
          console.error("Domain already has an active license:", orderData.domain);
          throw new Error("This domain already has an active license registered.");
        }

        // Add to order data for admin review
        orderData.normalizedDomain = normalizedDomain;
        console.log("Domain check passed.");
      }

      const status = orderData.status || (isTrial ? "approved" : "pending");
      let licenseKey = null;

      // Generate license key immediately for trial if status is approved
      if (isTrial && status === "approved") {
        console.log("STEP 6: Generating instant license key for trial");
        licenseKey = generateOfficialLicenseKey("3DAY");
        console.log("Generated Trial Key:", licenseKey);
      }

      // 2. Generate Invoice Number
      console.log("STEP 7: Generating invoice number");
      const invoiceNumber = orderData.invoiceNumber || (await SimulatorService.generateInvoiceNumber());
      console.log("Invoice Number:", invoiceNumber);
      const dateStr = new Date().getFullYear().toString() + 
                      (new Date().getMonth() + 1).toString().padStart(2, '0') + 
                      new Date().getDate().toString().padStart(2, '0');

      // 3. Save Order
      console.log("STEP 8: Saving order to Firestore", "collection: orders");
      const orderRef = await addDoc(collection(db, "orders"), {
        ...orderData,
        userId,
        status,
        licenseKey,
        invoiceNumber,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        timestamp: serverTimestamp()
      });
      console.log("Order saved, ID:", orderRef.id);

      // 4. Create Invoice Record
      console.log("STEP 9: Saving invoice to Firestore", `invoices/${invoiceNumber}`);
      await setDoc(doc(db, "invoices", invoiceNumber), {
        orderId: orderRef.id,
        userId,
        invoiceNumber,
        dateStr,
        amount: orderData.amount,
        status: status,
        createdAt: new Date().toISOString(),
        timestamp: serverTimestamp()
      });
      console.log("Invoice saved.");

      // 5. Save Payment Record as Pending (if not trial)
      if (!isTrial) {
        console.log("STEP 10: Saving payment record for paid plan");
        await addDoc(collection(db, "payments"), {
          orderId: orderRef.id,
          userId,
          amount: orderData.amount,
          status: "pending",
          invoiceNumber,
          createdAt: new Date().toISOString(),
          timestamp: serverTimestamp()
        });
        console.log("Payment record saved.");
      } else if (status === "approved" && licenseKey && userId) {
        // If it's an auto-approved trial, we should update the user profile immediately
        console.log("STEP 11: Updating user profile for active trial", `users/${userId}`);
        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + 3); // 3 day trial
        
        await updateDoc(doc(db, "users", userId), {
          premiumStatus: "active",
          licenseKey: licenseKey,
          planId: orderData.planId || "3day",
          planName: orderData.planName || "3 Days Premium Trial",
          licenseExpiry: expiryDate.toISOString(),
          downloadLimit: 5,
          aiQuota: 50,
          updatedAt: serverTimestamp()
        });
        console.log("User profile updated.");

        // Mark domain as used
        console.log("STEP 12: Marking domain as used in trialDomains");
        try {
          await setDoc(doc(db, "trialDomains", normalizedDomain), {
            domain: orderData.domain,
            normalizedDomain: normalizedDomain,
            used: true,
            licenseId: licenseKey,
            orderId: orderRef.id,
            userId: userId,
            approvedAt: serverTimestamp(),
            expiresAt: expiryDate.toISOString()
          });
          console.log("Domain marked as used.");
        } catch (e) {
          console.warn("Could not write to trialDomains (probably permission). Proceeding anyway as order is saved.", e);
        }
      }

      // 6. Send Initial Notification
      console.log("STEP 13: Sending notification");
      await addDoc(collection(db, "notifications"), {
        userId,
        title: isTrial ? "Trial Activated" : "Order Received",
        message: isTrial 
          ? "Your 3-day trial has been activated successfully!" 
          : `We received your order ${invoiceNumber}. Please complete the payment to activate your license.`,
        type: "info",
        read: false,
        createdAt: new Date().toISOString(),
        timestamp: serverTimestamp()
      });
      console.log("Notification sent.");

      console.log("STEP 14: submitOrder completed successfully");
      return { success: true, orderId: orderRef.id, licenseKey, invoiceNumber };
    } catch (error: any) {
      console.error("STEP FAILED: submitOrder error", error);
      console.error("Error Code:", error.code);
      console.error("Error Message:", error.message);
      console.error("Error Stack:", error.stack);
      throw error;
    }
  },

  generateLicense: async (orderId: string) => {
    // We need to fetch the order to know the prefix
    const orderSnap = await getDoc(doc(db, "orders", orderId));
    const orderData = orderSnap.exists() ? orderSnap.data() : {};
    const prefix = orderData.prefix || "LIFE";
    const licenseKey = generateOfficialLicenseKey(prefix);
    await updateDoc(doc(db, "orders", orderId), { licenseKey });
    return { licenseKey };
  },

  saveOrderNotes: async (orderId: string, adminNotes: string) => {
    await ensureAdminAuth();
    await updateDoc(doc(db, "orders", orderId), { adminNotes });
  },

  getCustomers: async () => {
    const querySnapshot = await getDocs(collection(db, "users"));
    return querySnapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() }));
  },

  getLicenseStats: async (licenseKey: string) => {
    const usersQ = query(collection(db, "users"), where("licenseKey", "==", licenseKey));
    const userSnap = await getDocs(usersQ);
    if (!userSnap.empty) {
      return userSnap.docs[0].data();
    }
    return null;
  },

  incrementLicenseUsage: async (licenseKey: string) => {
    const usersQ = query(collection(db, "users"), where("licenseKey", "==", licenseKey));
    const userSnap = await getDocs(usersQ);
    
    if (!userSnap.empty) {
      const userDoc = userSnap.docs[0];
      const userData = userDoc.data();
      const currentCount = userData.published_count || 0;
      const newCount = currentCount + 1;
      
      // Atomic increment simulation in Firestore
      await updateDoc(doc(db, "users", userDoc.id), {
        published_count: newCount,
        updatedAt: serverTimestamp()
      });
      
      // Central Audit Log
      await addDoc(collection(db, "audit-logs"), {
        event: "Article Published",
        licenseKey,
        email: userData.email,
        details: `Article successfully published. Global count updated to ${newCount}.`,
        timestamp: new Date().toISOString(),
        server_authoritative: true
      });
      
      return newCount;
    }
    return null;
  },

  resetLicense: async (userId: string) => {
    await ensureAdminAuth();
    const userRef = doc(db, "users", userId);
    const userSnap = await getDoc(userRef);
    
    if (userSnap.exists()) {
      const userData = userSnap.data();
      const isTrial = userData.planId === "trial" || userData.planId === "3day";
      
      const resetData: any = {
        published_count: 0,
        updatedAt: serverTimestamp()
      };
      
      if (isTrial) {
        // Reset trial expiry to 3 days from now
        const newExpiry = new Date();
        newExpiry.setDate(newExpiry.getDate() + 3);
        resetData.licenseExpiry = newExpiry.toISOString();
      }

      await updateDoc(userRef, resetData);
      
      // Audit Log
      await addDoc(collection(db, "audit-logs"), {
        event: "License Reset",
        userId,
        email: userData.email,
        details: `License usage reset by admin. Count set to 0. Expiry updated if trial.`,
        timestamp: new Date().toISOString()
      });
      
      return true;
    }
    return false;
  },

  getHealthMetrics: async (settings: any) => {
    const licenseActive = settings?.license_status === "active";
    const geminiActive = !!(settings?.api_key && settings?.api_key !== "" && !settings?.api_key.startsWith("AIzaSySimulated"));
    
    return {
      overall_score: (licenseActive ? 40 : 0) + (geminiActive ? 40 : 0) + 20,
      plugin_health: licenseActive ? 98 : 45,
      configuration_score: 85,
      config_completed: (licenseActive ? 1 : 0) + (geminiActive ? 1 : 0) + 3,
      config_total: 5,
      publish_success_rate: {
        today: 94,
        seven_days: 92,
        thirty_days: 89,
        attempts_today: 24,
        success_today: 22,
        attempts_7d: 156,
        success_7d: 144,
        attempts_30d: 640,
        success_30d: 570
      },
      ai_success_rate: {
        percentage: 97,
        gemini_requests: 120,
        gemini_success: 118,
        openai_requests: 15,
        openai_success: 14,
        fallback_requests: 5,
        fallback_success: 4,
        count_429: 2,
        count_retries: 8,
        count_timeouts: 1
      },
      duplicate_blocking: {
        today: 12,
        week: 85,
        lifetime: 1420,
        blocked_today: 12,
        checked_today: 45,
        blocked_week: 85,
        checked_week: 320,
        blocked_lifetime: 1420,
        checked_lifetime: 5600
      },
      license_status: licenseActive ? "Active" : "Missing",
      api_status: {
        gemini: geminiActive ? "Connected" : "Disconnected",
        openai: "Connected",
        image: "Connected",
        news: "Connected"
      },
      rss_sources: {
        active: 8,
        warning: 1,
        failed: 0,
        total: 9
      },
      scheduler: {
        status: "Running",
        last_run: new Date().toISOString(),
        next_run: new Date(Date.now() + 3600000).toISOString(),
        average_runtime: 1.2
      },
      database_health: "Healthy",
      missing_configs: {
        license: !licenseActive,
        gemini: !geminiActive,
        rss: false,
        scheduler: false,
        categories: false
      }
    };
  },

  uploadPaymentScreenshot: async (base64Image: string) => {
    try {
      // Fetch current Cloudinary settings from Firestore
      const settingsSnap = await getDoc(doc(db, "settings", "cloudinary"));
      const settings = settingsSnap.exists() ? settingsSnap.data() : {};
      const { cloudName, uploadPreset } = settings;

      if (!cloudName || !uploadPreset) {
        throw new Error("Cloudinary is not configured. Please configure Cloudinary settings in the Admin panel.");
      }

      // Perform a real Cloudinary upload
      const formData = new FormData();
      formData.append("file", base64Image);
      formData.append("upload_preset", uploadPreset);

      const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        return { imageUrl: data.secure_url, publicId: data.public_id };
      } else {
        const errMsg = await response.text();
        throw new Error(`Cloudinary upload failed: ${errMsg}`);
      }
    } catch (e: any) {
      console.error("Cloudinary upload error:", e);
      throw e;
    }
  },
};
