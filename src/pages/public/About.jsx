import React from 'react';
import { Link } from 'react-router-dom';
import { useSeo } from '../../utils/seo';
import { SCHOOL_NAME } from '../../utils/constants';
import RevealOnScroll from '../../components/public/RevealOnScroll';
import {
  CheckCircleIcon, StudentsIcon, TeachersIcon, ShieldIcon, TrendUpIcon, BookIcon, ChevronRightIcon,
} from '../../components/icons/Icons';

const VALUES = [
  { icon: BookIcon, title: 'Academic Excellence', text: 'A curriculum that builds concepts deeply, not just for exams — with regular assessment and feedback.' },
  { icon: ShieldIcon, title: 'Safety First', text: 'A secure, well-supervised campus with trained staff and monitored entry/exit at every gate.' },
  { icon: TeachersIcon, title: 'Mentorship', text: 'Small class sizes so every teacher genuinely knows every student — not just their name, but their strengths.' },
  { icon: TrendUpIcon, title: 'Whole-Child Growth', text: 'Sports, arts, clubs and leadership opportunities alongside academics, every single year.' },
];

const MILESTONES = [
  { year: '1999', text: `${SCHOOL_NAME} is founded with its first batch of Pre-Primary and Primary classes.` },
  { year: '2008', text: 'Senior Secondary wing (Class 11-12) opens, completing the full K-12 journey on one campus.' },
  { year: '2016', text: 'New science labs, library and sports complex open across an expanded campus.' },
  { year: '2024', text: 'The school ERP goes live — real-time attendance, results and fee tracking for every family.' },
];

export default function About() {
  useSeo({
    title: 'About Us',
    description: `Learn about ${SCHOOL_NAME}'s mission, values and history — quality education from Pre-Primary through Class 12.`,
    path: '/about',
  });

  return (
    <>
      <section className="pub-section">
        <RevealOnScroll as="div" className="pub-section-head">
          <span className="pub-eyebrow">About {SCHOOL_NAME}</span>
          <h2>Built on academics, character and community</h2>
          <p>
            For over two decades, {SCHOOL_NAME} has combined rigorous academics with a
            supportive, values-driven environment where every student is known and encouraged
            to grow — in the classroom and well beyond it.
          </p>
        </RevealOnScroll>

        <RevealOnScroll>
          <div className="pub-info-block">
            <div>
              <span className="pub-eyebrow">Our Mission</span>
              <h2 style={{ fontSize: 28, marginBottom: 14 }}>Educating for life, not just for exams</h2>
              <p style={{ marginBottom: 6 }}>
                We believe education should build confident, capable people — not just good
                test-takers. Our teachers combine strong academics with real attention to each
                child’s interests, pace and personality.
              </p>
              <ul className="pub-value-list">
                <li><CheckCircleIcon size={17} /> Individual attention in every classroom</li>
                <li><CheckCircleIcon size={17} /> Regular parent-teacher communication</li>
                <li><CheckCircleIcon size={17} /> A campus that’s safe, clean and welcoming</li>
              </ul>
            </div>
            <div>
              <StudentsIcon size={220} style={{ color: 'var(--pub-primary)', opacity: 0.12, width: '100%', height: 'auto' }} />
            </div>
          </div>
        </RevealOnScroll>
      </section>

      <section className="pub-section tight">
        <RevealOnScroll as="div" className="pub-section-head">
          <span className="pub-eyebrow">What We Stand For</span>
          <h2>Our core values</h2>
        </RevealOnScroll>
        <div className="pub-grid cols-4">
          {VALUES.map((v, i) => (
            <RevealOnScroll key={v.title} delay={i * 70}>
              <div className="pub-card">
                <div className="pub-card-icon"><v.icon size={20} /></div>
                <h3>{v.title}</h3>
                <p>{v.text}</p>
              </div>
            </RevealOnScroll>
          ))}
        </div>
      </section>

      <section className="pub-section">
        <RevealOnScroll as="div" className="pub-section-head">
          <span className="pub-eyebrow">Our Journey</span>
          <h2>Milestones over the years</h2>
        </RevealOnScroll>
        <RevealOnScroll>
          <div className="pub-card" style={{ maxWidth: 700, margin: '0 auto', padding: '32px 30px' }}>
            <div className="pub-timeline">
              {MILESTONES.map((m, i) => (
                <div className="pub-timeline-step" key={m.year}>
                  <div className="pub-timeline-num">{i + 1}</div>
                  <div>
                    <h4>{m.year}</h4>
                    <p>{m.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </RevealOnScroll>
      </section>

      <section className="pub-section tight">
        <RevealOnScroll>
          <div className="pub-cta-banner">
            <h2>Want to see the campus for yourself?</h2>
            <p>Get in touch to schedule a visit, or start your child’s application today.</p>
            <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/contact" className="pub-btn pub-btn-primary pub-btn-lg">Contact Us</Link>
              <Link to="/admission" className="pub-btn pub-btn-secondary pub-btn-lg">
                Admission Process <ChevronRightIcon size={16} />
              </Link>
            </div>
          </div>
        </RevealOnScroll>
      </section>
    </>
  );
}
