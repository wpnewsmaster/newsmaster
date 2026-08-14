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
  includedNews?: number;
  bonusNews?: number;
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
  includedNews?: number;
  bonusNews?: number;
}

export interface NewsQuota {
  planId: string;
  planName: string;
  includedNews: number;
  bonusNews: number;
  totalNewsQuota: number;
  usedNews: number;
  remainingNews: number;
  lastResetAt?: string;
  history?: Array<{
    timestamp: string;
    action: string;
    domain?: string;
    newTotalUsed: number;
  }>;
}

export type LicenseStatusType = 
  | "UNACTIVATED"
  | "PENDING_APPROVAL"
  | "ACTIVE"
  | "SUSPENDED"
  | "EXPIRED"
  | "REVOKED"
  | "active"
  | "inactive"
  | "suspended";

export type ActivationRequestStatus = 
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export interface ActivationRequest {
  requestId: string;
  licenseKey: string;
  orderId: string;
  userId: string;
  customerEmail: string;
  requestedDomain: string;
  normalizedDomain: string;
  requestStatus: ActivationRequestStatus;
  requestedAt: string;
  approvedAt?: string;
  rejectedAt?: string;
  approvedBy?: string;
  rejectedBy?: string;
  rejectionReason?: string;
  ipAddress?: string;
  pluginVersion?: string;
  wordpressVersion?: string;
  siteUrl?: string;
}

export interface LicenseRecord {
  id: string;
  licenseKey: string;
  status: LicenseStatusType;
  boundDomain?: string;
  siteUrl?: string;
  activatedAt?: any;
  expiresAt?: any;
  lastSeen?: any;
  orderId?: string;
  userId?: string;
  customerEmail?: string;
  // Quota fields
  planId?: string;
  planName?: string;
  includedNews?: number;
  bonusNews?: number;
  totalNewsQuota?: number;
  usedNews?: number;
  remainingNews?: number;
}
