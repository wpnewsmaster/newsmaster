export interface Plan {
  id: string;
  name: string;
  nameBn?: string;
  price: number;
  duration: string;
  features: string[];
  recommended?: boolean;
  allowedWallets?: string[];
  durationDays?: number;
  downloadLimit?: number;
  aiQuota?: number;
  enabled?: boolean;
  order?: number;
  prefix?: string;
  pattern?: string;
  badge?: string;
  color?: string;
}

export interface PaymentMethod {
  id: string;
  name: string;
  type: string;
  number: string;
  qrCodeUrl?: string;
  instructions?: string;
  status: "active" | "disabled";
  displayOrder?: number;
}

export interface Order {
  id: string;
  userId: string;
  email: string;
  customerName?: string;
  username?: string;
  tier: string;
  planId: string;
  planName: string;
  amount: number;
  paymentMethodId: string;
  paymentMethodName: string;
  senderNumber?: string;
  transactionId?: string;
  screenshotUrl?: string;
  invoiceNumber: string;
  status: "pending" | "under_review" | "approved" | "rejected" | "cancelled";
  createdAt: string;
  approvedAt?: string;
  adminNotes?: string;
  domain?: string;
  normalizedDomain?: string;
  licenseKey?: string;
  durationDays?: number;
  downloadLimit?: number;
  aiQuota?: number;
}
