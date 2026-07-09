import { onSnapshot,  
  collection, 
  doc, 
  getDoc as rawGetDoc, 
  getDocs as rawGetDocs, 
  addDoc, 
  updateDoc, 
  query, 
  where,
  serverTimestamp,
  DocumentReference,
  DocumentSnapshot,
  Query,
  QuerySnapshot,
  DocumentData
} from "firebase/firestore";
import { db, auth } from "./firebase";
import { Order, PaymentSubmission, OrderStatus, Notification } from "../types/orders";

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

// Log wrapper for single document fetch
const getDoc = async <T = DocumentData>(ref: DocumentReference<T>): Promise<DocumentSnapshot<T>> => {
  const docPath = ref.path || "unknown";
  console.log("OrderService: Reading path:", docPath);
  try {
    const snap = await rawGetDoc(ref);
    console.log("OrderService: Read path completed:", docPath, "Exists:", snap.exists());
    return snap;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, docPath);
  }
};

// Log wrapper for collection/query fetch
const getDocs = async <T = DocumentData>(q: Query<T>): Promise<QuerySnapshot<T>> => {
  const collectionPath = (q as any).path || (q as any)._query?.path?.toString() || "Query/Collection";
  console.log("OrderService: Reading collection:", collectionPath);
  try {
    const snap = await rawGetDocs(q);
    console.log("OrderService: Read collection size:", snap.size);
    return snap;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, collectionPath);
  }
};

export class OrderService {
  static async createOrder(orderData: {
    userId: string;
    email: string;
    tier: string;
    amount: number;
    currency: string;
    invoiceNumber?: string;
  }): Promise<{
    orderId: string;
    invoiceNumber: string;
    instantLicense?: string;
  }> {
    try {
      const orderDoc = await addDoc(collection(db, "orders"), {
        ...orderData,
        status: "pending",
        createdAt: serverTimestamp()
      });
      
      return {
        orderId: orderDoc.id,
        invoiceNumber: orderData.invoiceNumber || `INV-${Date.now()}`
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, "orders");
    }
  }

  static async submitPayment(submissionData: Omit<PaymentSubmission, "id" | "submittedAt">): Promise<void> {
    const { orderId, ...rest } = submissionData;
    
    // 1. Update order status to 'under_review'
    try {
      await updateDoc(doc(db, "orders", orderId), {
        payment: rest,
        status: "under_review",
        submittedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }

    // 2. Sync associated Invoice status to 'under_review'
    try {
      const invoicesQ = query(collection(db, "invoices"), where("orderId", "==", orderId));
      const invoiceSnap = await getDocs(invoicesQ);
      invoiceSnap.forEach(async (invoiceDoc) => {
        try {
          await updateDoc(doc(db, "invoices", invoiceDoc.id), {
            status: "under_review",
            updatedAt: serverTimestamp()
          });
        } catch (innerErr) {
          console.warn("Inner sync failure (invoice):", innerErr);
        }
      });
    } catch (e) {
      console.warn("Could not sync invoice status during payment submission:", e);
    }

    // 3. Sync associated Payment status and details to 'under_review'
    try {
      const paymentsQ = query(collection(db, "payments"), where("orderId", "==", orderId));
      const paymentSnap = await getDocs(paymentsQ);
      paymentSnap.forEach(async (paymentDoc) => {
        try {
          await updateDoc(doc(db, "payments", paymentDoc.id), {
            status: "under_review",
            transactionId: rest.transactionId,
            senderNumber: rest.senderNumber,
            paymentMethod: rest.paymentMethod,
            screenshotUrl: rest.screenshotUrl || "",
            updatedAt: serverTimestamp()
          });
        } catch (innerErr) {
          console.warn("Inner sync failure (payment):", innerErr);
        }
      });
    } catch (e) {
      console.warn("Could not sync payment record during payment submission:", e);
    }
  }

  static async getOrder(orderId: string): Promise<Order | null> {
    const orderDoc = await getDoc(doc(db, "orders", orderId));
    return orderDoc.exists() ? ({ id: orderDoc.id, ...orderDoc.data() } as Order) : null;
  }

  static async getUserOrders(userId: string): Promise<Order[]> {
    const q = query(collection(db, "orders"), where("userId", "==", userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
  }

  static async getNotifications(userId: string): Promise<Notification[]> {
    const q = query(collection(db, "notifications"), where("userId", "==", userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification));
  }

  static async markNotificationAsRead(notificationId: string): Promise<void> {
    try {
      await updateDoc(doc(db, "notifications", notificationId), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
    }
  }

  static listenToUserOrders(userId: string, callback: (orders: Order[]) => void): () => void {
    const q = query(collection(db, "orders"), where("userId", "==", userId));
    return onSnapshot(q, (snapshot) => {
      const orders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
      callback(orders);
    });
  }

  static listenToNotifications(userId: string, callback: (notifs: Notification[]) => void): () => void {
    const q = query(collection(db, "notifications"), where("userId", "==", userId));
    return onSnapshot(q, (snapshot) => {
      const notifs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification));
      callback(notifs);
    });
  }
}

