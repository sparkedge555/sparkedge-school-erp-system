import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { MessageService } from '../../services/messageService';
import { StudentMessageService } from '../../services/studentMessageService';
import { useAuth } from '../../context/AuthContext';
import Loader from '../../components/Loader';
import StudentMessageThread from '../../components/StudentMessageThread';
import { MailIcon } from '../../components/icons/Icons';

export default function Messages() {
  const { currentUser, profile } = useAuth();
  const [items, setItems] = useState([]);
  const [studentThreads, setStudentThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingThreadId, setDeletingThreadId] = useState(null);

  const load = () => Promise.all([
    MessageService.forRecipient(currentUser.uid),
    StudentMessageService.forTeacher(currentUser.uid),
  ]).then(([m, st]) => { setItems(m); setStudentThreads(st); }).finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const openMessage = async (m) => {
    if (!m.read) {
      await MessageService.markRead(m.id);
      setItems((prev) => prev.map((i) => (i.id === m.id ? { ...i, read: true } : i)));
    }
  };

  const handleThreadReply = async (threadId, body) => {
    try {
      await StudentMessageService.reply(threadId, {
        body, senderId: currentUser.uid, senderName: profile?.name || 'Teacher', senderRole: 'teacher',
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

  if (loading) return <Loader label="Loading messages..." />;

  return (
    <div>
      <div className="card">
        <h3><MailIcon size={17} /> Messages from owner/admin</h3>
        {items.length === 0 && <p className="muted">Nothing here yet.</p>}
        {items.map((m) => (
          <div
            className="list-item"
            key={m.id}
            onClick={() => openMessage(m)}
            style={{ cursor: m.read ? 'default' : 'pointer' }}
          >
            <div>
              <strong>{m.subject || '(no subject)'}</strong>
              {!m.read && <span className="badge primary" style={{ marginLeft: 8 }}>New</span>}
              <div className="muted">{m.body}</div>
              <div className="muted">From: {m.senderName || 'Owner/Admin'} · {new Date(m.createdAt).toLocaleString()}</div>
            </div>
          </div>
        ))}
      </div>

      <h3 style={{ marginTop: 20 }}><MailIcon size={17} /> Student messages</h3>
      <p className="muted" style={{ marginTop: -6, marginBottom: 12 }}>
        Only messages a student specifically addressed to you (as their subject teacher, or "all my
        teachers") show up here.
      </p>
      {studentThreads.length === 0 && (
        <div className="card"><p className="muted">No student messages addressed to you yet.</p></div>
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
