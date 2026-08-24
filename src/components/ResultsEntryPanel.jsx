import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { ResultService } from '../services/resultService';
import { StudentService } from '../services/studentService';
import { Api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { downloadMarksheet } from '../utils/marksheet';
import { mergedPublishedResultFor } from '../utils/resultMerge';
import DownloadButtons from './DownloadButtons';
import { ResultsIcon, PublishIcon, CheckCircleIcon, LockIcon, EditIcon, TrashIcon } from './icons/Icons';

/**
 * Shared "enter marks for a class/exam, then publish/cross-check" workspace.
 * Used by both the teacher Results page AND the owner Results page, so the
 * owner has the exact same ability to add marks (not just publish) that a
 * teacher has — see roles.js: owner already has ENTER_RESULTS + PUBLISH_RESULTS.
 *
 * Props:
 *  - exams, classes: already-loaded lists (avoids duplicate fetches on pages
 *    that already load them for other sections, e.g. owner/Results.jsx).
 *    For the teacher page, `classes` is pre-filtered to the classes that
 *    teacher is actually assigned to (see teacher/EnterResults.jsx) — this
 *    component itself doesn't know or care who's calling it, it just shows
 *    whatever class list it's handed.
 */
export default function ResultsEntryPanel({ exams, classes }) {
  const { currentUser, role, hasPermission } = useAuth();
  const [examId, setExamId] = useState('');
  const [classId, setClassId] = useState('');
  const [section, setSection] = useState('');
  const [students, setStudents] = useState([]);
  const [subject, setSubject] = useState('');
  const [maxMarks, setMaxMarks] = useState(100);
  const [marksMap, setMarksMap] = useState({});
  const [saving, setSaving] = useState(false);
  const [existingResults, setExistingResults] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(false);

  // Editing/deleting an already-saved result row is owner-only — teachers
  // (and admins) can enter fresh marks and publish/unpublish, but once a
  // result exists only the owner can go back and change or remove it.
  const isOwner = role === 'owner';
  const [editingResultId, setEditingResultId] = useState(null);
  const [editMarks, setEditMarks] = useState('');
  const [editMax, setEditMax] = useState('');
  const [deletingResultId, setDeletingResultId] = useState(null);

  const canPublish = hasPermission('PUBLISH_RESULTS');
  const canDownload = hasPermission('DOWNLOAD_MARKSHEET');
  const currentClass = classes.find((c) => c.id === classId);
  const sectionOptions = currentClass?.sections || [];

  const refreshExisting = async (eId, cId) => {
    if (!eId || !cId) return setExistingResults([]);
    const results = await ResultService.resultsForExamAndClass(eId, cId);
    setExistingResults(results);
  };

  const loadRoster = async (id, sec = section) => {
    setClassId(id);
    if (!id) return setStudents([]);
    setRosterLoading(true);
    const list = await StudentService.byClass(id, sec);
    setStudents(list);
    await refreshExisting(examId, id);
    setRosterLoading(false);
  };

  // Changing the class invalidates any previously-picked section (mirrors
  // the same pattern used on the Admissions form).
  const handleClassChange = (id) => {
    setSection('');
    loadRoster(id, '');
  };

  const handleSectionChange = (sec) => {
    setSection(sec);
    loadRoster(classId, sec);
  };

  const handleExamChange = (id) => {
    setExamId(id);
    refreshExisting(id, classId);
  };

  // Finds a student's existing result doc for the subject currently being
  // entered (case/whitespace-insensitive match on the subject name), so a
  // repeat save updates that draft in place instead of creating a second,
  // duplicate result row for the same student + exam + subject.
  const findExisting = (studentId) => {
    const norm = subject.trim().toLowerCase();
    return existingResults.find(
      (r) => r.studentId === studentId && (r.subjects || []).some((s) => (s.name || '').trim().toLowerCase() === norm)
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!examId || !classId || !subject) return toast.error('Fill exam, class and subject');

    // A student's result for a given subject can only be published once —
    // once it's published, re-entering marks and saving/publishing again is
    // blocked here (rather than silently creating a second result row) and
    // the person is told plainly it's already saved. Only the owner can go
    // back and change a published result, via the Edit button in the table
    // below.
    const alreadyPublished = [];
    const toCreate = [];
    const toUpdate = [];
    students.forEach((s) => {
      const existing = findExisting(s.id);
      if (existing?.published) {
        alreadyPublished.push(s.name);
      } else if (existing) {
        toUpdate.push(existing);
      } else {
        toCreate.push(s);
      }
    });

    if (toCreate.length === 0 && toUpdate.length === 0) {
      window.alert(
        `The "${subject}" result for this class & exam is already saved and published for every student here. ` +
        `It can't be filled or published a second time — ask the owner if it needs to be changed.`
      );
      return;
    }

    setSaving(true);
    try {
      await Promise.all([
        ...toCreate.map((s) =>
          ResultService.upsertResult({
            studentId: s.id, examId, classId, enteredBy: currentUser.uid,
            subjects: [{ name: subject, marks: Number(marksMap[s.id] || 0), maxMarks: Number(maxMarks) }],
          })
        ),
        ...toUpdate.map((existing) =>
          ResultService.updateResult(existing.id, {
            enteredBy: currentUser.uid,
            subjects: [{ name: subject, marks: Number(marksMap[existing.studentId] || 0), maxMarks: Number(maxMarks) }],
          })
        ),
      ]);
      if (alreadyPublished.length > 0) {
        window.alert(
          `Saved for the rest of the class. "${subject}" is already saved & published for: ${alreadyPublished.join(', ')} ` +
          `— so it was skipped for them and left untouched.`
        );
      } else {
        toast.success('Results saved as draft — publish below to notify students');
      }
      setMarksMap({});
      refreshExisting(examId, classId);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (result) => {
    try {
      if (result.published) {
        await ResultService.unpublishResult(result.id);
        toast.success('Unpublished');
      } else {
        await ResultService.publishResult(result.id, currentUser.uid);
        toast.success('Published — visible to the student now');
      }
      refreshExisting(examId, classId);
    } catch (err) {
      toast.error(err.message);
    }
  };

  // ---- Owner-only: edit / delete an already-saved result row ----
  const startEditResult = (r) => {
    setEditingResultId(r.id);
    setEditMarks(String(r.subjects?.[0]?.marks ?? ''));
    setEditMax(String(r.subjects?.[0]?.maxMarks ?? maxMarks));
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
      refreshExisting(examId, classId);
    } catch (err) {
      toast.error(err.message);
    }
  };
  const handleDeleteResult = async (r) => {
    const student = students.find((s) => s.id === r.studentId);
    const subjectNames = r.subjects?.map((s) => s.name).join(', ') || 'this subject';
    const ok = window.confirm(
      `Permanently delete the "${subjectNames}" result for ${student?.name || 'this student'}?\n\n` +
      `${r.published ? 'It is currently published and will immediately disappear from their student portal too. ' : ''}` +
      `This cannot be undone.`
    );
    if (!ok) return;
    setDeletingResultId(r.id);
    try {
      await ResultService.removeResult(r.id);
      toast.success('Result deleted');
      refreshExisting(examId, classId);
    } catch (err) {
      toast.error(err.message || 'Could not delete this result');
    } finally {
      setDeletingResultId(null);
    }
  };

  // Downloads ONE marksheet per student + exam, combining every subject
  // published so far for them here — not a separate PDF per subject row.
  // Goes through the download-marksheet Netlify function (requires
  // DOWNLOAD_MARKSHEET) before rendering, instead of just merging the
  // already-loaded `existingResults` locally — so the actual download
  // action is checked server-side too, not only hidden behind `canDownload`
  // in the UI. See netlify/functions/download-marksheet.js for the exact
  // scope of what this does and doesn't protect against.
  const handleDownload = async (result, colorMode) => {
    try {
      const student = students.find((s) => s.id === result.studentId);
      const exam = exams.find((e) => e.id === result.examId);
      const { result: verified } = await Api.downloadMarksheetData({ studentId: result.studentId, examId: result.examId });
      const merged = verified || mergedPublishedResultFor(existingResults, result.studentId, result.examId) || result;
      return await downloadMarksheet({ student, exam, result: merged, className: currentClass?.name, colorMode });
    } catch (err) {
      toast.error(err.message || 'Could not download this marksheet');
      return undefined;
    }
  };

  return (
    <div>
      <div className="card">
        <h3><ResultsIcon size={17} /> Enter / edit marks</h3>
        <div className="grid grid-4" style={{ maxWidth: 900 }}>
          <div className="form-group">
            <label>Exam</label>
            <select value={examId} onChange={(e) => handleExamChange(e.target.value)}>
              <option value="">Select exam</option>
              {exams.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Class</label>
            <select value={classId} onChange={(e) => handleClassChange(e.target.value)}>
              <option value="">Select class</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Section <span className="faint">(optional)</span></label>
            <select
              value={section}
              onChange={(e) => handleSectionChange(e.target.value)}
              disabled={!classId || sectionOptions.length === 0}
            >
              <option value="">
                {!classId ? 'Select a class first' : sectionOptions.length === 0 ? 'No sections set for this class' : 'All sections'}
              </option>
              {sectionOptions.map((s) => <option key={s} value={s}>Section {s}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Subject</label>
            <input
              list="subject-list"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Mathematics"
            />
            <datalist id="subject-list">
              {(currentClass?.subjects || []).map((s) => <option key={s} value={s} />)}
            </datalist>
          </div>
        </div>
        <div className="form-group" style={{ maxWidth: 200 }}>
          <label>Max marks</label>
          <input type="number" value={maxMarks} onChange={(e) => setMaxMarks(e.target.value)} />
        </div>

        {rosterLoading && <p className="muted">Loading roster...</p>}

        {!rosterLoading && classId && students.length === 0 && (
          <p className="muted">
            No students found in this class{section ? ` / section ${section}` : ''} yet.
          </p>
        )}

        {students.length > 0 && (
          <form onSubmit={handleSubmit}>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Student</th><th>Marks obtained</th></tr></thead>
                <tbody>
                  {students.map((s) => {
                    const existing = subject ? findExisting(s.id) : null;
                    return (
                      <tr key={s.id}>
                        <td>
                          {s.name}
                          {existing?.published && (
                            <div className="faint" style={{ fontSize: 12 }}>Already published for {subject || 'this subject'}</div>
                          )}
                        </td>
                        <td>
                          <input
                            type="number"
                            style={{ width: 100 }}
                            value={marksMap[s.id] || ''}
                            onChange={(e) => setMarksMap({ ...marksMap, [s.id]: e.target.value })}
                            disabled={!!existing?.published}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <button className="btn" disabled={saving}>{saving ? 'Saving...' : 'Save Results'}</button>
          </form>
        )}
      </div>

      {examId && classId && existingResults.length > 0 && (
        <div className="card">
          <h3><PublishIcon size={17} /> Publish results for this class &amp; exam</h3>
          <p className="muted" style={{ marginBottom: 12 }}>
            Students only see their result — and can download their marksheet — once you publish it.
            {!isOwner && ' Once a result is published it stays that way here — only the owner can unpublish, edit or delete it.'}
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th><th>Subject</th><th>Marks</th><th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {existingResults.map((r) => {
                  const student = students.find((s) => s.id === r.studentId);
                  const isEditing = editingResultId === r.id;
                  return (
                    <tr key={r.id}>
                      <td>{student?.name || r.studentId}</td>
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
        </div>
      )}
    </div>
  );
}
