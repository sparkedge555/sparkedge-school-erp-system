import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ClassService } from '../../services/classService';
import { StudentService } from '../../services/studentService';
import { AttendanceService } from '../../services/attendanceService';
import { useAuth } from '../../context/AuthContext';
import { useTeacherProfile } from '../../hooks/useTeacherProfile';
import { filterClassesForTeacher } from '../../utils/teacherScope';
import Loader from '../../components/Loader';
import { StudentsIcon, SearchIcon, CalendarIcon } from '../../components/icons/Icons';

const STATUS_BADGE = {
  present: 'success',
  absent: 'danger',
  late: 'warning',
};

export default function Attendance() {
  const { currentUser } = useAuth();
  const profile = useTeacherProfile();
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState([]); // students in the class currently being marked
  const [statusMap, setStatusMap] = useState({});
  const [alreadyMarked, setAlreadyMarked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // ---- "View a specific student's attendance" ----
  const [allStudents, setAllStudents] = useState([]); // every student across all of this teacher's classes
  const [historyStudentId, setHistoryStudentId] = useState('');
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    ClassService.list()
      .then((c) => setClasses(filterClassesForTeacher(c, profile)))
      // Without this, a rejected list() call left the page spinning
      // forever, since setLoading(false) only ran inside .then().
      .catch(() => setClasses([]))
      .finally(() => setLoading(false));
  }, [profile]);

  // Every student across the teacher's own classes, for the "filter by
  // student" picker below — independent of whichever class is selected
  // for marking above.
  useEffect(() => {
    if (classes.length === 0) return;
    Promise.all(classes.map((c) => StudentService.byClass(c.id))).then((lists) => {
      setAllStudents(lists.flat());
    });
  }, [classes]);

  // Loads the roster for a class + pre-fills the status of each student
  // with whatever was already saved for that class on that date (instead
  // of always defaulting everyone back to "present"), so re-opening a
  // previously-marked day shows — and lets the teacher correct — what was
  // actually recorded, rather than looking like a blank/lost day.
  const loadRoster = async (id, forDate) => {
    if (!id) { setRoster([]); return; }
    setRosterLoading(true);
    try {
      const [list, existing] = await Promise.all([
        StudentService.byClass(id),
        AttendanceService.forClassAndDate(id, forDate),
      ]);
      setRoster(list);
      const existingByStudent = Object.fromEntries(existing.map((r) => [r.studentId, r.status]));
      setStatusMap(Object.fromEntries(list.map((s) => [s.id, existingByStudent[s.id] || 'present'])));
      setAlreadyMarked(existing.length > 0);
    } finally {
      setRosterLoading(false);
    }
  };

  const onClassChange = (id) => {
    setClassId(id);
    loadRoster(id, date);
  };

  const onDateChange = (d) => {
    setDate(d);
    if (classId) loadRoster(classId, d);
  };

  const handleSave = async () => {
    if (!classId) return toast.error('Select a class first');
    setSaving(true);
    try {
      const records = roster.map((s) => ({
        studentId: s.id, classId, date, status: statusMap[s.id] || 'present', markedBy: currentUser.uid,
      }));
      await AttendanceService.markBulk(records);
      toast.success(alreadyMarked ? 'Attendance updated' : 'Attendance saved');
      setAlreadyMarked(true);
      // Keep the "view by student" panel in sync if it's showing someone
      // from the class that was just (re-)marked.
      if (historyStudentId && roster.some((s) => s.id === historyStudentId)) {
        loadHistory(historyStudentId);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const loadHistory = async (studentId) => {
    setHistoryStudentId(studentId);
    if (!studentId) { setHistory(null); return; }
    setHistoryLoading(true);
    try {
      const rows = await AttendanceService.forStudent(studentId);
      setHistory(rows);
    } finally {
      setHistoryLoading(false);
    }
  };

  if (loading) return <Loader label="Loading..." />;

  return (
    <div>
      <div className="card">
        <h3><StudentsIcon size={17} /> Mark attendance</h3>
        {classes.length === 0 ? (
          <p className="muted">
            You haven't been assigned to any classes yet — ask the owner/admin to assign classes to
            your account from the Teachers page.
          </p>
        ) : (
          <>
            <div className="grid grid-2" style={{ maxWidth: 500 }}>
              <div className="form-group">
                <label>Class</label>
                <select value={classId} onChange={(e) => onClassChange(e.target.value)}>
                  <option value="">Select class</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Date</label>
                <input type="date" value={date} onChange={(e) => onDateChange(e.target.value)} max={new Date().toISOString().slice(0, 10)} />
              </div>
            </div>

            {rosterLoading && <Loader label="Loading roster..." />}

            {!rosterLoading && classId && roster.length > 0 && (
              <>
                {alreadyMarked && (
                  <p className="faint" style={{ marginTop: -4 }}>
                    Attendance for this class on {date} was already marked — showing what was saved.
                    Change anything below and save again to update it.
                  </p>
                )}
                <table>
                  <thead><tr><th>Student</th><th>Status</th></tr></thead>
                  <tbody>
                    {roster.map((s) => (
                      <tr key={s.id}>
                        <td>{s.name}</td>
                        <td>
                          <select value={statusMap[s.id]} onChange={(e) => setStatusMap({ ...statusMap, [s.id]: e.target.value })}>
                            <option value="present">Present</option>
                            <option value="absent">Absent</option>
                            <option value="late">Late</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button className="btn" onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving...' : alreadyMarked ? 'Update Attendance' : 'Save Attendance'}
                </button>
              </>
            )}
          </>
        )}
      </div>

      {classes.length > 0 && (
        <div className="card">
          <h3><SearchIcon size={17} /> View attendance for a specific student</h3>
          <div className="form-group" style={{ maxWidth: 340 }}>
            <label>Student</label>
            <select value={historyStudentId} onChange={(e) => loadHistory(e.target.value)}>
              <option value="">Select a student</option>
              {allStudents.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          {historyLoading && <Loader label="Loading history..." />}

          {!historyLoading && history && (
            history.length === 0 ? (
              <p className="muted">No attendance recorded yet for this student.</p>
            ) : (
              <table>
                <thead><tr><th><CalendarIcon size={13} style={{ verticalAlign: -2 }} /> Date</th><th>Status</th></tr></thead>
                <tbody>
                  {history.map((r) => (
                    <tr key={r.id}>
                      <td>{r.date}</td>
                      <td><span className={`badge ${STATUS_BADGE[r.status] || 'neutral'}`}>{r.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}
        </div>
      )}
    </div>
  );
}
