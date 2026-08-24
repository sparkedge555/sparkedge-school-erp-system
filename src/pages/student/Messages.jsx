import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { StudentMessageService } from '../../services/studentMessageService';
import { TeacherService } from '../../services/teacherService';
import { ClassService } from '../../services/classService';
import { StudentService } from '../../services/studentService';
import { useAuth } from '../../context/AuthContext';
import { OWNER_RECIPIENT, ALL_TEACHERS_RECIPIENT, resolveRecipient } from '../../utils/messageRecipients';
import Loader from '../../components/Loader';
import StudentMessageThread from '../../components/StudentMessageThread';
import { MailIcon, PlusIcon } from '../../components/icons/Icons';

export default function StudentMessages() {
  const { currentUser, profile } = useAuth();
  const [studentRecord, setStudentRecord] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [classSubjects, setClassSubjects] = useState([]);
  const [className, setClassName] = useState('');
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [form, setForm] = useState({ recipient: OWNER_RECIPIENT, topic: '', body: '' });

  const load = async () => {
    setLoading(true);
    try {
      const [record, allTeachers, allClasses, myThreads] = await Promise.all([
        StudentService.get(currentUser.uid),
        TeacherService.list(),
        ClassService.list(),
        StudentMessageService.forStudent(currentUser.uid),
      ]);
      setStudentRecord(record);
      setTeachers(allTeachers);
      const cls = allClasses.find((c) => c.id === record?.classId);
      setClassSubjects(cls?.subjects || []);
      setClassName(cls?.name || '');
      setThreads(myThreads);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [currentUser.uid]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!form.body.trim()) return toast.error('Write a message first');
    setSending(true);
    try {
      const resolved = resolveRecipient(form.recipient, teachers, studentRecord?.classId);
      await StudentMessageService.send({
        studentId: currentUser.uid,
        studentName: studentRecord?.name || profile?.name || '',
        classId: studentRecord?.classId || '',
        className,
        topic: form.topic,
        body: form.body.trim(),
        ...resolved,
      });
      toast.success('Message sent');
      setForm({ recipient: OWNER_RECIPIENT, topic: '', body: '' });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleReply = async (threadId, body) => {
    try {
      await StudentMessageService.reply(threadId, {
        body, senderId: currentUser.uid, senderName: studentRecord?.name || profile?.name, senderRole: 'student',
      });
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (thread) => {
    const ok = window.confirm('Delete this message thread? This cannot be undone.');
    if (!ok) return;
    setDeletingId(thread.id);
    try {
      await StudentMessageService.remove(thread.id);
      toast.success('Deleted');
      setThreads((prev) => prev.filter((t) => t.id !== thread.id));
    } catch (err) {
      toast.error(err.message || 'Could not delete this thread');
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) return <Loader label="Loading messages..." />;

  return (
    <div>
      <div className="section-title"><MailIcon size={20} /> Message the School</div>

      <div className="card">
        <h3><PlusIcon size={17} /> Send a message</h3>
        <p className="muted">
          The owner/school office always sees every message you send here. If you address it to a
          specific subject teacher or "all my teachers", they'll see it too — otherwise only the office does.
        </p>
        <form onSubmit={handleSend}>
          <div className="grid grid-2" style={{ maxWidth: 600 }}>
            <div className="form-group">
              <label>Send to</label>
              <select value={form.recipient} onChange={(e) => setForm({ ...form, recipient: e.target.value })}>
                <option value={OWNER_RECIPIENT}>Owner / School Office only</option>
                <option value={ALL_TEACHERS_RECIPIENT}>All my teachers</option>
                {classSubjects.map((s) => <option key={s} value={s}>{s} Teacher</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Subject <span className="faint">(optional)</span></label>
              <input value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="e.g. Doubt in homework" />
            </div>
          </div>
          <div className="form-group" style={{ maxWidth: 600 }}>
            <label>Message</label>
            <textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required />
          </div>
          <button className="btn" disabled={sending}>{sending ? 'Sending...' : 'Send message'}</button>
        </form>
      </div>

      <h3 style={{ marginTop: 20 }}><MailIcon size={17} /> My messages</h3>
      {threads.length === 0 && (
        <div className="card">
          <p className="muted">You haven't sent any messages yet.</p>
        </div>
      )}
      {threads.map((t) => (
        <StudentMessageThread
          key={t.id}
          thread={t}
          viewerId={currentUser.uid}
          onReply={handleReply}
          onDelete={handleDelete}
          deleting={deletingId === t.id}
        />
      ))}
    </div>
  );
}
