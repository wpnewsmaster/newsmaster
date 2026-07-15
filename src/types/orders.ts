export type OrderStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'cancelled' | 'expired' | 'completed';

export interface Order {
  id: string;
  userId: string;
  email: string;
  tier: string;
  amount: number;
  currency: string;
  status: OrderStatus;
  invoiceNumber: string;
  licenseKey?: string;
  rejectionReason?: string;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
  // Populated fields
  customerName?: string;
  username?: string;
  paymentMethod?: string;
  senderNumber?: string;
  transactionId?: string;
  screenshotUrl?: string;
  submittedAt?: string;
  domain?: string;
  normalizedDomain?: string;
  boundDomain?: string;
  activatedAt?: string;
  expiresAt?: string;
  lastSeen?: string;
  lastValidatedAt?: string;
  pluginVersion?: string;
  failedAttemptsLog?: Array<{
    timestamp: string;
    domain: string;
    ip: string;
    reason: string;
    pluginVersion?: string;
  }>;
}

export interface PaymentSubmission {
  id: string;
  orderId: string;
  userId: string;
  paymentMethod: string;
  transactionId: string;
  senderNumber: string;
  paymentDate: string;
  screenshotUrl?: string;
  customerNotes?: string;
  submittedAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  adminId: string;
  action: string;
  targetId: string;
  details: string;
  timestamp: string;
}
