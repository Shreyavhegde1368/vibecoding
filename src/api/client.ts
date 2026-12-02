import type {
  AdminOverviewData,
  AuthUser,
  CustomerDashboardData,
  CustomerSummary,
  FeedbackItem,
  LoyaltyTier,
  RedemptionRecord,
  ReportsData,
  Reward,
  RewardStatus,
  SqlAuditEntry,
  TransactionRecord,
  UserStatus,
} from '../shared/types.ts';

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getAuthStatus() {
    return request<{ needsAdminSetup: boolean; envAdminConfigured: boolean }>('/api/auth/status');
  },
  claimAdmin(payload: { full_name?: string; email: string; password: string }) {
    return request<{ token: string; user: AuthUser }>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(email: string, password: string) {
    return request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  register(payload: { full_name: string; email: string; phone?: string; password: string }) {
    return request<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getMe() {
    return request<{ user: AuthUser }>('/api/auth/me');
  },
  getAdminOverview() {
    return request<AdminOverviewData>('/api/dashboard/admin');
  },
  getCustomerDashboard() {
    return request<CustomerDashboardData>('/api/dashboard/customer');
  },
  getCustomers(search = '', tier = 'ALL') {
    const params = new URLSearchParams({ search, tier });
    return request<{ customers: CustomerSummary[] }>(`/api/customers?${params.toString()}`);
  },
  createCustomer(payload: {
    full_name: string;
    email: string;
    phone: string | null;
    loyalty_tier: LoyaltyTier;
    password: string;
  }) {
    return request<{ customer: CustomerSummary }>('/api/customers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateCustomer(
    id: number,
    payload: { full_name: string; phone: string | null; loyalty_tier: LoyaltyTier; status: UserStatus }
  ) {
    return request<{ customer: CustomerSummary }>(`/api/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  deleteCustomer(id: number) {
    return request<{ mode: 'DELETED' | 'DEACTIVATED' }>(`/api/customers/${id}`, {
      method: 'DELETE',
    });
  },
  getCustomerHistory(id: number) {
    return request<{
      summary: CustomerSummary;
      transactions: TransactionRecord[];
      redemptions: RedemptionRecord[];
    }>(`/api/customers/${id}/history`);
  },
  getRewards(search = '', category = 'ALL') {
    const params = new URLSearchParams({ search, category });
    return request<{ rewards: Reward[] }>(`/api/rewards?${params.toString()}`);
  },
  createReward(payload: {
    reward_name: string;
    description: string;
    points_required: number;
    stock_quantity: number;
    reward_category: string;
    status: RewardStatus;
  }) {
    return request<{ reward: Reward }>('/api/rewards', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateReward(
    id: number,
    payload: {
      reward_name: string;
      description: string;
      points_required: number;
      stock_quantity: number;
      reward_category: string;
      status: RewardStatus;
    }
  ) {
    return request<{ reward: Reward }>(`/api/rewards/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  redeemReward(id: number) {
    return request<{
      redemption_id: number;
      redemption_code: string;
      remaining_points: number;
      reward_name: string;
    }>(`/api/rewards/${id}/redeem`, {
      method: 'POST',
    });
  },
  getTransactions(type = 'ALL') {
    const params = new URLSearchParams({ type });
    return request<{ transactions: TransactionRecord[] }>(`/api/transactions?${params.toString()}`);
  },
  recordPurchase(payload: { customer_id: number; amount: number; description: string }) {
    return request<{ transaction_id: number; points_awarded: number; new_tier: LoyaltyTier }>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getRedemptions() {
    return request<{ redemptions: RedemptionRecord[] }>('/api/redemptions');
  },
  submitFeedback(payload: { rating: number; comments: string }) {
    return request<{ feedback: FeedbackItem }>('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  markNotificationRead(id: number) {
    return request<{ ok: boolean }>(`/api/notifications/${id}/read`, {
      method: 'PATCH',
    });
  },
  getReports() {
    return request<ReportsData>('/api/reports');
  },
  getSqlAudit() {
    return request<{ entries: SqlAuditEntry[] }>('/api/sql-audit');
  },
  clearSqlAudit() {
    return request<{ ok: boolean }>('/api/sql-audit', { method: 'DELETE' });
  },
  testSqlRollback() {
    return request<{ rolledBack: boolean; error?: string }>('/api/sql-audit/test-rollback', {
      method: 'POST',
    });
  },
  resetDatabase() {
    return request<{ ok: boolean }>('/api/admin/reset-db', { method: 'POST' });
  },
};
