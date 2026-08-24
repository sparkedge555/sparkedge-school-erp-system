const { db, verifyRequestUser, requirePermission, jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/cancel-payment-request
 * Body: { requestId }
 * Owner/admin only. Voids a payment link before it's been paid — e.g. it
 * was created for the wrong amount/student. Already-paid requests can't be
 * cancelled (that would desync from the feePayments record it created).
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const requester = await verifyRequestUser(event);
    await requirePermission(requester, 'MANAGE_FEES');

    const { requestId } = JSON.parse(event.body || '{}');
    if (!requestId) return jsonResponse(400, { error: 'requestId is required' });

    const ref = db.collection('paymentRequests').doc(requestId);
    const snap = await ref.get();
    if (!snap.exists) return jsonResponse(404, { error: 'Payment request not found' });
    if (snap.data().status === 'paid') {
      return jsonResponse(400, { error: 'This link has already been paid and cannot be cancelled.' });
    }

    await ref.update({ status: 'cancelled', cancelledAt: Date.now(), cancelledBy: requester.uid });
    return jsonResponse(200, { cancelled: true });
  } catch (err) {
    return errorResponse(err);
  }
};
