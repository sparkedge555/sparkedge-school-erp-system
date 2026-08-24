import {
  collection, doc, getDocs, addDoc, updateDoc, deleteDoc, query, where, arrayUnion,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';

const col = collection(db, COLLECTIONS.STUDENT_MESSAGES);

/**
 * Student -> school support messages. Distinct from /messages (owner-to-
 * teacher notes) and /announcements (broadcasts) — these are threads a
 * student starts, always visible to the owner/admin in full, and visible
 * to a teacher only if that student specifically addressed them (directly,
 * or via "all my teachers") — see utils/messageRecipients.js for how
 * `recipientTeacherIds` gets resolved, and firestore.rules for the read
 * check itself.
 *
 * Replies are stored as an embedded array on the same document (same
 * pattern as results.subjects elsewhere in this app) rather than a
 * subcollection, since thread volume per message is small and this keeps
 * the security rules simple (no extra `get()` lookups needed).
 */
export const StudentMessageService = {
  async send({
    studentId, studentName, classId, className, topic, body,
    recipientType, recipientSubject, recipientTeacherIds, recipientLabel,
  }) {
    return addDoc(col, {
      studentId,
      studentName: studentName || '',
      classId: classId || '',
      className: className || '',
      topic: topic || '',
      body,
      recipientType,
      recipientSubject: recipientSubject || null,
      recipientTeacherIds: recipientTeacherIds || [],
      recipientLabel: recipientLabel || 'Owner / School Office',
      replies: [],
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
    });
  },
  /** A student's own threads, most recently active first. */
  async forStudent(studentId) {
    const snap = await getDocs(query(col, where('studentId', '==', studentId)));
    return sortByActivity(snap);
  },
  /** Owner/admin see every thread, regardless of who it was addressed to. */
  async forOwner() {
    const snap = await getDocs(query(col));
    return sortByActivity(snap);
  },
  /** A teacher only sees threads where the student specifically included them. */
  async forTeacher(teacherId) {
    const snap = await getDocs(query(col, where('recipientTeacherIds', 'array-contains', teacherId)));
    return sortByActivity(snap);
  },
  async reply(messageId, { body, senderId, senderName, senderRole }) {
    await updateDoc(doc(db, COLLECTIONS.STUDENT_MESSAGES, messageId), {
      replies: arrayUnion({
        body, senderId, senderName: senderName || '', senderRole: senderRole || '', createdAt: Date.now(),
      }),
      lastActivityAt: Date.now(),
    });
  },
  /** Deletes the whole thread. Allowed for the student who started it, any
   *  teacher it was addressed to, or the owner/admin — see firestore.rules. */
  async remove(messageId) {
    await deleteDoc(doc(db, COLLECTIONS.STUDENT_MESSAGES, messageId));
  },
};

function sortByActivity(snap) {
  const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return rows.sort((a, b) => (b.lastActivityAt || b.createdAt || 0) - (a.lastActivityAt || a.createdAt || 0));
}
