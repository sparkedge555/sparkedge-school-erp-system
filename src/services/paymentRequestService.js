import { collection, getDocs, query, where, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';

const col = collection(db, COLLECTIONS.PAYMENT_REQUESTS);

/**
 * Read-only client access to payment links the owner has generated (see
 * Api.createPaymentRequest / netlify/functions/create-payment-request.js).
 * Requests are only ever CREATED or marked paid server-side (via the
 * Netlify functions, using firebase-admin) — never written to directly
 * from the client — so this service only exposes reads. See firestore.rules.
 */
export const PaymentRequestService = {
  async listForStudent(studentId) {
    const snap = await getDocs(query(col, where('studentId', '==', studentId)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  },
  async listAll() {
    const snap = await getDocs(query(col, orderBy('createdAt', 'desc')));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
};
