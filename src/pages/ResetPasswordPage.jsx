import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle, CheckCircle2, KeyRound, LoaderCircle, ShieldAlert,
} from 'lucide-react';
import AuthLayout from './AuthLayout.jsx';
import { PasswordField } from '../components/AuthFields.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { passwordProblem } from '../utils/validation.js';

export default function ResetPasswordPage() {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const missingToken = !token;

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};

    const problem = passwordProblem(password);
    if (problem) nextErrors.password = problem;
    if (!confirm) nextErrors.confirm = 'Confirm your new password.';
    else if (confirm !== password) nextErrors.confirm = 'Passwords do not match.';

    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      await resetPassword(token, password);
      setSuccess(true);
      navigate('/', { replace: true });
    } catch (error) {
      if (error.details) setErrors(error.details);
      setFormError(error.message || 'Could not reset your password.');
    } finally {
      setSubmitting(false);
    }
  };

  if (missingToken) {
    return (
      <AuthLayout
        title="Reset link missing"
        subtitle="This page needs a valid reset token from your email."
        footer={(
          <span>
            <Link className="auth-link" to="/login">Back to sign in</Link>
          </span>
        )}
      >
        <div className="auth-alert" role="alert">
          <ShieldAlert size={17} />
          <span>Open the link from your password reset email, or request a new one.</span>
        </div>
        <Link className="btn btn-primary auth-submit" to="/forgot-password">
          Request a new link
        </Link>
      </AuthLayout>
    );
  }

  if (success) {
    return (
      <AuthLayout
        title="Password updated"
        subtitle="You are signed in with your new password."
      >
        <div className="auth-success" role="status">
          <CheckCircle2 size={18} />
          <span>Your password was changed successfully.</span>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Pick something strong you have not used before."
      footer={(
        <span>
          Need a new link?
          {' '}
          <Link className="auth-link" to="/forgot-password">Request another</Link>
        </span>
      )}
    >
      <form onSubmit={handleSubmit} noValidate>
        {formError ? (
          <div className="auth-alert" role="alert">
            <AlertCircle size={17} />
            <span>{formError}</span>
          </div>
        ) : null}

        <PasswordField
          id="reset-password"
          label="New password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
          placeholder="New password"
          autoComplete="new-password"
          autoFocus
        />

        <PasswordField
          id="reset-confirm"
          label="Confirm new password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          error={errors.confirm}
          placeholder="Repeat new password"
          autoComplete="new-password"
        />

        <button className="btn btn-primary auth-submit" type="submit" disabled={submitting}>
          {submitting
            ? <><LoaderCircle size={17} className="spin" /> Updating password...</>
            : <><KeyRound size={17} /> Update password</>}
        </button>
      </form>
    </AuthLayout>
  );
}

