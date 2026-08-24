import React, { useEffect, useState } from 'react';
import { ResultService } from '../../services/resultService';
import { ClassService } from '../../services/classService';
import { useAuth } from '../../context/AuthContext';
import { useTeacherProfile } from '../../hooks/useTeacherProfile';
import { filterClassesForTeacher } from '../../utils/teacherScope';
import Loader from '../../components/Loader';
import ResultsEntryPanel from '../../components/ResultsEntryPanel';
import { LockIcon } from '../../components/icons/Icons';

export default function EnterResults() {
  const { hasPermission } = useAuth();
  const profile = useTeacherProfile();
  const allowed = hasPermission('ENTER_RESULTS');
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    if (!allowed) { setLoading(false); return; }
    setLoading(true);
    setLoadError(null);
    Promise.all([ResultService.listExams(), ClassService.list()])
      .then(([e, c]) => { setExams(e); setClasses(filterClassesForTeacher(c, profile)); })
      .catch((err) => setLoadError(err.message || 'Could not load results.'))
      .finally(() => setLoading(false));
  }, [profile, allowed]);

  if (!allowed) {
    return (
      <div className="card">
        <h3><LockIcon size={17} /> Results &amp; Marksheets</h3>
        <p className="muted">
          You don't currently have permission to enter results. Ask the owner to grant "Enter exam
          marks" for your account from Staff Permissions.
        </p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading..." />;

  if (loadError) {
    return (
      <div className="card">
        <p className="muted">{loadError}</p>
      </div>
    );
  }

  if (classes.length === 0) {
    return (
      <div className="card">
        <p className="muted">
          You haven't been assigned to any classes yet — ask the owner/admin to assign classes to
          your account from the Teachers page before entering results.
        </p>
      </div>
    );
  }

  return <ResultsEntryPanel exams={exams} classes={classes} />;
}
