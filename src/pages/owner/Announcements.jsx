import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { AnnouncementService } from '../../services/announcementService';
import { ClassService } from '../../services/classService';
import { useAuth } from '../../context/AuthContext';
import Loader from '../../components/Loader';
import { AnnouncementsIcon, PlusIcon } from '../../components/icons/Icons';

export default function AnnouncementsAdmin() {
  const { currentUser, hasPermission } = useAuth();
  const allowed = hasPermission('MANAGE_ANNOUNCEMENTS');
  const [items, setItems] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ title: '', message: '', audience: 'all' });

  const load = () => Promise.all([AnnouncementService.list(), ClassService.list()])
    .then(([n, c]) => { setItems(n); setClasses(c); })
    .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    await AnnouncementService.create(form, currentUser.uid);
    toast.success('Announcement posted');
    setForm({ title: '', message: '', audience: 'all' });
    load();
  };

  const handleRemove = async (id) => {
    await AnnouncementService.remove(id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  // Teachers can also target a notice at one specific class (see
  // teacher/Announcements.jsx) — audience is that class's id in that case,
  // so resolve it to a readable name here instead of showing a raw id.
  const audienceLabel = (audience) => {
    if (audience === 'all') return 'Everyone';
    if (audience === 'students') return 'Students only';
    if (audience === 'teachers') return 'Teachers only';
    return classes.find((c) => c.id === audience)?.name || audience;
  };

  if (!allowed) {
    return (
      <div className="card">
        <h3><AnnouncementsIcon size={17} /> Announcements</h3>
        <p className="muted">You don't have permission to post announcements. Ask the owner to grant this from Staff Permissions.</p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading announcements..." />;

  return (
    <div>
      <div className="card">
        <h3><PlusIcon size={17} /> Post an announcement</h3>
        <form onSubmit={handleCreate}>
          <div className="form-group"><label>Title</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
          <div className="form-group"><label>Message</label><textarea rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required /></div>
          <div className="form-group">
            <label>Audience</label>
            <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
              <option value="all">Everyone</option>
              <option value="students">Students only</option>
              <option value="teachers">Teachers only</option>
            </select>
            <p className="faint" style={{ marginTop: 6, marginBottom: 0 }}>
              Note: teachers posting from their own portal can additionally target just one of their
              assigned classes — those show up below with the class name as the audience.
            </p>
          </div>
          <button className="btn">Post</button>
        </form>
      </div>

      <div className="card">
        <h3><AnnouncementsIcon size={17} /> All announcements</h3>
        {items.map((a) => (
          <div className="list-item" key={a.id}>
            <div>
              <strong>{a.title}</strong>
              <div className="muted">{a.message}</div>
              <div className="muted">{audienceLabel(a.audience)} · {new Date(a.createdAt).toLocaleString()}</div>
            </div>
            <button className="btn danger" onClick={() => handleRemove(a.id)}>Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}
