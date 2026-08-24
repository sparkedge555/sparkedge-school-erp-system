// ------------------------------------------------------------------
// Safe initialization. Two different things used to be able to crash this
// file at *require-time* (before any try/catch in the handler ever ran):
//   1. `require('firebase-admin')` itself throwing (e.g. the package wasn't
//      installed/bundled for the deployed function).
//   2. `admin.initializeApp` / `admin.credential.cert` throwing because the
//      FIREBASE_* environment variables are missing or malformed.
// A require-time crash makes the whole Lambda invocation fail before our
// code ever runs, and Netlify/AWS Lambda returns its own bare crash JSON
// (`{ errorMessage, errorType, trace }`) instead of the `{ error: "..." }`
// shape the frontend (src/services/api.js) knows how to read — so the user
// just sees the generic "Function X failed (HTTP 500)" with zero detail.
// We now catch BOTH failure modes here and surface a clear, actionable
// error the first time anything actually tries to use auth/db, instead of
// crashing the function import.
// ------------------------------------------------------------------

// FIREBASE_DATABASE_URL is intentionally NOT in this list. It's only needed
// for the Realtime Database (`rtdb`) helper below, which nothing in this
// app currently uses (everything runs on Firestore). Most Firebase projects
// never set up Realtime Database at all, so treating that var as required
// was blocking EVERY privileged function (admit-student, create-user, etc.)
// from ever initializing whenever it wasn't set on Netlify — surfacing as a
// bare, unhelpful "Function ... failed (HTTP 500)" on the frontend. It's now
// only checked lazily, the moment (if ever) something actually reads `rtdb`.
const REQUIRED_ENV_VARS = [
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY',
];

let initError = null;
let appModule = null; // firebase-admin/app
let authModule = null; // firebase-admin/auth
let firestoreModule = null; // firebase-admin/firestore
let databaseModule = null; // firebase-admin/database
let app = null; // the initialized Firebase app instance

function missingEnvVars() {
  return REQUIRED_ENV_VARS.filter((key) => !process.env[key] || !process.env[key].trim());
}

try {
  // Import only the modular sub-packages actually used (app, auth,
  // firestore) instead of the whole `firebase-admin` package. The full
  // package also bundles Storage, Messaging, Remote Config, ML, etc., which
  // this app never uses — pulling all of that in makes the esbuild-bundled
  // function noticeably bigger, which slows down cold starts and can push a
  // request past Netlify's function timeout (a genuine timeout comes back
  // to the browser as a bare, empty 500 with no error detail at all — the
  // "Function admit-student failed (HTTP 500) and returned an empty
  // response" case). Trimming the bundle reduces that risk.
  // eslint-disable-next-line global-require
  appModule = require('firebase-admin/app');
  // eslint-disable-next-line global-require
  authModule = require('firebase-admin/auth');
  // eslint-disable-next-line global-require
  firestoreModule = require('firebase-admin/firestore');
  // eslint-disable-next-line global-require
  databaseModule = require('firebase-admin/database');
} catch (e) {
  initError = new Error(
    `Server dependency "firebase-admin" failed to load (${e.message}). This usually means the ` +
    `Netlify Functions bundle was deployed without installing netlify/functions/package.json's ` +
    `dependencies. Run "npm install" inside the netlify/functions folder (or redeploy so Netlify's ` +
    `build does it for you), then redeploy/restart.`
  );
}

if (appModule && !appModule.getApps().length) {
  const missing = missingEnvVars();
  if (missing.length) {
    initError = new Error(
      `Server is not configured: missing Netlify environment variable(s) ${missing.join(', ')}. ` +
      `Set these in Netlify (Site settings > Environment variables) or in your local .env — see .env.example.`
    );
  } else {
    try {
      app = appModule.initializeApp({
        credential: appModule.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          // Netlify env vars store \n as literal characters — convert back to real newlines
          privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
        }),
        // Only set if provided — Firestore/Auth (used by admit-student and
        // everything else) don't need this at all, only `rtdb` does.
        ...(process.env.FIREBASE_DATABASE_URL ? { databaseURL: process.env.FIREBASE_DATABASE_URL } : {}),
      });
    } catch (e) {
      initError = new Error(`Firebase Admin failed to initialize: ${e.message}`);
    }
  }
} else if (appModule) {
  [app] = appModule.getApps();
}

// If init failed, these getters throw a clear error the moment a function
// tries to actually use them (instead of `admin.auth()` throwing its own
// cryptic "app not initialized" error).
function ensureInitialized() {
  if (initError) {
    const err = new Error(initError.message);
    err.statusCode = 500;
    throw err;
  }
}

