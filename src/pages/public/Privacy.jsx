import React from 'react';
import { useSeo } from '../../utils/seo';
import { SCHOOL_NAME } from '../../utils/constants';
import RevealOnScroll from '../../components/public/RevealOnScroll';

export default function Privacy() {
  useSeo({
    title: 'Privacy Policy',
    description: `Privacy Policy for ${SCHOOL_NAME} — how we collect, use and protect information submitted through our website and school ERP.`,
    path: '/privacy',
  });

  return (
    <section className="pub-section">
      <RevealOnScroll as="div" style={{ maxWidth: 760, margin: '0 auto' }}>
        <div className="pub-legal">
          <span className="pub-eyebrow">Legal</span>
          <h2 style={{ fontSize: 30, margin: '14px 0 8px' }}>Privacy Policy</h2>
          <p className="pub-legal-updated">Last updated: January 2026 — replace this placeholder with your school’s reviewed policy.</p>

          <h2>1. Introduction</h2>
          <p>
            {SCHOOL_NAME} ("we", "our", "the school") respects the privacy of visitors to our
            website, prospective and current students, parents/guardians and staff. This policy
            explains what information we collect, how we use it, and the choices you have.
          </p>

          <h2>2. Information We Collect</h2>
          <p>We may collect the following categories of information:</p>
          <ul>
            <li>Contact details submitted via the Admission or Contact forms (name, email, phone number, message).</li>
            <li>Student and guardian information provided during the admission process.</li>
            <li>Account information for parents, students, teachers and staff using the school ERP (attendance, results, fee records).</li>
            <li>Basic technical information such as browser type, collected automatically while browsing this website.</li>
          </ul>

          <h2>3. How We Use Information</h2>
          <p>Information collected is used to:</p>
          <ul>
            <li>Respond to admission and general inquiries.</li>
            <li>Process and manage student admissions and records.</li>
            <li>Operate the school ERP — attendance, results, fees, transport and communication.</li>
            <li>Improve our website and communicate important school announcements.</li>
          </ul>

          <h2>4. Data Sharing</h2>
          <p>
            We do not sell personal information to third parties. Information may be shared with
            service providers who help us operate the school (e.g. payment processors for online
            fee payment) strictly for that purpose, or where required by law.
          </p>

          <h2>5. Data Security</h2>
          <p>
            We use reasonable technical and organizational measures — including access-controlled
            accounts and encrypted connections — to protect information stored in our systems.
            No method of transmission or storage is 100% secure, but we work to protect your data
            to industry standards.
          </p>

          <h2>6. Your Choices</h2>
          <p>
            Parents, students and staff with a portal account can review much of their own
            information directly within the ERP. For any correction requests or questions about
            data we hold, please contact us using the details on our Contact page.
          </p>

          <h2>7. Changes to This Policy</h2>
          <p>
            We may update this policy from time to time. The "Last updated" date above reflects
            the most recent revision.
          </p>

          <h2>8. Contact Us</h2>
          <p>
            For any privacy-related questions, please reach out via our{' '}
            <a href="/contact" style={{ color: 'var(--pub-primary-2)', fontWeight: 600 }}>Contact page</a>.
          </p>
        </div>
      </RevealOnScroll>
    </section>
  );
}
