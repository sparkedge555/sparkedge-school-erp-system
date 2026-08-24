import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CertificateService } from '../../services/certificateService';
import { StudentService } from '../../services/studentService';
import { ClassService } from '../../services/classService';
import { Api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { downloadCertificate } from '../../utils/certificate';
import StudentPicker from '../../components/StudentPicker';
import Loader from '../../components/Loader';
import DownloadButtons from '../../components/DownloadButtons';
import { CertificatesIcon, PlusIcon, TrashIcon } from '../../components/icons/Icons';

export default function Certificates() {
  const { role, hasPermission } = useAuth();
  const isOwner = role === 'owner'; // delete is owner-only — not admin, not teacher
  const allowed = hasPermission('ISSUE_CERTIFICATES');
  const [certs, setCerts] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ studentId: '', type: 'bonafide', remarks: '' });
  const [issuing, setIssuing] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  const load = async () => {
    setLoading(true);
    const [c, s, cl] = await Promise.all([CertificateService.all(), StudentService.list(), ClassService.list()]);
    setCerts(c); setStudents(s); setClasses(cl);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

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

  // Owner-only (gated by `isOwner` on the button itself, and also enforced
  // server-side by firestore.rules — admins can issue certificates but not
  // delete them). This removes the certificate everywhere, including the
  // student's own "My Certificates" portal, so it needs a real warning
  // rather than a plain OK/Cancel confirm.
  const handleRemove = async (cert) => {
    const studentName = students.find((s) => s.id === cert.studentId)?.name || 'this student';
    const ok = confirm(
      `Permanently delete this ${cert.type} certificate (${cert.certificateNumber}) issued to ${studentName}?\n\n` +
      `It will immediately disappear from their student portal too, and any copy already downloaded will no ` +
      `longer be verifiable against your records. This cannot be undone.`
    );
    if (!ok) return;
    setRemovingId(cert.id);
    try {
      await CertificateService.remove(cert.id);
      toast.success('Certificate deleted');
      setCerts((prev) => prev.filter((c) => c.id !== cert.id));
    } catch (err) {
      toast.error(err.message || 'Could not delete this certificate');
    } finally {
      setRemovingId(null);
    }
  };

  if (!allowed) {
    return (
      <div className="card">
        <h3><CertificatesIcon size={17} /> Certificates</h3>
        <p className="muted">You don't have permission to issue certificates. Ask the owner to grant this from Staff Permissions.</p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading certificates..." />;

  return (
    <div>
      <div className="section-title"><CertificatesIcon size={20} /> Certificates</div>
      <div className="card">
        <h3><PlusIcon size={17} /> Issue a certificate</h3>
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
      </div>

      <div className="card">
        <h3><CertificatesIcon size={17} /> Issued certificates</h3>
        <p className="muted" style={{ marginBottom: 10 }}>Each certificate is A4 size and carries the SparkEdge logo — downloadable in full colour or black &amp; white.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Certificate No.</th><th>Student</th><th>Type</th><th>Issued</th><th style={{ textAlign: 'right' }}>Download</th>{isOwner && <th style={{ textAlign: 'right' }}>Delete</th>}</tr></thead>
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
                  {isOwner && (
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="icon-btn danger"
                        onClick={() => handleRemove(c)}
                        disabled={removingId === c.id}
                        title="Permanently delete this certificate"
                      >
                        <TrashIcon size={15} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
