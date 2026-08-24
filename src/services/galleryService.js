import {
  collection, getDocs, addDoc, updateDoc, deleteDoc, doc, getDoc,
  query, orderBy, where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { cached, invalidate } from './queryCache';

const col = collection(db, COLLECTIONS.GALLERY);

/** A gallery photo is just a link the owner pastes in (no file upload) —
 * see GalleryGuide in pages/owner/Gallery.jsx for how owners are told to
 * get a direct image link and what aspect ratio to use. Shape:
 *   { title, tag, imageUrl, status: 'draft'|'published', createdAt, updatedAt, publishedAt }
 */
export const GalleryService = {
  /** Every photo (draft + published), newest first — owner's Gallery page. */
  async list() {
    return cached('gallery:list', async () => {
      const snap = await getDocs(query(col, orderBy('createdAt', 'desc')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },

  /** Published photos only, newest first — the public /gallery page. */
  async listPublished() {
    return cached('gallery:published', async () => {
      const snap = await getDocs(query(col, where('status', '==', 'published'), orderBy('publishedAt', 'desc')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },

  async getById(id) {
    const snap = await getDoc(doc(db, COLLECTIONS.GALLERY, id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async create(data, uploadedBy) {
    const now = Date.now();
    const status = data.status === 'published' ? 'published' : 'draft';
    const ref = await addDoc(col, {
      ...data,
      status,
      uploadedBy: uploadedBy || '',
      createdAt: now,
      updatedAt: now,
      publishedAt: status === 'published' ? now : null,
    });
    invalidate('gallery');
    return ref;
  },

  async update(id, data, prevStatus) {
    const nextStatus = data.status === 'published' ? 'published' : 'draft';
    const patch = { ...data, status: nextStatus, updatedAt: Date.now() };
    if (nextStatus === 'published' && prevStatus !== 'published') {
      patch.publishedAt = Date.now();
    }
    await updateDoc(doc(db, COLLECTIONS.GALLERY, id), patch);
    invalidate('gallery');
  },

  async setStatus(id, status) {
    await updateDoc(doc(db, COLLECTIONS.GALLERY, id), {
      status,
      updatedAt: Date.now(),
      ...(status === 'published' ? { publishedAt: Date.now() } : {}),
    });
    invalidate('gallery');
  },

  async remove(id) {
    await deleteDoc(doc(db, COLLECTIONS.GALLERY, id));
    invalidate('gallery');
  },

  invalidateCache() {
    invalidate('gallery');
  },
};
