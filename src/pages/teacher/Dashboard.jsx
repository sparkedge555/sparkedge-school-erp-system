import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClassService } from '../../services/classService';
import { AnnouncementService } from '../../services/announcementService';
import { MessageService } from '../../services/messageService';
import { useAuth } from '../../context/AuthContext';
import { useTeacherProfile } from '../../hooks/useTeacherProfile';
import { filterClassesForTeacher, isAnnouncementVisibleToTeacher } from '../../utils/teacherScope';
import Loader from '../../components/Loader';
import {
  DashboardIcon, ClassesIcon, AnnouncementsIcon, GuideIcon, MailIcon,
} from '../../components/icons/Icons';

export default function Dashboard() {
  const { currentUser } = useAuth();
  const profile = useTeacherProfile();
  const [classes, setClasses] = useState([]);
  const [notices, setNotices] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    Promise.all([
      ClassService.list(),
      AnnouncementService.listRecent(20), // fetch a few extra since teacher-visibility filtering happens client-side
      MessageService.forRecipient(currentUser.uid),
    ])
      .then(([c, n, m]) => {
        setClasses(filterClassesForTeacher(c, profile));
        setNotices(n.filter((a) => isAnnouncementVisibleToTeacher(a, profile)).slice(0, 5));
        setMessages(m.slice(0, 5));
      })
      // Previously any rejection here (e.g. a permission-denied read) still
      // reached .finally() and stopped the spinner, but left every section
      // silently empty with no indication anything had gone wrong — which
      // is indistinguishable from "the dashboard is just blank". Now it's
      // surfaced with an actual message instead.
      .catch((err) => setLoadError(err.message || 'Could not load your dashboard.'))
      .finally(() => setLoading(false));
  }, [profile, currentUser.uid]);

  const unreadCount = messages.filter((m) => !m.read).length;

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
      <div className="section-title"><DashboardIcon size={20} /> Welcome, {profile?.name}</div>
      <div className="card">
        <p className="muted">
          Subject{(profile?.subjectsTaught?.length || 0) > 1 ? 's' : ''}: {profile?.subjectsTaught?.length ? profile.subjectsTaught.join(', ') : (profile?.subject || '—')}
          &nbsp;·&nbsp; New here? Check <GuideIcon size={13} style={{ verticalAlign: -2 }} /> <b>"How to use this ERP"</b> in the sidebar.
        </p>
      </div>
      <div className="grid grid-2">
        <div className="card">
          <h3><ClassesIcon size={17} /> My classes</h3>
          {classes.length === 0
            ? <p className="muted">No classes assigned to you yet — ask the owner/admin.</p>
            : classes.map((c) => <div className="list-item" key={c.id}><span>{c.name}</span></div>)}
        </div>
        <div className="card">
          <h3><AnnouncementsIcon size={17} /> Recent announcements</h3>
          {notices.length === 0 && <p className="muted">Nothing yet.</p>}
          {notices.map((n) => (
            <div className="list-item" key={n.id}>
              <div><strong>{n.title}</strong><div className="muted">{n.message}</div></div>
            </div>
          ))}
        </div>
        <div className="card">
          <h3>
            <MailIcon size={17} /> Messages from owner/admin
            {unreadCount > 0 && <span className="badge primary" style={{ marginLeft: 8 }}>{unreadCount} new</span>}
          </h3>
          {messages.length === 0 && <p className="muted">Nothing here yet.</p>}
          {messages.map((m) => (
            <div className="list-item" key={m.id}>
              <div>
                <strong>{m.subject || '(no subject)'}</strong>
                {!m.read && <span className="badge primary" style={{ marginLeft: 8 }}>New</span>}
                <div className="muted">{m.body}</div>
                <div className="muted">From: {m.senderName || 'Owner/Admin'} · {new Date(m.createdAt).toLocaleString()}</div>
              </div>
            </div>
          ))}
          {messages.length > 0 && (
            <Link to="/teacher/messages" className="muted" style={{ display: 'inline-block', marginTop: 6 }}>
              View all messages &rarr;
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
