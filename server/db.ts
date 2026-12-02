import path from 'node:path';
import Database from 'better-sqlite3';
import { hashPassword } from './auth.ts';
import { calculatePoints, generateRedemptionCode, normalizeRewardStatus } from '../src/shared/loyaltyRules.ts';
import type {
  AdminOverviewData,
  AuthUser,
  CustomerDashboardData,
  CustomerSummary,
  FeedbackItem,
  LoyaltyTier,
  MonthlySummaryRow,
  NotificationItem,
  RedemptionRecord,
  ReportsData,
  Reward,
  RewardStatus,
  SqlAuditEntry,
  TransactionRecord,
  UserStatus,
} from '../src/shared/types.ts';

const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.cwd(), process.env.DATABASE_PATH)
  : path.resolve(process.cwd(), 'smart_loyalty.db');

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function logSql(
  operation: string,
  sql: string,
  status: SqlAuditEntry['status'] = 'COMMIT',
  params: unknown[] = []
): void {
  try {
    const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
    db.prepare(
      `INSERT INTO sql_audit_log (timestamp, operation, sql, params, status) VALUES (?, ?, ?, ?, ?)`
    ).run(timestamp, operation, sql.trim(), JSON.stringify(params), status);

    db.prepare(
      `DELETE FROM sql_audit_log WHERE id NOT IN (SELECT id FROM sql_audit_log ORDER BY id DESC LIMIT 80)`
    ).run();
  } catch {
    // Audit logging should never crash primary operations
  }
}

function createSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN', 'CUSTOMER')),
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      customer_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
      loyalty_tier TEXT NOT NULL DEFAULT 'BRONZE' CHECK (loyalty_tier IN ('BRONZE', 'SILVER', 'GOLD', 'PLATINUM')),
      registration_date TEXT NOT NULL,
      total_points_earned INTEGER NOT NULL DEFAULT 0,
      total_points_redeemed INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS rewards (
      reward_id INTEGER PRIMARY KEY AUTOINCREMENT,
      reward_name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      points_required INTEGER NOT NULL CHECK (points_required > 0),
      stock_quantity INTEGER NOT NULL CHECK (stock_quantity >= 0),
      reward_category TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'OUT_OF_STOCK'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
      transaction_type TEXT NOT NULL CHECK (transaction_type IN ('PURCHASE', 'BONUS', 'ADJUSTMENT')),
      amount REAL NOT NULL DEFAULT 0,
      points INTEGER NOT NULL DEFAULT 0,
      transaction_date TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS redemptions (
      redemption_id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
      reward_id INTEGER NOT NULL REFERENCES rewards(reward_id),
      points_used INTEGER NOT NULL,
      redemption_date TEXT NOT NULL,
      redemption_status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (redemption_status IN ('COMPLETED', 'CANCELLED')),
      redemption_code TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS loyalty_points (
      points_id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
      transaction_id INTEGER REFERENCES transactions(transaction_id) ON DELETE SET NULL,
      points_earned INTEGER NOT NULL DEFAULT 0,
      points_redeemed INTEGER NOT NULL DEFAULT 0,
      balance INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback (
      feedback_id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comments TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      notification_id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      notification_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'UNREAD' CHECK (status IN ('UNREAD', 'READ'))
    );

    CREATE TABLE IF NOT EXISTS sql_audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL,
      operation TEXT NOT NULL,
      sql TEXT NOT NULL,
      params TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL
    );

    CREATE VIEW IF NOT EXISTS customer_loyalty_summary AS
    SELECT
      c.customer_id,
      c.user_id,
      u.full_name,
      u.email,
      u.phone,
      u.status AS user_status,
      c.loyalty_tier,
      c.registration_date,
      c.total_points_earned,
      c.total_points_redeemed,
      (c.total_points_earned - c.total_points_redeemed) AS available_points,
      COALESCE((SELECT COUNT(*) FROM transactions t WHERE t.customer_id = c.customer_id AND t.transaction_type = 'PURCHASE'), 0) AS purchase_count,
      COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.customer_id = c.customer_id AND t.transaction_type = 'PURCHASE'), 0) AS total_spend,
      COALESCE((SELECT COUNT(*) FROM redemptions r WHERE r.customer_id = c.customer_id AND r.redemption_status = 'COMPLETED'), 0) AS redemption_count
    FROM customers c
    JOIN users u ON u.user_id = c.user_id;

    CREATE VIEW IF NOT EXISTS monthly_transaction_summary AS
    SELECT
      substr(transaction_date, 1, 7) AS month_year,
      COUNT(*) AS total_transactions,
      COALESCE(SUM(CASE WHEN transaction_type = 'PURCHASE' THEN amount ELSE 0 END), 0) AS revenue,
      COALESCE(SUM(CASE WHEN points > 0 THEN points ELSE 0 END), 0) AS points_issued
    FROM transactions
    GROUP BY substr(transaction_date, 1, 7)
    ORDER BY month_year ASC;

    CREATE VIEW IF NOT EXISTS reward_redemption_summary AS
    SELECT
      rw.reward_id,
      rw.reward_name,
      rw.description,
      rw.points_required,
      rw.stock_quantity,
      rw.reward_category,
      rw.status,
      COALESCE(COUNT(r.redemption_id), 0) AS times_redeemed,
      COALESCE(SUM(r.points_used), 0) AS total_points_redeemed
    FROM rewards rw
    LEFT JOIN redemptions r ON r.reward_id = rw.reward_id AND r.redemption_status = 'COMPLETED'
    GROUP BY rw.reward_id
    ORDER BY times_redeemed DESC, rw.reward_id ASC;
  `);
}

function createTriggers(): void {
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS trg_after_transaction_insert
    AFTER INSERT ON transactions
    WHEN NEW.points > 0
    BEGIN
      UPDATE customers
      SET
        total_points_earned = total_points_earned + NEW.points,
        loyalty_tier = CASE
          WHEN (total_points_earned + NEW.points) < 500 THEN 'BRONZE'
          WHEN (total_points_earned + NEW.points) < 1500 THEN 'SILVER'
          WHEN (total_points_earned + NEW.points) < 3500 THEN 'GOLD'
          ELSE 'PLATINUM'
        END
      WHERE customer_id = NEW.customer_id;

      INSERT INTO loyalty_points (customer_id, transaction_id, points_earned, points_redeemed, balance, created_at)
      SELECT
        c.customer_id,
        NEW.transaction_id,
        NEW.points,
        0,
        (c.total_points_earned - c.total_points_redeemed),
        NEW.transaction_date
      FROM customers c
      WHERE c.customer_id = NEW.customer_id;

      INSERT INTO notifications (customer_id, message, notification_date, status)
      SELECT
        c.customer_id,
        'You earned ' || NEW.points || ' loyalty points! Current balance: ' || (c.total_points_earned - c.total_points_redeemed) || ' pts.',
        NEW.transaction_date,
        'UNREAD'
      FROM customers c
      WHERE c.customer_id = NEW.customer_id;
    END;

    CREATE TRIGGER IF NOT EXISTS trg_before_reward_update_stock
    BEFORE UPDATE ON rewards
    WHEN NEW.stock_quantity < 0
    BEGIN
      SELECT RAISE(ABORT, 'SQLSTATE 45000: Reward stock_quantity cannot be negative');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_after_reward_stock_zero
    AFTER UPDATE OF stock_quantity ON rewards
    WHEN NEW.stock_quantity = 0 AND NEW.status = 'ACTIVE'
    BEGIN
      UPDATE rewards SET status = 'OUT_OF_STOCK' WHERE reward_id = NEW.reward_id;
    END;

    CREATE TRIGGER IF NOT EXISTS trg_after_redemption_insert
    AFTER INSERT ON redemptions
    WHEN NEW.redemption_status = 'COMPLETED'
    BEGIN
      UPDATE customers
      SET total_points_redeemed = total_points_redeemed + NEW.points_used
      WHERE customer_id = NEW.customer_id;

      INSERT INTO loyalty_points (customer_id, transaction_id, points_earned, points_redeemed, balance, created_at)
      SELECT
        c.customer_id,
        NULL,
        0,
        NEW.points_used,
        (c.total_points_earned - c.total_points_redeemed),
        NEW.redemption_date
      FROM customers c
      WHERE c.customer_id = NEW.customer_id;

      INSERT INTO notifications (customer_id, message, notification_date, status)
      SELECT
        NEW.customer_id,
        'Redeemed ' || NEW.points_used || ' pts for "' || rw.reward_name || '". Code: ' || NEW.redemption_code,
        NEW.redemption_date,
        'UNREAD'
      FROM rewards rw
      WHERE rw.reward_id = NEW.reward_id;
    END;
  `);
}

