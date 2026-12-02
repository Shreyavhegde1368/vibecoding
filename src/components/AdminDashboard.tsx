import React, { useEffect, useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import { api } from '../api/client.ts';
import { formatCurrency } from '../shared/loyaltyRules.ts';
import type { AdminOverviewData, AppRoute } from '../shared/types.ts';
import { ChartCanvas } from './ChartCanvas.tsx';
import { KpiCard } from './KpiCard.tsx';
import { StatusLabel, TierBadge } from './TierBadge.tsx';

interface AdminDashboardProps {
  onNavigate: (route: AppRoute) => void;
  refreshTick: number;
}

export function AdminDashboard({ onNavigate, refreshTick }: AdminDashboardProps) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminOverview()
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshTick]);

  const chartConfig = useMemo<ChartConfiguration | null>(() => {
    if (!data) return null;
    return {
      type: 'bar',
      data: {
        labels: data.monthlySummary.map((m) => m.month_year),
        datasets: [
          {
            label: 'Revenue ($)',
            data: data.monthlySummary.map((m) => m.revenue),
            backgroundColor: '#4f46e5',
            borderRadius: 6,
          },
          {
            label: 'Points Issued',
            data: data.monthlySummary.map((m) => m.points_issued),
            backgroundColor: '#10b981',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: { legend: { position: 'top' } },
      },
    };
  }, [data]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        {error || 'Unable to load dashboard data.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          label="Registered Customers"
          value={data.kpis.totalCustomers}
          subtitle="Active & enrolled members"
          tone="indigo"
        />
        <KpiCard
          label="Points Issued"
          value={`${data.kpis.totalPointsIssued.toLocaleString()} pts`}
          subtitle="Lifetime earned across tiers"
          tone="emerald"
        />
        <KpiCard
          label="Active Rewards"
          value={data.kpis.activeRewards}
          subtitle="Available in catalog"
        />
        <KpiCard
          label="Total Redemptions"
          value={data.kpis.totalRedemptions}
          subtitle="Completed reward claims"
          tone="amber"
        />
        <KpiCard
          label="Purchase Volume"
          value={formatCurrency(data.kpis.totalPurchaseVolume)}
          subtitle="Gross tracked spend"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">Monthly Revenue &amp; Points Issued</h3>
            <span className="font-mono text-xs text-slate-500">monthly_transaction_summary</span>
          </div>
          {chartConfig && <ChartCanvas config={chartConfig} height={150} ariaLabel="Monthly revenue and points chart" />}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">Top 5 Loyal Customers</h3>
            <span className="font-mono text-xs text-slate-500">customer_loyalty_summary</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="pb-2.5">Customer</th>
                  <th className="pb-2.5">Tier</th>
                  <th className="pb-2.5 text-right">Earned</th>
                  <th className="pb-2.5 text-right">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.topCustomers.map((c) => (
                  <tr key={c.customer_id} className="hover:bg-slate-50">
                    <td className="py-2.5">
                      <div className="font-semibold text-slate-900">{c.full_name}</div>
                      <div className="text-xs text-slate-500">{c.email}</div>
                    </td>
                    <td className="py-2.5">
                      <TierBadge tier={c.loyalty_tier} />
                    </td>
                    <td className="py-2.5 text-right font-medium tabular-nums">
                      {c.total_points_earned.toLocaleString()}
                    </td>
                    <td className="py-2.5 text-right font-bold text-indigo-600 tabular-nums">
                      {c.available_points.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">Recent Transactions</h3>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="whitespace-nowrap text-xs font-semibold text-indigo-600 hover:underline"
            >
              + Record Purchase
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="pb-2.5">Customer</th>
                  <th className="pb-2.5">Type</th>
                  <th className="pb-2.5 text-right">Amount</th>
                  <th className="pb-2.5 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentTransactions.map((t) => (
                  <tr key={t.transaction_id} className="hover:bg-slate-50">
                    <td className="py-2.5 font-medium text-slate-900">
                      {t.customer_name || `Customer #${t.customer_id}`}
                    </td>
                    <td className="py-2.5 text-xs text-slate-600">{t.transaction_type}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatCurrency(t.amount)}</td>
                    <td className="py-2.5 text-right font-semibold text-emerald-700 tabular-nums">
                      +{t.points} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">Reward Stock Alerts (&le; 5 units)</h3>
            <button
              type="button"
              onClick={() => onNavigate('rewards')}
              className="whitespace-nowrap text-xs font-semibold text-indigo-600 hover:underline"
            >
              Manage Inventory
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="pb-2.5">Reward</th>
                  <th className="pb-2.5">Category</th>
                  <th className="pb-2.5 text-right">Stock</th>
                  <th className="pb-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.lowStockRewards.length > 0 ? (
                  data.lowStockRewards.map((r) => (
                    <tr key={r.reward_id} className="hover:bg-slate-50">
                      <td className="py-2.5 font-medium text-slate-900">{r.reward_name}</td>
                      <td className="py-2.5 text-slate-600">{r.reward_category}</td>
                      <td
                        className={`py-2.5 text-right font-bold tabular-nums ${
                          r.stock_quantity === 0 ? 'text-rose-600' : 'text-amber-700'
                        }`}
                      >
                        {r.stock_quantity}
                      </td>
                      <td className="py-2.5 text-right">
                        <StatusLabel status={r.status} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-5 text-center text-slate-500">
                      All reward stocks are healthy.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
