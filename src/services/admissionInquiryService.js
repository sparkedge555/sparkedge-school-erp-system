import {
  collection, getDocs, doc, updateDoc, deleteDoc, query, orderBy, limit,
} from 'firebase/firestore';
import { db } from '../firebase';
import { cached, invalidate } from './queryCache';

const col = collection(db, 'admissionInquiries');

/**
 * Read/manage side of the public /admission page's inquiry form
 * (src/pages/public/Admission.jsx writes directly to this collection —
 * see firestore.rules for the public-create / MANAGE_ADMISSIONS-read
 * shape). Surfaced on the Owner Dashboard and inside Admissions.jsx so
 * the owner and any staff granted "Manage admissions" can follow up on
 * leads from the website without leaving the ERP.
 */
export const AdmissionInquiryService = {
  async list() {
    return cached('admissionInquiries:list', async () => {
      const snap = await getDocs(query(col, orderBy('createdAt', 'desc')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  async listRecent(n = 5) {
    return cached(`admissionInquiries:recent:${n}`, async () => {
      const snap = await getDocs(query(col, orderBy('createdAt', 'desc'), limit(n)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  async setStatus(id, status) {
    await updateDoc(doc(db, 'admissionInquiries', id), { status });
    invalidate('admissionInquiries');
  },
  async remove(id) {
    await deleteDoc(doc(db, 'admissionInquiries', id));
    invalidate('admissionInquiries');
  },
};
