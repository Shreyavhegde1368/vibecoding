import React, { useEffect, useMemo, useState } from 'react';
import type { ChartConfiguration } from 'chart.js';
import { api } from '../api/client.ts';
import type { ReportsData } from '../shared/types.ts';
import { ChartCanvas } from './ChartCanvas.tsx';
import { TierBadge } from './TierBadge.tsx';

interface ReportsPageProps {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  refreshTick: number;
}

export function ReportsPage({ onNotify, refreshTick }: ReportsPageProps) {
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getReports()
      .then((res) => setData(res))
      .catch((err) => onNotify(err instanceof Error ? err.message : 'Failed to load reports', 'error'))
      .finally(() => setLoading(false));
  }, [refreshTick]);

  const tierChartConfig = useMemo<ChartConfiguration | null>(() => {
    if (!data) return null;
    return {
      type: 'doughnut',
      data: {
        labels: data.tierDistribution.map((x) => x.tier),
        datasets: [
          {
            data: data.tierDistribution.map((x) => x.count),
            backgroundColor: ['#94a3b8', '#38bdf8', '#f59e0b', '#6366f1'],
          },
        ],
      },
      options: {
        responsive: true,
        plugins: { legend: { position: 'bottom' } },
      },
    };
  }, [data]);

  const redemptionChartConfig = useMemo<ChartConfiguration | null>(() => {
    if (!data) return null;
    return {
      type: 'line',
      data: {
        labels: data.monthlyRedemptions.map((x) => x.month),
        datasets: [
          {
            label: 'Points Redeemed',
            data: data.monthlyRedemptions.map((x) => x.points),
            borderColor: '#4f46e5',
            backgroundColor: 'rgba(79,70,229,0.12)',
            fill: true,
            tension: 0.3,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: { legend: { position: 'top' } },
      },
    };
  }, [data]);

  if (loading || !data) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-base font-bold text-slate-900">
            Loyalty Tier Distribution (GROUP BY)
          </h3>
          <div className="mx-auto max-w-xs">
            {tierChartConfig && (
              <ChartCanvas config={tierChartConfig} height={190} ariaLabel="Loyalty tier distribution chart" />
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-base font-bold text-slate-900">Monthly Redemption Trends</h3>
          {redemptionChartConfig && (
            <ChartCanvas config={redemptionChartConfig} height={170} ariaLabel="Monthly redemption trends chart" />
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-base font-bold text-slate-900">Top 10 Customers by Points</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="pb-2">Customer</th>
                  <th className="pb-2">Tier</th>
                  <th className="pb-2 text-right">Earned</th>
                  <th className="pb-2 text-right">Redeemed</th>
                  <th className="pb-2 text-right">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.topCustomers.map((c) => (
                  <tr key={c.customer_id} className="hover:bg-slate-50">
                    <td className="py-2 font-medium text-slate-900">{c.full_name}</td>
                    <td className="py-2">
                      <TierBadge tier={c.loyalty_tier} />
                    </td>
                    <td className="py-2 text-right tabular-nums">{c.total_points_earned}</td>
                    <td className="py-2 text-right tabular-nums">{c.total_points_redeemed}</td>
                    <td className="py-2 text-right font-bold text-indigo-600 tabular-nums">
                      {c.available_points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="mb-3 text-base font-bold text-slate-900">
              Most Redeemed Rewards (HAVING COUNT &ge; 1)
            </h3>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="pb-2">Reward</th>
                  <th className="pb-2">Category</th>
                  <th className="pb-2 text-right">Claims</th>
                  <th className="pb-2 text-right">Points Spent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.mostRedeemedRewards.map((r) => (
                  <tr key={r.reward_id} className="hover:bg-slate-50">
                    <td className="py-2 font-medium text-slate-900">{r.reward_name}</td>
                    <td className="py-2 text-slate-600">{r.reward_category}</td>
                    <td className="py-2 text-right font-bold tabular-nums">{r.times_redeemed}</td>
                    <td className="py-2 text-right tabular-nums">{r.total_points_redeemed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="mb-3 text-base font-bold text-slate-900">
              Customers With No Transactions (WHERE NOT EXISTS)
            </h3>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="pb-2">Customer</th>
                  <th className="pb-2">Email</th>
                  <th className="pb-2 text-right">Registered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.customersWithoutTransactions.length > 0 ? (
                  data.customersWithoutTransactions.map((c) => (
                    <tr key={c.customer_id} className="hover:bg-slate-50">
                      <td className="py-2 font-medium text-slate-900">{c.full_name}</td>
                      <td className="py-2 text-slate-600">{c.email}</td>
                      <td className="py-2 text-right tabular-nums">{c.registration_date}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="py-4 text-center text-slate-500">
                      All customers have recorded transactions.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </div>
  );
}
