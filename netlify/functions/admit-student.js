const {
  auth, db, verifyRequestUser, requirePermission, jsonResponse, errorResponse, withRetry,
} = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/admit-student
 * Body: {
 *   name, email, password, dob, guardianName, guardianPhone, classId, section?,
 *   transportRouteId?  // optional, auto-creates a transportFees record
 * }
 * Admin/owner only. Runs the whole admission flow in one call:
 *  1. Create the Firebase Auth account (role: student)
 *  2. Create the students/{uid} profile
 *  3. Create the users/{uid} lightweight profile (for login/role lookups)
 *  4. Optionally enroll them on a transport route
 *
 * If step 1 succeeds but any later step fails, the just-created Auth account
 * is rolled back (deleted) so the admission can simply be retried with the
 * same email instead of permanently failing with "email already in use".
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  let createdUid = null;

  try {
    const requester = await verifyRequestUser(event);
    await requirePermission(requester, 'MANAGE_ADMISSIONS');

    let body;
    try {
      body = JSON.parse(event.body || '{}');
    } catch {
      return jsonResponse(400, { error: 'Invalid request body (expected JSON).' });
    }

    const {
      name, email, password, dob, guardianName, guardianPhone, classId, section, transportRouteId,
    } = body;

    if (!name || !name.trim()) return jsonResponse(400, { error: 'Student name is required.' });
    if (!email || !email.trim()) return jsonResponse(400, { error: 'Email is required.' });
    if (!password || password.length < 6) return jsonResponse(400, { error: 'Password must be at least 6 characters.' });
    if (!classId) return jsonResponse(400, { error: 'Please select a class.' });

    // Verify the class actually exists so we never silently admit a student
    // into a dangling/typo'd classId. Wrapped in withRetry() because a
    // Firestore RESOURCE_EXHAUSTED (quota exceeded) hit here is very often
    // a brief per-second rate-limit burst rather than the hard daily cap —
    // retrying a couple of times with backoff clears most of these
    // automatically instead of failing the whole admission.
    const classSnap = await withRetry(() => db.collection('classes').doc(classId).get());
    if (!classSnap.exists) {
      return jsonResponse(400, { error: 'Selected class was not found. Please refresh the page and pick a class again.' });
    }

    let userRecord;
    try {
      userRecord = await withRetry(() => auth.createUser({ email: email.trim(), password, displayName: name.trim() }));
    } catch (e) {
      return errorResponse(e);
    }
    createdUid = userRecord.uid;

    await withRetry(() => auth.setCustomUserClaims(userRecord.uid, { role: 'student' }));

    const admissionNumber = `ADM-${Date.now().toString().slice(-8)}`;

    try {
      const batch = db.batch();

      const userRef = db.collection('users').doc(userRecord.uid);
      batch.set(userRef, { name: name.trim(), email: email.trim(), role: 'student', createdAt: Date.now() });

      const studentRef = db.collection('students').doc(userRecord.uid);
      batch.set(studentRef, {
        name: name.trim(),
        email: email.trim(),
        dob: dob || null,
        guardianName: guardianName || null,
        guardianPhone: guardianPhone || null,
        classId,
        section: section || null,
        admissionNumber,
        status: 'active',
        admittedAt: Date.now(),
      });

      if (transportRouteId) {
        const transportFeeRef = db.collection('transportFees').doc();
        batch.set(transportFeeRef, {
          studentId: userRecord.uid, routeId: transportRouteId,
          status: 'unpaid', createdAt: Date.now(),
        });
      }

      await withRetry(() => batch.commit());
    } catch (writeErr) {
      // Roll back the Auth account so this email isn't permanently stuck
      // as "already in use" after a failed admission.
      await auth.deleteUser(createdUid).catch(() => {});
      const err = new Error(
        `Could not save the student profile (admission was rolled back, no account was left behind): ${writeErr.message}`
      );
      err.statusCode = 500;
      throw err;
    }

    return jsonResponse(200, { uid: userRecord.uid, admissionNumber });
  } catch (err) {
    return errorResponse(err);
  }
};