function seedSampleData(): void {
  // Sample accounts have empty password hashes so no default password is exposed publicly.
  // The site owner claims the admin account on first run or via ADMIN_PASSWORD,
  // and public visitors register their own member accounts.
  const unclaimedHash = '';

  const users: Array<[number, string, string, string, string, string, string]> = [
    [1, 'System Administrator', 'admin@smartloyalty.io', '+1-555-0100', 'ADMIN', 'ACTIVE', '2025-01-01'],
    [2, 'Aarav Sharma', 'aarav.sharma@example.com', '+1-555-0101', 'CUSTOMER', 'ACTIVE', '2025-02-10'],
    [3, 'Elena Rostova', 'elena.rostova@example.com', '+1-555-0102', 'CUSTOMER', 'ACTIVE', '2025-03-15'],
    [4, 'Marcus Vance', 'marcus.vance@example.com', '+1-555-0103', 'CUSTOMER', 'ACTIVE', '2025-05-01'],
    [5, 'Priya Nair', 'priya.nair@example.com', '+1-555-0104', 'CUSTOMER', 'ACTIVE', '2025-04-12'],
    [6, "Liam O'Connor", 'liam.oconnor@example.com', '+1-555-0105', 'CUSTOMER', 'ACTIVE', '2025-08-20'],
    [7, 'Chloe Dubois', 'chloe.dubois@example.com', '+1-555-0106', 'CUSTOMER', 'ACTIVE', '2025-06-18'],
    [8, 'Devon Brooks', 'devon.brooks@example.com', '+1-555-0107', 'CUSTOMER', 'ACTIVE', '2025-10-05'],
    [9, 'Sofia Alvarez', 'sofia.alvarez@example.com', '+1-555-0108', 'CUSTOMER', 'ACTIVE', '2025-02-28'],
    [10, 'Kenji Takahashi', 'kenji.takahashi@example.com', '+1-555-0109', 'CUSTOMER', 'ACTIVE', '2025-01-19'],
    [11, 'Hannah Abbott', 'hannah.abbott@example.com', '+1-555-0110', 'CUSTOMER', 'ACTIVE', '2025-11-11'],
    [12, 'Noah Lindqvist', 'noah.lindqvist@example.com', '+1-555-0111', 'CUSTOMER', 'ACTIVE', '2025-07-07'],
    [13, 'Zara Mensah', 'zara.mensah@example.com', '+1-555-0112', 'CUSTOMER', 'ACTIVE', '2026-01-14'],
    [14, 'Ethan Morales', 'ethan.morales@example.com', '+1-555-0113', 'CUSTOMER', 'ACTIVE', '2026-02-02'],
    [15, 'Maya Lin', 'maya.lin@example.com', '+1-555-0114', 'CUSTOMER', 'ACTIVE', '2025-09-22'],
    [16, 'Lucas Bennett', 'lucas.bennett@example.com', '+1-555-0115', 'CUSTOMER', 'ACTIVE', '2026-03-09'],
    [17, 'Nadia Karim', 'nadia.karim@example.com', '+1-555-0116', 'CUSTOMER', 'INACTIVE', '2025-06-30'],
  ];

  const customers: Array<[number, number, string, string, number, number]> = [
    [1, 2, 'PLATINUM', '2025-02-10', 4200, 800],
    [2, 3, 'GOLD', '2025-03-15', 2150, 500],
    [3, 4, 'SILVER', '2025-05-01', 980, 200],
    [4, 5, 'GOLD', '2025-04-12', 1840, 400],
    [5, 6, 'BRONZE', '2025-08-20', 320, 0],
    [6, 7, 'SILVER', '2025-06-18', 1120, 300],
    [7, 8, 'BRONZE', '2025-10-05', 190, 0],
    [8, 9, 'GOLD', '2025-02-28', 1650, 600],
    [9, 10, 'PLATINUM', '2025-01-19', 3890, 1000],
    [10, 11, 'BRONZE', '2025-11-11', 250, 0],
    [11, 12, 'SILVER', '2025-07-07', 840, 150],
    [12, 13, 'BRONZE', '2026-01-14', 0, 0],
    [13, 14, 'BRONZE', '2026-02-02', 140, 0],
    [14, 15, 'SILVER', '2025-09-22', 760, 0],
    [15, 16, 'BRONZE', '2026-03-09', 0, 0],
    [16, 17, 'BRONZE', '2025-06-30', 110, 0],
  ];

  const rewards: Array<[number, string, string, number, number, string, string]> = [
    [1, '$10 Off Next Purchase', 'Instant discount voucher on any order above $30', 150, 50, 'Vouchers', 'ACTIVE'],
    [2, '$25 Gift Card', 'Digital gift card valid across all stores and online', 350, 25, 'Gift Cards', 'ACTIVE'],
    [3, 'Free Express Shipping', 'Complimentary priority shipping on your next order', 100, 100, 'Shipping', 'ACTIVE'],
    [4, 'VIP Lounge Pass', 'Priority support and early access to seasonal drops', 500, 10, 'Experiences', 'ACTIVE'],
    [5, '$50 Store Credit', 'Direct account credit toward any product', 750, 12, 'Gift Cards', 'ACTIVE'],
    [6, 'Insulated Steel Tumbler', 'Limited-edition 20oz matte stainless steel tumbler', 400, 4, 'Merchandise', 'ACTIVE'],
    [7, 'Canvas Tote Bag', 'Heavyweight organic cotton loyalty tote', 200, 3, 'Merchandise', 'ACTIVE'],
    [8, '15% Anniversary Discount', 'Special 15% off coupon for loyal members', 250, 40, 'Vouchers', 'ACTIVE'],
    [9, 'Mystery Tech Gadget', 'Curated desk accessory bundle', 900, 0, 'Merchandise', 'OUT_OF_STOCK'],
    [10, 'Free Annual Membership Perk', 'Waived service fee for 12 months', 600, 15, 'Experiences', 'ACTIVE'],
    [11, '$100 VIP Voucher', 'High-value reward for top-tier members', 1200, 5, 'Vouchers', 'ACTIVE'],
    [12, 'Complimentary Gift Wrap', 'Premium gift wrapping on up to 5 orders', 80, 60, 'Shipping', 'ACTIVE'],
  ];

  const transactions: Array<[number, number, string, number, number, string, string]> = [
    [1, 1, 'PURCHASE', 1200.0, 120, '2026-06-10T14:20:00', 'Flagship electronics order'],
    [2, 1, 'PURCHASE', 2500.0, 250, '2026-08-14T11:05:00', 'Home office setup'],
    [3, 1, 'PURCHASE', 1800.0, 180, '2026-10-22T16:40:00', 'Autumn collection purchase'],
    [4, 1, 'PURCHASE', 950.0, 95, '2026-11-15T10:15:00', 'Accessory bundle'],
    [5, 2, 'PURCHASE', 850.0, 85, '2026-07-04T15:30:00', 'Online store purchase'],
    [6, 2, 'PURCHASE', 1300.0, 130, '2026-09-19T13:10:00', 'Seasonal sale order'],
    [7, 2, 'PURCHASE', 650.0, 65, '2026-11-10T18:20:00', 'Repeat order'],
    [8, 3, 'PURCHASE', 480.0, 48, '2026-05-12T09:45:00', 'Spring order'],
    [9, 3, 'PURCHASE', 500.0, 50, '2026-10-02T17:00:00', 'Fall order'],
    [10, 4, 'PURCHASE', 940.0, 94, '2026-08-25T12:15:00', 'Member order'],
    [11, 4, 'PURCHASE', 900.0, 90, '2026-11-18T14:50:00', 'November purchase'],
    [12, 5, 'PURCHASE', 320.0, 32, '2026-09-01T11:00:00', 'Starter purchase'],
    [13, 6, 'PURCHASE', 620.0, 62, '2026-07-29T16:25:00', 'Summer order'],
    [14, 6, 'PURCHASE', 500.0, 50, '2026-10-15T10:40:00', 'Autumn order'],
    [15, 7, 'PURCHASE', 190.0, 19, '2026-06-18T13:55:00', 'First order'],
    [16, 8, 'PURCHASE', 850.0, 85, '2026-08-11T15:10:00', 'Mid-year purchase'],
    [17, 8, 'PURCHASE', 800.0, 80, '2026-11-05T09:30:00', 'November order'],
    [18, 9, 'PURCHASE', 1990.0, 199, '2026-07-21T17:45:00', 'Premium order'],
    [19, 9, 'PURCHASE', 1900.0, 190, '2026-10-29T14:05:00', 'October order'],
    [20, 10, 'PURCHASE', 250.0, 25, '2026-06-05T10:00:00', 'Initial purchase'],
    [21, 11, 'PURCHASE', 440.0, 44, '2026-08-30T16:15:00', 'Summer order'],
    [22, 11, 'PURCHASE', 400.0, 40, '2026-11-12T11:20:00', 'November order'],
    [23, 13, 'PURCHASE', 140.0, 14, '2026-05-20T12:30:00', 'Spring order'],
    [24, 14, 'PURCHASE', 360.0, 36, '2026-09-14T15:40:00', 'September order'],
    [25, 14, 'PURCHASE', 400.0, 40, '2026-11-19T16:00:00', 'Recent order'],
    [26, 16, 'PURCHASE', 110.0, 11, '2026-04-10T09:15:00', 'Early order'],
    [27, 1, 'BONUS', 0.0, 250, '2026-07-01T00:00:00', 'Platinum milestone bonus'],
    [28, 2, 'BONUS', 0.0, 100, '2026-09-20T00:00:00', 'Gold tier welcome bonus'],
    [29, 8, 'BONUS', 0.0, 100, '2026-09-01T00:00:00', 'Referral bonus'],
    [30, 9, 'BONUS', 0.0, 200, '2026-08-01T00:00:00', 'VIP campaign bonus'],
  ];

  const redemptions: Array<[number, number, number, number, string, string, string]> = [
    [1, 1, 2, 350, '2026-08-20T10:30:00', 'COMPLETED', 'RDM-2026-8001'],
    [2, 1, 3, 100, '2026-10-25T14:15:00', 'COMPLETED', 'RDM-2026-8002'],
    [3, 2, 1, 150, '2026-09-22T16:00:00', 'COMPLETED', 'RDM-2026-8003'],
    [4, 2, 2, 350, '2026-11-12T09:50:00', 'COMPLETED', 'RDM-2026-8004'],
    [5, 3, 1, 150, '2026-10-08T11:25:00', 'COMPLETED', 'RDM-2026-8005'],
    [6, 4, 6, 400, '2026-11-19T13:40:00', 'COMPLETED', 'RDM-2026-8006'],
    [7, 8, 2, 350, '2026-09-15T17:10:00', 'COMPLETED', 'RDM-2026-8007'],
    [8, 9, 4, 500, '2026-10-30T12:05:00', 'COMPLETED', 'RDM-2026-8008'],
  ];

  const loyaltyPoints: Array<[number, number, number | null, number, number, number, string]> = [
    [1, 1, 4, 95, 0, 3400, '2026-11-15T10:15:00'],
    [2, 2, 7, 65, 0, 1650, '2026-11-10T18:20:00'],
    [3, 4, 11, 90, 0, 1440, '2026-11-18T14:50:00'],
  ];

  const feedbackRows: Array<[number, number, number, string, string]> = [
    [1, 1, 5, 'Fast point crediting and great Platinum perks.', '2026-11-16T09:00:00'],
    [2, 2, 5, 'Redeeming gift cards took seconds.', '2026-11-13T12:15:00'],
    [3, 4, 4, 'Smooth checkout and helpful support team.', '2026-11-20T15:30:00'],
  ];

  const notificationsRows: Array<[number, number, string, string, string]> = [
    [1, 1, 'Welcome to Platinum Tier! Enjoy priority rewards.', '2026-11-15T10:15:00', 'UNREAD'],
    [2, 1, 'You earned 95 loyalty points! Current balance: 3400 pts.', '2026-11-15T10:15:05', 'UNREAD'],
    [3, 2, 'Redeemed 350 pts. Code: RDM-2026-8004', '2026-11-12T09:50:00', 'READ'],
  ];

  const seedTx = db.transaction(() => {
    const insertUser = db.prepare(
      `INSERT INTO users (user_id, full_name, email, phone, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const u of users) {
      insertUser.run(u[0], u[1], u[2], u[3], unclaimedHash, u[4], u[5], u[6]);
    }

    const insertCustomer = db.prepare(
      `INSERT INTO customers (customer_id, user_id, loyalty_tier, registration_date, total_points_earned, total_points_redeemed) VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const c of customers) {
      insertCustomer.run(...c);
    }

    const insertReward = db.prepare(
      `INSERT INTO rewards (reward_id, reward_name, description, points_required, stock_quantity, reward_category, status) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const r of rewards) {
      insertReward.run(...r);
    }

    const insertTx = db.prepare(
      `INSERT INTO transactions (transaction_id, customer_id, transaction_type, amount, points, transaction_date, description) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const t of transactions) {
      insertTx.run(...t);
    }

    const insertRdm = db.prepare(
      `INSERT INTO redemptions (redemption_id, customer_id, reward_id, points_used, redemption_date, redemption_status, redemption_code) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const r of redemptions) {
      insertRdm.run(...r);
    }

    const insertLp = db.prepare(
      `INSERT INTO loyalty_points (points_id, customer_id, transaction_id, points_earned, points_redeemed, balance, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const lp of loyaltyPoints) {
      insertLp.run(...lp);
    }

    const insertFb = db.prepare(
      `INSERT INTO feedback (feedback_id, customer_id, rating, comments, created_at) VALUES (?, ?, ?, ?, ?)`
    );
    for (const fb of feedbackRows) {
      insertFb.run(...fb);
    }

    const insertNotif = db.prepare(
      `INSERT INTO notifications (notification_id, customer_id, message, notification_date, status) VALUES (?, ?, ?, ?, ?)`
    );
    for (const n of notificationsRows) {
      insertNotif.run(...n);
    }
  });

  seedTx();
}

export function initDatabase(): void {
  createSchema();
  const countRow = db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number };
  if (countRow.cnt === 0) {
    seedSampleData();
    logSql('DDL/DML INIT', 'Initialized SQLite schema, views, triggers, and baseline dataset.', 'COMMIT');
  }
  createTriggers();
}

