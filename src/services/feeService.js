import {
  collection, doc, getDocs, addDoc, updateDoc, deleteDoc, query, where, orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { cached, invalidate } from './queryCache';

const structuresCol = collection(db, COLLECTIONS.FEE_STRUCTURES);
const paymentsCol = collection(db, COLLECTIONS.FEE_PAYMENTS);
const discountsCol = collection(db, COLLECTIONS.FEE_DISCOUNTS);

export const FeeService = {
  // --- Fee structures (e.g. "Class 10 - Term 1 - Tuition: 15000") ---
  async listStructures() {
    return cached('fee:structures', async () => {
      const snap = await getDocs(query(structuresCol, orderBy('classId')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  async createStructure(data) {
    const ref = await addDoc(structuresCol, { ...data, createdAt: Date.now() });
    invalidate('fee:structures');
    return ref;
  },
  async updateStructure(id, data) {
    await updateDoc(doc(db, COLLECTIONS.FEE_STRUCTURES, id), data);
    invalidate('fee:structures');
  },
  async removeStructure(id) {
    await deleteDoc(doc(db, COLLECTIONS.FEE_STRUCTURES, id));
    invalidate('fee:structures');
  },

  // --- Payments / invoices per student ---
  // NOTE: filtered by studentId only (no orderBy in the query) on purpose —
  // where(studentId) + orderBy(createdAt) together require a composite
  // Firestore index that isn't created automatically (this is what was
  // throwing "The query requires an index..." on the student Fee Status
  // page). We sort client-side instead so this works without depending on
  // that index being deployed.
  async paymentsForStudent(studentId) {
    const snap = await getDocs(query(paymentsCol, where('studentId', '==', studentId)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  },
  // `n` caps how many rows come back (client-side slice, same reasoning as
  // above — avoids depending on a composite index just to sort+limit).
  async allPayments(n = null) {
    const rows = await cached('fee:payments', async () => {
      const snap = await getDocs(query(paymentsCol, orderBy('createdAt', 'desc')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
    return n ? rows.slice(0, n) : rows;
  },
  // Owner/admin recording a manual/offline payment directly (cash, cheque,
  // bank transfer). Online payments never go through here — they're only
  // ever written by the record-payment / confirm-payment-request Netlify
  // functions after a gateway confirms them, which is what makes them a
  // trustworthy, un-editable record.
  async recordManualPayment(data) {
    const ref = await addDoc(paymentsCol, { ...data, createdAt: Date.now(), method: data.method || 'cash' });
    invalidate('fee:payments'); invalidate('payments');
    return ref;
  },
  // Owner-only (enforced in the UI + Firestore rules): editing/deleting a
  // manual payment. Online payments are blocked from both by the rules
  // regardless of what's called here.
  async updatePayment(id, data) {
    await updateDoc(doc(db, COLLECTIONS.FEE_PAYMENTS, id), data);
    invalidate('fee:payments'); invalidate('payments');
  },
  async removePayment(id) {
    await deleteDoc(doc(db, COLLECTIONS.FEE_PAYMENTS, id));
    invalidate('fee:payments'); invalidate('payments');
  },
  // The 'record-payment'/'generate-fee-invoice'/'confirm-payment-request'
  // Netlify Functions write payments directly via the Admin SDK, bypassing
  // this service (and its cache) entirely. Pages call this right after a
  // successful call so the next allPayments() reflects it immediately
  // instead of waiting out the cache TTL. Also clears the owner
  // Dashboard's separate 'payments:*' cache namespace (its recent-activity
  // feed + the sum() aggregate behind the "Fee Collected" card), since
  // that reads from this same feePayments collection but through its own
  // bounded/aggregated queries rather than through this service.
  invalidateCache() {
    invalidate('fee:payments'); invalidate('payments');
  },

  // --- Discounts (e.g. a sibling/staff/needs-based concession for a
  // specific student — either against one fee head, or all of their fees) ---
  async listDiscounts() {
    return cached('fee:discounts', async () => {
      const snap = await getDocs(discountsCol);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  async discountsForStudent(studentId) {
    const snap = await getDocs(query(discountsCol, where('studentId', '==', studentId)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  async createDiscount(data) {
    const ref = await addDoc(discountsCol, { ...data, createdAt: Date.now() });
    invalidate('fee:discounts');
    return ref;
  },
  async removeDiscount(id) {
    await deleteDoc(doc(db, COLLECTIONS.FEE_DISCOUNTS, id));
    invalidate('fee:discounts');
  },
};
