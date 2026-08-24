// Thin helper around Razorpay's hosted Checkout — see PAYMENTS.md at the
// project root for the full step-by-step guide on wiring up real
// Razorpay/Stripe API keys. In short: this loads Razorpay's checkout.js
// script once, then opens the checkout modal for an order that was created
// server-side (netlify/functions/create-razorpay-order.js) using your
// RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET env vars. Nothing here needs the
// Razorpay npm package — it's a script tag + a REST call, kept deliberately
// light so it works the same in Netlify Functions as anywhere else.

let loadPromise = null;

export function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve(true);
  if (loadPromise) return loadPromise;
  loadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => reject(new Error('Could not load the Razorpay checkout script — check your internet connection.'));
    document.body.appendChild(script);
  });
  return loadPromise;
}

/**
 * Opens Razorpay Checkout for a server-created order and resolves with the
 * gateway's success payload ({ razorpay_payment_id, razorpay_order_id,
 * razorpay_signature }), or rejects if the user closes the modal / it fails.
 */
export async function openRazorpayCheckout({ orderId, amount, keyId, name, description, prefill }) {
  await loadRazorpayScript();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: keyId,
      order_id: orderId,
      amount,
      currency: 'INR',
      name: name || 'School Fee Payment',
      description: description || 'Fee payment',
      prefill: prefill || {},
      theme: { color: '#6d5bff' },
      handler: (response) => resolve(response),
      modal: { ondismiss: () => reject(new Error('Payment window closed before completing.')) },
    });
    rzp.on('payment.failed', (resp) => reject(new Error(resp?.error?.description || 'Payment failed.')));
    rzp.open();
  });
}
