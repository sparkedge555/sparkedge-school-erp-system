import React, { useEffect, useState } from 'react';
import { useSeo } from '../../utils/seo';
import { SCHOOL_NAME } from '../../utils/constants';
import { AnnouncementService } from '../../services/announcementService';
import RevealOnScroll from '../../components/public/RevealOnScroll';
import { AnnouncementsIcon } from '../../components/icons/Icons';

function formatDate(ts) {
  if (!ts) return { day: '--', month: '' };
  const d = new Date(ts);
  return { day: d.getDate(), month: d.toLocaleString('en-US', { month: 'short' }) };
}

export default function Notice() {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);

  useSeo({
    title: 'Notices',
    description: `Latest notices and announcements from ${SCHOOL_NAME} — published by the school office for parents and the public.`,
    path: '/notice',
  });

  useEffect(() => {
    AnnouncementService.listPublic(50)
      .then(setNotices)
      .catch(() => setNotices([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="pub-section">
      <RevealOnScroll as="div" className="pub-section-head">
        <span className="pub-eyebrow"><AnnouncementsIcon size={13} /> Notice Board</span>
        <h2>Latest Notices</h2>
        <p>Announcements the school has published for everyone — no login needed to view these.</p>
      </RevealOnScroll>

      <RevealOnScroll>
        <div className="pub-card" style={{ maxWidth: 800, margin: '0 auto' }}>
          {loading ? (
            <p className="muted" style={{ textAlign: 'center', padding: '20px 0' }}>Loading notices...</p>
          ) : notices.length === 0 ? (
            <div className="pub-empty">
              <AnnouncementsIcon size={32} />
              <p>No public notices at the moment — please check back soon.</p>
            </div>
          ) : (
            notices.map((n) => {
              const d = formatDate(n.createdAt);
              return (
                <div className="pub-notice-item" key={n.id}>
                  <div className="pub-notice-date"><strong>{d.day}</strong><span>{d.month}</span></div>
                  <div className="pub-notice-body">
                    <h4>{n.title}</h4>
                    <p>{n.message}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </RevealOnScroll>
    </section>
  );
}
