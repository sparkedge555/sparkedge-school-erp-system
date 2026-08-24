import React from 'react';
import { Link } from 'react-router-dom';
import { useSeo } from '../../utils/seo';
import { SCHOOL_NAME } from '../../utils/constants';
import RevealOnScroll from '../../components/public/RevealOnScroll';
import {
  UserIcon, BookIcon, ShieldIcon, TrendUpIcon, CheckCircleIcon, ChevronRightIcon,
} from '../../components/icons/Icons';

// Placeholder content — update the name, photo and message below with the
// school's real Principal once available. Swap PRINCIPAL.photo from null to
// an image path (e.g. '/principal.jpg', dropped into /public) to replace
// the placeholder avatar with an actual photograph.
const PRINCIPAL = {
  name: 'Dr. [Principal\u2019s Name]',
  qualification: 'M.A., B.Ed., Ph.D. in Education',
  years: '15+ Years in Education Leadership',
  photo: null,
};

const HIGHLIGHTS = [
  { icon: BookIcon, title: 'Academic Vision', text: 'A curriculum that balances strong fundamentals with curiosity-driven, real-world learning.' },
  { icon: ShieldIcon, title: 'Student Wellbeing', text: 'A safe, supportive campus where every child feels seen, heard and encouraged.' },
  { icon: TrendUpIcon, title: 'Continuous Growth', text: 'Ongoing investment in teacher training, infrastructure and modern learning tools.' },
];

export default function PrincipalDesk() {
  useSeo({
    title: "Principal's Desk",
    description: `A message from the Principal of ${SCHOOL_NAME} — our vision, values and commitment to every student's growth.`,
    path: '/principal-desk',
  });

  return (
    <>
      <section className="pub-hero" style={{ paddingBottom: 0 }}>
        <div className="pub-hero-inner">
          <div className="pub-hero-copy">
            <span className="pub-eyebrow"><UserIcon size={13} /> From the Principal</span>
            <h1>A message from our <span className="accent">Principal's Desk</span></h1>
            <p>
              Welcome to {SCHOOL_NAME}. Every decision we make on this campus starts with one
              question — is this genuinely good for our students?
            </p>
          </div>
          <div className="pub-hero-art">
            <span className="pub-hero-blob b1" />
            <span className="pub-hero-blob b2" />
            <div className="pub-principal-photo-wrap">
              {PRINCIPAL.photo ? (
                <img src={PRINCIPAL.photo} alt={PRINCIPAL.name} className="pub-principal-photo" />
              ) : (
                <div className="pub-principal-photo pub-principal-photo-placeholder">
                  <UserIcon size={64} />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="pub-section">
        <RevealOnScroll>
          <div className="pub-card pub-quote-block">
            <span className="pub-quote-mark">&ldquo;</span>
            <p>
              Education is not just about preparing students for exams — it's about preparing
              them for life. At {SCHOOL_NAME}, we strive every day to nurture curious minds,
              build strong character, and give every child the confidence to chase their own
              version of success.
            </p>
            <div className="pub-quote-author">
              <div className="pub-principal-avatar-sm">
                {PRINCIPAL.photo ? (
                  <img src={PRINCIPAL.photo} alt={PRINCIPAL.name} />
                ) : (
                  <UserIcon size={20} />
                )}
              </div>
              <div>
                <strong>{PRINCIPAL.name}</strong>
                <span>{PRINCIPAL.qualification}</span>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      <section className="pub-section tight">
        <RevealOnScroll>
          <div className="pub-info-block">
            <div>
              <span className="pub-eyebrow">Our Philosophy</span>
              <h2 style={{ fontSize: 28, marginBottom: 14 }}>Educating the whole child</h2>
              <p style={{ marginBottom: 6 }}>
                A school is more than a place to pass exams — it's where character is built,
                curiosity is nurtured, and confidence takes root. As Principal, my commitment
                is to ensure every student who walks through our gates is known, supported and
                genuinely challenged to grow, both in the classroom and beyond it.
              </p>
              <ul className="pub-value-list">
                <li><CheckCircleIcon size={17} /> An open-door policy for parents and students alike</li>
                <li><CheckCircleIcon size={17} /> Regular review of academic outcomes and wellbeing</li>
                <li><CheckCircleIcon size={17} /> {PRINCIPAL.years}</li>
              </ul>
            </div>
            <div>
              <UserIcon size={220} style={{ color: 'var(--pub-primary)', opacity: 0.12, width: '100%', height: 'auto' }} />
            </div>
          </div>
        </RevealOnScroll>
      </section>

      <section className="pub-section tight">
        <RevealOnScroll as="div" className="pub-section-head">
          <span className="pub-eyebrow">What We Focus On</span>
          <h2>Priorities that guide every decision</h2>
        </RevealOnScroll>
        <div className="pub-grid cols-3">
          {HIGHLIGHTS.map((h, i) => (
            <RevealOnScroll key={h.title} delay={i * 70}>
              <div className="pub-card">
                <div className="pub-card-icon"><h.icon size={20} /></div>
                <h3>{h.title}</h3>
                <p>{h.text}</p>
              </div>
            </RevealOnScroll>
          ))}
        </div>
      </section>

      <section className="pub-section tight">
        <RevealOnScroll>
          <div className="pub-cta-banner">
            <h2>Have a question for our Principal?</h2>
            <p>We'd love to hear from you — reach out any time, or schedule a campus visit.</p>
            <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/contact" className="pub-btn pub-btn-primary pub-btn-lg">Contact Us</Link>
              <Link to="/about" className="pub-btn pub-btn-secondary pub-btn-lg">
                About {SCHOOL_NAME} <ChevronRightIcon size={16} />
              </Link>
            </div>
          </div>
        </RevealOnScroll>
      </section>
    </>
  );
}
