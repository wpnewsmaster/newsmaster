import { 
  collection, 
  doc, 
  getDoc as rawGetDoc, 
  getDocs as rawGetDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  runTransaction,
  query, 
  where,
  serverTimestamp,
  setDoc,
  DocumentReference,
  DocumentSnapshot,
  Query,
  QuerySnapshot,
  DocumentData
} from "firebase/firestore";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { db, auth } from "./firebase";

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

export function md5(string: string): string {
  function rotateLeft(lValue: number, iShiftBits: number) {
    return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits));
  }
  function addUnsigned(lX: number, lY: number) {
    const lX8 = lX & 0x80000000;
    const lY8 = lY & 0x80000000;
    const lX4 = lX & 0x40000000;
    const lY4 = lY & 0x40000000;
    const lResult = (lX & 0x3FFFFFFF) + (lY & 0x3FFFFFFF);
    if (lX4 & lY4) return lResult ^ 0x80000000 ^ lX8 ^ lY8;
    if (lX4 | lY4) {
      if (lResult & 0x40000000) return lResult ^ 0xC0000000 ^ lX8 ^ lY8;
      else return lResult ^ 0x40000000 ^ lX8 ^ lY8;
    } else return lResult ^ lX8 ^ lY8;
  }
  function F(x: number, y: number, z: number) { return (x & y) | (~x & z); }
  function G(x: number, y: number, z: number) { return (x & z) | (y & ~z); }
  function H(x: number, y: number, z: number) { return x ^ y ^ z; }
  function I(x: number, y: number, z: number) { return y ^ (x | ~z); }
  function FF(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(F(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function GG(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(G(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function HH(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(H(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function II(a: number, b: number, c: number, d: number, x: number, s: number, ac: number) {
    a = addUnsigned(a, addUnsigned(addUnsigned(I(b, c, d), x), ac));
    return addUnsigned(rotateLeft(a, s), b);
  }
  function convertToWordArray(str: string) {
    const lMessageLength = str.length;
    const lNumberOfWords_temp1 = lMessageLength + 8;
    const lNumberOfWords_temp2 = (lNumberOfWords_temp1 - (lNumberOfWords_temp1 % 64)) / 64;
    const lNumberOfWords = (lNumberOfWords_temp2 + 1) * 16;
    const lWordArray = Array(lNumberOfWords).fill(0);
    let lByteCount = 0;
    while (lByteCount < lMessageLength) {
      const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
      const lBytePosition = (lByteCount % 4) * 8;
      lWordArray[lWordCount] = lWordArray[lWordCount] | (str.charCodeAt(lByteCount) << lBytePosition);
      lByteCount++;
    }
    const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
    const lBytePosition = (lByteCount % 4) * 8;
    lWordArray[lWordCount] = lWordArray[lWordCount] | (0x80 << lBytePosition);
    lWordArray[lNumberOfWords - 2] = lMessageLength << 3;
    lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29;
    return lWordArray;
  }
  function wordToHex(lValue: number) {
    let WordToHexValue = "";
    for (let lCount = 0; lCount <= 3; lCount++) {
      const lByte = (lValue >>> (lCount * 8)) & 255;
      const WordToHexValue_temp = "0" + lByte.toString(16);
      WordToHexValue = WordToHexValue + WordToHexValue_temp.substring(WordToHexValue_temp.length - 2);
    }
    return WordToHexValue;
  }
  let x = convertToWordArray(string);
  let a = 0x67452301; let b = 0xEFCDAB89; let c = 0x98BADCFE; let d = 0x10325476;
  const S11 = 7, S12 = 12, S13 = 17, S14 = 22;
  const S21 = 5, S22 = 9, S23 = 14, S24 = 20;
  const S31 = 4, S32 = 11, S33 = 16, S34 = 23;
  const S41 = 6, S42 = 10, S43 = 15, S44 = 21;
  for (let k = 0; k < x.length; k += 16) {
    const AA = a; const BB = b; const CC = c; const DD = d;
    a = FF(a, b, c, d, x[k + 0], S11, 0xD76AA478); d = FF(d, a, b, c, x[k + 1], S12, 0xE8C7B756); c = FF(c, d, a, b, x[k + 2], S13, 0x242070DB); b = FF(b, c, d, a, x[k + 3], S14, 0xC1BDCEEE);
    a = FF(a, b, c, d, x[k + 4], S11, 0xF57C0FAF); d = FF(d, a, b, c, x[k + 5], S12, 0x4787C62A); c = FF(c, d, a, b, x[k + 6], S13, 0xA8304613); b = FF(b, c, d, a, x[k + 7], S14, 0xFD469501);
    a = FF(a, b, c, d, x[k + 8], S11, 0x698098D8); d = FF(d, a, b, c, x[k + 9], S12, 0x8B44F7AF); c = FF(c, d, a, b, x[k + 10], S13, 0xFFFF5BB1); b = FF(b, c, d, a, x[k + 11], S14, 0x895CD7BE);
    a = FF(a, b, c, d, x[k + 12], S11, 0x6B901122); d = FF(d, a, b, c, x[k + 13], S12, 0xFD987193); c = FF(c, d, a, b, x[k + 14], S13, 0xA679438E); b = FF(b, c, d, a, x[k + 15], S14, 0x49B40821);
    a = GG(a, b, c, d, x[k + 1], S21, 0xF61E2562); d = GG(d, a, b, c, x[k + 6], S22, 0xC040B340); c = GG(c, d, a, b, x[k + 11], S23, 0x265E5A51); b = GG(b, c, d, a, x[k + 0], S24, 0xE9B6C7AA);
    a = GG(a, b, c, d, x[k + 5], S21, 0xD62F105D); d = GG(d, a, b, c, x[k + 10], S22, 0x2441453); c = GG(c, d, a, b, x[k + 15], S23, 0xD8A1E681); b = GG(b, c, d, a, x[k + 4], S24, 0xE7D3FBC8);
    a = GG(a, b, c, d, x[k + 9], S21, 0x21E1CDE6); d = GG(d, a, b, c, x[k + 14], S22, 0xC33707D6); c = GG(c, d, a, b, x[k + 3], S23, 0xF4D50D87); b = GG(b, c, d, a, x[k + 8], S24, 0x455A14ED);
    a = GG(a, b, c, d, x[k + 13], S21, 0xA9E3E905); d = GG(d, a, b, c, x[k + 2], S22, 0xFCEFA3F8); c = GG(c, d, a, b, x[k + 7], S23, 0x676F02D9); b = GG(b, c, d, a, x[k + 12], S24, 0x8D2A4C8A);
    a = HH(a, b, c, d, x[k + 5], S31, 0xFFFA3942); d = HH(d, a, b, c, x[k + 8], S32, 0x8771F681); c = HH(c, d, a, b, x[k + 11], S33, 0x6D9D6122); b = HH(b, c, d, a, x[k + 14], S34, 0xFDE5380C);
    a = HH(a, b, c, d, x[k + 1], S31, 0xA4BEEA44); d = HH(d, a, b, c, x[k + 4], S32, 0x4BDECFA9); c = HH(c, d, a, b, x[k + 7], S33, 0xF6BB4B60); b = HH(b, c, d, a, x[k + 10], S34, 0xBEBFBC70);
    a = HH(a, b, c, d, x[k + 13], S31, 0x289B7EC6); d = HH(d, a, b, c, x[k + 0], S32, 0xEAA127FA); c = HH(c, d, a, b, x[k + 3], S33, 0xD4EF3085); b = HH(b, c, d, a, x[k + 6], S34, 0x4881D05);
    a = HH(a, b, c, d, x[k + 9], S31, 0xD9D4D039); d = HH(d, a, b, c, x[k + 12], S32, 0xE6DB99E5); c = HH(c, d, a, b, x[k + 15], S33, 0x1FA27CF8); b = HH(b, c, d, a, x[k + 2], S34, 0xC4AC5665);
    a = II(a, b, c, d, x[k + 0], S41, 0xF4292244); d = II(d, a, b, c, x[k + 7], S42, 0x432AFF97); c = II(c, d, a, b, x[k + 14], S43, 0xAB9423A7); b = II(b, c, d, a, x[k + 5], S44, 0xFC93A039);
    a = II(a, b, c, d, x[k + 12], S41, 0x655B59C3); d = II(d, a, b, c, x[k + 3], S42, 0x8F0CCC92); c = II(c, d, a, b, x[k + 10], S43, 0xFFEFF47D); b = II(b, c, d, a, x[k + 1], S44, 0x85845DD1);
    a = II(a, b, c, d, x[k + 8], S41, 0x6FA87E4F); d = II(d, a, b, c, x[k + 15], S42, 0xFE2CE6E0); c = II(c, d, a, b, x[k + 6], S43, 0xA3014314); b = II(b, c, d, a, x[k + 13], S44, 0x4E0811A1);
    a = II(a, b, c, d, x[k + 4], S41, 0xF7537E82); d = II(d, a, b, c, x[k + 11], S42, 0xBD3AF235); c = II(c, d, a, b, x[k + 2], S43, 0x2AD7D2BB); b = II(b, c, d, a, x[k + 9], S44, 0xEB86D391);
    a = addUnsigned(a, AA); b = addUnsigned(b, BB); c = addUnsigned(c, CC); d = addUnsigned(d, DD);
  }
  const temp = wordToHex(a) + wordToHex(b) + wordToHex(c) + wordToHex(d);
  return temp.toLowerCase();
}

export function generateOfficialWPMSLicense(planId: string): string {
  let prefix = "1MON";
  const p = planId ? planId.toLowerCase() : "1mon";
  if (p === "lifetime" || p === "life") prefix = "LIFE";
  else if (p === "3day" || p === "trial") prefix = "3DAY";
  else if (p === "1mon") prefix = "1MON";
  else if (p === "3mon") prefix = "3MON";
  else if (p === "6mon") prefix = "6MON";
  else if (p === "1yer" || p === "1year" || p === "yearly") prefix = "1YER";
  else if (p === "3yer" || p === "3year") prefix = "3YER";
  
  const randPart1 = (Math.random().toString(36).substring(2, 6) + "ABCD").substring(0, 4).toUpperCase();
  const randPart2 = (Math.random().toString(36).substring(2, 6) + "EFGH").substring(0, 4).toUpperCase();
  
  const salt = "WPMS_SEC_SALT_2026";
  const stringToHash = prefix + randPart1 + randPart2 + salt;
  const checksum = md5(stringToHash).substring(0, 4).toUpperCase();
  
  return `WPMS-${prefix}-${randPart1}-${randPart2}-${checksum}`;
}

export const SimulatorService = {
  getPluginVersionSettings: async () => {
    const docRef = doc(db, "settings", "pluginVersions");
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return docSnap.data();
    }
    // Defaults
    return {
      gracePeriodEnabled: true,
      gracePeriodDays: 30,
      gracePeriodExpiresAt: "",
      minSupportedVersion: "1.0.0",
      latestVersion: "1.0.0"
    };
  },

  updatePluginVersionSettings: async (settings: any) => {
    await ensureAdminAuth();
    const docRef = doc(db, "settings", "pluginVersions");
    await setDoc(docRef, {
      ...settings,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  },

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
    
    // Generate license key based on the official WPMS format
    const licenseKey = generateOfficialWPMSLicense(orderData.planId || "1mon");
    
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
      
      // Calculate news quota based on plan
      let includedNews = 0;
      let bonusNews = 0;
      
      if (orderData.planId === "3day") {
        includedNews = 30;
      } else if (orderData.planId === "1mon") {
        includedNews = 400;
        bonusNews = 50;
      } else if (orderData.planId === "3mon") {
        includedNews = 1100;
        bonusNews = 100;
      } else if (orderData.planId === "6mon") {
        includedNews = 5000;
        bonusNews = 200;
      } else {
        includedNews = orderData.aiQuota || 500;
      }

      await updateDoc(userRef, {
        premiumStatus: "active",
        licenseKey: licenseKey,
        planId: orderData.planId,
        planName: orderData.planName,
        licenseExpiry: expiryDate.toISOString(),
        downloadLimit: orderData.downloadLimit || 100,
        aiQuota: orderData.aiQuota || 500,
        includedNews,
        bonusNews,
        totalNewsQuota: includedNews + bonusNews,
        usedNews: 0,
        remainingNews: includedNews + bonusNews,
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
        licenseKey = generateOfficialWPMSLicense("3day");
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
    const orderRef = doc(db, "orders", orderId);
    const orderSnap = await getDoc(orderRef);
    if (!orderSnap.exists()) {
      throw new Error("Order not found");
    }
    const orderData = orderSnap.data();
    const licenseKey = generateOfficialWPMSLicense(orderData.planId || "1mon");
    await updateDoc(orderRef, { licenseKey });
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

  normalizeDomain: (domain: string): string => {
    if (!domain) return "";
    let d = domain.toLowerCase().trim();
    d = d.replace(/^https?:\/\//, "");
    d = d.replace(/^www\./, "");
    d = d.split('/')[0];
    return d;
  },

  calculateExpiry: (planId: string, activatedAtDate: Date): Date | null => {
    const expiresAt = new Date(activatedAtDate);
    const p = planId.toLowerCase();
    if (p.includes("3day") || p.includes("trial")) expiresAt.setDate(expiresAt.getDate() + 3);
    else if (p.includes("1mon")) expiresAt.setMonth(expiresAt.getMonth() + 1);
    else if (p.includes("3mon")) expiresAt.setMonth(expiresAt.getMonth() + 3);
    else if (p.includes("6mon")) expiresAt.setMonth(expiresAt.getMonth() + 6);
    else if (p.includes("1yer") || p.includes("yearly")) expiresAt.setFullYear(expiresAt.getFullYear() + 1);
    else if (p.includes("3yer")) expiresAt.setFullYear(expiresAt.getFullYear() + 3);
    else if (p.includes("life")) return null; // never expires
    else expiresAt.setMonth(expiresAt.getMonth() + 1); // default 1 month
    return expiresAt;
  },

  compareVersions: (v1: string, v2: string): number => {
    if (!v1 || !v2) return 0;
    const parts1 = v1.split('.').map(Number);
    const parts2 = v2.split('.').map(Number);
    const len = Math.max(parts1.length, parts2.length);
    for (let i = 0; i < len; i++) {
      const p1 = parts1[i] || 0;
      const p2 = parts2[i] || 0;
      if (p1 > p2) return 1;
      if (p1 < p2) return -1;
    }
    return 0;
  },

  checkPluginVersion: async (pluginVersion: string): Promise<{ allowed: boolean, updateRequired: boolean, warningMessage?: string }> => {
    // If not provided, we might allow it or fail. Let's allow but warn.
    if (!pluginVersion || pluginVersion === 'legacy' || pluginVersion === 'unknown') {
      pluginVersion = "0.0.0";
    }

    const settings = await SimulatorService.getPluginVersionSettings();
    if (!settings) return { allowed: true, updateRequired: false };

    const minVersion = settings.minSupportedVersion || "1.0.0";
    const gracePeriodEnabled = settings.gracePeriodEnabled !== false;
    const graceExpiresAt = settings.gracePeriodExpiresAt ? new Date(settings.gracePeriodExpiresAt) : null;
    const latestVersion = settings.latestVersion || minVersion;

    const isBelowMin = SimulatorService.compareVersions(pluginVersion, minVersion) < 0;

    if (isBelowMin) {
      if (gracePeriodEnabled && graceExpiresAt && graceExpiresAt > new Date()) {
        return {
          allowed: true,
          updateRequired: false,
          warningMessage: `You are using an outdated version of WP NewsMaster (v${pluginVersion}). Please update to v${latestVersion} before ${graceExpiresAt.toLocaleDateString()} to avoid service interruption.`
        };
      } else {
        return {
          allowed: false,
          updateRequired: true,
          warningMessage: `UPDATE_REQUIRED: Your WP NewsMaster plugin (v${pluginVersion}) is no longer supported. Please update to v${latestVersion} to continue using the service.`
        };
      }
    }

    return { allowed: true, updateRequired: false };
  },

  logFailedActivation: async (orderDoc: any, domain: string, ip: string, reason: string, pluginVersion: string) => {
    const history = orderDoc.data().failedAttemptsLog || [];
    history.unshift({
      timestamp: new Date().toISOString(),
      domain,
      ip,
      reason,
      pluginVersion
    });
    await updateDoc(doc(db, "orders", orderDoc.id), {
      failedAttemptsLog: history.slice(0, 50)
    });
  },

  bindLicenseDomain: async (licenseKey: string, domain: string) => {
    // Wrapper for App.tsx compatibility
    return await SimulatorService.activateLicense(licenseKey, domain, "2.0.7", "127.0.0.1");
  },

  activateLicense: async (licenseKey: string, domain: string, pluginVersion: string, ip: string): Promise<{ success: boolean; data?: any; error?: string, warning?: string }> => {
    try {
      const ordersQ = query(collection(db, "orders"), where("licenseKey", "==", licenseKey));
      const orderSnap = await getDocs(ordersQ);
      
      if (orderSnap.empty) {
        return { success: false, error: "License key not found or invalid." };
      }
      
      const orderDoc = orderSnap.docs[0];
      const orderData = orderDoc.data();
      const normalizedDomain = SimulatorService.normalizeDomain(domain);

      const versionCheck = await SimulatorService.checkPluginVersion(pluginVersion);
      if (!versionCheck.allowed) {
        await SimulatorService.logFailedActivation(orderDoc, normalizedDomain, ip, "Unsupported plugin version", pluginVersion);
        return { success: false, error: versionCheck.warningMessage };
      }
      
      if (orderData.status !== "approved" && orderData.status !== "active") {
        await SimulatorService.logFailedActivation(orderDoc, normalizedDomain, ip, "License not approved", pluginVersion);
        return { success: false, error: "License key is not active or pending approval." };
      }
      
      const now = new Date();
      let activatedAt = orderData.activatedAt;
      let expiresAt = orderData.expiresAt;
      
      if (!orderData.boundDomain) {
        if (!activatedAt) {
          activatedAt = now.toISOString();
        }
        
        if (!expiresAt) {
          const expiryDate = SimulatorService.calculateExpiry(orderData.planId || "1mon", new Date(activatedAt));
          expiresAt = expiryDate ? expiryDate.toISOString() : "Lifetime";
        }
        
        await updateDoc(doc(db, "orders", orderDoc.id), {
          boundDomain: normalizedDomain,
          activatedAt: activatedAt,
          expiresAt: expiresAt,
          status: "active",
          lastSeen: now.toISOString(),
          lastValidatedAt: now.toISOString(),
          pluginVersion: pluginVersion || "unknown"
        });
        
        return { 
          success: true, 
          warning: versionCheck.warningMessage,
          data: { 
            status: "active", 
            expiresAt, 
            activatedAt, 
            boundDomain: normalizedDomain,
            planName: orderData.planName || orderData.planId
          } 
        };
      }
      
      const storedDomain = SimulatorService.normalizeDomain(orderData.boundDomain);
      if (storedDomain === normalizedDomain) {
         await updateDoc(doc(db, "orders", orderDoc.id), {
           lastSeen: now.toISOString(),
           lastValidatedAt: now.toISOString(),
           pluginVersion: pluginVersion || orderData.pluginVersion || "unknown"
         });
         return { 
           success: true, 
           warning: versionCheck.warningMessage,
           data: { 
             status: "active", 
             expiresAt: orderData.expiresAt || "Lifetime", 
             activatedAt: orderData.activatedAt, 
             boundDomain: storedDomain,
             planName: orderData.planName || orderData.planId
           } 
         };
      } else {
         await SimulatorService.logFailedActivation(orderDoc, normalizedDomain, ip, `Domain mismatch. Bound to ${orderData.boundDomain}`, pluginVersion);
         return {
            success: false,
            error: `This license is already activated on another website.\n\nRegistered Domain:\n${orderData.boundDomain}\n\nA single WP NewsMaster license can only be used on one website.\n\nIf you need to move your license to another website, please deactivate it from the current website first or contact support.`
         };
      }
    } catch (err: any) {
      console.error("Activation error:", err);
      return { success: false, error: err.message };
    }
  },

  validateLicense: async (licenseKey: string, domain: string, pluginVersion: string, ip: string): Promise<{ success: boolean; data?: any; error?: string, warning?: string }> => {
    try {
      const ordersQ = query(collection(db, "orders"), where("licenseKey", "==", licenseKey));
      const orderSnap = await getDocs(ordersQ);
      
      if (orderSnap.empty) {
        return { success: false, error: "License key not found or invalid." };
      }
      
      const orderDoc = orderSnap.docs[0];
      const orderData = orderDoc.data();
      const normalizedDomain = SimulatorService.normalizeDomain(domain);

      const versionCheck = await SimulatorService.checkPluginVersion(pluginVersion);
      if (!versionCheck.allowed) {
        await SimulatorService.logFailedActivation(orderDoc, normalizedDomain, ip, "Unsupported plugin version (validate)", pluginVersion);
        return { success: false, error: versionCheck.warningMessage };
      }
      
      if (orderData.status !== "active") {
        return { success: false, error: `License status is ${orderData.status}` };
      }
      
      if (!orderData.boundDomain) {
         return { success: false, error: "License is not bound to any domain." };
      }
      
      const storedDomain = SimulatorService.normalizeDomain(orderData.boundDomain);
      if (storedDomain !== normalizedDomain) {
         await SimulatorService.logFailedActivation(orderDoc, normalizedDomain, ip, `Validation failed due to domain mismatch`, pluginVersion);
         return { success: false, error: `Domain mismatch. This license is bound to ${orderData.boundDomain}.` };
      }
      
      if (orderData.expiresAt && orderData.expiresAt !== "Lifetime") {
        if (new Date(orderData.expiresAt) < new Date()) {
          await updateDoc(doc(db, "orders", orderDoc.id), {
            status: "expired",
            lastSeen: new Date().toISOString()
          });
          return { success: false, error: "License has expired." };
        }
      }
      
      await updateDoc(doc(db, "orders", orderDoc.id), {
        lastSeen: new Date().toISOString(),
        lastValidatedAt: new Date().toISOString(),
        pluginVersion: pluginVersion || orderData.pluginVersion || "unknown"
      });
      
      return { 
        success: true, 
        warning: versionCheck.warningMessage,
        data: { 
          status: "active", 
          expiresAt: orderData.expiresAt, 
          activatedAt: orderData.activatedAt, 
          boundDomain: storedDomain,
          planName: orderData.planName || orderData.planId
        } 
      };
      
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  getLicenseStats: async (licenseKey: string) => {
    const ordersQ = query(collection(db, "orders"), where("licenseKey", "==", licenseKey));
    const orderSnap = await getDocs(ordersQ);
    if (!orderSnap.empty) {
      return orderSnap.docs[0].data();
    }
    return null;
  },

  incrementLicenseUsage: async (licenseKey: string) => {
    const ordersQ = query(collection(db, "orders"), where("licenseKey", "==", licenseKey));
    const orderSnap = await getDocs(ordersQ);
    
    if (!orderSnap.empty) {
      const orderDoc = orderSnap.docs[0];
      const orderData = orderDoc.data();
      const currentCount = orderData.published_count || 0;
      const newCount = currentCount + 1;
      
      await updateDoc(doc(db, "orders", orderDoc.id), {
        published_count: newCount,
        updatedAt: serverTimestamp()
      });
      
      // Central Audit Log
      await addDoc(collection(db, "audit-logs"), {
        event: "Article Published",
        licenseKey,
        email: orderData.email || "Unknown",
        details: `Article successfully published. Global count updated to ${newCount}.`,
        timestamp: new Date().toISOString(),
        server_authoritative: true
      });
      
      return newCount;
    }
    return null;
  },

  resetLicenseBinding: async (orderId: string) => {
    await ensureAdminAuth();
    const orderRef = doc(db, "orders", orderId);
    const snap = await getDoc(orderRef);
    if (snap.exists()) {
      const orderData = snap.data();
      const oldDomain = orderData.boundDomain;
      await updateDoc(orderRef, {
        boundDomain: null,
        updatedAt: new Date().toISOString()
      });

      // Audit Log
      await addDoc(collection(db, "audit-logs"), {
        event: "License Deactivated",
        licenseKey: orderData.licenseKey,
        email: orderData.email || "Unknown",
        details: `Domain ${oldDomain} unbound from license by administrator. Ready for transfer.`,
        timestamp: new Date().toISOString(),
        server_authoritative: true
      });
    }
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
      },
      license_metrics: {
        total_active: 842,
        total_expired: 124,
        total_suspended: 15,
        version_distribution: {
          "5.0.0": 650,
          "4.9.5": 142,
          "4.8.0": 50
        }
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

  getNewsQuota: async (licenseKey: string) => {
    const q = query(collection(db, "orders"), where("licenseKey", "==", licenseKey));
    const snap = await getDocs(q);
    if (snap.empty) throw new Error("License not found or not activated");
    
    const data = snap.docs[0].data();
    return {
      planId: data.planId || "unknown",
      planName: data.planName || "Standard",
      includedNews: data.aiQuota || 30,
      bonusNews: data.bonusNews || 0,
      totalNewsQuota: data.aiQuota || 30,
      usedNews: data.usedNews || 0,
      remainingNews: data.remainingNews ?? (data.aiQuota || 30),
      history: data.history || []
    };
  },

  consumeNewsQuota: async (licenseKey: string, domain: string) => {
    const q = query(collection(db, "orders"), where("licenseKey", "==", licenseKey));
    const snap = await getDocs(q);
    if (snap.empty) throw new Error("License not found or not activated");
    
    const orderDoc = snap.docs[0];
    const orderRef = doc(db, "orders", orderDoc.id);

    return await runTransaction(db, async (transaction) => {
      const freshSnap = await transaction.get(orderRef);
      if (!freshSnap.exists()) throw new Error("License document lost");
      
      const data = freshSnap.data();
      const total = data.aiQuota || 30;
      const used = data.usedNews || 0;
      
      if (used >= total) {
        throw new Error("Quota exceeded. Please upgrade your plan.");
      }

      const newUsed = used + 1;
      const newRemaining = Math.max(0, total - newUsed);
      const timestamp = new Date().toISOString();

      const historyEntry = {
        timestamp,
        action: "news_rewrite",
        domain,
        newTotalUsed: newUsed
      };

      const history = data.history || [];
      const updatedHistory = [historyEntry, ...history].slice(0, 50); // Keep last 50

      transaction.update(orderRef, {
        usedNews: newUsed,
        remainingNews: newRemaining,
        history: updatedHistory,
        lastSeen: serverTimestamp()
      });

      // Also sync back to user profile if linked
      const usersQ = query(collection(db, "users"), where("licenseKey", "==", licenseKey));
      const userSnap = await getDocs(usersQ);
      if (!userSnap.empty) {
        const userRef = doc(db, "users", userSnap.docs[0].id);
        transaction.update(userRef, {
          usedNews: newUsed,
          remainingNews: newRemaining
        });
      }

      return { usedNews: newUsed, remainingNews: newRemaining };
    });
  },

  resetNewsQuota: async (licenseKey: string) => {
    await ensureAdminAuth();
    const q = query(collection(db, "orders"), where("licenseKey", "==", licenseKey));
    const snap = await getDocs(q);
    if (snap.empty) throw new Error("License not found");
    
    const orderDoc = snap.docs[0];
    const data = orderDoc.data();
    
    await updateDoc(doc(db, "orders", orderDoc.id), {
      usedNews: 0,
      remainingNews: data.aiQuota || 30,
      lastResetAt: new Date().toISOString()
    });

    const usersQ = query(collection(db, "users"), where("licenseKey", "==", licenseKey));
    const userSnap = await getDocs(usersQ);
    if (!userSnap.empty) {
      await updateDoc(doc(db, "users", userSnap.docs[0].id), {
        usedNews: 0,
        remainingNews: data.aiQuota || 30
      });
    }
  },

  upgradeNewsQuota: async (licenseKey: string, planId: string) => {
    await ensureAdminAuth();
    
    // Get plan details
    const planSnap = await getDoc(doc(db, "plans", planId));
    if (!planSnap.exists()) throw new Error("Plan not found");
    const plan = planSnap.data();

    // Map quotas based on plan
    let includedNews = 0;
    let bonusNews = 0;
    if (planId === "3day") includedNews = 30;
    else if (planId === "1mon") { includedNews = 400; bonusNews = 50; }
    else if (planId === "3mon") { includedNews = 1100; bonusNews = 100; }
    else if (planId === "6mon") { includedNews = 5000; bonusNews = 200; }
    else { includedNews = plan.aiQuota || 500; }

    const total = includedNews + bonusNews;

    // Update Order
    const q = query(collection(db, "orders"), where("licenseKey", "==", licenseKey));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const orderId = snap.docs[0].id;
      const currentUsed = snap.docs[0].data().usedNews || 0;
      await updateDoc(doc(db, "orders", orderId), {
        planId,
        planName: plan.name,
        includedNews,
        bonusNews,
        aiQuota: total,
        remainingNews: Math.max(0, total - currentUsed)
      });
    }

    // Update User
    const usersQ = query(collection(db, "users"), where("licenseKey", "==", licenseKey));
    const userSnap = await getDocs(usersQ);
    if (!userSnap.empty) {
      const currentUsed = userSnap.docs[0].data().usedNews || 0;
      await updateDoc(doc(db, "users", userSnap.docs[0].id), {
        planId,
        planName: plan.name,
        includedNews,
        bonusNews,
        totalNewsQuota: total,
        remainingNews: Math.max(0, total - currentUsed)
      });
    }
  },
};
