import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  addFeedback,
  addPurchaseAndPoints,
  claimAdminAccount,
  clearSqlAuditLog,
  createCustomerAdmin,
  createRewardAdmin,
  deleteOrDeactivateCustomerAdmin,
  findAuthUserByEmail,
  findAuthUserById,
  getAdminOverview,
  getCustomerDashboard,
  getCustomerHistory,
  getReportsData,
  hasClaimedAdminInDb,
  initDatabase,
  listCustomers,
  listRedemptions,
  listRewards,
  listSqlAuditLog,
  listTransactions,
  logSql,
  markNotificationRead,
  redeemRewardAtomic,
  registerCustomerAccount,
  resetDatabase,
  updateCustomerAdmin,
  updateRewardAdmin,
} from './server/db.ts';
import {
  createAuthRateLimiter,
  getEnvAdminPassword,
  requireAdmin,
  requireAuth,
  signSessionToken,
  verifyEnvAdminPassword,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { validatePurchaseInput } from './src/shared/loyaltyRules.ts';
import type { LoyaltyTier, RewardStatus, UserStatus } from './src/shared/types.ts';

initDatabase();

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Safe production HTTP headers (preserving iFrame compatibility)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const authLimiter = createAuthRateLimiter(30, 15 * 60 * 1000);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Auth status & one-time first-run admin setup
app.get('/api/auth/status', (_req, res) => {
  const envConfigured = Boolean(getEnvAdminPassword());
  const dbClaimed = hasClaimedAdminInDb();
  res.json({
    needsAdminSetup: !envConfigured && !dbClaimed,
    envAdminConfigured: envConfigured,
  });
});

app.post('/api/auth/claim-admin', authLimiter, (req, res) => {
  if (getEnvAdminPassword() || hasClaimedAdminInDb()) {
    res.status(403).json({ error: 'Administrator account is already configured.' });
    return;
  }

  const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : 'System Administrator';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Please provide a valid administrator email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
    return;
  }

  try {
    const user = claimAdminAccount(fullName || 'System Administrator', email, password);
    const token = signSessionToken({
      user_id: user.user_id,
      role: user.role,
      customer_id: user.customer_id,
    });
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Unable to claim administrator account.' });
  }
});

// Auth routes
app.post('/api/auth/login', authLimiter, (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const record = findAuthUserByEmail(email);
  logSql(
    'SELECT AUTH',
    `SELECT u.*, c.customer_id, c.loyalty_tier FROM users u LEFT JOIN customers c ON u.user_id = c.user_id WHERE lower(u.email) = ?;`,
    record ? 'OK' : 'EMPTY',
    [email]
  );

  let passwordValid = false;
  if (record) {
    if (record.role === 'ADMIN' && getEnvAdminPassword()) {
      passwordValid = verifyEnvAdminPassword(password);
    } else {
      passwordValid = verifyPassword(password, record.password_hash);
    }
  }

  if (!record || !passwordValid) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (record.status !== 'ACTIVE') {
    res.status(403).json({ error: 'Account is inactive or suspended.' });
    return;
  }

  const { password_hash: _ph, ...user } = record;
  const token = signSessionToken({
    user_id: user.user_id,
    role: user.role,
    customer_id: user.customer_id,
  });

  res.json({ token, user });
});

app.post('/api/auth/register', authLimiter, (req, res) => {
  const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const phone = typeof req.body?.phone === 'string' && req.body.phone.trim() ? req.body.phone.trim() : null;
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!fullName || fullName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }
  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters.' });
    return;
  }

  try {
    const user = registerCustomerAccount(fullName, email, phone, password);
    const token = signSessionToken({
      user_id: user.user_id,
      role: user.role,
      customer_id: user.customer_id,
    });
    res.status(201).json({ token, user });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Registration failed.';
    res.status(409).json({ error: message });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = findAuthUserById(req.session!.user_id);
  if (!user || user.status !== 'ACTIVE') {
    res.status(401).json({ error: 'Session no longer valid.' });
    return;
  }
  res.json({ user });
});

// Dashboards
app.get('/api/dashboard/admin', requireAuth, requireAdmin, (_req, res) => {
  res.json(getAdminOverview());
});

app.get('/api/dashboard/customer', requireAuth, (req: AuthenticatedRequest, res) => {
  const customerId = req.session!.customer_id;
  if (!customerId) {
    res.status(404).json({ error: 'No customer wallet linked to this account.' });
    return;
  }
  const data = getCustomerDashboard(customerId);
  if (!data) {
    res.status(404).json({ error: 'Customer profile not found.' });
    return;
  }
  res.json(data);
});

// Customers CRUD (Admin)
app.get('/api/customers', requireAuth, requireAdmin, (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const tier = typeof req.query.tier === 'string' ? req.query.tier : 'ALL';
  res.json({ customers: listCustomers(search, tier) });
});

