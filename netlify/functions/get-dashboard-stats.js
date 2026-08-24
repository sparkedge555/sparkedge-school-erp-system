const { db, verifyRequestUser, requireRole, jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/get-dashboard-stats
 * Admin/owner only. Returns quick counts for the dashboard cards.
 * Uses count() aggregation queries to avoid pulling full documents.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const requester = await verifyRequestUser(event);
    requireRole(requester, ['owner', 'admin']);

    const [students, teachers, admissionsPending, payments] = await Promise.all([
      db.collection('students').count().get(),
      db.collection('teachers').count().get(),
      db.collection('admissions').where('status', '==', 'pending').count().get(),
      db.collection('feePayments').get(),
    ]);

    const totalCollected = payments.docs.reduce((sum, d) => sum + (d.data().amount || 0), 0);

    return jsonResponse(200, {
      totalStudents: students.data().count,
      totalTeachers: teachers.data().count,
      pendingAdmissions: admissionsPending.data().count,
      totalFeeCollected: totalCollected,
    });
  } catch (err) {
    return errorResponse(err);
  }
};
