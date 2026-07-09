import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseAppletConfig from '../../firebase-applet-config.json';

// Define the required environment variables
export const REQUIRED_FIREBASE_ENV_VARS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_FIREBASE_MEASUREMENT_ID',
  'VITE_FIREBASE_FIRESTORE_DATABASE_ID'
];

// Map env vars to keys in firebase-applet-config.json
const mapEnvToJsonKey = (envVar: string): string => {
  switch (envVar) {
    case 'VITE_FIREBASE_API_KEY': return 'apiKey';
    case 'VITE_FIREBASE_AUTH_DOMAIN': return 'authDomain';
    case 'VITE_FIREBASE_PROJECT_ID': return 'projectId';
    case 'VITE_FIREBASE_STORAGE_BUCKET': return 'storageBucket';
    case 'VITE_FIREBASE_MESSAGING_SENDER_ID': return 'messagingSenderId';
    case 'VITE_FIREBASE_APP_ID': return 'appId';
    case 'VITE_FIREBASE_MEASUREMENT_ID': return 'measurementId';
    case 'VITE_FIREBASE_FIRESTORE_DATABASE_ID': return 'firestoreDatabaseId';
    default: return '';
  }
};

// Returns a list of environment variables that are missing and have no fallback in firebaseAppletConfig
export const getMissingFirebaseEnvVars = (): string[] => {
  const missing: string[] = [];
  for (const varName of REQUIRED_FIREBASE_ENV_VARS) {
    const envValue = import.meta.env[varName];
    if (!envValue) {
      const jsonKey = mapEnvToJsonKey(varName);
      const fallbackValue = jsonKey ? (firebaseAppletConfig as any)[jsonKey] : undefined;
      // If there is no env variable and no valid json fallback, then it is missing.
      // We also verify that the fallbackValue is not an empty string (except measurementId which can be empty)
      if (fallbackValue === undefined || (fallbackValue === "" && varName !== 'VITE_FIREBASE_MEASUREMENT_ID')) {
        missing.push(varName);
      }
    }
  }
  return missing;
};

// Extract config with environment variables taking priority, falling back to local json file
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseAppletConfig.apiKey,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseAppletConfig.authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseAppletConfig.projectId,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseAppletConfig.storageBucket,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseAppletConfig.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseAppletConfig.appId,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || firebaseAppletConfig.measurementId || "",
};

const firestoreDatabaseId = import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || firebaseAppletConfig.firestoreDatabaseId || "(default)";

// Log configuration status
const missingVars = getMissingFirebaseEnvVars();
if (missingVars.length > 0) {
  console.error(
    "🔥 [Firebase Startup Validation Error] Missing required Firebase configuration!\n" +
    "The following required environment variables (and local fallbacks) are missing:\n" +
    missingVars.map(v => ` - ${v}`).join("\n") + "\n" +
    "Please define these variables in your .env file or deployment platform settings."
  );
} else {
  console.log("✅ Firebase configuration verified successfully.");
}

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firestoreDatabaseId);
export const auth = getAuth(app);

