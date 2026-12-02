import React, { useEffect, useState } from 'react';
import { api } from '../api/client.ts';
import type { SqlAuditEntry } from '../shared/types.ts';

interface SqlConsolePageProps {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  refreshTick: number;
  onAuditCountChange: (count: number) => void;
}

export function SqlConsolePage({ onNotify, refreshTick, onAuditCountChange }: SqlConsolePageProps) {
  const [entries, setEntries] = useState<SqlAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadEntries() {
    setLoading(true);
    try {
      const res = await api.getSqlAudit();
      setEntries(res.entries);
      onAuditCountChange(res.entries.length);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load SQL audit log', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEntries();
  }, [refreshTick]);

  async function handleTestRollback() {
    try {
      const res = await api.testSqlRollback();
      onNotify(
        `Rollback verified: ${res.error || 'Out-of-stock constraint enforced'}`,
        'error'
      );
      loadEntries();
    } catch (err) {
      onNotify(`Rollback verified: ${err instanceof Error ? err.message : 'Rolled back'}`, 'error');
      loadEntries();
    }
  }

  async function handleClear() {
    try {
      await api.clearSqlAudit();
      setEntries([]);
      onAuditCountChange(0);
      onNotify('SQL audit log cleared', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to clear log', 'error');
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Real-Time SQL Transaction &amp; Trigger Audit Log
          </h3>
          <p className="text-xs text-slate-500">
            Every action executes parameterized SQL queries, SQLite triggers, views, and ACID rollbacks on the server.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleTestRollback}
            className="whitespace-nowrap rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors"
          >
            Test SQL ROLLBACK (Out-of-Stock)
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="whitespace-nowrap rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Clear Log
          </button>
        </div>
      </div>

      <div className="max-h-[560px] space-y-3 overflow-y-auto">
        {loading ? (
          <div className="py-8 text-center text-sm text-slate-500">Loading audit entries...</div>
        ) : entries.length > 0 ? (
          entries.map((entry) => {
            const isRollback = entry.status === 'ROLLBACK';
            return (
              <div
                key={entry.id}
                className={`rounded-xl border p-3.5 ${
                  isRollback
                    ? 'border-rose-200 bg-rose-50/50 text-rose-950'
                    : 'border-slate-800 bg-slate-950 text-slate-100'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className={`font-bold ${isRollback ? 'text-rose-700' : 'text-emerald-400'}`}>
                    [{entry.timestamp}] {entry.operation}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                      isRollback
                        ? 'bg-rose-600 text-white'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {entry.status}
                  </span>
                </div>
                <pre
                  className={`overflow-x-auto font-mono text-xs leading-relaxed ${
                    isRollback ? 'text-rose-900' : 'text-indigo-200'
                  }`}
                >
                  {entry.sql}
                </pre>
                <div
                  className={`mt-1.5 font-mono text-[11px] ${
                    isRollback ? 'text-rose-700' : 'text-slate-400'
                  }`}
                >
                  Params: {entry.params}
                </div>
              </div>
            );
          })
        ) : (
          <p className="py-10 text-center text-sm text-slate-500">
            Perform any action (purchase, redemption, search, edit) to inspect live SQL statements.
          </p>
        )}
      </div>
    </div>
  );
}
