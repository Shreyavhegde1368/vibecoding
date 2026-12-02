import React from 'react';
import type { LoyaltyTier, RewardStatus, UserStatus } from '../shared/types.ts';

export function TierBadge({ tier }: { tier: LoyaltyTier }) {
  const classes: Record<LoyaltyTier, string> = {
    BRONZE: 'bg-slate-100 text-slate-700 border-slate-200',
    SILVER: 'bg-sky-50 text-sky-800 border-sky-200',
    GOLD: 'bg-amber-50 text-amber-800 border-amber-200',
    PLATINUM: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  };

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${classes[tier]}`}>
      {tier}
    </span>
  );
}

export function StatusLabel({ status }: { status: UserStatus | RewardStatus | 'COMPLETED' | 'CANCELLED' }) {
  const isGood = status === 'ACTIVE' || status === 'COMPLETED';
  const isWarn = status === 'OUT_OF_STOCK';

  const classes = isGood
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : isWarn
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : 'bg-rose-50 text-rose-700 border-rose-200';

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${classes}`}>
      {status}
    </span>
  );
}
