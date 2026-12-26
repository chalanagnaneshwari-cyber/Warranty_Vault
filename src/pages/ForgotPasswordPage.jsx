import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle, ArrowLeft, CheckCircle2, ExternalLink, LoaderCircle, Mail,
} from 'lucide-react';
import AuthLayout from './AuthLayout.jsx';
import { TextField } from '../components/AuthFields.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { isEmail } from '../utils/validation.js';

export default function ForgotPasswordPage() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!email.trim()) nextErrors.email = 'Enter your email address.';
    else if (!isEmail(email)) nextErrors.email = 'Enter a valid email address.';

    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      const response = await forgotPassword(email.trim().toLowerCase());
      setResult(response);
    } catch (error) {
      setFormError(error.message || 'Could not send the reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title={result ? 'Check your inbox' : 'Forgot your password?'}
      subtitle={result
        ? 'If the address is registered, a reset link is on its way.'
        : 'Enter your account email and we will send a reset link.'}
      footer={(
        <span>
          <Link className="auth-link" to="/login"><ArrowLeft size={14} /> Back to sign in</Link>
        </span>
      )}
    >
      {result ? (
        <>
          <div className="auth-success" role="status">
            <CheckCircle2 size={18} />
            <span>{result.message}</span>
          </div>

          {result.resetUrl ? (
            <div className="auth-devbox">
              <strong>Development mode</strong>
              <span>
                No mailbox is configured, so open the generated link directly:
              </span>
              <a href={result.resetUrl}>
                Open reset link <ExternalLink size={13} />
              </a>
            </div>
          ) : (
            <p className="auth-hint">
              The link expires in 1 hour. Check your spam folder if it does not arrive.
            </p>
          )}

          <button
            className="btn btn-secondary auth-submit"
            type="button"
            onClick={() => setResult(null)}
          >
            Use a different email
          </button>
        </>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          {formError ? (
            <div className="auth-alert" role="alert">
              <AlertCircle size={17} />
              <span>{formError}</span>
            </div>
          ) : null}

          <TextField
            id="forgot-email"
            label="Email address"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={errors.email}
            placeholder="you@example.com"
            autoComplete="email"
            autoFocus
          />

          <button className="btn btn-primary auth-submit" type="submit" disabled={submitting}>
            {submitting
              ? <><LoaderCircle size={17} className="spin" /> Sending link...</>
              : <><Mail size={17} /> Send reset link</>}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}

