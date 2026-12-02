export type LoyaltyTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
export type UserRole = 'ADMIN' | 'CUSTOMER';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
export type RewardStatus = 'ACTIVE' | 'INACTIVE' | 'OUT_OF_STOCK';
export type TransactionType = 'PURCHASE' | 'BONUS' | 'ADJUSTMENT';
export type RedemptionStatus = 'COMPLETED' | 'CANCELLED';
export type NotificationStatus = 'UNREAD' | 'READ';

export type AppRoute =
  | 'admin_dashboard'
  | 'customer_dashboard'
  | 'customers'
  | 'rewards'
  | 'transactions'
  | 'redemptions'
  | 'reports'
  | 'sql_console';

export interface AuthUser {
  user_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  created_at: string;
  customer_id: number | null;
  loyalty_tier: LoyaltyTier | null;
}

export interface CustomerSummary {
  customer_id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  user_status: UserStatus;
  loyalty_tier: LoyaltyTier;
  registration_date: string;
  total_points_earned: number;
  total_points_redeemed: number;
  available_points: number;
  purchase_count: number;
  total_spend: number;
  redemption_count: number;
}

export interface Reward {
  reward_id: number;
  reward_name: string;
  description: string;
  points_required: number;
  stock_quantity: number;
  reward_category: string;
  status: RewardStatus;
}

export interface TransactionRecord {
  transaction_id: number;
  customer_id: number;
  customer_name?: string;
  transaction_type: TransactionType;
  amount: number;
  points: number;
  transaction_date: string;
  description: string;
}

export interface RedemptionRecord {
  redemption_id: number;
  customer_id: number;
  customer_name?: string;
  reward_id: number;
  reward_name?: string;
  points_used: number;
  redemption_date: string;
  redemption_status: RedemptionStatus;
  redemption_code: string;
}

export interface NotificationItem {
  notification_id: number;
  customer_id: number;
  message: string;
  notification_date: string;
  status: NotificationStatus;
}

export interface FeedbackItem {
  feedback_id: number;
  customer_id: number;
  customer_name?: string;
  rating: number;
  comments: string;
  created_at: string;
}

export interface MonthlySummaryRow {
  month_year: string;
  total_transactions: number;
  revenue: number;
  points_issued: number;
}

export interface SqlAuditEntry {
  id: number;
  timestamp: string;
  operation: string;
  sql: string;
  params: string;
  status: 'OK' | 'COMMIT' | 'ROLLBACK' | 'EMPTY';
}

export interface AdminOverviewData {
  kpis: {
    totalCustomers: number;
    totalPointsIssued: number;
    activeRewards: number;
    totalRedemptions: number;
    totalPurchaseVolume: number;
  };
  monthlySummary: MonthlySummaryRow[];
  topCustomers: CustomerSummary[];
  recentTransactions: TransactionRecord[];
  lowStockRewards: Reward[];
}

export interface CustomerDashboardData {
  summary: CustomerSummary;
  notifications: NotificationItem[];
  transactions: TransactionRecord[];
  redemptions: RedemptionRecord[];
}

export interface ReportsData {
  tierDistribution: { tier: LoyaltyTier; count: number }[];
  monthlyRedemptions: { month: string; points: number; count: number }[];
  topCustomers: CustomerSummary[];
  mostRedeemedRewards: (Reward & { times_redeemed: number; total_points_redeemed: number })[];
  customersWithoutTransactions: CustomerSummary[];
  recentFeedback: FeedbackItem[];
}
