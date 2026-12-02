import React, { useEffect, useState } from 'react';
import { api } from '../api/client.ts';
import { formatCurrency, nextTierHint } from '../shared/loyaltyRules.ts';
import type { AppRoute, CustomerDashboardData } from '../shared/types.ts';
import { KpiCard } from './KpiCard.tsx';
import { StatusLabel } from './TierBadge.tsx';

interface CustomerDashboardProps {
  onNavigate: (route: AppRoute) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  refreshTick: number;
}

export function CustomerDashboard({ onNavigate, onNotify, refreshTick }: CustomerDashboardProps) {
  const [data, setData] = useState<CustomerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadWallet() {
    setLoading(true);
    try {
      const res = await api.getCustomerDashboard();
      setData(res);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load wallet', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadWallet();
  }, [refreshTick]);

  async function handleFeedbackSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!comments.trim()) return;
    setSubmitting(true);
    try {
      await api.submitFeedback({ rating, comments });
      setComments('');
      onNotify('Thank you! Your feedback has been recorded.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to submit feedback', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkRead(id: number) {
    try {
      await api.markNotificationRead(id);
      setData((prev) =>
        prev
          ? {
              ...prev,
              notifications: prev.notifications.map((n) =>
                n.notification_id === id ? { ...n, status: 'READ' } : n
              ),
            }
          : prev
      );
    } catch {
      // Ignore silent read update failure
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ))}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        No customer profile linked to this account.
      </div>
    );
  }

  const { summary, notifications, transactions, redemptions } = data;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Available Balance"
          value={`${summary.available_points.toLocaleString()} pts`}
          subtitle="Ready to redeem now"
          tone="indigo"
        />
        <KpiCard
          label="Lifetime Earned"
          value={`${summary.total_points_earned.toLocaleString()} pts`}
          subtitle={`Across ${summary.purchase_count} purchases`}
          tone="emerald"
        />
        <KpiCard
          label="Total Redeemed"
          value={`${summary.total_points_redeemed.toLocaleString()} pts`}
          subtitle={`${summary.redemption_count} rewards claimed`}
          tone="amber"
        />
        <KpiCard
          label="Loyalty Tier"
          value={summary.loyalty_tier}
          subtitle={nextTierHint(summary.total_points_earned)}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">Recent Loyalty Activity &amp; Alerts</h3>
            <button
              type="button"
              onClick={() => onNavigate('rewards')}
              className="whitespace-nowrap text-xs font-semibold text-indigo-600 hover:underline"
            >
              Browse Rewards
            </button>
          </div>
          {notifications.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {notifications.map((n) => (
                <li key={n.notification_id} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <span className="text-slate-700">{n.message}</span>
                  {n.status === 'UNREAD' ? (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.notification_id)}
                      className="shrink-0 whitespace-nowrap rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      Mark read
                    </button>
                  ) : (
                    <span className="shrink-0 text-[11px] font-medium text-slate-400">READ</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">No notifications yet.</p>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-base font-bold text-slate-900">Submit Program Feedback</h3>
          <form onSubmit={handleFeedbackSubmit} className="space-y-3">
            <div>
              <label htmlFor="fbRating" className="mb-1 block text-xs font-semibold text-slate-600">
                Experience Rating (1–5)
              </label>
              <select
                id="fbRating"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value={5}>5 — Excellent</option>
                <option value={4}>4 — Great</option>
                <option value={3}>3 — Good</option>
                <option value={2}>2 — Fair</option>
                <option value={1}>1 — Needs Improvement</option>
              </select>
            </div>
            <div>
              <label htmlFor="fbComments" className="mb-1 block text-xs font-semibold text-slate-600">
                Comments
              </label>
              <textarea
                id="fbComments"
                rows={2}
                required
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Share your thoughts on rewards and points..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Sending...' : 'Send Feedback'}
            </button>
          </form>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-base font-bold text-slate-900">My Transaction History</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="pb-2">Date</th>
                  <th className="pb-2">Type</th>
                  <th className="pb-2 text-right">Amount</th>
                  <th className="pb-2 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.length > 0 ? (
                  transactions.slice(0, 8).map((t) => (
                    <tr key={t.transaction_id} className="hover:bg-slate-50">
                      <td className="py-2.5 text-slate-600 tabular-nums">
                        {new Date(t.transaction_date).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 text-xs text-slate-600">{t.transaction_type}</td>
                      <td className="py-2.5 text-right tabular-nums">{formatCurrency(t.amount)}</td>
                      <td className="py-2.5 text-right font-semibold text-emerald-700 tabular-nums">
                        +{t.points} pts
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      No transactions yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-base font-bold text-slate-900">My Redeemed Rewards</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="pb-2">Reward</th>
                  <th className="pb-2">Code</th>
                  <th className="pb-2 text-right">Points</th>
                  <th className="pb-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {redemptions.length > 0 ? (
                  redemptions.map((r) => (
                    <tr key={r.redemption_id} className="hover:bg-slate-50">
                      <td className="py-2.5 font-medium text-slate-900">
                        {r.reward_name || `Reward #${r.reward_id}`}
                      </td>
                      <td className="py-2.5">
                        <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                          {r.redemption_code}
                        </code>
                      </td>
                      <td className="py-2.5 text-right tabular-nums">{r.points_used} pts</td>
                      <td className="py-2.5 text-right">
                        <StatusLabel status={r.redemption_status} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      No rewards redeemed yet.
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
