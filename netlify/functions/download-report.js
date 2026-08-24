const { db, verifyRequestUser, requirePermission, jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/download-report
 * Body: { type: 'students'|'classResults'|'allResults'|'studentCertificates'|'studentResults', params? }
 *
 * Server-side counterpart of the "Download school-wide reports" permission
 * (DOWNLOAD_REPORTS). Before this function existed, owner/Downloads.jsx
 * built every CSV straight from client-side Firestore reads
 * (StudentService.list(), ResultService.resultsForExamAndClass(), etc.) —
 * those reads only ever checked the *account role* (isAdmin()) in
 * firestore.rules, never the per-user DOWNLOAD_REPORTS override. So
 * revoking "Download school-wide reports" for a specific admin/teacher on
 * the Staff Permissions page hid the Downloads page in the UI, but the
 * exact same data was still one `fetch` away if someone called this
 * action directly (e.g. from devtools) instead of clicking through the UI.
 *
 * This function is now the ONLY place owner/Downloads.jsx gets its data
 * from — every branch below runs `requirePermission(requester,
 * 'DOWNLOAD_REPORTS')` before touching Firestore, so a revoked account
 * gets a 403 no matter how the request is made.
 *
 * Note: /students, /results, /certificates remain independently readable
 * in firestore.rules to accounts holding MANAGE_STUDENTS / ENTER_RESULTS /
 * etc. — that's intentional and unrelated to this permission (those pages
 * have their own, separate permission checks). DOWNLOAD_REPORTS specifically
 * governs the bulk CSV-export action this function powers.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const requester = await verifyRequestUser(event);
    await requirePermission(requester, 'DOWNLOAD_REPORTS');

    const { type, params = {} } = JSON.parse(event.body || '{}');

    switch (type) {
      case 'students': {
        const snap = await db.collection('students').get();
        const students = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        return jsonResponse(200, { students });
      }

      case 'classResults': {
        const { examId, classId } = params;
        if (!examId || !classId) return jsonResponse(400, { error: 'examId and classId are required' });
        const snap = await db.collection('results')
          .where('examId', '==', examId)
          .where('classId', '==', classId)
          .get();
        const results = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        return jsonResponse(200, { results });
      }

      case 'allResults': {
        const { examIds } = params;
        if (!Array.isArray(examIds) || examIds.length === 0) {
          return jsonResponse(400, { error: 'examIds (non-empty array) is required' });
        }
        // Firestore 'in' queries cap at 30 values — chunk to be safe.
        const chunks = [];
        for (let i = 0; i < examIds.length; i += 30) chunks.push(examIds.slice(i, i + 30));
        const results = [];
        // eslint-disable-next-line no-restricted-syntax
        for (const chunk of chunks) {
          // eslint-disable-next-line no-await-in-loop
          const snap = await db.collection('results').where('examId', 'in', chunk).get();
          snap.docs.forEach((d) => results.push({ id: d.id, ...d.data() }));
        }
        return jsonResponse(200, { results });
      }

      case 'studentCertificates': {
        const { studentId } = params;
        if (!studentId) return jsonResponse(400, { error: 'studentId is required' });
        const snap = await db.collection('certificates').where('studentId', '==', studentId).get();
        const certificates = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.issuedAt || 0) - (a.issuedAt || 0));
        return jsonResponse(200, { certificates });
      }

      case 'studentResults': {
        const { studentId } = params;
        if (!studentId) return jsonResponse(400, { error: 'studentId is required' });
        const snap = await db.collection('results')
          .where('studentId', '==', studentId)
          .where('published', '==', true)
          .get();
        const results = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        return jsonResponse(200, { results });
      }

      default:
        return jsonResponse(400, { error: `Unknown report type "${type}"` });
    }
  } catch (err) {
    return errorResponse(err);
  }
};
