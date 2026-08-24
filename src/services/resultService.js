import {
  collection, doc, getDocs, addDoc, updateDoc, deleteDoc, query, where, orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { cached, invalidate } from './queryCache';

const examsCol = collection(db, COLLECTIONS.EXAMS);
const resultsCol = collection(db, COLLECTIONS.RESULTS);

export const ResultService = {
  async listExams() {
    return cached('results:exams', async () => {
      const snap = await getDocs(query(examsCol, orderBy('date', 'desc')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  async createExam(data) {
    const ref = await addDoc(examsCol, { ...data, createdAt: Date.now() });
    invalidate('results:exams');
    return ref;
  },
  async updateExam(examId, data) {
    await updateDoc(doc(db, COLLECTIONS.EXAMS, examId), data);
    invalidate('results:exams');
  },
  /**
   * Deletes an exam AND every result recorded against it (cascade), so a
   * removed exam never leaves orphaned marks/results behind that would
   * otherwise show up as "ghost" entries with no matching exam. Callers
   * must confirm with the user first — see owner/Results.jsx's strict
   * delete warning — this performs the delete immediately once called.
   */
  async removeExam(examId) {
    const resultsSnap = await getDocs(query(resultsCol, where('examId', '==', examId)));
    await Promise.all(resultsSnap.docs.map((d) => deleteDoc(d.ref)));
    await deleteDoc(doc(db, COLLECTIONS.EXAMS, examId));
    invalidate('results:exams');
  },
  /** All of a student's results (used by owner/teacher who can see everything). */
  async resultsForStudent(studentId) {
    const snap = await getDocs(query(resultsCol, where('studentId', '==', studentId)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  /**
   * Only PUBLISHED results for a student — this is what the student-facing
   * Results page uses, so unpublished/in-progress marks stay hidden until
   * a teacher/admin/owner explicitly publishes them.
   *
   * IMPORTANT: this filters by `published == true` *in the query itself*
   * (rather than fetching all of a student's results and filtering client-
   * side) because of how firestore.rules is written:
   *   allow read: ... || (isStudent() && ... && resource.data.published == true)
   * Firestore rejects an entire list query with "Missing or insufficient
   * permissions" if it could return documents the rule wouldn't allow (i.e.
   * any of the student's unpublished results) — it doesn't silently drop
   * just those docs. So a student whose class had *any* unpublished result
   * would get a permission error on every load, which — combined with no
   * error handling on the page — showed as an endless loading spinner.
   * Two equality (==) filters together don't need a composite index, so
   * this is safe without any extra Firestore index setup.
   */
  async publishedResultsForStudent(studentId) {
    const snap = await getDocs(
      query(resultsCol, where('studentId', '==', studentId), where('published', '==', true))
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  async resultsForExamAndClass(examId, classId) {
    const snap = await getDocs(
      query(resultsCol, where('examId', '==', examId), where('classId', '==', classId))
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  async upsertResult(data) {
    // data: { studentId, examId, classId, subjects: [{name, marks, maxMarks}], enteredBy }
    return addDoc(resultsCol, { published: false, ...data, createdAt: Date.now() });
  },
  async updateResult(id, data) {
    await updateDoc(doc(db, COLLECTIONS.RESULTS, id), data);
  },
  async removeResult(id) {
    await deleteDoc(doc(db, COLLECTIONS.RESULTS, id));
  },
  /** Authorization for publish/unpublish is enforced by the caller (see roles.js PUBLISH_RESULTS)
   *  and by Firestore rules (owner/admin/teacher only). */
  async publishResult(id, publishedBy) {
    await updateDoc(doc(db, COLLECTIONS.RESULTS, id), {
      published: true,
      publishedAt: Date.now(),
      publishedBy,
    });
  },
  async unpublishResult(id) {
    await updateDoc(doc(db, COLLECTIONS.RESULTS, id), { published: false });
  },
  async publishMany(ids, publishedBy) {
    await Promise.all(ids.map((id) => ResultService.publishResult(id, publishedBy)));
  },
};
