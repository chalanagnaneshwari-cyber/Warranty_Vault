import { Router } from 'express';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { AppError, asyncHandler } from '../errors.js';
import {
  AUTH_COOKIE,
  authCookieOptions,
  requireAuth,
  resolveUser,
  signAuthToken,
} from '../middleware/auth.js';
import { seedSamplesForUser } from '../seedData.js';
import { sendPasswordResetEmail, sendWarrantyReminderEmail, mailIsConfigured } from '../mailer.js';
import { runExpiryReminders } from '../reminders.js';
import { removeUpload } from '../uploads.js';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;
const RESET_GENERIC = {
  message: 'If an account exists for that email, a reset link has been sent.',
};

// Generous limits that still stop brute-force loops. Multiple users on one shared
// network (campus/office Wi-Fi or mobile carrier NAT) must not lock each other out.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again in a few minutes.' },
});

// Successful sign-ins do not consume the brute-force budget.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again in a few minutes.' },
});

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function normalizeName(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function passwordProblem(value) {
  if (typeof value !== 'string' || value.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  if (value.length > 128) return 'Password is too long.';
  if (!/[a-zA-Z]/.test(value) || !/[0-9]/.test(value)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

function hashResetToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function setAuthCookie(res, user, req) {
  res.cookie(AUTH_COOKIE, signAuthToken(user), authCookieOptions(SESSION_MS, req));
}

function authPayload(user, req) {
  // Token is returned so clients that cannot store third-party cookies (some
  // mobile PWAs / strict tracking protection) can authenticate via Authorization.
  return { user, token: signAuthToken(user) };
}

function exposeResetLink() {
  return process.env.SHOW_RESET_LINK === 'true';
}

// POST /api/auth/register
router.post('/register', authLimiter, asyncHandler(async (req, res) => {
  const name = normalizeName(req.body?.name);
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  const errors = {};
  if (name.length < 2) errors.name = 'Enter your name (at least 2 characters).';
  else if (name.length > 80) errors.name = 'Name is too long.';
  if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
  const problem = passwordProblem(password);
  if (problem) errors.password = problem;

  if (Object.keys(errors).length) {
    throw new AppError(422, 'Please check your details.', errors);
  }

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, 'An account with that email already exists.');
  }

  const isFirstUser = (await User.estimatedDocumentCount()) === 0;

  const user = new User({ name, email });
  await user.setPassword(password);
  await user.save();

  // The first account claims any products saved before auth existed,
  // so upgrading an existing vault does not lose data.
  if (isFirstUser) {
    const claimed = await Product.updateMany(
      { $or: [{ owner: { $exists: false } }, { owner: null }] },
      { $set: { owner: user._id } },
    );
    if (claimed.modifiedCount === 0 && process.env.SEED_SAMPLES !== 'false') {
      await seedSamplesForUser(user._id);
    }
  } else if (process.env.SEED_SAMPLES !== 'false') {
    await seedSamplesForUser(user._id);
  }

  setAuthCookie(res, user, req);
  res.status(201).json(authPayload(user, req));
}));

// POST /api/auth/login
router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  if (!EMAIL_RE.test(email) || typeof password !== 'string' || !password) {
    throw new AppError(401, 'Invalid email or password.');
  }

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) throw new AppError(401, 'Invalid email or password.');

  const valid = await user.verifyPassword(password);
  if (!valid) throw new AppError(401, 'Invalid email or password.');

  if (user.status === 'suspended') {
    throw new AppError(403, 'This account has been suspended. Contact the administrator.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  setAuthCookie(res, user, req);
  res.json(authPayload(user, req));
}));

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE, authCookieOptions());
  res.json({ message: 'Signed out.' });
});

// GET /api/auth/me — returns { user: null } instead of 401 so signed-out
// visitors do not log a failed request on every page load.
router.get('/me', asyncHandler(async (req, res) => {
  const user = await resolveUser(req);
  res.json({ user: user || null });
}));

