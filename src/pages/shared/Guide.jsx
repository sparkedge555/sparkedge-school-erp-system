import React from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  GuideIcon, LockIcon, DashboardIcon, StudentsIcon, TeachersIcon, ClassesIcon, FeesIcon,
  TransportIcon, ResultsIcon, AnnouncementsIcon, CertificatesIcon, SettingsIcon, PublishIcon,
  DownloadIcon, SparkIcon, EditIcon, BookIcon,
} from '../../components/icons/Icons';

const GUIDES = {
  owner: {
    title: 'Owner / Admin Guide',
    intro: 'You have full control of the ERP — set up the academic structure, manage staff and students, and publish results.',
    steps: [
      { icon: ClassesIcon, title: '1. Set up classes & subjects', body: 'Go to "Classes & Subjects" and click "Setup Play → Class 12" to instantly create every class from Play group to Class 12 with default subjects. Edit any class to rename, add sections, or customise its subject list.' },
      { icon: StudentsIcon, title: '2. Admit students & add teachers', body: 'Use "Admissions" to admit a new student (creates their login automatically), and "Teachers" to create teacher accounts and assign subjects/classes.' },
      { icon: FeesIcon, title: '3. Configure fees & transport', body: 'In "Fee Management", define each class\'s fee heads (Tuition, Exam Fee, Transport, Books & Diary, etc.) — payments are then tied to these so what\'s due and paid stays clear. Record cash/cheque/bank-transfer payments directly, or generate a shareable online payment link for a student. Set up bus routes and assign students to them in "Transport".' },
      { icon: ResultsIcon, title: '4. Create exams & publish results', body: 'In "Results & Marksheets", create an exam/term. Once teachers enter marks, review them and click "Publish" so students can see their results and download their marksheet. A student\'s result for a subject can only be published once — it can\'t be filled or published again after that, so it stays clean and can\'t accidentally be duplicated.' },
      { icon: EditIcon, title: '5. Edit or delete a saved result (owner-only)', body: 'Only the Owner can edit the marks on an already-saved result or delete it entirely, published or not, using the pencil/trash icons next to it in "Results & Marksheets". Admins and teachers can enter fresh marks and publish/unpublish, but can\'t change or remove a result once it exists.' },
      { icon: DownloadIcon, title: '6. Download marksheets anytime', body: 'You can download a PDF marksheet for any student\'s published result directly from the Results page — useful for record-keeping or printing.' },
      { icon: LockIcon, title: '7. Editing a payment (owner-only, cash only)', body: 'In "Fee Management", the Owner can edit or delete a cash/cheque/bank-transfer payment using the icons next to it. Online payments can never be edited or deleted by anyone, including the owner — they\'re a gateway-confirmed, permanent record. Every payment has a downloadable invoice, also visible on the student\'s own Fee Status page.' },
      { icon: SparkIcon, title: '8. Generate an online payment link', body: 'From "Fee Management", pick a student and fee head to generate a shareable payment link — share it directly, or the student can pay it straight from their own Fee Status page, since it shows up there the moment you generate it. See "How to add Razorpay/Stripe" (PAYMENTS.md in the project) to connect a real gateway; until then it runs in a safe simulate-payment demo mode.' },
      { icon: AnnouncementsIcon, title: '9. Share announcements', body: 'Post notices for everyone, only teachers, or only students from "Announcements". Teachers posting from their own portal can additionally target just one of their assigned classes — those show up here with the class name as the audience.' },
      { icon: CertificatesIcon, title: '10. Issue certificates', body: 'Generate bonafide, transfer, character or achievement certificates with a unique certificate number from "Certificates".' },
      { icon: BookIcon, title: '11. Add photos to the public gallery', body: 'In "Gallery", paste a direct image link (no file upload) along with a title and a tag (Campus, Classrooms, Sports & Activities, or Events) for each photo, then click "Publish now" to make it live on the public /gallery page — or "Save as draft" to keep it private for now. A detailed step-by-step guide on getting a direct image link and the recommended aspect ratio is right there on the Gallery page.' },
      { icon: SettingsIcon, title: '12. Manage settings & roles', body: 'Only the Owner can create admin accounts or change a user\'s role, from "Settings" — this is also where you set the school\'s contact phone/email, shown to a student who chooses "Pay by Cash" on their Fee Status page. Assign each teacher their classes and subjects from "Teachers" — this controls exactly what that teacher can see and do (see the Teacher Guide).' },
      { icon: LockIcon, title: '13. "Forgot password" emails', body: 'Every login page\'s "Forgot password" button works out of the box using Firebase\'s default reset email. For a custom-branded email with your school\'s name/logo and a proper "Reset Your Password" button — sent from your own domain so it lands in the inbox, not spam — see "Custom password reset email" (PASSWORD_RESET_EMAIL.md in the project) to connect Resend; until then it keeps using Firebase\'s default email automatically.' },
    ],
  },
  admin: null, // filled in below (reuses owner guide)
  teacher: {
    title: 'Teacher Guide',
    intro: 'From here you manage your assigned classes, mark attendance, enter results and publish them for your students. Everything you see is scoped to the class(es) the owner/admin has assigned to you.',
    steps: [
      { icon: ClassesIcon, title: '1. Check your classes', body: '"My Classes" shows only the classes and sections the admin/owner has assigned to you — not every class in the school. If nothing shows up here, ask the owner/admin to assign you a class from the Teachers page.' },
      { icon: StudentsIcon, title: '2. Mark attendance', body: 'Open "Attendance" — the class dropdown only lists your assigned class(es). Pick a class and date, and mark each student present/absent.' },
      { icon: ResultsIcon, title: '3. Enter results', body: 'In "Results & Marksheets", pick the exam, your class and a subject, then enter marks for every student in the roster and save. The class dropdown here is also limited to your assigned classes.' },
      { icon: PublishIcon, title: '4. Publish results — once per subject', body: 'After entering marks, click "Publish" on a result so the student can view it and download their marksheet. A student\'s result for a subject can only be published once: once it\'s published you can\'t fill it in or publish it again — trying to shows a message that it\'s already saved. Unpublished marks stay hidden from students — only you, admins and the owner can see them.' },
      { icon: LockIcon, title: '5. Editing/deleting is owner-only', body: 'You can enter new marks and publish/unpublish a result, but you can\'t edit or delete a result that\'s already been saved — only the Owner can do that. If a mistake needs correcting, ask the owner. The same applies to fee payments — a teacher doesn\'t manage fees at all; that\'s the owner/admin\'s "Fee Management" page.' },
      { icon: DownloadIcon, title: '6. Download a marksheet', body: 'You can download the PDF marksheet for any of your students\' published results directly from the Results page.' },
      { icon: AnnouncementsIcon, title: '7. Post announcements — your class by default', body: 'Share notices from "Announcements". Pick which of your assigned classes it\'s for — it will only be visible to that class\'s students. To reach the whole school instead, choose "Everyone in the school" from the audience dropdown.' },
    ],
  },
  student: {
    title: 'Student Guide',
    intro: 'This is your personal dashboard — check your profile, fees, results and notices.',
    steps: [
      { icon: StudentsIcon, title: '1. View your profile', body: '"My Profile" shows your class, admission number and personal details on file.' },
      { icon: FeesIcon, title: '2. Check fee status', body: '"Fee Status & Pay" shows what you owe, split by fee head (Tuition, Exam Fee, etc.), and your full payment history with a downloadable invoice for each.' },
      { icon: SparkIcon, title: '3. Pay online', body: 'Pay any due fee head directly with "Pay Online" — or if the school has requested a specific payment from you, it shows at the top as "Payment requested by school" with its own Pay Now button. Only online payment is possible from the portal.' },
      { icon: LockIcon, title: '4. Paying by cash', body: 'Switch to the "Pay by Cash" tab to see the school\'s office contact details — cash is only collected in person, so this tab doesn\'t have a payment form, just how to reach the school to arrange it.' },
      { icon: ResultsIcon, title: '5. View published results', body: '"Results & Marksheet" shows your exam results — but only once your teacher/school has published them. Once published, that result stays final and won\'t change unless the Owner specifically edits it.' },
      { icon: DownloadIcon, title: '6. Download your marksheet', body: 'For any published result, click "Download Marksheet" to get an official PDF marksheet, styled with your school\'s details.' },
      { icon: TransportIcon, title: '7. Transport info', body: 'If you use the school bus, check your route and driver details under "Transport".' },
      { icon: AnnouncementsIcon, title: '8. Notices', body: 'Check "Notices" regularly — you\'ll see school-wide announcements plus anything posted specifically for your class, but not notices meant for other classes.' },
    ],
  },
};
GUIDES.admin = GUIDES.owner;

