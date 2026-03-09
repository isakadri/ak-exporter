// routes/admin.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { stmts } = require('../db/database');
const { notifyCustomer } = require('../services/whatsapp');

// Middleware: require admin session
function requireAdmin(req, res, next) {
  if (req.session?.isAdmin) return next();
  return res.status(401).json({ error: 'Unauthorized. Please login.' });
}

// POST /api/admin/login
router.post('/login', (req, res) => {
  try {
    const { username, password } = req.body;
    const admin = stmts.getAdmin.get(username);
    if (!admin) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = bcrypt.compareSync(password, admin.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    req.session.isAdmin = true;
    req.session.adminId = admin.id;
    req.session.adminUsername = admin.username;
    res.json({ success: true, username: admin.username });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/logout
router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// GET /api/admin/stats
router.get('/stats', requireAdmin, (req, res) => {
  const stats = stmts.getStats.get();
  res.json({ success: true, stats });
});

// GET /api/admin/orders
router.get('/orders', requireAdmin, (req, res) => {
  const { status, payment, search, limit = 100, offset = 0 } = req.query;
  const { db } = require('../db/database');

  let query = 'SELECT * FROM orders WHERE 1=1';
  const params = [];

  if (status) { query += ' AND status = ?'; params.push(status); }
  if (payment) { query += ' AND payment_status = ?'; params.push(payment); }
  if (search) {
    query += ' AND (name LIKE ? OR phone LIKE ? OR instagram LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  const orders = db.prepare(query).all(...params);
  const total = db.prepare('SELECT COUNT(*) as c FROM orders').get().c;
  res.json({ success: true, orders, total });
});

// PATCH /api/admin/orders/:id/status
router.patch('/orders/:id/status', requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'processing', 'completed', 'cancelled'];
    if (!validStatuses.includes(status))
      return res.status(400).json({ error: 'Invalid status' });

    const order = stmts.getOrderById.get(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    stmts.updateOrderStatus.run(status, order.id);

    // Notify customer via WhatsApp
    if (['completed', 'processing', 'cancelled'].includes(status)) {
      notifyCustomer(order.phone, order, status).catch(() => {});
    }

    res.json({ success: true, message: `Order ${order.id} marked as ${status}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/orders/:id/payment
router.patch('/orders/:id/payment', requireAdmin, (req, res) => {
  try {
    const { payment_status, txn_id } = req.body;
    stmts.updatePaymentStatus.run(payment_status, txn_id || null, req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/payments
router.get('/payments', requireAdmin, (req, res) => {
  const payments = stmts.getPayments.all();
  res.json({ success: true, payments });
});

// PATCH /api/admin/payments/:id/verify
router.patch('/payments/:id/verify', requireAdmin, (req, res) => {
  try {
    const { status } = req.body; // 'verified' or 'rejected'
    const { db } = require('../db/database');
    stmts.updatePayment.run(status, req.session.adminUsername, req.params.id);

    // If verified, update order payment status
    if (status === 'verified') {
      const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(req.params.id);
      if (payment) {
        stmts.updatePaymentStatus.run('paid', payment.txn_id, payment.order_id);
        stmts.updateOrderStatus.run('processing', payment.order_id);
      }
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/settings
router.get('/settings', requireAdmin, (req, res) => {
  const settings = stmts.getAllSettings.all();
  const obj = {};
  settings.forEach(s => obj[s.key] = s.value);
  res.json({ success: true, settings: obj });
});

// POST /api/admin/settings
router.post('/settings', requireAdmin, (req, res) => {
  try {
    Object.entries(req.body).forEach(([k, v]) => stmts.setSetting.run(k, String(v)));
    res.json({ success: true, message: 'Settings saved' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/export/csv
router.get('/export/csv', requireAdmin, (req, res) => {
  const orders = stmts.getOrders.all();
  const headers = ['ID','Name','Phone','Instagram','Service','Quantity','Amount','Payment','TXN ID','Status','Post Link','Notes','Date'];
  const rows = orders.map(o => [
    o.id, o.name, o.phone, '@'+o.instagram, o.service, o.quantity,
    o.amount, o.payment_status, o.txn_id||'', o.status,
    o.post_link||'', o.notes||'', o.created_at
  ]);
  const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=ak_exporter_orders.csv');
  res.send(csv);
});

// GET /api/admin/check - check if logged in
router.get('/check', (req, res) => {
  res.json({ isAdmin: !!req.session?.isAdmin });
});

module.exports = router;