export function resetDatabase(): void {
  const currentAdmin = db
    .prepare(
      `SELECT full_name, email, password_hash
       FROM users
       WHERE role = 'ADMIN' AND status = 'ACTIVE' AND password_hash LIKE '%:%'
       ORDER BY user_id ASC
       LIMIT 1`
    )
    .get() as { full_name: string; email: string; password_hash: string } | undefined;

  db.exec(`
    DROP TRIGGER IF EXISTS trg_after_transaction_insert;
    DROP TRIGGER IF EXISTS trg_before_reward_update_stock;
    DROP TRIGGER IF EXISTS trg_after_reward_stock_zero;
    DROP TRIGGER IF EXISTS trg_after_redemption_insert;
    DROP VIEW IF EXISTS customer_loyalty_summary;
    DROP VIEW IF EXISTS monthly_transaction_summary;
    DROP VIEW IF EXISTS reward_redemption_summary;
    DROP TABLE IF EXISTS notifications;
    DROP TABLE IF EXISTS feedback;
    DROP TABLE IF EXISTS loyalty_points;
    DROP TABLE IF EXISTS redemptions;
    DROP TABLE IF EXISTS transactions;
    DROP TABLE IF EXISTS rewards;
    DROP TABLE IF EXISTS customers;
    DROP TABLE IF EXISTS users;
    DROP TABLE IF EXISTS sql_audit_log;
  `);
  createSchema();
  seedSampleData();
  if (currentAdmin) {
    db.prepare(`UPDATE users SET full_name = ?, email = ?, password_hash = ? WHERE user_id = 1`).run(
      currentAdmin.full_name,
      currentAdmin.email,
      currentAdmin.password_hash
    );
  }
  createTriggers();
  logSql('DDL/DML RESET', 'Reset relational schema, views, triggers, and sample dataset.', 'COMMIT');
}

