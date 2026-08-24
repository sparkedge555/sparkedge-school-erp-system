export const ROLES = {
  OWNER: 'owner',
  ADMIN: 'admin',
  TEACHER: 'teacher',
  STUDENT: 'student',
};

// Simple permission matrix used across the UI to show/hide actions.
// Server-side truth always lives in Firestore/RTDB rules + Netlify functions —
// this is only for UI convenience, never trust it for security.
export const PERMISSIONS = {
  MANAGE_ADMISSIONS: [ROLES.OWNER, ROLES.ADMIN],
  MANAGE_TEACHERS: [ROLES.OWNER, ROLES.ADMIN],
  MANAGE_STUDENTS: [ROLES.OWNER, ROLES.ADMIN],
  MANAGE_FEES: [ROLES.OWNER, ROLES.ADMIN],
  MANAGE_TRANSPORT: [ROLES.OWNER, ROLES.ADMIN],
  MANAGE_ANNOUNCEMENTS: [ROLES.OWNER, ROLES.ADMIN, ROLES.TEACHER],
  ENTER_RESULTS: [ROLES.OWNER, ROLES.ADMIN, ROLES.TEACHER],
  PUBLISH_RESULTS: [ROLES.OWNER, ROLES.ADMIN, ROLES.TEACHER],
  MANAGE_EXAMS: [ROLES.OWNER, ROLES.ADMIN],
  DOWNLOAD_MARKSHEET: [ROLES.OWNER, ROLES.ADMIN, ROLES.TEACHER, ROLES.STUDENT],
  DOWNLOAD_REPORTS: [ROLES.OWNER, ROLES.ADMIN],
  MANAGE_CLASSES: [ROLES.OWNER, ROLES.ADMIN],
  ISSUE_CERTIFICATES: [ROLES.OWNER, ROLES.ADMIN],
  MANAGE_BLOG: [ROLES.OWNER, ROLES.ADMIN],
  MANAGE_GALLERY: [ROLES.OWNER, ROLES.ADMIN],
  MANAGE_SETTINGS: [ROLES.OWNER],
  VIEW_OWN_FEE: [ROLES.STUDENT],
  PAY_FEE: [ROLES.STUDENT],
};

// Which permission keys the owner is allowed to individually grant/revoke
// per staff member (admin or teacher) from the Staff Permissions page.
// Deliberately excludes MANAGE_SETTINGS (owner-only, never delegated) and
// the student-only keys.
export const OVERRIDABLE_PERMISSIONS = [
  'MANAGE_ADMISSIONS', 'MANAGE_TEACHERS', 'MANAGE_STUDENTS', 'MANAGE_FEES',
  'MANAGE_TRANSPORT', 'MANAGE_ANNOUNCEMENTS', 'ENTER_RESULTS', 'PUBLISH_RESULTS',
  'MANAGE_EXAMS', 'DOWNLOAD_MARKSHEET', 'DOWNLOAD_REPORTS', 'MANAGE_CLASSES', 'ISSUE_CERTIFICATES',
  'MANAGE_BLOG', 'MANAGE_GALLERY',
];

export const PERMISSION_LABELS = {
  MANAGE_ADMISSIONS: 'Admit students / manage admissions',
  MANAGE_TEACHERS: 'Manage teacher accounts',
  MANAGE_STUDENTS: 'Manage student records',
  MANAGE_FEES: 'Manage fees & record payments',
  MANAGE_TRANSPORT: 'Manage transport routes',
  MANAGE_ANNOUNCEMENTS: 'Post announcements',
  ENTER_RESULTS: 'Enter exam marks',
  PUBLISH_RESULTS: 'Publish results to students',
  MANAGE_EXAMS: 'Create / edit / delete exams',
  DOWNLOAD_MARKSHEET: 'Download marksheets & certificates',
  DOWNLOAD_REPORTS: 'Download school-wide reports (student list, class results)',
  MANAGE_CLASSES: 'Manage classes & subjects',
  ISSUE_CERTIFICATES: 'Issue certificates',
  MANAGE_BLOG: 'Publish blog posts to the website',
  MANAGE_GALLERY: 'Publish photos to the public gallery',
};

