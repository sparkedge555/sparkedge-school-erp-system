import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeo, SITE_URL } from '../../utils/seo';
import { SCHOOL_NAME, CLASS_LEVELS } from '../../utils/constants';
import { AnnouncementService } from '../../services/announcementService';
import RevealOnScroll from '../../components/public/RevealOnScroll';
import { HeroIllustration } from '../../components/public/Illustrations';
import {
  StudentsIcon, TeachersIcon, FeesIcon, ResultsIcon, TransportIcon, CertificatesIcon,
  AnnouncementsIcon, ShieldIcon, ChevronRightIcon, CheckCircleIcon, DashboardIcon,
} from '../../components/icons/Icons';

const FEATURES = [
  { icon: StudentsIcon, title: 'Experienced Faculty', text: 'Qualified, caring teachers focused on every child\u2019s individual growth — academic and personal.' },
  { icon: ResultsIcon, title: 'Strong Academic Track Record', text: 'Consistent board results and a curriculum that balances concepts, practice and application.' },
  { icon: TransportIcon, title: 'Safe School Transport', text: 'GPS-tracked buses on well-planned routes, with attendants on every trip for younger students.' },
  { icon: FeesIcon, title: 'Transparent Fees', text: 'A clear, published fee structure with no hidden charges — see exactly what you pay for.' },
  { icon: CertificatesIcon, title: 'Co-curricular & Certificates', text: 'Sports, arts and clubs alongside academics, with certificates that recognise real achievement.' },
  { icon: ShieldIcon, title: 'Safe & Secure Campus', text: 'Monitored campus access, trained staff, and a digital ERP that keeps parents informed in real time.' },
];

const STATS = [
  { value: '25+', label: 'Years of Excellence' },
  { value: '3,000+', label: 'Students Enrolled' },
  { value: '150+', label: 'Qualified Teachers' },
  { value: '98%', label: 'Board Result Rate' },
];

function formatDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return { day: d.getDate(), month: d.toLocaleString('en-US', { month: 'short' }) };
}

