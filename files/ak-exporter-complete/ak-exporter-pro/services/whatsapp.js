// services/whatsapp.js - WhatsApp Notification via CallMeBot (FREE)
const axios = require('axios');

/**
 * WHATSAPP SETUP INSTRUCTIONS (CallMeBot - FREE):
 * 1. Save +34 644 59 72 21 as "CallMeBot" in your WhatsApp contacts
 * 2. Send message: "I allow callmebot to send me messages"
 * 3. You'll receive your API key within minutes
 * 4. Set WHATSAPP_PHONE and WHATSAPP_APIKEY in .env
 *
 * Alternatively use Twilio WhatsApp sandbox for testing.
 */

const SERVICE_LABELS = {
  followers: 'Instagram Followers',
  likes: 'Instagram Likes',
  views: 'Instagram Views',
  comments: 'Instagram Comments',
};

async function sendWhatsApp(phone, message) {
  const apiKey = process.env.WHATSAPP_APIKEY;
  const adminPhone = process.env.WHATSAPP_PHONE;

  if (!apiKey || apiKey === 'your_callmebot_api_key_here') {
    console.log('⚠️  WhatsApp not configured. Message that would be sent:');
    console.log('📱 To:', adminPhone || phone);
    console.log('💬 Msg:', message);
    return { success: false, reason: 'not_configured' };
  }

  try {
    const encoded = encodeURIComponent(message);
    const targetPhone = phone || adminPhone;
    const url = `https://api.callmebot.com/whatsapp.php?phone=${targetPhone}&text=${encoded}&apikey=${apiKey}`;
    const res = await axios.get(url, { timeout: 10000 });
    console.log('✅ WhatsApp sent to', targetPhone);
    return { success: true, response: res.data };
  } catch (err) {
    console.error('❌ WhatsApp error:', err.message);
    return { success: false, error: err.message };
  }
}

// Notify admin about new order
async function notifyNewOrder(order) {
  const label = SERVICE_LABELS[order.service] || order.service;
  const message = `
🛒 *NEW ORDER - AK Exporter*

📋 Order #${order.id}
👤 Name: ${order.name}
📱 Phone: ${order.phone}
📸 Instagram: @${order.instagram.replace('@','')}
🎯 Service: ${label}
🔢 Quantity: ${Number(order.quantity).toLocaleString()}
💰 Amount: ₹${order.amount}
🔗 Link: ${order.post_link || 'Not provided'}
📝 Notes: ${order.notes || 'None'}
💳 Payment: ${order.payment_status}

⏰ ${new Date().toLocaleString('en-IN')}
  `.trim();

  return await sendWhatsApp(process.env.WHATSAPP_PHONE, message);
}

// Notify customer their order status changed
async function notifyCustomer(phone, order, newStatus) {
  const label = SERVICE_LABELS[order.service] || order.service;
  const statusEmoji = { pending: '⏳', processing: '⚙️', completed: '✅', cancelled: '❌' };
  const emoji = statusEmoji[newStatus] || '📋';

  const message = `
${emoji} *AK Exporter - Order Update*

Your order #${order.id} has been updated!
📦 Service: ${label}
🔢 Quantity: ${Number(order.quantity).toLocaleString()}
💰 Amount: ₹${order.amount}
📊 Status: *${newStatus.toUpperCase()}*

${newStatus === 'completed' ? '🎉 Your order is delivered! Check your Instagram.' : ''}
${newStatus === 'processing' ? '⚡ We are working on your order now!' : ''}

Thank you for choosing AK Exporter! 🙏
  `.trim();

  return await sendWhatsApp(phone, message);
}

// Notify admin about new payment
async function notifyPayment(order, payment) {
  const message = `
💳 *PAYMENT RECEIVED - AK Exporter*

Order #${order.id}
👤 ${order.name} | ${order.phone}
💰 Amount: ₹${payment.amount}
🏦 Method: ${payment.method || 'UPI'}
🔑 TXN ID: ${payment.txn_id || 'N/A'}

Please verify and update order status.
  `.trim();

  return await sendWhatsApp(process.env.WHATSAPP_PHONE, message);
}

module.exports = { sendWhatsApp, notifyNewOrder, notifyCustomer, notifyPayment };