export function hasClaimedAdminInDb(): boolean {
  const row = db
    .prepare(
      `SELECT user_id FROM users WHERE role = 'ADMIN' AND status = 'ACTIVE' AND password_hash LIKE '%:%' LIMIT 1`
    )
    .get() as { user_id: number } | undefined;
  return Boolean(row);
}

export function claimAdminAccount(fullName: string, email: string, password: string): AuthUser {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = fullName.trim() || 'System Administrator';
  const pwHash = hashPassword(password);
  const today = new Date().toISOString().slice(0, 10);

  let adminUserId: number;

  db.exec('BEGIN IMMEDIATE');
  try {
    const claimed = db
      .prepare(
        `SELECT user_id FROM users WHERE role = 'ADMIN' AND status = 'ACTIVE' AND password_hash LIKE '%:%' LIMIT 1`
      )
      .get() as { user_id: number } | undefined;
    if (claimed) {
      throw new Error('Administrator account has already been configured.');
    }

    const emailConflict = db
      .prepare(`SELECT user_id, role FROM users WHERE lower(email) = lower(?)`)
      .get(cleanEmail) as { user_id: number; role: string } | undefined;
    if (emailConflict && emailConflict.role !== 'ADMIN') {
      throw new Error('This email address is already associated with a customer account.');
    }

    const existingAdmin = db
      .prepare(`SELECT user_id FROM users WHERE role = 'ADMIN' ORDER BY user_id ASC LIMIT 1`)
      .get() as { user_id: number } | undefined;

    if (existingAdmin) {
      db.prepare(
        `UPDATE users SET full_name = ?, email = ?, password_hash = ?, status = 'ACTIVE' WHERE user_id = ?`
      ).run(cleanName, cleanEmail, pwHash, existingAdmin.user_id);
      adminUserId = existingAdmin.user_id;
    } else {
      const insertRes = db
        .prepare(
          `INSERT INTO users (full_name, email, phone, password_hash, role, status, created_at)
           VALUES (?, ?, NULL, ?, 'ADMIN', 'ACTIVE', ?)`
        )
        .run(cleanName, cleanEmail, pwHash, today);
      adminUserId = Number(insertRes.lastInsertRowid);
    }

    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore if transaction is not open
    }
    throw err;
  }

  logSql(
    'CLAIM ADMIN',
    `BEGIN IMMEDIATE;\nUPDATE users SET full_name = ?, email = ?, status = 'ACTIVE' WHERE role = 'ADMIN';\nCOMMIT;`,
    'COMMIT',
    [cleanName, cleanEmail]
  );

  return findAuthUserById(adminUserId)!;
}

