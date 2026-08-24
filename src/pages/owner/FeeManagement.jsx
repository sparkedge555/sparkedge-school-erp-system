import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { FeeService } from '../../services/feeService';
import { ClassService } from '../../services/classService';
import { StudentService } from '../../services/studentService';
import { PaymentRequestService } from '../../services/paymentRequestService';
import { TransportService } from '../../services/transportService';
import { Api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { FEE_CATEGORIES, FEE_FREQUENCIES, DISCOUNT_TYPES, currentSessionStartDate } from '../../utils/constants';
import { downloadInvoice } from '../../utils/invoice';
import { computeStructureDue, computeTransportDue, sessionEndFor } from '../../utils/feeCalc';
import Loader from '../../components/Loader';
import StudentPicker from '../../components/StudentPicker';
import DownloadButtons from '../../components/DownloadButtons';
import FilterBar from '../../components/FilterBar';
import {
  FeesIcon, PlusIcon, EditIcon, TrashIcon, LockIcon, SparkIcon, ClipboardCheckIcon, AlertIcon,
} from '../../components/icons/Icons';

const METHOD_LABELS = { cash: 'Cash', cheque: 'Cheque', bank_transfer: 'Bank Transfer', online: 'Online' };
const MANUAL_METHODS = ['cash', 'cheque', 'bank_transfer'];
const FREQ_LABELS = Object.fromEntries(FEE_FREQUENCIES.map((f) => [f.value, f.label]));
const billingLabel = (s) => (
  s.frequency === 'monthly' ? `₹${s.amount}/month` : s.frequency === 'yearly' ? `₹${s.amount}/year` : `₹${s.amount} one-time`
);

export default function FeeManagement() {
  const { currentUser, role, hasPermission } = useAuth();
  const isOwner = role === 'owner';
  const allowed = hasPermission('MANAGE_FEES');

  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [structures, setStructures] = useState([]);
  const [payments, setPayments] = useState([]);
  const [requests, setRequests] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [transportFees, setTransportFees] = useState([]);
  const [loading, setLoading] = useState(true);

  // Each fetch is independent — if one fails (e.g. a newer collection whose
  // security rules haven't been deployed yet), the rest should still load
  // instead of leaving classes/students blank because of one bad query.
  const load = () => Promise.allSettled([
    ClassService.list(), StudentService.list(), FeeService.listStructures(), FeeService.allPayments(),
    PaymentRequestService.listAll(), FeeService.listDiscounts(), TransportService.listAllFees(),
  ]).then(([c, s, st, p, r, disc, tf]) => {
    if (c.status === 'fulfilled') setClasses(c.value); else toast.error(`Couldn't load classes: ${c.reason?.message || 'unknown error'}`);
    if (s.status === 'fulfilled') setStudents(s.value); else toast.error(`Couldn't load students: ${s.reason?.message || 'unknown error'}`);
    if (st.status === 'fulfilled') setStructures(st.value); else toast.error(`Couldn't load fee structures: ${st.reason?.message || 'unknown error'}`);
    if (p.status === 'fulfilled') setPayments(p.value); else toast.error(`Couldn't load payments: ${p.reason?.message || 'unknown error'}`);
    if (r.status === 'fulfilled') setRequests(r.value); else toast.error(`Couldn't load payment requests: ${r.reason?.message || 'unknown error'}`);
    if (disc.status === 'fulfilled') setDiscounts(disc.value); else toast.error(`Couldn't load discounts: ${disc.reason?.message || 'unknown error'}`);
    if (tf.status === 'fulfilled') setTransportFees(tf.value); // transport is optional — don't spam an error if it's just empty/unset up yet
  }).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const classMap = useMemo(() => Object.fromEntries(classes.map((c) => [c.id, c])), [classes]);
  const studentMap = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s])), [students]);
  const className = (id) => classMap[id]?.name || '—';
  const studentClassId = (studentId) => studentMap[studentId]?.classId;

  const [structureForm, setStructureForm] = useState({
    classId: '', term: '', feeName: '', amount: '', frequency: 'one_time', startDate: currentSessionStartDate(),
  });
  const [structureFilter, setStructureFilter] = useState('');
  const [editingStructureId, setEditingStructureId] = useState(null);
  const [editStructure, setEditStructure] = useState({ term: '', feeName: '', amount: '', frequency: 'one_time', startDate: currentSessionStartDate() });
  const [savingStructure, setSavingStructure] = useState(false);

  const filteredStructures = structureFilter ? structures.filter((s) => s.classId === structureFilter) : structures;

  const handleAddStructure = async (e) => {
    e.preventDefault();
    const { classId, term, feeName, amount, frequency, startDate } = structureForm;
    if (!classId || !term || !feeName || !amount) return toast.error('Fill every field');
    setSavingStructure(true);
    try {
      await FeeService.createStructure({
        classId,
        term,
        feeName,
        amount: Number(amount),
        frequency: frequency || 'one_time',
        startDate: frequency && frequency !== 'one_time' ? (startDate || currentSessionStartDate()) : null,
      });
      toast.success('Fee structure added');
      setStructureForm({ classId: '', term: '', feeName: '', amount: '', frequency: 'one_time', startDate: currentSessionStartDate() });
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingStructure(false);
    }
  };

  const startEditStructure = (s) => {
    setEditingStructureId(s.id);
    setEditStructure({
      term: s.term, feeName: s.feeName, amount: String(s.amount),
      frequency: s.frequency || 'one_time', startDate: s.startDate || currentSessionStartDate(),
    });
  };
  const saveEditStructure = async (s) => {
    try {
      await FeeService.updateStructure(s.id, {
        term: editStructure.term,
        feeName: editStructure.feeName,
        amount: Number(editStructure.amount || 0),
        frequency: editStructure.frequency || 'one_time',
        startDate: editStructure.frequency && editStructure.frequency !== 'one_time' ? (editStructure.startDate || currentSessionStartDate()) : null,
      });
      toast.success('Fee structure updated');
      setEditingStructureId(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };
  const handleDeleteStructure = async (s) => {
    const ok = window.confirm(
      `Delete the "${s.feeName}" (${s.term}) fee structure for ${className(s.classId)}?\n\n` +
      `This won't remove any payments already recorded against it — only the structure definition. This cannot be undone.`
    );
    if (!ok) return;
    try {
      await FeeService.removeStructure(s.id);
      toast.success('Fee structure deleted');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const [payStudentId, setPayStudentId] = useState('');
  const [payStructureId, setPayStructureId] = useState('');
  const [payFeeName, setPayFeeName] = useState('');
  const [payTerm, setPayTerm] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [recording, setRecording] = useState(false);

  const payStudent = studentMap[payStudentId];
  const structuresForPayStudent = payStudent ? structures.filter((s) => s.classId === payStudent.classId) : [];
  // If this student is on a transport route, it's offered as an extra
  // "fee head" here too (id prefixed `transport:` to tell it apart from a
  // regular structure id), so transport dues get paid/invoiced the same way.
  const payStudentTransportFee = payStudent ? transportFees.find((f) => f.studentId === payStudentId) : null;
  const paidSoFar = (structureId) => payments
    .filter((p) => p.studentId === payStudentId && p.structureId === structureId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const paidSoFarTransport = (transportFeeId) => payments
    .filter((p) => p.studentId === payStudentId && p.transportFeeId === transportFeeId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  // Full due breakdown (accrued periods + discount) for a structure, for whichever student is picked above.
  const dueForPayStructure = (s) => computeStructureDue({ structure: s, studentId: payStudentId, paid: paidSoFar(s.id), discounts });
  const dueForPayTransport = (f) => computeTransportDue({ fee: f, paid: paidSoFarTransport(f.id) });

  const handlePickStructure = (id) => {
    setPayStructureId(id);
    if (id === 'custom') {
      setPayFeeName(''); setPayTerm(''); setPayAmount('');
      return;
    }
    if (id.startsWith('transport:')) {
      const f = payStudentTransportFee;
      if (!f) return;
      const { due, net } = dueForPayTransport(f);
      setPayFeeName('Transport');
      setPayTerm('');
      setPayAmount(String(due > 0 ? due : net));
      return;
    }
    const s = structures.find((x) => x.id === id);
    if (!s) return;
    const { due, net } = dueForPayStructure(s);
    setPayFeeName(s.feeName);
    setPayTerm(s.term);
    setPayAmount(String(due > 0 ? due : net));
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payStudentId || !payFeeName || !payAmount) return toast.error('Pick a student, fee head and amount');
    setRecording(true);
    try {
      const isTransport = payStructureId.startsWith('transport:');
      await FeeService.recordManualPayment({
        studentId: payStudentId,
        amount: Number(payAmount),
        feeType: payFeeName,
        term: payTerm || null,
        method: payMethod,
        structureId: !isTransport && payStructureId !== 'custom' ? payStructureId : null,
        transportFeeId: isTransport ? payStudentTransportFee?.id : null,
        recordedBy: currentUser.uid,
      });
      toast.success('Payment recorded');
      setPayStructureId(''); setPayFeeName(''); setPayTerm(''); setPayAmount('');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRecording(false);
    }
  };

  const [paymentsFilter, setPaymentsFilter] = useState('');
  const filteredPayments = paymentsFilter
    ? payments.filter((p) => studentClassId(p.studentId) === paymentsFilter)
    : payments;

  const [editingPaymentId, setEditingPaymentId] = useState(null);
  const [editPayment, setEditPayment] = useState({ feeType: '', amount: '' });
  const startEditPayment = (p) => { setEditingPaymentId(p.id); setEditPayment({ feeType: p.feeType, amount: String(p.amount) }); };
  const saveEditPayment = async (p) => {
    try {
      await FeeService.updatePayment(p.id, { feeType: editPayment.feeType, amount: Number(editPayment.amount || 0) });
      toast.success('Payment updated');
      setEditingPaymentId(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };
  const handleDeletePayment = async (p) => {
    const student = studentMap[p.studentId];
    const ok = window.confirm(
      `Permanently delete this ₹${p.amount} ${p.feeType} payment for ${student?.name || 'this student'}?\n\nThis cannot be undone.`
    );
    if (!ok) return;
    try {
      await FeeService.removePayment(p.id);
      toast.success('Payment deleted');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Cumulative paid so far for one student + one fee structure / transport
  // assignment (used to build the "Fee Status" block on an invoice).
  const paidForStructureOf = (studentId, structureId) => payments
    .filter((p) => p.studentId === studentId && p.structureId === structureId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const paidForTransportOf = (studentId, transportFeeId) => payments
    .filter((p) => p.studentId === studentId && p.transportFeeId === transportFeeId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  // Builds the invoice's "Fee Status" summaries for a session-based payment
  // (never for a miscellaneous/combined one — downloadInvoice itself skips
  // that block when the payment has `items`): the fee head actually being
  // paid, plus — if the student is also on a transport route — their
  // transport due, so a fee invoice reflects transport too when it applies.
  const summariesForPayment = (p) => {
    const summaries = [];
    if (p.structureId) {
      const struct = structures.find((s) => s.id === p.structureId);
      if (struct) {
        const d = computeStructureDue({ structure: struct, studentId: p.studentId, paid: paidForStructureOf(p.studentId, struct.id), discounts });
        summaries.push({ label: `${struct.feeName}${struct.term ? ` — ${struct.term}` : ''}`, total: d.net, paid: d.paid, due: d.due, isOverdue: d.isOverdue });
      }
    }
    const tFee = transportFees.find((f) => f.studentId === p.studentId);
    if (tFee) {
      const d = computeTransportDue({ fee: tFee, paid: paidForTransportOf(p.studentId, tFee.id) });
      summaries.push({ label: 'Transport', total: d.net, paid: d.paid, due: d.due, isOverdue: d.isOverdue });
    }
    return summaries;
  };

  const handleDownloadInvoice = (p, colorMode) => downloadInvoice({
    student: studentMap[p.studentId], payment: p, className: className(studentClassId(p.studentId)), colorMode,
    summaries: summariesForPayment(p),
  });

  const [visibleCount, setVisibleCount] = useState(5);
  const recentTransactions = payments.slice(0, visibleCount);
  const cycleVisible = () => setVisibleCount((n) => (n >= 20 ? 5 : n + 5));

  const [linkStudentId, setLinkStudentId] = useState('');
  const [linkStructureId, setLinkStructureId] = useState('');
  const [linkFeeName, setLinkFeeName] = useState('');
  const [linkTerm, setLinkTerm] = useState('');
  const [linkAmount, setLinkAmount] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatedLink, setGeneratedLink] = useState(null);

  const linkStudent = studentMap[linkStudentId];
  const structuresForLinkStudent = linkStudent ? structures.filter((s) => s.classId === linkStudent.classId) : [];
  const linkPaidSoFar = (structureId) => payments
    .filter((p) => p.studentId === linkStudentId && p.structureId === structureId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const handlePickLinkStructure = (id) => {
    setLinkStructureId(id);
    if (id === 'custom') { setLinkFeeName(''); setLinkTerm(''); setLinkAmount(''); return; }
    const s = structures.find((x) => x.id === id);
    if (!s) return;
    const { due, net } = computeStructureDue({ structure: s, studentId: linkStudentId, paid: linkPaidSoFar(id), discounts });
    setLinkFeeName(s.feeName); setLinkTerm(s.term); setLinkAmount(String(due > 0 ? due : net));
  };

  const handleGenerateLink = async (e) => {
    e.preventDefault();
    if (!linkStudentId || !linkFeeName || !linkAmount) return toast.error('Pick a student, fee head and amount');
    setGenerating(true);
    try {
      const { token } = await Api.createPaymentRequest({
        studentId: linkStudentId, amount: Number(linkAmount), feeName: linkFeeName, term: linkTerm || null,
        structureId: linkStructureId && linkStructureId !== 'custom' ? linkStructureId : null,
      });
      const url = `${window.location.origin}/pay/${token}`;
      setGeneratedLink({ url, studentName: linkStudent?.name });
      toast.success("Payment link generated — it also appears on the student's own Fee Status page now");
      setLinkStudentId(''); setLinkStructureId(''); setLinkFeeName(''); setLinkTerm(''); setLinkAmount('');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const copyLink = (url) => {
    navigator.clipboard.writeText(url);
    toast.success('Link copied');
  };

  const handleCancelRequest = async (r) => {
    const ok = window.confirm("Cancel this payment link? It will stop working and disappear from the student's portal.");
    if (!ok) return;
    try {
      await Api.cancelPaymentRequest({ requestId: r.id });
      toast.success('Link cancelled');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // --- Discounts / concessions (e.g. sibling discount, staff-ward discount,
  // needs-based waiver) — for a specific student, either against one fee
  // head or all of their fees. ---
  const [discStudentId, setDiscStudentId] = useState('');
  const [discStructureId, setDiscStructureId] = useState('');
  const [discType, setDiscType] = useState('flat');
  const [discValue, setDiscValue] = useState('');
  const [discReason, setDiscReason] = useState('');
  const [savingDiscount, setSavingDiscount] = useState(false);

  const discStudent = studentMap[discStudentId];
  const structuresForDiscStudent = discStudent ? structures.filter((s) => s.classId === discStudent.classId) : [];

  const handleAddDiscount = async (e) => {
    e.preventDefault();
    if (!discStudentId || !discValue) return toast.error(discType === 'start_override' ? 'Pick a student and a start date' : 'Pick a student and enter a value');
    if ((discType === 'override' || discType === 'start_override') && !discStructureId) {
      return toast.error(discType === 'override' ? 'A custom-rate override needs a specific fee head picked' : 'A custom start month needs a specific fee head picked');
    }
    setSavingDiscount(true);
    try {
      await FeeService.createDiscount({
        studentId: discStudentId,
        structureId: discStructureId || null,
        type: discType,
        value: discType === 'start_override' ? null : Number(discValue),
        startDate: discType === 'start_override' ? discValue : null,
        reason: discReason.trim() || null,
        createdBy: currentUser.uid,
      });
      toast.success(discType === 'start_override' ? 'Custom start month set' : 'Discount added');
      setDiscStudentId(''); setDiscStructureId(''); setDiscType('flat'); setDiscValue(''); setDiscReason('');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingDiscount(false);
    }
  };

  const handleRemoveDiscount = async (d) => {
    const who = studentMap[d.studentId]?.name || 'this student';
    const ok = window.confirm(`Remove this discount for ${who}?`);
    if (!ok) return;
    try {
      await FeeService.removeDiscount(d.id);
      toast.success('Discount removed');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // --- Miscellaneous / combined payment — for anything outside the defined
  // fee structures (a Teacher's Day contribution, a one-off admission fee,
  // a fine, or several such things at once for the same student), recorded
  // as ONE payment with multiple line items and ONE invoice at the end. ---
  const miscLineIdRef = React.useRef(0);
  const newMiscLine = () => ({ _id: `l${miscLineIdRef.current += 1}`, name: '', amount: '' });
  const [miscStudentId, setMiscStudentId] = useState('');
  const [miscMethod, setMiscMethod] = useState('cash');
  const [miscLines, setMiscLines] = useState(() => [newMiscLine()]);
  const [recordingMisc, setRecordingMisc] = useState(false);

  const miscStudent = studentMap[miscStudentId];
  const miscTotal = miscLines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0);

  const updateMiscLine = (id, field, value) => {
    setMiscLines((lines) => lines.map((l) => (l._id === id ? { ...l, [field]: value } : l)));
  };
  const addMiscLine = () => setMiscLines((lines) => [...lines, newMiscLine()]);
  const removeMiscLine = (id) => setMiscLines((lines) => (lines.length > 1 ? lines.filter((l) => l._id !== id) : lines));
  const resetMiscForm = () => { setMiscStudentId(''); setMiscMethod('cash'); setMiscLines([newMiscLine()]); };

  const handleRecordMisc = async (e) => {
    e.preventDefault();
    const validLines = miscLines.filter((l) => l.name.trim() && Number(l.amount) > 0);
    if (!miscStudentId) return toast.error('Pick a student');
    if (validLines.length === 0) return toast.error('Add at least one item with a name and amount');
    setRecordingMisc(true);
    try {
      const total = validLines.reduce((sum, l) => sum + Number(l.amount), 0);
      const payment = await FeeService.recordManualPayment({
        studentId: miscStudentId,
        amount: total,
        feeType: validLines.length > 1 ? `Miscellaneous (${validLines.length} items)` : validLines[0].name,
        term: null,
        method: miscMethod,
        structureId: null,
        items: validLines.map((l) => ({ name: l.name.trim(), amount: Number(l.amount) })),
        recordedBy: currentUser.uid,
      });
      toast.success('Payment recorded');
      // Generate the combined invoice right away, in one go.
      await downloadInvoice({
        student: miscStudent,
        payment: { id: payment.id, amount: total, method: miscMethod, items: validLines, createdAt: Date.now() },
        className: className(miscStudent?.classId),
      });
      resetMiscForm();
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRecordingMisc(false);
    }
  };

  if (!allowed) {
    return (
      <div className="card">
        <h3><FeesIcon size={17} /> Fee Management</h3>
        <p className="muted">You don't have permission to manage fees. Ask the owner to grant this from Staff Permissions.</p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading fee data..." />;

  return (
    <div>
      <div className="card">
        <h3><FeesIcon size={17} /> Define fee structure</h3>
        <p className="muted" style={{ marginBottom: 12 }}>
          Set up each class's fee heads once — Tuition, Exam Fee, Transport, Books &amp; Diary, or anything else.
          Payments below are then tied to these, so what's due and what's paid stays clear per student.
        </p>
        {classes.length === 0 && (
          <p className="muted" style={{ marginBottom: 12, color: 'var(--danger, #c0392b)' }}>
            No classes found yet. Go to <strong>Classes</strong> (in the sidebar) and add your classes first —
            the dropdowns below will fill in automatically once at least one class exists.
          </p>
        )}
        <form onSubmit={handleAddStructure}>
          <div className="grid grid-4">
            <div className="form-group">
              <label>Class</label>
              <select value={structureForm.classId} onChange={(e) => setStructureForm({ ...structureForm, classId: e.target.value })} disabled={classes.length === 0}>
                <option value="">Select class</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Term</label>
              <input value={structureForm.term} onChange={(e) => setStructureForm({ ...structureForm, term: e.target.value })} placeholder="e.g. Term 1" />
            </div>
            <div className="form-group">
              <label>Fee name</label>
              <input
                list="fee-category-list"
                value={structureForm.feeName}
                onChange={(e) => setStructureForm({ ...structureForm, feeName: e.target.value })}
                placeholder="e.g. Tuition"
              />
              <datalist id="fee-category-list">
                {FEE_CATEGORIES.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div className="form-group">
              <label>Amount (₹)</label>
              <input type="number" value={structureForm.amount} onChange={(e) => setStructureForm({ ...structureForm, amount: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-4">
            <div className="form-group">
              <label>Billing</label>
              <select value={structureForm.frequency} onChange={(e) => setStructureForm({ ...structureForm, frequency: e.target.value })}>
                {FEE_FREQUENCIES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
            </div>
            {structureForm.frequency !== 'one_time' && (
              <div className="form-group">
                <label>Starts from</label>
                <input type="date" value={structureForm.startDate} onChange={(e) => setStructureForm({ ...structureForm, startDate: e.target.value })} />
              </div>
            )}
          </div>
          {structureForm.frequency !== 'one_time' && (
            <p className="faint" style={{ marginTop: -6, marginBottom: 12, fontSize: 12 }}>
              This will bill ₹{structureForm.amount || 0} every {structureForm.frequency === 'monthly' ? 'month' : 'year'}
              {' '}from the start date — the due amount adds up automatically each period until paid, and shows up
              red on the student's portal once a period has passed unpaid.
              {structureForm.frequency === 'monthly' && (
                <> The start date defaults to the current academic session (March–March, 12 months) — it stops
                  accruing once that session ends, so it won't run into next year's fee by mistake. If a student
                  is admitted partway through the session, use <strong>Discounts &amp; custom rates</strong> below
                  to set a custom start month just for them.</>
              )}
            </p>
          )}
          <button className="btn" disabled={savingStructure}><PlusIcon size={14} /> {savingStructure ? 'Adding...' : 'Add Structure'}</button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ margin: '0 0 4px' }}>Fee structures</h3>
        <FilterBar
          fields={[
            {
              key: 'class', type: 'select', label: 'Class', value: structureFilter, onChange: setStructureFilter,
              options: [{ value: '', label: 'All classes' }, ...classes.map((c) => ({ value: c.id, label: c.name }))],
            },
          ]}
          onClear={() => setStructureFilter('')}
        />
        {filteredStructures.length === 0 && <p className="muted">No fee structures defined yet.</p>}
        {filteredStructures.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Class</th><th>Term</th><th>Fee name</th><th>Billing</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>
                {filteredStructures.map((s) => {
                  const editing = editingStructureId === s.id;
                  return (
                    <tr key={s.id}>
                      <td>{className(s.classId)}</td>
                      <td>{editing ? <input style={{ width: 110 }} value={editStructure.term} onChange={(e) => setEditStructure({ ...editStructure, term: e.target.value })} /> : s.term}</td>
                      <td>{editing ? <input style={{ width: 140 }} value={editStructure.feeName} onChange={(e) => setEditStructure({ ...editStructure, feeName: e.target.value })} /> : s.feeName}</td>
                      <td>
                        {editing ? (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <input type="number" style={{ width: 80 }} value={editStructure.amount} onChange={(e) => setEditStructure({ ...editStructure, amount: e.target.value })} />
                            <select style={{ width: 110 }} value={editStructure.frequency} onChange={(e) => setEditStructure({ ...editStructure, frequency: e.target.value })}>
                              {FEE_FREQUENCIES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                            </select>
                            {editStructure.frequency !== 'one_time' && (
                              <input type="date" style={{ width: 140 }} value={editStructure.startDate} onChange={(e) => setEditStructure({ ...editStructure, startDate: e.target.value })} />
                            )}
                          </div>
                        ) : (
                          <>
                            {billingLabel(s)}
                            {(s.frequency === 'monthly' || s.frequency === 'yearly') && (
                              <span className="faint" style={{ display: 'block', fontSize: 11 }}>
                                since {s.startDate ? new Date(s.startDate).toLocaleDateString() : '—'}
                                {s.frequency === 'monthly' && sessionEndFor(s) && ` · session ends ${sessionEndFor(s).toLocaleDateString()}`}
                              </span>
                            )}
                          </>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {editing ? (
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button className="btn sm" onClick={() => saveEditStructure(s)}>Save</button>
                            <button className="btn sm secondary" onClick={() => setEditingStructureId(null)}>Cancel</button>
                          </div>
                        ) : isOwner && (
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button className="icon-btn" title="Edit" onClick={() => startEditStructure(s)}><EditIcon size={14} /></button>
                            <button className="icon-btn danger" title="Delete" onClick={() => handleDeleteStructure(s)}><TrashIcon size={14} /></button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3><SparkIcon size={17} /> Discounts &amp; custom rates</h3>
        <p className="muted" style={{ marginBottom: 12 }}>
          Give a specific student a discount (sibling/staff concession, a waiver — flat ₹ or %, applied to one fee
          head or all of their fees), or set a completely custom rate for one fee head just for them — e.g. the
          whole Play class pays ₹100/month tuition, but one student is set to ₹200/month or ₹80/month instead.
          Or, if a student is admitted partway through the session, set a <strong>custom start month</strong> so
          their fee only accrues from their admission month onward instead of the whole session — e.g. the session
          starts in March but this student only owes from August, so August through the session's March end
          (8 months) is calculated for them, not the full 12. It's applied automatically wherever their due
          amount is shown or paid, including their portal and invoices.
        </p>
        <form onSubmit={handleAddDiscount}>
          <div className="form-group" style={{ maxWidth: 420 }}>
            <label>Student</label>
            <StudentPicker students={students} classes={classes} value={discStudentId} onChange={(id) => { setDiscStudentId(id); setDiscStructureId(''); }} />
          </div>
          {discStudentId && (
            <>
              <div className="grid grid-4">
                <div className="form-group">
                  <label>Fee head {(discType !== 'override' && discType !== 'start_override') && <span className="faint">(optional)</span>}</label>
                  <select value={discStructureId} onChange={(e) => setDiscStructureId(e.target.value)}>
                    <option value="">{(discType === 'override' || discType === 'start_override') ? 'Select fee head' : 'All fees for this student'}</option>
                    {structuresForDiscStudent.map((s) => (
                      <option key={s.id} value={s.id}>{s.feeName} — {s.term}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Type</label>
                  <select value={discType} onChange={(e) => setDiscType(e.target.value)}>
                    {DISCOUNT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>{discType === 'override' ? 'New rate (₹ per period)' : discType === 'start_override' ? 'Start billing from' : discType === 'percent' ? 'Value (%)' : 'Value (₹)'}</label>
                  {discType === 'start_override'
                    ? <input type="date" value={discValue} onChange={(e) => setDiscValue(e.target.value)} />
                    : <input type="number" value={discValue} onChange={(e) => setDiscValue(e.target.value)} />}
                </div>
                <div className="form-group">
                  <label>Reason <span className="faint">(optional)</span></label>
                  <input value={discReason} onChange={(e) => setDiscReason(e.target.value)} placeholder="e.g. Sibling discount" />
                </div>
              </div>
              <button className="btn" disabled={savingDiscount}><PlusIcon size={14} /> {savingDiscount ? 'Adding...' : 'Add'}</button>
            </>
          )}
        </form>

        {discounts.length > 0 && (
          <div className="table-wrap" style={{ marginTop: 16 }}>
            <table>
              <thead><tr><th>Student</th><th>Applies to</th><th>Type</th><th>Value</th><th>Reason</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>
                {discounts.map((d) => {
                  const struct = structures.find((s) => s.id === d.structureId);
                  return (
                    <tr key={d.id}>
                      <td>{studentMap[d.studentId]?.name || d.studentId}</td>
                      <td>{struct ? `${struct.feeName} — ${struct.term}` : <span className="badge primary">All fees</span>}</td>
                      <td>
                        {d.type === 'override' ? <span className="badge warning">Custom rate</span>
                          : d.type === 'start_override' ? <span className="badge primary">Custom start</span>
                            : d.type === 'percent' ? 'Percent' : 'Flat'}
                      </td>
                      <td>
                        {d.type === 'start_override'
                          ? (d.startDate ? `from ${new Date(d.startDate).toLocaleDateString()}` : '—')
                          : d.type === 'percent' ? `${d.value}%`
                            : `₹${Number(d.value).toLocaleString('en-IN')}${d.type === 'override' ? '/period' : ''}`}
                      </td>
                      <td>{d.reason || '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="icon-btn danger" title="Remove" onClick={() => handleRemoveDiscount(d)}><TrashIcon size={14} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3><PlusIcon size={17} /> Record a payment</h3>
        <p className="muted" style={{ marginBottom: 12 }}>
          Pick the student and which fee head this is for — the amount is filled in from the defined structure
          (adjust it if it's a partial payment). Use "Custom / other charge" for anything outside the defined
          structures. Cash, cheque and bank transfer only — for an online payment, generate a payment link below instead.
        </p>
        <form onSubmit={handleRecordPayment}>
          <div className="form-group" style={{ maxWidth: 420 }}>
            <label>Student</label>
            <StudentPicker students={students} classes={classes} value={payStudentId} onChange={(id) => { setPayStudentId(id); setPayStructureId(''); setPayFeeName(''); setPayTerm(''); setPayAmount(''); }} />
          </div>

          {payStudentId && (
            <>
              <div className="form-group" style={{ maxWidth: 420 }}>
                <label>Fee head</label>
                <select value={payStructureId} onChange={(e) => handlePickStructure(e.target.value)}>
                  <option value="">Select fee head</option>
                  {structuresForPayStudent.map((s) => {
                    const { due, periods } = dueForPayStructure(s);
                    const periodTag = s.frequency !== 'one_time' ? ` × ${periods} ${s.frequency === 'monthly' ? 'mo' : 'yr'}` : '';
                    return (
                      <option key={s.id} value={s.id}>
                        {s.feeName} — {s.term} ({billingLabel(s)}{periodTag}, due ₹{due})
                      </option>
                    );
                  })}
                  {payStudentTransportFee && (() => {
                    const { due, periods } = dueForPayTransport(payStudentTransportFee);
                    return (
                      <option value={`transport:${payStudentTransportFee.id}`}>
                        Transport (₹{payStudentTransportFee.amount}/month × {periods} mo, due ₹{due})
                      </option>
                    );
                  })()}
                  <option value="custom">Custom / other charge</option>
                </select>
                {structuresForPayStudent.length === 0 && (
                  <p className="faint" style={{ marginTop: 6 }}>
                    No fee structure defined for {className(payStudent?.classId)} yet — define one above, or use Custom.
                  </p>
                )}
              </div>

              {payStructureId && (
                <div className="grid grid-3" style={{ maxWidth: 620 }}>
                  <div className="form-group">
                    <label>Fee name</label>
                    <input value={payFeeName} onChange={(e) => setPayFeeName(e.target.value)} disabled={payStructureId !== 'custom'} />
                  </div>
                  <div className="form-group">
                    <label>Term <span className="faint">(optional)</span></label>
                    <input value={payTerm} onChange={(e) => setPayTerm(e.target.value)} disabled={payStructureId !== 'custom'} />
                  </div>
                  <div className="form-group">
                    <label>Amount (₹)</label>
                    <input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                  </div>
                </div>
              )}

              <div className="form-group" style={{ maxWidth: 220 }}>
                <label>Method</label>
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                  {MANUAL_METHODS.map((m) => <option key={m} value={m}>{METHOD_LABELS[m]}</option>)}
                </select>
              </div>

              <button className="btn" disabled={recording || !payStructureId}>{recording ? 'Recording...' : 'Record Payment'}</button>
            </>
          )}
        </form>
      </div>

      <div className="card">
        <h3><PlusIcon size={17} /> Miscellaneous / combined payment</h3>
        <p className="muted" style={{ marginBottom: 12 }}>
          For anything outside the defined fee structures — a Teacher's Day contribution, an admission fee, a fine,
          or several such charges for the same student at once. Add as many lines as you need; it's recorded as one
          payment and one invoice is generated for all of it together.
        </p>
        <form onSubmit={handleRecordMisc}>
          <div className="form-group" style={{ maxWidth: 420 }}>
            <label>Student</label>
            <StudentPicker students={students} classes={classes} value={miscStudentId} onChange={setMiscStudentId} />
          </div>

          {miscStudentId && (
            <>
              {miscLines.map((line, i) => (
                <div className="grid grid-4" key={line._id} style={{ alignItems: 'end' }}>
                  <div className="form-group" style={{ gridColumn: 'span 2' }}>
                    <label>Item {i + 1}</label>
                    <input
                      list="fee-category-list"
                      value={line.name}
                      onChange={(e) => updateMiscLine(line._id, 'name', e.target.value)}
                      placeholder="e.g. Teacher's Day contribution"
                    />
                  </div>
                  <div className="form-group">
                    <label>Amount (₹)</label>
                    <input type="number" value={line.amount} onChange={(e) => updateMiscLine(line._id, 'amount', e.target.value)} />
                  </div>
                  <div className="form-group">
                    <button
                      type="button"
                      className="btn sm secondary"
                      onClick={() => removeMiscLine(line._id)}
                      disabled={miscLines.length === 1}
                      style={{ marginBottom: 2 }}
                    >
                      <TrashIcon size={13} /> Remove
                    </button>
                  </div>
                </div>
              ))}
              <button type="button" className="btn sm secondary" onClick={addMiscLine} style={{ marginBottom: 14 }}>
                <PlusIcon size={13} /> Add another item
              </button>

              <div className="grid grid-4">
                <div className="form-group">
                  <label>Method</label>
                  <select value={miscMethod} onChange={(e) => setMiscMethod(e.target.value)}>
                    {MANUAL_METHODS.map((m) => <option key={m} value={m}>{METHOD_LABELS[m]}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Total</label>
                  <div style={{ fontWeight: 800, fontSize: 17, padding: '8px 0' }}>₹{miscTotal.toLocaleString('en-IN')}</div>
                </div>
              </div>

              <button className="btn" disabled={recordingMisc || miscTotal <= 0}>
                {recordingMisc ? 'Recording...' : 'Record Payment & Generate Invoice'}
              </button>
            </>
          )}
        </form>
      </div>

      <div className="card">
        <h3><SparkIcon size={17} /> Generate an online payment link</h3>
        <p className="muted" style={{ marginBottom: 12 }}>
          For an online payment, generate a link here and share it with the student/parent — or they can pay
          directly from the student's own portal, since it shows up there the moment you generate it.
          Once paid, it's recorded automatically and can't be edited or deleted (unlike cash entries).
        </p>
        <form onSubmit={handleGenerateLink}>
          <div className="form-group" style={{ maxWidth: 420 }}>
            <label>Student</label>
            <StudentPicker students={students} classes={classes} value={linkStudentId} onChange={(id) => { setLinkStudentId(id); setLinkStructureId(''); setLinkFeeName(''); setLinkTerm(''); setLinkAmount(''); }} />
          </div>
          {linkStudentId && (
            <>
              <div className="form-group" style={{ maxWidth: 420 }}>
                <label>Fee head</label>
                <select value={linkStructureId} onChange={(e) => handlePickLinkStructure(e.target.value)}>
                  <option value="">Select fee head</option>
                  {structuresForLinkStudent.map((s) => {
                    const { due } = computeStructureDue({ structure: s, studentId: linkStudentId, paid: linkPaidSoFar(s.id), discounts });
                    return (
                      <option key={s.id} value={s.id}>{s.feeName} — {s.term} ({billingLabel(s)}, due ₹{due})</option>
                    );
                  })}
                  <option value="custom">Custom / other charge</option>
                </select>
              </div>
              {linkStructureId && (
                <div className="grid grid-3" style={{ maxWidth: 620 }}>
                  <div className="form-group"><label>Fee name</label><input value={linkFeeName} onChange={(e) => setLinkFeeName(e.target.value)} disabled={linkStructureId !== 'custom'} /></div>
                  <div className="form-group"><label>Term <span className="faint">(optional)</span></label><input value={linkTerm} onChange={(e) => setLinkTerm(e.target.value)} disabled={linkStructureId !== 'custom'} /></div>
                  <div className="form-group"><label>Amount (₹)</label><input type="number" value={linkAmount} onChange={(e) => setLinkAmount(e.target.value)} /></div>
                </div>
              )}
              <button className="btn" disabled={generating || !linkStructureId}>{generating ? 'Generating...' : 'Generate Link'}</button>
            </>
          )}
        </form>

        {generatedLink && (
          <div className="list-item" style={{ marginTop: 14 }}>
            <div style={{ overflow: 'hidden' }}>
              <strong>Link ready for {generatedLink.studentName}</strong>
              <div className="muted" style={{ wordBreak: 'break-all' }}>{generatedLink.url}</div>
            </div>
            <button className="btn sm secondary" onClick={() => copyLink(generatedLink.url)}><ClipboardCheckIcon size={13} /> Copy</button>
          </div>
        )}

        {requests.filter((r) => r.status === 'pending').length > 0 && (
          <>
            <h4 style={{ marginTop: 18, marginBottom: 8, fontSize: 13.5 }}>Awaiting payment</h4>
            {requests.filter((r) => r.status === 'pending').map((r) => (
              <div className="list-item" key={r.id}>
                <div>
                  <strong>{studentMap[r.studentId]?.name || r.studentId}</strong>
                  <div className="muted">{r.feeName}{r.term ? ` — ${r.term}` : ''} · ₹{Number(r.amount).toLocaleString('en-IN')}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn sm secondary" onClick={() => copyLink(`${window.location.origin}/pay/${r.token}`)}>Copy link</button>
                  <button className="btn sm danger" onClick={() => handleCancelRequest(r)}>Cancel</button>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      <div className="card">
        <h3 style={{ margin: '0 0 4px' }}>Payments</h3>
        <FilterBar
          fields={[
            {
              key: 'class', type: 'select', label: 'Class', value: paymentsFilter, onChange: setPaymentsFilter,
              options: [{ value: '', label: 'All classes' }, ...classes.map((c) => ({ value: c.id, label: c.name }))],
            },
          ]}
          onClear={() => setPaymentsFilter('')}
        />
        <PaymentsTable
          rows={filteredPayments}
          studentMap={studentMap}
          isOwner={isOwner}
          editingPaymentId={editingPaymentId}
          editPayment={editPayment}
          setEditPayment={setEditPayment}
          startEditPayment={startEditPayment}
          saveEditPayment={saveEditPayment}
          cancelEditPayment={() => setEditingPaymentId(null)}
          handleDeletePayment={handleDeletePayment}
          handleDownloadInvoice={handleDownloadInvoice}
        />
      </div>

      <div className="card">
        <h3 style={{ margin: 0, marginBottom: 12 }}>Recent transactions <span className="faint">(any class)</span></h3>
        <PaymentsTable
          rows={recentTransactions}
          studentMap={studentMap}
          isOwner={isOwner}
          editingPaymentId={editingPaymentId}
          editPayment={editPayment}
          setEditPayment={setEditPayment}
          startEditPayment={startEditPayment}
          saveEditPayment={saveEditPayment}
          cancelEditPayment={() => setEditingPaymentId(null)}
          handleDeletePayment={handleDeletePayment}
          handleDownloadInvoice={handleDownloadInvoice}
          showClass
          classNameFor={(p) => className(studentClassId(p.studentId))}
        />
        {payments.length > 5 && (
          <button className="btn sm secondary" style={{ marginTop: 10 }} onClick={cycleVisible}>
            {visibleCount >= 20 ? 'Show fewer' : `View more (showing ${Math.min(visibleCount, payments.length)} of ${payments.length})`}
          </button>
        )}
      </div>
    </div>
  );
}

function PaymentsTable({
  rows, studentMap, isOwner, editingPaymentId, editPayment, setEditPayment,
  startEditPayment, saveEditPayment, cancelEditPayment, handleDeletePayment, handleDownloadInvoice,
  showClass, classNameFor,
}) {
  if (rows.length === 0) return <p className="muted">No payments yet.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Student</th>
            {showClass && <th>Class</th>}
            <th>Fee</th><th>Amount</th><th>Method</th><th>Date</th><th style={{ textAlign: 'right' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => {
            const editing = editingPaymentId === p.id;
            const isOnline = p.method === 'online';
            return (
              <tr key={p.id}>
                <td>{studentMap[p.studentId]?.name || p.studentId}</td>
                {showClass && <td>{classNameFor(p)}</td>}
                <td>
                  {editing
                    ? <input style={{ width: 130 }} value={editPayment.feeType} onChange={(e) => setEditPayment({ ...editPayment, feeType: e.target.value })} />
                    : (
                      <span title={Array.isArray(p.items) ? p.items.map((it) => `${it.name}: ₹${it.amount}`).join(', ') : undefined}>
                        {p.feeType}
                      </span>
                    )}
                </td>
                <td>{editing ? <input type="number" style={{ width: 90 }} value={editPayment.amount} onChange={(e) => setEditPayment({ ...editPayment, amount: e.target.value })} /> : `₹${Number(p.amount).toLocaleString('en-IN')}`}</td>
                <td>
                  {isOnline
                    ? <span className="badge success"><LockIcon size={11} /> Online</span>
                    : <span className="badge neutral">{METHOD_LABELS[p.method] || p.method}</span>}
                </td>
                <td>{new Date(p.createdAt).toLocaleDateString()}</td>
                <td style={{ textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                    {editing ? (
                      <>
                        <button className="btn sm" onClick={() => saveEditPayment(p)}>Save</button>
                        <button className="btn sm secondary" onClick={cancelEditPayment}>Cancel</button>
                      </>
                    ) : (
                      <>
                        <DownloadButtons label="Invoice" onDownload={(mode) => handleDownloadInvoice(p, mode)} />
                        {isOwner && !isOnline && (
                          <>
                            <button className="icon-btn" title="Edit" onClick={() => startEditPayment(p)}><EditIcon size={14} /></button>
                            <button className="icon-btn danger" title="Delete" onClick={() => handleDeletePayment(p)}><TrashIcon size={14} /></button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
