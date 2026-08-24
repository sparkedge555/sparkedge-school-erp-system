import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ClassService } from '../../services/classService';
import { CLASS_LEVELS, defaultSubjectsForClass } from '../../utils/constants';
import { useAuth } from '../../context/AuthContext';
import Loader from '../../components/Loader';
import {
  ClassesIcon, PlusIcon, EditIcon, TrashIcon, CheckCircleIcon, SparkIcon,
} from '../../components/icons/Icons';

export default function Classes() {
  const { role, hasPermission } = useAuth();
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: '', sections: 'A', subjects: [] });
  const [subjectDraft, setSubjectDraft] = useState('');
  const [showForm, setShowForm] = useState(false);

  const allowed = hasPermission('MANAGE_CLASSES');

  const load = async () => {
    setLoading(true);
    const list = await ClassService.list();
    setClasses(list);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const resetForm = () => {
    setForm({ name: '', sections: 'A', subjects: [] });
    setSubjectDraft('');
    setEditingId(null);
    setShowForm(false);
  };

  const startCreate = () => {
    resetForm();
    setShowForm(true);
  };

  const startEdit = (cls) => {
    setEditingId(cls.id);
    setForm({
      name: cls.name,
      sections: (cls.sections || ['A']).join(', '),
      subjects: cls.subjects || [],
    });
    setShowForm(true);
  };

  const handleNameChange = (name) => {
    setForm((f) => ({
      ...f,
      name,
      // Only auto-fill subjects for a brand new class, not while editing.
      subjects: editingId ? f.subjects : defaultSubjectsForClass(name),
    }));
  };

  const addSubject = () => {
    const s = subjectDraft.trim();
    if (!s) return;
    if (form.subjects.includes(s)) return toast.error('Subject already added');
    setForm((f) => ({ ...f, subjects: [...f.subjects, s] }));
    setSubjectDraft('');
  };

  const removeSubject = (s) => {
    setForm((f) => ({ ...f, subjects: f.subjects.filter((x) => x !== s) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Class name is required');
    const payload = {
      name: form.name.trim(),
      sections: form.sections.split(',').map((s) => s.trim()).filter(Boolean),
      subjects: form.subjects,
      order: CLASS_LEVELS.indexOf(form.name.trim()),
    };
    try {
      if (editingId) {
        await ClassService.update(editingId, payload);
        toast.success('Class updated');
      } else {
        await ClassService.create(payload);
        toast.success('Class added');
      }
      resetForm();
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (cls) => {
    if (!window.confirm(`Delete "${cls.name}"? This cannot be undone.`)) return;
    try {
      await ClassService.remove(cls.id);
      toast.success('Class deleted');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const created = await ClassService.seedDefaults(classes);
      toast.success(created > 0 ? `Added ${created} classes (Play → Class 12)` : 'All classes already exist');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSeeding(false);
    }
  };

  if (loading) return <Loader label="Loading classes..." />;

  return (
    <div>
      <div className="section-title"><ClassesIcon size={20} /> Classes &amp; Subjects</div>

      {allowed && (
        <div className="card">
          <div className="card-header">
            <h3><ClassesIcon size={17} /> {editingId ? 'Edit class' : 'Add a class'}</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn secondary sm" onClick={handleSeed} disabled={seeding}>
                <SparkIcon size={14} /> {seeding ? 'Setting up...' : 'Setup Play → Class 12'}
              </button>
              {!showForm && (
                <button className="btn sm" onClick={startCreate}><PlusIcon size={14} /> Add Class</button>
              )}
            </div>
          </div>

          {!showForm && (
            <p className="muted">
              Click <b>"Setup Play → Class 12"</b> once to instantly create every class from Play group
              through Class 12, each pre-filled with a default subject list. You can edit any class afterwards.
            </p>
          )}

          {showForm && (
            <form onSubmit={handleSubmit}>
              <div className="grid grid-2">
                <div className="form-group">
                  <label>Class name</label>
                  <input
                    list="class-levels"
                    value={form.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. Class 6"
                    required
                  />
                  <datalist id="class-levels">
                    {CLASS_LEVELS.map((c) => <option key={c} value={c} />)}
                  </datalist>
                </div>
                <div className="form-group">
                  <label>Sections (comma separated)</label>
                  <input
                    value={form.sections}
                    onChange={(e) => setForm({ ...form, sections: e.target.value })}
                    placeholder="A, B, C"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Subjects</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={subjectDraft}
                    onChange={(e) => setSubjectDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSubject(); } }}
                    placeholder="Type a subject and press Enter"
                  />
                  <button type="button" className="btn secondary sm" onClick={addSubject}><PlusIcon size={14} /> Add</button>
                </div>
                <div className="subject-tags">
                  {form.subjects.length === 0 && <span className="faint">No subjects added yet.</span>}
                  {form.subjects.map((s) => (
                    <span className="subject-tag" key={s}>
                      {s}
                      <button type="button" onClick={() => removeSubject(s)} title="Remove">×</button>
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn"><CheckCircleIcon size={15} /> {editingId ? 'Save changes' : 'Create class'}</button>
                <button type="button" className="btn secondary" onClick={resetForm}>Cancel</button>
              </div>
            </form>
          )}
        </div>
      )}

      <div className="card">
        <h3><ClassesIcon size={17} /> All classes ({classes.length})</h3>
        {classes.length === 0 && (
          <div className="empty-state">
            <ClassesIcon size={30} />
            <p>No classes yet. {allowed ? 'Add one above, or use the one-click setup.' : 'Ask an owner/admin to set up classes.'}</p>
          </div>
        )}
        <div className="grid grid-3">
          {classes.map((cls) => (
            <div className="card class-card" key={cls.id} style={{ marginBottom: 0 }}>
              <div className="class-card-top">
                <div>
                  <div className="class-name">{cls.name}</div>
                  <div className="faint">Sections: {(cls.sections || []).join(', ') || '—'}</div>
                </div>
                {allowed && (
                  <div className="class-actions">
                    <button className="icon-btn" onClick={() => startEdit(cls)} title="Edit"><EditIcon size={15} /></button>
                    <button className="icon-btn danger" onClick={() => handleDelete(cls)} title="Delete"><TrashIcon size={15} /></button>
                  </div>
                )}
              </div>
              <div className="subject-tags">
                {(cls.subjects || []).length === 0 && <span className="faint">No subjects set.</span>}
                {(cls.subjects || []).map((s) => <span className="chip" key={s}>{s}</span>)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
