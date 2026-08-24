import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ResultService } from '../../services/resultService';
import { ClassService } from '../../services/classService';
import { StudentService } from '../../services/studentService';
import { Api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { downloadMarksheet } from '../../utils/marksheet';
import { mergedPublishedResultFor } from '../../utils/resultMerge';
import Loader from '../../components/Loader';
import DownloadButtons from '../../components/DownloadButtons';
import ResultsEntryPanel from '../../components/ResultsEntryPanel';
import FilterBar from '../../components/FilterBar';
import {
  ResultsIcon, PlusIcon, PublishIcon, CheckCircleIcon, LockIcon, EditIcon, TrashIcon, AlertIcon,
} from '../../components/icons/Icons';

export default function ResultsAdmin() {
  const { currentUser, role, hasPermission } = useAuth();
  // Editing/deleting an already-saved result is owner-only — not admin, not
  // teacher (matches the same convention used for Certificates deletion).
  const isOwner = role === 'owner';
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', classId: '', date: '' });
  const [editingExamId, setEditingExamId] = useState(null); // exam id currently being edited, or null
  const [savingExam, setSavingExam] = useState(false);
  const [deletingExamId, setDeletingExamId] = useState(null);

  // Review panel: pick an exam + class (+ optional section) to see and publish results
  const [reviewExamId, setReviewExamId] = useState('');
  const [reviewClassId, setReviewClassId] = useState('');
  const [reviewSection, setReviewSection] = useState('');
  const [reviewResults, setReviewResults] = useState([]);
  const [reviewStudents, setReviewStudents] = useState({});
  const [reviewLoading, setReviewLoading] = useState(false);
  const reviewClass = classes.find((c) => c.id === reviewClassId);
  const reviewSectionOptions = reviewClass?.sections || [];

  // Owner-only inline edit of a saved result's marks (see isOwner above).
  const [editingResultId, setEditingResultId] = useState(null);
  const [editMarks, setEditMarks] = useState('');
  const [editMax, setEditMax] = useState('');
  const [deletingResultId, setDeletingResultId] = useState(null);

  const canPublish = hasPermission('PUBLISH_RESULTS');
  const canDownload = hasPermission('DOWNLOAD_MARKSHEET');
  const canEnterMarks = hasPermission('ENTER_RESULTS');
  const canManageExams = hasPermission('MANAGE_EXAMS');
  const [showEntryPanel, setShowEntryPanel] = useState(false);

  const load = async () => {
    setLoading(true);
    const [e, c] = await Promise.all([ResultService.listExams(), ClassService.list()]);
    setExams(e); setClasses(c);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const handleCreate = async (ev) => {
    ev.preventDefault();
    setSavingExam(true);
    try {
      if (editingExamId) {
        await ResultService.updateExam(editingExamId, form);
        toast.success('Exam updated');
      } else {
        await ResultService.createExam(form);
        toast.success('Exam created');
      }
      setForm({ name: '', classId: '', date: '' });
      setEditingExamId(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingExam(false);
    }
  };

  const startEditExam = (exam) => {
    setEditingExamId(exam.id);
    setForm({ name: exam.name || '', classId: exam.classId || '', date: exam.date || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditExam = () => {
    setEditingExamId(null);
    setForm({ name: '', classId: '', date: '' });
  };

  const handleDeleteExam = async (exam) => {
    const className = classes.find((c) => c.id === exam.classId)?.name || exam.classId;
    const confirmed = window.confirm(
      `Delete "${exam.name}" (${className})?\n\n` +
      `⚠ This is permanent and CANNOT be undone. It will also permanently delete every result ` +
      `already entered against this exam — including any that have been PUBLISHED and are visible ` +
      `to students right now. Students will immediately lose access to those marksheets.\n\n` +
      `Type OK only if you're certain.`
    );
    if (!confirmed) return;
    setDeletingExamId(exam.id);
    try {
      await ResultService.removeExam(exam.id);
      toast.success('Exam and its results were deleted');
      if (reviewExamId === exam.id) { setReviewExamId(''); setReviewResults([]); }
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeletingExamId(null);
    }
  };

  const loadReview = async (examId, classId, section = reviewSection) => {
    setReviewExamId(examId);
    setReviewClassId(classId);
    if (!examId || !classId) { setReviewResults([]); return; }
    setReviewLoading(true);
    try {
      const [results, students] = await Promise.all([
        ResultService.resultsForExamAndClass(examId, classId),
        // Section filter narrows the roster; results are then limited to
        // students in that roster below (results themselves aren't tagged
        // with a section, only the student profile is).
        StudentService.byClass(classId, section),
      ]);
      const studentMap = Object.fromEntries(students.map((s) => [s.id, s]));
      setReviewStudents(studentMap);
      setReviewResults(section ? results.filter((r) => studentMap[r.studentId]) : results);
    } finally {
      setReviewLoading(false);
    }
  };

  const handleReviewClassChange = (classId) => {
    setReviewSection('');
    loadReview(reviewExamId, classId, '');
  };

  const handleReviewSectionChange = (section) => {
    setReviewSection(section);
    loadReview(reviewExamId, reviewClassId, section);
  };

  const togglePublish = async (result) => {
    try {
      if (result.published) {
        await ResultService.unpublishResult(result.id);
        toast.success('Result unpublished — hidden from student again');
      } else {
        await ResultService.publishResult(result.id, currentUser.uid);
        toast.success('Result published — student can now view & download it');
      }
      loadReview(reviewExamId, reviewClassId);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const publishAll = async () => {
    const unpublished = reviewResults.filter((r) => !r.published);
    if (unpublished.length === 0) return toast.error('Nothing to publish');
    await ResultService.publishMany(unpublished.map((r) => r.id), currentUser.uid);
    toast.success(`Published ${unpublished.length} result(s)`);
    loadReview(reviewExamId, reviewClassId);
  };

  // ---- Owner-only: edit / delete a saved result directly from this review table ----
  const startEditResult = (r) => {
    setEditingResultId(r.id);
    setEditMarks(String(r.subjects?.[0]?.marks ?? ''));
    setEditMax(String(r.subjects?.[0]?.maxMarks ?? ''));
  };
  const cancelEditResult = () => {
    setEditingResultId(null);
    setEditMarks('');
    setEditMax('');
  };
  const saveEditResult = async (r) => {
    try {
      await ResultService.updateResult(r.id, {
        subjects: [{ ...(r.subjects?.[0] || {}), marks: Number(editMarks || 0), maxMarks: Number(editMax || 0) }],
      });
      toast.success('Result updated');
      cancelEditResult();
      loadReview(reviewExamId, reviewClassId);
    } catch (err) {
      toast.error(err.message);
    }
  };
  const handleDeleteResult = async (r) => {
    const studentName = reviewStudents[r.studentId]?.name || 'this student';
    const subjectNames = r.subjects?.map((s) => s.name).join(', ') || 'this subject';
    const ok = window.confirm(
      `Permanently delete the "${subjectNames}" result for ${studentName}?\n\n` +
      `${r.published ? 'It is currently published and will immediately disappear from their student portal too. ' : ''}` +
      `This cannot be undone.`
    );
    if (!ok) return;
    setDeletingResultId(r.id);
    try {
      await ResultService.removeResult(r.id);
      toast.success('Result deleted');
      loadReview(reviewExamId, reviewClassId);
    } catch (err) {
      toast.error(err.message || 'Could not delete this result');
    } finally {
      setDeletingResultId(null);
    }
  };

  // One combined marksheet per student + exam (every published subject so
  // far), not a separate PDF per subject row — see utils/resultMerge.js.
  // Goes through the download-marksheet Netlify function (requires
  // DOWNLOAD_MARKSHEET) before rendering — see the matching comment in
  // ResultsEntryPanel.jsx / netlify/functions/download-marksheet.js for
  // exactly what this does and doesn't protect against.
  const handleDownload = async (result, colorMode) => {
    try {
      const exam = exams.find((e) => e.id === result.examId);
      const cls = classes.find((c) => c.id === result.classId);
      const { result: verified } = await Api.downloadMarksheetData({ studentId: result.studentId, examId: result.examId });
      const merged = verified || mergedPublishedResultFor(reviewResults, result.studentId, result.examId) || result;
      return await downloadMarksheet({
        student: reviewStudents[result.studentId],
        exam,
        result: merged,
        className: cls?.name,
        colorMode,
      });
    } catch (err) {
      toast.error(err.message || 'Could not download this marksheet');
      return undefined;
    }
  };

  if (loading) return <Loader label="Loading exams..." />;

  return (
    <div>
      <div className="section-title"><ResultsIcon size={20} /> Results &amp; Marksheets</div>

      <div className="card">
        <h3><PlusIcon size={17} /> {editingExamId ? 'Edit exam / term' : 'Create an exam / term'}</h3>
        <p className="muted">Teachers enter marks against exams you create here.</p>
        <form onSubmit={handleCreate}>
          <div className="grid grid-3">
            <div className="form-group"><label>Exam name</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Mid Term" required /></div>
            <div className="form-group">
              <label>Class</label>
              <select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} required>
                <option value="">Select class</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Result Publishing Date</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
              <p className="faint" style={{ marginTop: 4 }}>
                The date results for this exam are expected to be published — not the exam's sitting date,
                since different subjects are often held on different days.
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" disabled={savingExam}>
              <PlusIcon size={15} /> {savingExam ? 'Saving...' : editingExamId ? 'Save Changes' : 'Create Exam'}
            </button>
            {editingExamId && (
              <button type="button" className="btn secondary" onClick={cancelEditExam} disabled={savingExam}>Cancel</button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h3><ResultsIcon size={17} /> All exams</h3>
        {canManageExams && (
          <p className="muted" style={{ marginBottom: 10 }}>
            <AlertIcon size={13} /> Editing or deleting an exam affects every result already entered
            against it — deleting removes those results permanently, including published ones.
          </p>
        )}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th><th>Class</th><th>Result Publishing Date</th>
                {canManageExams && <th style={{ textAlign: 'right' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {exams.map((e) => (
                <tr key={e.id}>
                  <td>{e.name}</td>
                  <td>{classes.find((c) => c.id === e.classId)?.name || e.classId}</td>
                  <td>{e.date}</td>
                  {canManageExams && (
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button className="btn secondary sm" onClick={() => startEditExam(e)}>
                          <EditIcon size={13} /> Edit
                        </button>
                        <button
                          className="btn danger sm"
                          onClick={() => handleDeleteExam(e)}
                          disabled={deletingExamId === e.id}
                        >
                          <TrashIcon size={13} /> {deletingExamId === e.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {canEnterMarks && (
        <div className="card">
          <div className="card-header">
            <h3><EditIcon size={17} /> Enter marks (owner)</h3>
            <button className="btn secondary sm" onClick={() => setShowEntryPanel((v) => !v)}>
              {showEntryPanel ? 'Hide' : 'Add / edit marks'}
            </button>
          </div>
          <p className="muted">
            The owner has the same marks-entry ability as teachers — enter marks directly here without
            needing a teacher account, then cross-check and publish below.
          </p>
          {showEntryPanel && <ResultsEntryPanel exams={exams} classes={classes} />}
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3><PublishIcon size={17} /> Review &amp; publish results</h3>
          {canPublish && reviewResults.some((r) => !r.published) && (
            <button className="btn success sm" onClick={publishAll}><PublishIcon size={14} /> Publish all in view</button>
          )}
        </div>
        <p className="muted" style={{ marginBottom: 14 }}>
          Pick an exam and class to see marks entered by teachers. Only <b>published</b> results are visible
          to students and can be downloaded as a marksheet. A student's result for a subject can only be
          published once — teachers can't re-fill or re-publish it after that.
          {isOwner
            ? ' As the owner, you can still edit the marks or delete a result entirely, published or not, using the icons on the right.'
            : ' Editing or deleting an already-saved result is owner-only.'}
        </p>
        <FilterBar
          fields={[
            {
              key: 'exam', type: 'select', label: 'Exam', value: reviewExamId,
              onChange: (v) => loadReview(v, reviewClassId),
              options: [{ value: '', label: 'Select exam' }, ...exams.map((e) => ({ value: e.id, label: e.name }))],
            },
            {
              key: 'class', type: 'select', label: 'Class', value: reviewClassId, onChange: handleReviewClassChange,
              options: [{ value: '', label: 'Select class' }, ...classes.map((c) => ({ value: c.id, label: c.name }))],
            },
            {
              key: 'section', type: 'select', label: 'Section (optional)', value: reviewSection,
              onChange: handleReviewSectionChange,
              disabled: !reviewClassId || reviewSectionOptions.length === 0,
              options: [
                { value: '', label: !reviewClassId ? 'Select a class first' : reviewSectionOptions.length === 0 ? 'No sections set for this class' : 'All sections' },
                ...reviewSectionOptions.map((s) => ({ value: s, label: `Section ${s}` })),
              ],
            },
          ]}
        />

        {reviewLoading && <Loader label="Loading results..." />}

        {!reviewLoading && reviewExamId && reviewClassId && reviewResults.length === 0 && (
          <div className="empty-state">
            <ResultsIcon size={28} />
            <p>No results entered yet for this exam/class.</p>
          </div>
        )}

        {!reviewLoading && reviewResults.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th><th>Subjects entered</th><th>Marks</th><th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reviewResults.map((r) => {
                  const isEditing = editingResultId === r.id;
                  return (
                    <tr key={r.id}>
                      <td>{reviewStudents[r.studentId]?.name || r.studentId}</td>
                      <td>{r.subjects?.map((s) => s.name).join(', ')}</td>
                      <td>
                        {isEditing ? (
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <input type="number" style={{ width: 80 }} value={editMarks} onChange={(e) => setEditMarks(e.target.value)} />
                            <span className="faint">/</span>
                            <input type="number" style={{ width: 70 }} value={editMax} onChange={(e) => setEditMax(e.target.value)} />
                          </div>
                        ) : (
                          r.subjects?.map((s) => `${s.marks}/${s.maxMarks}`).join(', ')
                        )}
                      </td>
                      <td>
                        {r.published
                          ? <span className="badge success"><CheckCircleIcon size={12} /> Published</span>
                          : <span className="badge neutral"><LockIcon size={12} /> Draft</span>}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                          {isEditing ? (
                            <>
                              <button className="btn sm" onClick={() => saveEditResult(r)}>Save</button>
                              <button className="btn sm secondary" onClick={cancelEditResult}>Cancel</button>
                            </>
                          ) : (
                            <>
                              {!r.published && canPublish && (
                                <button className="btn sm success" onClick={() => togglePublish(r)}>
                                  <PublishIcon size={13} /> Publish
                                </button>
                              )}
                              {r.published && isOwner && (
                                <button className="btn sm secondary" onClick={() => togglePublish(r)}>
                                  <PublishIcon size={13} /> Unpublish
                                </button>
                              )}
                              {canDownload && r.published && (
                                <DownloadButtons label="Marksheet" onDownload={(mode) => handleDownload(r, mode)} />
                              )}
                              {isOwner && (
                                <>
                                  <button className="icon-btn" title="Edit marks" onClick={() => startEditResult(r)}>
                                    <EditIcon size={14} />
                                  </button>
                                  <button
                                    className="icon-btn danger"
                                    title="Delete result"
                                    onClick={() => handleDeleteResult(r)}
                                    disabled={deletingResultId === r.id}
                                  >
                                    <TrashIcon size={14} />
                                  </button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
