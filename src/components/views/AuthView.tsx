import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { api } from '../../services/api.ts';
import { PasswordInput } from '../ui/PasswordInput.tsx';

interface AuthViewProps {
  onSuccess: () => void;
}

type AuthMode = 'login' | 'register' | 'forgot';
type ResetStep = 'request' | 'verify';

export function AuthView({ onSuccess }: AuthViewProps) {
  const { login, register, updateUser } = useAuth();

  const [tab, setTab] = useState<AuthMode>('login');
  const [resetStep, setResetStep] = useState<ResetStep>('request');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devCode, setDevCode] = useState('');
  const [notice, setNotice] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const switchMode = (next: AuthMode) => {
    setTab(next);
    setError('');
    setNotice('');
    if (next === 'forgot') {
      setResetStep('request');
      setResetCode('');
      setNewPassword('');
      setConfirmPassword('');
      setDevCode('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setNotice('');
    try {
      if (tab === 'login') {
        await login(email, password);
        onSuccess();
      } else if (tab === 'register') {
        if (password.length < 8) {
          setError('Password must be at least 8 characters long.');
          return;
        }
        await register(fullName, email, password);
        onSuccess();
      } else if (resetStep === 'request') {
        const res = await api.forgotPassword(email);
        setNotice(res.message);
        setDevCode(res.devCode || '');
        setResetStep('verify');
        setResendCooldown(60);
      } else {
        const cleanCode = resetCode.replace(/\s+/g, '');
        if (!/^\d{6}$/.test(cleanCode)) {
          setError('Please enter the 6-digit verification code.');
          return;
        }
        if (newPassword.length < 8) {
          setError('New password must be at least 8 characters long.');
          return;
        }
        if (newPassword !== confirmPassword) {
          setError('New passwords do not match.');
          return;
        }
        const res = await api.resetPassword(email, cleanCode, newPassword);
        updateUser(res.user, res.token);
        onSuccess();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0 || loading) return;
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const res = await api.forgotPassword(email);
      setNotice(res.message);
      setDevCode(res.devCode || '');
      setResendCooldown(60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend verification code.');
    } finally {
      setLoading(false);
    }
  };

  const heading =
    tab === 'login'
      ? 'Sign in to Companion'
      : tab === 'register'
      ? 'Create your account'
      : resetStep === 'request'
      ? 'Reset your password'
      : 'Enter verification code';

  const subtitle =
    tab === 'login'
      ? 'Access your reading library, PayPal unlocks, and account workspace.'
      : tab === 'register'
      ? 'Create a Reader account to bookmark essays, save searches, and unlock editions.'
      : resetStep === 'request'
      ? 'Enter your account email and we will send a 6-digit verification code.'
      : `Enter the 6-digit code for ${email.trim()} and choose a new password.`;

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="bento-tile p-7 sm:p-9">
        <span
          className="bento-pill"
          style={{ backgroundColor: 'var(--tint-rose-bg)', color: 'var(--tint-rose-fg)' }}
        >
          Companion Atelier
        </span>
        <h1
          className="mt-3 font-serif text-3xl font-bold tracking-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          {heading}
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
          {subtitle}
        </p>

        {tab !== 'forgot' ? (
          <div className="bento-well mt-6 flex items-center gap-1 rounded-full p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="flex-1 cursor-pointer rounded-full py-2 text-xs font-semibold transition-all"
              style={{
                backgroundColor: tab === 'login' ? 'var(--bg-surface)' : 'transparent',
                color: tab === 'login' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: tab === 'login' ? '0 2px 8px -4px rgba(0,0,0,0.18)' : 'none',
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className="flex-1 cursor-pointer rounded-full py-2 text-xs font-semibold transition-all"
              style={{
                backgroundColor: tab === 'register' ? 'var(--bg-surface)' : 'transparent',
                color: tab === 'register' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: tab === 'register' ? '0 2px 8px -4px rgba(0,0,0,0.18)' : 'none',
              }}
            >
              Create Account
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => switchMode('login')}
            className="mt-5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold transition-opacity hover:opacity-80"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </button>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {tab === 'register' && (
            <div>
              <label
                htmlFor="auth-full-name"
                className="block text-xs font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Full Name
              </label>
              <input
                id="auth-full-name"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="mt-1.5 w-full rounded-[5px] border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-brand)]"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          )}

          {(tab !== 'forgot' || resetStep === 'request') && (
            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-[5px] border px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-brand)]"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          )}

          {tab !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Password
                </label>
                {tab === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="cursor-pointer text-xs font-semibold transition-opacity hover:opacity-80"
                    style={{ color: 'var(--accent-brand)' }}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="mt-1.5">
                <PasswordInput
                  id="auth-password"
                  label="Password"
                  required
                  minLength={tab === 'register' ? 8 : 1}
                  autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={setPassword}
                  placeholder={tab === 'register' ? 'At least 8 characters' : 'Enter your password'}
                />
              </div>
            </div>
          )}

          {tab === 'forgot' && resetStep === 'verify' && (
            <>
              {notice && (
                <div
                  className="flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--status-success, #16a34a)' }} />
                  <span>{notice}</span>
                </div>
              )}

              {devCode && (
                <div
                  className="flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5"
                  style={{
                    backgroundColor: 'var(--tint-rose-bg)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--tint-rose-fg)',
                  }}
                >
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <KeyRound className="h-3.5 w-3.5 shrink-0" />
                    <span>Local dev code:</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setResetCode(devCode)}
                    className="cursor-pointer font-mono text-sm font-bold tracking-[0.2em] underline-offset-2 hover:underline"
                    title="Click to fill code"
                  >
                    {devCode}
                  </button>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="auth-reset-code"
                    className="block text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    6-Digit Verification Code
                  </label>
                  <button
                    type="button"
                    onClick={handleResendCode}
                    disabled={resendCooldown > 0 || loading}
                    className="cursor-pointer text-xs font-semibold transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ color: 'var(--accent-brand)' }}
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                  </button>
                </div>
                <input
                  id="auth-reset-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="mt-1.5 w-full rounded-[5px] border px-3.5 py-2.5 text-center font-mono text-base font-semibold tracking-[0.35em] outline-none focus:border-[var(--accent-brand)]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="auth-new-password"
                  className="block text-xs font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  New Password
                </label>
                <div className="mt-1.5">
                  <PasswordInput
                    id="auth-new-password"
                    label="New Password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={setNewPassword}
                    placeholder="At least 8 characters"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Confirm New Password
                </label>
                <div className="mt-1.5">
                  <PasswordInput
                    id="auth-confirm-password"
                    label="Confirm New Password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    placeholder="Re-enter your new password"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setResetStep('request');
                  setError('');
                  setNotice('');
                  setDevCode('');
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium hover:underline"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Mail className="h-3.5 w-3.5" />
                Use a different email address
              </button>
            </>
          )}

          {error && (
            <p className="text-xs font-medium" style={{ color: 'var(--status-error)' }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-md px-4 py-3 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-ink)', color: 'var(--text-inverse)' }}
          >
            {loading
              ? 'Please wait…'
              : tab === 'login'
              ? 'Sign In'
              : tab === 'register'
              ? 'Create Reader Account'
              : resetStep === 'request'
              ? 'Send Verification Code'
              : 'Change Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
