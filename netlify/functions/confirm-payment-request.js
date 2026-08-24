const crypto = require('crypto');
const { db, jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/confirm-payment-request
 * Body: { token, razorpay_payment_id?, razorpay_order_id?, razorpay_signature?, simulate? }
 *
 * Marks a payment request (see create-payment-request.js) as paid and
 * writes the actual feePayments record — this is what makes the payment
 * show up immediately in both the owner's Fee Management and the student's
 * own Fee Status page, since both just read feePayments.
 *
 * PUBLIC endpoint — a parent paying via a shared link is very likely not
 * logged in — so it must verify the payment itself rather than trusting
 * the caller:
 *   1. Real Razorpay checkout: verifies razorpay_signature against
 *      RAZORPAY_KEY_SECRET (HMAC-SHA256 of "order_id|payment_id"), which is
 *      Razorpay's documented integrity check for Checkout success handlers.
 *   2. Dev/demo mode (RAZORPAY_KEY_SECRET not set yet): accepts a
 *      `simulate: true` flag so the whole flow — link generation, paying,
 *      it appearing on both portals — can be tested end-to-end before a
 *      real gateway key is added. This path is automatically disabled the
 *      moment RAZORPAY_KEY_SECRET is configured. See PAYMENTS.md.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const body = JSON.parse(event.body || '{}');
    const { token, razorpay_payment_id: paymentId, razorpay_order_id: orderId, razorpay_signature: signature, simulate } = body;
    if (!token) return jsonResponse(400, { error: 'token is required' });

    const snap = await db.collection('paymentRequests').where('token', '==', token).limit(1).get();
    if (snap.empty) return jsonResponse(404, { error: 'This payment link is invalid, or the request was cancelled.' });
    const reqDoc = snap.docs[0];
    const request = reqDoc.data();

    if (request.status === 'paid') {
      return jsonResponse(200, { alreadyPaid: true, paymentId: request.paymentId || null });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    let reference;
    if (secret && paymentId && orderId && signature) {
      const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
      if (expected !== signature) {
        return jsonResponse(400, { error: 'Payment verification failed (signature mismatch). Please contact the school if you were charged.' });
      }
      reference = paymentId;
    } else if (!secret && simulate) {
      reference = `SIMULATED-${Date.now()}`;
    } else {
      return jsonResponse(400, { error: 'Payment could not be verified.' });
    }

    const paymentRef = await db.collection('feePayments').add({
      studentId: request.studentId,
      amount: request.amount,
      feeType: request.feeName || 'Fee',
      term: request.term || null,
      structureId: request.structureId || null,
      method: 'online',
      reference,
      requestId: reqDoc.id,
      recordedBy: 'payment-link',
      createdAt: Date.now(),
    });
    await reqDoc.ref.update({ status: 'paid', paidAt: Date.now(), paymentId: paymentRef.id });

    return jsonResponse(200, { paymentId: paymentRef.id });
  } catch (err) {
    return errorResponse(err);
  }
};
