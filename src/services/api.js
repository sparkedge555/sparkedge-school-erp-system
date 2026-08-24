// Thin wrapper around Netlify Functions (server-side privileged actions).
// All requests attach the user's Firebase ID token for auth verification.
import { auth } from '../firebase';

async function callFunction(name, payload = {}) {
  const user = auth.currentUser;
  const idToken = user ? await user.getIdToken() : null;

  let res;
  try {
    res = await fetch(`/.netlify/functions/${name}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify(payload),
    });
  } catch (networkErr) {
    // fetch() itself threw — the endpoint couldn't be reached at all.
    throw new Error(
      `Could not reach "${name}". If you're developing locally, make sure the project is ` +
      `started with "netlify dev" (not just "vite"/"npm run dev") so Netlify Functions run on ` +
      `http://localhost:8888 — plain "npm run dev" does not serve /.netlify/functions/*.`
    );
  }

  // Read as text first: a failed/misconfigured function can return an HTML
  // error page instead of JSON, and res.json() would otherwise just throw an
  // unhelpful "Unexpected token <" with no context.
  const rawText = await res.text();
  let data = {};
  let parseFailed = false;
  if (!rawText) {
    // A completely empty body on a failed request means the function crashed
    // at the platform level (timeout, cold-start failure, etc.) before our
    // own error-handling code ever ran. Treat this the same as unparsable
    // JSON so it gets a real, actionable message below instead of silently
    // falling through to the generic "failed (HTTP 500)" with zero detail.
    parseFailed = !res.ok;
  } else {
    try {
      data = JSON.parse(rawText);
    } catch {
      parseFailed = true;
    }
  }

  if (!res.ok) {
    if (data && data.error) throw new Error(data.error);
    // If the function crashed before our own handler code ran (e.g. a
    // missing dependency, a syntax error, or a timeout), Netlify/AWS Lambda
    // returns ITS OWN crash JSON shape — { errorMessage, errorType, trace }
    // — instead of our { error: "..." } shape. Previously that fell through
    // silently to the generic message below with zero detail. Surface it.
    if (data && (data.errorMessage || data.errorType)) {
      throw new Error(
        `Function "${name}" crashed before it could respond (HTTP ${res.status}): ` +
        `${data.errorMessage || data.errorType}. This is usually a missing/misconfigured server ` +
        `dependency or environment variable — check the function's deploy/runtime logs in Netlify.`
      );
    }
    if (res.status === 404) {
      throw new Error(
        `Function "${name}" was not found (HTTP 404). It may not be deployed yet, or — if you're ` +
        `developing locally — make sure you started the project with "npm run dev" (which runs both ` +
        `Vite and the local functions server together) rather than "npm run dev:vite-only" or plain ` +
        `"vite". See LOCAL_DEV_FIX.md if this persists.`
      );
    }
    if (parseFailed) {
      throw new Error(
        `Function "${name}" failed (HTTP ${res.status}) and returned ${rawText ? 'a non-JSON response' : 'an empty response'} ` +
        `— it likely crashed or timed out before it could send back an error message. ` +
        `Check your Netlify function logs / environment variables (FIREBASE_PROJECT_ID, ` +
        `FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY) for the real cause.`
      );
    }
    throw new Error(`Function "${name}" failed (HTTP ${res.status}).`);
  }

  return data;
}

export const Api = {
  createUser: (payload) => callFunction('create-user', payload),
  setUserRole: (payload) => callFunction('set-user-role', payload),
  updateLogin: (payload) => callFunction('update-login', payload),
  // Fully removes a person: Auth login + users/{uid} + teachers/{uid} or
  // students/{uid} + teacherSalaries/{uid}. See netlify/functions/delete-user.js
  // for why this replaced plain client-side deleteDoc() calls.
  deleteUser: (payload) => callFunction('delete-user', payload),
  admitStudent: (payload) => callFunction('admit-student', payload),
  recordPayment: (payload) => callFunction('record-payment', payload),
  generateFeeInvoice: (payload) => callFunction('generate-fee-invoice', payload),
  issueCertificate: (payload) => callFunction('issue-certificate', payload),
  // Server-side gated data for the "Downloads & Reports" page (see
  // netlify/functions/download-report.js) — requires DOWNLOAD_REPORTS.
  downloadReport: (payload) => callFunction('download-report', payload),
  // Server-side gated single-student marksheet fetch for the "Marksheet"
  // download buttons on ResultsEntryPanel / owner/Results.jsx (see
  // netlify/functions/download-marksheet.js) — requires DOWNLOAD_MARKSHEET.
  downloadMarksheetData: (payload) => callFunction('download-marksheet', payload),
  getDashboardStats: (payload) => callFunction('get-dashboard-stats', payload),
  // --- Online payments (Razorpay) — see PAYMENTS.md ---
  createRazorpayOrder: (payload) => callFunction('create-razorpay-order', payload),
  // Owner/admin generating a shareable payment link for a student
  createPaymentRequest: (payload) => callFunction('create-payment-request', payload),
  cancelPaymentRequest: (payload) => callFunction('cancel-payment-request', payload),
  // Public — looks up a payment link by its token (no auth required)
  getPaymentRequest: (payload) => callFunction('get-payment-request', payload),
  // Public — confirms a payment made against a payment-link token
  confirmPaymentRequest: (payload) => callFunction('confirm-payment-request', payload),
  // Public (no auth) — sends a custom-branded "Reset Your Password" email
  // via Resend if configured; returns { sent: false, reason: 'not_configured' }
  // otherwise so the caller can fall back to Firebase's default reset email.
  // See PASSWORD_RESET_EMAIL.md.
  sendPasswordReset: (payload) => callFunction('send-password-reset', payload),
};
