import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { StudentService } from '../../services/studentService';
import { ClassService } from '../../services/classService';
import Loader from '../../components/Loader';
import { StudentsIcon } from '../../components/icons/Icons';

export default function MyProfile() {
  const { currentUser } = useAuth();
  const [student, setStudent] = useState(null);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([StudentService.get(currentUser.uid), ClassService.list()])
      .then(([studentData, classList]) => {
        setStudent(studentData);
        setClasses(classList);
      })
      .finally(() => setLoading(false));
  }, [currentUser.uid]);

  if (loading) return <Loader label="Loading profile..." />;
  if (!student) return <div className="card">Profile not found.</div>;

  // classId on the student record is a Firestore document id, not a
  // display name — resolve it against the classes list (same pattern used
  // in owner/Students.jsx), falling back to the raw id if the class was
  // since deleted.
  const studentClass = classes.find((c) => c.id === student.classId);
  const classLabel = studentClass
    ? `${studentClass.name}${student.section ? ` - ${student.section}` : ''}`
    : (student.classId || '—');

  return (
    <div className="card">
      <h3><StudentsIcon size={17} /> My Profile</h3>
      <table>
        <tbody>
          <tr><th>Admission No.</th><td>{student.admissionNumber}</td></tr>
          <tr><th>Name</th><td>{student.name}</td></tr>
          <tr><th>Email</th><td>{student.email}</td></tr>
          <tr><th>Class</th><td>{classLabel}</td></tr>
          <tr><th>Date of birth</th><td>{student.dob || '—'}</td></tr>
          <tr><th>Guardian</th><td>{student.guardianName} ({student.guardianPhone})</td></tr>
          <tr><th>Status</th><td><span className="badge success">{student.status}</span></td></tr>
        </tbody>
      </table>
    </div>
  );
}
