import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc, query, where, orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { cached, invalidate } from './queryCache';

const col = collection(db, COLLECTIONS.STUDENTS);

export const StudentService = {
  async list() {
    return cached('students:list', async () => {
      const snap = await getDocs(query(col, orderBy('name')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  async get(studentId) {
    const snap = await getDoc(doc(db, COLLECTIONS.STUDENTS, studentId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },
  /**
   * Students in a class, optionally narrowed down to one section.
   * `section` is optional/falsy-safe on purpose (many classes have no
   * sections, or the caller wants the whole class) — filtered client-side
   * after the classId query so we don't need a composite Firestore index
   * for every classId+section pair.
   */
  async byClass(classId, section) {
    const snap = await getDocs(query(col, where('classId', '==', classId)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return section ? rows.filter((s) => s.section === section) : rows;
  },
  // Normally students are created together with their Auth account via the
  // 'admit-student' Netlify function. This is for editing profile fields only.
  async update(studentId, data) {
    await updateDoc(doc(db, COLLECTIONS.STUDENTS, studentId), data);
    invalidate('students');
  },
  async remove(studentId) {
    await deleteDoc(doc(db, COLLECTIONS.STUDENTS, studentId));
    invalidate('students');
  },
  // The 'admit-student' Netlify Function writes directly via the Admin SDK,
  // bypassing this service (and its cache) entirely. Pages call this right
  // after a successful admission so the next list() reflects the new
  // student immediately instead of waiting out the cache TTL.
  invalidateCache() {
    invalidate('students');
  },
};
