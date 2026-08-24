import React, { useEffect, useState } from 'react';
import { CertificateService } from '../../services/certificateService';
import { StudentService } from '../../services/studentService';
import { ClassService } from '../../services/classService';
import { useAuth } from '../../context/AuthContext';
import { downloadCertificate } from '../../utils/certificate';
import Loader from '../../components/Loader';
import DownloadButtons from '../../components/DownloadButtons';
import { CertificatesIcon, LockIcon } from '../../components/icons/Icons';

export default function StudentCertificates() {
  const { currentUser, profile } = useAuth();
  const [certs, setCerts] = useState([]);
  const [studentRecord, setStudentRecord] = useState(null);
  const [className, setClassName] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    async function load() {
      setLoadError('');
      try {
        const [myCerts, myRecord] = await Promise.all([
          CertificateService.forStudent(currentUser.uid),
          StudentService.get(currentUser.uid).catch(() => null),
        ]);
        setCerts(myCerts);
        setStudentRecord(myRecord);
        if (myRecord?.classId) {
          const classes = await ClassService.list();
          setClassName(classes.find((c) => c.id === myRecord.classId)?.name || '');
        }
      } catch (err) {
        // Most likely cause: the certificates/{studentId + issuedAt} composite
        // Firestore index hasn't been deployed yet (see firestore.indexes.json)
        // — without it this query fails instead of just returning nothing, so
        // surface that clearly instead of spinning forever.
        setLoadError(err.message || 'Could not load your certificates.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [currentUser.uid]);

  const handleDownload = (cert, colorMode) => downloadCertificate({
    student: studentRecord || { name: profile?.name, id: currentUser.uid },
    certificate: cert,
    className,
    colorMode,
  });

  if (loading) return <Loader label="Loading your certificates..." />;

  return (
    <div>
      <div className="section-title"><CertificatesIcon size={20} /> My Certificates</div>

      {loadError && (
        <div className="card" style={{ borderColor: 'var(--danger, #ff6b6b)' }}>
          <p className="muted">Couldn't load your certificates: {loadError}</p>
        </div>
      )}

      {!loadError && certs.length === 0 && (
        <div className="card">
          <div className="empty-state">
            <LockIcon size={30} />
            <p>No certificates issued yet. Certificates issued by your school (e.g. Bonafide, Transfer, Character) will appear here.</p>
          </div>
        </div>
      )}

      <div className="grid grid-2">
        {certs.map((c) => (
          <div className="card" key={c.id}>
            <div className="card-header">
              <h4><CertificatesIcon size={16} /> {c.type?.charAt(0).toUpperCase() + c.type?.slice(1)} Certificate</h4>
            </div>
            <p className="faint">Certificate No: {c.certificateNumber}</p>
            <p className="faint">Issued: {new Date(c.issuedAt).toLocaleDateString()}</p>
            {c.remarks && <p className="muted" style={{ marginTop: 6 }}>{c.remarks}</p>}
            <div style={{ marginTop: 10 }}>
              <DownloadButtons label="Certificate" onDownload={(mode) => handleDownload(c, mode)} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
