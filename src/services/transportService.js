import {
  collection, doc, getDocs, addDoc, updateDoc, deleteDoc, query, where, orderBy,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { cached, invalidate } from './queryCache';

const routesCol = collection(db, COLLECTIONS.TRANSPORT_ROUTES);
const feesCol = collection(db, COLLECTIONS.TRANSPORT_FEES);

export const TransportService = {
  async listRoutes() {
    return cached('transport:routes', async () => {
      const snap = await getDocs(query(routesCol, orderBy('name')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  async createRoute(data) {
    const ref = await addDoc(routesCol, { ...data, createdAt: Date.now() });
    invalidate('transport:routes');
    return ref;
  },
  async updateRoute(id, data) {
    await updateDoc(doc(db, COLLECTIONS.TRANSPORT_ROUTES, id), data);
    invalidate('transport:routes');
  },
  async removeRoute(id) {
    await deleteDoc(doc(db, COLLECTIONS.TRANSPORT_ROUTES, id));
    invalidate('transport:routes');
  },
  async feesForStudent(studentId) {
    const snap = await getDocs(query(feesCol, where('studentId', '==', studentId)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  // All fee assignments, across every student — used by the owner's
  // "Assigned students" table so assignments made from "Assign a student to
  // a route" are actually visible/manageable afterwards (previously there
  // was no way to see or change them once created).
  async listAllFees() {
    return cached('transport:fees', async () => {
      const snap = await getDocs(feesCol);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  async assignFee(data) {
    const ref = await addDoc(feesCol, { ...data, createdAt: Date.now() });
    invalidate('transport:fees');
    return ref;
  },
  async updateFee(id, data) {
    await updateDoc(doc(db, COLLECTIONS.TRANSPORT_FEES, id), data);
    invalidate('transport:fees');
  },
  async updateFeeStatus(id, status) {
    await updateDoc(doc(db, COLLECTIONS.TRANSPORT_FEES, id), { status });
    invalidate('transport:fees');
  },
  async removeFee(id) {
    await deleteDoc(doc(db, COLLECTIONS.TRANSPORT_FEES, id));
    invalidate('transport:fees');
  },
  // The 'admit-student' Netlify Function can create a transportFees record
  // directly via the Admin SDK when a route is picked during admission,
  // bypassing this service (and its cache) entirely. Admissions.jsx calls
  // this right after a successful admission so listAllFees() reflects it
  // immediately instead of waiting out the cache TTL.
  invalidateCache() {
    invalidate('transport:fees');
  },
};
