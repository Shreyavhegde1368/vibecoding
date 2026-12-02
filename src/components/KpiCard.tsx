import React from 'react';

interface KpiCardProps {
  label: string;
  value: string | number;
  subtitle: string;
  tone?: 'indigo' | 'emerald' | 'amber' | 'slate';
}

export function KpiCard({ label, value, subtitle, tone = 'slate' }: KpiCardProps) {
  const valueTone =
    tone === 'indigo'
      ? 'text-indigo-700'
      : tone === 'emerald'
      ? 'text-emerald-700'
      : tone === 'amber'
      ? 'text-amber-700'
      : 'text-slate-900';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`mt-1.5 text-2xl font-bold tabular-nums ${valueTone}`}>
        {value}
      </div>
      <div className="mt-1 text-xs text-slate-500">{subtitle}</div>
    </div>
  );
}
