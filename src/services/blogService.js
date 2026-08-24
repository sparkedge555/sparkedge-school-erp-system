import {
  collection, getDocs, addDoc, updateDoc, deleteDoc, doc, getDoc,
  query, orderBy, where, limit,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { cached, invalidate } from './queryCache';

const col = collection(db, COLLECTIONS.BLOGS);

/** "10 Tips for Exam Season!" -> "10-tips-for-exam-season". Used as the
 * blog's public URL (/blogs/{slug}) and, by default, its SEO slug — the
 * owner can still edit it by hand on the publish form before saving. */
export function slugify(title) {
  return (title || '')
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'post';
}

/** Turns "Tag one, Tag Two,tag-one" into ['Tag one', 'Tag Two'] — trims,
 * drops empties, and de-dupes case-insensitively while keeping the first
 * casing typed, so the owner can just type a comma-separated list. */
export function parseTags(raw) {
  const seen = new Set();
  const out = [];
  (raw || '').split(',').forEach((t) => {
    const trimmed = t.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(trimmed);
  });
  return out;
}

export const BlogService = {
  /** Every post (draft + published), newest first — owner's Blog Posts list. */
  async list() {
    return cached('blogs:list', async () => {
      const snap = await getDocs(query(col, orderBy('createdAt', 'desc')));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    });
  },

  /** Published posts only, newest first — the public /blogs page. */
  async listPublished(n = 50) {
    const snap = await getDocs(
      query(col, where('status', '==', 'published'), orderBy('publishedAt', 'desc'), limit(n))
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  /** A single published post by its slug — the public /blogs/:slug page.
   * Returns null if there's no published post with that slug. */
  async getPublishedBySlug(slug) {
    const snap = await getDocs(
      query(col, where('status', '==', 'published'), where('slug', '==', slug), limit(1))
    );
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...d.data() };
  },

  /** By doc id, regardless of status — used to load a post into the owner
   * edit form (drafts included). */
  async getById(id) {
    const snap = await getDoc(doc(db, COLLECTIONS.BLOGS, id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  /** true if any OTHER post already uses this slug — used by the publish
   * form to stop two posts silently colliding on the same /blogs/:slug URL. */
  async slugTaken(slug, excludeId = null) {
    const snap = await getDocs(query(col, where('slug', '==', slug), limit(2)));
    return snap.docs.some((d) => d.id !== excludeId);
  },

  async create(data, authorId, authorName) {
    const now = Date.now();
    const status = data.status === 'published' ? 'published' : 'draft';
    const ref = await addDoc(col, {
      ...data,
      status,
      authorId,
      authorName: authorName || '',
      createdAt: now,
      updatedAt: now,
      publishedAt: status === 'published' ? now : null,
    });
    invalidate('blogs');
    return ref;
  },

  async update(id, data, prevStatus) {
    const nextStatus = data.status === 'published' ? 'published' : 'draft';
    const patch = { ...data, status: nextStatus, updatedAt: Date.now() };
    // Stamp publishedAt the first time a post goes draft -> published, but
    // don't keep bumping it on every later edit (so "Published on ..." on
    // the public page stays the original publish date, not the last save).
    if (nextStatus === 'published' && prevStatus !== 'published') {
      patch.publishedAt = Date.now();
    }
    await updateDoc(doc(db, COLLECTIONS.BLOGS, id), patch);
    invalidate('blogs');
  },

  async setStatus(id, status) {
    await updateDoc(doc(db, COLLECTIONS.BLOGS, id), {
      status,
      updatedAt: Date.now(),
      ...(status === 'published' ? { publishedAt: Date.now() } : {}),
    });
    invalidate('blogs');
  },

  async remove(id) {
    await deleteDoc(doc(db, COLLECTIONS.BLOGS, id));
    invalidate('blogs');
  },

  invalidateCache() {
    invalidate('blogs');
  },
};
