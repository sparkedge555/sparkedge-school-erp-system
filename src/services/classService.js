import {
  collection, doc, getDocs, addDoc, updateDoc, deleteDoc, query, writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { CLASS_LEVELS, defaultSubjectsForClass } from '../utils/constants';
import { cached, invalidate } from './queryCache';

const col = collection(db, COLLECTIONS.CLASSES);

export const ClassService = {
  async list() {
    return cached('classes:list', async () => {
      // Sort client-side (rather than orderBy('order') in the query) so
      // classes created before the 'order' field existed still show up.
      const snap = await getDocs(query(col));
      const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      return rows.sort((a, b) => {
        const ai = CLASS_LEVELS.indexOf(a.name);
        const bi = CLASS_LEVELS.indexOf(b.name);
        if (ai === -1 && bi === -1) return (a.name || '').localeCompare(b.name || '');
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
      });
    });
  },
  async create(data) {
    const ref = await addDoc(col, { subjects: [], sections: ['A'], ...data });
    invalidate('classes');
    return ref;
  },
  async update(classId, data) {
    await updateDoc(doc(db, COLLECTIONS.CLASSES, classId), data);
    invalidate('classes');
  },
  async remove(classId) {
    await deleteDoc(doc(db, COLLECTIONS.CLASSES, classId));
    invalidate('classes');
  },
  /**
   * One-click setup: creates every class from Play group through Class 12
   * (only the ones that don't already exist), each pre-filled with a
   * sensible default subject list that the owner/admin can edit afterwards.
   */
  async seedDefaults(existingClasses) {
    const existingNames = new Set(existingClasses.map((c) => c.name));
    const batch = writeBatch(db);
    let created = 0;
    CLASS_LEVELS.forEach((name, index) => {
      if (existingNames.has(name)) return;
      const ref = doc(col);
      batch.set(ref, {
        name,
        order: index,
        sections: ['A'],
        subjects: defaultSubjectsForClass(name),
      });
      created += 1;
    });
    if (created > 0) {
      await batch.commit();
      invalidate('classes');
    }
    return created;
  },
};
