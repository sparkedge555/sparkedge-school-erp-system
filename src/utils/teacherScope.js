/**
 * Scopes the full class list down to just the classes a teacher is actually
 * assigned to teach (see `classesTaught` on their profile, set from the
 * owner's Teachers page). Used everywhere a teacher-facing page previously
 * called ClassService.list() and showed every class in the school — that
 * let any teacher view/mark attendance for/enter results into/notify any
 * class, regardless of assignment, which is the bug this fixes.
 *
 * Returns an empty array (not the full list) when the teacher has no
 * classes assigned yet, so an unassigned account clearly sees "no classes"
 * rather than silently falling back to full access.
 */
export function filterClassesForTeacher(classes, profile) {
  const assigned = profile?.classesTaught;
  if (!Array.isArray(assigned) || assigned.length === 0) return [];
  return classes.filter((c) => assigned.includes(c.id));
}

/**
 * Whether an announcement should show up in a teacher's own notice feed
 * (Dashboard / Announcements pages). School-wide broadcasts ('all',
 * 'teachers', 'students') are always relevant to a teacher as staff; a
 * notice targeted at one specific class (audience === that class's id —
 * see AnnouncementService's audience comment) only shows to a teacher
 * actually assigned to that class, so one teacher's class-specific notice
 * doesn't leak into every other teacher's feed.
 */
export function isAnnouncementVisibleToTeacher(announcement, profile) {
  const audience = announcement?.audience;
  if (audience === 'all' || audience === 'teachers' || audience === 'students') return true;
  const assigned = profile?.classesTaught || [];
  return assigned.includes(audience);
}
