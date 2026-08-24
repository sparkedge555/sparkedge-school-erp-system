const {
  auth, db, verifyRequestUser, requireRole, jsonResponse, errorResponse,
} = require('./utils/firebaseAdmin');
// eslint-disable-next-line global-require
const { FieldValue } = require('firebase-admin/firestore');

/**
 * POST /.netlify/functions/set-user-role
 * Body: {
 *   uid, role,
 *   designation?,             // admin-only. Staff "job" label — see
 *                              // utils/roles.js DESIGNATIONS. Ignored
 *                              // unless role === 'admin'.
 *   customDesignation?,       // admin-only, only used when designation === 'other'.
 *   permissions?: {},         // optional. When provided AND role === 'admin',
 *                              // REPLACES this person's permission overrides
 *                              // entirely (e.g. the designation's default
 *                              // preset from utils/roles.js
 *                              // DESIGNATION_PERMISSION_PRESETS). Omit to
 *                              // leave their existing overrides untouched.
 * }
 * Owner-only. Updates the custom claim AND the users/{uid}.role field so
 * both the auth token and Firestore stay in sync.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const requester = await verifyRequestUser(event);
    requireRole(requester, ['owner']);

    const {
      uid, role, designation, customDesignation, permissions,
    } = JSON.parse(event.body || '{}');
    if (!uid || !role) return jsonResponse(400, { error: 'uid and role are required' });
    if (!['owner', 'admin', 'teacher', 'student'].includes(role)) {
      return jsonResponse(400, { error: 'Invalid role' });
    }

    // An owner changing their OWN role (accidentally or otherwise) could
    // instantly lock them out of the account that's the only one able to
    // undo it. Force that to happen from another owner's login instead.
    if (uid === requester.uid) {
      return jsonResponse(400, { error: "You can't change your own role from here — ask another owner to do it." });
    }

    const targetSnap = await db.collection('users').doc(uid).get();
    if (!targetSnap.exists) return jsonResponse(404, { error: 'That account no longer exists.' });
    const currentRole = targetSnap.data().role;

    // Never allow demoting the last remaining owner — same "locked out of
    // your own school" risk, just one step removed from the check above.
    if (currentRole === 'owner' && role !== 'owner') {
      const ownersSnap = await db.collection('users').where('role', '==', 'owner').get();
      if (ownersSnap.size <= 1) {
        return jsonResponse(400, { error: 'Cannot change the role of the only owner account.' });
      }
    }

    // This school only ever has ONE owner at a time (see Settings > Create
    // a staff account, which no longer offers "Owner" as a creatable role).
    // So promoting someone to Owner here is really an ownership *transfer*:
    // every existing owner (there should only be one, but this is written
    // to be safe even if more than one somehow exists) is demoted to Admin
    // in the same request, so the invariant "exactly one owner" always
    // holds after this call returns. The requester will see their own
    // account become Admin next time their token refreshes.
    if (role === 'owner') {
      const existingOwnersSnap = await db.collection('users').where('role', '==', 'owner').get();
      const demotions = existingOwnersSnap.docs.filter((d) => d.id !== uid);
      await Promise.all(demotions.map(async (d) => {
        await auth.setCustomUserClaims(d.id, { role: 'admin' });
        await d.ref.update({
          role: 'admin', roleUpdatedAt: Date.now(), designation: 'manager',
        });
      }));
    }

    await auth.setCustomUserClaims(uid, { role });

    const updates = { role, roleUpdatedAt: Date.now() };
    if (role === 'admin') {
      // Designation ("what job is this person doing") only makes sense for
      // admin-level staff accounts — see utils/roles.js DESIGNATIONS.
      if (designation) {
        updates.designation = designation;
        updates.customDesignation = (designation === 'other' && customDesignation)
          ? customDesignation : FieldValue.delete();
      }
      // Only overwrite permission overrides if the caller explicitly sent
      // some (e.g. applying a designation's default preset) — otherwise
      // leave whatever the owner previously set on Staff Permissions alone.
      if (permissions && typeof permissions === 'object' && !Array.isArray(permissions)) {
        updates.permissions = permissions;
      }
    } else {
      // Teacher/student/owner accounts don't use designation — drop any
      // leftover value from a previous admin stint so it doesn't show up
      // as a stale label on Staff Permissions.
      updates.designation = FieldValue.delete();
      updates.customDesignation = FieldValue.delete();
    }
    await db.collection('users').doc(uid).update(updates);

    return jsonResponse(200, { success: true });
  } catch (err) {
    return errorResponse(err);
  }
};
