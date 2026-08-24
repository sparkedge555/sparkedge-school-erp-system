const { auth, jsonResponse, errorResponse } = require('./utils/firebaseAdmin');

/**
 * POST /.netlify/functions/send-password-reset
 * Body: { email, schoolName?, portal?, siteUrl?, supportEmail? }
 * PUBLIC — no login required (the whole point is the person is locked out).
 *
 * WHY THIS EXISTS:
 * Firebase's built-in `sendPasswordResetEmail()` (still used as the
 * fallback — see AuthContext.resetPassword) sends a plain, unbranded email
 * from a firebaseapp.com address, which a lot of inboxes flag as spam, and
 * shows the raw reset link as text rather than a button.
 *
 * This function instead:
 *   1. Uses the Admin SDK to generate the same kind of Firebase reset link
 *      (`generatePasswordResetLink`) — the link itself still points at
 *      Firebase's secure action handler, so the actual password-reset
 *      security logic is unchanged.
 *   2. Wraps that link in a custom-designed HTML email (school branding, a
 *      real "Reset Your Password" button instead of a bare link) and sends
 *      it via Resend (https://resend.com) using a real, DNS-verified
 *      sending domain — the single biggest factor in whether an email
 *      lands in the inbox vs spam.
 *
 * GRACEFUL FALLBACK: if RESEND_API_KEY isn't set (i.e. the owner hasn't
 * connected an email provider yet — see PASSWORD_RESET_EMAIL.md), this
 * returns `{ sent: false, reason: 'not_configured' }` with a normal 200,
 * NOT an error. The frontend (PortalLogin.jsx) checks that flag and falls
 * back to Firebase's default reset email automatically, so "Forgot
 * password" always works even before an email provider is connected —
 * it just won't have the custom design / better deliverability until one is.
 *
 * USER-ENUMERATION SAFETY: whether or not `email` belongs to a real
 * account, this always responds the same way (`{ sent: true }`) — an
 * unknown email silently does nothing server-side instead of sending mail
 * or revealing "no account with that email" to the caller.
 */
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const {
      email, schoolName, portal, siteUrl, supportEmail,
    } = JSON.parse(event.body || '{}');

    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse(400, { error: 'A valid email address is required.' });
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey || !resendApiKey.trim()) {
      // Not configured yet — let the frontend fall back to Firebase's
      // default reset email instead of treating this as a failure.
      return jsonResponse(200, { sent: false, reason: 'not_configured' });
    }

    let resetLink = null;
    try {
      resetLink = await auth.generatePasswordResetLink(email);
    } catch (err) {
      // auth/user-not-found (and similar) — respond exactly like success,
      // just don't actually send anything, so callers can't use this
      // endpoint to check which emails have accounts.
      if (err && (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-email')) {
        return jsonResponse(200, { sent: true });
      }
      throw err;
    }

    const brand = (schoolName || 'Your School').trim();
    const logoUrl = siteUrl ? `${siteUrl.replace(/\/$/, '')}/sparkedge-logo.svg` : null;
    const portalLabel = { student: 'Student Portal', teacher: 'Teacher Portal', staff: 'Staff Portal' }[portal] || 'Portal';
    const contactLine = supportEmail
      ? `If you didn't request this, you can safely ignore this email, or contact us at <a href="mailto:${supportEmail}" style="color:#4a3fd6;">${supportEmail}</a> if you're concerned.`
      : `If you didn't request this, you can safely ignore this email.`;

    const html = `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background-color:#f3f1ff;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f1ff;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(23,26,43,0.08);">
            <tr>
              <td style="background:linear-gradient(135deg,#6d5bff,#4a3fd6);padding:28px 32px;text-align:center;">
                ${logoUrl ? `<img src="${logoUrl}" alt="${brand}" width="40" height="40" style="display:block;margin:0 auto 10px;border-radius:8px;" />` : ''}
                <span style="color:#ffffff;font-size:18px;font-weight:700;">${brand}</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 32px 8px;">
                <h1 style="margin:0 0 12px;font-size:20px;color:#171a2b;">Reset your password</h1>
                <p style="margin:0 0 20px;font-size:14.5px;line-height:1.6;color:#4b5170;">
                  We got a request to reset the password for your ${portalLabel} account (<strong>${email}</strong>).
                  Click the button below to choose a new password. This link expires soon and can only be used once.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:0 32px 28px;text-align:center;">
                <a href="${resetLink}" target="_blank" style="display:inline-block;background:linear-gradient(135deg,#6d5bff,#4a3fd6);color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 32px;border-radius:30px;">
                  Reset Your Password
                </a>
              </td>
            </tr>
            <tr>
              <td style="padding:0 32px 28px;">
                <p style="margin:0;font-size:12.5px;line-height:1.6;color:#8a8fa8;">
                  ${contactLine}
                </p>
                <p style="margin:14px 0 0;font-size:11.5px;line-height:1.6;color:#b7bad0;word-break:break-all;">
                  Button not working? Paste this link into your browser:<br />
                  <a href="${resetLink}" style="color:#8a8fa8;">${resetLink}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px;border-top:1px solid #eeeef7;text-align:center;">
                <p style="margin:0;font-size:11.5px;color:#b7bad0;">Sent by ${brand} · School ERP</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

    const fromAddress = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${brand} <${fromAddress}>`,
        to: [email],
        subject: `Reset your ${brand} password`,
        html,
      }),
    });

    if (!resendRes.ok) {
      const errBody = await resendRes.text().catch(() => '');
      const err = new Error(`Email provider rejected the request (HTTP ${resendRes.status}): ${errBody.slice(0, 300)}`);
      err.statusCode = 502;
      throw err;
    }

    return jsonResponse(200, { sent: true });
  } catch (err) {
    return errorResponse(err);
  }
};