export function findAuthUserByEmail(email: string): (AuthUser & { password_hash: string }) | null {
  const row = db
    .prepare(
      `SELECT u.user_id, u.full_name, u.email, u.phone, u.password_hash, u.role, u.status, u.created_at,
              c.customer_id, c.loyalty_tier
       FROM users u
       LEFT JOIN customers c ON c.user_id = u.user_id
       WHERE lower(u.email) = lower(?)`
    )
    .get(email) as (AuthUser & { password_hash: string }) | undefined;
  return row ?? null;
}

export function findAuthUserById(userId: number): AuthUser | null {
  const row = db
    .prepare(
      `SELECT u.user_id, u.full_name, u.email, u.phone, u.role, u.status, u.created_at,
              c.customer_id, c.loyalty_tier
       FROM users u
       LEFT JOIN customers c ON c.user_id = u.user_id
       WHERE u.user_id = ?`
    )
    .get(userId) as AuthUser | undefined;
  return row ?? null;
}

export function registerCustomerAccount(fullName: string, email: string, phone: string | null, password: string): AuthUser {
  const existing = findAuthUserByEmail(email);
  if (existing) {
    throw new Error('An account with this email already exists.');
  }

  const pwHash = hashPassword(password);
  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();

  const registerTx = db.transaction(() => {
    const userRes = db
      .prepare(
        `INSERT INTO users (full_name, email, phone, password_hash, role, status, created_at)
         VALUES (?, ?, ?, ?, 'CUSTOMER', 'ACTIVE', ?)`
      )
      .run(fullName, email.toLowerCase(), phone, pwHash, today);

    const newUserId = Number(userRes.lastInsertRowid);
    const custRes = db
      .prepare(
        `INSERT INTO customers (user_id, loyalty_tier, registration_date, total_points_earned, total_points_redeemed)
         VALUES (?, 'BRONZE', ?, 0, 0)`
      )
      .run(newUserId, today);

    const newCustId = Number(custRes.lastInsertRowid);
    db.prepare(
      `INSERT INTO notifications (customer_id, message, notification_date, status)
       VALUES (?, 'Welcome to Smart Loyalty! Start shopping to earn points.', ?, 'UNREAD')`
    ).run(newCustId, nowIso);

    return newUserId;
  });

  const userId = registerTx();
  logSql(
    'INSERT REGISTER',
    `BEGIN IMMEDIATE;\nINSERT INTO users (full_name, email, role, status) VALUES (?, ?, 'CUSTOMER', 'ACTIVE');\nINSERT INTO customers (user_id, loyalty_tier) VALUES (last_insert_rowid(), 'BRONZE');\nCOMMIT;`,
    'COMMIT',
    [fullName, email.toLowerCase()]
  );
  return findAuthUserById(userId)!;
}

export function addPurchaseAndPoints(
  customerId: number,
  amount: number,
  description: string
): { transaction_id: number; points_awarded: number; new_tier: LoyaltyTier } {
  const points = calculatePoints(amount);
  const nowIso = new Date().toISOString();
  const cleanDesc = description.trim() || 'Store purchase';

  try {
    db.exec('BEGIN IMMEDIATE');
    const cust = db
      .prepare(`SELECT customer_id, loyalty_tier FROM customers WHERE customer_id = ?`)
      .get(customerId) as { customer_id: number; loyalty_tier: LoyaltyTier } | undefined;
    if (!cust) {
      throw new Error('SQLSTATE 45000: Customer not found');
    }

    const txRes = db
      .prepare(
        `INSERT INTO transactions (customer_id, transaction_type, amount, points, transaction_date, description)
         VALUES (?, 'PURCHASE', ?, ?, ?, ?)`
      )
      .run(customerId, amount, points, nowIso, cleanDesc);

    const updated = db
      .prepare(`SELECT loyalty_tier FROM customers WHERE customer_id = ?`)
      .get(customerId) as { loyalty_tier: LoyaltyTier };

    db.exec('COMMIT');

    logSql(
      'CALL AddPurchaseAndPoints',
      `BEGIN IMMEDIATE;\nINSERT INTO transactions (customer_id, transaction_type, amount, points, description) VALUES (?, 'PURCHASE', ?, ?, ?);\n-- Trigger trg_after_transaction_insert updated tier=${updated.loyalty_tier}\nCOMMIT;`,
      'COMMIT',
      [customerId, amount, points, cleanDesc]
    );

    return {
      transaction_id: Number(txRes.lastInsertRowid),
      points_awarded: points,
      new_tier: updated.loyalty_tier,
    };
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error if transaction wasn't open
    }
    const message = err instanceof Error ? err.message : 'Transaction failed';
    logSql(
      'CALL AddPurchaseAndPoints',
      `BEGIN IMMEDIATE;\nINSERT INTO transactions (customer_id, transaction_type, amount, points) VALUES (?, 'PURCHASE', ?, ?);\n-- ${message}\nROLLBACK;`,
      'ROLLBACK',
      [customerId, amount, points]
    );
    throw err;
  }
}

