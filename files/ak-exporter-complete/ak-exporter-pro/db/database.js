// db/database.js - SQLite Database Setup
const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, '../data/akexporter.db');

// Ensure data directory exists
const fs = require('fs');
if (!fs.existsSync(path.join(__dirname, '../data'))) {
  fs.mkdirSync(path.join(__dirname, '../data'), { recursive: true });
}

const db = new Database(DB_PATH);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// =============================================
// CREATE TABLES
// =============================================
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    phone      TEXT NOT NULL UNIQUE,
    email      TEXT,
    password   TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS orders (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER,
    name           TEXT NOT NULL,
    phone          TEXT NOT NULL,
    instagram      TEXT NOT NULL,
    service        TEXT NOT NULL,
    quantity       INTEGER NOT NULL,
    amount         REAL NOT NULL,
    post_link      TEXT,
    notes          TEXT,
    status         TEXT DEFAULT 'pending',
    payment_status TEXT DEFAULT 'unpaid',
    payment_method TEXT,
    txn_id         TEXT,
    upi_ref        TEXT,
    razorpay_id    TEXT,
    whatsapp_sent  INTEGER DEFAULT 0,
    created_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS admins (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    username   TEXT NOT NULL UNIQUE,
    password   TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS payments (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id     INTEGER NOT NULL,
    amount       REAL NOT NULL,
    method       TEXT,
    upi_id       TEXT,
    txn_id       TEXT,
    screenshot   TEXT,
    status       TEXT DEFAULT 'pending',
    verified_by  TEXT,
    verified_at  DATETIME,
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id)
  );

  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT
  );
`);

// Insert default admin if not exists
const adminExists = db.prepare('SELECT id FROM admins WHERE username = ?').get('admin');
if (!adminExists) {
  const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'AKexporter@2024', 10);
  db.prepare('INSERT OR IGNORE INTO admins (username, password) VALUES (?, ?)').run('admin', hash);
  console.log('✅ Default admin created: admin / AKexporter@2024');
}

// Insert default settings
const defaultSettings = [
  ['price_followers', '220'],
  ['price_likes', '60'],
  ['price_views', '40'],
  ['price_comments', '150'],
  ['upi_id', process.env.UPI_ID || 'yourname@paytm'],
  ['upi_name', process.env.UPI_NAME || 'AK Exporter'],
  ['whatsapp_enabled', 'true'],
];
const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
defaultSettings.forEach(([k, v]) => insertSetting.run(k, v));

// =============================================
// PREPARED STATEMENTS
// =============================================
const stmts = {
  // Orders
  createOrder: db.prepare(`
    INSERT INTO orders (name, phone, instagram, service, quantity, amount, post_link, notes, user_id)
    VALUES (@name, @phone, @instagram, @service, @quantity, @amount, @post_link, @notes, @user_id)
  `),
  getOrders: db.prepare('SELECT * FROM orders ORDER BY created_at DESC'),
  getOrderById: db.prepare('SELECT * FROM orders WHERE id = ?'),
  getOrdersByPhone: db.prepare('SELECT * FROM orders WHERE phone = ? ORDER BY created_at DESC'),
  updateOrderStatus: db.prepare('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'),
  updatePaymentStatus: db.prepare('UPDATE orders SET payment_status = ?, txn_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'),
  markWhatsappSent: db.prepare('UPDATE orders SET whatsapp_sent = 1 WHERE id = ?'),

  // Users
  createUser: db.prepare('INSERT OR IGNORE INTO users (name, phone) VALUES (?, ?)'),
  getUserByPhone: db.prepare('SELECT * FROM users WHERE phone = ?'),

  // Payments
  createPayment: db.prepare(`
    INSERT INTO payments (order_id, amount, method, upi_id, txn_id, screenshot)
    VALUES (@order_id, @amount, @method, @upi_id, @txn_id, @screenshot)
  `),
  getPayments: db.prepare('SELECT p.*, o.name, o.phone, o.instagram FROM payments p JOIN orders o ON p.order_id = o.id ORDER BY p.created_at DESC'),
  updatePayment: db.prepare('UPDATE payments SET status = ?, verified_by = ?, verified_at = CURRENT_TIMESTAMP WHERE id = ?'),

  // Admin
  getAdmin: db.prepare('SELECT * FROM admins WHERE username = ?'),

  // Stats
  getStats: db.prepare(`
    SELECT
      COUNT(*) as total_orders,
      SUM(amount) as total_revenue,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) as processing,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
      SUM(CASE WHEN payment_status = 'paid' THEN amount ELSE 0 END) as paid_revenue,
      SUM(CASE WHEN DATE(created_at) = DATE('now') THEN 1 ELSE 0 END) as today_orders
    FROM orders
  `),

  // Settings
  getSetting: db.prepare('SELECT value FROM settings WHERE key = ?'),
  setSetting: db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)'),
  getAllSettings: db.prepare('SELECT * FROM settings'),
};

module.exports = { db, stmts };