/**
 * Resolves whether `role` can perform `permissionKey`.
 * `overrides` (optional) is a { PERMISSION_KEY: true|false } map — usually
 * `profile.permissions` from the signed-in user's users/{uid} doc, set by
 * the owner on the Staff Permissions page. An explicit override always wins
 * over the role default (so an owner can both grant extra access to a
 * teacher AND revoke default access from an admin). Prefer the `usePermission`
 * hook / `useAuth().hasPermission` in components — this is the underlying
 * check they use, kept standalone so it can also be used outside React.
 */
export function can(role, permissionKey, overrides) {
  if (overrides && Object.prototype.hasOwnProperty.call(overrides, permissionKey)) {
    return !!overrides[permissionKey];
  }
  const allowed = PERMISSIONS[permissionKey];
  return Array.isArray(allowed) && allowed.includes(role);
}

export function homeRouteForRole(role) {
  switch (role) {
    case ROLES.OWNER:
    case ROLES.ADMIN:
      return '/owner/dashboard';
    case ROLES.TEACHER:
      return '/teacher/dashboard';
    case ROLES.STUDENT:
      return '/student/dashboard';
    default:
      return '/login';
  }
}

// Maps an actual account role to which branded login portal it belongs to.
export function portalForRole(role) {
  if (role === ROLES.OWNER || role === ROLES.ADMIN) return 'staff';
  if (role === ROLES.TEACHER) return 'teacher';
  if (role === ROLES.STUDENT) return 'student';
  return null;
}

export function loginPathForRole(role) {
  const portal = portalForRole(role);
  return portal ? `/login/${portal}` : '/login';
}

// ============================================================
// STAFF DESIGNATIONS
// ============================================================
// The underlying Firebase Auth custom claim / Firestore rules only know
// about 4 *account* roles (owner/admin/teacher/student) — that's what
// controls login access and is intentionally kept small and stable.
//
// "Designation" is a separate, lighter-weight label stored on a staff
// member's users/{uid} doc (role stays 'admin') that answers "what is this
// person's job", e.g. Driver, Accountant, Exam Controller. It exists so the
// owner can create many differently-scoped staff accounts from one form
// instead of every non-owner staff login defaulting to full admin access.
//
// Each designation has a starting permission preset (see
// DESIGNATION_PERMISSION_PRESETS below) that's applied once, at account
// creation, as that person's `permissions` overrides (the same override
// mechanism the Staff Permissions page already uses) — the owner can still
// fine-tune any individual permission afterwards on that page exactly like
// before. Designation is a label + a sensible starting point, not a new
// security boundary by itself; the real enforcement is still the
// `permissions` overrides + Firestore rules, same as always.
export const DESIGNATIONS = {
  STAFF: 'staff',
  MANAGER: 'manager',
  EXAM_CONTROLLER: 'examController',
  ACCOUNTANT: 'accountant',
  LIBRARIAN: 'librarian',
  DRIVER: 'driver',
  OTHER: 'other',
};

export const DESIGNATION_LABELS = {
  staff: 'Staff (office)',
  manager: 'Manager',
  examController: 'Exam Controller',
  accountant: 'Accountant',
  librarian: 'Librarian',
  driver: 'Driver',
  other: 'Other',
};

