import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getDatabase } from 'firebase/database';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
};

// Keys the app cannot function without. Without these, `getAuth(app)` used
// to throw synchronously ("auth/invalid-api-key") the instant this module
// was imported — which happens before React ever starts rendering. That
// throw aborted the whole script, so `<div id="root">` was left permanently
// empty and even <ErrorBoundary> (a React component) never got a chance to
// catch it, since the crash wasn't a React render error at all — it was a
// module-load-time crash. The visible symptom was a totally blank page
// (rendered as solid black/dark here, since that's this app's theme
// background showing through with nothing on top of it).
//
// We now detect a missing/incomplete config up front instead of letting
// Firebase throw. main.jsx checks `isFirebaseConfigured` and renders a
// clear on-screen setup guide when it's false, instead of silently dying.
const REQUIRED_KEYS = ['apiKey', 'authDomain', 'projectId', 'appId'];
export const missingFirebaseKeys = REQUIRED_KEYS.filter((key) => !firebaseConfig[key]);
export const isFirebaseConfigured = missingFirebaseKeys.length === 0;

let app = null;
let auth = null;
let db = null;
let rtdb = null;
let storage = null;

if (!isFirebaseConfigured) {
  // eslint-disable-next-line no-console
  console.error(
    `[firebase] Missing required config: ${missingFirebaseKeys.join(', ')}. ` +
    'Copy .env.example to .env in the project root and fill in your Firebase ' +
    'project credentials (Firebase Console > Project settings > General > Your apps), then restart "npm run dev".'
  );
}

try {
  // initializeApp/getFirestore/getStorage never throw even with an empty
  // config — they only fail once you actually try to read/write. We
  // always run these (even when `isFirebaseConfigured` is false) so that
  // ~20 service files across src/services/*, which build their
  // `collection(db, ...)` references once at module-load time rather than
  // inside each function, don't crash the whole app on import just because
  // .env is missing. main.jsx still gates the real <App/> behind
  // `isFirebaseConfigured` and shows a setup screen instead, so those
  // half-working service references are never actually used in that case.
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  storage = getStorage(app);
} catch (err) {
  // eslint-disable-next-line no-console
  console.error('[firebase] Failed to initialize app/Firestore/Storage:', err);
}

// getAuth() and getDatabase() DO throw synchronously on a missing/invalid
// apiKey or projectId respectively, so these stay guarded individually and
// are allowed to end up null — every place that uses them (AuthContext,
// realtime-db-backed features) only runs once the user is actually past
// the setup screen, i.e. once isFirebaseConfigured is true and these are
// expected to succeed.
try {
  auth = getAuth(app);
} catch (err) {
  // eslint-disable-next-line no-console
  console.error('[firebase] Failed to initialize Auth:', err);
}

try {
  rtdb = getDatabase(app);
} catch (err) {
  // eslint-disable-next-line no-console
  console.error('[firebase] Failed to initialize Realtime Database:', err);
}

export { app, auth, db, rtdb, storage };