export function redeemRewardAtomic(
  customerId: number,
  rewardId: number
): { redemption_id: number; redemption_code: string; remaining_points: number; reward_name: string } {
  const nowIso = new Date().toISOString();
  const code = generateRedemptionCode();

  try {
    db.exec('BEGIN IMMEDIATE');

    const reward = db
      .prepare(`SELECT reward_id, reward_name, points_required, stock_quantity, status FROM rewards WHERE reward_id = ?`)
      .get(rewardId) as Reward | undefined;

    if (!reward) {
      throw new Error('SQLSTATE 45000: Reward does not exist');
    }
    if (reward.status !== 'ACTIVE' || reward.stock_quantity <= 0) {
      throw new Error('SQLSTATE 45000: Reward is inactive or out of stock');
    }

    const cust = db
      .prepare(`SELECT customer_id, total_points_earned, total_points_redeemed FROM customers WHERE customer_id = ?`)
      .get(customerId) as { customer_id: number; total_points_earned: number; total_points_redeemed: number } | undefined;

    if (!cust) {
      throw new Error('SQLSTATE 45000: Customer not found');
    }

    const available = cust.total_points_earned - cust.total_points_redeemed;
    if (available < reward.points_required) {
      throw new Error(
        `SQLSTATE 45000: Insufficient loyalty points (Need ${reward.points_required}, Available ${available})`
      );
    }

    db.prepare(`UPDATE rewards SET stock_quantity = stock_quantity - 1 WHERE reward_id = ?`).run(rewardId);

    const rdmRes = db
      .prepare(
        `INSERT INTO redemptions (customer_id, reward_id, points_used, redemption_date, redemption_status, redemption_code)
         VALUES (?, ?, ?, ?, 'COMPLETED', ?)`
      )
      .run(customerId, rewardId, reward.points_required, nowIso, code);

    const updatedCust = db
      .prepare(`SELECT (total_points_earned - total_points_redeemed) AS remaining FROM customers WHERE customer_id = ?`)
      .get(customerId) as { remaining: number };

    db.exec('COMMIT');

    logSql(
      'CALL RedeemReward',
      `BEGIN IMMEDIATE;\nUPDATE rewards SET stock_quantity = stock_quantity - 1 WHERE reward_id = ?;\nINSERT INTO redemptions (customer_id, reward_id, points_used, redemption_code) VALUES (?, ?, ?, ?);\n-- Triggers updated points ledger & notifications\nCOMMIT;`,
      'COMMIT',
      [rewardId, customerId, rewardId, reward.points_required, code]
    );

    return {
      redemption_id: Number(rdmRes.lastInsertRowid),
      redemption_code: code,
      remaining_points: updatedCust.remaining,
      reward_name: reward.reward_name,
    };
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error if transaction wasn't open
    }
    const message = err instanceof Error ? err.message : 'Redemption failed';
    logSql(
      'CALL RedeemReward',
      `BEGIN IMMEDIATE;\n-- Attempted redemption for customer_id=?, reward_id=?\n-- ${message}\nROLLBACK;`,
      'ROLLBACK',
      [customerId, rewardId]
    );
    throw err;
  }
}

export function getAdminOverview(): AdminOverviewData {
  const totalCustomers = (db.prepare(`SELECT COUNT(*) AS cnt FROM customers`).get() as { cnt: number }).cnt;
  const totalPointsIssued = (
    db.prepare(`SELECT COALESCE(SUM(total_points_earned), 0) AS total FROM customers`).get() as { total: number }
  ).total;
  const activeRewards = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM rewards WHERE status = 'ACTIVE'`).get() as { cnt: number }
  ).cnt;
  const totalRedemptions = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM redemptions WHERE redemption_status = 'COMPLETED'`).get() as { cnt: number }
  ).cnt;
  const totalPurchaseVolume = (
    db
      .prepare(`SELECT COALESCE(SUM(amount), 0) AS vol FROM transactions WHERE transaction_type = 'PURCHASE'`)
      .get() as { vol: number }
  ).vol;

  const monthlySummary = db
    .prepare(`SELECT * FROM monthly_transaction_summary ORDER BY month_year DESC LIMIT 6`)
    .all() as MonthlySummaryRow[];
  monthlySummary.reverse();

  const topCustomers = db
    .prepare(`SELECT * FROM customer_loyalty_summary ORDER BY total_points_earned DESC LIMIT 5`)
    .all() as CustomerSummary[];

  const recentTransactions = db
    .prepare(
      `SELECT t.*, u.full_name AS customer_name
       FROM transactions t
       JOIN customers c ON c.customer_id = t.customer_id
       JOIN users u ON u.user_id = c.user_id
       ORDER BY t.transaction_date DESC, t.transaction_id DESC
       LIMIT 6`
    )
    .all() as TransactionRecord[];

  const lowStockRewards = db
    .prepare(`SELECT * FROM rewards WHERE stock_quantity <= 5 ORDER BY stock_quantity ASC, reward_id ASC`)
    .all() as Reward[];

  logSql(
    'SELECT OVERVIEW',
    `SELECT * FROM customer_loyalty_summary ORDER BY total_points_earned DESC LIMIT 5;\nSELECT * FROM monthly_transaction_summary;`,
    'OK'
  );

  return {
    kpis: {
      totalCustomers,
      totalPointsIssued,
      activeRewards,
      totalRedemptions,
      totalPurchaseVolume,
    },
    monthlySummary,
    topCustomers,
    recentTransactions,
    lowStockRewards,
  };
}

export function getCustomerDashboard(customerId: number): CustomerDashboardData | null {
  const summary = db
    .prepare(`SELECT * FROM customer_loyalty_summary WHERE customer_id = ?`)
    .get(customerId) as CustomerSummary | undefined;
  if (!summary) return null;

  const notifications = db
    .prepare(`SELECT * FROM notifications WHERE customer_id = ? ORDER BY notification_date DESC, notification_id DESC LIMIT 8`)
    .all(customerId) as NotificationItem[];

  const transactions = db
    .prepare(`SELECT * FROM transactions WHERE customer_id = ? ORDER BY transaction_date DESC, transaction_id DESC`)
    .all(customerId) as TransactionRecord[];

  const redemptions = db
    .prepare(
      `SELECT r.*, rw.reward_name
       FROM redemptions r
       JOIN rewards rw ON rw.reward_id = r.reward_id
       WHERE r.customer_id = ?
       ORDER BY r.redemption_date DESC, r.redemption_id DESC`
    )
    .all(customerId) as RedemptionRecord[];

  logSql(
    'SELECT CUSTOMER WALLET',
    `SELECT * FROM customer_loyalty_summary WHERE customer_id = ?;`,
    'OK',
    [customerId]
  );

  return { summary, notifications, transactions, redemptions };
}

