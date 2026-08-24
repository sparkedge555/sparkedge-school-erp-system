const { db, verifyRequestUser, hasPermission, jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/generate-fee-invoice
 * Body: { studentId }
 * Returns a computed invoice: total due (from feeStructures matching the
 * student's class + any transportFees), total paid (from feePayments), and balance.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const requester = await verifyRequestUser(event);
    const { studentId } = JSON.parse(event.body || '{}');
    if (!studentId) return jsonResponse(400, { error: 'studentId is required' });

    const isAdmin = ['owner', 'admin'].includes(requester.role)
      // A teacher granted "Manage fees & record payments" can also pull
      // up a student's invoice, same as viewing/recording fees on the
      // Fee Management page.
      || (requester.role === 'teacher' && await hasPermission(requester, 'MANAGE_FEES'));
    const isSelf = requester.role === 'student' && requester.uid === studentId;
    if (!isAdmin && !isSelf) return jsonResponse(403, { error: 'Not allowed' });

    const studentSnap = await db.collection('students').doc(studentId).get();
    if (!studentSnap.exists) return jsonResponse(404, { error: 'Student not found' });
    const student = studentSnap.data();

    const structuresSnap = await db.collection('feeStructures')
      .where('classId', '==', student.classId).get();
    const tuitionDue = structuresSnap.docs.reduce((sum, d) => sum + (d.data().amount || 0), 0);

    const transportFeesSnap = await db.collection('transportFees')
      .where('studentId', '==', studentId).get();
    const transportDue = transportFeesSnap.docs.reduce((sum, d) => sum + (d.data().amount || 0), 0);

    const paymentsSnap = await db.collection('feePayments')
      .where('studentId', '==', studentId).get();
    const totalPaid = paymentsSnap.docs.reduce((sum, d) => sum + (d.data().amount || 0), 0);

    const totalDue = tuitionDue + transportDue;

    return jsonResponse(200, {
      studentId,
      tuitionDue,
      transportDue,
      totalDue,
      totalPaid,
      balance: totalDue - totalPaid,
    });
  } catch (err) {
    return errorResponse(err);
  }
};
