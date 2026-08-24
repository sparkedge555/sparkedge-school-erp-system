import React from 'react';
import { useSeo } from '../../utils/seo';
import { SCHOOL_NAME } from '../../utils/constants';
import RevealOnScroll from '../../components/public/RevealOnScroll';

export default function Terms() {
  useSeo({
    title: 'Terms & Conditions',
    description: `Terms & Conditions for using ${SCHOOL_NAME}'s website and school ERP portal.`,
    path: '/terms',
  });

  return (
    <section className="pub-section">
      <RevealOnScroll as="div" style={{ maxWidth: 760, margin: '0 auto' }}>
        <div className="pub-legal">
          <span className="pub-eyebrow">Legal</span>
          <h2 style={{ fontSize: 30, margin: '14px 0 8px' }}>Terms & Conditions</h2>
          <p className="pub-legal-updated">Last updated: January 2026 — replace this placeholder with your school’s reviewed terms.</p>

          <h2>1. Acceptance of Terms</h2>
          <p>
            By using this website or the {SCHOOL_NAME} ERP portal, you agree to these Terms &
            Conditions. If you do not agree, please do not use this website or portal.
          </p>

          <h2>2. Admission Inquiries</h2>
          <p>
            Submitting an admission inquiry through this website does not guarantee a seat.
            Admission is subject to seat availability, eligibility criteria, an assessment where
            applicable, and completion of the formal admission process at the school office.
          </p>

          <h2>3. Portal Accounts</h2>
          <p>
            Parent, student, teacher and staff portal accounts are provisioned by the school and
            are for the exclusive use of the person they are issued to. Sharing login credentials
            is not permitted. You are responsible for keeping your password confidential.
          </p>

          <h2>4. Fee Payments</h2>
          <p>
            Fee amounts published on this website are indicative and may be revised at the start
            of each academic session. Fees paid online through the portal are processed via a
            third-party payment gateway; the school is not responsible for delays caused by the
            payment provider or your bank.
          </p>

          <h2>5. Content Accuracy</h2>
          <p>
            We make reasonable efforts to keep information on this website — including academics,
            admission and fee details — accurate and current, but it may change without prior
            notice. Please confirm important details with the school office directly.
          </p>

          <h2>6. Acceptable Use</h2>
          <p>
            You agree not to misuse this website or the ERP portal — including attempting
            unauthorized access to any account, uploading harmful content, or using the contact
            and admission forms for anything other than genuine inquiries.
          </p>

          <h2>7. Limitation of Liability</h2>
          <p>
            This website and portal are provided "as is". {SCHOOL_NAME} is not liable for any
            indirect or incidental damages arising from the use of, or inability to use, this
            website or the ERP portal, to the fullest extent permitted by law.
          </p>

          <h2>8. Changes to These Terms</h2>
          <p>
            We may revise these Terms & Conditions from time to time. Continued use of this
            website or portal after changes are posted constitutes acceptance of the revised terms.
          </p>

          <h2>9. Contact Us</h2>
          <p>
            Questions about these terms can be sent via our{' '}
            <a href="/contact" style={{ color: 'var(--pub-primary-2)', fontWeight: 600 }}>Contact page</a>.
          </p>
        </div>
      </RevealOnScroll>
    </section>
  );
}
