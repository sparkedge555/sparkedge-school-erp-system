# Fixing "Forgot password" — custom email design + avoiding spam

Out of the box, clicking **Forgot password?** on any login page (Student,
Teacher or Staff Portal) sends Firebase's own built-in password reset
email — a plain, unbranded email from a `firebaseapp.com` address with the
raw reset link shown as text. That's why it was landing in spam and had no
"Reset Your Password" button: neither the design nor the sending domain is
something you can control from inside Firebase's default flow.

This app is already wired to send a **custom-branded email instead** — your
school's name/logo, a real "Reset Your Password" button, and (this is the
part that actually matters for spam) sent from **your own verified domain**
via [Resend](https://resend.com), a modern email API with a generous free
tier. Until you connect it, "Forgot password" keeps working exactly as
before (Firebase's default email) — nothing breaks, it just won't have the
custom design or the better inbox deliverability yet.

---

## Why the email was going to spam (and why "prettier HTML" alone won't fix it)

Inbox placement is decided mostly by **sender reputation and domain
authentication** (SPF / DKIM / DMARC records), not by how the email looks.
A `firebaseapp.com` sender is a shared domain used by millions of unrelated
Firebase projects — mail providers have no reason to trust it for *your*
school specifically. Sending from a domain you own and have verified (step
2 below) is what actually improves deliverability; the custom "Reset Your
Password" button design is a separate, additional improvement this same
change gives you.

---

## 1. Get a Resend API key

1. Sign up at [resend.com](https://resend.com) (free tier is enough for a
   school's volume of password resets).
2. Go to **API Keys** in the Resend dashboard and create a new key.

## 2. Verify a sending domain (the step that fixes spam)

1. In Resend, go to **Domains → Add Domain** and enter a domain you control
   (e.g. `yourschool.edu` or a subdomain like `mail.yourschool.edu`).
2. Resend gives you a few DNS records (SPF, DKIM, and optionally DMARC) —
   add these in your domain's DNS settings (wherever you manage your
   domain's DNS, e.g. GoDaddy, Cloudflare, Namecheap).
3. Wait for Resend to show the domain as **Verified** (usually minutes to a
   few hours depending on DNS propagation).

Don't have a domain to verify yet? You can still test everything using
Resend's shared `onboarding@resend.dev` sender (the default if
`RESEND_FROM_EMAIL` isn't set) — but Resend only allows that shared sender
to deliver to the email address you signed up with, so it's for testing
only, not real use with students/parents. Verify your own domain before
going live.

## 3. Add environment variables

In Netlify: **Site settings → Environment variables**, add:

```
RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
RESEND_FROM_EMAIL=noreply@yourschool.edu
```

(For local development, add the same two lines to your `.env` file — see
`.env.example`.) `RESEND_FROM_EMAIL` must be an address `@` the domain you
verified in step 2.

**That's it.** Both variables are server-only (used only inside
`netlify/functions/send-password-reset.js`) — the browser never sees your
API key. Once set:
- "Forgot password" on any portal (Student/Teacher/Staff) sends the
  custom-branded email with your school's name/logo and a "Reset Your
  Password" button, from your own verified domain.
- If `RESEND_API_KEY` isn't set, it automatically falls back to Firebase's
  default reset email — the feature never breaks, it just stays unbranded
  until you connect Resend.

## 4. How the pieces fit together

```
PortalLogin.jsx (Forgot password button)
  → Api.sendPasswordReset({ email, schoolName, portal, siteUrl, supportEmail })
      → netlify/functions/send-password-reset.js
          - generates a real Firebase reset link (Admin SDK,
            generatePasswordResetLink — same underlying security as
            Firebase's own email)
          - if RESEND_API_KEY is set: wraps that link in the custom HTML
            email and sends it via Resend
          - if not: returns { sent: false, reason: 'not_configured' }
      → PortalLogin.jsx sees that flag and falls back to
        AuthContext.resetPassword() (Firebase's built-in email)
```

The actual password-reset link and its expiry/one-time-use security is
unchanged either way — only how the *email around it* looks and where it's
sent from changes.

## 5. Customizing the email further

The HTML template lives directly in
`netlify/functions/send-password-reset.js` (search for `const html =`). It's
plain inline-styled HTML (required for email client compatibility) — edit
the colors, copy, or logo there. The button text, school name and logo are
already pulled from your site's branding (`SCHOOL_NAME`, `SCHOOL_EMAIL`,
and `/sparkedge-logo.svg`) automatically.
