// routes/orders.js
const express = require('express');
const router = express.Router();
const { stmts } = require('../db/database');
const { notifyNewOrder, notifyCustomer } = require('../services/whatsapp');
const { generateUPIQR, createRazorpayOrder } = require('../services/upi');

const PRICES = {
  followers: { rate: 220, unit: 1000 },
  likes:     { rate: 60,  unit: 1000 },
  views:     { rate: 40,  unit: 1000 },
  comments:  { rate: 150, unit: 100  },
};

function calcAmount(service, qty) {
  const p = PRICES[service];
  if (!p) return 0;
  return Math.ceil((qty / p.unit) * p.rate);
}

// POST /api/orders - place new order
router.post('/', async (req, res) => {
  try {
    const { name, phone, instagram, service, quantity, post_link, notes } = req.body;

    // Validation
    if (!name || !phone || !instagram || !service || !quantity)
      return res.status(400).json({ error: 'Missing required fields' });

    if (!PRICES[service])
      return res.status(400).json({ error: 'Invalid service' });

    const qty = parseInt(quantity);
    if (isNaN(qty) || qty < 100)
      return res.status(400).json({ error: 'Minimum quantity is 100' });

    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10)
      return res.status(400).json({ error: 'Invalid phone number' });

    const amount = calcAmount(service, qty);

    // Create/get user
    stmts.createUser.run(name, cleanPhone);
    const user = stmts.getUserByPhone.get(cleanPhone);

    // Create order
    const result = stmts.createOrder.run({
      name, phone: cleanPhone, instagram: instagram.replace('@', ''),
      service, quantity: qty, amount,
      post_link: post_link || null, notes: notes || null,
      user_id: user?.id || null
    });

    const order = stmts.getOrderById.get(result.lastInsertRowid);

    // Generate UPI QR
    const upiData = await generateUPIQR(amount, order.id);

    // Try Razorpay (optional)
    const rzpOrder = await createRazorpayOrder(amount, order.id);

    // Send WhatsApp to admin
    notifyNewOrder(order).then(r => {
      if (r.success) stmts.markWhatsappSent.run(order.id);
    }).catch(() => {});

    res.json({
      success: true,
      order,
      upi: upiData,
      razorpay: rzpOrder ? {
        order_id: rzpOrder.id,
        amount: rzpOrder.amount,
        key: process.env.RAZORPAY_KEY_ID
      } : null
    });

  } catch (err) {
    console.error('Order error:', err);
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

// GET /api/orders/my/:phone - customer order history
router.get('/my/:phone', (req, res) => {
  try {
    const phone = req.params.phone.replace(/\D/g, '');
    const orders = stmts.getOrdersByPhone.all(phone);
    if (!orders.length)
      return res.status(404).json({ error: 'No orders found for this number' });
    res.json({ success: true, orders });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/orders/:id/payment - submit payment proof
router.post('/:id/payment', async (req, res) => {
  try {
    const { txn_id, method, screenshot } = req.body;
    const order = stmts.getOrderById.get(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    // Save payment record
    stmts.createPayment.run({
      order_id: order.id,
      amount: order.amount,
      method: method || 'UPI',
      upi_id: process.env.UPI_ID,
      txn_id: txn_id || null,
      screenshot: screenshot || null,
    });

    // Update order payment status
    stmts.updatePaymentStatus.run('verification_pending', txn_id, order.id);

    // Notify admin via WhatsApp
    const { notifyPayment } = require('../services/whatsapp');
    notifyPayment(order, { amount: order.amount, method, txn_id }).catch(() => {});

    res.json({ success: true, message: 'Payment submitted for verification' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/orders/razorpay-verify - Razorpay webhook
router.post('/razorpay-verify', express.raw({ type: 'application/json' }), (req, res) => {
  try {
    const crypto = require('crypto');
    const secret = process.env.RAZORPAY_KEY_SECRET;
    const sig = req.headers['x-razorpay-signature'];
    const hash = crypto.createHmac('sha256', secret).update(req.body).digest('hex');

    if (hash === sig) {
      const payload = JSON.parse(req.body);
      if (payload.event === 'payment.captured') {
        const notes = payload.payload.payment.entity.notes;
        if (notes?.order_id) {
          stmts.updatePaymentStatus.run('paid', payload.payload.payment.entity.id, notes.order_id);
          stmts.updateOrderStatus.run('processing', notes.order_id);
        }
      }
    }
    res.json({ status: 'ok' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
