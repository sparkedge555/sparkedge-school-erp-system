import { collection, getDocs, deleteDoc, doc, query, where, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { cached, invalidate } from './queryCache';

const col = collection(db, COLLECTIONS.CERTIFICATES);

export const CertificateService = {
  // Certificate *issuing* (writing the record + generating the PDF) happens in the
  // 'issue-certificate' Netlify function so it's tamper-proof and consistently formatted.
  //
  // NOTE: filtered by studentId only (no orderBy in the query) on purpose —
  // where(studentId) + orderBy(issuedAt) together require a composite Firestore
  // index that isn't created automatically. Rather than depend on that index
  // being deployed (see firestore.indexes.json / Firebase console), we sort
  // client-side after fetching, which works with just the automatic
  // single-field index Firestore always has.
  async forStudent(studentId) {
    const snap = await getDocs(query(col, where('studentId', '==', studentId)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return rows.sort((a, b) => (b.issuedAt || 0) - (a.issuedAt || 0));
  },
  async all() {
    return cached('certificates:all', async () => {
      const snap = await getDocs(query(col, orderBy('issuedAt', 'desc')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  // Owner/admin only per firestore.rules (match /certificates/{certId}). Once
  // deleted it also disappears from the student's own "My Certificates" page,
  // since that page reads from this same collection.
  async remove(certId) {
    await deleteDoc(doc(db, COLLECTIONS.CERTIFICATES, certId));
    invalidate('certificates');
  },
  // The 'issue-certificate' Netlify Function writes directly via the Admin
  // SDK, bypassing this service (and its cache) entirely. Pages call this
  // right after successfully issuing one so the next all() reflects it
  // immediately instead of waiting out the cache TTL.
  invalidateCache() {
    invalidate('certificates');
  },
};
