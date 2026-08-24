import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

const schoolInfoRef = doc(db, 'settings', 'school');

/**
 * School-level contact info (currently just phone/email) — shown to a
 * student who picks "Pay by Cash" on the Fee Status page, so they know how
 * to reach the school office instead of a payment form they can't use.
 * A single shared doc, readable by anyone signed in, writable by the owner
 * only (see firestore.rules — same as the rest of `settings/*`).
 */
export const SettingsService = {
  async getSchoolInfo() {
    const snap = await getDoc(schoolInfoRef);
    return snap.exists() ? snap.data() : {};
  },
  async updateSchoolInfo(data) {
    await setDoc(schoolInfoRef, data, { merge: true });
  },
};