export default function Guide() {
  const { role, profile } = useAuth();
  const guide = GUIDES[role] || GUIDES.student;

  return (
    <div>
      <div className="guide-hero">
        <h2><GuideIcon size={24} /> {guide.title}</h2>
        <p>{guide.intro}</p>
        <p className="faint" style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
          <LockIcon size={13} /> Shown only to you, signed in as {profile?.name || 'your account'} ({role}) — every
          role sees guidance tailored to what they're authorized to do.
        </p>
      </div>

      <div className="card">
        <h3><SparkIcon size={17} /> Step-by-step walkthrough</h3>
        {guide.steps.map((s, i) => (
          <div className="guide-step" key={i}>
            <div className="num"><s.icon size={15} /></div>
            <div>
              <h4>{s.title}</h4>
              <p>{s.body}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3><LockIcon size={17} /> Authorization &amp; security notes</h3>
        <p className="muted" style={{ lineHeight: 1.6 }}>
          Every action in this ERP is checked against your signed-in role. Owners and admins can manage the
          full school; teachers can only see and manage the class(es) assigned to them by the owner/admin —
          attendance, results entry and announcements are all scoped to those classes; students can only view
          their own data. Results are only visible to a student after being explicitly published — unpublished
          marks are hidden — and once a result is published for a subject it can't be filled in or published
          again; only the Owner can edit or delete an already-saved result. The same protection applies to fee
          payments: an online payment, once confirmed by the payment gateway, can never be edited or deleted by
          anyone — only manual cash/cheque/bank-transfer entries can be corrected, and only by the Owner. Every
          payment gets a downloadable invoice. Marksheet downloads always require you to be authenticated and
          authorized for that specific student's record.
        </p>
      </div>
    </div>
  );
}
