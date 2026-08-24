import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useSeo } from '../../utils/seo';
import { SCHOOL_NAME, CLASS_LEVELS } from '../../utils/constants';
import RevealOnScroll from '../../components/public/RevealOnScroll';
import { AdmissionIllustration } from '../../components/public/Illustrations';
import { CheckCircleIcon, ClipboardCheckIcon } from '../../components/icons/Icons';

const STEPS = [
  { title: 'Submit Interest', text: 'Fill the quick inquiry form below with your child\u2019s details — no fee, no commitment.' },
  { title: 'School Callback', text: 'Our admission office calls to share available seats, dates and required documents.' },
  { title: 'Campus Visit & Assessment', text: 'A short interaction/assessment appropriate to the applying class, plus a campus tour.' },
  { title: 'Confirm Admission', text: 'Complete the admission form and fee payment to secure your child\u2019s seat.' },
];

const DOCUMENTS = [
  'Birth certificate (original + photocopy)',
  'Previous school\u2019s transfer certificate (if applicable)',
  'Last academic year\u2019s report card',
  '4 passport-size photographs of the child',
  'Address proof of parent/guardian',
];

const emptyForm = { studentName: '', guardianName: '', phone: '', email: '', classApplying: '', message: '' };

export default function Admission() {
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useSeo({
    title: 'Admission',
    description: `Admission process, required documents and eligibility for ${SCHOOL_NAME} — Pre-Primary through Class 12. Apply online in minutes.`,
    path: '/admission',
  });

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.studentName.trim() || !form.guardianName.trim() || !form.phone.trim()) {
      toast.error('Please fill in student name, guardian name and phone number.');
      return;
    }
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'admissionInquiries'), { ...form, createdAt: Date.now(), status: 'new' });
      setSubmitted(true);
      toast.success('Inquiry submitted — we\u2019ll call you soon!');
    } catch (err) {
      toast.error(err.message || 'Could not submit right now, please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="pub-hero" style={{ paddingBottom: 0 }}>
        <div className="pub-hero-inner">
          <div className="pub-hero-copy">
            <span className="pub-eyebrow"><ClipboardCheckIcon size={13} /> 2026-27 Session</span>
            <h1>Admissions <span className="accent">now open</span></h1>
            <p>
              Join {SCHOOL_NAME} for the upcoming academic session. Seats are limited by class —
              submit your interest below and our admission office will guide you through every step.
            </p>
          </div>
          <div className="pub-hero-art">
            <span className="pub-hero-blob b1" />
            <span className="pub-hero-blob b2" />
            <AdmissionIllustration />
          </div>
        </div>
      </section>

      <section className="pub-section tight">
        <RevealOnScroll as="div" className="pub-section-head">
          <span className="pub-eyebrow">How It Works</span>
          <h2>A simple, 4-step admission process</h2>
        </RevealOnScroll>
        <RevealOnScroll>
          <div className="pub-card" style={{ maxWidth: 680, margin: '0 auto', padding: '32px 30px' }}>
            <div className="pub-timeline">
              {STEPS.map((s, i) => (
                <div className="pub-timeline-step" key={s.title}>
                  <div className="pub-timeline-num">{i + 1}</div>
                  <div>
                    <h4>{s.title}</h4>
                    <p>{s.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </RevealOnScroll>
      </section>

      <section className="pub-section">
        <div className="pub-info-block">
          <RevealOnScroll>
            <div>
              <span className="pub-eyebrow">Eligibility & Documents</span>
              <h2 style={{ fontSize: 28, marginBottom: 14 }}>What you’ll need to apply</h2>
              <p style={{ marginBottom: 6 }}>
                We admit students from Pre-Primary (Play/Nursery) through Class 12, subject to
                seat availability in each class and section. Keep these documents ready:
              </p>
              <ul className="pub-value-list">
                {DOCUMENTS.map((d) => (
                  <li key={d}><CheckCircleIcon size={17} /> {d}</li>
                ))}
              </ul>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delay={100}>
            <div id="apply" className="pub-form-card">
              {submitted ? (
                <div className="pub-form-success">
                  <div className="pub-card-icon"><CheckCircleIcon size={26} /></div>
                  <h3>Thanks, {form.guardianName || 'there'}!</h3>
                  <p>Your admission inquiry has been received. Our admission office will call you shortly.</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <h3 style={{ marginBottom: 18 }}>Submit an admission inquiry</h3>
                  <div className="pub-form-group">
                    <label>Student’s Full Name *</label>
                    <input name="studentName" value={form.studentName} onChange={handleChange} required />
                  </div>
                  <div className="pub-form-row">
                    <div className="pub-form-group">
                      <label>Parent / Guardian Name *</label>
                      <input name="guardianName" value={form.guardianName} onChange={handleChange} required />
                    </div>
                    <div className="pub-form-group">
                      <label>Phone Number *</label>
                      <input name="phone" type="tel" value={form.phone} onChange={handleChange} required />
                    </div>
                  </div>
                  <div className="pub-form-row">
                    <div className="pub-form-group">
                      <label>Email</label>
                      <input name="email" type="email" value={form.email} onChange={handleChange} />
                    </div>
                    <div className="pub-form-group">
                      <label>Class Applying For</label>
                      <select name="classApplying" value={form.classApplying} onChange={handleChange}>
                        <option value="">Select class</option>
                        {CLASS_LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="pub-form-group">
                    <label>Message (optional)</label>
                    <textarea name="message" rows={3} value={form.message} onChange={handleChange} />
                  </div>
                  <button className="pub-btn pub-btn-primary pub-btn-lg" style={{ width: '100%' }} disabled={submitting}>
                    {submitting ? 'Submitting...' : 'Submit Inquiry'}
                  </button>
                </form>
              )}
            </div>
          </RevealOnScroll>
        </div>
      </section>
    </>
  );
}
