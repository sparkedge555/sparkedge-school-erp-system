import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Api } from '../../services/api';
import { AnnouncementService } from '../../services/announcementService';
import Loader from '../../components/Loader';
import { DashboardIcon, FeesIcon, AnnouncementsIcon, GuideIcon, AlertIcon } from '../../components/icons/Icons';

export default function Dashboard() {
  const { profile, currentUser } = useAuth();
  const [invoice, setInvoice] = useState(null);
  const [invoiceError, setInvoiceError] = useState(null);
  const [notices, setNotices] = useState([]);
  const [noticesError, setNoticesError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Each source is fetched (and can fail) independently — one section
    // failing to load shouldn't blank out the other. Previously both
    // errors were silently swallowed to null/[], so a real failure (e.g. a
    // Firebase quota/rate-limit error) just looked like "Total Fee Due: —"
    // and an empty notices list forever, with no indication anything had
    // actually gone wrong. Each section now shows its own short error
    // message instead, so a genuine problem is visible instead of looking
    // like the dashboard is just stuck.
    let alive = true;
    setLoading(true);
    setInvoiceError(null);
    setNoticesError(null);

    const invoicePromise = Api.generateFeeInvoice({ studentId: currentUser.uid })
      .then((inv) => { if (alive) setInvoice(inv); })
      .catch((err) => { if (alive) setInvoiceError(err.message || 'Could not load your fee summary.'); });

    const noticesPromise = AnnouncementService.listRecent(5)
      .then((n) => { if (alive) setNotices(n); })
      .catch((err) => { if (alive) setNoticesError(err.message || 'Could not load notices.'); });

    Promise.all([invoicePromise, noticesPromise]).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [currentUser.uid]);

  if (loading) return <Loader label="Loading..." />;

  return (
    <div>
      <div className="section-title"><DashboardIcon size={20} /> Welcome, {profile?.name}</div>
      <p className="muted" style={{ marginTop: -8, marginBottom: 16 }}>
        New here? Check <GuideIcon size={13} style={{ verticalAlign: -2 }} /> <b>"How to use this ERP"</b> in the sidebar.
      </p>
      {invoiceError ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <p className="muted"><AlertIcon size={14} style={{ verticalAlign: -2 }} /> {invoiceError}</p>
        </div>
      ) : (
        <div className="grid grid-3">
          <div className="card stat-card">
            <div className="icon-wrap"><FeesIcon size={20} /></div>
            <div><div className="value">₹{invoice?.totalDue ?? '—'}</div><div className="label">Total Fee Due</div></div>
          </div>
          <div className="card stat-card">
            <div className="icon-wrap"><FeesIcon size={20} /></div>
            <div><div className="value">₹{invoice?.totalPaid ?? '—'}</div><div className="label">Total Paid</div></div>
          </div>
          <div className="card stat-card">
            <div className="icon-wrap"><FeesIcon size={20} /></div>
            <div><div className="value">₹{invoice?.balance ?? '—'}</div><div className="label">Balance</div></div>
          </div>
        </div>
      )}
      <div className="card">
        <h3><AnnouncementsIcon size={17} /> Recent notices</h3>
        {noticesError && <p className="muted"><AlertIcon size={14} style={{ verticalAlign: -2 }} /> {noticesError}</p>}
        {!noticesError && notices.length === 0 && <p className="muted">Nothing yet.</p>}
        {notices.map((n) => (
          <div className="list-item" key={n.id}>
            <div><strong>{n.title}</strong><div className="muted">{n.message}</div></div>
          </div>
        ))}
      </div>
    </div>
  );
}
