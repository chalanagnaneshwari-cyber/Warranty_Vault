import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertCircle, ArrowLeft, Ban, CheckCircle2, Clock, DollarSign,
  KeyRound, LayoutDashboard, LoaderCircle, LogIn, LogOut, Package,
  Plus, RefreshCw, ReceiptText, ScrollText, Search, ShieldCheck, Trash2, UserCheck,
  UserX, Users, X,
} from 'lucide-react';
import { adminApi, fileUrl } from '../services/api.js';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { isEmail, passwordProblem } from '../utils/validation.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const logoUrl = `${import.meta.env.BASE_URL}logo.png`;

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'activity', label: 'Activity', icon: ScrollText },
];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function timeAgo(value) {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}

function formatMoney(value) {
  return `$${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function expiryLabel(days) {
  if (!Number.isFinite(days)) return 'No warranty data';
  if (days < 0) return 'Expired';
  if (days === 0) return 'Expires today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

/* ------------------------------------------------------------------ */
/* Admin sign-in                                                       */
/* ------------------------------------------------------------------ */

function AdminLogin({ onSignedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const nextErrors = {};
    if (!email.trim()) nextErrors.email = 'Enter the admin email.';
    else if (!isEmail(email)) nextErrors.email = 'Enter a valid email.';
    if (!password) nextErrors.password = 'Enter the admin password.';
    if (Object.keys(nextErrors).length) {
      setError(Object.values(nextErrors)[0]);
      return;
    }

    setSubmitting(true);
    try {
      const data = await adminApi.login({ email: email.trim().toLowerCase(), password });
      onSignedIn(data.admin);
    } catch (err) {
      setError(err.message || 'Could not sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-login-shell">
      <div className="admin-login-card">
        <div className="admin-login-theme"><ThemeToggle compact /></div>
        <div className="admin-login-brand">
          <span className="brand-mark logo-mark"><img src={logoUrl} alt="PramaanVault logo" /></span>
          <span>
            <strong>PramaanVault</strong>
            <small>Admin Console</small>
          </span>
        </div>

        <span className="admin-lock-badge"><KeyRound size={14} /> Restricted access</span>
        <h1>Administrator sign in</h1>
        <p className="admin-muted">
          This portal is hidden from the public app. Sign in with an account that has
          admin privileges.
        </p>

        <form className="admin-login-form" onSubmit={handleSubmit} noValidate>
          {error ? (
            <div className="form-error" role="alert">
              <AlertCircle size={15} /> {error}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="admin-email">Admin email</label>
            <input
              id="admin-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@PramaanVault.app"
              autoComplete="username"
              autoFocus
            />
          </div>

          <div className="field">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </div>

          <button className="btn btn-primary admin-login-submit" type="submit" disabled={submitting}>
            {submitting
              ? <><LoaderCircle size={17} className="spin" /> Signing in…</>
              : <><LogIn size={17} /> Enter admin console</>}
          </button>
        </form>

        <a className="admin-login-back" href="/" onClick={(event) => { event.preventDefault(); window.location.assign('/'); }}>
          <ArrowLeft size={15} /> Back to the app
        </a>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function AdminStat({ tone, icon: Icon, label, value, note }) {
  return (
    <div className={`stat-card tone-${tone}`}>
      <div className="stat-icon"><Icon size={20} /></div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {note ? <div className="stat-note">{note}</div> : null}
      </div>
    </div>
  );
}

function EmptyRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="admin-empty-cell">{children}</td>
    </tr>
  );
}

function StatusBadge({ status }) {
  const map = {
    valid: ['status-valid', 'Valid'],
    soon: ['status-soon', 'Expiring soon'],
    expired: ['status-expired', 'Expired'],
    unknown: ['status-unknown', 'No data'],
  };
  const [className, label] = map[status] || map.valid;
  return <span className={`status-badge compact ${className}`}><span className="status-dot" /> {label}</span>;
}

/* ------------------------------------------------------------------ */
/* Overview                                                           */
/* ------------------------------------------------------------------ */

function OverviewTab({ data, onRefresh, loading }) {
  if (!data) {
    return <div className="admin-empty">{loading ? 'Loading overview…' : 'No overview data yet.'}</div>;
  }

  const { stats, system, recentUsers, recentActivity } = data;
  const categories = Object.entries(stats.categories || {}).sort((a, b) => b[1] - a[1]);
  const maxCategory = Math.max(1, ...categories.map(([, count]) => count));

  return (
    <div className="admin-overview">
      <div className="section-heading">
        <div>
          <h2>Platform overview</h2>
          <p>Live totals across every vault in MongoDB.</p>
        </div>
        <button className="btn btn-secondary" type="button" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Refresh
        </button>
      </div>

      <div className="stat-grid">
        <AdminStat tone="indigo" icon={Users} label="Total users" value={stats.totalUsers} note={`${stats.newThisWeek} joined this week`} />
        <AdminStat tone="green" icon={Package} label="Total products" value={stats.totalProducts} note={`${stats.productsWithBill} with bill photos`} />
        <AdminStat tone="amber" icon={ShieldCheck} label="Admins" value={stats.totalAdmins} note="Full platform access" />
        <AdminStat tone="red" icon={Ban} label="Suspended" value={stats.suspended} note="Blocked from signing in" />
      </div>

      <div className="stat-grid admin-stat-grid-secondary">
        <AdminStat tone="green" icon={CheckCircle2} label="Active warranties" value={stats.valid} note={stats.unknown ? `+${stats.unknown} with incomplete data` : 'More than 60 days left'} />
        <AdminStat tone="amber" icon={Clock} label="Expiring soon" value={stats.soon} note="Within 60 days" />
        <AdminStat tone="red" icon={AlertCircle} label="Expired" value={stats.expired} note="Coverage ended" />
        <AdminStat tone="indigo" icon={DollarSign} label="Tracked value" value={formatMoney(stats.totalValue)} note="Sum of purchase amounts" />
      </div>

      <div className="admin-two-col">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Categories</h3>
              <p>Product distribution across vaults</p>
            </div>
            <span className="panel-head-icon"><Package size={18} /></span>
          </div>
          {categories.length ? (
            <div className="category-list">
              {categories.map(([name, count]) => (
                <div key={name}>
                  <div className="category-row-top">
                    <span className="category-row-name">{name}</span>
                    <strong>{count}</strong>
                  </div>
                  <div className="mini-track">
                    <span style={{ width: `${Math.round((count / maxCategory) * 100)}%`, background: 'var(--primary)' }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="admin-empty">No products yet.</div>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>System health</h3>
              <p>Server configuration at a glance</p>
            </div>
            <span className="panel-head-icon"><Activity size={18} /></span>
          </div>
          <ul className="admin-info-list">
            <li><span>Environment</span><strong>{system.environment}</strong></li>
            <li><span>Uptime</span><strong>{Math.floor(system.uptime / 60)} min</strong></li>
            <li>
              <span>Email (SMTP)</span>
              <strong className={system.smtpConfigured ? 'admin-ok' : 'admin-warn'}>
                {system.smtpConfigured ? 'Configured' : 'Not configured'}
              </strong>
            </li>
            <li><span>Sample seeding</span><strong>{system.seedSamples ? 'On' : 'Off'}</strong></li>
          </ul>
        </section>
      </div>

      <div className="admin-two-col">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Newest users</h3>
              <p>Recent registrations</p>
            </div>
            <span className="panel-head-icon"><Users size={18} /></span>
          </div>
          {recentUsers?.length ? (
            <ul className="admin-mini-list">
              {recentUsers.map((user) => (
                <li key={user.id}>
                  <span className="admin-avatar">{(user.name || '?').slice(0, 1).toUpperCase()}</span>
                  <span className="admin-mini-main">
                    <strong>{user.name}</strong>
                    <small>{user.email}</small>
                  </span>
                  <span className={`admin-badge ${user.role === 'admin' ? 'role-admin' : ''}`}>{user.role}</span>
                </li>
              ))}
            </ul>
          ) : <div className="admin-empty">No users yet.</div>}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Recent admin activity</h3>
              <p>Latest actions from this console</p>
            </div>
            <span className="panel-head-icon"><ScrollText size={18} /></span>
          </div>
          {recentActivity?.length ? (
            <ul className="admin-mini-list">
              {recentActivity.map((entry) => (
                <li key={entry.id}>
                  <span className="admin-avatar soft"><Activity size={15} /></span>
                  <span className="admin-mini-main">
                    <strong>{entry.action}</strong>
                    <small>{entry.detail || entry.adminEmail}</small>
                  </span>
                  <small className="admin-time">{timeAgo(entry.createdAt)}</small>
                </li>
              ))}
            </ul>
          ) : <div className="admin-empty">No admin actions recorded yet.</div>}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Users                                                              */
/* ------------------------------------------------------------------ */

function UsersTab({
  users, loading, search, setSearch, onSearch, onRefresh,
  onToggleRole, onToggleStatus, onResetPassword, onDelete, onCreate,
}) {
  return (
    <div>
      <div className="section-heading">
        <div>
          <h2>User management</h2>
          <p>Promote admins, suspend accounts, reset passwords or remove users.</p>
        </div>
        <button className="btn btn-primary" type="button" onClick={onCreate}>
          <Plus size={16} /> New user
        </button>
      </div>

      <form className="admin-toolbar" onSubmit={(event) => { event.preventDefault(); onSearch(search); }}>
        <div className="admin-search">
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name or email"
          />
        </div>
        <button className="btn btn-secondary" type="submit">Search</button>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => { setSearch(''); onSearch(''); }}
        >
          Clear
        </button>
        <button className="btn btn-ghost admin-refresh" type="button" onClick={() => onSearch(search)} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Refresh
        </button>
      </form>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Status</th>
              <th className="num">Products</th>
              <th>Joined</th>
              <th>Last login</th>
              <th className="actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <EmptyRow colSpan={7}>{loading ? 'Loading users…' : 'No users match your search.'}</EmptyRow>
            ) : users.map((user) => (
              <tr key={user.id}>
                <td>
                  <div className="admin-user-cell">
                    <span className="admin-avatar">{(user.name || '?').slice(0, 1).toUpperCase()}</span>
                    <span className="admin-mini-main">
                      <strong>{user.name}</strong>
                      <small>{user.email}</small>
                    </span>
                  </div>
                </td>
                <td>
                  <span className={`admin-badge ${user.role === 'admin' ? 'role-admin' : ''}`}>
                    {user.role === 'admin' ? <ShieldCheck size={13} /> : <UserCheck size={13} />}
                    {user.role}
                  </span>
                </td>
                <td>
                  <span className={`admin-badge ${user.status === 'suspended' ? 'status-suspended' : 'status-active'}`}>
                    {user.status === 'suspended' ? <Ban size={13} /> : <CheckCircle2 size={13} />}
                    {user.status}
                  </span>
                </td>
                <td className="num">{user.productCount}</td>
                <td>{formatDate(user.createdAt)}</td>
                <td>{timeAgo(user.lastLoginAt)}</td>
                <td>
                  <div className="admin-row-actions">
                    <button
                      className="icon-btn"
                      type="button"
                      title={user.role === 'admin' ? 'Remove admin access' : 'Make admin'}
                      onClick={() => onToggleRole(user)}
                    >
                      <ShieldCheck size={16} />
                    </button>
                    <button
                      className="icon-btn"
                      type="button"
                      title={user.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                      onClick={() => onToggleStatus(user)}
                    >
                      {user.status === 'suspended' ? <UserCheck size={16} /> : <UserX size={16} />}
                    </button>
                    <button
                      className="icon-btn"
                      type="button"
                      title="Reset password"
                      onClick={() => onResetPassword(user)}
                    >
                      <KeyRound size={16} />
                    </button>
                    <button
                      className="icon-btn danger"
                      type="button"
                      title="Delete user"
                      onClick={() => onDelete(user)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Products                                                           */
/* ------------------------------------------------------------------ */

function ProductsTab({
  products, loading, search, setSearch, status, setStatus, onSearch, onRefresh, onDelete,
}) {
  return (
    <div>
      <div className="section-heading">
        <div>
          <h2>Product vaults</h2>
          <p>Every product stored across all users, newest first.</p>
        </div>
      </div>

      <form className="admin-toolbar" onSubmit={(event) => { event.preventDefault(); onSearch(search, status); }}>
        <div className="admin-search">
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search product, brand, store"
          />
        </div>
        <select
          className="admin-select"
          value={status}
          onChange={(event) => { setStatus(event.target.value); onSearch(search, event.target.value); }}
        >
          <option value="all">All statuses</option>
          <option value="valid">Valid</option>
          <option value="soon">Expiring soon</option>
          <option value="expired">Expired</option>
          <option value="unknown">No warranty data</option>
        </select>
        <button className="btn btn-secondary" type="submit">Search</button>
        <button className="btn btn-ghost" type="button" onClick={() => onSearch(search, status)} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Refresh
        </button>
      </form>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Owner</th>
              <th>Category</th>
              <th>Purchase</th>
              <th>Expiry</th>
              <th>Status</th>
              <th className="actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <EmptyRow colSpan={7}>{loading ? 'Loading products…' : 'No products match your filters.'}</EmptyRow>
            ) : products.map((product) => (
              <tr key={product.id}>
                <td>
                  <div className="admin-mini-main">
                    <strong>{product.name}</strong>
                    <small>{product.brand || 'No brand'}{product.isSample ? ' · sample' : ''}</small>
                  </div>
                </td>
                <td>
                  {product.owner ? (
                    <span className="admin-mini-main">
                      <strong>{product.owner.name}</strong>
                      <small>{product.owner.email}</small>
                    </span>
                  ) : <span className="admin-muted">Unassigned</span>}
                </td>
                <td>{product.category}</td>
                <td>{formatDate(product.purchaseDate)}</td>
                <td>
                  <span className="admin-mini-main">
                    <strong>{formatDate(product.expiryDate)}</strong>
                    <small>{expiryLabel(product.daysRemaining)}</small>
                  </span>
                </td>
                <td><StatusBadge status={product.status} /></td>
                <td>
                  <div className="admin-row-actions">
                    {product.bill ? (
                      <a
                        className="icon-btn"
                        href={fileUrl(product.bill)}
                        target="_blank"
                        rel="noreferrer"
                        title="Open bill"
                      >
                        <ReceiptText size={16} />
                      </a>
                    ) : null}
                    <button
                      className="icon-btn danger"
                      type="button"
                      title="Delete product"
                      onClick={() => onDelete(product)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Activity                                                           */
/* ------------------------------------------------------------------ */

function ActivityTab({ activity, loading, onRefresh }) {
  return (
    <div>
      <div className="section-heading">
        <div>
          <h2>Admin activity log</h2>
          <p>Every privileged action is recorded with who did it and when.</p>
        </div>
        <button className="btn btn-secondary" type="button" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Refresh
        </button>
      </div>

      {activity.length === 0 ? (
        <div className="admin-empty">{loading ? 'Loading activity…' : 'No admin activity recorded yet.'}</div>
      ) : (
        <ul className="admin-timeline">
          {activity.map((entry) => (
            <li key={entry.id}>
              <span className="admin-timeline-dot"><Activity size={14} /></span>
              <div className="admin-timeline-body">
                <div className="admin-timeline-top">
                  <strong>{entry.action}</strong>
                  <span>{timeAgo(entry.createdAt)}</span>
                </div>
                <p>{entry.detail || 'No details'}</p>
                <small>{entry.adminName || 'Admin'} · {entry.adminEmail}</small>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modals                                                             */
/* ------------------------------------------------------------------ */

function ResetPasswordModal({ user, onClose, onSaved }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const problem = passwordProblem(password);
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError('');
    try {
      const data = await adminApi.resetUserPassword(user.id, password);
      onSaved(data.message || `Password updated for ${user.email}.`);
    } catch (err) {
      setError(err.message || 'Could not reset the password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal admin-modal" role="dialog" aria-modal="true">
        <div className="modal-header">
          <div>
            <h2>Reset password</h2>
            <p>{user.name} · {user.email}</p>
          </div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            {error ? <div className="form-error">{error}</div> : null}
            <div className="field">
              <label htmlFor="reset-password">New password</label>
              <input
                id="reset-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters, letters and numbers"
                autoFocus
              />
              <span className="auth-hint">This signs the user out of existing sessions.</span>
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-ghost" type="button" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? <><LoaderCircle size={16} className="spin" /> Saving…</> : 'Update password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CreateUserModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'user' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (form.name.trim().length < 2) nextErrors.name = 'Enter a name (at least 2 characters).';
    if (!isEmail(form.email)) nextErrors.email = 'Enter a valid email address.';
    const problem = passwordProblem(form.password);
    if (problem) nextErrors.password = problem;
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length) return;

    setBusy(true);
    try {
      await adminApi.createUser({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        role: form.role,
      });
      onCreated(`Account created for ${form.email.trim().toLowerCase()}.`);
    } catch (err) {
      if (err.details) setErrors(err.details);
      setFormError(err.message || 'Could not create the account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal admin-modal" role="dialog" aria-modal="true">
        <div className="modal-header">
          <div>
            <h2>New account</h2>
            <p>Create a user or another admin directly.</p>
          </div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <form onSubmit={submit} noValidate>
          <div className="modal-body">
            {formError ? <div className="form-error">{formError}</div> : null}
            <div className="admin-form-grid">
              <div className="field">
                <label htmlFor="new-name">Full name</label>
                <input id="new-name" value={form.name} onChange={update('name')} className={errors.name ? 'invalid' : ''} autoFocus />
                {errors.name ? <span className="field-error">{errors.name}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="new-email">Email</label>
                <input id="new-email" type="email" value={form.email} onChange={update('email')} className={errors.email ? 'invalid' : ''} />
                {errors.email ? <span className="field-error">{errors.email}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="new-password">Password</label>
                <input id="new-password" type="password" value={form.password} onChange={update('password')} className={errors.password ? 'invalid' : ''} />
                {errors.password ? <span className="field-error">{errors.password}</span> : null}
              </div>
              <div className="field">
                <label htmlFor="new-role">Role</label>
                <select id="new-role" value={form.role} onChange={update('role')}>
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-ghost" type="button" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? <><LoaderCircle size={16} className="spin" /> Creating…</> : 'Create account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Admin shell                                                        */
/* ------------------------------------------------------------------ */

export default function AdminPage() {
  const [checking, setChecking] = useState(true);
  const [admin, setAdmin] = useState(null);
  const [tab, setTab] = useState('overview');

  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [activity, setActivity] = useState([]);

  const [userSearch, setUserSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [productStatus, setProductStatus] = useState('all');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');

  const [confirmState, setConfirmState] = useState(null);
  const [resetUser, setResetUser] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  const handleApiError = useCallback((err) => {
    if (err?.status === 401 || err?.status === 403) {
      setAdmin(null);
      setError('Your admin session ended. Please sign in again.');
      return;
    }
    setError(err?.message || 'Something went wrong.');
  }, []);

  useEffect(() => {
    let alive = true;
    adminApi.session()
      .then((data) => { if (alive) setAdmin(data.admin); })
      .catch(() => { if (alive) setAdmin(null); })
      .finally(() => { if (alive) setChecking(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = window.setTimeout(() => setFlash(''), 4500);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOverview(await adminApi.stats());
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  }, [handleApiError]);

  const loadUsers = useCallback(async (search = '') => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.listUsers(search);
      setUsers(data.users || []);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  }, [handleApiError]);

  const loadProducts = useCallback(async (search = '', status = 'all') => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.listProducts({ search, status });
      setProducts(data.products || []);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  }, [handleApiError]);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.activity();
      setActivity(data.activity || []);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  }, [handleApiError]);

  const refreshTab = useCallback((target = tab) => {
    if (target === 'overview') return loadOverview();
    if (target === 'users') return loadUsers(userSearch);
    if (target === 'products') return loadProducts(productSearch, productStatus);
    return loadActivity();
  }, [tab, userSearch, productSearch, productStatus, loadOverview, loadUsers, loadProducts, loadActivity]);

  useEffect(() => {
    if (!admin) return;
    refreshTab(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admin, tab]);

  const signOut = async () => {
    try { await adminApi.logout(); } catch { /* ignore */ }
    setAdmin(null);
    window.location.assign('/');
  };

  const toggleRole = async (user) => {
    try {
      const nextRole = user.role === 'admin' ? 'user' : 'admin';
      const data = await adminApi.updateUser(user.id, { role: nextRole });
      setUsers((current) => current.map((row) => (row.id === user.id ? data.user : row)));
      setFlash(`${user.name} is now ${nextRole === 'admin' ? 'an admin' : 'a regular user'}.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const toggleStatus = async (user) => {
    try {
      const nextStatus = user.status === 'suspended' ? 'active' : 'suspended';
      const data = await adminApi.updateUser(user.id, { status: nextStatus });
      setUsers((current) => current.map((row) => (row.id === user.id ? data.user : row)));
      setFlash(`${user.name} is now ${nextStatus}.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  const askDeleteUser = (user) => {
    setConfirmState({
      title: `Delete ${user.name}?`,
      message: `This permanently removes ${user.email}, all ${user.productCount} product(s) and every uploaded bill. This cannot be undone.`,
      confirmLabel: 'Delete user',
      onConfirm: async () => {
        try {
          await adminApi.deleteUser(user.id);
          setUsers((current) => current.filter((row) => row.id !== user.id));
          setFlash(`${user.email} was deleted.`);
        } catch (err) {
          handleApiError(err);
        } finally {
          setConfirmState(null);
        }
      },
    });
  };

  const askDeleteProduct = (product) => {
    setConfirmState({
      title: `Delete ${product.name}?`,
      message: `The product and its saved bill will be removed from ${product.owner?.email || 'the vault'} permanently.`,
      confirmLabel: 'Delete product',
      onConfirm: async () => {
        try {
          await adminApi.deleteProduct(product.id);
          setProducts((current) => current.filter((row) => row.id !== product.id));
          setFlash(`Deleted ${product.name}.`);
        } catch (err) {
          handleApiError(err);
        } finally {
          setConfirmState(null);
        }
      },
    });
  };

  const tabMeta = useMemo(() => TABS.find((item) => item.id === tab) || TABS[0], [tab]);

  if (checking) {
    return (
      <div className="admin-login-shell">
        <div className="admin-login-card admin-checking">
          <LoaderCircle size={28} className="spin" />
          <p>Checking admin session…</p>
        </div>
      </div>
    );
  }

  if (!admin) return <AdminLogin onSignedIn={(nextAdmin) => { setAdmin(nextAdmin); setTab('overview'); }} />;

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand">
          <span className="brand-mark logo-mark"><img src={logoUrl} alt="PramaanVault logo" /></span>
          <span>
            <strong>PramaanVault</strong>
            <small>Admin console</small>
          </span>
        </div>

        <nav className="admin-nav">
          <span className="nav-heading">Manage</span>
          {TABS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${tab === item.id ? 'active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={17} />
                <span className="nav-label">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar-foot">
          <div className="admin-who">
            <span className="admin-avatar">{(admin.name || 'A').slice(0, 1).toUpperCase()}</span>
            <span className="admin-mini-main">
              <strong>{admin.name}</strong>
              <small>{admin.email}</small>
            </span>
          </div>
          <button className="admin-exit" type="button" onClick={signOut}>
            <LogOut size={16} /> Exit admin
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-title">
            <h1>{tabMeta.label}</h1>
            <p>Signed in as {admin.email}</p>
          </div>
          <div className="admin-topbar-actions">
            <ThemeToggle compact />
            <span className="admin-badge role-admin"><ShieldCheck size={13} /> admin</span>
            <a
              className="btn btn-secondary"
              href="/"
              onClick={(event) => { event.preventDefault(); window.location.assign('/'); }}
            >
              <ArrowLeft size={16} /> Open app
            </a>
          </div>
        </header>

        <div className="admin-content">
          {error ? (
            <div className="form-error admin-error-banner" role="alert">
              <AlertCircle size={16} /> {error}
              <button type="button" className="admin-error-close" onClick={() => setError('')} aria-label="Dismiss"><X size={15} /></button>
            </div>
          ) : null}
          {flash ? <div className="form-success admin-flash">{flash}</div> : null}

          {tab === 'overview' ? (
            <OverviewTab data={overview} loading={loading} onRefresh={loadOverview} />
          ) : null}

          {tab === 'users' ? (
            <UsersTab
              users={users}
              loading={loading}
              search={userSearch}
              setSearch={setUserSearch}
              onSearch={loadUsers}
              onRefresh={loadUsers}
              onToggleRole={toggleRole}
              onToggleStatus={toggleStatus}
              onResetPassword={(user) => setResetUser(user)}
              onDelete={askDeleteUser}
              onCreate={() => setShowCreate(true)}
            />
          ) : null}

          {tab === 'products' ? (
            <ProductsTab
              products={products}
              loading={loading}
              search={productSearch}
              setSearch={setProductSearch}
              status={productStatus}
              setStatus={setProductStatus}
              onSearch={loadProducts}
              onRefresh={() => loadProducts(productSearch, productStatus)}
              onDelete={askDeleteProduct}
            />
          ) : null}

          {tab === 'activity' ? (
            <ActivityTab activity={activity} loading={loading} onRefresh={loadActivity} />
          ) : null}
        </div>
      </main>

      {confirmState ? (
        <ConfirmDialog
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          onConfirm={confirmState.onConfirm}
          onClose={() => setConfirmState(null)}
        />
      ) : null}

      {resetUser ? (
        <ResetPasswordModal
          user={resetUser}
          onClose={() => setResetUser(null)}
          onSaved={(message) => { setResetUser(null); setFlash(message); }}
        />
      ) : null}

      {showCreate ? (
        <CreateUserModal
          onClose={() => setShowCreate(false)}
          onCreated={(message) => {
            setShowCreate(false);
            setFlash(message);
            if (tab === 'users') loadUsers(userSearch);
          }}
        />
      ) : null}
    </div>
  );
}




