import React, { useCallback, useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { api, setAuthToken } from './api/client.ts';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AuthView } from './components/AuthView.tsx';
import { CustomerDashboard } from './components/CustomerDashboard.tsx';
import { CustomersPage } from './components/CustomersPage.tsx';
import { RedemptionsPage } from './components/RedemptionsPage.tsx';
import { ReportsPage } from './components/ReportsPage.tsx';
import { RewardsPage } from './components/RewardsPage.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { SqlConsolePage } from './components/SqlConsolePage.tsx';
import { ToastContainer, type ToastMessage } from './components/ToastContainer.tsx';
import { TransactionsPage } from './components/TransactionsPage.tsx';
import { WelcomeSplash } from './components/WelcomeSplash.tsx';
import type { AppRoute, AuthUser } from './shared/types.ts';

const PAGE_META: Record<AppRoute, { title: string; subtitle: string }> = {
  admin_dashboard: {
    title: 'Admin Overview',
    subtitle: 'KPIs, monthly sales, top loyal members & stock alerts',
  },
  customer_dashboard: {
    title: 'My Loyalty Wallet',
    subtitle: 'Track your tier, available points, activity & feedback',
  },
  customers: {
    title: 'Customer Management',
    subtitle: 'Add, update, search, filter by tier & inspect customer history',
  },
  rewards: {
    title: 'Rewards Catalog',
    subtitle: 'Manage reward inventory or redeem points for instant codes',
  },
  transactions: {
    title: 'Transactions & Purchases',
    subtitle: 'Record purchases with automated FLOOR(amount / 10) allocation',
  },
  redemptions: {
    title: 'Reward Redemptions',
    subtitle: 'Verified redemption codes and point deductions',
  },
  reports: {
    title: 'SQL Reports & Analytics',
    subtitle: 'Aggregations, views, subqueries & cohort insights',
  },
  sql_console: {
    title: 'Live SQL Execution & Schema Inspector',
    subtitle: 'Inspect every parameterized query, trigger, transaction & rollback',
  },
};

export function App() {
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') !== '1';
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [route, setRoute] = useState<AppRoute>('admin_dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [sqlLogCount, setSqlLogCount] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshAuditCount = useCallback(() => {
    if (!user) return;
    api
      .getSqlAudit()
      .then((res) => setSqlLogCount(res.entries.length))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    refreshAuditCount();
  }, [user, route, refreshTick, refreshAuditCount]);

  function handleAuthenticated(authUser: AuthUser) {
    setUser(authUser);
    setRoute(authUser.role === 'ADMIN' ? 'admin_dashboard' : 'customer_dashboard');
    setShowSplash(false);
  }

  async function handleQuickAdminFromSplash() {
    try {
      const res = await api.login('admin@smartloyalty.io', 'Password123!');
      setAuthToken(res.token);
      handleAuthenticated(res.user);
      notify(`Signed in as ${res.user.full_name}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to launch demo', 'error');
      setShowSplash(false);
    }
  }

  async function handleSwitchRole() {
    if (!user) return;
    const targetEmail = user.role === 'ADMIN' ? 'aarav.sharma@example.com' : 'admin@smartloyalty.io';
    try {
      const res = await api.login(targetEmail, 'Password123!');
      setAuthToken(res.token);
      handleAuthenticated(res.user);
      notify(
        res.user.role === 'ADMIN'
          ? 'Switched to Admin Console'
          : `Switched to Customer view (${res.user.full_name})`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to switch role', 'error');
    }
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setSqlLogCount(0);
  }

  async function handleResetDb() {
    try {
      await api.resetDatabase();
      setRefreshTick((n) => n + 1);
      notify('Database reset to initial sample dataset', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Database reset failed', 'error');
    }
  }

  function handleDataMutated() {
    setRefreshTick((n) => n + 1);
  }

  const meta = PAGE_META[route];

  return (
    <>
      {showSplash && (
        <WelcomeSplash
          onDismiss={() => setShowSplash(false)}
          onQuickAdmin={handleQuickAdminFromSplash}
        />
      )}

      {!user ? (
        <AuthView
          onSuccess={handleAuthenticated}
          onReplaySplash={() => setShowSplash(true)}
          onNotify={notify}
        />
      ) : (
        <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
          <Sidebar
            user={user}
            activeRoute={route}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            onNavigate={setRoute}
            onSwitchRole={handleSwitchRole}
            onLogout={handleLogout}
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                  className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-bold text-slate-900 sm:text-xl">
                    {meta.title}
                  </h1>
                  <p className="hidden truncate text-xs text-slate-500 sm:block">{meta.subtitle}</p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRoute('sql_console')}
                  className="whitespace-nowrap rounded-xl bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors tabular-nums"
                >
                  SQL Audit ({sqlLogCount})
                </button>
                {user.role === 'ADMIN' && (
                  <button
                    type="button"
                    onClick={handleResetDb}
                    className="whitespace-nowrap rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    Reset DB
                  </button>
                )}
              </div>
            </header>

            <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
              {route === 'admin_dashboard' && user.role === 'ADMIN' && (
                <AdminDashboard onNavigate={setRoute} refreshTick={refreshTick} />
              )}
              {route === 'customer_dashboard' && user.role === 'CUSTOMER' && (
                <CustomerDashboard
                  onNavigate={setRoute}
                  onNotify={notify}
                  refreshTick={refreshTick}
                />
              )}
              {route === 'customers' && user.role === 'ADMIN' && (
                <CustomersPage
                  onNotify={notify}
                  refreshTick={refreshTick}
                  onDataMutated={handleDataMutated}
                />
              )}
              {route === 'rewards' && (
                <RewardsPage
                  user={user}
                  onNotify={notify}
                  refreshTick={refreshTick}
                  onDataMutated={handleDataMutated}
                />
              )}
              {route === 'transactions' && (
                <TransactionsPage
                  user={user}
                  onNotify={notify}
                  refreshTick={refreshTick}
                  onDataMutated={handleDataMutated}
                />
              )}
              {route === 'redemptions' && (
                <RedemptionsPage
                  user={user}
                  onNavigate={setRoute}
                  onNotify={notify}
                  refreshTick={refreshTick}
                />
              )}
              {route === 'reports' && user.role === 'ADMIN' && (
                <ReportsPage onNotify={notify} refreshTick={refreshTick} />
              )}
              {route === 'sql_console' && (
                <SqlConsolePage
                  onNotify={notify}
                  refreshTick={refreshTick}
                  onAuditCountChange={setSqlLogCount}
                />
              )}
            </main>
          </div>
        </div>
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}

export default App;
