import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Api } from '../../services/api';
import { openRazorpayCheckout } from '../../utils/razorpay';
import { CheckCircleIcon, FeesIcon, SparkIcon } from '../../components/icons/Icons';

/**
 * Fully public page — no login required — at /pay/:token. This is the link
 * an owner/admin generates from Fee Management and shares with a student or
 * their parent. Talks only to the public Netlify functions (get/confirm
 * -payment-request, create-razorpay-order); never touches Firestore
 * directly (see firestore.rules — everything requires sign-in otherwise).
 */
export default function PayLink() {
  const { token } = useParams();
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await Api.getPaymentRequest({ token });
      setRequest(data);
      if (data.status === 'paid') setPaid(true);
    } catch (err) {
      setLoadError(err.message || 'Could not load this payment link.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [token]);

  const handlePay = async () => {
    setPaying(true);
    try {
      const order = await Api.createRazorpayOrder({ amount: request.amount, receipt: token });
      const result = await openRazorpayCheckout({
        orderId: order.orderId,
        amount: order.amount,
        keyId: order.keyId,
        name: 'School Fee Payment',
        description: `${request.feeName}${request.term ? ` — ${request.term}` : ''}`,
        prefill: { name: request.studentName },
      });
      await Api.confirmPaymentRequest({
        token,
        razorpay_payment_id: result.razorpay_payment_id,
        razorpay_order_id: result.razorpay_order_id,
        razorpay_signature: result.razorpay_signature,
      });
      setPaid(true);
      toast.success('Payment successful!');
    } catch (err) {
      // create-razorpay-order returns 501 with notConfigured:true when no
      // gateway keys are set yet — fall back to the simulate flow so the
      // link can still be tested end-to-end (see PAYMENTS.md).
      if (err.message?.includes('not configured')) {
        try {
          await Api.confirmPaymentRequest({ token, simulate: true });
          setPaid(true);
          toast.success('Payment simulated (no live gateway configured yet)');
        } catch (simErr) {
          toast.error(simErr.message);
        }
      } else {
        toast.error(err.message || 'Payment failed or was cancelled.');
      }
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="auth-page theme-staff">
      <div className="auth-box">
        <div className="auth-brand">
          <img src="/sparkedge-logo.svg" alt="SparkEdge logo" className="brand-mark" width="44" height="44" />
          <div>
            <strong>School Fee Payment</strong>
            <span>Powered by SparkEdge</span>
          </div>
        </div>

        {loading && <p className="muted">Loading payment details...</p>}

        {!loading && loadError && (
          <div className="card" style={{ borderColor: 'var(--danger, #ff6b6b)' }}>
            <p className="muted">{loadError}</p>
          </div>
        )}

        {!loading && !loadError && request && paid && (
          <div style={{ textAlign: 'center', padding: '10px 0' }}>
            <CheckCircleIcon size={44} style={{ color: 'var(--success, #2dd4a7)' }} />
            <h2 style={{ marginBottom: 4 }}>Payment received</h2>
            <p className="muted">
              ₹{Number(request.amount).toLocaleString('en-IN')} for {request.feeName} has been recorded.
              You can close this page — it's already visible on the student's fee status page.
            </p>
          </div>
        )}

        {!loading && !loadError && request && !paid && (
          <>
            <span className="portal-tag"><FeesIcon size={13} /> Payment Request</span>
            <h2 style={{ marginBottom: 4 }}>{request.studentName}</h2>
            <p className="muted">
              {request.className && `${request.className} · `}
              {request.admissionNumber && `Admission No. ${request.admissionNumber}`}
            </p>

            <div className="card" style={{ margin: '16px 0', padding: 18 }}>
              <div className="muted" style={{ fontSize: 12.5 }}>{request.feeName}{request.term ? ` — ${request.term}` : ''}</div>
              <div style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>
                ₹{Number(request.amount).toLocaleString('en-IN')}
              </div>
            </div>

            <button className="btn" style={{ width: '100%', justifyContent: 'center' }} onClick={handlePay} disabled={paying}>
              <SparkIcon size={15} /> {paying ? 'Processing...' : `Pay ₹${Number(request.amount).toLocaleString('en-IN')} Now`}
            </button>
            <p className="faint" style={{ marginTop: 10, textAlign: 'center' }}>
              Secure payment — you'll be redirected back here once it's complete.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
