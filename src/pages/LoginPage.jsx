import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, LoaderCircle, LogIn } from 'lucide-react';
import AuthLayout from './AuthLayout.jsx';
import { PasswordField, TextField } from '../components/AuthFields.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { isEmail } from '../utils/validation.js';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Hidden admin entry point: double-click the WarrantyVault logo.
  const openAdminPortal = (event) => {
    event.preventDefault();
    navigate('/admin');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!email.trim()) nextErrors.email = 'Enter your email address.';
    else if (!isEmail(email)) nextErrors.email = 'Enter a valid email address.';
    if (!password) nextErrors.password = 'Enter your password.';

    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      await login(email.trim().toLowerCase(), password);
      navigate('/', { replace: true });
    } catch (error) {
      if (error.details) setErrors(error.details);
      setFormError(error.message || 'Could not sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to open your warranty vault."
      onBrandDoubleClick={openAdminPortal}
      footer={(
        <span>
          New to WarrantyVault?
          {' '}
          <Link className="auth-link" to="/register">Create an account</Link>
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

        <TextField
          id="login-email"
          label="Email address"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
          placeholder="you@example.com"
          autoComplete="email"
          autoFocus
        />

        <PasswordField
          id="login-password"
          label="Password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          placeholder="Your password"
          autoComplete="current-password"
        />

        <div className="auth-row">
          <span />
          <Link className="auth-link" to="/forgot-password">Forgot password?</Link>
        </div>

        <button className="btn btn-primary auth-submit" type="submit" disabled={submitting}>
          {submitting
            ? <><LoaderCircle size={17} className="spin" /> Signing in...</>
            : <><LogIn size={17} /> Sign in</>}
        </button>
      </form>
    </AuthLayout>
  );
}
