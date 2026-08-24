const {
  auth, db, verifyRequestUser, requirePermission, jsonResponse, errorResponse,
} = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/create-user
 * Body: {
 *   email, password, name, role: 'teacher'|'student'|'admin'|'owner',
 *   extra?: {},      // merged into users/{uid} and (for teachers) teachers/{uid}
 *   salary?: number,  // teacher-only, OWNER-ONLY. Never stored in `extra` /
 *                     // teachers/{uid} (which admin/teacher-self/students can
 *                     // read) — stored in a separate teacherSalaries/{uid}
 *                     // doc that only the owner can read or write.
 *   permissions?: {}  // admin-only, OWNER-ONLY. Initial `permissions`
 *                     // override map (see utils/roles.js) applied at
 *                     // creation time — e.g. a Driver/Accountant/etc.
 *                     // designation's starting permission preset from the
 *                     // Settings > Create staff account form. Same field
 *                     // the owner can later edit on the Staff Permissions
 *                     // page; setting it here just avoids a brand new
 *                     // staff login starting out with full default admin
 *                     // access before the owner gets a chance to scope it.
 * }
 * Only owner/admin may call this. Creates the Firebase Auth user, sets the
 * 'role' custom claim, and writes a matching profile doc to users/{uid}.
 * If any Firestore write fails after the Auth account was created, the
 * Auth account is rolled back so the email can be retried immediately.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  let createdUid = null;

  try {
    const requester = await verifyRequestUser(event);

    let body;
    try {
      body = JSON.parse(event.body || '{}');
    } catch {
      return jsonResponse(400, { error: 'Invalid request body (expected JSON).' });
    }

    const { email, password, name, role, extra = {}, salary, permissions } = body;

    if (!email || !password || !name || !role) {
      return jsonResponse(400, { error: 'email, password, name and role are required' });
    }
    if (!['owner', 'admin', 'teacher', 'student'].includes(role)) {
      return jsonResponse(400, { error: 'Invalid role' });
    }
    if (password.length < 6) {
      return jsonResponse(400, { error: 'Password must be at least 6 characters.' });
    }
    // Only the owner can create another owner or admin account
    if ((role === 'owner' || role === 'admin') && requester.role !== 'owner') {
      return jsonResponse(403, { error: 'Only the owner can create admin/owner accounts' });
    }
    // Creating a teacher or student account requires the matching Staff
    // Permissions grant (defaults to owner/admin — see utils/roles.js
    // PERMISSIONS) instead of a hardcoded owner/admin-only check, so the
    // owner can delegate account creation to a specific teacher via
    // "Manage teacher accounts" / "Manage student records". Owner/admin
    // account creation above is unaffected — that stays owner-only.
    await requirePermission(requester, role === 'teacher' ? 'MANAGE_TEACHERS' : 'MANAGE_STUDENTS');

    let userRecord;
    try {
      userRecord = await auth.createUser({ email: email.trim(), password, displayName: name.trim() });
    } catch (e) {
      return errorResponse(e);
    }
    createdUid = userRecord.uid;

    try {
      await auth.setCustomUserClaims(userRecord.uid, { role });

      // Never let a `salary` or `permissions` key leak in via `extra` (which
      // gets written to documents/paths with wider read access, or could be
      // used to smuggle in access this endpoint doesn't intend to grant).
      const { salary: _ignoredFromExtra, permissions: _ignoredPermsFromExtra, ...safeExtra } = extra || {};

      // Initial permission overrides (e.g. a designation preset like Driver/
      // Accountant — see utils/roles.js DESIGNATION_PERMISSION_PRESETS) are
      // only honored for admin accounts created by the owner — same
      // trust boundary as the Staff Permissions page itself, just applied
      // at creation time instead of via a later updateDoc.
      const safePermissions = (
        permissions && typeof permissions === 'object' && !Array.isArray(permissions)
        && role === 'admin' && requester.role === 'owner'
      ) ? permissions : undefined;

      await db.collection('users').doc(userRecord.uid).set({
        name: name.trim(),
        email: email.trim(),
        role,
        createdAt: Date.now(),
        ...(safePermissions ? { permissions: safePermissions } : {}),
        ...safeExtra,
      });

      // Mirror into the role-specific collection so list/detail pages can query it directly
      if (role === 'teacher') {
        await db.collection('teachers').doc(userRecord.uid).set({
          name: name.trim(), email: email.trim(), createdAt: Date.now(), ...safeExtra,
        });

        // Salary is owner-eyes-only: stored in a separate collection whose
        // Firestore rules only allow the owner to read/write it, and only
        // ever set here when the requester is actually the owner.
        if (salary !== undefined && salary !== null && salary !== '' && requester.role === 'owner') {
          await db.collection('teacherSalaries').doc(userRecord.uid).set({
            teacherId: userRecord.uid,
            monthlySalary: Number(salary) || 0,
            updatedAt: Date.now(),
            updatedBy: requester.uid,
          });
        }
      }
    } catch (writeErr) {
      await auth.deleteUser(createdUid).catch(() => {});
      const err = new Error(
        `Could not save the account profile (the login was rolled back, no orphan account was left behind): ${writeErr.message}`
      );
      err.statusCode = 500;
      throw err;
    }

    return jsonResponse(200, { uid: userRecord.uid });
  } catch (err) {
    return errorResponse(err);
  }
};
