# Adding a real payment gateway (Razorpay / Stripe)

Out of the box, online fee payments in this app work in a **"simulate payment"
demo mode** — a student (or a parent using a shared payment link) can go
through the whole flow, and it correctly writes a real payment record and
shows up as paid on both the owner and student portals. This lets you test
everything (payment links, invoices, "already paid" states, etc.) before
connecting real money.

To start actually collecting money, you need to plug in a payment gateway.
This app is already wired for **Razorpay** (recommended for Indian schools —
UPI, cards, netbanking, wallets, all in ₹) and documents how to add
**Stripe** as well/instead.

---

## Option A: Razorpay (already wired up — just add your keys)

### 1. Get your API keys
1. Sign up at [razorpay.com](https://razorpay.com) and complete KYC (needed
   before you can accept live payments — test mode works immediately).
2. Go to **Settings → API Keys** in the Razorpay Dashboard.
3. Generate a **Key ID** and **Key Secret**. Use the **Test Mode** keys
   first (`rzp_test_...`) until you're ready to go live.

### 2. Add them as environment variables
In Netlify: **Site settings → Environment variables**, add:

```
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxxxxxx
```

(For local development, add the same two lines to your `.env` file — see
`.env.example`.)

**That's it.** Both `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are
server-only (used only inside `netlify/functions/`) — the browser never sees
your secret key. Once these are set:
- The "simulate payment" fallback button automatically disappears.
- Real Razorpay Checkout opens for students paying from their own portal
  and for anyone paying via a shared payment link (`/pay/:token`).
- Every payment is verified server-side before being recorded (HMAC
  signature check — see `netlify/functions/confirm-payment-request.js` and
  `record-payment.js`), so a browser can't fake a "successful" payment.

### 3. How the pieces fit together
```
create-razorpay-order.js     → creates a Razorpay order for an amount
                                 (student self-pay, or a shared payment link)
Razorpay Checkout (client)   → the actual payment UI (hosted by Razorpay)
confirm-payment-request.js   → verifies + records a payment-link payment
record-payment.js            → verifies + records a student self-pay payment
```

### 4. Going live
Once you're ready for real transactions, swap the `rzp_test_...` keys for
your live keys from the Razorpay Dashboard (after KYC is approved), and
update the Netlify environment variables. No code changes needed.

### 5. (Recommended) Add a Razorpay webhook
The signature check already covers the common case, but for extra
reliability (e.g. a payment succeeds but the browser closes before the
success handler runs), consider adding a Razorpay webhook that calls
`confirm-payment-request` server-to-server. In the Razorpay Dashboard:
**Settings → Webhooks → Add New Webhook**, point it at
`https://yourapp.netlify.app/.netlify/functions/confirm-payment-request`,
and subscribe to the `payment.captured` event. You'll need to adapt the
handler to also accept Razorpay's webhook payload shape (`event.body` will
look different from the Checkout success payload) and verify the webhook
signature using `X-Razorpay-Signature` instead of the three checkout fields.

---

## Option B: Stripe (not wired up yet — here's how to add it)

Stripe isn't pre-built into this app, but it fits the same shape as the
Razorpay integration above. Rough steps:

### 1. Get your API keys
1. Sign up at [stripe.com](https://stripe.com).
2. **Developers → API keys** → copy your **Publishable key** (`pk_test_...`,
   safe for the browser) and **Secret key** (`sk_test_...`, server-only).

### 2. Install the SDK for your Netlify functions
```bash
cd netlify/functions
npm install stripe
```

### 3. Create a Netlify function to start a Checkout Session
Similar to `create-razorpay-order.js`, but using Stripe's Checkout Sessions
API instead of Razorpay Orders:

```js
// netlify/functions/create-stripe-session.js
const Stripe = require('stripe');
const { jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

exports.handler = async (event) => {
  const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
  try {
    const { amount, token, successUrl, cancelUrl } = JSON.parse(event.body || '{}');
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'inr',
          product_data: { name: 'School Fee Payment' },
          unit_amount: Math.round(Number(amount) * 100),
        },
        quantity: 1,
      }],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: { token: token || '' },
    });
    return jsonResponse(200, { url: session.url });
  } catch (err) {
    return errorResponse(err);
  }
};
```

On the frontend, redirect the browser to `session.url` (Stripe hosts the
whole checkout page — no client-side SDK/script needed, unlike Razorpay).

### 4. Confirm payment via a webhook (don't trust the redirect alone)
Stripe's redirect back to `successUrl` is **not** proof of payment by
itself. Add a webhook function that verifies Stripe's signature and only
*then* writes the `feePayments` record — mirroring what
`confirm-payment-request.js` does for Razorpay:

```js
// netlify/functions/stripe-webhook.js
const Stripe = require('stripe');
const { db } = require('./utils/firebaseAdmin');

exports.handler = async (event) => {
  const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
  const sig = event.headers['stripe-signature'];
  let stripeEvent;
  try {
    stripeEvent = stripe.webhooks.constructEvent(event.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return { statusCode: 400, body: `Webhook signature verification failed: ${err.message}` };
  }
  if (stripeEvent.type === 'checkout.session.completed') {
    const session = stripeEvent.data.object;
    // ... look up the matching paymentRequest by session.metadata.token,
    // write the feePayments doc, mark the request paid — same shape as
    // confirm-payment-request.js.
  }
  return { statusCode: 200, body: 'ok' };
};
```

Register this URL in the Stripe Dashboard: **Developers → Webhooks → Add
endpoint** → `https://yourapp.netlify.app/.netlify/functions/stripe-webhook`,
subscribed to `checkout.session.completed`.

### 5. Environment variables
```
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

---

## Which one should I use?
- **Razorpay** — best fit for Indian schools (UPI is huge for parents
  paying fees), already wired up, just add keys.
- **Stripe** — better if you have (or expect) international parents paying
  in other currencies, or already use Stripe elsewhere. Needs the extra
  setup above.

You can technically offer both (show two "Pay with..." buttons), but most
schools only need one.
