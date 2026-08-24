import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSeo } from '../../utils/seo';
import { SCHOOL_NAME } from '../../utils/constants';
import { FeeService } from '../../services/feeService';
import { ClassService } from '../../services/classService';
import RevealOnScroll from '../../components/public/RevealOnScroll';
import { FeesIcon, CheckCircleIcon, ChevronRightIcon } from '../../components/icons/Icons';

function frequencyLabel(freq, amount) {
  if (freq === 'monthly') return `₹${amount} / month`;
  if (freq === 'yearly') return `₹${amount} / year`;
  return `₹${amount} one-time`;
}

const POLICIES = [
  'Fees can be paid online through the parent portal, or offline at the school office.',
  'A student\u2019s admission is confirmed only after the admission fee is paid in full.',
  'Late fee payment beyond the due date may attract a nominal late fee, as notified each term.',
  'Fee once paid is non-refundable except as per the refund policy shared at admission.',
];

export default function Fee() {
  const [structures, setStructures] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);

  useSeo({
    title: 'Fee Structure',
    description: `View the published, transparent fee structure for every class at ${SCHOOL_NAME} — tuition, exam fee, transport and more.`,
    path: '/fee',
  });

  useEffect(() => {
    Promise.all([FeeService.listStructures(), ClassService.list()])
      .then(([s, c]) => { setStructures(s); setClasses(c); })
      .catch(() => { setStructures([]); setClasses([]); })
      .finally(() => setLoading(false));
  }, []);

  const className = (id) => classes.find((c) => c.id === id)?.name || 'General';

  const grouped = structures.reduce((acc, s) => {
    const key = className(s.classId);
    (acc[key] = acc[key] || []).push(s);
    return acc;
  }, {});

  return (
    <>
      <section className="pub-section" style={{ paddingBottom: 40 }}>
        <RevealOnScroll as="div" className="pub-section-head">
          <span className="pub-eyebrow"><FeesIcon size={13} /> Transparent Pricing</span>
          <h2>Fee Structure</h2>
          <p>
            No hidden charges — here’s exactly what {SCHOOL_NAME} charges per class, straight
            from our records. Amounts are subject to revision at the start of each academic session.
          </p>
        </RevealOnScroll>

        {loading ? (
          <p className="muted" style={{ textAlign: 'center' }}>Loading fee structure...</p>
        ) : Object.keys(grouped).length === 0 ? (
          <RevealOnScroll>
            <div className="pub-empty">
              <FeesIcon size={30} />
              <p>Fee structure hasn’t been published yet — please contact the school office for details.</p>
            </div>
          </RevealOnScroll>
        ) : (
          Object.entries(grouped).map(([cls, rows], i) => (
            <RevealOnScroll key={cls} delay={i * 60}>
              <div style={{ marginBottom: 26 }}>
                <h3 style={{ fontSize: 17, marginBottom: 10, color: 'var(--pub-primary-2)' }}>{cls}</h3>
                <div className="pub-fee-table-wrap pub-fee-table-scroll">
                  <table className="pub-fee-table">
                    <thead>
                      <tr>
                        <th>Fee Head</th>
                        <th>Term</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id}>
                          <td>{r.feeName}</td>
                          <td>{r.term}</td>
                          <td style={{ fontWeight: 700 }}>{frequencyLabel(r.frequency, r.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </RevealOnScroll>
          ))
        )}
      </section>

      <section className="pub-section tight">
        <div className="pub-info-block">
          <RevealOnScroll>
            <div>
              <span className="pub-eyebrow">Fee Policy</span>
              <h2 style={{ fontSize: 26, marginBottom: 14 }}>Good to know before you pay</h2>
              <ul className="pub-value-list">
                {POLICIES.map((p) => (
                  <li key={p}><CheckCircleIcon size={17} /> {p}</li>
                ))}
              </ul>
            </div>
          </RevealOnScroll>
          <RevealOnScroll delay={80}>
            <div className="pub-card" style={{ textAlign: 'center', padding: '40px 26px' }}>
              <div className="pub-card-icon" style={{ margin: '0 auto 16px' }}><FeesIcon size={22} /></div>
              <h3>Already a student here?</h3>
              <p style={{ marginBottom: 20 }}>Log in to your portal to view your exact dues, payment history and pay online.</p>
              <Link to="/login/student" className="pub-btn pub-btn-primary">
                Pay Fees Online <ChevronRightIcon size={15} />
              </Link>
            </div>
          </RevealOnScroll>
        </div>
      </section>
    </>
  );
}
