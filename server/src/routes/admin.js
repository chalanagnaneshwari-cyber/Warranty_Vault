import { Router } from 'express';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { AuditLog } from '../models/AuditLog.js';
import { AppError, asyncHandler } from '../errors.js';
import {
  AUTH_COOKIE,
  authCookieOptions,
  requireAdmin,
  setAuthCookie,
} from '../middleware/auth.js';
import { removeUpload } from '../uploads.js';
import { mailIsConfigured } from '../mailer.js';
import { daysUntilExpiry, todayISO } from '../utils/warranty.js';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SOON_DAYS = 60;

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many admin attempts. Please try again in a few minutes.' },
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

function assertObjectId(id, label = 'record') {
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, `Invalid ${label} id.`);
  return id;
}

async function logAdminAction(admin, action, targetType, targetId, detail) {
  try {
    await AuditLog.create({
      admin: admin._id,
      adminName: admin.name,
      adminEmail: admin.email,
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      detail: detail || '',
    });
  } catch (error) {
    console.warn('[admin] could not write audit log:', error.message);
  }
}

function adminUserSummary(user, productCount = 0) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    notificationEmail: user.notificationEmail || '',
    expiryRemindersEnabled: user.expiryRemindersEnabled !== false,
    productCount,
    lastLoginAt: user.lastLoginAt ? new Date(user.lastLoginAt).toISOString() : null,
    createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : null,
  };
}

function searchFilter(search, fields) {
  const query = String(search || '').trim();
  if (!query) return {};
  const safe = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(safe, 'i');
  return { $or: fields.map((field) => ({ [field]: regex })) };
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

// POST /api/admin/login — only accounts with role=admin may use this.
router.post('/login', adminLimiter, asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  if (!EMAIL_RE.test(email) || typeof password !== 'string' || !password) {
    throw new AppError(401, 'Invalid admin credentials.');
  }

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) throw new AppError(401, 'Invalid admin credentials.');

  const valid = await user.verifyPassword(password);
  if (!valid) throw new AppError(401, 'Invalid admin credentials.');

  if (user.role !== 'admin') throw new AppError(403, 'This account does not have admin access.');
  if (user.status === 'suspended') throw new AppError(403, 'This admin account is suspended.');

  user.lastLoginAt = new Date();
  await user.save();
  setAuthCookie(res, user, req);
  await logAdminAction(user, 'admin.login', 'system', user._id, 'Signed in to the admin portal');

  res.json({ admin: adminUserSummary(user), token: signAuthToken(user) });
}));

// POST /api/admin/logout
router.post('/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE, authCookieOptions());
  res.json({ message: 'Signed out of the admin portal.' });
});

// Everything below requires a live admin session.
router.use(requireAdmin);

// GET /api/admin/session
router.get('/session', (req, res) => {
  res.json({ admin: adminUserSummary(req.user) });
});

// ---------------------------------------------------------------------------
// Overview / system
// ---------------------------------------------------------------------------

// GET /api/admin/stats
router.get('/stats', asyncHandler(async (_req, res) => {
  const today = todayISO();
  const now = Date.now();
  const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

  const [totalUsers, totalAdmins, suspended, newThisWeek] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ status: 'suspended' }),
    User.countDocuments({ createdAt: { $gte: weekAgo } }),
  ]);

  const products = await Product.find({})
    .select('purchaseDate warrantyValue warrantyUnit category price bill isSample createdAt')
    .lean();

  const stats = {
    totalUsers,
    totalAdmins,
    suspended,
    newThisWeek,
    totalProducts: products.length,
    sampleProducts: 0,
    productsWithBill: 0,
    totalValue: 0,
    valid: 0,
    soon: 0,
    expired: 0,
    unknown: 0,
    categories: {},
  };

  for (const product of products) {
    if (product.isSample) stats.sampleProducts += 1;
    if (product.bill) stats.productsWithBill += 1;
    if (Number.isFinite(product.price)) stats.totalValue += product.price;

    if (product.purchaseDate && Number.isFinite(product.warrantyValue) && product.warrantyUnit) {
      const { daysRemaining } = daysUntilExpiry(product, today);
      if (daysRemaining < 0) stats.expired += 1;
      else if (daysRemaining <= SOON_DAYS) stats.soon += 1;
      else stats.valid += 1;
    } else {
      stats.unknown += 1;
    }

    const category = product.category || 'Other';
    stats.categories[category] = (stats.categories[category] || 0) + 1;
  }

  const recentUsers = await User.find({}).sort({ createdAt: -1 }).limit(5);
  const recentActivity = await AuditLog.find({}).sort({ createdAt: -1 }).limit(6);

  res.json({
    stats,
    system: {
      smtpConfigured: mailIsConfigured(),
      seedSamples: process.env.SEED_SAMPLES !== 'false',
      environment: process.env.NODE_ENV || 'development',
      uptime: Math.round(process.uptime()),
    },
    recentUsers: recentUsers.map((user) => adminUserSummary(user)),
    recentActivity,
  });
}));

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

