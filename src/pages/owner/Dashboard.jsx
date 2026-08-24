import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection, getDocs, query, orderBy, where, limit,
  getCountFromServer, getAggregateFromServer, sum,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { StudentService } from '../../services/studentService';
import { ClassService } from '../../services/classService';
import { AttendanceService } from '../../services/attendanceService';
import { AdmissionInquiryService } from '../../services/admissionInquiryService';
import { cached } from '../../services/queryCache';
import Loader from '../../components/Loader';
import FilterBar from '../../components/FilterBar';
import {
  DashboardIcon, StudentsIcon, TeachersIcon, AdmissionsIcon, FeesIcon, SparkIcon,
  ClipboardCheckIcon, ActivityIcon, PieChartIcon, AnnouncementsIcon, CertificatesIcon, MailIcon,
} from '../../components/icons/Icons';

const RANGE_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All time' },
];

function rangeStart(range) {
  const now = new Date();
  if (range === 'today') return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (range === 'week') return now.getTime() - 7 * 86400000;
  if (range === 'month') return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return 0; // 'all'
}

const todayStr = () => new Date().toISOString().slice(0, 10);

/**
 * Owner/admin dashboard. Previously this relied entirely on the
 * get-dashboard-stats Netlify function for every number shown — if that
 * function wasn't deployed or its Firebase Admin env vars weren't set
 * (a documented pain point in this project — see LOCAL_DEV_FIX.md), every
 * card silently fell back to "—" with nothing else on the page, which
 * reads as "the dashboard is empty/broken". This version reads directly
 * from Firestore (the same services every other owner page already uses),
 * so it works independently of that function, shows real activity instead
 * of four bare numbers, and adds a date-range + class filter so the owner
 * can narrow the numbers that matter to a specific window/class.
 */
