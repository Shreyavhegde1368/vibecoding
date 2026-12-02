import React, { useEffect, useState } from 'react';
import { api } from '../api/client.ts';
import type { AppRoute, AuthUser, RedemptionRecord } from '../shared/types.ts';
import { StatusLabel } from './TierBadge.tsx';

interface RedemptionsPageProps {
  user: AuthUser;
  onNavigate: (route: AppRoute) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  refreshTick: number;
}

export function RedemptionsPage({ user, onNavigate, onNotify, refreshTick }: RedemptionsPageProps) {
  const isAdmin = user.role === 'ADMIN';
  const [redemptions, setRedemptions] = useState<RedemptionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getRedemptions()
      .then((res) => setRedemptions(res.redemptions))
      .catch((err) => onNotify(err instanceof Error ? err.message : 'Failed to load redemptions', 'error'))
      .finally(() => setLoading(false));
  }, [refreshTick]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-bold text-slate-900">Reward Redemption Records</h3>
        {!isAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('rewards')}
            className="whitespace-nowrap rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            + Redeem New Reward
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
              <th className="py-2.5">ID</th>
              <th className="py-2.5">Customer</th>
              <th className="py-2.5">Reward</th>
              <th className="py-2.5 text-right">Points Used</th>
              <th className="py-2.5">Redemption Code</th>
              <th className="py-2.5">Status</th>
              <th className="py-2.5">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-500">
                  Loading redemptions...
                </td>
              </tr>
            ) : redemptions.length > 0 ? (
              redemptions.map((r) => (
                <tr key={r.redemption_id} className="hover:bg-slate-50">
                  <td className="py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                    #{r.redemption_id}
                  </td>
                  <td className="py-2.5 font-medium text-slate-900">
                    {r.customer_name || `Customer #${r.customer_id}`}
                  </td>
                  <td className="py-2.5 font-semibold text-slate-900">
                    {r.reward_name || `Reward #${r.reward_id}`}
                  </td>
                  <td className="py-2.5 text-right font-semibold text-amber-700 tabular-nums">
                    -{r.points_used} pts
                  </td>
                  <td className="py-2.5">
                    <code className="rounded bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-indigo-700">
                      {r.redemption_code}
                    </code>
                  </td>
                  <td className="py-2.5">
                    <StatusLabel status={r.redemption_status} />
                  </td>
                  <td className="py-2.5 text-xs text-slate-500 tabular-nums">
                    {new Date(r.redemption_date).toLocaleString()}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  No redemptions recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
