import { useState } from 'react';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthPanel({ onLogin, onRegister }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function switchMode(nextMode) {
    setMode(nextMode);
    setFieldErrors({});
    setFormError('');
  }

  function validate() {
    const errors = {};
    if (mode === 'register') {
      if (!name.trim() || name.trim().length < 2) {
        errors.name = 'Name must be at least 2 characters.';
      }
    }

    if (!email.trim() || !EMAIL_RE.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }

    if (mode === 'register') {
      if (password.length < 6) {
        errors.password = 'Password must be at least 6 characters.';
      }
      if (password !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match.';
      }
    } else if (!password) {
      errors.password = 'Password is required.';
    }

    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please fix the highlighted fields before continuing.');
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setFormError('');

    try {
      if (mode === 'register') {
        await onRegister({
          name: name.trim(),
          email: email.trim(),
          password,
        });
      } else {
        await onLogin({
          email: email.trim(),
          password,
        });
      }
    } catch (err) {
      if (err && err.fields) {
        setFieldErrors(err.fields);
      }
      setFormError(
        (err && err.message) || 'Authentication failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            ST
          </span>
          <div>
            <h1 className="auth-title">StudyTrack</h1>
            <p className="auth-subtitle">Course and Task Tracker</p>
          </div>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab${mode === 'login' ? ' auth-tab-active' : ''}`}
            onClick={() => switchMode('login')}
            disabled={submitting}
          >
            Log In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`auth-tab${mode === 'register' ? ' auth-tab-active' : ''}`}
            onClick={() => switchMode('register')}
            disabled={submitting}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}

          {mode === 'register' && (
            <div className="form-field">
              <label htmlFor="auth-name">
                Full name <span className="required-mark">*</span>
              </label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) {
                    setFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }
                }}
                placeholder="e.g. Özcan Öztürk"
                aria-invalid={Boolean(fieldErrors.name)}
                disabled={submitting}
              />
              {fieldErrors.name && (
                <p className="field-error" role="alert">
                  {fieldErrors.name}
                </p>
              )}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="auth-email">
              Email <span className="required-mark">*</span>
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              placeholder="student@university.edu"
              aria-invalid={Boolean(fieldErrors.email)}
              disabled={submitting}
            />
            {fieldErrors.email && (
              <p className="field-error" role="alert">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="auth-password">
              Password <span className="required-mark">*</span>
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              placeholder={
                mode === 'register' ? 'At least 6 characters' : 'Your password'
              }
              aria-invalid={Boolean(fieldErrors.password)}
              disabled={submitting}
            />
            {fieldErrors.password && (
              <p className="field-error" role="alert">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {mode === 'register' && (
            <div className="form-field">
              <label htmlFor="auth-confirm">
                Confirm password <span className="required-mark">*</span>
              </label>
              <input
                id="auth-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: undefined,
                    }));
                  }
                }}
                placeholder="Re-enter your password"
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                disabled={submitting}
              />
              {fieldErrors.confirmPassword && (
                <p className="field-error" role="alert">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary auth-submit"
            disabled={submitting}
          >
            {submitting
              ? 'Please wait...'
              : mode === 'register'
                ? 'Create account'
                : 'Log in'}
          </button>
        </form>
      </div>
    </div>
  );
}