export default function Dashboard() {
  const [data, setData] = useState(null);
  const [feeCollected, setFeeCollected] = useState(null);
  const [feeLoading, setFeeLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [range, setRange] = useState('month');
  const [classFilter, setClassFilter] = useState('');

  // Static/heavy data: fetched once per visit (StudentService/ClassService
  // are already short-TTL cached, so revisiting this page shortly after
  // won't re-read either). The "recent activity" feed only ever shows the
  // newest 8 items, so those three sources are fetched with limit(8) at
  // the query level rather than pulling the entire admissions/
  // announcements/certificates collection just to throw most of it away
  // client-side — same for the teacher count, which only needs
  // getCountFromServer() (a single aggregation read) rather than every
  // teacher document.
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      StudentService.list().catch(() => []),
      ClassService.list().catch(() => []),
      getCountFromServer(collection(db, 'teachers')).catch(() => null),
      getCountFromServer(query(collection(db, 'admissions'), where('status', '==', 'pending'))).catch(() => null),
      cached('admissions:recent', () => getDocs(query(collection(db, 'admissions'), orderBy('submittedAt', 'desc'), limit(8)))).catch(() => null),
      cached('announcements:recent', () => getDocs(query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(8)))).catch(() => null),
      cached('certificates:recent', () => getDocs(query(collection(db, 'certificates'), orderBy('issuedAt', 'desc'), limit(8)))).catch(() => null),
      cached('payments:recent', () => getDocs(query(collection(db, 'feePayments'), orderBy('createdAt', 'desc'), limit(8)))).catch(() => null),
      AttendanceService.forDate(todayStr()).catch(() => []),
      AdmissionInquiryService.listRecent(8).catch(() => []),
    ]).then(([
      students, classes, teachersCountSnap, pendingAdmissionsSnap,
      recentAdmissionsSnap, recentAnnouncementsSnap, recentCertificatesSnap, recentPaymentsSnap,
      attendanceToday, recentInquiries,
    ]) => {
      if (!alive) return;
      const toRows = (snap) => (snap ? snap.docs.map((d) => ({ id: d.id, ...d.data() })) : []);
      setData({
        students,
        classes,
        teachersCount: teachersCountSnap ? teachersCountSnap.data().count : null,
        pendingAdmissionsCount: pendingAdmissionsSnap ? pendingAdmissionsSnap.data().count : 0,
        recentAdmissions: toRows(recentAdmissionsSnap),
        recentAnnouncements: toRows(recentAnnouncementsSnap),
        recentCertificates: toRows(recentCertificatesSnap),
        recentPayments: toRows(recentPaymentsSnap),
        attendanceToday,
        recentInquiries: recentInquiries || [],
      });
    }).catch((err) => {
      if (alive) setLoadError(err.message || 'Could not load the dashboard.');
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  // "Fee Collected" total for the selected date range: this used to sum
  // every single feePayments document client-side (a full, ever-growing
  // collection read on every dashboard visit). A sum() aggregation query
  // scoped to the range computes the same total server-side in a single
  // cheap aggregation read, no matter how many payments exist. Re-runs
  // only when the range dropdown changes.
  useEffect(() => {
    let alive = true;
    setFeeLoading(true);
    const since = rangeStart(range);
    const paymentsCol = collection(db, 'feePayments');
    const q = since > 0 ? query(paymentsCol, where('createdAt', '>=', since)) : paymentsCol;
    cached(`payments:sum:${range}`, () => getAggregateFromServer(q, { total: sum('amount') }))
      .then((snap) => { if (alive) setFeeCollected(snap.data().total || 0); })
      .catch(() => { if (alive) setFeeCollected(0); })
      .finally(() => { if (alive) setFeeLoading(false); });
    return () => { alive = false; };
  }, [range]);

  const computed = useMemo(() => {
    if (!data) return null;
    const since = rangeStart(range);

    const studentsByClass = data.classes.map((c) => ({
      id: c.id,
      name: c.name,
      count: data.students.filter((s) => s.classId === c.id).length,
    })).sort((a, b) => b.count - a.count);
    const maxClassCount = Math.max(1, ...studentsByClass.map((c) => c.count));

    const attendanceForFilter = classFilter
      ? data.attendanceToday.filter((a) => a.classId === classFilter)
      : data.attendanceToday;
    const present = attendanceForFilter.filter((a) => a.status === 'present').length;
    const absent = attendanceForFilter.filter((a) => a.status === 'absent').length;
    const late = attendanceForFilter.filter((a) => a.status === 'late').length;
    const marked = attendanceForFilter.length;
    const presentPct = marked > 0 ? Math.round(((present + late) / marked) * 100) : null;

    // Merge the (already-bounded, most-recent-8-each) activity sources into
    // one feed, most recent first.
    const activity = [
      ...data.recentAdmissions.map((a) => ({
        id: `adm-${a.id}`, type: 'admission', time: a.submittedAt || 0,
        text: `${a.name || 'An applicant'} applied for admission`,
      })),
      ...data.recentAnnouncements.map((a) => ({
        id: `ann-${a.id}`, type: 'announcement', time: a.createdAt || 0,
        text: `Announcement posted: "${a.title}"`,
      })),
      ...data.recentCertificates.map((c) => ({
        id: `cert-${c.id}`, type: 'certificate', time: c.issuedAt || 0,
        text: `${c.type ? c.type.charAt(0).toUpperCase() + c.type.slice(1) : 'A'} certificate issued (${c.certificateNumber})`,
      })),
      ...data.recentPayments.map((p) => ({
        id: `pay-${p.id}`, type: 'payment', time: p.createdAt || 0,
        text: `Payment of ₹${(Number(p.amount) || 0).toLocaleString()} recorded${p.feeType ? ` (${p.feeType})` : ''}`,
      })),
      ...data.recentInquiries.map((i) => ({
        id: `inq-${i.id}`, type: 'inquiry', time: i.createdAt || 0,
        text: `${i.studentName || 'Someone'} submitted an admission inquiry on the website`,
      })),
    ]
      .filter((item) => item.time >= since)
      .sort((a, b) => b.time - a.time)
      .slice(0, 8);

    return {
      totalStudents: data.students.length,
      totalTeachers: data.teachersCount,
      pendingAdmissions: data.pendingAdmissionsCount,
      newInquiriesCount: data.recentInquiries.filter((i) => (i.status || 'new') === 'new').length,
      studentsByClass,
      maxClassCount,
      present, absent, late, marked, presentPct,
      activity,
    };
  }, [data, range, classFilter]);

  if (loading) return <Loader label="Loading dashboard..." />;

  if (loadError) {
    return (
      <div className="card">
        <p className="muted">{loadError}</p>
      </div>
    );
  }

  const cards = [
    { label: 'Total Students', value: computed?.totalStudents ?? '—', icon: StudentsIcon },
    { label: 'Total Teachers', value: computed?.totalTeachers ?? '—', icon: TeachersIcon },
    { label: 'Pending Admissions', value: computed?.pendingAdmissions ?? '—', icon: AdmissionsIcon },
    {
      label: `Fee Collected (${RANGE_OPTIONS.find((r) => r.value === range)?.label || 'range'})`,
      value: !feeLoading && feeCollected !== null ? `₹${feeCollected.toLocaleString()}` : '—',
      icon: FeesIcon,
    },
  ];

  const ACTIVITY_ICON = {
    admission: AdmissionsIcon,
    announcement: AnnouncementsIcon,
    certificate: CertificatesIcon,
    payment: FeesIcon,
    inquiry: MailIcon,
  };

  return (
    <div>
      <div className="section-title"><DashboardIcon size={20} /> Overview</div>

      {computed.newInquiriesCount > 0 && (
        <div className="card" style={{ borderColor: 'rgba(124, 108, 255, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="icon-wrap"><MailIcon size={18} /></div>
            <div>
              <div style={{ fontWeight: 700 }}>
                {computed.newInquiriesCount} new admission {computed.newInquiriesCount === 1 ? 'inquiry' : 'inquiries'} from the website
              </div>
              <div className="muted" style={{ fontSize: 13 }}>Submitted through the public /admission page — review and follow up.</div>
            </div>
          </div>
          <Link to="/owner/admissions" className="btn secondary sm">Review Inquiries</Link>
        </div>
      )}

      <FilterBar
        heading="Filter dashboard"
        fields={[
          {
            key: 'range', type: 'select', label: 'Date range', value: range, onChange: setRange,
            options: RANGE_OPTIONS,
          },
          {
            key: 'class', type: 'select', label: "Today's attendance — class", value: classFilter, onChange: setClassFilter,
            options: [{ value: '', label: 'All classes' }, ...(data?.classes || []).map((c) => ({ value: c.id, label: c.name }))],
          },
        ]}
        onClear={() => { setRange('month'); setClassFilter(''); }}
      />

      <div className="grid grid-4">
        {cards.map((c) => (
          <div className="card stat-card" key={c.label}>
            <div className="icon-wrap"><c.icon size={20} /></div>
            <div>
              <div className="value">{c.value}</div>
              <div className="label">{c.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3><ClipboardCheckIcon size={17} /> Today's attendance{classFilter ? ` — ${data.classes.find((c) => c.id === classFilter)?.name || ''}` : ''}</h3>
          {computed.marked === 0 ? (
            <p className="muted">No attendance marked yet today{classFilter ? ' for this class' : ''}.</p>
          ) : (
            <>
              <div className="grid grid-3" style={{ marginBottom: 4 }}>
                <div><div className="value" style={{ fontSize: 22, color: 'var(--success)' }}>{computed.present}</div><div className="label">Present</div></div>
                <div><div className="value" style={{ fontSize: 22, color: 'var(--warning)' }}>{computed.late}</div><div className="label">Late</div></div>
                <div><div className="value" style={{ fontSize: 22, color: 'var(--danger)' }}>{computed.absent}</div><div className="label">Absent</div></div>
              </div>
              <p className="muted" style={{ marginBottom: 0 }}>
                {computed.presentPct}% attendance across {computed.marked} student{computed.marked === 1 ? '' : 's'} marked so far.
                {' '}<Link to="/owner/attendance" className="muted"><u>View full attendance &rarr;</u></Link>
              </p>
            </>
          )}
        </div>

        <div className="card">
          <h3><PieChartIcon size={17} /> Students by class</h3>
          {computed.studentsByClass.length === 0 && <p className="muted">No classes set up yet.</p>}
          {computed.studentsByClass.slice(0, 8).map((c) => (
            <div className="mini-bar-row" key={c.id}>
              <span className="mini-bar-label">{c.name}</span>
              <div className="mini-bar-track"><div className="mini-bar-fill" style={{ width: `${(c.count / computed.maxClassCount) * 100}%` }} /></div>
              <span className="mini-bar-value">{c.count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3><ActivityIcon size={17} /> Recent activity ({RANGE_OPTIONS.find((r) => r.value === range)?.label.toLowerCase()})</h3>
        {computed.activity.length === 0 && <p className="muted">Nothing in this range yet.</p>}
        {computed.activity.map((item) => {
          const Icon = ACTIVITY_ICON[item.type] || SparkIcon;
          return (
            <div className="activity-item" key={item.id}>
              <div className="icon-wrap"><Icon size={15} /></div>
              <div style={{ flex: 1 }}>
                <div>{item.text}</div>
              </div>
              <div className="time">{item.time ? new Date(item.time).toLocaleString() : ''}</div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <h3><SparkIcon size={17} /> Quick actions</h3>
        <p className="muted">
          Use the sidebar to set up classes, manage admissions, fees, transport, results and
          certificates. Owner accounts can also create admin/teacher/student logins and change
          roles from Settings. New here? Open <b>"How to use this ERP"</b> in the sidebar for a full
          walkthrough.
        </p>
      </div>
    </div>
  );
}
