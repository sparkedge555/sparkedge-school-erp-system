import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { cached } from '../services/queryCache';
import { TeacherService } from '../services/teacherService';
import { StudentService } from '../services/studentService';

/**
 * Finds `users/{uid}` docs whose role implies a matching `teachers/{uid}`
 * or `students/{uid}` record should exist, but doesn't.
 *
 * This is the exact shape of the "deleted teacher still shows up in Staff
 * Permissions" bug: the old Remove button only ran a client-side
 * deleteDoc() on teachers/{id}, so users/{id} (and teacherSalaries/{id})
 * were left behind forever. Removing is now handled by the delete-user
 * Netlify function (see services/api.js -> Api.deleteUser), which cleans
 * up every piece atomically — but any account that was already left in
 * this broken state before that fix shipped needs a one-time cleanup,
 * which is what this helper + the "leftover accounts" UI in Staff
 * Permissions is for.
 *
 * Reuses the shared 'users:list' cache (see Permissions.jsx, which reads
 * the exact same query) and the already-cached Teacher/StudentService
 * list() calls, instead of independently re-fetching all three full
 * collections — previously this ran alongside Permissions.jsx's own
 * `users` read, so opening that page cost TWO full `users` reads plus a
 * full `teachers` and `students` read every single time, none of it
 * shared with the rest of the app.
 */
export async function findOrphanedAccounts() {
  const [usersSnap, teachers, students] = await Promise.all([
    cached('users:list', () => getDocs(query(collection(db, 'users'), orderBy('name')))),
    TeacherService.list(),
    StudentService.list(),
  ]);

  const teacherIds = new Set(teachers.map((t) => t.id));
  const studentIds = new Set(students.map((s) => s.id));

  const orphans = [];
  usersSnap.docs.forEach((d) => {
    const data = d.data();
    if (data.role === 'teacher' && !teacherIds.has(d.id)) {
      orphans.push({ id: d.id, ...data });
    } else if (data.role === 'student' && !studentIds.has(d.id)) {
      orphans.push({ id: d.id, ...data });
    }
  });
  return orphans;
}
