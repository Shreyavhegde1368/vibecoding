import React, { useEffect, useState } from 'react';
import { api, setAuthToken } from '../api/client.ts';
import type { AuthUser } from '../shared/types.ts';

interface AuthViewProps {
  initialMode?: 'login' | 'register';
  onSuccess: (user: AuthUser) => void;
  onReplaySplash: () => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function AuthView({ initialMode = 'login', onSuccess, onReplaySplash, onNotify }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'setup'>(initialMode);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [setupName, setSetupName] = useState('System Administrator');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    let cancelled = false;
    api
      .getAuthStatus()
      .then((res) => {
        if (!cancelled) {
          setNeedsAdminSetup(res.needsAdminSetup);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.login(email, password);
      setAuthToken(res.token);
      onNotify(`Signed in as ${res.user.full_name}`, 'success');
      onSuccess(res.user);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Sign in failed', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.register({
        full_name: regName,
        email: regEmail,
        phone: regPhone || undefined,
        password: regPassword,
      });
      setAuthToken(res.token);
      onNotify('Registration complete! Welcome to SmartLoyalty.', 'success');
      onSuccess(res.user);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Registration failed', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleClaimAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (setupPassword !== setupConfirm) {
      onNotify('Passwords do not match.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await api.claimAdmin({
        full_name: setupName,
        email: setupEmail,
        password: setupPassword,
      });
      setAuthToken(res.token);
      setNeedsAdminSetup(false);
      onNotify('Administrator account configured and signed in.', 'success');
      onSuccess(res.user);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Admin setup failed', 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen hero-bg-mesh flex items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-5">
        <div className="text-center space-y-2">
          <button
            type="button"
            onClick={onReplaySplash}
            className="text-xs font-medium text-emerald-300 hover:text-emerald-200 underline underline-offset-4"
          >
            Replay Intro
          </button>
          <h1 className="text-2xl font-extrabold text-white sm:text-[26px] text-balance">
            Smart Loyalty <span className="text-emerald-400">Management System</span>
          </h1>
          <p className="font-mono text-xs text-indigo-200/90">
            Customer Retention · Tier Tracking &amp; Instant Rewards
          </p>
        </div>

        <div className="mx-auto max-w-md rounded-2xl border border-white/15 bg-white p-7 shadow-2xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              Member &amp; Staff Portal
            </span>
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`whitespace-nowrap rounded-md px-3 py-1 transition-colors ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`whitespace-nowrap rounded-md px-3 py-1 transition-colors ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register
              </button>
              {needsAdminSetup && (
                <button
                  type="button"
                  onClick={() => setMode('setup')}
                  className={`whitespace-nowrap rounded-md px-3 py-1 transition-colors ${
                    mode === 'setup' ? 'bg-white text-indigo-700 shadow-xs' : 'text-indigo-600 hover:text-indigo-800'
                  }`}
                >
                  Admin Setup
                </button>
              )}
            </div>
          </div>

          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Welcome back</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Sign in to access your Loyalty Wallet or Admin Console.
                </p>
              </div>
              <div>
                <label htmlFor="loginEmail" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  id="loginEmail"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label htmlFor="loginPassword" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <input
                  id="loginPassword"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
              >
                {loading ? 'Signing In...' : 'Sign In'}
              </button>

              {needsAdminSetup && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs text-indigo-900">
                  <span className="font-semibold">First-run setup:</span>{' '}
                  Administrator access has not been claimed yet.{' '}
                  <button
                    type="button"
                    onClick={() => setMode('setup')}
                    className="font-semibold underline hover:text-indigo-700"
                  >
                    Configure Admin Password
                  </button>
                </div>
              )}
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Create Member Account</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Starts at BRONZE tier with automated point tracking.
                </p>
              </div>
              <div>
                <label htmlFor="regName" className="mb-1 block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <input
                  id="regName"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Alex Morgan"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label htmlFor="regEmail" className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  id="regEmail"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="alex@example.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label htmlFor="regPhone" className="mb-1 block text-xs font-semibold text-slate-700">
                  Phone (Optional)
                </label>
                <input
                  id="regPhone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+1-555-0199"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label htmlFor="regPassword" className="mb-1 block text-xs font-semibold text-slate-700">
                  Password (min 8 characters)
                </label>
                <input
                  id="regPassword"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
              >
                {loading ? 'Creating Account...' : 'Register & Sign In'}
              </button>
            </form>
          )}

          {mode === 'setup' && needsAdminSetup && (
            <form onSubmit={handleClaimAdminSubmit} className="space-y-3.5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Claim Administrator Access</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  One-time setup to secure the Admin Console before public use.
                </p>
              </div>
              <div>
                <label htmlFor="setupName" className="mb-1 block text-xs font-semibold text-slate-700">
                  Administrator Name
                </label>
                <input
                  id="setupName"
                  type="text"
                  required
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label htmlFor="setupEmail" className="mb-1 block text-xs font-semibold text-slate-700">
                  Administrator Email
                </label>
                <input
                  id="setupEmail"
                  type="email"
                  required
                  placeholder="admin@yourdomain.com"
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label htmlFor="setupPassword" className="mb-1 block text-xs font-semibold text-slate-700">
                  Administrator Password (min 8 chars)
                </label>
                <input
                  id="setupPassword"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Choose a strong admin password"
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label htmlFor="setupConfirm" className="mb-1 block text-xs font-semibold text-slate-700">
                  Confirm Password
                </label>
                <input
                  id="setupConfirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Re-enter admin password"
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
              >
                {loading ? 'Securing Admin...' : 'Set Admin Password & Enter Console'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
