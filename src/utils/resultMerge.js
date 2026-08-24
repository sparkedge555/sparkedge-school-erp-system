/**
 * Every result document in Firestore is still stored one-per-subject (a
 * student + exam + single subject), because that's what lets a teacher
 * publish "Chemistry" today and "English" next week independently.
 *
 * But a STUDENT should never see (or download) a separate card/PDF per
 * subject — they should see one card per exam, and one marksheet PDF per
 * exam, that simply grows a new row every time another subject for that
 * exam gets published. These helpers merge the per-subject docs back into
 * one "virtual" result per student + exam, purely for display/download —
 * nothing here changes how marks are entered or published.
 */

/**
 * Groups a flat list of per-subject result docs into one merged result per
 * student + exam. Only ever pass already-published docs in here for
 * anything student-facing — this function doesn't filter by `published`
 * itself, so unpublished drafts would otherwise leak into the merged card.
 */
export function groupResultsByExam(results) {
  const map = new Map();
  results.forEach((r) => {
    const key = `${r.studentId}_${r.examId}`;
    const subjects = r.subjects || [];
    const existing = map.get(key);
    if (existing) {
      existing.subjects.push(...subjects);
      existing.resultIds.push(r.id);
      if ((r.publishedAt || 0) > (existing.publishedAt || 0)) existing.publishedAt = r.publishedAt;
      if (!existing.classId && r.classId) existing.classId = r.classId;
    } else {
      map.set(key, {
        studentId: r.studentId,
        examId: r.examId,
        classId: r.classId,
        subjects: [...subjects],
        resultIds: [r.id],
        publishedAt: r.publishedAt || null,
      });
    }
  });
  // Alphabetical subject order keeps the merged card/PDF stable and tidy
  // regardless of the order subjects happened to be published in.
  return Array.from(map.values()).map((g) => ({
    ...g,
    subjects: g.subjects.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '')),
  }));
}

/**
 * From a larger list of result docs (e.g. everything entered for a class +
 * exam, published or not), pulls out just one student's PUBLISHED subjects
 * for one exam and merges them into a single virtual result. Used by the
 * owner/teacher "Marksheet" download buttons so admin downloads match what
 * the student would see: one combined document, published subjects only.
 * Returns null if that student has no published subject for this exam yet.
 */
export function mergedPublishedResultFor(results, studentId, examId) {
  const relevant = results.filter(
    (r) => r.studentId === studentId && r.examId === examId && r.published
  );
  if (relevant.length === 0) return null;
  return groupResultsByExam(relevant)[0];
}

/** Formats a Date.now()-style millisecond timestamp as YYYY-MM-DD, or '-' if missing. */
export function formatResultDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
