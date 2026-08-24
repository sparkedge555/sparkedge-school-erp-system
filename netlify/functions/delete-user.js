const {
  auth, db, verifyRequestUser, requireRole, requirePermission, jsonResponse, errorResponse,
} = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/delete-user
 * Body: { uid }
 * Owner/admin only. This is the ONE place a person account should ever be
 * removed from — it deletes the Firebase Auth login AND every Firestore
 * doc that mirrors that person, so nothing is left behind to reappear
 * elsewhere in the app (Staff Permissions, Settings > Change a user's
 * role, etc).
 *
 * Before this function existed, "Remove" on the Teachers/Students page
 * only ever ran a client-side deleteDoc() on teachers/{id} or
 * students/{id} — it never touched users/{id}, teacherSalaries/{id}, or
 * the Auth account itself (the client SDK can't delete Auth accounts at
 * all, and Firestore rules block admins from deleting users/{id} anyway).
 * That left three problems:
 *   1. The "removed" teacher/student could still log in — their Auth
 *      account and role claim were untouched.
 *   2. Their users/{uid} doc (name/email/role) stayed forever, so they
 *      kept showing up in Staff Permissions and the "Change a user's
 *      role" picker as if they were still a real account.
 *   3. Owner-only teacherSalaries/{uid} docs were orphaned too.
 *
 * This function fixes all three going forward, AND can be used to clean
 * up accounts that were already left in that broken state — it doesn't
 * require the teachers/{uid} or students/{uid} doc to still exist, and
 * every individual delete is best-effort (a piece that's already gone
 * is simply skipped, never treated as an error).
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const requester = await verifyRequestUser(event);

    let body;
    try {
      body = JSON.parse(event.body || '{}');
    } catch {
      return jsonResponse(400, { error: 'Invalid request body (expected JSON).' });
    }

    const { uid } = body;
    if (!uid) return jsonResponse(400, { error: 'uid is required' });

    if (uid === requester.uid) {
      return jsonResponse(400, { error: "You can't remove your own account from here." });
    }

    // Look up the canonical role from Firestore rather than trusting the
    // client — also tells us whether this is a normal delete or a
    // clean-up of an already-orphaned record (userDoc missing entirely).
    const userRef = db.collection('users').doc(uid);
    const userSnap = await userRef.get();
    const targetRole = userSnap.exists ? userSnap.data().role : null;

    // Only the owner may remove an admin or owner account.
    if ((targetRole === 'owner' || targetRole === 'admin') && requester.role !== 'owner') {
      return jsonResponse(403, { error: 'Only the owner can remove admin/owner accounts.' });
    }
    // Removing a teacher or student account requires the matching Staff
    // Permissions grant, same as creating one (see create-user.js) — the
    // owner/admin-only check above already covers admin/owner targets, and
    // orphaned/unrecognized records (targetRole === null, e.g. leftover
    // account clean-up from the owner-only Staff Permissions page) fall
    // back to the original owner/admin-only rule.
    if (targetRole === 'teacher') {
      await requirePermission(requester, 'MANAGE_TEACHERS');
    } else if (targetRole === 'student') {
      await requirePermission(requester, 'MANAGE_STUDENTS');
    } else if (targetRole === null) {
      requireRole(requester, ['owner', 'admin']);
    }

    // Never allow removing the last remaining owner account — that would
    // lock the school out of its own system with no one able to undo it.
    if (targetRole === 'owner') {
      const ownersSnap = await db.collection('users').where('role', '==', 'owner').get();
      if (ownersSnap.size <= 1) {
        return jsonResponse(400, { error: 'Cannot remove the only owner account.' });
      }
    }

    // 1. Delete the Auth account (kills their login immediately). Ignore
    //    "already gone" — that's exactly the orphaned state we're cleaning up.
    try {
      await auth.deleteUser(uid);
    } catch (e) {
      if (e.code !== 'auth/user-not-found') return errorResponse(e);
    }

    // 2. Delete every Firestore doc that mirrors this person. Each is
    //    independent/best-effort so a missing piece never blocks the rest.
    const deletes = [
      userRef.delete().catch(() => {}),
      db.collection('teachers').doc(uid).delete().catch(() => {}),
      db.collection('students').doc(uid).delete().catch(() => {}),
      db.collection('teacherSalaries').doc(uid).delete().catch(() => {}),
    ];
    await Promise.all(deletes);

    return jsonResponse(200, { success: true, role: targetRole });
  } catch (err) {
    return errorResponse(err);
  }
};
