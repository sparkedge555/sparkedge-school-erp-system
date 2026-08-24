import {
  collection, getDocs, addDoc, deleteDoc, doc, query, orderBy, where, limit, startAfter,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { cached, invalidate } from './queryCache';

const col = collection(db, COLLECTIONS.ANNOUNCEMENTS);

export const AnnouncementService = {
  // audience: 'all' | 'students' | 'teachers' | classId
  async list() {
    return cached('announcements:list', async () => {
      const snap = await getDocs(query(col, orderBy('createdAt', 'desc')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  /**
   * Just the newest `n` announcements — a real `limit(n)` query, not a full
   * fetch sliced client-side. Every teacher/student Dashboard widget only
   * ever shows a handful of these, so this is what those should use: with
   * a few thousand students each independently loading their own
   * Dashboard, "everyone reads the whole announcements collection" turns
   * even a modest collection into a huge read multiplier (e.g. 2,000
   * students x 50 announcements = 100,000 reads from one widget alone).
   * A bounded query keeps each visit's cost fixed no matter how large the
   * collection grows over the school year.
   */
  async listRecent(n = 5) {
    return cached(`announcements:recent:${n}`, async () => {
      const snap = await getDocs(query(col, orderBy('createdAt', 'desc'), limit(n)));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },
  /**
   * One page of announcements, most recent first, for a "load more"-style
   * list (see student/Notices.jsx, teacher/Announcements.jsx) — instead of
   * ever pulling the entire history in one read. Pass the last doc's
   * snapshot back in as `after` to get the next page.
   */
  async page(pageSize = 20, after = null) {
    const constraints = [orderBy('createdAt', 'desc')];
    if (after) constraints.push(startAfter(after));
    constraints.push(limit(pageSize));
    const snap = await getDocs(query(col, ...constraints));
    return {
      rows: snap.docs.map((d) => ({ id: d.id, ...d.data() })),
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
      hasMore: snap.docs.length === pageSize,
    };
  },
  /**
   * For the PUBLIC (no login) /notice page on the marketing site. Only
   * ever fetches notices addressed to "everyone" — matches the public
   * Firestore rule (`resource.data.audience == 'all'`) exactly, and
   * reuses the existing audience+createdAt composite index.
   */
  async listPublic(n = 30) {
    const snap = await getDocs(
      query(col, where('audience', '==', 'all'), orderBy('createdAt', 'desc'), limit(n))
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  async listForAudience(audiences) {
    const snap = await getDocs(
      query(col, where('audience', 'in', audiences), orderBy('createdAt', 'desc'))
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  async create(data, authorId) {
    const ref = await addDoc(col, { ...data, authorId, createdAt: Date.now() });
    invalidate('announcements');
    return ref;
  },
  async remove(id) {
    await deleteDoc(doc(db, COLLECTIONS.ANNOUNCEMENTS, id));
    invalidate('announcements');
  },
};
