export const COLLECTIONS = {
  USERS: 'users',
  STUDENTS: 'students',
  ADMISSIONS: 'admissions',
  TEACHERS: 'teachers',
  CLASSES: 'classes',
  FEE_STRUCTURES: 'feeStructures',
  FEE_PAYMENTS: 'feePayments',
  FEE_DISCOUNTS: 'feeDiscounts',
  PAYMENT_REQUESTS: 'paymentRequests',
  TRANSPORT_ROUTES: 'transportRoutes',
  TRANSPORT_FEES: 'transportFees',
  EXAMS: 'exams',
  RESULTS: 'results',
  ATTENDANCE: 'attendance',
  ANNOUNCEMENTS: 'announcements',
  MESSAGES: 'messages',
  STUDENT_MESSAGES: 'studentMessages',
  CERTIFICATES: 'certificates',
  SETTINGS: 'settings',
  BLOGS: 'blogs',
  GALLERY: 'gallery',
};

// Tags an owner can pick for a gallery photo. Kept as a fixed list (rather
// than free text) so the public /gallery page's filter tabs stay tidy and
// consistent — this is the same list used for the "All / Campus / ..."
// tabs there. Add a new tag here and it becomes selectable in the owner
// Gallery page and appears as a new filter tab automatically.
export const GALLERY_TAGS = ['Campus', 'Classrooms', 'Sports & Activities', 'Events'];

// Common fee heads suggested (as a datalist, not a hard restriction — the
// owner can still type anything) when defining a fee structure or recording
// a custom payment, so "Tuition", "Exam Fee", "Books & Stationery" etc. all
// look consistent instead of being typed slightly differently every time.
export const FEE_CATEGORIES = [
  'Tuition', 'Exam Fee', 'Admission Fee', 'Development Fee',
  'Transport', 'Books & Stationery', 'Diary', 'Uniform', 'Other',
];

// How a fee structure recurs. 'one_time' behaves exactly as before (the
// amount is the total due, once). 'monthly'/'yearly' amounts are billed
// automatically every period starting from the structure's start date —
// e.g. a ₹100/month tuition fee started 5 months ago will show ₹500 due
// (5 × ₹100) until paid, without the owner having to re-enter it each month.
export const FEE_FREQUENCIES = [
  { value: 'one_time', label: 'One-time' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export const DISCOUNT_TYPES = [
  { value: 'flat', label: '₹ Flat discount' },
  { value: 'percent', label: '% Percentage discount' },
  { value: 'override', label: '✎ Custom rate for this student (override)' },
  { value: 'start_override', label: '📅 Custom start month (mid-session admission)' },
];

// The academic session every recurring ('monthly') fee structure follows —
// March of one year through the following March (12 months) — e.g. a
// structure started anywhere in that window is understood to run March
// 2026 → March 2027. Used to (a) default a new monthly fee structure's
// "starts from" to the current session's start instead of "today", and
// (b) cap how many months can ever accrue against one structure, so it
// can't silently keep accruing past the session it was created for.
export const SESSION_START_MONTH = 2; // 0-indexed → March

// Returns the ISO (yyyy-mm-dd) start date of the academic session that
// contains `now` — e.g. any date from March 2026 up to Feb 2027 → '2026-03-01'.
export function currentSessionStartDate(now = new Date()) {
  const year = now.getMonth() >= SESSION_START_MONTH ? now.getFullYear() : now.getFullYear() - 1;
  const d = new Date(year, SESSION_START_MONTH, 1);
  return d.toISOString().slice(0, 10);
}

export const SCHOOL_NAME = 'Your School Name';

// Update these with the school's real contact details — shown in the
// public site footer (and can be reused anywhere else contact info is needed).
export const SCHOOL_PHONE = '+91 00000 00000';
export const SCHOOL_EMAIL = 'info@yourschool.edu';

// SparkEdge branding — shown across sidebar, navbar, login and marksheets.
export const BRAND_NAME = 'SparkEdge';
export const BRAND_TAGLINE = 'ERP powered by SparkEdge';

// Social media handles shown in the public site footer. Set a handle's
// `url` to a real profile link to have its icon appear in the footer —
// leave it as '' (empty string) to hide that platform's icon entirely, so
// the school only ever shows the networks it actually uses.
export const SOCIAL_LINKS = [
  { key: 'facebook', label: 'Facebook', url: 'https://facebook.com/yourschool' },
  { key: 'instagram', label: 'Instagram', url: 'https://instagram.com/yourschool' },
  { key: 'twitter', label: 'X (Twitter)', url: '' },
  { key: 'youtube', label: 'YouTube', url: '' },
  { key: 'linkedin', label: 'LinkedIn', url: '' },
  { key: 'whatsapp', label: 'WhatsApp', url: '' },
];

// Full academic ladder this ERP supports: Play group through Class 12.
export const CLASS_LEVELS = [
  'Play', 'Nursery', 'LKG', 'UKG',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
  'Class 6', 'Class 7', 'Class 8',
  'Class 9', 'Class 10',
  'Class 11', 'Class 12',
];

// Sensible default subject list per stage — used to prefill a class's
// subject list when it's first created; owner/admin can edit freely afterwards.
export const DEFAULT_SUBJECTS_BY_STAGE = {
  preprimary: ['Rhymes & Stories', 'Drawing & Colouring', 'Numbers', 'Alphabets', 'General Awareness'],
  primary: ['English', 'Hindi', 'Mathematics', 'Environmental Science', 'General Knowledge', 'Computer Science', 'Drawing'],
  middle: ['English', 'Hindi', 'Mathematics', 'Science', 'Social Science', 'Computer Science', 'Sanskrit'],
  secondary: ['English', 'Hindi', 'Mathematics', 'Science', 'Social Science', 'Computer Applications'],
  seniorSecondary: ['English', 'Physics', 'Chemistry', 'Mathematics', 'Biology', 'Computer Science', 'Accountancy', 'Business Studies', 'Economics', 'History', 'Political Science'],
};

export function defaultSubjectsForClass(className) {
  if (['Play', 'Nursery', 'LKG', 'UKG'].includes(className)) return DEFAULT_SUBJECTS_BY_STAGE.preprimary;
  const num = parseInt(className.replace('Class ', ''), 10);
  if (num >= 1 && num <= 5) return DEFAULT_SUBJECTS_BY_STAGE.primary;
  if (num >= 6 && num <= 8) return DEFAULT_SUBJECTS_BY_STAGE.middle;
  if (num >= 9 && num <= 10) return DEFAULT_SUBJECTS_BY_STAGE.secondary;
  if (num >= 11 && num <= 12) return DEFAULT_SUBJECTS_BY_STAGE.seniorSecondary;
  return [];
}
