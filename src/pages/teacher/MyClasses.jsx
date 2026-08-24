import React, { useEffect, useState } from 'react';
import { ClassService } from '../../services/classService';
import { StudentService } from '../../services/studentService';
import { useTeacherProfile } from '../../hooks/useTeacherProfile';
import { filterClassesForTeacher } from '../../utils/teacherScope';
import Loader from '../../components/Loader';
import { ClassesIcon } from '../../components/icons/Icons';

export default function MyClasses() {
  const profile = useTeacherProfile();
  const [classes, setClasses] = useState([]);
  const [selected, setSelected] = useState('');
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    ClassService.list()
      .then((c) => setClasses(filterClassesForTeacher(c, profile)))
      // Without this, a rejected list() call left the page spinning on
      // "Loading classes..." forever, since setLoading(false) only ran
      // inside .then().
      .catch(() => setClasses([]))
      .finally(() => setLoading(false));
  }, [profile]);

  const loadStudents = async (classId) => {
    setSelected(classId);
    if (!classId) return setStudents([]);
    const list = await StudentService.byClass(classId);
    setStudents(list);
  };

  if (loading) return <Loader label="Loading classes..." />;

  return (
    <div className="card">
      <h3><ClassesIcon size={17} /> My classes</h3>
      {classes.length === 0 ? (
        <p className="muted">
          You haven't been assigned to any classes yet — ask the owner/admin to assign classes to
          your account from the Teachers page.
        </p>
      ) : (
        <>
          <div className="form-group" style={{ maxWidth: 320 }}>
            <label>Select a class to view roster</label>
            <select value={selected} onChange={(e) => loadStudents(e.target.value)}>
              <option value="">Select class</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          {selected && (
            <table>
              <thead><tr><th>Admission No.</th><th>Name</th><th>Guardian</th></tr></thead>
              <tbody>
                {students.map((s) => <tr key={s.id}><td>{s.admissionNumber}</td><td>{s.name}</td><td>{s.guardianName}</td></tr>)}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
}
