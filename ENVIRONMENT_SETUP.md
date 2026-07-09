# WP NewsMaster - Environment Variable Configuration

This document lists all environment variables used by the WP NewsMaster application, their default fallbacks, and security implications.

---

## 1. Required Variables

The following environment variables **MUST** be defined for client-side execution to connect to your database:

### `VITE_FIREBASE_API_KEY`
- **Purpose**: Google Cloud API Key for authorization of Web SDK requests to Firebase.
- **Where to find**: Firebase console &gt; Project settings &gt; Web API Key.

### `VITE_FIREBASE_AUTH_DOMAIN`
- **Purpose**: Domain used for secure authentication callbacks, login redirects, and OAuth flows.
- **Where to find**: Typically `<project-id>.firebaseapp.com`.

### `VITE_FIREBASE_PROJECT_ID`
- **Purpose**: Unique identifier of your Google Cloud Platform / Firebase Project.
- **Where to find**: Firebase Console &gt; Project settings &gt; Project ID.

### `VITE_FIREBASE_STORAGE_BUCKET`
- **Purpose**: File storage bucket name where screenshots and binary media files are archived.
- **Where to find**: Typically `<project-id>.firebasestorage.app` or `<project-id>.appspot.com`.

### `VITE_FIREBASE_MESSAGING_SENDER_ID`
- **Purpose**: Sender identifier for target push notification routing.
- **Where to find**: Firebase Console &gt; Project settings &gt; Cloud Messaging Sender ID.

### `VITE_FIREBASE_APP_ID`
- **Purpose**: Unique app instance register value generated upon creating the Web application registration.
- **Where to find**: Firebase Console &gt; Project settings &gt; App ID.

### `VITE_FIREBASE_MEASUREMENT_ID`
- **Purpose**: Google Analytics tracking ID. (Can be left blank or omitted if analytics is disabled).

### `VITE_FIREBASE_FIRESTORE_DATABASE_ID`
- **Purpose**: The identifier of the Firestore database instance to connect to.
- **Default value**: Set to `(default)` to target your standard primary database. If using a custom multi-tenant or named Firestore instance, specify its specific identifier here.

---

## 2. Startup Guard & Warnings

At application launch:
- The system checks for the presence of each required environment variable.
- If any variable is missing, a **Verification Failed** card overlay renders on screen, blocking runtime tasks and indicating exactly which parameters require configuration.
- To disable validation during local testing in isolated developer sandboxes, values defined in the committed `firebase-applet-config.json` will serve as safe, localized fallbacks.
