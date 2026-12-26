import nodemailer from 'nodemailer';

let transporter;

function getTransporter() {
  if (transporter !== undefined) return transporter;

  const {
    SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS,
  } = process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    transporter = null;
    return null;
  }

  const port = Number(SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    // Fail fast instead of hanging for minutes on bad/blocked SMTP.
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
    // Avoid IPv6 routing issues on some hosts (e.g. Render).
    family: 4,
    tls: {
      servername: SMTP_HOST,
      minVersion: 'TLSv1.2',
    },
  });

  return transporter;
}

function resendConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export function mailIsConfigured() {
  return resendConfigured() || Boolean(getTransporter());
}

/** Sends the password reset email. Returns false when SMTP is not configured. */
function fromAddress() {
  return process.env.RESEND_FROM || process.env.SMTP_FROM || 'PramaanVault <onboarding@resend.dev>';
}

async function sendMail({ to, subject, text, html }) {
  if (resendConfigured()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress(),
          to: Array.isArray(to) ? to : [to],
          subject,
          text,
          html,
        }),
        signal: controller.signal,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = body?.message || body?.error || `Resend API error (${res.status})`;
        throw new Error(msg);
      }
      return true;
    } catch (err) {
      if (err?.name === 'AbortError') throw new Error('Connection timeout contacting Resend API.');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  const mailer = getTransporter();
  if (!mailer) return false;
  await mailer.sendMail({ from: fromAddress(), to, subject, text, html });
  return true;
}

export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  if (!mailIsConfigured()) return false;

  const subject = 'Reset your PramaanVault password';
  const result = await sendMail({
    to,
    subject,
    text: [
      `Hi ${name || 'there'},`,
      '',
      'We received a request to reset your PramaanVault password.',
      `Open this link within 1 hour to choose a new password: ${resetUrl}`,
      '',
      'If you did not request this, you can safely ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:28px;color:#172033">
        <h2 style="margin:0 0 12px;color:#4f46e5">PramaanVault</h2>
        <p style="margin:0 0 14px">Hi ${name || 'there'},</p>
        <p style="margin:0 0 18px">We received a request to reset your PramaanVault password.</p>
        <p style="margin:0 0 22px">
          <a href="${resetUrl}" style="display:inline-block;background:#6366f1;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600">
            Reset password
          </a>
        </p>
        <p style="margin:0 0 8px;color:#475569;font-size:13px">This link expires in 1 hour.</p>
        <p style="margin:0;color:#8792a6;font-size:12px;word-break:break-all">${resetUrl}</p>
        <hr style="border:none;border-top:1px solid #e7ebf2;margin:22px 0" />
        <p style="margin:0;color:#8792a6;font-size:12px">If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
  });

  return result;
}

/** Sends a warranty-expiry reminder. Returns false when mail is not configured. */
export async function sendWarrantyReminderEmail({ to, name, product }) {
  if (!mailIsConfigured()) return false;
  const days = product.daysRemaining;
  const when = days === 0 ? 'today'
    : days === 1 ? 'in 1 day'
    : days === 9 ? 'in 1 week and 2 days'
    : `in ${days} days`;

  const isCert = product.recordType === 'certificate';
  const subject = days === 0
    ? `${isCert ? 'Certificate' : 'Warranty'} expires today: ${product.name}`
    : `${isCert ? 'Certificate' : 'Warranty'} expires ${when}: ${product.name}`;

  const lines = [
    `Hi ${name || 'there'},`,
    '',
    isCert
      ? `This is a reminder that your certificate is expiring ${when}.`
      : `This is a reminder that your product warranty is expiring ${when}.`,
    '',
    `${isCert ? 'Certificate' : 'Product'}: ${product.name}`,
    product.brand ? `${isCert ? 'Issuing authority' : 'Brand'}: ${product.brand}` : null,
    product.category ? `Category: ${product.category}` : null,
    `${isCert ? 'Valid until' : 'Warranty ends'}: ${product.expiryDate}`,
    `Time left: ${product.label || when}`,
    '',
    isCert
      ? 'Keep your certificate scan handy and renew it before it expires if needed.'
      : 'If you need service or a claim, keep your bill handy and contact the seller/manufacturer before it expires.',
    '',
    '— PramaanVault',
  ].filter((l) => l !== null);

  const result = await sendMail({
    to,
    subject,
    text: lines.join('\n'),
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:28px;color:#172033">
        <h2 style="margin:0 0 6px;color:#4f46e5">PramaanVault</h2>
        <p style="margin:0 0 18px;color:#64748b;font-size:13px">${isCert ? 'Certificate expiry reminder' : 'Warranty expiry reminder'}</p>
        <p style="margin:0 0 14px">Hi ${name || 'there'},</p>
        <p style="margin:0 0 18px">Your ${isCert ? 'certificate is' : 'product warranty is'} expiring <strong style="color:#b45309">${when}</strong>.</p>
        <div style="background:#f8fafc;border:1px solid #e5e9f2;border-radius:12px;padding:16px 18px;margin:0 0 18px">
          <p style="margin:0 0 6px;font-size:16px;font-weight:700;color:#172033">${product.name}</p>
          ${product.brand ? `<p style="margin:0 0 4px;color:#475569;font-size:13px">${isCert ? 'Issuing authority' : 'Brand'}: ${product.brand}</p>` : ''}
          ${product.category ? `<p style="margin:0 0 4px;color:#475569;font-size:13px">Category: ${product.category}</p>` : ''}
          <p style="margin:0 0 4px;color:#475569;font-size:13px">${isCert ? 'Valid until' : 'Warranty ends'}: <strong style="color:#172033">${product.expiryDate}</strong></p>
          <p style="margin:0;color:#b45309;font-size:13px;font-weight:600">Time left: ${product.label || when}</p>
        </div>
        <p style="margin:0 0 8px;color:#475569;font-size:13px">${isCert ? 'Keep your certificate scan handy and renew it before it expires if needed.' : 'If you need service or a claim, keep your bill handy and contact the seller or manufacturer before the warranty ends.'}</p>
        <hr style="border:none;border-top:1px solid #e7ebf2;margin:22px 0" />
        <p style="margin:0;color:#8792a6;font-size:12px">You’re receiving this because expiry reminders are enabled in your PramaanVault account.</p>
      </div>
    `,
  });

  return result;
}

