import React, { useState } from 'react';
import { api, setAuthToken } from '../api/client.ts';
import type { AuthUser } from '../shared/types.ts';

interface AuthViewProps {
  onSuccess: (user: AuthUser) => void;
  onReplaySplash: () => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function AuthView({ onSuccess, onReplaySplash, onNotify }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('admin@smartloyalty.io');
  const [password, setPassword] = useState('Password123!');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('Password123!');
  const [loading, setLoading] = useState(false);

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

  async function handleQuickLogin(demoEmail: string) {
    setEmail(demoEmail);
    setPassword('Password123!');
    setLoading(true);
    try {
      const res = await api.login(demoEmail, 'Password123!');
      setAuthToken(res.token);
      onNotify(`Signed in as ${res.user.full_name}`, 'success');
      onSuccess(res.user);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Quick sign in failed', 'error');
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
            SQLite Relational Engine · Triggers &amp; Atomic Redemptions
          </p>
        </div>

        <div className="mx-auto max-w-md rounded-2xl border border-white/15 bg-white p-7 shadow-2xl">
          <div className="mb-5 flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-medium text-slate-500">
              smart_loyalty.db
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
            </div>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Welcome back</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Sign in to the Admin Console or Customer Loyalty Wallet.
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

              <div className="border-t border-slate-100 pt-4">
                <p className="mb-2 text-xs font-medium text-slate-500">Quick One-Click Demo Accounts:</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickLogin('admin@smartloyalty.io')}
                    className="rounded-xl border border-slate-200 p-2.5 text-left hover:border-indigo-400 hover:bg-indigo-50/60 transition-colors"
                  >
                    <div className="text-xs font-bold text-indigo-700">Admin Role</div>
                    <div className="truncate text-[11px] text-slate-500">admin@smartloyalty.io</div>
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickLogin('aarav.sharma@example.com')}
                    className="rounded-xl border border-slate-200 p-2.5 text-left hover:border-emerald-400 hover:bg-emerald-50/60 transition-colors"
                  >
                    <div className="text-xs font-bold text-emerald-700">Customer (Platinum)</div>
                    <div className="truncate text-[11px] text-slate-500">aarav.sharma@example.com</div>
                  </button>
                </div>
              </div>
            </form>
          ) : (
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
                  placeholder="alex@example.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label htmlFor="regPhone" className="mb-1 block text-xs font-semibold text-slate-700">
                  Phone
                </label>
                <input
                  id="regPhone"
                  type="text"
                  placeholder="+1-555-0199"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label htmlFor="regPassword" className="mb-1 block text-xs font-semibold text-slate-700">
                  Password (min 8 chars)
                </label>
                <input
                  id="regPassword"
                  type="password"
                  required
                  minLength={8}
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
        </div>
      </div>
    </div>
  );
}
