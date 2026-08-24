const { db, jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/get-payment-request
 * Body: { token }
 *
 * Public endpoint — this is what the standalone /pay/:token page (PayLink.jsx)
 * calls to show a parent/student what they're paying for, without requiring
 * them to be logged in. Only returns the small, safe subset of fields needed
 * to render the payment page (never internal ids beyond what's needed, and
 * never any other student's data).
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const { token } = JSON.parse(event.body || '{}');
    if (!token) return jsonResponse(400, { error: 'token is required' });

    const snap = await db.collection('paymentRequests').where('token', '==', token).limit(1).get();
    if (snap.empty) return jsonResponse(404, { error: 'This payment link is invalid, or the request was cancelled.' });
    const reqDoc = snap.docs[0];
    const request = reqDoc.data();

    const studentSnap = await db.collection('students').doc(request.studentId).get();
    const student = studentSnap.exists ? studentSnap.data() : null;

    let className = '';
    if (student?.classId) {
      const classSnap = await db.collection('classes').doc(student.classId).get();
      if (classSnap.exists) className = classSnap.data().name || '';
    }

    return jsonResponse(200, {
      status: request.status,
      amount: request.amount,
      feeName: request.feeName || 'Fee',
      term: request.term || null,
      studentName: student?.name || 'Student',
      className,
      admissionNumber: student?.admissionNumber || '',
    });
  } catch (err) {
    return errorResponse(err);
  }
};
