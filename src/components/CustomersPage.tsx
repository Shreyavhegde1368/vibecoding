import React, { useEffect, useState } from 'react';
import { api } from '../api/client.ts';
import { formatCurrency } from '../shared/loyaltyRules.ts';
import type {
  CustomerSummary,
  LoyaltyTier,
  RedemptionRecord,
  TransactionRecord,
  UserStatus,
} from '../shared/types.ts';
import { Modal } from './Modal.tsx';
import { StatusLabel, TierBadge } from './TierBadge.tsx';

interface CustomersPageProps {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  refreshTick: number;
  onDataMutated: () => void;
}

export function CustomersPage({ onNotify, refreshTick, onDataMutated }: CustomersPageProps) {
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CustomerSummary | null>(null);
  const [historyTarget, setHistoryTarget] = useState<{
    summary: CustomerSummary;
    transactions: TransactionRecord[];
    redemptions: RedemptionRecord[];
  } | null>(null);

  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formTier, setFormTier] = useState<LoyaltyTier>('BRONZE');
  const [formStatus, setFormStatus] = useState<UserStatus>('ACTIVE');

  async function loadCustomers(q = search, t = tierFilter) {
    setLoading(true);
    try {
      const res = await api.getCustomers(q, t);
      setCustomers(res.customers);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load customers', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers(search, tierFilter);
  }, [search, tierFilter, refreshTick]);

  function openAdd() {
    setFormName('');
    setFormEmail('');
    setFormPhone('');
    setFormPassword('');
    setFormTier('BRONZE');
    setAddOpen(true);
  }

  function openEdit(c: CustomerSummary) {
    setEditTarget(c);
    setFormName(c.full_name);
    setFormPhone(c.phone || '');
    setFormTier(c.loyalty_tier);
    setFormStatus(c.user_status);
  }

  async function openHistory(c: CustomerSummary) {
    try {
      const hist = await api.getCustomerHistory(c.customer_id);
      setHistoryTarget(hist);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to fetch customer history', 'error');
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.createCustomer({
        full_name: formName.trim(),
        email: formEmail.trim(),
        phone: formPhone.trim() || null,
        loyalty_tier: formTier,
        password: formPassword,
      });
      setAddOpen(false);
      onNotify('Customer created successfully', 'success');
      onDataMutated();
      loadCustomers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Create failed', 'error');
    }
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    try {
      await api.updateCustomer(editTarget.customer_id, {
        full_name: formName.trim(),
        phone: formPhone.trim() || null,
        loyalty_tier: formTier,
        status: formStatus,
      });
      setEditTarget(null);
      onNotify('Customer updated', 'success');
      onDataMutated();
      loadCustomers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  }

  async function handleDelete(c: CustomerSummary) {
    try {
      const res = await api.deleteCustomer(c.customer_id);
      onNotify(
        res.mode === 'DEACTIVATED'
          ? `${c.full_name} has historical transactions; status set to INACTIVE.`
          : `${c.full_name} removed.`,
        'success'
      );
      onDataMutated();
      loadCustomers();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="custSearch" className="sr-only">
            Search customers
          </label>
          <input
            id="custSearch"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email..."
            className="w-60 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-600 focus:outline-none"
          />
          <label htmlFor="custTierFilter" className="sr-only">
            Filter by tier
          </label>
          <select
            id="custTierFilter"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          >
            <option value="ALL">All Tiers</option>
            <option value="BRONZE">BRONZE</option>
            <option value="SILVER">SILVER</option>
            <option value="GOLD">GOLD</option>
            <option value="PLATINUM">PLATINUM</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="whitespace-nowrap shrink-0 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
        >
          + Add Customer
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
              <th className="py-3">ID</th>
              <th className="py-3">Customer</th>
              <th className="py-3">Tier</th>
              <th className="py-3 text-right">Earned</th>
              <th className="py-3 text-right">Available</th>
              <th className="py-3 text-right">Spend</th>
              <th className="py-3">Status</th>
              <th className="py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-6 text-center text-slate-500">
                  Loading customers...
                </td>
              </tr>
            ) : customers.length > 0 ? (
              customers.map((c) => (
                <tr key={c.customer_id} className="hover:bg-slate-50">
                  <td className="py-3 font-mono text-xs text-slate-500 tabular-nums">#{c.customer_id}</td>
                  <td className="py-3">
                    <div className="font-semibold text-slate-900">{c.full_name}</div>
                    <div className="text-xs text-slate-500">{c.email}</div>
                  </td>
                  <td className="py-3">
                    <TierBadge tier={c.loyalty_tier} />
                  </td>
                  <td className="py-3 text-right tabular-nums">{c.total_points_earned.toLocaleString()}</td>
                  <td className="py-3 text-right font-bold text-indigo-600 tabular-nums">
                    {c.available_points.toLocaleString()}
                  </td>
                  <td className="py-3 text-right tabular-nums">{formatCurrency(c.total_spend)}</td>
                  <td className="py-3">
                    <StatusLabel status={c.user_status} />
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openHistory(c)}
                        aria-label={`History for ${c.full_name}`}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                      >
                        History
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        aria-label={`Edit ${c.full_name}`}
                        className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        aria-label={`Delete ${c.full_name}`}
                        className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">
                  No customers match your filter criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={addOpen} title="Add New Customer" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label htmlFor="mcName" className="mb-1 block text-xs font-semibold text-slate-600">
              Full Name
            </label>
            <input
              id="mcName"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="mcEmail" className="mb-1 block text-xs font-semibold text-slate-600">
              Email
            </label>
            <input
              id="mcEmail"
              type="email"
              required
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="mcPhone" className="mb-1 block text-xs font-semibold text-slate-600">
              Phone
            </label>
            <input
              id="mcPhone"
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="mcTier" className="mb-1 block text-xs font-semibold text-slate-600">
              Initial Tier
            </label>
            <select
              id="mcTier"
              value={formTier}
              onChange={(e) => setFormTier(e.target.value as LoyaltyTier)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="BRONZE">BRONZE</option>
              <option value="SILVER">SILVER</option>
              <option value="GOLD">GOLD</option>
              <option value="PLATINUM">PLATINUM</option>
            </select>
          </div>
          <div>
            <label htmlFor="mcPassword" className="mb-1 block text-xs font-semibold text-slate-600">
              Initial Password (min 8 chars)
            </label>
            <input
              id="mcPassword"
              type="password"
              required
              minLength={8}
              value={formPassword}
              onChange={(e) => setFormPassword(e.target.value)}
              placeholder="Set initial member password"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Create Customer
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(editTarget)}
        title={editTarget ? `Edit Customer #${editTarget.customer_id}` : 'Edit Customer'}
        onClose={() => setEditTarget(null)}
      >
        <form onSubmit={handleUpdate} className="space-y-3.5">
          <div>
            <label htmlFor="ecName" className="mb-1 block text-xs font-semibold text-slate-600">
              Full Name
            </label>
            <input
              id="ecName"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="ecPhone" className="mb-1 block text-xs font-semibold text-slate-600">
              Phone
            </label>
            <input
              id="ecPhone"
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="ecTier" className="mb-1 block text-xs font-semibold text-slate-600">
              Loyalty Tier
            </label>
            <select
              id="ecTier"
              value={formTier}
              onChange={(e) => setFormTier(e.target.value as LoyaltyTier)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="BRONZE">BRONZE</option>
              <option value="SILVER">SILVER</option>
              <option value="GOLD">GOLD</option>
              <option value="PLATINUM">PLATINUM</option>
            </select>
          </div>
          <div>
            <label htmlFor="ecStatus" className="mb-1 block text-xs font-semibold text-slate-600">
              Account Status
            </label>
            <select
              id="ecStatus"
              value={formStatus}
              onChange={(e) => setFormStatus(e.target.value as UserStatus)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Save Changes
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(historyTarget)}
        title={historyTarget ? `${historyTarget.summary.full_name} — Loyalty History` : 'History'}
        onClose={() => setHistoryTarget(null)}
      >
        {historyTarget && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div>
                <div className="text-xs text-slate-500">Tier</div>
                <div className="mt-0.5 font-bold">{historyTarget.summary.loyalty_tier}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Available</div>
                <div className="mt-0.5 font-bold text-indigo-600 tabular-nums">
                  {historyTarget.summary.available_points} pts
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Total Spend</div>
                <div className="mt-0.5 font-bold tabular-nums">
                  {formatCurrency(historyTarget.summary.total_spend)}
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-1.5 text-xs font-semibold text-slate-500">
                Transactions ({historyTarget.transactions.length})
              </h4>
              <div className="max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 px-3">
                {historyTarget.transactions.length > 0 ? (
                  historyTarget.transactions.map((t) => (
                    <div key={t.transaction_id} className="flex justify-between py-2">
                      <span>
                        {t.description} ({t.transaction_type})
                      </span>
                      <span className="font-semibold text-emerald-700 tabular-nums">+{t.points} pts</span>
                    </div>
                  ))
                ) : (
                  <div className="py-4 text-center text-slate-400">No transactions</div>
                )}
              </div>
            </div>

            <div>
              <h4 className="mb-1.5 text-xs font-semibold text-slate-500">
                Redemptions ({historyTarget.redemptions.length})
              </h4>
              <div className="max-h-32 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 px-3">
                {historyTarget.redemptions.length > 0 ? (
                  historyTarget.redemptions.map((r) => (
                    <div key={r.redemption_id} className="flex justify-between py-2">
                      <code className="font-mono text-xs">{r.redemption_code}</code>
                      <span className="tabular-nums">-{r.points_used} pts</span>
                    </div>
                  ))
                ) : (
                  <div className="py-4 text-center text-slate-400">No redemptions</div>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
