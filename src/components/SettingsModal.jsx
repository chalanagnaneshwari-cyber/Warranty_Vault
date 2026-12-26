import React, { useEffect, useState } from 'react';
import { BellRing, Camera, Mail, Save, Send, User, X } from 'lucide-react';
import { api, fileUrl } from '../services/api.js';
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
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileImage, setProfileImage] = useState(user?.profileImage || null);
  const [profileName, setProfileName] = useState(user?.name || '');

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

  const handleProfileImage = async (file) => {
    if (!file) return;
    setError('');
    setMessage(null);
    setProfileSaving(true);
    try {
      const uploaded = await api.uploadImage(file, 'image');
      setProfileImage(uploaded.url);
      const data = await api.updateProfile({ name: profileName || user?.name || '', profileImage: uploaded.url });
      setUser((prev) => (prev ? { ...prev, ...data.user } : data.user));
      setMessage('Profile photo updated.');
    } catch (err) {
      setError(err.message || 'Could not upload profile photo.');
    } finally {
      setProfileSaving(false);
    }
  };

  const saveProfile = async () => {
    setError('');
    setMessage(null);
    if ((profileName || '').trim().length < 2) {
      setError('Enter your name (at least 2 characters).');
      return;
    }
    setProfileSaving(true);
    try {
      const data = await api.updateProfile({ name: profileName.trim(), profileImage });
      setUser((prev) => (prev ? { ...prev, ...data.user } : data.user));
      setMessage('Profile saved.');
    } catch (err) {
      setError(err.message || 'Could not save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const removeProfileImage = async () => {
    setError('');
    setMessage(null);
    setProfileSaving(true);
    try {
      const data = await api.updateProfile({ name: profileName.trim() || user?.name || '', profileImage: null });
      setProfileImage(null);
      setUser((prev) => (prev ? { ...prev, ...data.user } : data.user));
      setMessage('Profile photo removed.');
    } catch (err) {
      setError(err.message || 'Could not remove profile photo.');
    } finally {
      setProfileSaving(false);
    }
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
            <p className="modal-eyebrow"><BellRing size={14} /> Settings</p>
            <h2 id="settings-title">Profile & reminders</h2>
            <p>Manage your profile photo and warranty reminder emails.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {loading ? (
            <p className="muted">Loading settings...</p>
          ) : (
            <div className="settings-form">
              <div className="profile-settings-card">
                <div className="profile-settings-avatar">
                  {profileImage ? <img src={fileUrl(profileImage)} alt="Profile" /> : <User size={28} />}
                </div>
                <div className="profile-settings-main">
                  <label className="field" style={{ marginBottom: 0 }}>
                    <span>Display name</span>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="Your name"
                      maxLength={80}
                    />
                  </label>
                  <div className="profile-settings-actions">
                    <label className="btn btn-secondary profile-upload-btn">
                      <Camera size={15} />
                      {profileSaving ? 'Uploading...' : 'Change photo'}
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        disabled={profileSaving}
                        onChange={(e) => handleProfileImage(e.target.files?.[0])}
                      />
                    </label>
                    {profileImage && (
                      <button type="button" className="btn btn-ghost" onClick={removeProfileImage} disabled={profileSaving}>
                        Remove
                      </button>
                    )}
                    <button type="button" className="btn btn-secondary" onClick={saveProfile} disabled={profileSaving}>
                      Save profile
                    </button>
                  </div>
                  <p className="muted" style={{ margin: 0 }}>You can change your profile photo anytime.</p>
                </div>
              </div>

              <form id="settings-form" onSubmit={save} className="settings-form" style={{ padding: 0 }}>
                <div className={`smtp-status ${smtpConfigured ? 'ok' : 'warn'}`}>
                  <Mail size={16} />
                  <span>
                    {smtpConfigured
                      ? 'Email service is configured. Reminder emails can be sent.'
                      : 'Email is not configured on server yet. Add Resend or SMTP settings on the backend.'}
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
                    <small>We'll email you when a product or certificate is within the selected reminder window.</small>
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
                  <small className="muted">Default includes "1 week 2 days before" (9 days), so you get notified before it’s too late.</small>
                </div>

                {error && <div className="form-error">{error}</div>}
                {message && <div className="form-success">{message}</div>}
              </form>
            </div>
          )}
        </div>

        {!loading && (
          <div className="modal-footer settings-actions">
            <button type="button" className="btn btn-secondary" onClick={runNow} disabled={running || testing || saving || profileSaving}>
              <BellRing size={16} /> {running ? 'Checking...' : 'Run check now'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={sendTest} disabled={testing || saving || running || profileSaving}>
              <Send size={16} /> {testing ? 'Sending...' : 'Send test email'}
            </button>
            <button type="submit" form="settings-form" className="btn btn-primary" disabled={saving || testing || running || profileSaving}>
              <Save size={16} /> {saving ? 'Saving...' : 'Save settings'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
