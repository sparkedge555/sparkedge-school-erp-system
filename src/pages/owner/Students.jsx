import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { StudentService } from '../../services/studentService';
import { ClassService } from '../../services/classService';
import { Api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { COLLECTIONS } from '../../utils/constants';
import Loader from '../../components/Loader';
import { StudentsIcon, EditIcon, TrashIcon, CheckCircleIcon, LockIcon } from '../../components/icons/Icons';
import FilterBar from '../../components/FilterBar';

export default function Students() {
  const { hasPermission } = useAuth();
  const allowed = hasPermission('MANAGE_STUDENTS');
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  // Inline "manage login" (email / password) state — keyed by student id.
  // No UID pasting required: the student doc id === Firebase Auth uid.
  const [loginEditId, setLoginEditId] = useState(null);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginSaving, setLoginSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const [studentList, classList] = await Promise.all([StudentService.list(), ClassService.list()]);
    setStudents(studentList);
    setClasses(classList);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const handleRemove = async (id) => {
    if (!confirm('Remove this student? This deletes their login too — they will no longer be able to sign in, and they will disappear from any picker elsewhere in the app.')) return;
    try {
      await Api.deleteUser({ uid: id });
      StudentService.invalidateCache();
      setStudents((prev) => prev.filter((s) => s.id !== id));
      toast.success('Student removed');
    } catch (err) {
      toast.error(err.message || 'Could not remove student');
    }
  };

  const startLoginEdit = (s) => {
    setLoginEditId(s.id);
    setLoginForm({ email: s.email || '', password: '' });
  };
  const cancelLoginEdit = () => { setLoginEditId(null); setLoginForm({ email: '', password: '' }); };

  const saveLogin = async (s) => {
    const emailChanged = loginForm.email && loginForm.email.trim() !== (s.email || '');
    const passwordProvided = loginForm.password && loginForm.password.length > 0;
    if (!emailChanged && !passwordProvided) {
      toast.error('Change the email or enter a new password first.');
      return;
    }
    if (passwordProvided && loginForm.password.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }
    setLoginSaving(true);
    try {
      await Api.updateLogin({
        uid: s.id,
        email: emailChanged ? loginForm.email.trim() : undefined,
        password: passwordProvided ? loginForm.password : undefined,
      });
      toast.success('Login credentials updated');
      cancelLoginEdit();
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoginSaving(false);
    }
  };

  const startEdit = (s) => {
    setEditingId(s.id);
    setLoginEditId(null);
    setForm({
      name: s.name || '',
      dob: s.dob || '',
      guardianName: s.guardianName || '',
      guardianPhone: s.guardianPhone || '',
      classId: s.classId || '',
      section: s.section || '',
      status: s.status || 'active',
    });
  };

  const cancelEdit = () => { setEditingId(null); setForm({}); };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value, ...(name === 'classId' ? { section: '' } : {}) }));
  };

  const selectedClass = classes.find((c) => c.id === form.classId);
  const sectionOptions = selectedClass?.sections || [];

  const saveEdit = async (id) => {
    setSaving(true);
    try {
      await StudentService.update(id, form);
      // Keep the lightweight users/{uid} profile (used for navbar/login lookups) in sync.
      await updateDoc(doc(db, COLLECTIONS.USERS, id), { name: form.name }).catch(() => {});
      toast.success('Student updated');
      cancelEdit();
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const filtered = students.filter((s) => (
    (!classFilter || s.classId === classFilter)
    && (
      s.name?.toLowerCase().includes(search.toLowerCase())
      || s.admissionNumber?.toLowerCase().includes(search.toLowerCase())
    )
  ));

  if (!allowed) {
    return (
      <div className="card">
        <h3><StudentsIcon size={17} /> Students</h3>
        <p className="muted">You don't have permission to manage student records. Ask the owner to grant this from Staff Permissions.</p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading students..." />;

  return (
    <div>
      <div className="section-title"><StudentsIcon size={20} /> Students</div>
      <FilterBar
        fields={[
          {
            key: 'search', type: 'search', label: 'Search', value: search, onChange: setSearch,
            placeholder: 'Search by name or admission no.', wide: true,
          },
          {
            key: 'class', type: 'select', label: 'Class', value: classFilter, onChange: setClassFilter,
            options: [{ value: '', label: 'All classes' }, ...classes.map((c) => ({ value: c.id, label: c.name }))],
          },
        ]}
        onClear={() => { setSearch(''); setClassFilter(''); }}
      />
      <div className="card">
        <div className="card-header">
          <h3><StudentsIcon size={17} /> All students ({filtered.length} of {students.length})</h3>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Admission No.</th><th>Name</th><th>Class</th><th>Section</th><th>Guardian</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <React.Fragment key={s.id}>
                  <tr>
                    <td>{s.admissionNumber}</td>
                    <td>{s.name}</td>
                    <td>{classes.find((c) => c.id === s.classId)?.name || s.classId}</td>
                    <td>{s.section || '—'}</td>
                    <td>{s.guardianName} {s.guardianPhone ? `(${s.guardianPhone})` : ''}</td>
                    <td><span className="badge success">{s.status}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                        <button className="icon-btn" onClick={() => (editingId === s.id ? cancelEdit() : startEdit(s))} title="Edit">
                          <EditIcon size={15} />
                        </button>
                        <button className="icon-btn" onClick={() => (loginEditId === s.id ? cancelLoginEdit() : startLoginEdit(s))} title="Manage login (email / password)">
                          <LockIcon size={15} />
                        </button>
                        <button className="icon-btn danger" onClick={() => handleRemove(s.id)} title="Remove">
                          <TrashIcon size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  {loginEditId === s.id && (
                    <tr>
                      <td colSpan={7}>
                        <div className="card" style={{ margin: '8px 0', background: 'var(--surface-2)' }}>
                          <h4 style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 0 }}>
                            <LockIcon size={14} /> Manage login for {s.name}
                          </h4>
                          <p className="faint" style={{ marginTop: -4 }}>
                            No UID needed — this updates the account directly using the student record you're already viewing.
                          </p>
                          <div className="grid grid-2">
                            <div className="form-group">
                              <label>Login email</label>
                              <input type="email" value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} />
                            </div>
                            <div className="form-group">
                              <label>New password <span className="faint">(leave blank to keep current)</span></label>
                              <input type="text" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} minLength={6} placeholder="Leave blank to keep current password" />
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 10 }}>
                            <button className="btn sm" onClick={() => saveLogin(s)} disabled={loginSaving}>
                              <CheckCircleIcon size={14} /> {loginSaving ? 'Saving...' : 'Update login'}
                            </button>
                            <button className="btn secondary sm" onClick={cancelLoginEdit}>Cancel</button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                  {editingId === s.id && (
                    <tr>
                      <td colSpan={7}>
                        <div className="card" style={{ margin: '8px 0', background: 'var(--surface-2)' }}>
                          <div className="grid grid-3">
                            <div className="form-group"><label>Full name</label><input name="name" value={form.name} onChange={handleFormChange} /></div>
                            <div className="form-group"><label>Date of birth</label><input type="date" name="dob" value={form.dob} onChange={handleFormChange} /></div>
                            <div className="form-group">
                              <label>Status</label>
                              <select name="status" value={form.status} onChange={handleFormChange}>
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                                <option value="graduated">Graduated</option>
                                <option value="transferred">Transferred</option>
                              </select>
                            </div>
                            <div className="form-group"><label>Guardian name</label><input name="guardianName" value={form.guardianName} onChange={handleFormChange} /></div>
                            <div className="form-group"><label>Guardian phone</label><input name="guardianPhone" value={form.guardianPhone} onChange={handleFormChange} /></div>
                            <div className="form-group">
                              <label>Class</label>
                              <select name="classId" value={form.classId} onChange={handleFormChange}>
                                <option value="">Select class</option>
                                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                              </select>
                            </div>
                            <div className="form-group">
                              <label>Section <span className="faint">(optional)</span></label>
                              <select name="section" value={form.section} onChange={handleFormChange} disabled={sectionOptions.length === 0}>
                                <option value="">{sectionOptions.length === 0 ? 'No sections set' : 'No specific section'}</option>
                                {sectionOptions.map((sec) => <option key={sec} value={sec}>Section {sec}</option>)}
                              </select>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 10 }}>
                            <button className="btn sm" onClick={() => saveEdit(s.id)} disabled={saving}>
                              <CheckCircleIcon size={14} /> {saving ? 'Saving...' : 'Save changes'}
                            </button>
                            <button className="btn secondary sm" onClick={cancelEdit}>Cancel</button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
