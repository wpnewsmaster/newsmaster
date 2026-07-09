# WP NewsMaster - Deployment Guide

This document contains step-by-step instructions on deploying the WP NewsMaster application to production on the most popular cloud platforms, as well as running it locally in a fresh clone.

---

## 1. Local Development Setup

To run the application locally on your machine, perform the following:

```bash
# 1. Clone the repository
git clone <repository_url>
cd wp-newsmaster-admin

# 2. Install required npm packages
npm install

# 3. Create .env file and populate it with your Firebase keys
cp .env.example .env
# Edit .env with your favorite editor to add valid values

# 4. Start the Vite server
npm run dev
```

---

## 2. Deploying to Netlify

WP NewsMaster is 100% compatible with Netlify's Single-Page Application (SPA) routing mechanism (defined inside the root `netlify.toml` configuration file).

### Steps to Deploy via Netlify Dashboard:
1. Connect your Git repository to Netlify.
2. Configure the following build settings:
   - **Build Command**: `npm run build`
   - **Publish Directory**: `dist`
3. Navigate to **Site Settings** &gt; **Environment variables** and define:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_MEASUREMENT_ID`
   - `VITE_FIREBASE_FIRESTORE_DATABASE_ID` (Optional, defaults to `(default)`)
4. Trigger a manual deploy or push to your tracked branch.

---

## 3. Deploying to Vercel

Vercel provides native, automatic Single-Page Application support for Vite.

### Steps to Deploy via Vercel Dashboard:
1. Create a new project in Vercel and import your repository.
2. In the configuration settings, choose **Vite** as the framework preset.
3. Keep the default Build and Output Settings:
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Expand the **Environment Variables** section and define all keys matching `.env.example`.
5. Click **Deploy**.

---

## 4. Production Build Verification

Before committing changes, you can verify your build locally:

```bash
# Compiles and optimizes assets into /dist
npm run build

# Runs a local web server to preview the production-ready assets
npm run preview
```
No further tools or manual steps are required.
