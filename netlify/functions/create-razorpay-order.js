const { jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/create-razorpay-order
 * Body: { amount, receipt? }  (amount in rupees — converted to paise here)
 *
 * Public endpoint — used both by a logged-in student paying from their own
 * portal AND by a parent/student paying via a shared, unauthenticated
 * payment link (see PayLink.jsx) — so it can't require a Bearer token.
 * It only ever creates an order for the amount the CALLER specifies, and
 * doesn't touch Firestore at all; the actual payment is only trusted once
 * its signature is verified in record-payment.js / confirm-payment-request.js.
 *
 * Requires RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET (Netlify env vars). If
 * they're not set yet, returns 501 so the frontend can fall back to the
 * "simulate payment" demo flow instead of crashing — see PAYMENTS.md for
 * how to obtain and set these.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return jsonResponse(501, {
      error: 'Razorpay is not configured on this server yet (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing). See PAYMENTS.md.',
      notConfigured: true,
    });
  }

  try {
    const { amount, receipt } = JSON.parse(event.body || '{}');
    if (!amount || Number(amount) <= 0) return jsonResponse(400, { error: 'A valid amount is required' });

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
      body: JSON.stringify({
        amount: Math.round(Number(amount) * 100), // Razorpay wants paise
        currency: 'INR',
        receipt: (receipt || `receipt_${Date.now()}`).slice(0, 40),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      return jsonResponse(res.status, { error: data?.error?.description || 'Razorpay order creation failed' });
    }

    return jsonResponse(200, { orderId: data.id, amount: data.amount, currency: data.currency, keyId });
  } catch (err) {
    return errorResponse(err);
  }
};
