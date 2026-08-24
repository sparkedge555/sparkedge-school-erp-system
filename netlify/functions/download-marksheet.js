const { db, verifyRequestUser, requirePermission, jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/download-marksheet
 * Body: { studentId, examId }
 *
 * Server-side counterpart of the "Download marksheets & certificates"
 * permission (DOWNLOAD_MARKSHEET), for the marksheet-download buttons on
 * ResultsEntryPanel.jsx / owner/Results.jsx.
 *
 * IMPORTANT CAVEAT (documented rather than silently glossed over): the
 * marks shown on those two pages are already sitting in the browser's
 * memory before the download button ever appears — they were fetched
 * there under the ENTER_RESULTS / results-review permission, which is a
 * *different* permission from DOWNLOAD_MARKSHEET and is required for that
 * page to function at all (a teacher can't enter/review marks without
 * seeing them). Because the actual PDF is rendered locally with jsPDF from
 * data the browser already legitimately holds, no server call can make it
 * physically impossible for someone to render that same PDF from their own
 * already-loaded browser state — that would require never sending marks to
 * a browser that lacks DOWNLOAD_MARKSHEET, which conflicts with ENTER_RESULTS
 * needing exactly that data to function.
 *
 * What THIS function does close: the download button itself now calls this
 * endpoint (see ResultsEntryPanel.jsx / owner/Results.jsx handleDownload)
 * and requires DOWNLOAD_MARKSHEET before it will hand back a fresh,
 * server-verified copy of the published marks to render — so the actual
 * "Download" action taken through the app (button click, or calling this
 * exact function directly/via devtools) is 403'd for a revoked account,
 * matching how every other permission in this app is enforced.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const requester = await verifyRequestUser(event);
    await requirePermission(requester, 'DOWNLOAD_MARKSHEET');

    const { studentId, examId } = JSON.parse(event.body || '{}');
    if (!studentId || !examId) return jsonResponse(400, { error: 'studentId and examId are required' });

    const snap = await db.collection('results')
      .where('studentId', '==', studentId)
      .where('examId', '==', examId)
      .where('published', '==', true)
      .get();

    if (snap.empty) return jsonResponse(200, { result: null });

    // Merge every published per-subject doc for this student+exam into one
    // combined result — mirrors src/utils/resultMerge.js's
    // mergedPublishedResultFor(), kept as a small standalone copy here for
    // the same reason netlify/functions/utils/firebaseAdmin.js keeps its
    // own copy of the permission matrix: this is plain CommonJS and can't
    // import the frontend's ES module.
    const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const subjects = docs.flatMap((r) => r.subjects || []);
    subjects.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const publishedAt = docs.reduce((max, r) => Math.max(max, r.publishedAt || 0), 0);

    const result = {
      studentId,
      examId,
      classId: docs[0].classId,
      subjects,
      publishedAt: publishedAt || null,
      resultIds: docs.map((d) => d.id),
    };

    return jsonResponse(200, { result });
  } catch (err) {
    return errorResponse(err);
  }
};
