import React, { useState } from 'react';
import { MailIcon, TrashIcon } from './icons/Icons';

/**
 * One student support-message thread: the original message, every reply so
 * far, a reply box (if `onReply` is passed), and a delete button (if
 * `onDelete` is passed). Used as-is by the student, teacher, and owner
 * Messages pages — only which callbacks/meta get passed in differs.
 *
 * `viewerId` is used purely to label a reply "You" vs the sender's name.
 */
export default function StudentMessageThread({
  thread, viewerId, showStudentMeta = false, onReply, onDelete, deleting = false,
}) {
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const submitReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !onReply) return;
    setSending(true);
    try {
      await onReply(thread.id, replyText.trim());
      setReplyText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <h4><MailIcon size={15} /> {thread.topic || '(no subject)'}</h4>
        <span className="badge neutral">To: {thread.recipientLabel || 'Owner / School Office'}</span>
      </div>
      {showStudentMeta && (
        <p className="faint" style={{ marginTop: -6 }}>
          {thread.studentName || thread.studentId} · {thread.className || ''}
        </p>
      )}
      <p className="muted" style={{ marginTop: -6 }}>{new Date(thread.createdAt).toLocaleString()}</p>
      <p style={{ whiteSpace: 'pre-wrap' }}>{thread.body}</p>

      {(thread.replies || []).length > 0 && (
        <div style={{ marginTop: 10, borderTop: '1px solid var(--border, #333)', paddingTop: 10 }}>
          {thread.replies.map((r, i) => (
            <div key={i} style={{ marginBottom: 10 }}>
              <div className="muted" style={{ fontSize: 12 }}>
                <b>{r.senderId === viewerId ? 'You' : (r.senderName || roleLabel(r.senderRole))}</b>
                {' · '}{new Date(r.createdAt).toLocaleString()}
              </div>
              <p style={{ whiteSpace: 'pre-wrap', marginTop: 2 }}>{r.body}</p>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {onReply && (
          <form onSubmit={submitReply} style={{ flex: 1, minWidth: 220, display: 'flex', gap: 8 }}>
            <input
              style={{ flex: 1 }}
              placeholder="Write a reply..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
            />
            <button className="btn sm" disabled={sending || !replyText.trim()}>
              {sending ? 'Sending...' : 'Reply'}
            </button>
          </form>
        )}
        {onDelete && (
          <button className="icon-btn danger" title="Delete this thread" onClick={() => onDelete(thread)} disabled={deleting}>
            <TrashIcon size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

function roleLabel(role) {
  if (role === 'owner' || role === 'admin') return 'Owner / School Office';
  if (role === 'teacher') return 'Teacher';
  if (role === 'student') return 'Student';
  return 'Someone';
}
