import fs from "fs";
import path from "path";

export interface Payment {
  id: string; // order_id
  email: string;
  tier: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  status: 'pending' | 'success' | 'cancelled' | 'failed' | 'refunded';
  transactionId?: string;
  licenseKey?: string;
  createdAt: string;
  updatedAt: string;
  origin?: string;
}

export interface Subscription {
  id: string; // subscription ID
  email: string;
  tier: string;
  status: 'active' | 'expired' | 'inactive';
  licenseKey: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

const DB_DIR = path.resolve("./data");
const PAYMENTS_FILE = path.join(DB_DIR, "payments.json");
const SUBSCRIPTIONS_FILE = path.join(DB_DIR, "subscriptions.json");

// Ensure the data directory exists
function ensureDbExists() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(PAYMENTS_FILE)) {
    fs.writeFileSync(PAYMENTS_FILE, JSON.stringify([], null, 2));
  }
  if (!fs.existsSync(SUBSCRIPTIONS_FILE)) {
    fs.writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify([], null, 2));
  }
}

export class PaymentsDatabase {
  static getPayments(): Payment[] {
    try {
      ensureDbExists();
      const content = fs.readFileSync(PAYMENTS_FILE, "utf-8");
      return JSON.parse(content);
    } catch (e) {
      console.error("Error reading payments database:", e);
      return [];
    }
  }

  static savePayments(payments: Payment[]): void {
    try {
      ensureDbExists();
      fs.writeFileSync(PAYMENTS_FILE, JSON.stringify(payments, null, 2));
    } catch (e) {
      console.error("Error saving payments database:", e);
    }
  }

  static getSubscriptions(): Subscription[] {
    try {
      ensureDbExists();
      const content = fs.readFileSync(SUBSCRIPTIONS_FILE, "utf-8");
      return JSON.parse(content);
    } catch (e) {
      console.error("Error reading subscriptions database:", e);
      return [];
    }
  }

  static saveSubscriptions(subscriptions: Subscription[]): void {
    try {
      ensureDbExists();
      fs.writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify(subscriptions, null, 2));
    } catch (e) {
      console.error("Error saving subscriptions database:", e);
    }
  }

  // Payment Operations
  static createPayment(payment: Omit<Payment, "createdAt" | "updatedAt">): Payment {
    const payments = this.getPayments();
    const newPayment: Payment = {
      ...payment,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    payments.push(newPayment);
    this.savePayments(payments);
    return newPayment;
  }

  static updatePaymentStatus(orderId: string, status: Payment["status"], transactionId?: string, licenseKey?: string): Payment | null {
    const payments = this.getPayments();
    const index = payments.findIndex(p => p.id === orderId);
    if (index === -1) return null;

    payments[index].status = status;
    payments[index].updatedAt = new Date().toISOString();
    if (transactionId) payments[index].transactionId = transactionId;
    if (licenseKey) payments[index].licenseKey = licenseKey;

    this.savePayments(payments);
    return payments[index];
  }

  static getPaymentByOrderId(orderId: string): Payment | null {
    const payments = this.getPayments();
    return payments.find(p => p.id === orderId) || null;
  }

  // Subscription Operations
  static createOrUpdateSubscription(subscription: Omit<Subscription, "createdAt" | "updatedAt">): Subscription {
    const subscriptions = this.getSubscriptions();
    const index = subscriptions.findIndex(s => s.email.toLowerCase() === subscription.email.toLowerCase());
    
    const now = new Date().toISOString();
    let updatedSubscription: Subscription;

    if (index !== -1) {
      updatedSubscription = {
        ...subscriptions[index],
        ...subscription,
        updatedAt: now,
      };
      subscriptions[index] = updatedSubscription;
    } else {
      updatedSubscription = {
        ...subscription,
        createdAt: now,
        updatedAt: now,
      };
      subscriptions.push(updatedSubscription);
    }

    this.saveSubscriptions(subscriptions);
    return updatedSubscription;
  }

  static getSubscriptionByEmail(email: string): Subscription | null {
    const subscriptions = this.getSubscriptions();
    return subscriptions.find(s => s.email.toLowerCase() === email.toLowerCase()) || null;
  }
}
