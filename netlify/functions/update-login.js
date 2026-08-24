const {
  auth, db, verifyRequestUser, requireRole, jsonResponse, errorResponse,
} = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/update-login
 * Body: { uid, email?, password? }
 * Owner/admin only. Updates a user's Firebase Auth login email and/or
 * password directly — no need to know/paste a UID from the Firebase
 * Console, since the caller already has it from the teacher/student record
 * they're editing (Firestore doc id === Auth uid throughout this app).
 * Also mirrors a changed email into users/{uid} and teachers/{uid} (or
 * students/{uid}) so the rest of the app stays in sync.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const requester = await verifyRequestUser(event);
    requireRole(requester, ['owner', 'admin']);

    let body;
    try {
      body = JSON.parse(event.body || '{}');
    } catch {
      return jsonResponse(400, { error: 'Invalid request body (expected JSON).' });
    }

    const { uid, email, password } = body;
    if (!uid) return jsonResponse(400, { error: 'uid is required' });
    if (!email && !password) {
      return jsonResponse(400, { error: 'Provide a new email and/or a new password to update.' });
    }
    if (password && password.length < 6) {
      return jsonResponse(400, { error: 'Password must be at least 6 characters.' });
    }

    const updatePayload = {};
    if (email && email.trim()) updatePayload.email = email.trim();
    if (password) updatePayload.password = password;

    try {
      await auth.updateUser(uid, updatePayload);
    } catch (e) {
      return errorResponse(e);
    }

    // Keep Firestore profile docs in sync with the new email (best-effort —
    // login itself already succeeded at this point).
    if (updatePayload.email) {
      const updates = [
        db.collection('users').doc(uid).set({ email: updatePayload.email }, { merge: true }).catch(() => {}),
        db.collection('teachers').doc(uid).set({ email: updatePayload.email }, { merge: true }).catch(() => {}),
        db.collection('students').doc(uid).set({ email: updatePayload.email }, { merge: true }).catch(() => {}),
      ];
      await Promise.all(updates);
    }

    return jsonResponse(200, {
      success: true,
      emailUpdated: Boolean(updatePayload.email),
      passwordUpdated: Boolean(updatePayload.password),
    });
  } catch (err) {
    return errorResponse(err);
  }
};
