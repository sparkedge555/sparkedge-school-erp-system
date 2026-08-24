import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CertificateService } from '../../services/certificateService';
import { StudentService } from '../../services/studentService';
import { ClassService } from '../../services/classService';
import { Api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTeacherProfile } from '../../hooks/useTeacherProfile';
import { filterClassesForTeacher } from '../../utils/teacherScope';
import { downloadCertificate } from '../../utils/certificate';
import StudentPicker from '../../components/StudentPicker';
import Loader from '../../components/Loader';
import DownloadButtons from '../../components/DownloadButtons';
import { CertificatesIcon, PlusIcon, LockIcon } from '../../components/icons/Icons';

/**
 * Only reachable/useful for a teacher the owner has granted the "Issue
 * certificates" permission to (Owner > Staff Permissions) — off by default
 * for the teacher role. Scoped to the teacher's own assigned classes: they
 * can issue a certificate for, and see certificates already issued to,
 * students in classes they actually teach — not the whole school.
 */
export default function Certificates() {
  const { hasPermission } = useAuth();
  const teacherProfile = useTeacherProfile();
  const allowed = hasPermission('ISSUE_CERTIFICATES');

  const [certs, setCerts] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ studentId: '', type: 'bonafide', remarks: '' });
  const [issuing, setIssuing] = useState(false);

  const load = async () => {
    setLoading(true);
    const [c, s, cl] = await Promise.all([
      CertificateService.all().catch(() => []),
      StudentService.list().catch(() => []),
      ClassService.list().catch(() => []),
    ]);
    const myClasses = filterClassesForTeacher(cl, teacherProfile);
    const myClassIds = new Set(myClasses.map((x) => x.id));
    const myStudents = s.filter((st) => myClassIds.has(st.classId));
    const myStudentIds = new Set(myStudents.map((st) => st.id));

    setCerts(c.filter((cert) => myStudentIds.has(cert.studentId)));
    setStudents(myStudents);
    setClasses(myClasses);
    setLoading(false);
  };
  useEffect(() => { if (allowed) load(); else setLoading(false); }, [allowed, teacherProfile]);

  const handleIssue = async (e) => {
    e.preventDefault();
    if (!form.studentId) { toast.error('Pick a student first'); return; }
    setIssuing(true);
    try {
      const res = await Api.issueCertificate(form);
      CertificateService.invalidateCache();
      toast.success(`Certificate issued — ${res.certificateNumber}`);
      setForm({ studentId: '', type: 'bonafide', remarks: '' });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIssuing(false);
    }
  };

  const handleDownload = (cert, colorMode) => {
    const student = students.find((s) => s.id === cert.studentId);
    const cls = classes.find((c) => c.id === student?.classId);
    return downloadCertificate({ student, certificate: cert, className: cls?.name, colorMode });
  };

  if (!allowed) {
    return (
      <div className="card">
        <h3><LockIcon size={17} /> Certificates</h3>
        <p className="muted">
          You don't currently have permission to issue certificates. Ask the owner to grant
          "Issue certificates" for your account from Staff Permissions.
        </p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading certificates..." />;

  return (
    <div>
      <div className="section-title"><CertificatesIcon size={20} /> Certificates</div>
      <div className="card">
        <p className="muted" style={{ marginTop: 0 }}>
          Scoped to students in your own classes. Need to issue one for a student outside your
          classes, or delete a certificate? Ask the owner/admin.
        </p>
        <h3><PlusIcon size={17} /> Issue a certificate</h3>
        {students.length === 0 ? (
          <p className="muted">No students in your assigned classes yet.</p>
        ) : (
          <form onSubmit={handleIssue}>
            <div className="grid grid-3">
              <div className="form-group">
                <label>Student</label>
                <StudentPicker
                  students={students}
                  classes={classes}
                  value={form.studentId}
                  onChange={(studentId) => setForm({ ...form, studentId })}
                />
              </div>
              <div className="form-group">
                <label>Type</label>
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="bonafide">Bonafide</option>
                  <option value="transfer">Transfer Certificate</option>
                  <option value="character">Character Certificate</option>
                  <option value="achievement">Achievement</option>
                </select>
              </div>
              <div className="form-group"><label>Remarks</label><input value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></div>
            </div>
            <button className="btn" disabled={issuing}>{issuing ? 'Issuing...' : 'Issue Certificate'}</button>
          </form>
        )}
      </div>

      <div className="card">
        <h3><CertificatesIcon size={17} /> Certificates you can see</h3>
        {certs.length === 0 && <p className="muted">No certificates issued yet for students in your classes.</p>}
        {certs.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Certificate No.</th><th>Student</th><th>Type</th><th>Issued</th><th style={{ textAlign: 'right' }}>Download</th></tr></thead>
              <tbody>
                {certs.map((c) => (
                  <tr key={c.id}>
                    <td>{c.certificateNumber}</td>
                    <td>{students.find((s) => s.id === c.studentId)?.name || c.studentId}</td>
                    <td style={{ textTransform: 'capitalize' }}>{c.type}</td>
                    <td>{new Date(c.issuedAt).toLocaleDateString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <DownloadButtons label="Certificate" onDownload={(mode) => handleDownload(c, mode)} />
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
