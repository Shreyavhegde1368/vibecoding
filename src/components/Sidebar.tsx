import React from 'react';
import {
  BarChart3,
  CreditCard,
  Database,
  Gift,
  LayoutDashboard,
  Ticket,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { AppRoute, AuthUser } from '../shared/types.ts';

interface SidebarProps {
  user: AuthUser;
  activeRoute: AppRoute;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (route: AppRoute) => void;
  onSwitchRole: () => void;
  onLogout: () => void;
}

export function Sidebar({
  user,
  activeRoute,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onSwitchRole,
  onLogout,
}: SidebarProps) {
  const adminNav: Array<{ id: AppRoute; label: string; icon: React.ReactNode }> = [
    { id: 'admin_dashboard', label: 'Admin Dashboard', icon: <LayoutDashboard className="h-4 w-4 shrink-0" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="h-4 w-4 shrink-0" /> },
    { id: 'rewards', label: 'Rewards Catalog', icon: <Gift className="h-4 w-4 shrink-0" /> },
    { id: 'transactions', label: 'Purchases & Ledger', icon: <CreditCard className="h-4 w-4 shrink-0" /> },
    { id: 'redemptions', label: 'Redemptions', icon: <Ticket className="h-4 w-4 shrink-0" /> },
    { id: 'reports', label: 'SQL Reports & Charts', icon: <BarChart3 className="h-4 w-4 shrink-0" /> },
    { id: 'sql_console', label: 'Live SQL Audit Log', icon: <Database className="h-4 w-4 shrink-0" /> },
  ];

  const customerNav: Array<{ id: AppRoute; label: string; icon: React.ReactNode }> = [
    { id: 'customer_dashboard', label: 'My Loyalty Wallet', icon: <Wallet className="h-4 w-4 shrink-0" /> },
    { id: 'rewards', label: 'Browse & Redeem', icon: <Gift className="h-4 w-4 shrink-0" /> },
    { id: 'transactions', label: 'My Transactions', icon: <CreditCard className="h-4 w-4 shrink-0" /> },
    { id: 'redemptions', label: 'My Redemptions', icon: <Ticket className="h-4 w-4 shrink-0" /> },
    { id: 'sql_console', label: 'Live SQL Audit Log', icon: <Database className="h-4 w-4 shrink-0" /> },
  ];

  const items = user.role === 'ADMIN' ? adminNav : customerNav;

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed top-0 left-0 z-40 flex h-screen w-64 shrink-0 flex-col bg-slate-950 p-4 text-slate-200 transition-transform lg:sticky lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mb-5 flex items-center justify-between px-2 py-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              SL
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-tight">SmartLoyalty</div>
              <div className="font-mono text-[11px] text-indigo-300">SQLite + Express</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {items.map((item) => {
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-indigo-600/25 font-semibold text-white border border-indigo-400/35'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-4 space-y-3 border-t border-slate-800 pt-4">
          <div className="px-2">
            <div className="truncate text-sm font-semibold text-white">{user.full_name}</div>
            <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
              <span>{user.role}</span>
              {user.loyalty_tier && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-300">{user.loyalty_tier}</span>
                </>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSwitchRole}
              className="whitespace-nowrap rounded-lg bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
            >
              Switch Role
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="whitespace-nowrap rounded-lg bg-rose-500/15 px-2.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/25 transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