app.post('/api/customers', requireAuth, requireAdmin, (req, res) => {
  const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const phone = typeof req.body?.phone === 'string' && req.body.phone.trim() ? req.body.phone.trim() : null;
  const tier = (typeof req.body?.loyalty_tier === 'string' ? req.body.loyalty_tier : 'BRONZE') as LoyaltyTier;
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!fullName || !email || !email.includes('@')) {
    res.status(400).json({ error: 'Valid full name and email are required.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Initial customer password must be at least 8 characters.' });
    return;
  }
  if (!['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'].includes(tier)) {
    res.status(400).json({ error: 'Invalid loyalty tier.' });
    return;
  }

  try {
    const customer = createCustomerAdmin(fullName, email, phone, tier, password);
    res.status(201).json({ customer });
  } catch (err) {
    res.status(409).json({ error: err instanceof Error ? err.message : 'Unable to create customer.' });
  }
});

app.put('/api/customers/:id', requireAuth, requireAdmin, (req, res) => {
  const customerId = Number(req.params.id);
  const fullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';
  const phone = typeof req.body?.phone === 'string' && req.body.phone.trim() ? req.body.phone.trim() : null;
  const tier = req.body?.loyalty_tier as LoyaltyTier;
  const status = req.body?.status as UserStatus;

  if (!Number.isInteger(customerId) || customerId <= 0 || !fullName) {
    res.status(400).json({ error: 'Invalid customer update payload.' });
    return;
  }
  if (!['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'].includes(tier)) {
    res.status(400).json({ error: 'Invalid loyalty tier.' });
    return;
  }
  if (!['ACTIVE', 'INACTIVE', 'SUSPENDED'].includes(status)) {
    res.status(400).json({ error: 'Invalid account status.' });
    return;
  }

  try {
    const customer = updateCustomerAdmin(customerId, fullName, phone, tier, status);
    res.json({ customer });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Customer update failed.' });
  }
});

app.delete('/api/customers/:id', requireAuth, requireAdmin, (req, res) => {
  const customerId = Number(req.params.id);
  if (!Number.isInteger(customerId) || customerId <= 0) {
    res.status(400).json({ error: 'Invalid customer ID.' });
    return;
  }
  try {
    const result = deleteOrDeactivateCustomerAdmin(customerId);
    res.json(result);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Delete failed.' });
  }
});

app.get('/api/customers/:id/history', requireAuth, requireAdmin, (req, res) => {
  const customerId = Number(req.params.id);
  if (!Number.isInteger(customerId) || customerId <= 0) {
    res.status(400).json({ error: 'Invalid customer ID.' });
    return;
  }
  const history = getCustomerHistory(customerId);
  if (!history) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  res.json(history);
});

// Rewards
app.get('/api/rewards', requireAuth, (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';
  res.json({ rewards: listRewards(search, category) });
});

app.post('/api/rewards', requireAuth, requireAdmin, (req, res) => {
  const reward_name = typeof req.body?.reward_name === 'string' ? req.body.reward_name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const points_required = Number(req.body?.points_required);
  const stock_quantity = Number(req.body?.stock_quantity);
  const reward_category = typeof req.body?.reward_category === 'string' ? req.body.reward_category.trim() : 'Vouchers';
  const status = (req.body?.status || 'ACTIVE') as RewardStatus;

  if (!reward_name || !Number.isInteger(points_required) || points_required <= 0 || !Number.isInteger(stock_quantity) || stock_quantity < 0) {
    res.status(400).json({ error: 'Valid reward name, positive points required, and non-negative stock are required.' });
    return;
  }
  if (!['ACTIVE', 'INACTIVE', 'OUT_OF_STOCK'].includes(status)) {
    res.status(400).json({ error: 'Invalid reward status.' });
    return;
  }

  const reward = createRewardAdmin({ reward_name, description, points_required, stock_quantity, reward_category, status });
  res.status(201).json({ reward });
});

app.put('/api/rewards/:id', requireAuth, requireAdmin, (req, res) => {
  const rewardId = Number(req.params.id);
  const reward_name = typeof req.body?.reward_name === 'string' ? req.body.reward_name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const points_required = Number(req.body?.points_required);
  const stock_quantity = Number(req.body?.stock_quantity);
  const reward_category = typeof req.body?.reward_category === 'string' ? req.body.reward_category.trim() : 'Vouchers';
  const status = (req.body?.status || 'ACTIVE') as RewardStatus;

  if (!Number.isInteger(rewardId) || rewardId <= 0 || !reward_name || !Number.isInteger(points_required) || points_required <= 0 || !Number.isInteger(stock_quantity) || stock_quantity < 0) {
    res.status(400).json({ error: 'Invalid reward update payload.' });
    return;
  }
  if (!['ACTIVE', 'INACTIVE', 'OUT_OF_STOCK'].includes(status)) {
    res.status(400).json({ error: 'Invalid reward status.' });
    return;
  }

  try {
    const reward = updateRewardAdmin(rewardId, {
      reward_name,
      description,
      points_required,
      stock_quantity,
      reward_category,
      status,
    });
    res.json({ reward });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Reward not found.' });
  }
});