// POST /api/auth/forgot-password
router.post('/forgot-password', authLimiter, asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!EMAIL_RE.test(email)) {
    res.json(RESET_GENERIC);
    return;
  }

  const user = await User.findOne({ email }).select('+resetTokenHash +resetTokenExpires');
  if (!user) {
    res.json(RESET_GENERIC);
    return;
  }

  const token = crypto.randomBytes(32).toString('hex');
  user.resetTokenHash = hashResetToken(token);
  user.resetTokenExpires = new Date(Date.now() + RESET_TTL_MS);
  await user.save();

  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const resetUrl = `${clientUrl}/reset-password?token=${token}`;

  let emailed = false;
  try {
    emailed = await sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl });
  } catch (error) {
    console.error('[auth] could not send reset email:', error.message);
  }

  if (!emailed) {
    console.log(`[auth] password reset link for ${user.email}: ${resetUrl}`);
  }

  res.json({
    ...RESET_GENERIC,
    emailed,
    // In local development there is no mailbox, so surface the link to keep the flow testable.
    ...(exposeResetLink() ? { resetUrl } : {}),
  });
}));

function normalizeReminderDays(value) {
  const source = Array.isArray(value) ? value : [9, 2, 1];
  const cleaned = source
    .map((d) => Number(d))
    .filter((d) => Number.isFinite(d) && d >= 0 && d <= 365)
    .map((d) => Math.round(d));
  const unique = [...new Set(cleaned)].sort((a, b) => b - a);
  return unique.length ? unique.slice(0, 10) : [9, 2, 1];
}

function notificationSettings(user) {
  return {
    notificationEmail: user.notificationEmail || user.email,
    expiryRemindersEnabled: user.expiryRemindersEnabled !== false,
    reminderDays: normalizeReminderDays(user.reminderDays),
    smtpConfigured: mailIsConfigured(),
  };
}

// PUT /api/auth/profile - update name/profile image
router.put('/profile', requireAuth, asyncHandler(async (req, res) => {
  const name = normalizeName(req.body?.name ?? req.user.name);
  const errors = {};
  if (name.length < 2) errors.name = 'Enter your name (at least 2 characters).';
  else if (name.length > 80) errors.name = 'Name is too long.';

  let nextImage = req.user.profileImage || null;
  if (Object.prototype.hasOwnProperty.call(req.body || {}, 'profileImage')) {
    const profileImage = req.body.profileImage;
    if (profileImage === null || profileImage === '') nextImage = null;
    else if (typeof profileImage === 'string' && /^\/uploads\/[A-Za-z0-9._-]+$/.test(profileImage)) nextImage = profileImage;
    else errors.profileImage = 'Profile image must be uploaded through the app.';
  }

  if (Object.keys(errors).length) throw new AppError(422, 'Please check your details.', errors);
  const previous = req.user.profileImage || null;
  req.user.name = name;
  req.user.profileImage = nextImage;
  await req.user.save();
  if (previous && previous !== nextImage) await removeUpload(previous);
  res.json({ user: req.user });
}));
// GET /api/auth/settings
router.get('/settings', requireAuth, (req, res) => {
  res.json({ settings: notificationSettings(req.user) });
});

// PUT /api/auth/settings
router.put('/settings', requireAuth, asyncHandler(async (req, res) => {
  const { notificationEmail, expiryRemindersEnabled, reminderDays } = req.body || {};
  const nextEmail = typeof notificationEmail === 'string'
    ? notificationEmail.trim().toLowerCase()
    : (req.user.notificationEmail || req.user.email);

  if (!EMAIL_RE.test(nextEmail)) {
    throw new AppError(422, 'Enter a valid notification email address.', { notificationEmail: 'Invalid email address.' });
  }

  req.user.notificationEmail = nextEmail;
  if (typeof expiryRemindersEnabled === 'boolean') {
    req.user.expiryRemindersEnabled = expiryRemindersEnabled;
  }
  if (reminderDays !== undefined) {
    req.user.reminderDays = normalizeReminderDays(reminderDays);
  }
  await req.user.save();

  res.json({ settings: notificationSettings(req.user) });
}));

