import React, { useState } from 'react';

export default function AuthModal({
  isOpen,
  initialMode = 'login',
  onClose,
  onLogin,
  onRegister,
  onDemoLogin,
  demoMembers = [],
}) {
  const [mode, setMode] = useState(initialMode); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tagline, setTagline] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await onRegister({ name, email, password, tagline })
          : await onLogin({ email, password });

      if (!res.ok) {
        setError(res.error || 'Authentication failed.');
      } else {
        setPassword('');
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoClick(memberId) {
    setError('');
    setSubmitting(true);
    try {
      const res = await onDemoLogin(memberId);
      if (!res.ok) {
        setError(res.error || 'Demo sign-in failed.');
      } else {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
      <div className="modal-card" style={{ maxWidth: '480px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '12px',
          }}
        >
          <h2 id="auth-modal-title" style={{ margin: 0, fontSize: '1.3rem' }}>
            {mode === 'login' ? 'Sign In to SkillSwap' : 'Create SkillSwap Account'}
          </h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'login' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Login
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'register' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Register (10 Free Credits)
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px' }}>
          {mode === 'register' && (
            <div className="form-group">
              <label className="form-label" htmlFor="auth-name">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                className="input"
                placeholder="e.g., Maya Nair"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="auth-email">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              className="input"
              placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {mode === 'register' && (
            <div className="form-group">
              <label className="form-label" htmlFor="auth-tagline">
                Learning / Mentoring Focus (Optional)
              </label>
              <input
                id="auth-tagline"
                type="text"
                className="input"
                placeholder="e.g., Python & UI Design Student"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
            </div>
          )}

          {error && <div className="alert alert-error">{error}</div>}

          <button type="submit" className="btn btn-lime" disabled={submitting}>
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account & Get 10 Credits'}
          </button>
        </form>

        {demoMembers.length > 0 && (
          <div
            className="card-muted"
            style={{ marginTop: '16px', padding: '12px' }}
          >
            <div className="font-heading" style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: '8px' }}>
              Quick Demo Sign-In (Password: <code>demo123</code>)
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {demoMembers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={submitting}
                  onClick={() => handleDemoClick(m.id)}
                >
                  {m.name} ({m.balance} cr)
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
