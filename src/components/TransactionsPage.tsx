import React, { useEffect, useState } from 'react';
import { api } from '../api/client.ts';
import { calculatePoints, formatCurrency } from '../shared/loyaltyRules.ts';
import type { AuthUser, CustomerSummary, TransactionRecord } from '../shared/types.ts';

interface TransactionsPageProps {
  user: AuthUser;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  refreshTick: number;
  onDataMutated: () => void;
}

export function TransactionsPage({ user, onNotify, refreshTick, onDataMutated }: TransactionsPageProps) {
  const isAdmin = user.role === 'ADMIN';
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [txType, setTxType] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const [selectedCustId, setSelectedCustId] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadData() {
    setLoading(true);
    try {
      const [txRes, custRes] = await Promise.all([
        api.getTransactions(txType),
        isAdmin ? api.getCustomers('', 'ALL') : Promise.resolve(null),
      ]);
      setTransactions(txRes.transactions);
      if (custRes) {
        setCustomers(custRes.customers.filter((c) => c.user_status === 'ACTIVE'));
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load transactions', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [txType, refreshTick, isAdmin]);

  async function handleRecordPurchase(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.recordPurchase({
        customer_id: Number(selectedCustId),
        amount: Number(amount),
        description: description.trim(),
      });
      setSelectedCustId('');
      setAmount('');
      setDescription('');
      onNotify(
        `Purchase #${res.transaction_id} recorded! +${res.points_awarded} pts awarded (Tier: ${res.new_tier})`,
        'success'
      );
      onDataMutated();
      loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to record purchase', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  const previewPts = calculatePoints(Number(amount));

  return (
    <div className="space-y-6">
      {isAdmin && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">
              Record Customer Purchase (AddPurchaseAndPoints)
            </h3>
            <span className="font-mono text-xs text-indigo-700">
              Points = FLOOR(amount / 10){amount ? ` → +${previewPts} pts` : ''}
            </span>
          </div>
          <form onSubmit={handleRecordPurchase} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="pCustId" className="sr-only">
                Select Customer
              </label>
              <select
                id="pCustId"
                required
                value={selectedCustId}
                onChange={(e) => setSelectedCustId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="">Select Customer...</option>
                {customers.map((c) => (
                  <option key={c.customer_id} value={c.customer_id}>
                    {c.full_name} ({c.loyalty_tier})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pAmt" className="sr-only">
                Purchase Amount
              </label>
              <input
                id="pAmt"
                type="number"
                step="0.01"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Purchase Amount ($)"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="pDesc" className="sr-only">
                Description
              </label>
              <input
                id="pDesc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description (e.g., Retail order)"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="whitespace-nowrap rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Recording...' : 'Record & Award Points'}
            </button>
          </form>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-slate-900">Transaction History</h3>
          <div>
            <label htmlFor="txTypeFilter" className="sr-only">
              Filter by transaction type
            </label>
            <select
              id="txTypeFilter"
              value={txType}
              onChange={(e) => setTxType(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="ALL">All Types</option>
              <option value="PURCHASE">PURCHASE</option>
              <option value="BONUS">BONUS</option>
              <option value="ADJUSTMENT">ADJUSTMENT</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-2.5">ID</th>
                <th className="py-2.5">Customer</th>
                <th className="py-2.5">Type</th>
                <th className="py-2.5 text-right">Amount</th>
                <th className="py-2.5 text-right">Points</th>
                <th className="py-2.5">Date</th>
                <th className="py-2.5">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    Loading transactions...
                  </td>
                </tr>
              ) : transactions.length > 0 ? (
                transactions.map((t) => (
                  <tr key={t.transaction_id} className="hover:bg-slate-50">
                    <td className="py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                      #{t.transaction_id}
                    </td>
                    <td className="py-2.5 font-medium text-slate-900">
                      {t.customer_name || `Customer #${t.customer_id}`}
                    </td>
                    <td className="py-2.5 text-xs text-slate-600">{t.transaction_type}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatCurrency(t.amount)}</td>
                    <td className="py-2.5 text-right font-bold text-emerald-700 tabular-nums">
                      +{t.points} pts
                    </td>
                    <td className="py-2.5 text-xs text-slate-500 tabular-nums">
                      {new Date(t.transaction_date).toLocaleString()}
                    </td>
                    <td className="py-2.5 text-slate-600">{t.description}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No transactions match the selected filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
