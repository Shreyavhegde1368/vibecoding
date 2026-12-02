import type { LoyaltyTier, RewardStatus } from './types.ts';

export function calculatePoints(amount: number): number {
  const val = Number(amount);
  if (!Number.isFinite(val) || val <= 0) return 0;
  return Math.floor(val / 10);
}

export function getCustomerTier(totalPointsEarned: number): LoyaltyTier {
  const pts = Number(totalPointsEarned);
  if (!Number.isFinite(pts) || pts < 500) return 'BRONZE';
  if (pts < 1500) return 'SILVER';
  if (pts < 3500) return 'GOLD';
  return 'PLATINUM';
}

export function nextTierHint(totalPointsEarned: number): string {
  const pts = Number(totalPointsEarned || 0);
  if (pts < 500) return `${500 - pts} pts to SILVER`;
  if (pts < 1500) return `${1500 - pts} pts to GOLD`;
  if (pts < 3500) return `${3500 - pts} pts to PLATINUM`;
  return 'Top VIP tier unlocked';
}

export function formatCurrency(val: number): string {
  const num = Number(val || 0);
  return '$' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function validatePurchaseInput(customerId: number, amount: number): string | null {
  if (!Number.isInteger(customerId) || customerId <= 0) {
    return 'Please select a valid customer.';
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Purchase amount must be greater than zero.';
  }
  if (amount > 1000000) {
    return 'Purchase amount exceeds single-transaction limit.';
  }
  return null;
}

export function normalizeRewardStatus(stockQuantity: number, requestedStatus: RewardStatus): RewardStatus {
  if (stockQuantity <= 0 && requestedStatus === 'ACTIVE') {
    return 'OUT_OF_STOCK';
  }
  if (stockQuantity > 0 && requestedStatus === 'OUT_OF_STOCK') {
    return 'ACTIVE';
  }
  return requestedStatus;
}

export function generateRedemptionCode(): string {
  const bytes = new Uint8Array(3);
  globalThis.crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `RDM-${new Date().getFullYear()}-${suffix}`;
}
