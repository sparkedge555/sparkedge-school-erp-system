import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { collection, getDocs, doc, updateDoc, query, orderBy } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { Api } from '../../services/api';
import { ClassService } from '../../services/classService';
import { StudentService } from '../../services/studentService';
import { cached, invalidate } from '../../services/queryCache';
import { AdmissionInquiryService } from '../../services/admissionInquiryService';
import Loader from '../../components/Loader';
import { AdmissionsIcon, ClipboardCheckIcon, CheckCircleIcon, StudentsIcon, MailIcon, TrashIcon } from '../../components/icons/Icons';

const emptyForm = {
  name: '', email: '', password: '', dob: '', guardianName: '', guardianPhone: '', classId: '', section: '',
};

export default function Admissions() {
  const { hasPermission } = useAuth();
  const allowed = hasPermission('MANAGE_ADMISSIONS');
  const [applications, setApplications] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [classes, setClasses] = useState([]);
  const [recentStudents, setRecentStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [lastAdmitted, setLastAdmitted] = useState(null); // { name, admissionNumber, className }

  const load = async () => {
    setLoading(true);
    const [appsSnap, classList, students, inquiryRows] = await Promise.all([
      cached('admissions:list', () => getDocs(query(collection(db, 'admissions'), orderBy('submittedAt', 'desc')))),
      ClassService.list(),
      StudentService.list(),
      AdmissionInquiryService.list().catch(() => []),
    ]);
    setApplications(appsSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    setClasses(classList);
    setRecentStudents(students.slice(0, 8));
    setInquiries(inquiryRows);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({
      ...f,
      [name]: value,
      // Changing the class invalidates any previously-picked section.
      ...(name === 'classId' ? { section: '' } : {}),
    }));
  };

  const selectedClass = classes.find((c) => c.id === form.classId);
  const sectionOptions = selectedClass?.sections || [];

  const handleAdmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await Api.admitStudent(form);
      StudentService.invalidateCache();
      setLastAdmitted({
        name: form.name,
        admissionNumber: res.admissionNumber,
        className: selectedClass?.name,
        section: form.section || null,
      });
      toast.success(`Student admitted — ${res.admissionNumber}`);
      setForm(emptyForm);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const markReviewed = async (appId, status) => {
    await updateDoc(doc(db, 'admissions', appId), { status });
    invalidate('admissions');
    load();
  };

  const setInquiryStatus = async (id, status) => {
    try {
      await AdmissionInquiryService.setStatus(id, status);
      setInquiries((rows) => rows.map((r) => (r.id === id ? { ...r, status } : r)));
    } catch (err) {
      toast.error(err.message || 'Could not update this inquiry');
    }
  };

  const dismissInquiry = async (id) => {
    try {
      await AdmissionInquiryService.remove(id);
      setInquiries((rows) => rows.filter((r) => r.id !== id));
    } catch (err) {
      toast.error(err.message || 'Could not remove this inquiry');
    }
  };

  if (!allowed) {
    return (
      <div className="card">
        <h3><AdmissionsIcon size={17} /> Admissions</h3>
        <p className="muted">You don't have permission to manage admissions. Ask the owner to grant this from Staff Permissions.</p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading admissions..." />;

  return (
    <div>
      <div className="section-title"><AdmissionsIcon size={20} /> Admissions</div>

      {lastAdmitted && (
        <div className="card" style={{ borderColor: 'rgba(45, 212, 167, 0.4)' }}>
          <h3><CheckCircleIcon size={17} /> Admission successful</h3>
          <p className="muted">
            <b>{lastAdmitted.name}</b> was admitted to <b>{lastAdmitted.className}</b>
            {lastAdmitted.section ? <> (Section {lastAdmitted.section})</> : null}.
          </p>
          <p style={{ marginTop: 6 }}>
            Admission Number: <span className="badge primary" style={{ fontSize: 13 }}>{lastAdmitted.admissionNumber}</span>
          </p>
        </div>
      )}

      <div className="card" style={inquiries.some((i) => (i.status || 'new') === 'new') ? { borderColor: 'rgba(124, 108, 255, 0.5)' } : undefined}>
        <h3>
          <MailIcon size={17} /> Website admission inquiries
          {inquiries.filter((i) => (i.status || 'new') === 'new').length > 0 && (
            <span className="badge primary" style={{ marginLeft: 8, fontSize: 12 }}>
              {inquiries.filter((i) => (i.status || 'new') === 'new').length} new
            </span>
          )}
        </h3>
        <p className="muted">Submitted through the public website's "Admission" page — no login needed to send one in.</p>
        {inquiries.length === 0 ? (
          <p className="muted">No inquiries from the website yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Student</th><th>Guardian</th><th>Phone</th><th>Class</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {inquiries.map((i) => (
                  <tr key={i.id}>
                    <td>{i.studentName}</td>
                    <td>{i.guardianName}{i.email ? <><br /><span className="faint">{i.email}</span></> : null}</td>
                    <td>{i.phone}</td>
                    <td>{i.classApplying || '—'}</td>
                    <td>
                      <span className={`badge ${i.status === 'converted' ? 'success' : i.status === 'dismissed' ? 'danger' : i.status === 'contacted' ? 'warning' : 'primary'}`}>
                        {i.status || 'new'}
                      </span>
                    </td>
                    <td>
                      {(i.status || 'new') === 'new' && (
                        <button className="btn secondary sm" onClick={() => setInquiryStatus(i.id, 'contacted')}>Mark Contacted</button>
                      )}{' '}
                      {i.status !== 'converted' && (
                        <button className="btn success sm" onClick={() => setInquiryStatus(i.id, 'converted')}>Converted</button>
                      )}{' '}
                      <button className="icon-btn danger sm" title="Dismiss" onClick={() => dismissInquiry(i.id)}><TrashIcon size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3><AdmissionsIcon size={17} /> Directly admit a new student</h3>
        <p className="muted">Creates the student's login account and profile in one step.</p>
        <form onSubmit={handleAdmit}>
          <div className="grid grid-2">
            <div className="form-group">
              <label>Full name</label>
              <input name="name" value={form.name} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Email (used for login)</label>
              <input type="email" name="email" value={form.email} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Temporary password</label>
              <input type="text" name="password" value={form.password} onChange={handleChange} required minLength={6} />
            </div>
            <div className="form-group">
              <label>Date of birth</label>
              <input type="date" name="dob" value={form.dob} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>Guardian name</label>
              <input name="guardianName" value={form.guardianName} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>Guardian phone</label>
              <input name="guardianPhone" value={form.guardianPhone} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label>Class</label>
              <select name="classId" value={form.classId} onChange={handleChange} required>
                <option value="">Select class</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Section <span className="faint">(optional)</span></label>
              <select
                name="section"
                value={form.section}
                onChange={handleChange}
                disabled={!form.classId || sectionOptions.length === 0}
              >
                <option value="">
                  {!form.classId ? 'Select a class first' : sectionOptions.length === 0 ? 'No sections set for this class' : 'No specific section'}
                </option>
                {sectionOptions.map((s) => <option key={s} value={s}>Section {s}</option>)}
              </select>
            </div>
          </div>
          <p className="faint" style={{ marginBottom: 12 }}>
            An admission number (e.g. <code>ADM-12345678</code>) is generated automatically once you submit —
            it will be shown here and saved on the student's profile.
          </p>
          <button className="btn" disabled={submitting}>{submitting ? 'Admitting...' : 'Admit Student'}</button>
        </form>
      </div>

      <div className="card">
        <h3><StudentsIcon size={17} /> Recently admitted students</h3>
        {recentStudents.length === 0 && <p className="muted">No students admitted yet.</p>}
        {recentStudents.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Admission No.</th><th>Name</th><th>Class</th><th>Section</th></tr></thead>
              <tbody>
                {recentStudents.map((s) => (
                  <tr key={s.id}>
                    <td>{s.admissionNumber}</td>
                    <td>{s.name}</td>
                    <td>{classes.find((c) => c.id === s.classId)?.name || s.classId}</td>
                    <td>{s.section || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3><ClipboardCheckIcon size={17} /> Online admission applications</h3>
        {applications.length === 0 && <p className="muted">No applications submitted yet.</p>}
        {applications.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Class applied</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {applications.map((a) => (
                  <tr key={a.id}>
                    <td>{a.name}</td>
                    <td>{a.email}</td>
                    <td>{a.classApplied}</td>
                    <td><span className={`badge ${a.status === 'approved' ? 'success' : a.status === 'rejected' ? 'danger' : 'warning'}`}>{a.status || 'pending'}</span></td>
                    <td>
                      <button className="btn secondary sm" onClick={() => markReviewed(a.id, 'approved')}>Approve</button>{' '}
                      <button className="btn danger sm" onClick={() => markReviewed(a.id, 'rejected')}>Reject</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
