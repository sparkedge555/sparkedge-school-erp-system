const crypto = require('crypto');
const { db, verifyRequestUser, requirePermission, jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/create-payment-request
 * Body: { studentId, amount, feeName, term?, structureId? }
 *
 * Owner/admin only. Creates a paymentRequests doc with a random, unguessable
 * token and returns it — the frontend builds the shareable link as
 * `${origin}/pay/${token}`. The request also immediately becomes visible on
 * the student's own Fee Status page (it just reads paymentRequests where
 * studentId == them), so sharing the link separately is optional — the
 * student/parent can pay directly from the portal too.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const requester = await verifyRequestUser(event);
    await requirePermission(requester, 'MANAGE_FEES');

    const { studentId, amount, feeName, term, structureId } = JSON.parse(event.body || '{}');
    if (!studentId || !amount || Number(amount) <= 0) {
      return jsonResponse(400, { error: 'studentId and a valid amount are required' });
    }

    const studentSnap = await db.collection('students').doc(studentId).get();
    if (!studentSnap.exists) return jsonResponse(404, { error: 'Student not found' });

    const token = crypto.randomBytes(16).toString('hex');
    const ref = await db.collection('paymentRequests').add({
      studentId,
      amount: Number(amount),
      feeName: feeName || 'Fee',
      term: term || null,
      structureId: structureId || null,
      token,
      status: 'pending',
      createdBy: requester.uid,
      createdAt: Date.now(),
    });

    return jsonResponse(200, { requestId: ref.id, token });
  } catch (err) {
    return errorResponse(err);
  }
};
