
import { db, auth } from "./firebase";
import { collection, doc, setDoc, getDocs } from "firebase/firestore";

const INITIAL_PLANS = [
  {
    "id": "3day",
    "name": "3 Days Premium Trial",
    "nameBn": "৩ দিন প্রিমিয়াম ট্রায়াল",
    "price": 0,
    "key": "WPMS-3DAY-PRO1-3333",
    "duration": "3 days",
    "prefix": "3DAY",
    "pattern": "WPMS-3DAY-XXXX",
    "durationDays": 3,
    "downloadLimit": 5,
    "aiQuota": 30,
    "allowedWallets": ["bkash", "nagad", "rocket"],
    "features": [
      "1 Authorized Site License",
      "Unlimited RSS Feed sources",
      "Paraphrase 5 news articles daily",
      "Gemini 3.1 Flash Lite Model",
      "Basic Image parsing integration",
      "Standard SEO indexation pings"
    ],
    "badge": "3 Days Free!",
    "color": "emerald",
    "enabled": true,
    "order": 1
  },
  {
    "id": "1mon",
    "name": "1-Month Premium Plan",
    "nameBn": "১-মাস প্রিমিয়াম প্ল্যান",
    "price": 150,
    "key": "WPMS-1MON-PRO1-1111",
    "duration": "1 month",
    "prefix": "1MON",
    "pattern": "WPMS-1MON-XXXX",
    "durationDays": 30,
    "downloadLimit": 100,
    "aiQuota": 500,
    "allowedWallets": ["bkash", "nagad"],
    "features": [
      "1 Authorized Site License",
      "Unlimited RSS Feed sources",
      "Paraphrase 50 news articles",
      "Gemini 3.5 Flash Model",
      "Smart Image Harvesting Pipeline",
      "Instant SEO indexation pings"
    ],
    "badge": "Budget",
    "color": "blue",
    "enabled": true,
    "order": 2
  },
  {
    "id": "3mon",
    "name": "3-Month Premium Plan",
    "nameBn": "৩-মাস প্রিমিয়াম প্ল্যান",
    "price": 400,
    "key": "WPMS-3MON-PRO1-2222",
    "duration": "3 months",
    "prefix": "3MON",
    "pattern": "WPMS-3MON-XXXX",
    "durationDays": 90,
    "downloadLimit": 350,
    "aiQuota": 2000,
    "allowedWallets": ["bkash", "nagad", "rocket"],
    "features": [
      "1 Authorized Site License",
      "Unlimited RSS Feed sources",
      "Paraphrase 150 news articles",
      "Gemini 3.5 Flash Model",
      "Smart Image Harvesting Pipeline",
      "Instant SEO indexation pings",
      "Cron generator & custom schedules",
      "24/7 priority email support"
    ],
    "badge": "Popular",
    "color": "blue",
    "enabled": true,
    "order": 3
  },
  {
    "id": "6mon",
    "name": "6-Month Premium Plan",
    "nameBn": "৬-মাস প্রিমিয়াম প্ল্যান",
    "price": 750,
    "key": "WPMS-6MON-PRO1-3333",
    "duration": "6 months",
    "prefix": "6MON",
    "pattern": "WPMS-6MON-XXXX",
    "durationDays": 180,
    "downloadLimit": 800,
    "aiQuota": 5000,
    "allowedWallets": ["bkash", "nagad", "rocket"],
    "features": [
      "1 Authorized Site License",
      "Unlimited RSS Feed sources",
      "Paraphrase 250 news articles",
      "Gemini 3.5 Flash Model",
      "Smart Image Harvesting Pipeline",
      "Instant SEO indexation pings",
      "Cron generator & custom schedules",
      "24/7 priority support"
    ],
    "badge": "Best Value",
    "color": "rose",
    "enabled": true,
    "order": 4
  },
  {
    "id": "1yer",
    "name": "1 Year Premium Plan",
    "nameBn": "১ বছর প্রিমিয়াম প্ল্যান",
    "price": 1400,
    "key": "WPMS-1YER-PRO1-4444",
    "duration": "1 year",
    "prefix": "1YEAR",
    "pattern": "WPMS-1YEAR-XXXX",
    "durationDays": 365,
    "downloadLimit": 2000,
    "aiQuota": 12000,
    "allowedWallets": ["bkash", "nagad", "rocket"],
    "features": [
      "1 Authorized Site License",
      "Unlimited RSS Feed sources",
      "Unlimited AI paraphrasing",
      "Gemini 3.5 Flash & 3.1 Pro Models",
      "Advanced Image Harvesting Pipeline",
      "Instant SEO indexation pings",
      "Cron generator & custom schedules",
      "Dedicated Skype manager support"
    ],
    "badge": "Most Popular",
    "color": "amber",
    "enabled": true,
    "order": 5
  }
];

const INITIAL_PAYMENT_METHODS = [
  {
    id: "bkash",
    name: "bKash (Personal)",
    number: "01631142394",
    type: "Personal",
    status: "active",
    displayOrder: 1
  },
  {
    id: "nagad",
    name: "Nagad (Personal)",
    number: "01631142394",
    type: "Personal",
    status: "active",
    displayOrder: 2
  },
  {
    id: "rocket",
    name: "Rocket (Personal)",
    number: "01631142394",
    type: "Personal",
    status: "active",
    displayOrder: 3
  }
];

export const SeedService = {
  seedAll: async () => {
    try {
      // Seed plans
      for (const plan of INITIAL_PLANS) {
        try {
          await setDoc(doc(db, "plans", plan.id), plan);
        } catch (planErr: any) {
          throw new Error(`Failed to seed plan "${plan.id}": ${planErr.message}. Current Auth UID: ${auth.currentUser?.uid || "unauthenticated"}, Email: ${auth.currentUser?.email || "none"}`);
        }
      }

      // Seed payment methods
      for (const method of INITIAL_PAYMENT_METHODS) {
        try {
          await setDoc(doc(db, "payment-methods", method.id), method);
        } catch (methodErr: any) {
          throw new Error(`Failed to seed payment method "${method.id}": ${methodErr.message}. Current Auth UID: ${auth.currentUser?.uid || "unauthenticated"}, Email: ${auth.currentUser?.email || "none"}`);
        }
      }

      return { success: true };
    } catch (err: any) {
      console.error("Seed database failed:", err);
      throw err;
    }
  }
};
