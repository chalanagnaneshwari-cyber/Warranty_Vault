import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, LoaderCircle, UserPlus } from 'lucide-react';
import AuthLayout from './AuthLayout.jsx';
import { PasswordField, TextField } from '../components/AuthFields.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { isEmail, passwordProblem } from '../utils/validation.js';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};

    if (name.trim().length < 2) nextErrors.name = 'Enter your name (at least 2 characters).';
    if (!email.trim()) nextErrors.email = 'Enter your email address.';
    else if (!isEmail(email)) nextErrors.email = 'Enter a valid email address.';

    const problem = passwordProblem(password);
    if (problem) nextErrors.password = problem;

    if (!confirm) nextErrors.confirm = 'Confirm your password.';
    else if (confirm !== password) nextErrors.confirm = 'Passwords do not match.';

    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      navigate('/', { replace: true });
    } catch (error) {
      if (error.details) setErrors(error.details);
      setFormError(error.message || 'Could not create your account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your vault"
      subtitle="A few details and your bills get a safe home."
      footer={(
        <span>
          Already have an account?
          {' '}
          <Link className="auth-link" to="/login">Sign in</Link>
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
          id="register-name"
          label="Full name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={errors.name}
          placeholder="Alex Morgan"
          autoComplete="name"
          autoFocus
        />

        <TextField
          id="register-email"
          label="Email address"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
          placeholder="you@example.com"
          autoComplete="email"
        />

        <PasswordField
          id="register-password"
          label="Password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
          placeholder="Create a password"
          autoComplete="new-password"
        />

        <PasswordField
          id="register-confirm"
          label="Confirm password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          error={errors.confirm}
          placeholder="Repeat your password"
          autoComplete="new-password"
        />

        <button className="btn btn-primary auth-submit" type="submit" disabled={submitting}>
          {submitting
            ? <><LoaderCircle size={17} className="spin" /> Creating account...</>
            : <><UserPlus size={17} /> Create account</>}
        </button>
      </form>
    </AuthLayout>
  );
}

