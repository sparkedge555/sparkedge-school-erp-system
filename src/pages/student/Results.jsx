import React, { useEffect, useState } from 'react';
import { ResultService } from '../../services/resultService';
import { ClassService } from '../../services/classService';
import { StudentService } from '../../services/studentService';
import { useAuth } from '../../context/AuthContext';
import { downloadMarksheet } from '../../utils/marksheet';
import { groupResultsByExam, formatResultDate } from '../../utils/resultMerge';
import Loader from '../../components/Loader';
import DownloadButtons from '../../components/DownloadButtons';
import { ResultsIcon, LockIcon, CheckCircleIcon } from '../../components/icons/Icons';

export default function StudentResults() {
  const { currentUser, profile } = useAuth();
  const [results, setResults] = useState([]);
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [studentRecord, setStudentRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [published, allExams, allClasses, myRecord] = await Promise.all([
        ResultService.publishedResultsForStudent(currentUser.uid),
        ResultService.listExams(),
        ClassService.list(),
        StudentService.get ? StudentService.get(currentUser.uid).catch(() => null) : Promise.resolve(null),
      ]);
      setResults(published);
      setExams(allExams);
      setClasses(allClasses);
      setStudentRecord(myRecord);
    } catch (err) {
      // Previously any failure here (e.g. a permission error from Firestore
      // rules on the results query) left the page stuck on the loading
      // spinner forever since nothing ever called setLoading(false).
      setLoadError(err.message || 'Could not load your results.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [currentUser.uid]);

  const handleDownload = (merged, colorMode) => {
    const exam = exams.find((e) => e.id === merged.examId);
    const cls = classes.find((c) => c.id === merged.classId);
    return downloadMarksheet({
      student: studentRecord || { name: profile?.name, id: currentUser.uid },
      exam,
      result: merged,
      className: cls?.name,
      colorMode,
    });
  };

  // One card per exam: every published subject for that exam is merged into
  // a single result here, however many separate publish actions it took to
  // get there — see utils/resultMerge.js.
  const mergedResults = groupResultsByExam(results);

  if (loading) return <Loader label="Loading your results..." />;

  return (
    <div>
      <div className="section-title"><ResultsIcon size={20} /> Results &amp; Marksheet</div>

      {loadError && (
        <div className="card" style={{ borderColor: 'var(--danger, #ff6b6b)' }}>
          <p className="muted">Couldn't load your results: {loadError}</p>
          <button className="btn" style={{ marginTop: 10 }} onClick={load}>Retry</button>
        </div>
      )}

      {!loadError && results.length === 0 && (
        <div className="card">
          <div className="empty-state">
            <LockIcon size={30} />
            <p>No published results yet. Once your teacher/school publishes an exam result, it will appear here.</p>
          </div>
        </div>
      )}

      <div className="grid grid-2">
        {mergedResults.map((r) => {
          const exam = exams.find((e) => e.id === r.examId);
          const cls = classes.find((c) => c.id === r.classId);
          const total = r.subjects.reduce((sum, s) => sum + (Number(s.marks) || 0), 0);
          const max = r.subjects.reduce((sum, s) => sum + (Number(s.maxMarks) || 0), 0);
          const pct = max ? ((total / max) * 100).toFixed(1) : '0.0';
          const resultDate = formatResultDate(r.publishedAt) || exam?.date;
          return (
            <div className="card" key={`${r.studentId}_${r.examId}`}>
              <div className="card-header">
                <h4><ResultsIcon size={16} /> {exam?.name || 'Exam'}</h4>
                <span className="badge success"><CheckCircleIcon size={12} /> Published</span>
              </div>
              <p className="faint">{cls?.name} {resultDate ? `· Result Date: ${resultDate}` : ''}</p>
              <table>
                <thead><tr><th>Subject</th><th>Marks</th></tr></thead>
                <tbody>
                  {r.subjects.map((s, i) => <tr key={i}><td>{s.name}</td><td>{s.marks} / {s.maxMarks}</td></tr>)}
                </tbody>
              </table>
              <p style={{ marginTop: 10 }}><b>Total:</b> {total} / {max} &nbsp; · &nbsp; <b>{pct}%</b></p>
              <DownloadButtons label="Marksheet" onDownload={(mode) => handleDownload(r, mode)} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
