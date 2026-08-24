import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { AnnouncementService } from '../../services/announcementService';
import { ClassService } from '../../services/classService';
import { useAuth } from '../../context/AuthContext';
import { useTeacherProfile } from '../../hooks/useTeacherProfile';
import { filterClassesForTeacher, isAnnouncementVisibleToTeacher } from '../../utils/teacherScope';
import Loader from '../../components/Loader';
import { AnnouncementsIcon, PlusIcon, LockIcon } from '../../components/icons/Icons';

const PAGE_SIZE = 20;

export default function TeacherAnnouncements() {
  const { currentUser, hasPermission } = useAuth();
  const profile = useTeacherProfile();
  const canPost = hasPermission('MANAGE_ANNOUNCEMENTS');
  const [items, setItems] = useState([]);
  const [classes, setClasses] = useState([]);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [form, setForm] = useState({ title: '', message: '', audience: '' });
  const [posting, setPosting] = useState(false);

  // Paginated ("Load more") rather than fetching the entire history in one
  // read — with a school-wide staff of dozens to hundreds all opening this
  // page, "everyone reads the whole announcements collection every visit"
  // adds up fast as the collection grows over the school year. A bounded
  // first page keeps each visit's cost fixed regardless of history size.
  const load = () => {
    setLoading(true);
    setLoadError(null);
    return Promise.all([AnnouncementService.page(PAGE_SIZE), ClassService.list()])
      .then(([{ rows, lastDoc: cursor, hasMore: more }, c]) => {
        setItems(rows.filter((a) => isAnnouncementVisibleToTeacher(a, profile)));
        setClasses(filterClassesForTeacher(c, profile));
        setLastDoc(cursor);
        setHasMore(more);
      })
      .catch((err) => setLoadError(err.message || 'Could not load announcements.'))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [profile]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const { rows, lastDoc: cursor, hasMore: more } = await AnnouncementService.page(PAGE_SIZE, lastDoc);
      setItems((prev) => [...prev, ...rows.filter((a) => isAnnouncementVisibleToTeacher(a, profile))]);
      setLastDoc(cursor);
      setHasMore(more);
    } catch (err) {
      setLoadError(err.message || 'Could not load more announcements.');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.audience) return toast.error('Choose who this notice is for');
    setPosting(true);
    try {
      await AnnouncementService.create(form, currentUser.uid);
      toast.success('Posted');
      setForm({ title: '', message: '', audience: '' });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPosting(false);
    }
  };

  if (loading) return <Loader label="Loading..." />;

  if (loadError) {
    return (
      <div className="card">
        <p className="muted">{loadError}</p>
      </div>
    );
  }

  return (
    <div>
      {canPost ? (
        <div className="card">
          <h3><PlusIcon size={17} /> Post an announcement</h3>
          <form onSubmit={handleCreate}>
            <div className="form-group"><label>Title</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
            <div className="form-group"><label>Message</label><textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required /></div>
            <div className="form-group" style={{ maxWidth: 320 }}>
              <label>Who is this for?</label>
              <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} required>
                <option value="" disabled>Select audience</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name} (my class)</option>)}
                <option value="all">Everyone in the school</option>
              </select>
              <p className="faint" style={{ marginTop: 6, marginBottom: 0 }}>
                By default this only reaches the class you pick — choose "Everyone in the school" to notify
                every student and staff member instead.
              </p>
            </div>
            <button className="btn" disabled={posting}>{posting ? 'Posting...' : 'Post'}</button>
          </form>
        </div>
      ) : (
        <div className="card">
          <h3><LockIcon size={17} /> Post an announcement</h3>
          <p className="muted">
            You don't currently have permission to post announcements. Ask the owner to grant
            "Post announcements" for your account from Staff Permissions. You can still read
            announcements below.
          </p>
        </div>
      )}
      <div className="card">
        <h3><AnnouncementsIcon size={17} /> All announcements</h3>
        {items.length === 0 && <p className="muted">Nothing yet.</p>}
        {items.map((a) => (
          <div className="list-item" key={a.id}>
            <div>
              <strong>{a.title}</strong>
              <div className="muted">{a.message}</div>
              <div className="muted">
                {a.audience === 'all' ? 'Everyone'
                  : a.audience === 'teachers' ? 'Teachers only'
                  : a.audience === 'students' ? 'Students (school-wide)'
                  : classes.find((c) => c.id === a.audience)?.name || a.audience}
                {' · '}{new Date(a.createdAt).toLocaleString()}
              </div>
            </div>
          </div>
        ))}
        {hasMore && (
          <button type="button" className="btn secondary" onClick={loadMore} disabled={loadingMore} style={{ marginTop: 8 }}>
            {loadingMore ? 'Loading...' : 'Load more'}
          </button>
        )}
      </div>
    </div>
  );
}
