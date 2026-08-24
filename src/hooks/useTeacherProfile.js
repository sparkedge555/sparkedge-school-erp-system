import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { TeacherService } from '../services/teacherService';

/**
 * The owner's Teachers page edits a teacher's assignment (classesTaught,
 * subjectsTaught, phone, qualification, etc.) on the `teachers/{uid}`
 * document — that's the one true copy. The `users/{uid}` doc (what
 * AuthContext's `profile` holds) is only a lightweight mirror kept around
 * for quick login/navbar lookups, and isn't guaranteed to carry every field
 * from every edit — so reading `classesTaught` off it (as teacher pages
 * used to) could show an outdated assignment: e.g. the owner adds classes
 * 11 and 12 to a teacher, but the teacher's own portal keeps showing only
 * their old classes until they happen to log out and back in.
 *
 * This hook fetches `teachers/{uid}` directly (fresh, on every page it's
 * used on) and layers it over the auth profile, so `classesTaught` /
 * `subjectsTaught` (and anything else on the teacher doc) always reflect
 * what the owner most recently set — no separate sync step to forget.
 *
 * IMPORTANT: the merged `{ ...profile, ...teacherDoc }` object below is
 * memoized. Every teacher-side page (Dashboard, Attendance, MyClasses,
 * EnterResults, Announcements) does `useEffect(..., [profile])` with the
 * value this hook returns — without memoizing, a *new* object was created
 * on every single render (spreads always return a new reference), so that
 * effect's dependency looked "changed" on every render, which re-ran the
 * effect, which called setState, which re-rendered, forever. In practice
 * that showed up as those pages never finishing loading (stuck spinner or
 * a blank page once React's update-depth limit kicked in). Memoizing on
 * the actual underlying values fixes it: the returned object only changes
 * reference when `profile` or `teacherDoc` actually change.
 */
export function useTeacherProfile() {
  const { currentUser, profile } = useAuth();
  const [teacherDoc, setTeacherDoc] = useState(null);

  useEffect(() => {
    let alive = true;
    setTeacherDoc(null);
    if (currentUser?.uid) {
      TeacherService.get(currentUser.uid)
        .then((t) => { if (alive) setTeacherDoc(t); })
        .catch(() => {}); // fall back to the auth profile below if this fails
    }
    return () => { alive = false; };
  }, [currentUser?.uid]);

  return useMemo(() => {
    if (!profile) return profile;
    return teacherDoc ? { ...profile, ...teacherDoc } : profile;
  }, [profile, teacherDoc]);
}