export default function Home() {
  const [notices, setNotices] = useState([]);
  const [loadingNotices, setLoadingNotices] = useState(true);

  useSeo({
    title: `${SCHOOL_NAME} — Admissions Open, Results & School Life`,
    description: `${SCHOOL_NAME} offers quality education from Pre-Primary to Class 12 with experienced faculty, safe transport, transparent fees and a modern digital ERP for parents and students.`,
    path: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'School',
      name: SCHOOL_NAME,
      url: SITE_URL,
      description: 'A K-12 school offering quality education with modern digital administration.',
    },
  });

  useEffect(() => {
    AnnouncementService.listPublic(3)
      .then(setNotices)
      .catch(() => setNotices([]))
      .finally(() => setLoadingNotices(false));
  }, []);

  return (
    <>
      {/* ---------------- Hero ---------------- */}
      <section className="pub-hero">
        <div className="pub-hero-inner">
          <div className="pub-hero-copy">
            <span className="pub-eyebrow"><AnnouncementsIcon size={13} /> Admissions Open for 2026-27</span>
            <h1>Where every child’s <span className="accent">potential</span> finds its future.</h1>
            <p>
              {SCHOOL_NAME} blends strong academics with character-building, sports and the arts —
              taught by faculty who know every student by name, and backed by a modern digital
              ERP that keeps you always in the loop.
            </p>
            <div className="pub-hero-cta">
              <Link to="/admission" className="pub-btn pub-btn-primary pub-btn-lg">
                Apply for Admission <ChevronRightIcon size={16} />
              </Link>
              <Link to="/about" className="pub-btn pub-btn-secondary pub-btn-lg">Learn More</Link>
            </div>
            <p style={{ fontSize: 13.5, marginBottom: 30 }}>
              Already a student, parent or staff member?{' '}
              <Link to="/login" style={{ color: 'var(--pub-primary-2)', fontWeight: 700 }}>Login to your portal <ChevronRightIcon size={12} style={{ verticalAlign: -1 }} /></Link>
            </p>
            <div className="pub-hero-stats">
              {STATS.map((s) => (
                <div className="pub-hero-stat" key={s.label}>
                  <strong>{s.value}</strong>
                  <span>{s.label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="pub-hero-art">
            <span className="pub-hero-blob b1" />
            <span className="pub-hero-blob b2" />
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* ---------------- Stat band ---------------- */}
      <div className="pub-section tight">
        <RevealOnScroll>
          <div className="pub-stat-band">
            {STATS.map((s) => (
              <div className="stat" key={s.label}>
                <strong>{s.value}</strong>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        </RevealOnScroll>
      </div>

      {/* ---------------- Features ---------------- */}
      <section className="pub-section">
        <RevealOnScroll as="div" className="pub-section-head">
          <span className="pub-eyebrow">Why Choose Us</span>
          <h2>Everything a growing student needs</h2>
          <p>From the classroom to the school bus, every part of {SCHOOL_NAME} is built around student wellbeing and results.</p>
        </RevealOnScroll>
        <div className="pub-grid cols-3">
          {FEATURES.map((f, i) => (
            <RevealOnScroll key={f.title} delay={i * 70}>
              <div className="pub-card">
                <div className="pub-card-icon"><f.icon size={22} /></div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            </RevealOnScroll>
          ))}
        </div>
      </section>

      {/* ---------------- Academic ladder ---------------- */}
      <section className="pub-section tight">
        <RevealOnScroll as="div" className="pub-section-head">
          <span className="pub-eyebrow">Academics</span>
          <h2>Pre-Primary through Class 12</h2>
          <p>A single, connected campus journey — from a child’s very first classroom to their board exams.</p>
        </RevealOnScroll>
        <RevealOnScroll>
          <div className="pub-card" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 14px', justifyContent: 'center', padding: '24px' }}>
            {CLASS_LEVELS.map((c) => (
              <span
                key={c}
                style={{
                  padding: '8px 16px', borderRadius: 30, fontSize: 13.5, fontWeight: 600,
                  background: 'var(--pub-surface-tint)', border: '1px solid var(--pub-border)', color: 'var(--pub-ink-soft)',
                }}
              >
                {c}
              </span>
            ))}
          </div>
        </RevealOnScroll>
      </section>

      {/* ---------------- Notices preview ---------------- */}
      <section className="pub-section">
        <RevealOnScroll as="div" className="pub-section-head">
          <span className="pub-eyebrow">Stay Updated</span>
          <h2>Latest Notices</h2>
          <p>Announcements published by the school office, visible to everyone — no login needed.</p>
        </RevealOnScroll>

        <RevealOnScroll>
          <div className="pub-card" style={{ maxWidth: 760, margin: '0 auto' }}>
            {loadingNotices ? (
              <p className="muted" style={{ textAlign: 'center', padding: '20px 0' }}>Loading notices...</p>
            ) : notices.length === 0 ? (
              <div className="pub-empty">
                <AnnouncementsIcon size={30} />
                <p>No public notices right now — check back soon.</p>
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

        <RevealOnScroll>
          <div style={{ textAlign: 'center', marginTop: 26 }}>
            <Link to="/notice" className="pub-btn pub-btn-secondary">View All Notices <ChevronRightIcon size={15} /></Link>
          </div>
        </RevealOnScroll>
      </section>

      {/* ---------------- Why ERP / parent portal teaser ---------------- */}
      <section className="pub-section tight">
        <RevealOnScroll>
          <div className="pub-info-block">
            <div>
              <span className="pub-eyebrow"><DashboardIcon size={13} /> Digital Campus</span>
              <h2 style={{ fontSize: 30, marginBottom: 14 }}>Real-time access for parents, teachers & students</h2>
              <p style={{ marginBottom: 6 }}>
                Every family gets a secure portal login to track attendance, results, fee status
                and school announcements — no more waiting for the next PTM to know how your
                child is doing.
              </p>
              <ul className="pub-value-list">
                <li><CheckCircleIcon size={17} /> Live attendance & exam results</li>
                <li><CheckCircleIcon size={17} /> Online fee payment & receipts</li>
                <li><CheckCircleIcon size={17} /> Direct messages with teachers</li>
                <li><CheckCircleIcon size={17} /> Downloadable marksheets & certificates</li>
              </ul>
              <div style={{ marginTop: 24 }}>
                <Link to="/login" className="pub-btn pub-btn-primary">Go to Portal Login <ChevronRightIcon size={15} /></Link>
              </div>
            </div>
            <div className="pub-digital-campus-art">
              <TeachersIcon size={220} style={{ color: 'var(--pub-primary)', opacity: 0.12, width: '100%', height: 'auto' }} />
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* ---------------- CTA ---------------- */}
      <section className="pub-section">
        <RevealOnScroll>
          <div className="pub-cta-banner">
            <h2>Ready to give your child the best start?</h2>
            <p>Admissions for the 2026-27 session are open now. Seats are limited by class.</p>
            <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/admission" className="pub-btn pub-btn-primary pub-btn-lg">Start Application</Link>
              <Link to="/contact" className="pub-btn pub-btn-secondary pub-btn-lg">Talk to Us</Link>
            </div>
          </div>
        </RevealOnScroll>
      </section>
    </>
  );
}
