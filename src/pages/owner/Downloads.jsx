import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ClassService } from '../../services/classService';
import { ResultService } from '../../services/resultService';
import { Api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { downloadMarksheet } from '../../utils/marksheet';
import { downloadCertificate } from '../../utils/certificate';
import { downloadCSV } from '../../utils/csv';
import Loader from '../../components/Loader';
import DownloadButtons from '../../components/DownloadButtons';
import StudentPicker from '../../components/StudentPicker';
import { FolderDownloadIcon, StudentsIcon, ResultsIcon, CertificatesIcon } from '../../components/icons/Icons';

export default function Downloads() {
  const { hasPermission } = useAuth();
  const allowed = hasPermission('DOWNLOAD_REPORTS');

  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [exams, setExams] = useState([]);

  // ---- All students list ----
  const [studentFrom, setStudentFrom] = useState('');
  const [studentTo, setStudentTo] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('');

  // ---- Class + exam results ----
  const [resultExamId, setResultExamId] = useState('');
  const [resultClassId, setResultClassId] = useState('');
  const [resultSection, setResultSection] = useState('');
  const [resultsBusy, setResultsBusy] = useState(false);

  // ---- All results (every exam) ----
  const [allResultsFrom, setAllResultsFrom] = useState('');
  const [allResultsTo, setAllResultsTo] = useState('');
  const [allResultsBusy, setAllResultsBusy] = useState(false);

  // ---- Individual student marksheet / certificate ----
  const [pickStudentId, setPickStudentId] = useState('');
  const [pickExamId, setPickExamId] = useState('');
  const [pickCertId, setPickCertId] = useState('');
  const [studentCerts, setStudentCerts] = useState([]);
  const [studentResults, setStudentResults] = useState([]);
  const [pickLoading, setPickLoading] = useState(false);

  const resultClass = classes.find((c) => c.id === resultClassId);
  const resultSectionOptions = resultClass?.sections || [];

  // Every fetch below (students, class results, all results, one student's
  // certificates/results) goes through Api.downloadReport — the
  // download-report Netlify function — instead of reading Firestore
  // directly, so this page's DOWNLOAD_REPORTS check is enforced server-side
  // too, not just by hiding the page (see download-report.js for details).
  useEffect(() => {
    if (!allowed) { setLoading(false); return; }
    Promise.all([Api.downloadReport({ type: 'students' }), ClassService.list(), ResultService.listExams()])
      .then(([sRes, c, e]) => { setStudents(sRes.students); setClasses(c); setExams(e); })
      .catch((err) => toast.error(err.message || 'Could not load report data.'))
      .finally(() => setLoading(false));
  }, [allowed]);

  useEffect(() => {
    if (!pickStudentId) { setStudentCerts([]); setStudentResults([]); return; }
    setPickLoading(true);
    Promise.all([
      Api.downloadReport({ type: 'studentCertificates', params: { studentId: pickStudentId } }),
      Api.downloadReport({ type: 'studentResults', params: { studentId: pickStudentId } }),
    ]).then(([certRes, resultRes]) => {
      setStudentCerts(certRes.certificates);
      setStudentResults(resultRes.results);
    }).catch((err) => {
      toast.error(err.message || 'Could not load this student\'s certificates/results.');
    }).finally(() => setPickLoading(false));
  }, [pickStudentId]);

  // ---------------- All students CSV ----------------
  const handleDownloadStudents = () => {
    let rows = students;
    if (studentClassFilter) rows = rows.filter((s) => s.classId === studentClassFilter);
    if (studentFrom) rows = rows.filter((s) => !s.admittedAt || s.admittedAt >= new Date(studentFrom).getTime());
    if (studentTo) rows = rows.filter((s) => !s.admittedAt || s.admittedAt <= new Date(studentTo).getTime() + 86400000 - 1);

    if (rows.length === 0) { toast.error('No students match those filters'); return; }

    const headers = ['Admission No.', 'Name', 'Class', 'Section', 'Email', 'Guardian Name', 'Guardian Phone', 'DOB', 'Admitted On', 'Status'];
    const data = rows.map((s) => [
      s.admissionNumber || '',
      s.name || '',
      classes.find((c) => c.id === s.classId)?.name || s.classId || '',
      s.section || '',
      s.email || '',
      s.guardianName || '',
      s.guardianPhone || '',
      s.dob || '',
      s.admittedAt ? new Date(s.admittedAt).toLocaleDateString() : '',
      s.status || '',
    ]);
    downloadCSV(`students-${Date.now()}.csv`, headers, data);
    toast.success(`Downloaded ${rows.length} student record(s)`);
  };

  // ---------------- One class + exam results CSV ----------------
  const handleDownloadClassResults = async () => {
    if (!resultExamId || !resultClassId) { toast.error('Select an exam and a class first'); return; }
    setResultsBusy(true);
    try {
      const { results } = await Api.downloadReport({ type: 'classResults', params: { examId: resultExamId, classId: resultClassId } });
      const roster = resultSection
        ? students.filter((s) => s.classId === resultClassId && s.section === resultSection)
        : students.filter((s) => s.classId === resultClassId);
      const rosterMap = Object.fromEntries(roster.map((s) => [s.id, s]));
      const relevant = resultSection ? results.filter((r) => rosterMap[r.studentId]) : results;
      if (relevant.length === 0) { toast.error('No results found for that selection'); return; }

      const exam = exams.find((e) => e.id === resultExamId);
      const className = classes.find((c) => c.id === resultClassId)?.name || resultClassId;
      // Union of every subject name that appears, so every row has the same columns.
      const subjectNames = [...new Set(relevant.flatMap((r) => (r.subjects || []).map((s) => s.name)))];
      const headers = ['Admission No.', 'Student', 'Section', ...subjectNames.map((s) => `${s} (obtained/max)`), 'Total Obtained', 'Total Max', 'Percentage', 'Status'];
      const data = relevant.map((r) => {
        const student = rosterMap[r.studentId] || students.find((s) => s.id === r.studentId);
        const bySubject = Object.fromEntries((r.subjects || []).map((s) => [s.name, s]));
        let totalObtained = 0; let totalMax = 0;
        const subjectCells = subjectNames.map((name) => {
          const s = bySubject[name];
          if (!s) return '';
          totalObtained += Number(s.marks) || 0;
          totalMax += Number(s.maxMarks) || 0;
          return `${s.marks}/${s.maxMarks}`;
        });
        const pct = totalMax > 0 ? ((totalObtained / totalMax) * 100).toFixed(1) : '';
        return [
          student?.admissionNumber || '',
          student?.name || r.studentId,
          student?.section || '',
          ...subjectCells,
          totalObtained,
          totalMax,
          pct ? `${pct}%` : '',
          r.published ? 'Published' : 'Draft',
        ];
      });
      downloadCSV(`results-${(exam?.name || 'exam').replace(/\s+/g, '-')}-${className.replace(/\s+/g, '-')}-${Date.now()}.csv`, headers, data);
      toast.success(`Downloaded results for ${relevant.length} student(s)`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setResultsBusy(false);
    }
  };

  // ---------------- Every result, across every exam, in one CSV ----------------
  const handleDownloadAllResults = async () => {
    setAllResultsBusy(true);
    try {
      let relevantExams = exams;
      if (allResultsFrom) relevantExams = relevantExams.filter((e) => !e.date || e.date >= allResultsFrom);
      if (allResultsTo) relevantExams = relevantExams.filter((e) => !e.date || e.date <= allResultsTo);
      if (relevantExams.length === 0) { toast.error('No exams in that date range'); return; }

      const { results: allRows } = await Api.downloadReport({
        type: 'allResults',
        params: { examIds: relevantExams.map((e) => e.id) },
      });
      const perExam = relevantExams.map((e) => ({ exam: e, rs: allRows.filter((r) => r.examId === e.id) }));
      const headers = ['Exam', 'Exam Date', 'Class', 'Admission No.', 'Student', 'Subjects', 'Total Obtained', 'Total Max', 'Percentage', 'Status'];
      const data = [];
      perExam.forEach(({ exam, rs }) => {
        const className = classes.find((c) => c.id === exam.classId)?.name || exam.classId;
        rs.forEach((r) => {
          const student = students.find((s) => s.id === r.studentId);
          const totalObtained = (r.subjects || []).reduce((sum, s) => sum + (Number(s.marks) || 0), 0);
          const totalMax = (r.subjects || []).reduce((sum, s) => sum + (Number(s.maxMarks) || 0), 0);
          const pct = totalMax > 0 ? ((totalObtained / totalMax) * 100).toFixed(1) : '';
          data.push([
            exam.name || '',
            exam.date || '',
            className,
            student?.admissionNumber || '',
            student?.name || r.studentId,
            (r.subjects || []).map((s) => `${s.name}: ${s.marks}/${s.maxMarks}`).join('; '),
            totalObtained,
            totalMax,
            pct ? `${pct}%` : '',
            r.published ? 'Published' : 'Draft',
          ]);
        });
      });
      if (data.length === 0) { toast.error('No results entered for exams in that range'); return; }
      downloadCSV(`all-results-${Date.now()}.csv`, headers, data);
      toast.success(`Downloaded ${data.length} result row(s) across ${perExam.length} exam(s)`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAllResultsBusy(false);
    }
  };

  // ---------------- Single student marksheet/certificate ----------------
  const handleDownloadOneMarksheet = async (colorMode) => {
    const result = studentResults.find((r) => r.examId === pickExamId);
    if (!result) return;
    const student = students.find((s) => s.id === pickStudentId);
    const exam = exams.find((e) => e.id === pickExamId);
    const className = classes.find((c) => c.id === student?.classId)?.name;
    await downloadMarksheet({ student, exam, result, className, colorMode });
  };

  const handleDownloadOneCertificate = async (colorMode) => {
    const certificate = studentCerts.find((c) => c.id === pickCertId);
    if (!certificate) return;
    const student = students.find((s) => s.id === pickStudentId);
    const className = classes.find((c) => c.id === student?.classId)?.name;
    await downloadCertificate({ student, certificate, className, colorMode });
  };

  if (!allowed) {
    return (
      <div className="card">
        <h3><FolderDownloadIcon size={17} /> Downloads &amp; Reports</h3>
        <p className="muted">You don't have permission to download school-wide reports. Ask the owner to grant this from Staff Permissions.</p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading..." />;

  return (
    <div>
      <div className="section-title"><FolderDownloadIcon size={20} /> Downloads &amp; Reports</div>
      <div className="card">
        <p className="muted">
          Every report here is generated fresh from live data the moment you click download —
          nothing is pre-cached, so filters and date ranges always reflect the current records.
        </p>
      </div>

      {/* All students */}
      <div className="card">
        <h3><StudentsIcon size={17} /> Full student list</h3>
        <p className="muted">Every student's admission details, in one CSV file — optionally narrowed by class and/or admission date.</p>
        <div className="grid grid-3" style={{ maxWidth: 900 }}>
          <div className="form-group">
            <label>Class <span className="faint">(optional)</span></label>
            <select value={studentClassFilter} onChange={(e) => setStudentClassFilter(e.target.value)}>
              <option value="">All classes</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Admitted from <span className="faint">(optional)</span></label>
            <input type="date" value={studentFrom} onChange={(e) => setStudentFrom(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Admitted to <span className="faint">(optional)</span></label>
            <input type="date" value={studentTo} onChange={(e) => setStudentTo(e.target.value)} />
          </div>
        </div>
        <button className="btn" onClick={handleDownloadStudents}>
          <FolderDownloadIcon size={15} /> Download student list (CSV)
        </button>
      </div>

      {/* One class + exam */}
      <div className="card">
        <h3><ResultsIcon size={17} /> Results for one class &amp; exam</h3>
        <p className="muted">Pick a class (like "Class 6") and an exam — one click downloads every student's marks for it as a CSV.</p>
        <div className="grid grid-3" style={{ maxWidth: 900 }}>
          <div className="form-group">
            <label>Exam</label>
            <select value={resultExamId} onChange={(e) => setResultExamId(e.target.value)}>
              <option value="">Select exam</option>
              {exams.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Class</label>
            <select value={resultClassId} onChange={(e) => { setResultClassId(e.target.value); setResultSection(''); }}>
              <option value="">Select class</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Section <span className="faint">(optional)</span></label>
            <select
              value={resultSection}
              onChange={(e) => setResultSection(e.target.value)}
              disabled={!resultClassId || resultSectionOptions.length === 0}
            >
              <option value="">
                {!resultClassId ? 'Select a class first' : resultSectionOptions.length === 0 ? 'No sections for this class' : 'All sections'}
              </option>
              {resultSectionOptions.map((s) => <option key={s} value={s}>Section {s}</option>)}
            </select>
          </div>
        </div>
        <button className="btn" onClick={handleDownloadClassResults} disabled={resultsBusy}>
          <FolderDownloadIcon size={15} /> {resultsBusy ? 'Preparing...' : 'Download results (CSV)'}
        </button>
      </div>

      {/* All results, every exam */}
      <div className="card">
        <h3><ResultsIcon size={17} /> All exam results (every class, one file)</h3>
        <p className="muted">Every result ever entered, across every exam and class — optionally limited to exams within a date range.</p>
        <div className="grid grid-2" style={{ maxWidth: 600 }}>
          <div className="form-group">
            <label>Exam date from <span className="faint">(optional)</span></label>
            <input type="date" value={allResultsFrom} onChange={(e) => setAllResultsFrom(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Exam date to <span className="faint">(optional)</span></label>
            <input type="date" value={allResultsTo} onChange={(e) => setAllResultsTo(e.target.value)} />
          </div>
        </div>
        <button className="btn" onClick={handleDownloadAllResults} disabled={allResultsBusy}>
          <FolderDownloadIcon size={15} /> {allResultsBusy ? 'Preparing...' : 'Download all results (CSV)'}
        </button>
      </div>

      {/* Individual marksheet / certificate */}
      <div className="card">
        <h3><CertificatesIcon size={17} /> One student's marksheet or certificate</h3>
        <p className="muted">Pick any student, then download any of their published marksheets or issued certificates as a branded PDF.</p>
        <div className="form-group" style={{ maxWidth: 420 }}>
          <label>Student</label>
          <StudentPicker
            students={students}
            classes={classes}
            value={pickStudentId}
            onChange={(id) => { setPickStudentId(id); setPickExamId(''); setPickCertId(''); }}
          />
        </div>

        {pickLoading && <p className="muted">Loading...</p>}

        {!pickLoading && pickStudentId && (
          <>
            <div className="form-group" style={{ maxWidth: 420 }}>
              <label>Published marksheet</label>
              <select value={pickExamId} onChange={(e) => setPickExamId(e.target.value)} disabled={studentResults.length === 0}>
                <option value="">{studentResults.length === 0 ? 'No published results for this student' : 'Select exam'}</option>
                {studentResults.map((r) => (
                  <option key={r.id} value={r.examId}>{exams.find((e) => e.id === r.examId)?.name || r.examId}</option>
                ))}
              </select>
              {pickExamId && (
                <div style={{ marginTop: 8 }}>
                  <DownloadButtons label="Marksheet" onDownload={handleDownloadOneMarksheet} />
                </div>
              )}
            </div>

            <div className="form-group" style={{ maxWidth: 420 }}>
              <label>Issued certificate</label>
              <select value={pickCertId} onChange={(e) => setPickCertId(e.target.value)} disabled={studentCerts.length === 0}>
                <option value="">{studentCerts.length === 0 ? 'No certificates issued for this student' : 'Select certificate'}</option>
                {studentCerts.map((c) => (
                  <option key={c.id} value={c.id}>{c.certificateNumber} — {c.type}</option>
                ))}
              </select>
              {pickCertId && (
                <div style={{ marginTop: 8 }}>
                  <DownloadButtons label="Certificate" onDownload={handleDownloadOneCertificate} />
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
