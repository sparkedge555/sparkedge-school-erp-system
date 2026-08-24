import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { TeacherService } from '../../services/teacherService';
import { ClassService } from '../../services/classService';
import { Api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { COLLECTIONS } from '../../utils/constants';
import Loader from '../../components/Loader';
import FilterBar from '../../components/FilterBar';
import {
  PlusIcon, TeachersIcon, EditIcon, TrashIcon, CheckCircleIcon, LockIcon, FeesIcon,
} from '../../components/icons/Icons';

const emptyForm = {
  name: '', email: '', password: '', phone: '', qualification: '', monthlySalary: '',
  classesTaught: [], subjectsTaught: [],
};

/**
 * Tappable "chip" picker used for "classes taught" and "subjects taught".
 * Each option is a self-contained pill with its own solid background and
 * explicit text color, so it's always readable regardless of theme/parent
 * background — unlike a plain checkbox + label, which depends on inherited
 * colors and can end up invisible. Selected chips are filled/accent-colored
 * with a checkmark; unselected chips are outlined. Wraps naturally so every
 * label stays fully visible (no clipping/ellipsis) on any screen size.
 *
 * When `allowCustom` is set (used for subjects), a text field + "Add" button
 * lets the owner/staff add a subject that isn't in the predefined list yet
 * (e.g. a new elective). Custom entries become chips just like any other
 * option, tagged "(custom)" — tapping them again removes them.
 */
function CheckboxGroup({ options, selected, onToggle, emptyLabel, allowCustom }) {
  const [customValue, setCustomValue] = useState('');

  const customEntries = selected
    .filter((v) => !options.some((o) => o.value === v))
    .map((v) => ({ value: v, label: `${v} (custom)` }));
  const mergedOptions = [...options, ...customEntries];

  const submitCustom = () => {
    const trimmed = customValue.trim();
    if (!trimmed) return;
    const existing = mergedOptions.find((o) => o.value.toLowerCase() === trimmed.toLowerCase());
    const valueToAdd = existing ? existing.value : trimmed;
    if (!selected.includes(valueToAdd)) onToggle(valueToAdd);
    setCustomValue('');
  };

  if (!mergedOptions.length && !allowCustom) return <p className="faint">{emptyLabel}</p>;

  return (
    <div>
      {mergedOptions.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {mergedOptions.map((opt) => {
            const isSelected = selected.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onToggle(opt.value)}
                aria-pressed={isSelected}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 14px',
                  borderRadius: 999,
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  border: isSelected ? '1px solid var(--primary, #6d5bff)' : '1px solid var(--border, #333)',
                  background: isSelected ? 'var(--primary, #6d5bff)' : 'var(--surface-2, #191f30)',
                  color: isSelected ? '#fff' : 'var(--text, #eef0fa)',
                }}
              >
                {isSelected && <span aria-hidden="true">&#10003;</span>}
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
      {!mergedOptions.length && allowCustom && (
        <p className="faint" style={{ marginTop: 0 }}>{emptyLabel}</p>
      )}
      {allowCustom && (
        <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          <input
            type="text"
            value={customValue}
            onChange={(e) => setCustomValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submitCustom(); } }}
            placeholder="Add another subject, e.g. Robotics"
            style={{ flex: '1 1 200px', minWidth: 160 }}
          />
          <button type="button" className="btn secondary sm" onClick={submitCustom}>Add</button>
        </div>
      )}
    </div>
  );
}

export default function Teachers() {
  const { role, currentUser, hasPermission } = useAuth();
  const isOwner = role === 'owner';
  const allowed = hasPermission('MANAGE_TEACHERS');

  const [teachers, setTeachers] = useState([]);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [classes, setClasses] = useState([]);
  const [salaries, setSalaries] = useState({}); // { [teacherId]: number|null } — owner only
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);

  // Inline "manage login" (email / password) state — keyed by teacher id
  const [loginEditId, setLoginEditId] = useState(null);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginSaving, setLoginSaving] = useState(false);

  const classOptions = useMemo(
    () => classes.map((c) => ({ value: c.id, label: c.name })),
    [classes]
  );
  const visibleTeachers = useMemo(() => teachers.filter((t) => (
    (!classFilter || (t.classesTaught || []).includes(classFilter))
    && (
      !search
      || t.name?.toLowerCase().includes(search.toLowerCase())
      || t.email?.toLowerCase().includes(search.toLowerCase())
      || t.phone?.toLowerCase().includes(search.toLowerCase())
    )
  )), [teachers, search, classFilter]);
  const subjectOptions = useMemo(() => {
    const all = new Set();
    classes.forEach((c) => (c.subjects || []).forEach((s) => all.add(s)));
    return [...all].sort().map((s) => ({ value: s, label: s }));
  }, [classes]);

  const load = async () => {
    setLoading(true);
    const [teacherList, classList] = await Promise.all([TeacherService.list(), ClassService.list()]);
    setTeachers(teacherList);
    setClasses(classList);
    if (isOwner) {
      TeacherService.listSalaries().then(setSalaries).catch(() => {});
    }
    setLoading(false);
  };
  useEffect(() => { load(); }, [isOwner]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const toggleCreateClass = (id) => setForm((f) => ({
    ...f,
    classesTaught: f.classesTaught.includes(id) ? f.classesTaught.filter((x) => x !== id) : [...f.classesTaught, id],
  }));
  const toggleCreateSubject = (s) => setForm((f) => ({
    ...f,
    subjectsTaught: f.subjectsTaught.includes(s) ? f.subjectsTaught.filter((x) => x !== s) : [...f.subjectsTaught, s],
  }));

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await Api.createUser({
        email: form.email,
        password: form.password,
        name: form.name,
        role: 'teacher',
        extra: {
          phone: form.phone,
          qualification: form.qualification,
          classesTaught: form.classesTaught,
          subjectsTaught: form.subjectsTaught,
        },
        // Only ever sent to the server as a top-level field, never inside
        // `extra` — the function stores it in the owner-only teacherSalaries
        // collection and silently ignores it if the caller isn't the owner.
        salary: isOwner && form.monthlySalary !== '' ? form.monthlySalary : undefined,
      });
      TeacherService.invalidateCache();
      toast.success('Teacher account created');
      setForm(emptyForm);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (id) => {
    if (!confirm('Remove this teacher? This deletes their login too — they will no longer be able to sign in, and they will disappear from Staff Permissions and the role picker in Settings.')) return;
    try {
      await Api.deleteUser({ uid: id });
      TeacherService.invalidateCache();
      toast.success('Teacher removed');
      setTeachers((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      toast.error(err.message || 'Could not remove teacher');
    }
  };

  const startEdit = (t) => {
    setEditingId(t.id);
    setLoginEditId(null);
    setEditForm({
      name: t.name || '',
      phone: t.phone || '',
      qualification: t.qualification || '',
      classesTaught: t.classesTaught || [],
      subjectsTaught: t.subjectsTaught || [],
      monthlySalary: salaries[t.id] ?? '',
    });
  };
  const cancelEdit = () => { setEditingId(null); setEditForm({}); };
  const handleEditChange = (e) => setEditForm({ ...editForm, [e.target.name]: e.target.value });
  const toggleEditClass = (id) => setEditForm((f) => ({
    ...f,
    classesTaught: f.classesTaught.includes(id) ? f.classesTaught.filter((x) => x !== id) : [...f.classesTaught, id],
  }));
  const toggleEditSubject = (s) => setEditForm((f) => ({
    ...f,
    subjectsTaught: f.subjectsTaught.includes(s) ? f.subjectsTaught.filter((x) => x !== s) : [...f.subjectsTaught, s],
  }));

  const saveEdit = async (id) => {
    setSaving(true);
    try {
      const { monthlySalary, ...profileFields } = editForm;
      await TeacherService.update(id, profileFields);
      // Keep the lightweight users/{uid} profile (navbar/login lookups, and
      // anything else that reads the auth profile) in sync too — teachers/
      // {uid} (updated just above) is the source of truth teacher pages
      // actually read from directly, but mirroring it here means nothing
      // that still relies on the users/{uid} copy is left stale either.
      await updateDoc(doc(db, COLLECTIONS.USERS, id), {
        name: editForm.name,
        phone: editForm.phone,
        qualification: editForm.qualification,
        classesTaught: editForm.classesTaught,
        subjectsTaught: editForm.subjectsTaught,
      }).catch(() => {});
      if (isOwner && monthlySalary !== '') {
        await TeacherService.setSalary(id, monthlySalary, currentUser?.uid);
        setSalaries((prev) => ({ ...prev, [id]: Number(monthlySalary) || 0 }));
      }
      toast.success('Teacher updated');
      cancelEdit();
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startLoginEdit = (t) => {
    setLoginEditId(t.id);
    setLoginForm({ email: t.email || '', password: '' });
  };
  const cancelLoginEdit = () => { setLoginEditId(null); setLoginForm({ email: '', password: '' }); };

  const saveLogin = async (t) => {
    const emailChanged = loginForm.email && loginForm.email.trim() !== (t.email || '');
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
        uid: t.id, // teacher doc id === Firebase Auth uid throughout this app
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

  if (!allowed) {
    return (
      <div className="card">
        <h3><TeachersIcon size={17} /> Teachers</h3>
        <p className="muted">You don't have permission to manage teacher accounts. Ask the owner to grant this from Staff Permissions.</p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading teachers..." />;

  return (
    <div>
      <div className="section-title"><TeachersIcon size={20} /> Teachers</div>
      <div className="card">
        <h3><PlusIcon size={16} /> Add a new teacher</h3>
        <p className="muted">Creates the teacher's login account and profile in one step.</p>
        <form onSubmit={handleCreate}>
          <div className="grid grid-2">
            <div className="form-group"><label>Full name</label><input name="name" value={form.name} onChange={handleChange} required /></div>
            <div className="form-group"><label>Email (login)</label><input type="email" name="email" value={form.email} onChange={handleChange} required /></div>
            <div className="form-group"><label>Temporary password</label><input name="password" value={form.password} onChange={handleChange} required minLength={6} /></div>
            <div className="form-group"><label>Phone</label><input name="phone" value={form.phone} onChange={handleChange} /></div>
            <div className="form-group"><label>Qualification</label><input name="qualification" value={form.qualification} onChange={handleChange} placeholder="e.g. B.Ed, M.Sc Mathematics" /></div>
            {isOwner && (
              <div className="form-group">
                <label>Monthly salary <span className="faint">(only visible to owner)</span></label>
                <input type="number" name="monthlySalary" value={form.monthlySalary} onChange={handleChange} placeholder="e.g. 25000" min="0" />
              </div>
            )}
          </div>
          <div className="grid grid-2">
            <div className="form-group">
              <label>Classes this teacher will teach</label>
              <CheckboxGroup
                options={classOptions}
                selected={form.classesTaught}
                onToggle={toggleCreateClass}
                emptyLabel="No classes set up yet — add classes first under Classes & Subjects."
              />
            </div>
            <div className="form-group">
              <label>Subjects this teacher will teach</label>
              <CheckboxGroup
                options={subjectOptions}
                selected={form.subjectsTaught}
                onToggle={toggleCreateSubject}
                emptyLabel="No subjects found yet — tick Custom below to add one for this teacher, or add subjects to a class first under Classes & Subjects."
                allowCustom
              />
            </div>
          </div>
          <button className="btn" disabled={submitting}>{submitting ? 'Creating...' : 'Create Teacher Login'}</button>
        </form>
      </div>

      <div className="card">
        <h3><TeachersIcon size={17} /> All teachers ({visibleTeachers.length} of {teachers.length})</h3>
        <FilterBar
          fields={[
            {
              key: 'search', type: 'search', label: 'Search', value: search, onChange: setSearch,
              placeholder: 'Search by name, email or phone', wide: true,
            },
            {
              key: 'class', type: 'select', label: 'Class', value: classFilter, onChange: setClassFilter,
              options: [{ value: '', label: 'All classes' }, ...classes.map((c) => ({ value: c.id, label: c.name }))],
            },
          ]}
          onClear={() => { setSearch(''); setClassFilter(''); }}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th><th>Qualification</th><th>Classes</th><th>Subjects</th><th>Phone</th>
                {isOwner && <th>Salary</th>}
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleTeachers.map((t) => {
                const classNames = (t.classesTaught || [])
                  .map((cid) => classes.find((c) => c.id === cid)?.name)
                  .filter(Boolean);
                const subjectNames = t.subjectsTaught?.length ? t.subjectsTaught : (t.subject ? [t.subject] : []);
                return (
                  <React.Fragment key={t.id}>
                    <tr>
                      <td>{t.name}</td>
                      <td>{t.qualification || '—'}</td>
                      <td>{classNames.length ? classNames.join(', ') : '—'}</td>
                      <td>{subjectNames.length ? subjectNames.join(', ') : '—'}</td>
                      <td>{t.phone || '—'}</td>
                      {isOwner && (
                        <td>{salaries[t.id] != null ? `₹${Number(salaries[t.id]).toLocaleString('en-IN')}` : '—'}</td>
                      )}
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                          <button className="icon-btn" onClick={() => (editingId === t.id ? cancelEdit() : startEdit(t))} title="Edit">
                            <EditIcon size={15} />
                          </button>
                          <button className="icon-btn" onClick={() => (loginEditId === t.id ? cancelLoginEdit() : startLoginEdit(t))} title="Manage login (email / password)">
                            <LockIcon size={15} />
                          </button>
                          <button className="icon-btn danger" onClick={() => handleRemove(t.id)} title="Remove">
                            <TrashIcon size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {editingId === t.id && (
                      <tr>
                        <td colSpan={isOwner ? 7 : 6}>
                          <div className="card" style={{ margin: '8px 0', background: 'var(--surface-2)' }}>
                            <div className="grid grid-3">
                              <div className="form-group"><label>Full name</label><input name="name" value={editForm.name} onChange={handleEditChange} /></div>
                              <div className="form-group"><label>Qualification</label><input name="qualification" value={editForm.qualification} onChange={handleEditChange} /></div>
                              <div className="form-group"><label>Phone</label><input name="phone" value={editForm.phone} onChange={handleEditChange} /></div>
                            </div>
                            {isOwner && (
                              <div className="form-group" style={{ maxWidth: 260 }}>
                                <label><FeesIcon size={13} /> Monthly salary <span className="faint">(owner-only)</span></label>
                                <input type="number" name="monthlySalary" value={editForm.monthlySalary} onChange={handleEditChange} min="0" />
                              </div>
                            )}
                            <div className="grid grid-2">
                              <div className="form-group">
                                <label>Classes taught</label>
                                <CheckboxGroup options={classOptions} selected={editForm.classesTaught || []} onToggle={toggleEditClass} emptyLabel="No classes set up yet." />
                              </div>
                              <div className="form-group">
                                <label>Subjects taught</label>
                                <CheckboxGroup
                                  options={subjectOptions}
                                  selected={editForm.subjectsTaught || []}
                                  onToggle={toggleEditSubject}
                                  emptyLabel="No subjects found. Tick Custom below to add one for this teacher."
                                  allowCustom
                                />
                              </div>
                            </div>
                            <p className="faint" style={{ marginTop: -6, marginBottom: 12 }}>
                              To change this teacher's login email or password, use the <LockIcon size={12} /> button in the row above instead.
                            </p>
                            <div style={{ display: 'flex', gap: 10 }}>
                              <button className="btn sm" onClick={() => saveEdit(t.id)} disabled={saving}>
                                <CheckCircleIcon size={14} /> {saving ? 'Saving...' : 'Save changes'}
                              </button>
                              <button className="btn secondary sm" onClick={cancelEdit}>Cancel</button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}

                    {loginEditId === t.id && (
                      <tr>
                        <td colSpan={isOwner ? 7 : 6}>
                          <div className="card" style={{ margin: '8px 0', background: 'var(--surface-2)' }}>
                            <h4 style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 0 }}>
                              <LockIcon size={14} /> Manage login for {t.name}
                            </h4>
                            <p className="faint" style={{ marginTop: -4 }}>
                              No UID needed — this updates the account directly using the teacher record you're already viewing.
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
                              <button className="btn sm" onClick={() => saveLogin(t)} disabled={loginSaving}>
                                <CheckCircleIcon size={14} /> {loginSaving ? 'Saving...' : 'Update login'}
                              </button>
                              <button className="btn secondary sm" onClick={cancelLoginEdit}>Cancel</button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
