import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useSeo } from '../../utils/seo';
import { SCHOOL_NAME } from '../../utils/constants';
import RevealOnScroll from '../../components/public/RevealOnScroll';
import { ContactIllustration } from '../../components/public/Illustrations';
import { MailIcon, CheckCircleIcon, ClipboardCheckIcon } from '../../components/icons/Icons';

// Every Contact form submission is emailed here via FormSubmit.co (a free,
// no-backend form relay) — in addition to being saved in Firestore below.
// NOTE: the first-ever submission triggers a one-time confirmation email
// from FormSubmit to this address; that confirmation link must be clicked
// once to activate delivery, after which every future submission is
// forwarded automatically with no further action needed.
const CONTACT_EMAIL = 'ozopal55@gmail.com';

// Replace this query with your school's real address for an accurate pin —
// this works with just a text search, no Google Maps API key required.
const MAP_QUERY = encodeURIComponent(`${SCHOOL_NAME}, India`);

const CONTACT_INFO = [
  { label: 'Address', value: 'Update this with your school\u2019s real address (Settings \u2192 or edit this page).' },
  { label: 'Phone', value: '+91 00000 00000' },
  { label: 'Email', value: 'info@yourschool.edu' },
  { label: 'Office Hours', value: 'Mon \u2013 Sat, 8:00 AM \u2013 3:00 PM' },
];

const emptyForm = { name: '', email: '', phone: '', message: '' };

export default function Contact() {
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useSeo({
    title: 'Contact Us',
    description: `Get in touch with ${SCHOOL_NAME} — address, phone, email and a quick contact form for admissions or general queries.`,
    path: '/contact',
  });

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      toast.error('Please fill in your name, email and message.');
      return;
    }
    setSubmitting(true);
    try {
      // Save to Firestore (owner/admin can review later) and email a copy
      // to ozopal55@gmail.com at the same time — email delivery is
      // best-effort (FormSubmit), the Firestore write is the reliable
      // record either way.
      await Promise.allSettled([
        addDoc(collection(db, 'contactMessages'), { ...form, createdAt: Date.now(), status: 'new' }),
        fetch(`https://formsubmit.co/ajax/${CONTACT_EMAIL}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            _subject: `New website inquiry from ${form.name}`,
            name: form.name,
            email: form.email,
            phone: form.phone || 'Not provided',
            message: form.message,
          }),
        }),
      ]);
      setSubmitted(true);
      toast.success('Message sent — we\u2019ll get back to you soon!');
    } catch (err) {
      toast.error(err.message || 'Could not send right now, please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="pub-hero" style={{ paddingBottom: 0 }}>
        <div className="pub-hero-inner">
          <div className="pub-hero-copy">
            <span className="pub-eyebrow"><ClipboardCheckIcon size={13} /> We’d love to hear from you</span>
            <h1>Get in <span className="accent">touch</span></h1>
            <p>
              Questions about admissions, fees, or anything else about {SCHOOL_NAME}? Send us a
              message and our office will respond as soon as possible.
            </p>
          </div>
          <div className="pub-hero-art">
            <span className="pub-hero-blob b1" />
            <span className="pub-hero-blob b2" />
            <ContactIllustration />
          </div>
        </div>
      </section>

      <section className="pub-section">
        <div className="pub-info-block">
          <RevealOnScroll>
            <div>
              <span className="pub-eyebrow">Contact Details</span>
              <h2 style={{ fontSize: 26, marginBottom: 18 }}>Reach us directly</h2>
              <div className="pub-grid cols-2" style={{ gap: 16 }}>
                {CONTACT_INFO.map((c) => (
                  <div className="pub-card" key={c.label} style={{ padding: 18 }}>
                    <div style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--pub-ink-faint)', fontWeight: 700, marginBottom: 6 }}>
                      {c.label}
                    </div>
                    <div style={{ fontSize: 14, color: 'var(--pub-ink)', fontWeight: 600 }}>{c.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </RevealOnScroll>

          <RevealOnScroll delay={100}>
            <div className="pub-form-card">
              {submitted ? (
                <div className="pub-form-success">
                  <div className="pub-card-icon"><CheckCircleIcon size={26} /></div>
                  <h3>Message sent!</h3>
                  <p>Thanks for reaching out — someone from our office will get back to you shortly.</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <h3 style={{ marginBottom: 18 }}><MailIcon size={17} style={{ verticalAlign: -3, marginRight: 6 }} />Send a message</h3>
                  <div className="pub-form-row">
                    <div className="pub-form-group">
                      <label>Your Name *</label>
                      <input name="name" value={form.name} onChange={handleChange} required />
                    </div>
                    <div className="pub-form-group">
                      <label>Phone</label>
                      <input name="phone" type="tel" value={form.phone} onChange={handleChange} />
                    </div>
                  </div>
                  <div className="pub-form-group">
                    <label>Email *</label>
                    <input name="email" type="email" value={form.email} onChange={handleChange} required />
                  </div>
                  <div className="pub-form-group">
                    <label>Message *</label>
                    <textarea name="message" rows={4} value={form.message} onChange={handleChange} required />
                  </div>
                  <button className="pub-btn pub-btn-primary pub-btn-lg" style={{ width: '100%' }} disabled={submitting}>
                    {submitting ? 'Sending...' : 'Send Message'}
                  </button>
                </form>
              )}
            </div>
          </RevealOnScroll>
        </div>
      </section>

      <section className="pub-section tight">
        <RevealOnScroll as="div" className="pub-section-head">
          <span className="pub-eyebrow">Find Us</span>
          <h2>Our location on the map</h2>
          <p>Update the address above and the map below with your school’s real location.</p>
        </RevealOnScroll>
        <RevealOnScroll>
          <div className="pub-card" style={{ padding: 0, overflow: 'hidden' }}>
            <iframe
              title={`${SCHOOL_NAME} location on Google Maps`}
              src={`https://www.google.com/maps?q=${MAP_QUERY}&output=embed`}
              width="100%"
              height="380"
              style={{ border: 0, display: 'block' }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </RevealOnScroll>
      </section>
    </>
  );
}
