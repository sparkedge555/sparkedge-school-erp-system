/**
 * Works out which teacher(s) should be able to see a student's support
 * message, based on who they picked as the recipient.
 *
 * A teacher is only ever included if they're actually assigned to the
 * student's class (`classesTaught`) — and, when a specific subject was
 * picked, only if that subject is also in their `subjectsTaught`. This is
 * intentionally resolved once, client-side, at send time into a plain
 * `recipientTeacherIds` array stored on the message — Firestore rules then
 * just check "is my uid in this array", no class/subject logic needed
 * server-side. The owner/admin always sees every message regardless of
 * this list (enforced separately in firestore.rules).
 */

/** 'owner' = school office only · 'all' = every teacher assigned to the class · otherwise a subject name */
export const OWNER_RECIPIENT = 'owner';
export const ALL_TEACHERS_RECIPIENT = 'all';

export function teachersForClassSubject(teachers, classId, subjectName) {
  return (teachers || []).filter((t) => {
    const classes = t.classesTaught || [];
    if (!classId || !classes.includes(classId)) return false;
    if (!subjectName) return true; // "all teachers assigned to this class"
    const subjects = t.subjectsTaught || [];
    return subjects.some((s) => (s || '').trim().toLowerCase() === subjectName.trim().toLowerCase());
  });
}

/**
 * Resolves a recipient choice (from the student's compose form) into the
 * data the message document needs: which teacher uids can read it, and a
 * friendly label to show back to the student ("Sent to: English Teacher").
 *
 * @param {string} recipientValue - OWNER_RECIPIENT, ALL_TEACHERS_RECIPIENT, or a subject name
 */
export function resolveRecipient(recipientValue, teachers, classId) {
  if (!recipientValue || recipientValue === OWNER_RECIPIENT) {
    return { recipientType: 'owner', recipientSubject: null, recipientTeacherIds: [], recipientLabel: 'Owner / School Office' };
  }
  if (recipientValue === ALL_TEACHERS_RECIPIENT) {
    const matched = teachersForClassSubject(teachers, classId, null);
    return {
      recipientType: 'all',
      recipientSubject: null,
      recipientTeacherIds: matched.map((t) => t.id),
      recipientLabel: 'All my teachers',
    };
  }
  const matched = teachersForClassSubject(teachers, classId, recipientValue);
  return {
    recipientType: 'subject',
    recipientSubject: recipientValue,
    recipientTeacherIds: matched.map((t) => t.id),
    recipientLabel: `${recipientValue} Teacher`,
  };
}
