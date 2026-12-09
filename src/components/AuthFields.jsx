import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function TextField({
  id, label, error, hint, className = '', ...inputProps
}) {
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className={`${error ? 'invalid' : ''} ${className}`.trim()}
        {...inputProps}
      />
      {hint && !error ? <span className="auth-hint">{hint}</span> : null}
      {error ? <span className="auth-error">{error}</span> : null}
    </div>
  );
}

export function PasswordField({
  id, label, error, hint, ...inputProps
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="password-wrap">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className={error ? 'invalid' : ''}
          {...inputProps}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          tabIndex={-1}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {hint && !error ? <span className="auth-hint">{hint}</span> : null}
      {error ? <span className="auth-error">{error}</span> : null}
    </div>
  );
}
