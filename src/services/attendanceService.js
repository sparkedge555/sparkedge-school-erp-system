import {
  collection, doc, getDocs, addDoc, updateDoc, query, where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { cached, invalidate } from './queryCache';

const col = collection(db, COLLECTIONS.ATTENDANCE);

export const AttendanceService = {
  /**
   * Saves a class's attendance for one date. Previously this always
   * `addDoc`-ed a brand new record per student, so re-opening a class +
   * date that was already marked (e.g. to fix a mistake, or just because
   * the teacher picked the same date again) silently created a SECOND set
   * of records instead of updating the first — which then also meant
   * `forClassAndDate`/`forStudent` could show duplicate/conflicting rows
   * for the same day. Now it looks up any existing record for each
   * student on that class+date first and updates it in place; only
   * genuinely new (student, date) pairs get a new document.
   */
  async markBulk(records) {
    // records: [{ studentId, classId, date, status, markedBy }]
    if (records.length === 0) return [];
    const { classId, date } = records[0];
    const existing = await this.forClassAndDate(classId, date);
    const existingIdByStudent = Object.fromEntries(existing.map((r) => [r.studentId, r.id]));

    const result = await Promise.all(records.map((r) => {
      const existingId = existingIdByStudent[r.studentId];
      if (existingId) {
        return updateDoc(doc(db, COLLECTIONS.ATTENDANCE, existingId), {
          status: r.status,
          markedBy: r.markedBy,
          updatedAt: Date.now(),
        });
      }
      return addDoc(col, { ...r, createdAt: Date.now() });
    }));
    invalidate('attendance');
    return result;
  },
  async forClassAndDate(classId, date) {
    const snap = await getDocs(query(col, where('classId', '==', classId), where('date', '==', date)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  /** Every attendance record for one date, across every class — used for the owner dashboard's "today" snapshot. */
  async forDate(date) {
    return cached(`attendance:date:${date}`, async () => {
      const snap = await getDocs(query(col, where('date', '==', date)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  /**
   * Full attendance history for one student, most recent date first.
   * Sorted client-side (rather than an `orderBy('date')` in the query) so
   * this works without needing a new composite Firestore index deployed.
   */
  async forStudent(studentId) {
    const snap = await getDocs(query(col, where('studentId', '==', studentId)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return rows.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  },
};
