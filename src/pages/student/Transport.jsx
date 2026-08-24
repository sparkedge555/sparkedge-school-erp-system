import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { TransportService } from '../../services/transportService';
import { FeeService } from '../../services/feeService';
import { computeTransportDue } from '../../utils/feeCalc';
import Loader from '../../components/Loader';
import { TransportIcon, CheckCircleIcon, AlertIcon } from '../../components/icons/Icons';

export default function Transport() {
  const { currentUser } = useAuth();
  const [fees, setFees] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      TransportService.feesForStudent(currentUser.uid),
      TransportService.listRoutes(),
      FeeService.paymentsForStudent(currentUser.uid),
    ])
      .then(([f, r, p]) => {
        setFees(f); setRoutes(r);
        setPayments(p.filter((x) => x.transportFeeId));
      })
      // Without this, a rejection anywhere in the Promise.all left the page
      // spinning on "Loading transport info..." forever, since setLoading(false)
      // only ran inside .then().
      .catch(() => { setFees([]); setRoutes([]); setPayments([]); })
      .finally(() => setLoading(false));
  }, [currentUser.uid]);

  if (loading) return <Loader label="Loading transport info..." />;

  if (fees.length === 0) {
    return <div className="card"><p className="muted">You are not enrolled on a transport route.</p></div>;
  }

  const paidForFee = (feeId) => payments
    .filter((p) => p.transportFeeId === feeId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <div className="card">
      <h3><TransportIcon size={17} /> My Transport</h3>
      {fees.map((f) => {
        const route = routes.find((r) => r.id === f.routeId);
        const d = computeTransportDue({ fee: f, paid: paidForFee(f.id) });
        return (
          <div className="list-item" key={f.id}>
            <div>
              <strong>{route?.name || f.routeId}</strong>
              <div className="muted">Vehicle: {route?.vehicleNo} · Driver: {route?.driverName} ({route?.driverPhone})</div>
              <div className="faint" style={{ fontSize: 12 }}>₹{f.amount}/month · Paid so far: ₹{d.paid.toLocaleString('en-IN')}</div>
            </div>
            {d.due > 0 ? (
              <span className={`badge ${d.isOverdue ? 'danger' : 'warning'}`}>
                <AlertIcon size={11} /> ₹{d.due.toLocaleString('en-IN')} due{d.isOverdue ? ' (overdue)' : ''}
              </span>
            ) : <span className="badge success"><CheckCircleIcon size={11} /> Paid up</span>}
          </div>
        );
      })}
    </div>
  );
}
