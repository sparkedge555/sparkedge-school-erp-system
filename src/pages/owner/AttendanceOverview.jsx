import React, { useEffect, useMemo, useState } from 'react';
import { ClassService } from '../../services/classService';
import { StudentService } from '../../services/studentService';
import { AttendanceService } from '../../services/attendanceService';
import StudentPicker from '../../components/StudentPicker';
import Loader from '../../components/Loader';
import { StudentsIcon, SearchIcon, CalendarIcon } from '../../components/icons/Icons';
import FilterBar from '../../components/FilterBar';

const STATUS_BADGE = {
  present: 'success',
  absent: 'danger',
  late: 'warning',
};

const STATUS_LABEL = { present: 'Present', absent: 'Absent', late: 'Late' };

/**
 * Read-only attendance view for the owner/admin — the /attendance
 * Firestore collection was already readable by isAdmin() (see
 * firestore.rules), but there was no page to actually see it. Two ways in:
 *  - a class + date, to see the whole roster's status for that day
 *  - a single student, to see their full attendance history at a glance
 */
export default function AttendanceOverview() {
  const [classes, setClasses] = useState([]);
  const [allStudents, setAllStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  const [classId, setClassId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState([]);
  const [rosterRecords, setRosterRecords] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(false);

  const [studentId, setStudentId] = useState('');
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    Promise.all([ClassService.list(), StudentService.list()])
      .then(([c, s]) => { setClasses(c); setAllStudents(s); })
      .finally(() => setLoading(false));
  }, []);

  const loadClassDay = async (id, forDate) => {
    setClassId(id);
    if (!id) { setRoster([]); setRosterRecords([]); return; }
    setRosterLoading(true);
    try {
      const [list, records] = await Promise.all([
        StudentService.byClass(id),
        AttendanceService.forClassAndDate(id, forDate),
      ]);
      setRoster(list);
      setRosterRecords(records);
    } finally {
      setRosterLoading(false);
    }
  };

  const onDateChange = (d) => {
    setDate(d);
    if (classId) loadClassDay(classId, d);
  };

  const statusByStudent = useMemo(
    () => Object.fromEntries(rosterRecords.map((r) => [r.studentId, r.status])),
    [rosterRecords],
  );

  const loadHistory = async (id) => {
    setStudentId(id);
    if (!id) { setHistory(null); return; }
    setHistoryLoading(true);
    try {
      const rows = await AttendanceService.forStudent(id);
      setHistory(rows);
    } finally {
      setHistoryLoading(false);
    }
  };

  const summary = useMemo(() => {
    if (!history) return null;
    return history.reduce((acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + 1;
      return acc;
    }, {});
  }, [history]);

  if (loading) return <Loader label="Loading..." />;

  return (
    <div>
      <div className="card">
        <h3><StudentsIcon size={17} /> Attendance by class &amp; date</h3>
        <FilterBar
          fields={[
            {
              key: 'class', type: 'select', label: 'Class', value: classId,
              onChange: (v) => loadClassDay(v, date),
              options: [{ value: '', label: 'Select class' }, ...classes.map((c) => ({ value: c.id, label: c.name }))],
            },
            {
              key: 'date', type: 'date', label: 'Date', value: date, onChange: onDateChange,
              max: new Date().toISOString().slice(0, 10),
            },
          ]}
        />

        {rosterLoading && <Loader label="Loading..." />}

        {!rosterLoading && classId && (
          roster.length === 0 ? (
            <p className="muted">No students in this class yet.</p>
          ) : rosterRecords.length === 0 ? (
            <p className="muted">Attendance hasn't been marked for this class on {date} yet.</p>
          ) : (
            <table>
              <thead><tr><th>Student</th><th>Status</th></tr></thead>
              <tbody>
                {roster.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>
                      {statusByStudent[s.id]
                        ? <span className={`badge ${STATUS_BADGE[statusByStudent[s.id]] || 'neutral'}`}>{STATUS_LABEL[statusByStudent[s.id]] || statusByStudent[s.id]}</span>
                        : <span className="badge neutral">Not marked</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}
      </div>

      <div className="card">
        <h3><SearchIcon size={17} /> Attendance for a specific student</h3>
        <StudentPicker
          students={allStudents}
          classes={classes}
          value={studentId}
          onChange={loadHistory}
          variant="bar"
        />

        {historyLoading && <Loader label="Loading history..." />}

        {!historyLoading && history && (
          history.length === 0 ? (
            <p className="muted">No attendance recorded yet for this student.</p>
          ) : (
            <>
              {summary && (
                <p className="muted" style={{ marginTop: 12 }}>
                  {Object.entries(summary).map(([status, count]) => `${STATUS_LABEL[status] || status}: ${count}`).join('  ·  ')}
                  {' '}({history.length} day{history.length === 1 ? '' : 's'} recorded)
                </p>
              )}
              <table>
                <thead><tr><th><CalendarIcon size={13} style={{ verticalAlign: -2 }} /> Date</th><th>Status</th></tr></thead>
                <tbody>
                  {history.map((r) => (
                    <tr key={r.id}>
                      <td>{r.date}</td>
                      <td><span className={`badge ${STATUS_BADGE[r.status] || 'neutral'}`}>{STATUS_LABEL[r.status] || r.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )
        )}
      </div>
    </div>
  );
}
