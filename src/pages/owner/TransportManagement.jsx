import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { TransportService } from '../../services/transportService';
import { StudentService } from '../../services/studentService';
import { ClassService } from '../../services/classService';
import { FeeService } from '../../services/feeService';
import { useAuth } from '../../context/AuthContext';
import { currentSessionStartDate } from '../../utils/constants';
import { computeTransportDue, sessionEndFor } from '../../utils/feeCalc';
import { downloadInvoice } from '../../utils/invoice';
import StudentPicker from '../../components/StudentPicker';
import Loader from '../../components/Loader';
import DownloadButtons from '../../components/DownloadButtons';
import {
  PlusIcon, TransportIcon, CheckCircleIcon, TrashIcon, EditIcon, AlertIcon,
} from '../../components/icons/Icons';

const METHOD_LABELS = { cash: 'Cash', cheque: 'Cheque', bank_transfer: 'Bank Transfer' };
const MANUAL_METHODS = ['cash', 'cheque', 'bank_transfer'];

export default function TransportManagement() {
  const { currentUser, hasPermission } = useAuth();
  const allowed = hasPermission('MANAGE_TRANSPORT');
  const [routes, setRoutes] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [fees, setFees] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [routeForm, setRouteForm] = useState({ name: '', vehicleNo: '', driverName: '', driverPhone: '', monthlyFee: '' });
  const [assignForm, setAssignForm] = useState({ studentId: '', routeId: '', amount: '', startDate: currentSessionStartDate() });

  const load = async () => {
    setLoading(true);
    const [r, s, c, f, allPayments] = await Promise.all([
      TransportService.listRoutes(), StudentService.list(), ClassService.list(), TransportService.listAllFees(),
      FeeService.allPayments(),
    ]);
    setRoutes(r); setStudents(s); setClasses(c); setFees(f);
    // Transport payments are recorded in the same feePayments collection
    // (tagged with transportFeeId instead of structureId) so they can be
    // paid/edited/invoiced from Fee Management too — here we just need the
    // ones tied to a transport fee, to compute what's due per student.
    setPayments(allPayments.filter((p) => p.transportFeeId));
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const studentMap = Object.fromEntries(students.map((s) => [s.id, s]));
  const classMap = Object.fromEntries(classes.map((c) => [c.id, c]));
  const routeMap = Object.fromEntries(routes.map((r) => [r.id, r]));
  const className = (id) => classMap[id]?.name || '—';

  const paidForFee = (feeId) => payments
    .filter((p) => p.transportFeeId === feeId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  // Full due breakdown for a transport assignment — same session-based
  // math (accrues monthly, capped at 12 months/session) as regular fee
  // structures use, since a route assignment already has its own per-
  // student amount and start date (no separate override needed).
  const dueForFee = (f) => computeTransportDue({ fee: f, paid: paidForFee(f.id) });

  const handleCreateRoute = async (e) => {
    e.preventDefault();
    await TransportService.createRoute({ ...routeForm, monthlyFee: Number(routeForm.monthlyFee) });
    toast.success('Route added');
    setRouteForm({ name: '', vehicleNo: '', driverName: '', driverPhone: '', monthlyFee: '' });
    load();
  };

  const handleRemoveRoute = async (id) => {
    if (!window.confirm('Remove this route? Students already assigned to it will keep their existing fee record, but the route details will be gone.')) return;
    await TransportService.removeRoute(id);
    load();
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!assignForm.studentId) { toast.error('Pick a student first'); return; }
    if (!assignForm.routeId) { toast.error('Pick a route first'); return; }
    await TransportService.assignFee({
      studentId: assignForm.studentId,
      routeId: assignForm.routeId,
      amount: Number(assignForm.amount),
      startDate: assignForm.startDate || currentSessionStartDate(),
    });
    toast.success('Student assigned to route');
    setAssignForm({ studentId: '', routeId: '', amount: '', startDate: currentSessionStartDate() });
    load();
  };

  const handleRemoveFee = async (fee) => {
    const studentName = studentMap[fee.studentId]?.name || 'this student';
    if (!window.confirm(`Remove ${studentName} from this route? Their transport fee record will be deleted (payments already recorded against it are kept).`)) return;
    await TransportService.removeFee(fee.id);
    toast.success('Removed');
    load();
  };

  // --- Editing a student's transport rate/start date (e.g. admitted
  // partway through the session, so their fee should only start from
  // their own admission month, not the full session) ---
  const [editingFeeId, setEditingFeeId] = useState(null);
  const [editFee, setEditFee] = useState({ amount: '', startDate: currentSessionStartDate() });
  const startEditFee = (f) => { setEditingFeeId(f.id); setEditFee({ amount: String(f.amount), startDate: f.startDate || currentSessionStartDate() }); };
  const saveEditFee = async (f) => {
    try {
      await TransportService.updateFee(f.id, {
        amount: Number(editFee.amount || 0),
        startDate: editFee.startDate || currentSessionStartDate(),
      });
      toast.success('Transport fee updated');
      setEditingFeeId(null);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // --- Recording a transport payment (same manual cash/cheque/bank flow as
  // regular fees) — generates an invoice with the same Total/Paid/Due
  // (orange, red if overdue) breakdown that fee-structure invoices show. ---
  const [payStudentId, setPayStudentId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [recording, setRecording] = useState(false);

  const payFee = fees.find((f) => f.studentId === payStudentId);
  const payableStudentIds = new Set(fees.map((f) => f.studentId));
  const payableStudents = students.filter((s) => payableStudentIds.has(s.id));

  const handlePickPayStudent = (id) => {
    setPayStudentId(id);
    const f = fees.find((x) => x.studentId === id);
    if (!f) { setPayAmount(''); return; }
    const { due, net } = dueForFee(f);
    setPayAmount(String(due > 0 ? due : net));
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payStudentId || !payFee || !payAmount) return toast.error('Pick a student and enter an amount');
    setRecording(true);
    try {
      const amount = Number(payAmount);
      const payment = await FeeService.recordManualPayment({
        studentId: payStudentId,
        amount,
        feeType: 'Transport',
        term: null,
        method: payMethod,
        structureId: null,
        transportFeeId: payFee.id,
        recordedBy: currentUser.uid,
      });
      toast.success('Payment recorded');
      const student = studentMap[payStudentId];
      const newPaid = paidForFee(payFee.id) + amount;
      const d = computeTransportDue({ fee: payFee, paid: newPaid });
      await downloadInvoice({
        student,
        payment: { id: payment.id, amount, feeType: 'Transport', method: payMethod, createdAt: Date.now() },
        className: className(student?.classId),
        summaries: [{ label: 'Transport', total: d.net, paid: d.paid, due: d.due, isOverdue: d.isOverdue }],
      });
      setPayStudentId(''); setPayAmount(''); setPayMethod('cash');
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRecording(false);
    }
  };

  const handleDownloadInvoice = (p, colorMode) => {
    const f = fees.find((x) => x.id === p.transportFeeId);
    const student = studentMap[p.studentId];
    const summaries = f ? (() => {
      const d = dueForFee(f);
      return [{ label: 'Transport', total: d.net, paid: d.paid, due: d.due, isOverdue: d.isOverdue }];
    })() : [];
    downloadInvoice({ student, payment: p, className: className(student?.classId), colorMode, summaries });
  };

  if (!allowed) {
    return (
      <div className="card">
        <h3><TransportIcon size={17} /> Transport</h3>
        <p className="muted">You don't have permission to manage transport routes. Ask the owner to grant this from Staff Permissions.</p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading transport data..." />;

  return (
    <div>
      <div className="grid grid-2">
        <div className="card">
          <h3><PlusIcon size={16} /> Add a transport route</h3>
          <form onSubmit={handleCreateRoute}>
            <div className="form-group"><label>Route name</label><input value={routeForm.name} onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })} required /></div>
            <div className="form-group"><label>Vehicle number</label><input value={routeForm.vehicleNo} onChange={(e) => setRouteForm({ ...routeForm, vehicleNo: e.target.value })} /></div>
            <div className="form-group"><label>Driver name</label><input value={routeForm.driverName} onChange={(e) => setRouteForm({ ...routeForm, driverName: e.target.value })} /></div>
            <div className="form-group"><label>Driver phone</label><input value={routeForm.driverPhone} onChange={(e) => setRouteForm({ ...routeForm, driverPhone: e.target.value })} /></div>
            <div className="form-group"><label>Monthly fee (₹)</label><input type="number" value={routeForm.monthlyFee} onChange={(e) => setRouteForm({ ...routeForm, monthlyFee: e.target.value })} required /></div>
            <button className="btn">Add Route</button>
          </form>
        </div>

        <div className="card">
          <h3><TransportIcon size={16} /> Assign a student to a route</h3>
          <p className="muted" style={{ marginBottom: 12, fontSize: 12.5 }}>
            Billed monthly the same way tuition is — accrues automatically each month until paid, capped to the
            current academic session (12 months). "Starts from" defaults to the session start; change it if this
            student is joining partway through the session (e.g. joining in August only bills them from August).
          </p>
          <form onSubmit={handleAssign}>
            <div className="form-group">
              <label>Student</label>
              <StudentPicker
                students={students}
                classes={classes}
                value={assignForm.studentId}
                onChange={(studentId) => setAssignForm({ ...assignForm, studentId })}
              />
            </div>
            <div className="form-group">
              <label>Route</label>
              <select value={assignForm.routeId} onChange={(e) => {
                const r = routes.find((rt) => rt.id === e.target.value);
                setAssignForm({ ...assignForm, routeId: e.target.value, amount: r?.monthlyFee || '' });
              }} required>
                <option value="">Select route</option>
                {routes.map((r) => <option key={r.id} value={r.id}>{r.name} (₹{r.monthlyFee}/mo)</option>)}
              </select>
            </div>
            <div className="grid grid-2">
              <div className="form-group"><label>Fee amount (₹/month)</label><input type="number" value={assignForm.amount} onChange={(e) => setAssignForm({ ...assignForm, amount: e.target.value })} required /></div>
              <div className="form-group"><label>Starts from</label><input type="date" value={assignForm.startDate} onChange={(e) => setAssignForm({ ...assignForm, startDate: e.target.value })} required /></div>
            </div>
            <button className="btn">Assign</button>
          </form>
        </div>
      </div>

      <div className="card">
        <h3><TransportIcon size={17} /> All routes ({routes.length})</h3>
        {routes.length === 0 && <p className="muted">No routes added yet.</p>}
        {routes.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Route</th><th>Vehicle</th><th>Driver</th><th>Phone</th><th>Monthly fee</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>
                {routes.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td><td>{r.vehicleNo}</td><td>{r.driverName}</td><td>{r.driverPhone}</td><td>₹{r.monthlyFee}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn sm danger" onClick={() => handleRemoveRoute(r.id)}><TrashIcon size={13} /> Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3><TransportIcon size={17} /> Assigned students ({fees.length})</h3>
        {fees.length === 0 && <p className="muted">No students assigned to a route yet — use the form above.</p>}
        {fees.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Route</th><th>Fee</th><th>Since</th><th>Paid</th><th>Due</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>
                {fees.map((f) => {
                  const editing = editingFeeId === f.id;
                  const d = dueForFee(f);
                  const end = sessionEndFor({ frequency: 'monthly', startDate: f.startDate });
                  return (
                    <tr key={f.id}>
                      <td>{studentMap[f.studentId]?.name || f.studentId}</td>
                      <td>{routeMap[f.routeId]?.name || '—'}</td>
                      <td>
                        {editing
                          ? <input type="number" style={{ width: 80 }} value={editFee.amount} onChange={(e) => setEditFee({ ...editFee, amount: e.target.value })} />
                          : `₹${Number(f.amount).toLocaleString('en-IN')}/mo`}
                      </td>
                      <td>
                        {editing
                          ? <input type="date" style={{ width: 140 }} value={editFee.startDate} onChange={(e) => setEditFee({ ...editFee, startDate: e.target.value })} />
                          : (
                            <>
                              {f.startDate ? new Date(f.startDate).toLocaleDateString() : '—'}
                              {end && <span className="faint" style={{ display: 'block', fontSize: 11 }}>session ends {end.toLocaleDateString()}</span>}
                            </>
                          )}
                      </td>
                      <td>₹{d.paid.toLocaleString('en-IN')}</td>
                      <td>
                        {d.due > 0 ? (
                          <span className={`badge ${d.isOverdue ? 'danger' : 'warning'}`} title={d.isOverdue ? 'This is overdue — please pay to avoid further accumulation' : ''}>
                            <AlertIcon size={11} /> ₹{d.due.toLocaleString('en-IN')}{d.isOverdue ? ' overdue' : ''}
                          </span>
                        ) : <span className="badge success"><CheckCircleIcon size={11} /> Paid up</span>}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {editing ? (
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button className="btn sm" onClick={() => saveEditFee(f)}>Save</button>
                            <button className="btn sm secondary" onClick={() => setEditingFeeId(null)}>Cancel</button>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button className="icon-btn" title="Edit" onClick={() => startEditFee(f)}><EditIcon size={14} /></button>
                            <button className="icon-btn danger" title="Remove" onClick={() => handleRemoveFee(f)}><TrashIcon size={14} /></button>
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
        <h3><PlusIcon size={17} /> Record a transport payment</h3>
        <p className="muted" style={{ marginBottom: 12 }}>
          Only students already assigned to a route (above) can be picked here. Recording a payment generates an
          invoice showing the total, what's paid, and what's still due (in orange, or red if overdue) — same as a
          regular fee invoice.
        </p>
        {payableStudents.length === 0 ? (
          <p className="muted">No students assigned to a route yet.</p>
        ) : (
          <form onSubmit={handleRecordPayment}>
            <div className="form-group" style={{ maxWidth: 420 }}>
              <label>Student</label>
              <StudentPicker students={payableStudents} classes={classes} value={payStudentId} onChange={handlePickPayStudent} />
            </div>
            {payStudentId && payFee && (
              <>
                <p className="faint" style={{ marginTop: -6, marginBottom: 12, fontSize: 12 }}>
                  {(() => { const d = dueForFee(payFee); return `₹${payFee.amount}/month × ${d.periods} mo billed so far — due ₹${d.due.toLocaleString('en-IN')}`; })()}
                </p>
                <div className="grid grid-3" style={{ maxWidth: 620 }}>
                  <div className="form-group">
                    <label>Amount (₹)</label>
                    <input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label>Method</label>
                    <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                      {MANUAL_METHODS.map((m) => <option key={m} value={m}>{METHOD_LABELS[m]}</option>)}
                    </select>
                  </div>
                </div>
                <button className="btn" disabled={recording}>{recording ? 'Recording...' : 'Record Payment & Generate Invoice'}</button>
              </>
            )}
          </form>
        )}
      </div>

      {payments.length > 0 && (
        <div className="card">
          <h3>Transport payments</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Amount</th><th>Method</th><th>Date</th><th style={{ textAlign: 'right' }}>Invoice</th></tr></thead>
              <tbody>
                {payments.slice(0, 20).map((p) => (
                  <tr key={p.id}>
                    <td>{studentMap[p.studentId]?.name || p.studentId}</td>
                    <td>₹{Number(p.amount).toLocaleString('en-IN')}</td>
                    <td><span className="badge neutral">{METHOD_LABELS[p.method] || p.method}</span></td>
                    <td>{new Date(p.createdAt).toLocaleDateString()}</td>
                    <td style={{ textAlign: 'right' }}>
                      <DownloadButtons label="Invoice" onDownload={(mode) => handleDownloadInvoice(p, mode)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
