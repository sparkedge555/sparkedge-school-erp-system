import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { TeacherService } from '../../services/teacherService';
import { MessageService } from '../../services/messageService';
import { StudentMessageService } from '../../services/studentMessageService';
import { useAuth } from '../../context/AuthContext';
import Loader from '../../components/Loader';
import StudentMessageThread from '../../components/StudentMessageThread';
import { MailIcon, PlusIcon } from '../../components/icons/Icons';

/**
 * Lets the owner/staff send a personal, one-to-one message to a specific
 * teacher — separate from Announcements (which broadcast to a group). The
 * message shows up on that teacher's own Dashboard / Messages page only.
 */
export default function Messages() {
  const { currentUser, profile } = useAuth();
  const [teachers, setTeachers] = useState([]);
  const [sent, setSent] = useState([]);
  const [studentThreads, setStudentThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [deletingThreadId, setDeletingThreadId] = useState(null);
  const [form, setForm] = useState({ recipientId: '', subject: '', body: '' });

  const load = () => Promise.all([
    TeacherService.list(),
    MessageService.sentBy(currentUser.uid),
    StudentMessageService.forOwner(),
  ]).then(([t, m, st]) => { setTeachers(t); setSent(m); setStudentThreads(st); }).finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!form.recipientId) return toast.error('Choose a teacher to message');
    setSending(true);
    try {
      const teacher = teachers.find((t) => t.id === form.recipientId);
      await MessageService.send({
        recipientId: form.recipientId,
        recipientName: teacher?.name || '',
        subject: form.subject,
        body: form.body,
      }, { uid: currentUser.uid, name: profile?.name, email: currentUser.email });
      toast.success('Message sent');
      setForm({ recipientId: '', subject: '', body: '' });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleThreadReply = async (threadId, body) => {
    try {
      await StudentMessageService.reply(threadId, {
        body, senderId: currentUser.uid, senderName: profile?.name || 'Owner/Admin', senderRole: 'owner',
      });
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleThreadDelete = async (thread) => {
    const ok = window.confirm('Delete this student message thread? This cannot be undone.');
    if (!ok) return;
    setDeletingThreadId(thread.id);
    try {
      await StudentMessageService.remove(thread.id);
      toast.success('Deleted');
      setStudentThreads((prev) => prev.filter((t) => t.id !== thread.id));
    } catch (err) {
      toast.error(err.message || 'Could not delete this thread');
    } finally {
      setDeletingThreadId(null);
    }
  };

  if (loading) return <Loader label="Loading..." />;

  return (
    <div>
      <div className="card">
        <h3><PlusIcon size={17} /> Message a teacher</h3>
        {teachers.length === 0 ? (
          <p className="muted">No teacher accounts yet — add one from the Teachers page first.</p>
        ) : (
          <form onSubmit={handleSend}>
            <div className="form-group" style={{ maxWidth: 320 }}>
              <label>Teacher</label>
              <select value={form.recipientId} onChange={(e) => setForm({ ...form, recipientId: e.target.value })} required>
                <option value="" disabled>Select teacher</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Subject (optional)</label><input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
            <div className="form-group"><label>Message</label><textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required /></div>
            <button className="btn" disabled={sending}>{sending ? 'Sending...' : 'Send message'}</button>
          </form>
        )}
      </div>

      <div className="card">
        <h3><MailIcon size={17} /> Sent messages</h3>
        {sent.length === 0 && <p className="muted">You haven't sent anyone a message yet.</p>}
        {sent.map((m) => (
          <div className="list-item" key={m.id}>
            <div>
              <strong>{m.subject || '(no subject)'}</strong>
              <div className="muted">To: {m.recipientName || 'Teacher'}</div>
              <div className="muted">{m.body}</div>
              <div className="muted">
                {new Date(m.createdAt).toLocaleString()}
                {' · '}<span className={`badge ${m.read ? 'success' : 'neutral'}`}>{m.read ? 'Read' : 'Unread'}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <h3 style={{ marginTop: 20 }}><MailIcon size={17} /> Student messages</h3>
      <p className="muted" style={{ marginTop: -6, marginBottom: 12 }}>
        Every message a student sends shows up here, however they addressed it — a subject teacher or
        "all teachers" only sees the ones a student specifically sent to them.
      </p>
      {studentThreads.length === 0 && (
        <div className="card"><p className="muted">No student messages yet.</p></div>
      )}
      {studentThreads.map((t) => (
        <StudentMessageThread
          key={t.id}
          thread={t}
          viewerId={currentUser.uid}
          showStudentMeta
          onReply={handleThreadReply}
          onDelete={handleThreadDelete}
          deleting={deletingThreadId === t.id}
        />
      ))}
    </div>
  );
}