// GET /api/admin/users?search=
router.get('/users', asyncHandler(async (req, res) => {
  const filter = searchFilter(req.query.search, ['name', 'email']);
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(500);

  const counts = await Product.aggregate([
    { $group: { _id: '$owner', count: { $sum: 1 } } },
  ]);
  const countByOwner = new Map(counts.map((row) => [String(row._id), row.count]));

  res.json({
    users: users.map((user) => adminUserSummary(user, countByOwner.get(String(user._id)) || 0)),
  });
}));

// POST /api/admin/users — create an account directly.
router.post('/users', asyncHandler(async (req, res) => {
  const name = normalizeName(req.body?.name);
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  const role = req.body?.role === 'admin' ? 'admin' : 'user';

  const errors = {};
  if (name.length < 2) errors.name = 'Enter a name (at least 2 characters).';
  else if (name.length > 80) errors.name = 'Name is too long.';
  if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
  const problem = passwordProblem(password);
  if (problem) errors.password = problem;
  if (Object.keys(errors).length) {
    throw new AppError(422, 'Please check the account details.', errors);
  }

  const existing = await User.findOne({ email });
  if (existing) throw new AppError(409, 'An account with that email already exists.');

  const user = new User({ name, email, role });
  await user.setPassword(password);
  await user.save();

  await logAdminAction(req.user, 'user.create', 'user', user._id, `Created ${role} ${email}`);
  res.status(201).json({ user: adminUserSummary(user, 0) });
}));

// PATCH /api/admin/users/:id — change role, status, name or email.
router.patch('/users/:id', asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, 'user');
  const target = await User.findById(req.params.id);
  if (!target) throw new AppError(404, 'User not found.');

  const isSelf = String(target._id) === String(req.user._id);
  const { role, status, name, email } = req.body || {};
  const changes = [];

  if (typeof name === 'string') {
    const nextName = normalizeName(name);
    if (nextName.length < 2) throw new AppError(422, 'Name must be at least 2 characters.', { name: 'Too short.' });
    if (nextName.length > 80) throw new AppError(422, 'Name is too long.', { name: 'Too long.' });
    if (nextName !== target.name) {
      target.name = nextName;
      changes.push('name');
    }
  }

  if (typeof email === 'string') {
    const nextEmail = normalizeEmail(email);
    if (!EMAIL_RE.test(nextEmail)) throw new AppError(422, 'Enter a valid email address.', { email: 'Invalid email.' });
    if (nextEmail !== target.email) {
      const clash = await User.findOne({ email: nextEmail, _id: { $ne: target._id } });
      if (clash) throw new AppError(409, 'Another account already uses that email.');
      target.email = nextEmail;
      changes.push('email');
    }
  }

  if (role !== undefined) {
    if (!['user', 'admin'].includes(role)) throw new AppError(422, 'Invalid role.');
    if (isSelf && role !== 'admin') {
      throw new AppError(400, 'You cannot remove your own admin access.');
    }
    if (role !== target.role) {
      target.role = role;
      changes.push(`role:${role}`);
    }
  }

  if (status !== undefined) {
    if (!['active', 'suspended'].includes(status)) throw new AppError(422, 'Invalid status.');
    if (isSelf && status !== 'active') {
      throw new AppError(400, 'You cannot suspend your own admin account.');
    }
    if (status !== target.status) {
      target.status = status;
      changes.push(`status:${status}`);
      // Force existing sessions to re-resolve immediately.
      if (status === 'suspended') target.tokenVersion = (target.tokenVersion || 0) + 1;
    }
  }

  if (!changes.length) {
    res.json({ user: adminUserSummary(target), changed: false });
    return;
  }

  await target.save();
  await logAdminAction(req.user, 'user.update', 'user', target._id, changes.join(', '));

  const productCount = await Product.countDocuments({ owner: target._id });
  res.json({ user: adminUserSummary(target, productCount), changed: true });
}));