export function listCustomers(search: string, tier: string): CustomerSummary[] {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (search.trim()) {
    conditions.push(`(lower(full_name) LIKE ? OR lower(email) LIKE ?)`);
    const q = `%${search.trim().toLowerCase()}%`;
    params.push(q, q);
  }
  if (tier && tier !== 'ALL') {
    conditions.push(`loyalty_tier = ?`);
    params.push(tier);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(`SELECT * FROM customer_loyalty_summary ${where} ORDER BY customer_id ASC`)
    .all(...params) as CustomerSummary[];
}

export function createCustomerAdmin(
  fullName: string,
  email: string,
  phone: string | null,
  tier: LoyaltyTier,
  initialPassword: string
): CustomerSummary {
  if (findAuthUserByEmail(email)) {
    throw new Error('A user with this email already exists.');
  }
  const pwHash = hashPassword(initialPassword);
  const today = new Date().toISOString().slice(0, 10);

  const tx = db.transaction(() => {
    const userRes = db
      .prepare(
        `INSERT INTO users (full_name, email, phone, password_hash, role, status, created_at)
         VALUES (?, ?, ?, ?, 'CUSTOMER', 'ACTIVE', ?)`
      )
      .run(fullName, email.toLowerCase(), phone, pwHash, today);

    const custRes = db
      .prepare(
        `INSERT INTO customers (user_id, loyalty_tier, registration_date, total_points_earned, total_points_redeemed)
         VALUES (?, ?, ?, 0, 0)`
      )
      .run(Number(userRes.lastInsertRowid), tier, today);

    return Number(custRes.lastInsertRowid);
  });

  const cid = tx();
  logSql(
    'INSERT CUSTOMER',
    `BEGIN IMMEDIATE;\nINSERT INTO users (full_name, email, role) VALUES (?, ?, 'CUSTOMER');\nINSERT INTO customers (user_id, loyalty_tier) VALUES (last_insert_rowid(), ?);\nCOMMIT;`,
    'COMMIT',
    [fullName, email.toLowerCase(), tier]
  );

  return db.prepare(`SELECT * FROM customer_loyalty_summary WHERE customer_id = ?`).get(cid) as CustomerSummary;
}

export function updateCustomerAdmin(
  customerId: number,
  fullName: string,
  phone: string | null,
  tier: LoyaltyTier,
  status: UserStatus
): CustomerSummary {
  const existing = db
    .prepare(`SELECT user_id FROM customers WHERE customer_id = ?`)
    .get(customerId) as { user_id: number } | undefined;
  if (!existing) {
    throw new Error('Customer not found.');
  }

  const tx = db.transaction(() => {
    db.prepare(`UPDATE users SET full_name = ?, phone = ?, status = ? WHERE user_id = ?`).run(
      fullName,
      phone,
      status,
      existing.user_id
    );
    db.prepare(`UPDATE customers SET loyalty_tier = ? WHERE customer_id = ?`).run(tier, customerId);
  });
  tx();

  logSql(
    'UPDATE CUSTOMER',
    `UPDATE users SET full_name = ?, status = ? WHERE user_id = ?;\nUPDATE customers SET loyalty_tier = ? WHERE customer_id = ?;`,
    'COMMIT',
    [fullName, status, existing.user_id, tier, customerId]
  );

  return db.prepare(`SELECT * FROM customer_loyalty_summary WHERE customer_id = ?`).get(customerId) as CustomerSummary;
}

export function deleteOrDeactivateCustomerAdmin(customerId: number): { mode: 'DELETED' | 'DEACTIVATED' } {
  const existing = db
    .prepare(`SELECT user_id FROM customers WHERE customer_id = ?`)
    .get(customerId) as { user_id: number } | undefined;
  if (!existing) {
    throw new Error('Customer not found.');
  }

  const txCount = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM transactions WHERE customer_id = ?`).get(customerId) as { cnt: number }
  ).cnt;

  if (txCount > 0) {
    db.prepare(`UPDATE users SET status = 'INACTIVE' WHERE user_id = ?`).run(existing.user_id);
    logSql(
      'UPDATE DEACTIVATE',
      `UPDATE users SET status = 'INACTIVE' WHERE user_id = ?; -- Preserved historical transactions`,
      'COMMIT',
      [existing.user_id]
    );
    return { mode: 'DEACTIVATED' };
  }

  db.prepare(`DELETE FROM users WHERE user_id = ?`).run(existing.user_id);
  logSql(
    'DELETE CUSTOMER',
    `DELETE FROM users WHERE user_id = ?; -- ON DELETE CASCADE removes customer row`,
    'COMMIT',
    [existing.user_id]
  );
  return { mode: 'DELETED' };
}

export function getCustomerHistory(customerId: number): {
  summary: CustomerSummary;
  transactions: TransactionRecord[];
  redemptions: RedemptionRecord[];
} | null {
  const summary = db
    .prepare(`SELECT * FROM customer_loyalty_summary WHERE customer_id = ?`)
    .get(customerId) as CustomerSummary | undefined;
  if (!summary) return null;

  const transactions = db
    .prepare(`SELECT * FROM transactions WHERE customer_id = ? ORDER BY transaction_date DESC, transaction_id DESC`)
    .all(customerId) as TransactionRecord[];

  const redemptions = db
    .prepare(
      `SELECT r.*, rw.reward_name
       FROM redemptions r
       JOIN rewards rw ON rw.reward_id = r.reward_id
       WHERE r.customer_id = ?
       ORDER BY r.redemption_date DESC, r.redemption_id DESC`
    )
    .all(customerId) as RedemptionRecord[];

  return { summary, transactions, redemptions };
}

export function listRewards(search: string, category: string): Reward[] {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (search.trim()) {
    conditions.push(`(lower(reward_name) LIKE ? OR lower(description) LIKE ?)`);
    const q = `%${search.trim().toLowerCase()}%`;
    params.push(q, q);
  }
  if (category && category !== 'ALL') {
    conditions.push(`reward_category = ?`);
    params.push(category);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.prepare(`SELECT * FROM rewards ${where} ORDER BY reward_id ASC`).all(...params) as Reward[];
}

export function createRewardAdmin(input: {
  reward_name: string;
  description: string;
  points_required: number;
  stock_quantity: number;
  reward_category: string;
  status: RewardStatus;
}): Reward {
  const finalStatus = normalizeRewardStatus(input.stock_quantity, input.status);
  const res = db
    .prepare(
      `INSERT INTO rewards (reward_name, description, points_required, stock_quantity, reward_category, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.reward_name,
      input.description,
      input.points_required,
      input.stock_quantity,
      input.reward_category,
      finalStatus
    );

  logSql(
    'INSERT REWARD',
    `INSERT INTO rewards (reward_name, points_required, stock_quantity, reward_category, status) VALUES (?, ?, ?, ?, ?);`,
    'COMMIT',
    [input.reward_name, input.points_required, input.stock_quantity, input.reward_category, finalStatus]
  );

  return db.prepare(`SELECT * FROM rewards WHERE reward_id = ?`).get(Number(res.lastInsertRowid)) as Reward;
}

export function updateRewardAdmin(
  rewardId: number,
  input: {
    reward_name: string;
    description: string;
    points_required: number;
    stock_quantity: number;
    reward_category: string;
    status: RewardStatus;
  }
): Reward {
  const existing = db.prepare(`SELECT reward_id FROM rewards WHERE reward_id = ?`).get(rewardId);
  if (!existing) throw new Error('Reward not found.');

  const finalStatus = normalizeRewardStatus(input.stock_quantity, input.status);
  db.prepare(
    `UPDATE rewards
     SET reward_name = ?, description = ?, points_required = ?, stock_quantity = ?, reward_category = ?, status = ?
     WHERE reward_id = ?`
  ).run(
    input.reward_name,
    input.description,
    input.points_required,
    input.stock_quantity,
    input.reward_category,
    finalStatus,
    rewardId
  );

  logSql(
    'UPDATE REWARD',
    `UPDATE rewards SET reward_name = ?, points_required = ?, stock_quantity = ?, status = ? WHERE reward_id = ?;`,
    'COMMIT',
    [input.reward_name, input.points_required, input.stock_quantity, finalStatus, rewardId]
  );

  return db.prepare(`SELECT * FROM rewards WHERE reward_id = ?`).get(rewardId) as Reward;
}

export function listTransactions(customerId: number | null, txType: string): TransactionRecord[] {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (customerId !== null) {
    conditions.push(`t.customer_id = ?`);
    params.push(customerId);
  }
  if (txType && txType !== 'ALL') {
    conditions.push(`t.transaction_type = ?`);
    params.push(txType);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(
      `SELECT t.*, u.full_name AS customer_name
       FROM transactions t
       JOIN customers c ON c.customer_id = t.customer_id
       JOIN users u ON u.user_id = c.user_id
       ${where}
       ORDER BY t.transaction_date DESC, t.transaction_id DESC`
    )
    .all(...params) as TransactionRecord[];
}

export function listRedemptions(customerId: number | null): RedemptionRecord[] {
  const where = customerId !== null ? `WHERE r.customer_id = ?` : '';
  const params = customerId !== null ? [customerId] : [];
  return db
    .prepare(
      `SELECT r.*, u.full_name AS customer_name, rw.reward_name
       FROM redemptions r
       JOIN customers c ON c.customer_id = r.customer_id
       JOIN users u ON u.user_id = c.user_id
       JOIN rewards rw ON rw.reward_id = r.reward_id
       ${where}
       ORDER BY r.redemption_date DESC, r.redemption_id DESC`
    )
    .all(...params) as RedemptionRecord[];
}

export function addFeedback(customerId: number, rating: number, comments: string): FeedbackItem {
  const nowIso = new Date().toISOString();
  const res = db
    .prepare(`INSERT INTO feedback (customer_id, rating, comments, created_at) VALUES (?, ?, ?, ?)`)
    .run(customerId, rating, comments, nowIso);

  logSql(
    'INSERT FEEDBACK',
    `INSERT INTO feedback (customer_id, rating, comments) VALUES (?, ?, ?);`,
    'COMMIT',
    [customerId, rating, comments]
  );

  return db
    .prepare(`SELECT * FROM feedback WHERE feedback_id = ?`)
    .get(Number(res.lastInsertRowid)) as FeedbackItem;
}

export function markNotificationRead(notificationId: number, customerId: number): void {
  db.prepare(`UPDATE notifications SET status = 'READ' WHERE notification_id = ? AND customer_id = ?`).run(
    notificationId,
    customerId
  );
}

export function getReportsData(): ReportsData {
  const tiers: LoyaltyTier[] = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'];
  const counts = db
    .prepare(`SELECT loyalty_tier AS tier, COUNT(*) AS count FROM customers GROUP BY loyalty_tier`)
    .all() as Array<{ tier: LoyaltyTier; count: number }>;

  const tierDistribution = tiers.map((t) => ({
    tier: t,
    count: counts.find((x) => x.tier === t)?.count ?? 0,
  }));

  const monthlyRedemptions = db
    .prepare(
      `SELECT substr(redemption_date, 1, 7) AS month, SUM(points_used) AS points, COUNT(*) AS count
       FROM redemptions
       WHERE redemption_status = 'COMPLETED'
       GROUP BY substr(redemption_date, 1, 7)
       ORDER BY month ASC`
    )
    .all() as Array<{ month: string; points: number; count: number }>;

  const topCustomers = db
    .prepare(`SELECT * FROM customer_loyalty_summary ORDER BY total_points_earned DESC LIMIT 10`)
    .all() as CustomerSummary[];

  const mostRedeemedRewards = db
    .prepare(`SELECT * FROM reward_redemption_summary WHERE times_redeemed >= 1`)
    .all() as ReportsData['mostRedeemedRewards'];

  const customersWithoutTransactions = db
    .prepare(
      `SELECT cls.*
       FROM customer_loyalty_summary cls
       WHERE NOT EXISTS (
         SELECT 1 FROM transactions t WHERE t.customer_id = cls.customer_id
       )
       ORDER BY cls.customer_id ASC`
    )
    .all() as CustomerSummary[];

  const recentFeedback = db
    .prepare(
      `SELECT f.*, u.full_name AS customer_name
       FROM feedback f
       JOIN customers c ON c.customer_id = f.customer_id
       JOIN users u ON u.user_id = c.user_id
       ORDER BY f.created_at DESC, f.feedback_id DESC
       LIMIT 10`
    )
    .all() as FeedbackItem[];

  logSql(
    'SELECT REPORTS',
    `SELECT loyalty_tier, COUNT(*) FROM customers GROUP BY loyalty_tier;\nSELECT * FROM reward_redemption_summary WHERE times_redeemed >= 1;\nSELECT * FROM customer_loyalty_summary cls WHERE NOT EXISTS (SELECT 1 FROM transactions t WHERE t.customer_id = cls.customer_id);`,
    'OK'
  );

  return {
    tierDistribution,
    monthlyRedemptions,
    topCustomers,
    mostRedeemedRewards,
    customersWithoutTransactions,
    recentFeedback,
  };
}

export function listSqlAuditLog(): SqlAuditEntry[] {
  return db.prepare(`SELECT * FROM sql_audit_log ORDER BY id DESC LIMIT 60`).all() as SqlAuditEntry[];
}

export function clearSqlAuditLog(): void {
  db.prepare(`DELETE FROM sql_audit_log`).run();
}
