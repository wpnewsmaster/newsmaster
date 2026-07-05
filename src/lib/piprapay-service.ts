import crypto from "crypto";
import fs from "fs";
import path from "path";
import { PaymentsDatabase } from "./payments-db.js";

export interface PiprapayInitParams {
  orderId: string;
  amount: number;
  currency: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  successUrl: string;
  cancelUrl: string;
  callbackUrl: string;
  tier: string;
}

export interface PiprapayVerifyParams {
  orderId: string;
}

export interface PiprapayRefundParams {
  orderId: string;
  amount: number;
  reason: string;
}

export class PiprapayService {
  private static getApiBaseUrl(): string {
    return process.env.PIPRAPAY_API_URL || "https://pay.alitechglobal.com/api";
  }

  private static getApiKey(): string {
    return process.env.PIPRAPAY_API_KEY || "";
  }

  /**
   * Generates a cryptographically valid WP NewsMaster license key that matches
   * the checksum validator in server.ts:activate-license.
   */
  static generateLicenseKey(tier: string): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const getRandomBlock = (length: number): string => {
      let result = "";
      for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return result;
    };

    let block1 = "PRO1"; // Default fallback
    try {
      const plansPath = path.join(process.cwd(), "data", "plans.json");
      if (fs.existsSync(plansPath)) {
        const plans = JSON.parse(fs.readFileSync(plansPath, "utf-8"));
        const matched = plans.find((p: any) => p.id === tier || p.name === tier);
        if (matched && matched.prefix) {
          block1 = matched.prefix.toUpperCase();
        } else {
          // Fallback parsing based on common plan IDs
          if (tier.includes("lifetime") || tier.toLowerCase().includes("agency")) block1 = "LIFE";
          else if (tier.includes("1yer") || tier.includes("pro")) block1 = "1YER";
          else if (tier.includes("6mon")) block1 = "6MON";
          else if (tier.includes("3mon")) block1 = "3MON";
          else if (tier.includes("1mon")) block1 = "1MON";
          else if (tier.includes("3day")) block1 = "3DAY";
          else if (tier.includes("7day")) block1 = "7DAY";
        }
      } else {
         // Fallback parsing if plans.json missing
          if (tier.includes("lifetime") || tier.toLowerCase().includes("agency")) block1 = "LIFE";
          else if (tier.includes("1yer") || tier.includes("pro")) block1 = "1YER";
          else if (tier.includes("6mon")) block1 = "6MON";
          else if (tier.includes("3mon")) block1 = "3MON";
          else if (tier.includes("1mon")) block1 = "1MON";
          else if (tier.includes("3day")) block1 = "3DAY";
          else if (tier.includes("7day")) block1 = "7DAY";
      }
    } catch (e) {
      console.error("Failed to read plans in generateLicenseKey:", e);
    }

    const block2 = getRandomBlock(4);
    const block3 = getRandomBlock(4);

    const salt = "WPMS_SEC_SALT_2026";
    const stringToHash = block1 + block2 + block3 + salt;
    const computedHash = crypto.createHash("md5").update(stringToHash).digest("hex").toUpperCase();
    const block4 = computedHash.substring(0, 4); // expected checksum