const auth = new Proxy({}, {
  get(_target, prop) {
    ensureInitialized(); // throws before `app` is ever dereferenced if it's null
    const instance = authModule.getAuth(app);
    const value = instance[prop];
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

const db = new Proxy({}, {
  get(_target, prop) {
    ensureInitialized();
    const instance = firestoreModule.getFirestore(app);
    const value = instance[prop];
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

const rtdb = new Proxy({}, {
  get(_target, prop) {
    ensureInitialized();
    if (!process.env.FIREBASE_DATABASE_URL || !process.env.FIREBASE_DATABASE_URL.trim()) {
      const err = new Error(
        'Realtime Database was used but FIREBASE_DATABASE_URL is not set. Add it in Netlify ' +
        '(Site settings > Environment variables) if this feature is needed.'
      );
      err.statusCode = 500;
      throw err;
    }
    const instance = databaseModule.getDatabase(app);
    const value = instance[prop];
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

/**
 * Verifies the Authorization: Bearer <idToken> header and returns the
 * decoded token (including custom claims like role). Throws if invalid.
 */
async function verifyRequestUser(event) {
  ensureInitialized();
  const header = event.headers.authorization || event.headers.Authorization;
  if (!header || !header.startsWith('Bearer ')) {
    const err = new Error('Missing Authorization header. Please log out and log back in, then try again.');
    err.statusCode = 401;
    throw err;
  }
  const idToken = header.split('Bearer ')[1];
  try {
    return await authModule.getAuth(app).verifyIdToken(idToken);
  } catch (e) {
    const err = new Error('Invalid or expired session. Please log out and log back in, then try again.');
    err.statusCode = 401;
    throw err;
  }
}

/** Throws 403 unless the decoded token's role is in allowedRoles */
function requireRole(decodedToken, allowedRoles) {
  if (!allowedRoles.includes(decodedToken.role)) {
    const err = new Error(
      `Forbidden: this action requires one of these roles: ${allowedRoles.join(', ')} (your role: ${decodedToken.role || 'none'}).`
    );
    err.statusCode = 403;
    throw err;
  }
}

// ------------------------------------------------------------------
// Per-user permission overrides (Staff Permissions page).
//
// This mirrors src/utils/roles.js's PERMISSIONS matrix + can() — kept as a
// manual copy because these Netlify Functions run as plain CommonJS and
// can't import the frontend's ES module. If a key is added there, add it
// here too. Only the keys a Netlify function actually gates are listed.
//
// Previously every privileged function used requireRole(['owner','admin'])
// even for actions the owner can delegate to a specific teacher via
// per-user overrides (e.g. "Issue certificates") — so granting that
// permission on the Staff Permissions page updated the UI, but the actual
// server call still came back 403 Forbidden for that teacher. This is the
// real (server-side) enforcement counterpart of that UI toggle.
// ------------------------------------------------------------------
const PERMISSIONS = {
  MANAGE_ADMISSIONS: ['owner', 'admin'],
  MANAGE_TEACHERS: ['owner', 'admin'],
  MANAGE_STUDENTS: ['owner', 'admin'],
  MANAGE_FEES: ['owner', 'admin'],
  MANAGE_TRANSPORT: ['owner', 'admin'],
  MANAGE_ANNOUNCEMENTS: ['owner', 'admin', 'teacher'],
  ENTER_RESULTS: ['owner', 'admin', 'teacher'],
  PUBLISH_RESULTS: ['owner', 'admin', 'teacher'],
  MANAGE_EXAMS: ['owner', 'admin'],
  DOWNLOAD_MARKSHEET: ['owner', 'admin', 'teacher', 'student'],
  DOWNLOAD_REPORTS: ['owner', 'admin'],
  MANAGE_CLASSES: ['owner', 'admin'],
  ISSUE_CERTIFICATES: ['owner', 'admin'],
};

/**
 * Resolves whether `decodedToken` may perform `permissionKey`, checking the
 * owner-set override on users/{uid}.permissions first and falling back to
 * the role default. The owner account always passes (matches the frontend's
 * `can()`/Staff Permissions page copy: "Nothing here affects your own
 * owner account, which always has full access").
 */
async function hasPermission(decodedToken, permissionKey) {
  if (decodedToken.role === 'owner') return true;

  let overrides = null;
  try {
    const snap = await db.collection('users').doc(decodedToken.uid).get();
    overrides = snap.exists ? (snap.data().permissions || null) : null;
  } catch {
    overrides = null; // fall back to the role default if the profile can't be read
  }

  if (overrides && Object.prototype.hasOwnProperty.call(overrides, permissionKey)) {
    return !!overrides[permissionKey];
  }
  return (PERMISSIONS[permissionKey] || []).includes(decodedToken.role);
}

/** Throws 403 unless `hasPermission(decodedToken, permissionKey)` is true. */
async function requirePermission(decodedToken, permissionKey) {
  const allowed = await hasPermission(decodedToken, permissionKey);
  if (!allowed) {
    const err = new Error(
      `Forbidden: this action requires the "${permissionKey}" permission. Ask the owner to grant ` +
      `it from Staff Permissions (your role: ${decodedToken.role || 'none'}).`
    );
    err.statusCode = 403;
    throw err;
  }
}

// Firestore/Auth's underlying gRPC client throws errors shaped like
// "8 RESOURCE_EXHAUSTED: Quota exceeded." (code 8 = RESOURCE_EXHAUSTED).
// This surfaces whenever the Firebase project has burned through its
// current read/write/account-creation quota (very easy to hit on the free
// Spark plan, or during a short burst of near-simultaneous requests) — it
// is a real Google Cloud/Firebase quota limit, not an app bug, but the raw
// "8 RESOURCE_EXHAUSTED: Quota exceeded." text is meaningless to an owner
// clicking "Admit Student". isQuotaExceededError()/withRetry() below give
// callers a way to (a) recognize this specific error and (b) automatically
// retry it a few times, since a lot of real-world RESOURCE_EXHAUSTED hits
// are a brief per-second rate limit clearing within a second or two rather
// than the hard daily cap.
function isQuotaExceededError(err) {
  const code = err && err.code;
  const message = (err && err.message) || '';
  return code === 8 || code === 'resource-exhausted' || /RESOURCE_EXHAUSTED/i.test(message);
}

/**
 * Retries `fn` a few times with exponential backoff when it fails with a
 * quota/rate-limit (RESOURCE_EXHAUSTED) or transient UNAVAILABLE error.
 * Any other error is re-thrown immediately on the first attempt.
 */
async function withRetry(fn, { attempts = 3, baseDelayMs = 400 } = {}) {
  let lastErr;
  for (let i = 0; i < attempts; i += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      return await fn();
    } catch (err) {
      lastErr = err;
      const isTransient = isQuotaExceededError(err) || err?.code === 14 || err?.code === 'unavailable';
      if (!isTransient || i === attempts - 1) throw err;
      const delay = baseDelayMs * 2 ** i + Math.floor(Math.random() * 150);
      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => { setTimeout(resolve, delay); });
    }
  }
  throw lastErr;
}

/** Maps common Firebase Auth admin-SDK error codes to human-readable messages. */
function friendlyAuthErrorMessage(err) {
  const code = err && err.code;
  if (isQuotaExceededError(err)) {
    return 'Firebase has temporarily rate-limited this project (quota exceeded) — this is a Google ' +
      'Cloud/Firebase limit, not something wrong with the form. This is usually a short-lived burst ' +
      'limit that clears within a minute; please wait a moment and try again. If it keeps happening, ' +
      "your project may have hit its daily free-tier quota — check Usage & billing in the Firebase " +
      'console and consider upgrading to the Blaze (pay-as-you-go) plan, which removes those caps.';
  }
  switch (code) {
    case 'auth/email-already-exists':
      return 'An account with this email already exists. Use a different email address, or edit/reset the existing account instead of creating a new one.';
    case 'auth/invalid-email':
      return 'That email address is not valid.';
    case 'auth/invalid-password':
      return 'Password must be at least 6 characters.';
    case 'auth/uid-already-exists':
      return 'That user ID is already in use.';
    case 'auth/user-not-found':
      return 'No account was found for that user.';
    default:
      return (err && err.message) || 'Unexpected server error. Check the Netlify function logs for details.';
  }
}

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

/**
 * Always builds a response with a non-empty, human-readable `error` field.
 * Using `{ error: err.message }` directly is risky: if `err.message` is
 * ever undefined/empty, JSON.stringify() silently drops the key, the
 * response body becomes "{}", and the frontend falls back to a generic
 * "Function X failed (HTTP 500)" with zero detail — which is exactly the
 * confusing error this project was hitting. This helper guarantees that
 * never happens again.
 */
function errorResponse(err) {
  const message = friendlyAuthErrorMessage(err) || 'Unexpected server error. Check the Netlify function logs for details.';
  return jsonResponse(err.statusCode || 500, { error: message });
}

module.exports = {
  auth, db, rtdb, verifyRequestUser, requireRole, hasPermission, requirePermission,
  jsonResponse, errorResponse, friendlyAuthErrorMessage, isQuotaExceededError, withRetry,
};
