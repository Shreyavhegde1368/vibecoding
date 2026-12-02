import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePoints,
  formatCurrency,
  generateRedemptionCode,
  getCustomerTier,
  nextTierHint,
  normalizeRewardStatus,
  validatePurchaseInput,
} from './loyaltyRules.ts';

test('calculatePoints awards floor(amount / 10) for positive amounts', () => {
  assert.equal(calculatePoints(0), 0);
  assert.equal(calculatePoints(-50), 0);
  assert.equal(calculatePoints(9.99), 0);
  assert.equal(calculatePoints(10), 1);
  assert.equal(calculatePoints(199.99), 19);
  assert.equal(calculatePoints(1250), 125);
});

test('getCustomerTier transitions accurately across thresholds', () => {
  assert.equal(getCustomerTier(0), 'BRONZE');
  assert.equal(getCustomerTier(499), 'BRONZE');
  assert.equal(getCustomerTier(500), 'SILVER');
  assert.equal(getCustomerTier(1499), 'SILVER');
  assert.equal(getCustomerTier(1500), 'GOLD');
  assert.equal(getCustomerTier(3499), 'GOLD');
  assert.equal(getCustomerTier(3500), 'PLATINUM');
  assert.equal(getCustomerTier(9000), 'PLATINUM');
});

test('nextTierHint returns remaining points or VIP status', () => {
  assert.equal(nextTierHint(320), '180 pts to SILVER');
  assert.equal(nextTierHint(980), '520 pts to GOLD');
  assert.equal(nextTierHint(2150), '1350 pts to PLATINUM');
  assert.equal(nextTierHint(4200), 'Top VIP tier unlocked');
});

test('validatePurchaseInput rejects invalid customer or non-positive amount', () => {
  assert.ok(validatePurchaseInput(0, 100));
  assert.ok(validatePurchaseInput(1, 0));
  assert.ok(validatePurchaseInput(1, -15));
  assert.equal(validatePurchaseInput(1, 250.5), null);
});

test('normalizeRewardStatus syncs stock and availability', () => {
  assert.equal(normalizeRewardStatus(0, 'ACTIVE'), 'OUT_OF_STOCK');
  assert.equal(normalizeRewardStatus(5, 'OUT_OF_STOCK'), 'ACTIVE');
  assert.equal(normalizeRewardStatus(0, 'INACTIVE'), 'INACTIVE');
});

test('generateRedemptionCode matches expected prefix format and formatCurrency formats USD', () => {
  const code = generateRedemptionCode();
  assert.match(code, /^RDM-\d{4}-[0-9A-F]{6}$/);
  assert.equal(formatCurrency(1250.5), '$1,250.50');
});
