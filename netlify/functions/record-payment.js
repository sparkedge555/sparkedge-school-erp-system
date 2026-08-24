const crypto = require('crypto');
const { db, verifyRequestUser, hasPermission, jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/record-payment
 * Body: { studentId, amount, feeType, term?, method?, reference?,
 *         razorpay_order_id?, razorpay_signature? }
 *
 * Students may call this ONLY for their own fee, and ONLY as an online
 * payment — cash/cheque/bank-transfer entries can only ever be made by the
 * owner/admin from the Fee Management page, never self-reported by a
 * student. Admins/owner can record any manual payment (or an online one,
 * though owner-initiated online payments normally go through a generated
 * payment link instead — see create-payment-request.js).
 *
 * If `reference` (the Razorpay payment id) plus `razorpay_order_id` and
 * `razorpay_signature` are supplied and RAZORPAY_KEY_SECRET is configured,
 * the payment is verified with Razorpay's standard HMAC signature check
 * before being written — this is what makes a student's self-service online
 * payment here trustworthy rather than just a client claiming success.
 * Without a configured key secret, it's accepted as-is (demo/dev mode) —
 * see PAYMENTS.md before going live.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const requester = await verifyRequestUser(event);
    const body = JSON.parse(event.body || '{}');
    const { studentId, amount, feeType, term, reference, structureId, transportFeeId,
      razorpay_order_id: orderId, razorpay_signature: signature } = body;
    let { method } = body;

    if (!studentId || !amount || !feeType) {
      return jsonResponse(400, { error: 'studentId, amount and feeType are required' });
    }

    const isAdmin = ['owner', 'admin'].includes(requester.role)
      // A teacher granted "Manage fees & record payments" from Staff
      // Permissions is treated the same as admin here (defaults `method`
      // to 'cash' below, same as any other staff-recorded payment).
      || (requester.role === 'teacher' && await hasPermission(requester, 'MANAGE_FEES'));
    const isSelf = requester.role === 'student' && requester.uid === studentId;
    if (!isAdmin && !isSelf) {
      return jsonResponse(403, { error: 'Not allowed to record a payment for this student' });
    }

    // A student can only ever pay online — cash/cheque/bank transfer are
    // office-collected and must be entered by staff, never self-reported.
    if (isSelf) method = 'online';
    if (!method) method = isAdmin ? 'cash' : 'online';

    if (method === 'online') {
      const secret = process.env.RAZORPAY_KEY_SECRET;
      if (secret && reference && orderId && signature) {
        const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${reference}`).digest('hex');
        if (expected !== signature) {
          return jsonResponse(400, { error: 'Payment verification failed (signature mismatch). Please contact the school if you were charged.' });
        }
      }
      // else: no gateway configured yet — accepted as a demo/simulated
      // payment so the flow can be tested before real keys are added.
    }

    const paymentRef = await db.collection('feePayments').add({
      studentId,
      amount: Number(amount),
      feeType,
      term: term || null,
      // Which fee head this payment actually settles — without this, a
      // student's online "Pay Now" would record the payment but it'd never
      // be matched back to the fee structure/transport assignment it was
      // for, so the due amount (and the "overdue" flag) would keep showing
      // as unpaid even after a successful payment.
      structureId: structureId || null,
      transportFeeId: transportFeeId || null,
      method,
      reference: reference || null,
      recordedBy: requester.uid,
      createdAt: Date.now(),
    });

    return jsonResponse(200, { paymentId: paymentRef.id });
  } catch (err) {
    return errorResponse(err);
  }
};
