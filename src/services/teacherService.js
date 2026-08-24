import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { cached, invalidate } from './queryCache';

const col = collection(db, COLLECTIONS.TEACHERS);
const salariesCol = collection(db, 'teacherSalaries');

export const TeacherService = {
  async list() {
    return cached('teachers:list', async () => {
      const snap = await getDocs(query(col, orderBy('name')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  async get(teacherId) {
    const snap = await getDoc(doc(db, COLLECTIONS.TEACHERS, teacherId));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },
  async update(teacherId, data) {
    await updateDoc(doc(db, COLLECTIONS.TEACHERS, teacherId), data);
    invalidate('teachers');
  },
  async remove(teacherId) {
    await deleteDoc(doc(db, COLLECTIONS.TEACHERS, teacherId));
    invalidate('teachers');
  },
  // The 'create-user'/'delete-user' Netlify Functions write directly via
  // the Admin SDK, bypassing this service (and its cache) entirely. Pages
  // call this right after successfully creating/removing a teacher so the
  // next list() reflects it immediately instead of waiting out the cache TTL.
  invalidateCache() {
    invalidate('teachers');
  },

  // ---- Salary (owner-only — see firestore.rules: teacherSalaries) ----
  /** Fetches every teacher's salary in one go: { [teacherId]: monthlySalary } */
  async listSalaries() {
    return cached('teachers:salaries', async () => {
      const snap = await getDocs(salariesCol);
      return Object.fromEntries(snap.docs.map((d) => [d.id, d.data().monthlySalary ?? null]));
    });
  },
  async getSalary(teacherId) {
    const snap = await getDoc(doc(salariesCol, teacherId));
    return snap.exists() ? snap.data().monthlySalary ?? null : null;
  },
  async setSalary(teacherId, monthlySalary, updatedBy) {
    await setDoc(doc(salariesCol, teacherId), {
      teacherId,
      monthlySalary: Number(monthlySalary) || 0,
      updatedAt: Date.now(),
      updatedBy: updatedBy || null,
    }, { merge: true });
    invalidate('teachers:salaries');
  },
};