app.post('/api/rewards/:id/redeem', requireAuth, (req: AuthenticatedRequest, res) => {
  const rewardId = Number(req.params.id);
  const customerId = req.session!.customer_id;

  if (!customerId) {
    res.status(403).json({ error: 'Only customer accounts can redeem rewards.' });
    return;
  }
  if (!Number.isInteger(rewardId) || rewardId <= 0) {
    res.status(400).json({ error: 'Invalid reward ID.' });
    return;
  }

  try {
    const result = redeemRewardAtomic(customerId, rewardId);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Redemption failed and rolled back.' });
  }
});

// Transactions
app.get('/api/transactions', requireAuth, (req: AuthenticatedRequest, res) => {
  const txType = typeof req.query.type === 'string' ? req.query.type : 'ALL';
  const scopedCustomerId = req.session!.role === 'ADMIN' ? null : req.session!.customer_id;
  if (req.session!.role !== 'ADMIN' && !scopedCustomerId) {
    res.json({ transactions: [] });
    return;
  }
  res.json({ transactions: listTransactions(scopedCustomerId, txType) });
});

app.post('/api/transactions', requireAuth, requireAdmin, (req, res) => {
  const customerId = Number(req.body?.customer_id);
  const amount = Number(req.body?.amount);
  const description = typeof req.body?.description === 'string' ? req.body.description : '';

  const errMsg = validatePurchaseInput(customerId, amount);
  if (errMsg) {
    res.status(400).json({ error: errMsg });
    return;
  }

  try {
    const result = addPurchaseAndPoints(customerId, amount, description);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to record purchase.' });
  }
});

// Redemptions
app.get('/api/redemptions', requireAuth, (req: AuthenticatedRequest, res) => {
  const scopedCustomerId = req.session!.role === 'ADMIN' ? null : req.session!.customer_id;
  if (req.session!.role !== 'ADMIN' && !scopedCustomerId) {
    res.json({ redemptions: [] });
    return;
  }
  res.json({ redemptions: listRedemptions(scopedCustomerId) });
});

// Feedback & Notifications
app.post('/api/feedback', requireAuth, (req: AuthenticatedRequest, res) => {
  const customerId = req.session!.customer_id;
  if (!customerId) {
    res.status(403).json({ error: 'Only customer accounts can submit feedback.' });
    return;
  }
  const rating = Number(req.body?.rating);
  const comments = typeof req.body?.comments === 'string' ? req.body.comments.trim() : '';

  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !comments) {
    res.status(400).json({ error: 'Rating (1-5) and comments are required.' });
    return;
  }

  const item = addFeedback(customerId, rating, comments);
  res.status(201).json({ feedback: item });
});

app.patch('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
  const customerId = req.session!.customer_id;
  const notificationId = Number(req.params.id);
  if (!customerId || !Number.isInteger(notificationId) || notificationId <= 0) {
    res.status(400).json({ error: 'Invalid notification request.' });
    return;
  }
  markNotificationRead(notificationId, customerId);
  res.json({ ok: true });
});

// Reports
app.get('/api/reports', requireAuth, requireAdmin, (_req, res) => {
  res.json(getReportsData());
});

// SQL Audit Log & Rollback Test (Admin Only)
app.get('/api/sql-audit', requireAuth, requireAdmin, (_req, res) => {
  res.json({ entries: listSqlAuditLog() });
});

app.delete('/api/sql-audit', requireAuth, requireAdmin, (_req, res) => {
  clearSqlAuditLog();
  res.json({ ok: true });
});

app.post('/api/sql-audit/test-rollback', requireAuth, requireAdmin, (_req, res) => {
  try {
    // Reward #9 ("Mystery Tech Gadget") starts with 0 stock -> triggers atomic ROLLBACK
    redeemRewardAtomic(1, 9);
    res.json({ rolledBack: false });
  } catch (err) {
    res.status(200).json({
      rolledBack: true,
      error: err instanceof Error ? err.message : 'Transaction rolled back.',
    });
  }
});

app.post('/api/admin/reset-db', requireAuth, requireAdmin, (_req, res) => {
  resetDatabase();
  res.json({ ok: true });
});

app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Smart Loyalty Management System running on http://0.0.0.0:${port}`);
  });
}

startServer();