// POST /api/admin/users/:id/reset-password — set a new password for a user.
router.post('/users/:id/reset-password', asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, 'user');
  const password = req.body?.password;
  const problem = passwordProblem(password);
  if (problem) throw new AppError(422, 'Please check the new password.', { password: problem });

  const target = await User.findById(req.params.id).select('+passwordHash');
  if (!target) throw new AppError(404, 'User not found.');

  await target.setPassword(password);
  target.tokenVersion = (target.tokenVersion || 0) + 1;
  target.resetTokenHash = null;
  target.resetTokenExpires = null;
  await target.save();

  await logAdminAction(req.user, 'user.reset-password', 'user', target._id, `Password reset for ${target.email}`);
  res.json({ message: `Password updated for ${target.email}.` });
}));

// DELETE /api/admin/users/:id — delete an account and all of its products.
router.delete('/users/:id', asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, 'user');
  if (String(req.params.id) === String(req.user._id)) {
    throw new AppError(400, 'You cannot delete your own admin account.');
  }

  const target = await User.findById(req.params.id);
  if (!target) throw new AppError(404, 'User not found.');

  const products = await Product.find({ owner: target._id }).select('bill');
  await Product.deleteMany({ owner: target._id });
  await Promise.all(products.map((product) => removeUpload(product.bill)));
  await target.deleteOne();

  await logAdminAction(
    req.user,
    'user.delete',
    'user',
    target._id,
    `Deleted ${target.email} and ${products.length} product(s)`,
  );

  res.json({ deleted: 1, id: String(target._id) });
}));

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

function mapAdminProduct(product) {
  let expiryDate = null;
  let daysRemaining = null;
  let status = 'unknown';

  if (product.purchaseDate && Number.isFinite(product.warrantyValue) && product.warrantyUnit) {
    const result = daysUntilExpiry(product);
    expiryDate = result.expiryDate;
    daysRemaining = result.daysRemaining;
    status = daysRemaining < 0 ? 'expired' : (daysRemaining <= SOON_DAYS ? 'soon' : 'valid');
  }

  const owner = product.owner && product.owner.name
    ? { id: String(product.owner._id), name: product.owner.name, email: product.owner.email }
    : null;

  return {
    id: String(product._id),
    name: product.name,
    brand: product.brand,
    category: product.category,
    purchaseDate: product.purchaseDate,
    warrantyValue: product.warrantyValue,
    warrantyUnit: product.warrantyUnit,
    price: product.price,
    store: product.store,
    bill: product.bill || null,
    isSample: Boolean(product.isSample),
    expiryDate,
    daysRemaining,
    status,
    owner,
    createdAt: product.createdAt ? new Date(product.createdAt).getTime() : null,
  };
}

// GET /api/admin/products?search=&status=
router.get('/products', asyncHandler(async (req, res) => {
  const filter = searchFilter(req.query.search, ['name', 'brand', 'category', 'store']);
  const products = await Product.find(filter)
    .sort({ createdAt: -1 })
    .limit(500)
    .populate('owner', 'name email')
    .lean();

  let list = products.map(mapAdminProduct);
  const status = String(req.query.status || 'all');
  if (['valid', 'soon', 'expired', 'unknown'].includes(status)) {
    list = list.filter((product) => product.status === status);
  }

  res.json({ products: list });
}));

// DELETE /api/admin/products/:id
router.delete('/products/:id', asyncHandler(async (req, res) => {
  assertObjectId(req.params.id, 'product');
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new AppError(404, 'Product not found.');

  await removeUpload(product.bill);
  await logAdminAction(req.user, 'product.delete', 'product', product._id, `Deleted product "${product.name}"`);

  res.json({ deleted: 1, id: String(product._id) });
}));

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

// GET /api/admin/activity
router.get('/activity', asyncHandler(async (_req, res) => {
  const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(200);
  res.json({ activity: logs });
}));

export default router;
