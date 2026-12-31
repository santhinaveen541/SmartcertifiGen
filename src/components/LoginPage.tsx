import { useState } from 'react';
import { ArrowLeft, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import type { AdminUser, AuthStatus } from '../types';
import { api, setAuthToken } from '../api';

interface LoginPageProps {
  authStatus: AuthStatus;
  onAuthenticated: (user: AdminUser) => void;
  onBack: () => void;
}

export function LoginPage({ authStatus, onAuthenticated, onBack }: LoginPageProps) {
  const isSetup = authStatus.setupRequired;
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSetup) {
      if (fullName.trim().length < 2) {
        setError('Enter your full name.');
        return;
      }
      if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username.trim())) {
        setError('Username must be 3–40 characters (letters, numbers, dot, underscore, or dash).');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
        setError('Enter a valid email address.');
        return;
      }
      if (password.length < 8) {
        setError('Choose a password of at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.setupAdmin({
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to create administrator account.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!identifier.trim() || !password) {
      setError('Enter your username or email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.login({ identifier: identifier.trim(), password });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-6 w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-indigo-600 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to CertiGlass
        </button>
      </div>

      <div className="glass-strong w-full max-w-md rounded-3xl p-8 fade-slide-in">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/25">
            {isSetup ? <UserPlus className="h-6 w-6" aria-hidden="true" /> : <Lock className="h-6 w-6" aria-hidden="true" />}
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
            {isSetup ? 'Set Up Admin Account' : 'Administrator Sign In'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {isSetup
              ? 'Create your first administrator account to unlock the certificate studio. Passwords are encrypted securely on the server.'
              : 'Sign in with your administrator credentials to manage students, templates, and issued PDF certificates.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
          {isSetup ? (
            <>
              <div>
                <label htmlFor="setup-fullname" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <input
                  id="setup-fullname"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Dr. Elena Vance"
                  className="glass-input w-full rounded-xl px-4 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="setup-username" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Username
                  </label>
                  <input
                    id="setup-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    className="glass-input w-full rounded-xl px-4 py-2.5 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="setup-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Email Address
                  </label>
                  <input
                    id="setup-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@meridian.edu"
                    className="glass-input w-full rounded-xl px-4 py-2.5 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="setup-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password (minimum 8 characters)
                </label>
                <input
                  id="setup-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="glass-input w-full rounded-xl px-4 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="setup-confirm" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Confirm Password
                </label>
                <input
                  id="setup-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="glass-input w-full rounded-xl px-4 py-2.5 text-sm text-slate-900"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="login-identifier" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Username or Email
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin or admin@meridian.edu"
                  className="glass-input w-full rounded-xl px-4 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="glass-input w-full rounded-xl px-4 py-2.5 text-sm text-slate-900"
                />
              </div>
            </>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-2.5 text-xs font-medium text-rose-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-liquid-primary w-full rounded-xl py-3 text-sm font-semibold cursor-pointer"
          >
            {submitting
              ? isSetup
                ? 'Creating Account...'
                : 'Signing In...'
              : isSetup
                ? 'Create Account & Enter Studio'
                : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center gap-2 border-t border-slate-200/70 pt-5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>Salted scrypt hashing · Protected session tokens</span>
        </div>
      </div>
    </div>
  );
}