// POST /api/auth/settings/test-reminder — sends a sample reminder email.
router.post('/settings/test-reminder', requireAuth, asyncHandler(async (req, res) => {
  if (!mailIsConfigured()) {
    throw new AppError(400, 'Email (SMTP) is not configured on the server. Add SMTP_* settings in server/.env.');
  }
  const to = (req.user.notificationEmail || req.user.email || '').trim();
  try {
    const ok = await sendWarrantyReminderEmail({
      to,
      name: req.user.name,
      product: {
        name: 'Sample Product (test)',
        brand: 'PramaanVault',
        category: 'Electronics',
        expiryDate: '2026-12-17',
        daysRemaining: 9,
        label: 'in 1 week and 2 days',
      },
    });
    if (!ok) throw new AppError(500, 'Could not send the test email. SMTP is not configured.');
    res.json({ ok: true, message: `Test reminder sent to ${to}.` });
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error('[auth] test reminder email failed:', error.message);
    const msg = String(error.message || '');
    const hint = /Invalid login|Username and Password not accepted|EAUTH|535/i.test(msg)
      ? ' Gmail rejected the login. Use a Gmail App Password (Google Account > Security > 2-Step Verification > App passwords), not your normal Gmail password.'
      : /timeout|ETIMEDOUT|ESOCKET|ECONNECTION/i.test(msg)
        ? ' Connection timed out reaching SMTP. On Render use Gmail with SMTP_HOST=smtp.gmail.com, SMTP_PORT=465, SMTP_SECURE=true (recommended) or SMTP_PORT=587, SMTP_SECURE=false, and make sure SMTP_PASS is a Gmail App Password.'
        : /ENOTFOUND|EAI_AGAIN/i.test(msg)
          ? ' SMTP host not found. Check SMTP_HOST (for Gmail: smtp.gmail.com).'
          : /ECONNREFUSED/i.test(msg)
            ? ' SMTP connection refused. Check SMTP_PORT/SMTP_SECURE (Gmail: 465+true or 587+false).'
            : '';
    throw new AppError(500, `Could not send test email: ${msg}.${hint}`);
  }
}));

// POST /api/auth/reminders/run — manually trigger a real reminder check.
router.post('/reminders/run', requireAuth, asyncHandler(async (_req, res) => {
  const result = await runExpiryReminders({ force: false });
  res.json({ ok: true, ...result, message: result.reason === 'smtp-not-configured'
    ? 'SMTP is not configured. Add SMTP_* settings in server/.env.'
    : `Reminder check completed. Sent ${result.sent}, skipped ${result.skipped}${result.failed ? `, failed ${result.failed}` : ''}.` });
}));

// POST /api/auth/reset-password
router.post('/reset-password', authLimiter, asyncHandler(async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  const password = req.body?.password;

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    throw new AppError(400, 'That reset link is invalid or has expired.');
  }

  const problem = passwordProblem(password);
  if (problem) {
    throw new AppError(422, 'Please check your new password.', { password: problem });
  }

  const user = await User.findOne({
    resetTokenHash: hashResetToken(token),
    resetTokenExpires: { $gt: new Date() },
  }).select('+passwordHash +resetTokenHash +resetTokenExpires');

  if (!user) {
    throw new AppError(400, 'That reset link is invalid or has expired.');
  }

  await user.setPassword(password);
  user.resetTokenHash = null;
  user.resetTokenExpires = null;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  // Sign the user in with a fresh token after a successful reset.
  setAuthCookie(res, user, req);
  res.json({ message: 'Password updated. You are now signed in.', ...authPayload(user, req) });
}));

export default router;




