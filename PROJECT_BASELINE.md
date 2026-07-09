# WP NewsMaster - Master Project Baseline

This document locks the stable production state of **WP NewsMaster Admin**. Any future developers or AI coding assistants must strictly respect the guidelines, boundaries, and architectural declarations documented below.

---

## 1. Project Status
- **Production Ready**: Tested, stable, and highly optimized.
- **Architecture Locked**: Core modules and layout hierarchies must not be modified or refactored.
- **Stable Build**: Free of TypeScript, ESLint, or runtime compilation errors.
- **GitHub Ready**: Fully prepped to be committed, pushed, or cloned.
- **Netlify / Vercel Ready**: Pre-configured with automatic SPA fallback support (`netlify.toml` / index rules).
- **Portable**: Completely decoupled from specific development environments.

---

## 2. Code Portability & Setup Principle
The application is **100% code-portable**, meaning it can be copied, remixed, cloned, or moved to another machine, GitHub repository, or hosting account without requiring any source code modifications. 

However, **portability requires proper configuration of the destination Firebase project**. No database migrations, field renames, or structural adjustments are necessary, but the target environment variables must be populated to map to a correctly provisioned Firebase backend.

---

## 3. Web App / Platform Migration Procedure
When moving this project to a **NEW Firebase Project**, follow these exact steps in order. **NO application source code changes should be required.**

1. **Create a Firebase Project**: Go to the Firebase Console and provision a new project container.
2. **Enable Authentication**: Active the Email/Password authentication provider under sign-in methods.
3. **Enable Cloud Firestore**: Initialize your database in production mode and select the desired geographical hosting region.
4. **Enable Firebase Storage**: Enable Cloud Storage to support administrative uploads (e.g., invoice receipts, custom screenshots).
5. **Apply Firestore Security Rules**: Deploy the project's root `firestore.rules` configuration to the target project.
6. **Apply Required Firestore Indexes**: Configure single-field or composite indexes in the Firestore console if complex nested queries are introduced (none required by default for standard base operations).
7. **Import or Seed Firestore Collections**: If starting from an empty database, use the portal's integrated administrative Setup / Seed button (or `seed-service.ts` trigger) to safely initialize default settings, default plans, and default mock payments without manual editing.
8. **Create a Web App**: Register a new Web App inside your Firebase Project to generate Web App SDK credentials.
9. **Copy Firebase Configuration**: Copy the generated Firebase JSON keys and assign them to your target `.env` file or hosting environment variables.
10. **Run Installation & Build**: Execute `npm install` followed by `npm run build` to compile the fully optimized portable application.

---

## 4. Migration Checklist
Before deploying the application to production hosts (Netlify, Vercel, GitHub Pages, etc.), confirm that every item in this Firebase setup checklist has been completed:

- [ ] **Firebase Console Project**: Created and active.
- [ ] **Email/Password Provider**: Enabled in Firebase Authentication.
- [ ] **Cloud Firestore Database**: Initialized (confirming if it uses standard ID `(default)` or a custom named database ID).
- [ ] **Storage Bucket**: Active with production storage parameters.
- [ ] **Security Rules**: Contents of root file `firestore.rules` copy-pasted and published in the Firebase Console.
- [ ] **Web App Registrations**: Completed, and credentials extracted.
- [ ] **Environment Variables Configuration**: `.env` file (local) or target cloud provider's setting dashboard updated with correct values for:
  - `VITE_FIREBASE_API_KEY`
  - `VITE_FIREBASE_AUTH_DOMAIN`
  - `VITE_FIREBASE_PROJECT_ID`
  - `VITE_FIREBASE_STORAGE_BUCKET`
  - `VITE_FIREBASE_MESSAGING_SENDER_ID`
  - `VITE_FIREBASE_APP_ID`
  - `VITE_FIREBASE_MEASUREMENT_ID` (Optional)
  - `VITE_FIREBASE_FIRESTORE_DATABASE_ID` (Optional, defaults to `(default)`)
- [ ] **Initial Database Seeds**: Seed button run or Firestore collections initialized.

---

## 5. Technology Stack
- **Frontend**: React 18+, TypeScript, Vite, Tailwind CSS, Motion (Framer), Recharts, Lucide Icons.
- **Backend**: Firebase Authentication, Cloud Firestore (NoSQL), Firebase Storage.
- **Hosting Platforms**: Netlify, GitHub, Vercel, Local environments.

---

## 6. Firebase Core Setup
- The application uses **ONLY Cloud Firestore**. Realtime Database is NOT used.
- Firebase initializes **ONLY ONCE** inside `src/lib/firebase.ts`.
- All services import the exact same shared `db` and `auth` instances.
- **Never** create another Firebase instance, call `initializeApp()` again, or invoke duplicate `getFirestore()` instances.

---

## 7. Firestore Collections
The following collection names are permanently locked. **Never rename them or change their schema**:
- `plans`
- `orders`
- `payments`
- `payment-methods`
- `users`
- `settings`
- `notifications`
- `audit-logs`
- `licenses`
- `plugin-files`

---

## 8. Stable Modules Protection
These modules are certified as **STABLE & LOCKED**:
- Firebase & Firestore Core
- Authentication & Roles
- Plans & Payment Methods
- Order & Checkout Management
- Licenses & Activations
- Dashboard & Landing Pages
- SEO & Cloudinary CDN Configuration
- Plugin File Generation Pipelines

New features should be isolated into independent files to maintain backward compatibility.

---

## 9. Rules for Future AI Assistants
- **Verify Configuration First**: If the database or authentication appears offline, verify environment variables, security rules, and database IDs first. **Do not** assume the application code is broken.
- **Do NOT** rewrite the architecture, replace Firebase logic, or modify stable modules.
- **Fix ONLY** the requested feature.

---

## 10. Final Portability Guarantee
If this project is copied to another computer, GitHub repository, Netlify account, Vercel account, or AI workspace, **only the Firebase environment variables and Firebase console settings require updates**. No application source code changes are required.