    return `WPMS-${block1}-${block2}-${block3}-${block4}`;
  }

  /**
   * Helper to initiate payment on PipraPay.
   * If credentials are not set, it acts as a sandbox simulator.
   */
  static async initiatePayment(params: PiprapayInitParams): Promise<{ success: boolean; payment_url: string; message?: string; is_simulated: boolean }> {
    const apiKey = this.getApiKey();

    // Fall back to secure local sandbox simulation ONLY if no API Key is configured at all
    if (!apiKey) {
      console.warn("PipraPay API Key not found in env. Falling back to secure sandbox simulation.");
      
      // Construct a simulated checkout URL that points to our local app
      const queryParams = new URLSearchParams({
        order_id: params.orderId,
        amount: params.amount.toString(),
        currency: params.currency,
        tier: params.tier,
        email: params.customerEmail,
        customer_name: params.customerName,
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
        callback_url: params.callbackUrl,
      });

      return {
        success: true,
        payment_url: `/sandbox/piprapay-checkout?${queryParams.toString()}`,
        is_simulated: true,
      };
    }

    const baseUrl = this.getApiBaseUrl();
    const endpoint = `${baseUrl}/checkout/redirect`;

    // Strict RFC 5322 email validation and cleaning
    let cleanEmail = (params.customerEmail || "").trim();
    const rfc5322Regex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    
    if (!cleanEmail || !rfc5322Regex.test(cleanEmail) || cleanEmail.includes(" ") || cleanEmail.toLowerCase().includes("placeholder")) {
      console.warn(`[PipraPay] Detected invalid, empty, or placeholder email: "${cleanEmail}". Overriding with a guaranteed valid RFC 5322 email fallback.`);
      cleanEmail = "buyer@alitechglobal.com";
    }


    const payload = {
      amount: params.amount,
      currency: params.currency,
      order_id: params.orderId,
      full_name: params.customerName,
      email_address: cleanEmail,
      mobile_number: params.customerPhone || "01700000000",
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      callback_url: params.callbackUrl,
    };

    // Mandatory logging of the complete outgoing JSON payload before dispatching

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "MHS-PIPRAPAY-API-KEY": apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[PipraPay] API error response (Status ${response.status}):`, errorText);
        return {
          success: false,
          payment_url: "",
          message: `Gateway returned status ${response.status}: ${errorText || "Unknown error"}`,
          is_simulated: false,
        };
      }

      const data = await response.json() as any;

      if (data.pp_url || data.status === "success" || data.status === true || data.success === true) {
        return {
          success: true,
          payment_url: data.pp_url || data.payment_url || data.url || data.checkout_url || data.redirect_url,
          is_simulated: false,
        };
      } else {
        return {
          success: false,
          payment_url: "",
          message: data.message || "Failed to initiate payment on PipraPay gateway.",
          is_simulated: false,
        };
      }
    } catch (error: any) {
      clearTimeout(timeoutId);
      console.error("[PipraPay] Exception during initiatePayment:", error);
      return {
        success: false,
        payment_url: "",
        message: error.name === "AbortError" 
          ? "Request timed out while connecting to PipraPay." 
          : (error.message || "Network error while connecting to PipraPay gateway."),
        is_simulated: false,
      };
    }
  }

  /**
   * Helper to verify a payment on PipraPay.
   */
  static async verifyPayment(params: PiprapayVerifyParams): Promise<{ success: boolean; status: string; amount?: number; transaction_id?: string; message?: string }> {
    const apiKey = this.getApiKey();

    // If no API Key is configured, always approve as sandbox simulation fallback
    if (!apiKey) {
      console.warn("PipraPay API Key not found. Auto-approving verification (Sandbox Simulator Mode).");
      const payment = PaymentsDatabase.getPaymentByOrderId(params.orderId);
      return {
        success: true,
        status: "success",
        amount: payment ? payment.amount : undefined,
        transaction_id: "TXN-" + crypto.randomBytes(4).toString("hex").toUpperCase(),
      };
    }

    const baseUrl = this.getApiBaseUrl();
    const endpoint = `${baseUrl}/verify-payment`;


    const payload = {
      order_id: params.orderId,
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "MHS-PIPRAPAY-API-KEY": apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[PipraPay] Verify error response (Status ${response.status}):`, errorText);
        return {
          success: false,
          status: "failed",
          message: `Gateway verification returned status ${response.status}`,
        };
      }

      const data = await response.json() as any;

      if (data.status === "success" || data.status === "COMPLETED" || data.status === "PAID" || data.success === true) {
        return {
          success: true,
          status: "success",
          amount: data.amount ? parseFloat(data.amount.toString()) : undefined,
          transaction_id: data.transaction_id || data.txnid || data.txn_id,
        };
      } else {
        return {
          success: false,
          status: data.status || "failed",
          message: data.message || "Failed to verify transaction.",
        };
      }
    } catch (error: any) {
      clearTimeout(timeoutId);
      console.error("[PipraPay] Exception during verifyPayment:", error);
      return {
        success: false,
        status: "error",
        message: error.name === "AbortError" 
          ? "Verification request timed out." 
          : (error.message || "Network error while verifying payment."),
      };
    }
  }

  /**
   * Helper to refund a payment on PipraPay.
   */
  static async refundPayment(params: PiprapayRefundParams): Promise<{ success: boolean; message: string; refund_id?: string }> {
    const apiKey = this.getApiKey();

    if (!apiKey) {
      console.warn("PipraPay API Key not found. Simulating successful refund.");
      return {
        success: true,
        message: "Simulated refund successful.",
        refund_id: "REFUND-" + crypto.randomBytes(4).toString("hex").toUpperCase(),
      };
    }

    const baseUrl = this.getApiBaseUrl();
    const endpoint = `${baseUrl}/refund-payment`;


    const payload = {
      order_id: params.orderId,
      amount: params.amount,
      reason: params.reason,
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "MHS-PIPRAPAY-API-KEY": apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          message: `Refund failed with status ${response.status}: ${errorText}`,
        };
      }

      const data = await response.json() as any;

      if (data.status === "success" || data.success === true) {
        return {
          success: true,
          message: data.message || "Refund processed successfully.",
          refund_id: data.refund_id || data.refund_txn_id,
        };
      } else {
        return {
          success: false,
          message: data.message || "Refund request declined by PipraPay.",
        };
      }
    } catch (error: any) {
      clearTimeout(timeoutId);
      console.error("[PipraPay] Exception during refundPayment:", error);
      return {
        success: false,
        message: error.name === "AbortError" 
          ? "Refund request timed out." 
          : (error.message || "Network error while processing refund."),
      };
    }
  }
}
