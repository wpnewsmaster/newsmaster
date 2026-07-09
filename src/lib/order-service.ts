import { onSnapshot,  
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  addDoc, 
  updateDoc, 
  query, 
  where,
  serverTimestamp
} from "firebase/firestore";
import { db } from "./firebase";
import { Order, PaymentSubmission, OrderStatus, Notification } from "../types/orders";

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
    const orderDoc = await addDoc(collection(db, "orders"), {
      ...orderData,
      status: "pending",
      createdAt: serverTimestamp()
    });
    
    return {
      orderId: orderDoc.id,
      invoiceNumber: orderData.invoiceNumber || `INV-${Date.now()}`
    };
  }

  static async submitPayment(submissionData: Omit<PaymentSubmission, "id" | "submittedAt">): Promise<void> {
    const { orderId, ...rest } = submissionData;
    
    // 1. Update order status to 'under_review'
    await updateDoc(doc(db, "orders", orderId), {
      payment: rest,
      status: "under_review",
      submittedAt: serverTimestamp()
    });

    // 2. Sync associated Invoice status to 'under_review'
    try {
      const invoicesQ = query(collection(db, "invoices"), where("orderId", "==", orderId));
      const invoiceSnap = await getDocs(invoicesQ);
      invoiceSnap.forEach(async (invoiceDoc) => {
        await updateDoc(doc(db, "invoices", invoiceDoc.id), {
          status: "under_review",
          updatedAt: serverTimestamp()
        });
      });
    } catch (e) {
      console.warn("Could not sync invoice status during payment submission:", e);
    }

    // 3. Sync associated Payment status and details to 'under_review'
    try {
      const paymentsQ = query(collection(db, "payments"), where("orderId", "==", orderId));
      const paymentSnap = await getDocs(paymentsQ);
      paymentSnap.forEach(async (paymentDoc) => {
        await updateDoc(doc(db, "payments", paymentDoc.id), {
          status: "under_review",
          transactionId: rest.transactionId,
          senderNumber: rest.senderNumber,
          paymentMethod: rest.paymentMethod,
          screenshotUrl: rest.screenshotUrl || "",
          updatedAt: serverTimestamp()
        });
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
    await updateDoc(doc(db, "notifications", notificationId), { read: true });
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

