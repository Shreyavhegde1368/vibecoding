import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.ts';
import type { AuthUser, Reward, RewardStatus } from '../shared/types.ts';
import { Modal } from './Modal.tsx';
import { StatusLabel } from './TierBadge.tsx';

interface RewardsPageProps {
  user: AuthUser;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  refreshTick: number;
  onDataMutated: () => void;
}

export function RewardsPage({ user, onNotify, refreshTick, onDataMutated }: RewardsPageProps) {
  const isAdmin = user.role === 'ADMIN';
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [allCategories, setAllCategories] = useState<string[]>([]);
  const [availablePoints, setAvailablePoints] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reward | null>(null);
  const [rwName, setRwName] = useState('');
  const [rwDesc, setRwDesc] = useState('');
  const [rwPoints, setRwPoints] = useState(200);
  const [rwStock, setRwStock] = useState(20);
  const [rwCategory, setRwCategory] = useState('Vouchers');
  const [rwStatus, setRwStatus] = useState<RewardStatus>('ACTIVE');

  async function loadData() {
    setLoading(true);
    try {
      const [rwRes, dashRes] = await Promise.all([
        api.getRewards(search, category),
        !isAdmin && user.customer_id ? api.getCustomerDashboard() : Promise.resolve(null),
      ]);
      setRewards(rwRes.rewards);
      if (category === 'ALL' && !search) {
        setAllCategories(Array.from(new Set(rwRes.rewards.map((r) => r.reward_category))));
      }
      if (dashRes) {
        setAvailablePoints(dashRes.summary.available_points);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load rewards', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [search, category, refreshTick, isAdmin]);

  const categoryOptions = useMemo(() => ['ALL', ...allCategories], [allCategories]);

  function openForm(rw: Reward | null) {
    setEditing(rw);
    setRwName(rw ? rw.reward_name : '');
    setRwDesc(rw ? rw.description : '');
    setRwPoints(rw ? rw.points_required : 200);
    setRwStock(rw ? rw.stock_quantity : 20);
    setRwCategory(rw ? rw.reward_category : 'Vouchers');
    setRwStatus(rw ? rw.status : 'ACTIVE');
    setModalOpen(true);
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        reward_name: rwName.trim(),
        description: rwDesc.trim(),
        points_required: Number(rwPoints),
        stock_quantity: Number(rwStock),
        reward_category: rwCategory.trim(),
        status: rwStatus,
      };
      if (editing) {
        await api.updateReward(editing.reward_id, payload);
        onNotify('Reward updated', 'success');
      } else {
        await api.createReward(payload);
        onNotify('Reward added to catalog', 'success');
      }
      setModalOpen(false);
      onDataMutated();
      loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save reward', 'error');
    }
  }

  async function handleRedeem(rw: Reward) {
    try {
      const res = await api.redeemReward(rw.reward_id);
      onNotify(`Redeemed "${res.reward_name}"! Code: ${res.redemption_code}`, 'success');
      onDataMutated();
      loadData();
    } catch (err) {
      onNotify(
        `${err instanceof Error ? err.message : 'Redemption failed'} (Transaction Rolled Back)`,
        'error'
      );
      onDataMutated();
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="rewardSearch" className="sr-only">
            Search rewards
          </label>
          <input
            id="rewardSearch"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search rewards..."
            className="w-56 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-600 focus:outline-none"
          />
          <label htmlFor="rewardCategoryFilter" className="sr-only">
            Filter by category
          </label>
          <select
            id="rewardCategoryFilter"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          >
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'ALL' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>

        {isAdmin ? (
          <button
            type="button"
            onClick={() => openForm(null)}
            className="whitespace-nowrap shrink-0 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            + Add Reward
          </button>
        ) : (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-800 tabular-nums">
            Your Balance: {(availablePoints ?? 0).toLocaleString()} pts
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
          ))}
        </div>
      ) : rewards.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rewards.map((rw) => {
            const outOfStock = rw.stock_quantity <= 0 || rw.status !== 'ACTIVE';
            const canAfford = availablePoints === null ? true : availablePoints >= rw.points_required;

            return (
              <div
                key={rw.reward_id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/40 p-4 hover:bg-white transition-colors"
              >
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{rw.reward_category}</span>
                    <StatusLabel status={rw.status} />
                  </div>
                  <h4 className="text-base font-bold text-slate-900">{rw.reward_name}</h4>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{rw.description}</p>
                </div>

                <div className="mt-4 space-y-3 border-t border-slate-200 pt-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-indigo-700 tabular-nums">{rw.points_required} pts</span>
                    <span className="text-xs text-slate-600 tabular-nums">
                      Stock: <strong className="text-slate-900">{rw.stock_quantity}</strong>
                    </span>
                  </div>

                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => openForm(rw)}
                      aria-label={`Edit ${rw.reward_name}`}
                      className="w-full rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                    >
                      Edit Reward &amp; Stock
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => handleRedeem(rw)}
                      aria-label={`Redeem ${rw.reward_name}`}
                      className={`w-full rounded-xl py-2 text-xs font-semibold transition-colors ${
                        outOfStock
                          ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                          : canAfford
                          ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                          : 'bg-amber-600 text-white hover:bg-amber-700'
                      }`}
                    >
                      {outOfStock
                        ? 'Unavailable'
                        : canAfford
                        ? 'Redeem Reward'
                        : 'Attempt Redeem (Insufficient Pts)'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-10 text-center text-sm text-slate-500">
          No rewards found for the current filters.
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? `Edit Reward #${editing.reward_id}` : 'Add New Reward'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleFormSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="fRwName" className="mb-1 block text-xs font-semibold text-slate-600">
              Reward Name
            </label>
            <input
              id="fRwName"
              required
              value={rwName}
              onChange={(e) => setRwName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="fRwDesc" className="mb-1 block text-xs font-semibold text-slate-600">
              Description
            </label>
            <textarea
              id="fRwDesc"
              rows={2}
              value={rwDesc}
              onChange={(e) => setRwDesc(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="fRwPts" className="mb-1 block text-xs font-semibold text-slate-600">
                Points Required
              </label>
              <input
                id="fRwPts"
                type="number"
                min={1}
                required
                value={rwPoints}
                onChange={(e) => setRwPoints(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="fRwStock" className="mb-1 block text-xs font-semibold text-slate-600">
                Stock Quantity
              </label>
              <input
                id="fRwStock"
                type="number"
                min={0}
                required
                value={rwStock}
                onChange={(e) => setRwStock(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="fRwCat" className="mb-1 block text-xs font-semibold text-slate-600">
                Category
              </label>
              <input
                id="fRwCat"
                required
                value={rwCategory}
                onChange={(e) => setRwCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="fRwStatus" className="mb-1 block text-xs font-semibold text-slate-600">
                Status
              </label>
              <select
                id="fRwStatus"
                value={rwStatus}
                onChange={(e) => setRwStatus(e.target.value as RewardStatus)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
                <option value="OUT_OF_STOCK">OUT_OF_STOCK</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {editing ? 'Update Reward' : 'Create Reward'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
