const { db, verifyRequestUser, requirePermission, jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/issue-certificate
 * Body: { studentId, type: 'bonafide'|'transfer'|'character'|'achievement', remarks? }
 * Owner/admin by default, or any staff member (including a teacher) the
 * owner has explicitly granted the "Issue certificates" permission to from
 * the Staff Permissions page. Writes a certificate record with a unique
 * certificate number. Wire up a PDF template renderer (e.g. pdf-lib) here
 * if you want an actual downloadable PDF generated server-side.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const requester = await verifyRequestUser(event);
    await requirePermission(requester, 'ISSUE_CERTIFICATES');

    const { studentId, type, remarks } = JSON.parse(event.body || '{}');
    if (!studentId || !type) return jsonResponse(400, { error: 'studentId and type are required' });

    const studentSnap = await db.collection('students').doc(studentId).get();
    if (!studentSnap.exists) return jsonResponse(404, { error: 'Student not found' });

    const certificateNumber = `CERT-${type.slice(0, 3).toUpperCase()}-${Date.now()}`;

    const certRef = await db.collection('certificates').add({
      studentId,
      type,
      remarks: remarks || null,
      certificateNumber,
      issuedBy: requester.uid,
      issuedAt: Date.now(),
    });

    return jsonResponse(200, { certificateId: certRef.id, certificateNumber });
  } catch (err) {
    return errorResponse(err);
  }
};