// Starting `permissions` override map applied when a staff account of this
// designation is created. Every OVERRIDABLE_PERMISSIONS key is listed
// explicitly (rather than left to the 'admin' role default, which is
// "yes" to almost everything) so a newly created Driver or Librarian
// account starts scoped down to just what that job needs, instead of
// silently having full admin rights until the owner remembers to restrict
// them by hand. The owner can still change any of these afterwards on the
// Staff Permissions page.
export const DESIGNATION_PERMISSION_PRESETS = {
  // General office staff: light, mostly read/communication-oriented access.
  staff: {
    MANAGE_ADMISSIONS: false,
    MANAGE_TEACHERS: false,
    MANAGE_STUDENTS: false,
    MANAGE_FEES: false,
    MANAGE_TRANSPORT: false,
    MANAGE_ANNOUNCEMENTS: true,
    ENTER_RESULTS: false,
    PUBLISH_RESULTS: false,
    MANAGE_EXAMS: false,
    DOWNLOAD_MARKSHEET: true,
    DOWNLOAD_REPORTS: false,
    MANAGE_CLASSES: false,
    ISSUE_CERTIFICATES: false,
  },
  // Manager: broad day-to-day operational access, but not exam/results
  // (that's the Exam Controller's job) and not certificate issuance.
  manager: {
    MANAGE_ADMISSIONS: true,
    MANAGE_TEACHERS: true,
    MANAGE_STUDENTS: true,
    MANAGE_FEES: true,
    MANAGE_TRANSPORT: true,
    MANAGE_ANNOUNCEMENTS: true,
    ENTER_RESULTS: false,
    PUBLISH_RESULTS: false,
    MANAGE_EXAMS: false,
    DOWNLOAD_MARKSHEET: true,
    DOWNLOAD_REPORTS: true,
    MANAGE_CLASSES: true,
    ISSUE_CERTIFICATES: false,
  },
  // Exam Controller: everything to do with exams/results, nothing else.
  examController: {
    MANAGE_ADMISSIONS: false,
    MANAGE_TEACHERS: false,
    MANAGE_STUDENTS: false,
    MANAGE_FEES: false,
    MANAGE_TRANSPORT: false,
    MANAGE_ANNOUNCEMENTS: false,
    ENTER_RESULTS: true,
    PUBLISH_RESULTS: true,
    MANAGE_EXAMS: true,
    DOWNLOAD_MARKSHEET: true,
    DOWNLOAD_REPORTS: true,
    MANAGE_CLASSES: false,
    ISSUE_CERTIFICATES: false,
  },
  // Accountant: fees and financial reports only.
  accountant: {
    MANAGE_ADMISSIONS: false,
    MANAGE_TEACHERS: false,
    MANAGE_STUDENTS: false,
    MANAGE_FEES: true,
    MANAGE_TRANSPORT: false,
    MANAGE_ANNOUNCEMENTS: false,
    ENTER_RESULTS: false,
    PUBLISH_RESULTS: false,
    MANAGE_EXAMS: false,
    DOWNLOAD_MARKSHEET: false,
    DOWNLOAD_REPORTS: true,
    MANAGE_CLASSES: false,
    ISSUE_CERTIFICATES: false,
  },
  // Librarian: minimal — no dedicated library module yet, so kept to
  // read-only-ish access until this app has one.
  librarian: {
    MANAGE_ADMISSIONS: false,
    MANAGE_TEACHERS: false,
    MANAGE_STUDENTS: false,
    MANAGE_FEES: false,
    MANAGE_TRANSPORT: false,
    MANAGE_ANNOUNCEMENTS: false,
    ENTER_RESULTS: false,
    PUBLISH_RESULTS: false,
    MANAGE_EXAMS: false,
    DOWNLOAD_MARKSHEET: false,
    DOWNLOAD_REPORTS: false,
    MANAGE_CLASSES: false,
    ISSUE_CERTIFICATES: false,
  },
  // Driver: transport only.
  driver: {
    MANAGE_ADMISSIONS: false,
    MANAGE_TEACHERS: false,
    MANAGE_STUDENTS: false,
    MANAGE_FEES: false,
    MANAGE_TRANSPORT: true,
    MANAGE_ANNOUNCEMENTS: false,
    ENTER_RESULTS: false,
    PUBLISH_RESULTS: false,
    MANAGE_EXAMS: false,
    DOWNLOAD_MARKSHEET: false,
    DOWNLOAD_REPORTS: false,
    MANAGE_CLASSES: false,
    ISSUE_CERTIFICATES: false,
  },
  // Other/custom role: no preset applied — starts with nothing (least
  // privilege) and the owner grants exactly what's needed on the Staff
  // Permissions page.
  other: {
    MANAGE_ADMISSIONS: false,
    MANAGE_TEACHERS: false,
    MANAGE_STUDENTS: false,
    MANAGE_FEES: false,
    MANAGE_TRANSPORT: false,
    MANAGE_ANNOUNCEMENTS: false,
    ENTER_RESULTS: false,
    PUBLISH_RESULTS: false,
    MANAGE_EXAMS: false,
    DOWNLOAD_MARKSHEET: false,
    DOWNLOAD_REPORTS: false,
    MANAGE_CLASSES: false,
    ISSUE_CERTIFICATES: false,
  },
};
