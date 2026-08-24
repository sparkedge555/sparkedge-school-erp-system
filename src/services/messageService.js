import {
  collection, doc, getDocs, addDoc, updateDoc, deleteDoc, query, where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';

const col = collection(db, COLLECTIONS.MESSAGES);

/**
 * Personal, one-to-one messages sent by the owner/staff (admin) to a
 * specific teacher — separate from Announcements, which are broadcasts.
 * A message shows up on that teacher's own Dashboard (and Messages page)
 * only; no one else can read it (see firestore.rules: /messages/{id}).
 */
export const MessageService = {
  async send({
    recipientId, recipientName, subject, body,
  }, sender) {
    return addDoc(col, {
      recipientId,
      recipientName: recipientName || '',
      subject: subject || '',
      body,
      senderId: sender.uid,
      senderName: sender.name || sender.email || 'Owner/Admin',
      read: false,
      createdAt: Date.now(),
    });
  },
  /** Every message sent to one teacher, most recent first. */
  async forRecipient(recipientId) {
    const snap = await getDocs(query(col, where('recipientId', '==', recipientId)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  },
  /** Every message sent by the currently signed-in owner/staff member, most recent first. */
  async sentBy(senderId) {
    const snap = await getDocs(query(col, where('senderId', '==', senderId)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  },
  async markRead(id) {
    await updateDoc(doc(db, COLLECTIONS.MESSAGES, id), { read: true, readAt: Date.now() });
  },
  async remove(id) {
    await deleteDoc(doc(db, COLLECTIONS.MESSAGES, id));
  },
};
