# FIREBASE_SETUP.md — 10-Minute Integration & Migration Guide

Follow this guide to connect the WP NewsMaster project to a brand-new, clean Firebase console project in under 10 minutes. The application is completely code-portable, and configuring a new database project does not require editing any application files or source code.

---

## The 10-Step Migration Procedure

When moving this project to a **NEW Firebase Project**, execute these 10 steps in sequence. **NO application source code changes are required.**

1. **Create a Firebase Project**: Go to the [Firebase Console](https://console.firebase.google.com/), click **Add Project**, and provision a new project container.
2. **Enable Authentication**: In the Firebase sidebar, navigate to **Build** > **Authentication**, click **Get Started**, enable the **Email/Password** provider, and click **Save**.
3. **Enable Cloud Firestore**: Navigate to **Build** > **Firestore Database**, click **Create database**, select **Start in production mode**, pick your database location, and provision the database.
4. **Enable Firebase Storage (if used)**: Navigate to **Build** > **Storage**, click **Get Started**, choose **Start in production mode**, select your storage location, and click **Done**.
5. **Apply Firestore Security Rules**: Open the `firestore.rules` file located in the root directory of this project. Copy its complete contents and paste them into the **Rules** tab of your online Firestore Database console, then click **Publish**.
6. **Apply Required Firestore Indexes (if any)**: Configure composite indexes in the Firestore console if custom query layouts are introduced (the standard out-of-the-box system uses standard simple collection indexing, so no custom composite indexes are required by default).
7. **Import or Seed Firestore Collections**: If starting from an empty database, navigate to the administrative dashboard inside the application and click the **Seed Database** button to automatically write initial default subscription plans, system configurations, and setup preferences into your new Firestore collections (handled securely via `seed-service.ts` at the service layer).
8. **Create a Web App**: In your Firebase Project settings (gear icon next to Project Overview > Project Settings), scroll down to the bottom of the **General** tab and click the **Web icon (`</>`)** to register a web app instance.
9. **Copy Firebase Configuration into `.env`**: Copy the credentials from the generated configuration block and paste them into your project's root `.env` file (refer to `.env.example` for the correct layout):
   ```env
   VITE_FIREBASE_API_KEY=AIzaSyYourApiKeyHere...
   VITE_FIREBASE_AUTH_DOMAIN=wp-newsmaster-prod.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=wp-newsmaster-prod
   VITE_FIREBASE_STORAGE_BUCKET=wp-newsmaster-prod.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=473523906708
   VITE_FIREBASE_APP_ID=1:473523906708:web:a42040be9fa334a419ec81
   VITE_FIREBASE_MEASUREMENT_ID=G-YourMeasurementID
   VITE_FIREBASE_FIRESTORE_DATABASE_ID=(default)
   ```
10. **Run npm install and npm run build**: Open your terminal inside the project root and compile your production assets cleanly:
    ```bash
    npm install
    npm run build
    ```

---

## Migration Checklist

Verify that every requirement below is satisfied before launching or deploying your WP NewsMaster Admin instance to production:

- [ ] **Firebase Console Project**: Created and active.
- [ ] **Email/Password Provider**: Active under sign-in providers in Firebase Auth.
- [ ] **Cloud Firestore Database**: Initialized in production mode.
- [ ] **Cloud Storage Bucket**: Enabled with standard production rules.
- [ ] **Security Rules Applied**: Code from `firestore.rules` pasted and published.
- [ ] **Web App Created**: Registered under the project settings to acquire Web credentials.
- [ ] **Startup Environment Configured**: `.env` file or hosting environment settings dashboard populated with all target variables (`VITE_FIREBASE_*`).
- [ ] **Base Database Seeds**: Seed utility executed to automatically populate standard subscription plans and configuration models.

---

## Deploying Your Portal

Once the steps above are completed and the migration checklist is verified, your portable app is fully ready to deploy to Netlify, Vercel, or custom server setups without writing any custom integration code.
