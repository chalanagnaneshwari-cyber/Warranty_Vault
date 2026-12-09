import React, { useEffect, useState } from 'react';
import { BellRing, Mail, Save, Send, X } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { isEmail } from '../utils/validation.js';

const DAY_OPTIONS = [
  { value: 9, label: '1 week 2 days before (9 days)' },
  { value: 7, label: '1 week before' },
  { value: 2, label: '2 days before' },
  { value: 1, label: '1 day before' },
  { value: 0, label: 'On expiry day' },
];

function normalizeDays(days) {
  const list = Array.isArray(days) ? days : [9, 2, 1];
  return [...new Set(list.map((d) => Number(d)).filter((d) => Number.isFinite(d)))].sort((a, b) => b - a);
}

export default function SettingsModal({ onClose }) {
  const { user, setUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState('');
  const [smtpConfigured, setSmtpConfigured] = useState(false);

  const [form, setForm] = useState({
    notificationEmail: user?.notificationEmail || user?.email || '',
    expiryRemindersEnabled: user?.expiryRemindersEnabled !== false,
    reminderDays: normalizeDays(user?.reminderDays || [9, 2, 1]),
  });

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    document.body.classList.add('modal-open');
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('modal-open');
    };
  }, [onClose]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await api.getNotificationSettings();
        if (!alive) return;
        const s = data.settings || {};
        setForm({
          notificationEmail: s.notificationEmail || user?.email || '',
          expiryRemindersEnabled: s.expiryRemindersEnabled !== false,
          reminderDays: normalizeDays(s.reminderDays),
        });
        setSmtpConfigured(Boolean(s.smtpConfigured));
      } catch (err) {
        if (alive) setError(err.message || 'Could not load settings.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [user?.email]);

  const toggleDay = (day) => {
    setForm((prev) => {
      const has = prev.reminderDays.includes(day);
      const next = has ? prev.reminderDays.filter((d) => d !== day) : [...prev.reminderDays, day];
      return { ...prev, reminderDays: normalizeDays(next) };
    });
  };

  const save = async (e) => {
    e.preventDefault();
    setError('');
    setMessage(null);
    if (!isEmail(form.notificationEmail)) {
      setError('Enter a valid Gmail/email address for notifications.');
      return;
    }
    if (form.reminderDays.length === 0) {
      setError('Select at least one reminder time.');
      return;
    }
    setSaving(true);
    try {
      const data = await api.updateNotificationSettings(form);
      const s = data.settings;
      setSmtpConfigured(Boolean(s.smtpConfigured));
      setUser((prev) => (prev ? { ...prev, ...s } : prev));
      setMessage('Notification settings saved.');
    } catch (err) {
      setError(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    setError('');
    setMessage(null);
    setTesting(true);
    try {
      const data = await api.testReminder();
      setMessage(data.message || 'Test email sent.');
    } catch (err) {
      setError(err.message || 'Could not send test email.');
    } finally {
      setTesting(false);
    }
  };

  const runNow = async () => {
    setError('');
    setMessage(null);
    setRunning(true);
    try {
      const data = await api.runReminders();
      setMessage(data.message || 'Reminder check completed.');
    } catch (err) {
      setError(err.message || 'Could not run reminder check.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="modal-header">
          <div>
            <p className="modal-eyebrow"><BellRing size={14} /> Notifications</p>
            <h2 id="settings-title">Warranty expiry reminders</h2>
            <p>Get an email before a product warranty expires.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {loading ? (
            <p className="muted">Loading settings…</p>
          ) : (
            <form id="settings-form" onSubmit={save} className="settings-form">
              <div className={`smtp-status ${smtpConfigured ? 'ok' : 'warn'}`}>
                <Mail size={16} />
                <span>
                  {smtpConfigured
                    ? 'SMTP is configured. Emails can be sent.'
                    : 'SMTP is not configured yet. Add Gmail SMTP settings in server/.env to send real emails.'}
                </span>
              </div>

              <label className="field">
                <span>Notification Gmail / email</span>
                <input
                  type="email"
                  value={form.notificationEmail}
                  onChange={(e) => setForm((p) => ({ ...p, notificationEmail: e.target.value }))}
                  placeholder="you@gmail.com"
                  required
                />
              </label>

              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={form.expiryRemindersEnabled}
                  onChange={(e) => setForm((p) => ({ ...p, expiryRemindersEnabled: e.target.checked }))}
                />
                <span>
                  <strong>Enable expiry reminder emails</strong>
                  <small>We’ll email you when a product is within the selected reminder window.</small>
                </span>
              </label>

              <div className="field">
                <span>Remind me</span>
                <div className="reminder-options">
                  {DAY_OPTIONS.map((opt) => (
                    <label key={opt.value} className={`reminder-option ${form.reminderDays.includes(opt.value) ? 'active' : ''}`}>
                      <input
                        type="checkbox"
                        checked={form.reminderDays.includes(opt.value)}
                        onChange={() => toggleDay(opt.value)}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
                <small className="muted">Default includes “1 week 2 days before” (9 days), so you get notified before it’s too late.</small>
              </div>

              {error && <div className="form-error">{error}</div>}
              {message && <div className="form-success">{message}</div>}
            </form>
          )}
        </div>

        {!loading && (
          <div className="modal-footer settings-actions">
            <button type="button" className="btn btn-secondary" onClick={runNow} disabled={running || testing || saving}>
              <BellRing size={16} /> {running ? 'Checking…' : 'Run check now'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={sendTest} disabled={testing || saving || running}>
              <Send size={16} /> {testing ? 'Sending…' : 'Send test email'}
            </button>
            <button type="submit" form="settings-form" className="btn btn-primary" disabled={saving || testing || running}>
              <Save size={16} /> {saving ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
