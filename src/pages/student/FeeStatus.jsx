import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { FeeService } from '../../services/feeService';
import { ClassService } from '../../services/classService';
import { StudentService } from '../../services/studentService';
import { PaymentRequestService } from '../../services/paymentRequestService';
import { SettingsService } from '../../services/settingsService';
import { TransportService } from '../../services/transportService';
import { Api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { openRazorpayCheckout } from '../../utils/razorpay';
import { downloadInvoice } from '../../utils/invoice';
import { computeStructureDue, computeTransportDue } from '../../utils/feeCalc';
import Loader from '../../components/Loader';
import DownloadButtons from '../../components/DownloadButtons';
import { FeesIcon, SparkIcon, MailIcon, LockIcon, CheckCircleIcon, AlertIcon } from '../../components/icons/Icons';

export default function FeeStatus() {
  const { currentUser } = useAuth();
  const [student, setStudent] = useState(null);
  const [classes, setClasses] = useState([]);
  const [structures, setStructures] = useState([]);
  const [payments, setPayments] = useState([]);
  const [requests, setRequests] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [transportFees, setTransportFees] = useState([]);
  const [schoolInfo, setSchoolInfo] = useState({});
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('online'); // 'online' | 'cash'
  const [payingKey, setPayingKey] = useState(null); // fee/transport id, or `req:<id>`, while a payment is in flight

  const load = () => Promise.allSettled([
    StudentService.get(currentUser.uid), ClassService.list(), FeeService.listStructures(),
    FeeService.paymentsForStudent(currentUser.uid), PaymentRequestService.listForStudent(currentUser.uid),
    SettingsService.getSchoolInfo(), FeeService.discountsForStudent(currentUser.uid),
    TransportService.feesForStudent(currentUser.uid),
  ]).then(([stu, c, st, p, r, info, disc, tf]) => {
    if (stu.status === 'fulfilled') setStudent(stu.value); else toast.error(`Couldn't load your profile: ${stu.reason?.message || 'unknown error'}`);
    if (c.status === 'fulfilled') setClasses(c.value);
    if (st.status === 'fulfilled') setStructures(st.value);
    if (p.status === 'fulfilled') setPayments(p.value);
    if (r.status === 'fulfilled') setRequests(r.value);
    if (info.status === 'fulfilled') setSchoolInfo(info.value);
    if (disc.status === 'fulfilled') setDiscounts(disc.value);
    if (tf.status === 'fulfilled') setTransportFees(tf.value);
  }).finally(() => setLoading(false));
  useEffect(() => { load(); }, [currentUser.uid]);

  const myClass = classes.find((c) => c.id === student?.classId);
  const myStructures = structures.filter((s) => s.classId === student?.classId);
  const pendingRequests = requests.filter((r) => r.status === 'pending');

  const paidForStructure = (structureId) => payments
    .filter((p) => p.structureId === structureId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const paidForTransport = (transportFeeId) => payments
    .filter((p) => p.transportFeeId === transportFeeId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  // Full breakdown per fee head — accrued amount (accounting for monthly/
  // yearly billing), discount applied, and what's actually due right now.
  const dueBreakdown = (s) => computeStructureDue({
    structure: s, studentId: currentUser.uid, paid: paidForStructure(s.id), discounts,
  });

  // One combined list — regular fee structures AND transport — so the
  // totals below, and the payable table, cover everything the student
  // owes the school, not just tuition-style fees.
  const rows = useMemo(() => ([
    ...myStructures.map((s) => {
      const d = dueBreakdown(s);
      return {
        key: s.id, kind: 'fee', label: s.feeName, term: s.term, frequency: s.frequency,
        payload: s, ...d,
      };
    }),
    ...transportFees.map((f) => {
      const d = computeTransportDue({ fee: f, paid: paidForTransport(f.id) });
      return {
        key: `transport:${f.id}`, kind: 'transport', label: 'Transport', term: '', frequency: 'monthly',
        payload: f, ...d,
      };
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ]), [myStructures, transportFees, payments, discounts]);

  // Total Due (orange) — everything currently outstanding, fees + transport
  // together, whether or not it's technically overdue yet.
  const totalDue = useMemo(() => rows.reduce((sum, r) => sum + r.due, 0), [rows]);
  // Overdue (red) — the portion of that total which is actually overdue
  // (a recurring fee/transport period that's already elapsed unpaid). If
  // this is zero, there's nothing urgent even if a one-time fee is pending.
  const totalOverdue = useMemo(() => rows.reduce((sum, r) => sum + (r.isOverdue ? r.due : 0), 0), [rows]);

  const payForRow = async (row) => {
    const amount = row.due > 0 ? row.due : row.net;
    if (row.kind === 'transport') {
      await payAmount(row.key, amount, 'Transport', null, { transportFeeId: row.payload.id });
    } else {
      await payAmount(row.key, amount, row.label, row.term, { structureId: row.payload.id });
    }
  };

  const payAmount = async (key, amount, feeName, term, { structureId, transportFeeId } = {}) => {
    setPayingKey(key);
    try {
      const order = await Api.createRazorpayOrder({ amount, receipt: `${currentUser.uid}-${key}` });
      const result = await openRazorpayCheckout({
        orderId: order.orderId, amount: order.amount, keyId: order.keyId,
        name: 'School Fee Payment', description: feeName, prefill: { name: student?.name },
      });
      await Api.recordPayment({
        studentId: currentUser.uid, amount, feeType: feeName, term, method: 'online',
        reference: result.razorpay_payment_id,
        razorpay_order_id: result.razorpay_order_id, razorpay_signature: result.razorpay_signature,
        structureId: structureId || null, transportFeeId: transportFeeId || null,
      });
      toast.success('Payment successful!');
      load();
    } catch (err) {
      if (err.message?.includes('not configured')) {
        try {
          await Api.recordPayment({
            studentId: currentUser.uid, amount, feeType: feeName, term, method: 'online',
            structureId: structureId || null, transportFeeId: transportFeeId || null,
          });
          toast.success('Payment simulated (no live gateway configured yet)');
          load();
        } catch (simErr) {
          toast.error(simErr.message);
        }
      } else {
        toast.error(err.message || 'Payment failed or was cancelled.');
      }
    } finally {
      setPayingKey(null);
    }
  };

  const payPendingRequest = async (request) => {
    setPayingKey(`req:${request.id}`);
    try {
      const order = await Api.createRazorpayOrder({ amount: request.amount, receipt: request.token });
      const result = await openRazorpayCheckout({
        orderId: order.orderId, amount: order.amount, keyId: order.keyId,
        name: 'School Fee Payment', description: request.feeName, prefill: { name: student?.name },
      });
      await Api.confirmPaymentRequest({
        token: request.token,
        razorpay_payment_id: result.razorpay_payment_id,
        razorpay_order_id: result.razorpay_order_id,
        razorpay_signature: result.razorpay_signature,
      });
      toast.success('Payment successful!');
      load();
    } catch (err) {
      if (err.message?.includes('not configured')) {
        try {
          await Api.confirmPaymentRequest({ token: request.token, simulate: true });
          toast.success('Payment simulated (no live gateway configured yet)');
          load();
        } catch (simErr) {
          toast.error(simErr.message);
        }
      } else {
        toast.error(err.message || 'Payment failed or was cancelled.');
      }
    } finally {
      setPayingKey(null);
    }
  };

  // Builds the "Fee Status" block for a payment's invoice — the fee head
  // actually being paid, plus (if applicable) transport, so the invoice
  // shows the fuller picture. Skipped for combined/miscellaneous payments
  // by downloadInvoice itself.
  const summariesForPayment = (p) => {
    const summaries = [];
    if (p.structureId) {
      const struct = structures.find((s) => s.id === p.structureId);
      if (struct) {
        const d = dueBreakdown(struct);
        summaries.push({ label: `${struct.feeName}${struct.term ? ` — ${struct.term}` : ''}`, total: d.net, paid: d.paid, due: d.due, isOverdue: d.isOverdue });
      }
    }
    const tFee = transportFees.find((f) => f.studentId === currentUser.uid);
    if (tFee) {
      const d = computeTransportDue({ fee: tFee, paid: paidForTransport(tFee.id) });
      summaries.push({ label: 'Transport', total: d.net, paid: d.paid, due: d.due, isOverdue: d.isOverdue });
    }
    return summaries;
  };

  const handleDownloadInvoice = (p, colorMode) => downloadInvoice({
    student, payment: p, className: myClass?.name, colorMode, summaries: summariesForPayment(p),
  });

  if (loading) return <Loader label="Loading your fee status..." />;

  return (
    <div>
      {pendingRequests.length > 0 && (
        <div className="card">
          <h3><SparkIcon size={17} /> Payment requested by school</h3>
          <p className="muted" style={{ marginBottom: 12 }}>The school has requested the following payment(s) from you.</p>
          {pendingRequests.map((r) => (
            <div className="list-item" key={r.id}>
              <div>
                <strong>{r.feeName}{r.term ? ` — ${r.term}` : ''}</strong>
                <div className="muted">₹{Number(r.amount).toLocaleString('en-IN')}</div>
              </div>
              <button className="btn sm" onClick={() => payPendingRequest(r)} disabled={payingKey === `req:${r.id}`}>
                {payingKey === `req:${r.id}` ? 'Processing...' : 'Pay Now'}
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h3><FeesIcon size={17} /> Fee status — {myClass?.name || 'your class'}</h3>
        <div
          className="card"
          style={{
            maxWidth: 340, marginBottom: 16, padding: 16,
            ...(totalDue > 0 ? { background: 'var(--warning-bg)', border: '1px solid rgba(255,184,77,0.4)' } : {}),
          }}
        >
          <span className="muted" style={{ fontSize: 12 }}>Total Due (all fees{transportFees.length > 0 ? ' + transport' : ''})</span>
          <div style={{ fontSize: 24, fontWeight: 800, color: totalDue > 0 ? 'var(--warning)' : undefined }}>
            ₹{totalDue.toLocaleString('en-IN')}
          </div>
          {totalOverdue > 0 ? (
            <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--danger)' }}>
              <AlertIcon size={12} /> ₹{totalOverdue.toLocaleString('en-IN')} overdue — please pay at the earliest to avoid it adding up further.
            </p>
          ) : (
            <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--success)' }}>
              <CheckCircleIcon size={12} /> No Overdue — enjoy learning!
            </p>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button className={`btn sm ${tab === 'online' ? '' : 'secondary'}`} onClick={() => setTab('online')}>Pay Online</button>
          <button className={`btn sm ${tab === 'cash' ? '' : 'secondary'}`} onClick={() => setTab('cash')}>Pay by Cash</button>
        </div>

        {tab === 'cash' && (
          <div className="list-item" style={{ display: 'block' }}>
            <p className="muted" style={{ marginBottom: 8 }}>
              Cash payments are collected only at the school office and can't be made through the portal.
              Please visit the office, or contact the school to arrange or confirm a cash payment:
            </p>
            {schoolInfo.phone && <p style={{ margin: '4px 0' }}><MailIcon size={13} /> Phone: {schoolInfo.phone}</p>}
            {schoolInfo.email && <p style={{ margin: '4px 0' }}><MailIcon size={13} /> Email: {schoolInfo.email}</p>}
            {!schoolInfo.phone && !schoolInfo.email && (
              <p className="faint">The school hasn't added contact details yet — please check with your class teacher.</p>
            )}
          </div>
        )}

        {tab === 'online' && (
          rows.length === 0 ? (
            <p className="muted">No fee structure has been defined for your class yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Fee</th><th>Term</th><th>Billing</th><th>Amount</th><th>Paid</th><th>Due</th><th></th></tr></thead>
                <tbody>
                  {rows.map((row) => {
                    const { gross, discount, paid, due, isOverdue, periods, frequency, isCustomRate } = row;
                    const isRecurring = frequency === 'monthly' || frequency === 'yearly';
                    return (
                      <tr key={row.key}>
                        <td>{row.label}</td>
                        <td>{row.term || '—'}</td>
                        <td>
                          {isRecurring ? `₹${row.perPeriodRate}/${frequency === 'monthly' ? 'mo' : 'yr'}` : 'One-time'}
                          {isRecurring && <span className="faint" style={{ display: 'block', fontSize: 11 }}>{periods} {frequency === 'monthly' ? 'month(s)' : 'year(s)'} billed{isCustomRate ? ' · custom rate' : ''}</span>}
                        </td>
                        <td>
                          ₹{gross.toLocaleString('en-IN')}
                          {discount > 0 && <span className="faint" style={{ display: 'block', fontSize: 11 }}>-₹{discount.toLocaleString('en-IN')} discount</span>}
                        </td>
                        <td>₹{paid.toLocaleString('en-IN')}</td>
                        <td>
                          {due > 0 ? (
                            <span className={`badge ${isOverdue ? 'danger' : 'warning'}`} title={isOverdue ? 'This is overdue — please pay to avoid further accumulation' : ''}>
                              <AlertIcon size={11} /> ₹{due.toLocaleString('en-IN')}{isOverdue ? ' overdue' : ''}
                            </span>
                          ) : <span className="badge success"><CheckCircleIcon size={11} /> Paid up to date</span>}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {due > 0 && (
                            <button className="btn sm" onClick={() => payForRow(row)} disabled={payingKey === row.key}>
                              {payingKey === row.key ? 'Processing...' : 'Pay Online'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      <div className="card">
        <h3>Payment history</h3>
        {payments.length === 0 && <p className="muted">No payments yet.</p>}
        {payments.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Fee</th><th>Amount</th><th>Method</th><th>Date</th><th style={{ textAlign: 'right' }}>Invoice</th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{p.feeType}</td>
                    <td>₹{Number(p.amount).toLocaleString('en-IN')}</td>
                    <td>
                      {p.method === 'online'
                        ? <span className="badge success"><LockIcon size={11} /> Online</span>
                        : <span className="badge neutral">{p.method}</span>}
                    </td>
                    <td>{new Date(p.createdAt).toLocaleDateString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <DownloadButtons label="Invoice" onDownload={(mode) => handleDownloadInvoice(p, mode)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
