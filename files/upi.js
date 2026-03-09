// services/upi.js - UPI Payment Integration
const QRCode = require('qrcode');

/**
 * UPI DEEP LINK FORMAT:
 * upi://pay?pa=UPI_ID&pn=NAME&am=AMOUNT&cu=INR&tn=DESCRIPTION
 *
 * Works with: PhonePe, Google Pay, Paytm, BHIM, and all UPI apps
 *
 * RAZORPAY INTEGRATION (Optional - for auto-verification):
 * 1. Create account at https://dashboard.razorpay.com
 * 2. Get API keys from Settings > API Keys
 * 3. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env
 */

function buildUPILink(amount, orderId, upiId, upiName) {
  const description = encodeURIComponent(`AK Exporter Order #${orderId}`);
  const name = encodeURIComponent(upiName || 'AK Exporter');
  return `upi://pay?pa=${upiId}&pn=${name}&am=${amount}&cu=INR&tn=${description}&tr=AKE${orderId}`;
}

async function generateUPIQR(amount, orderId) {
  const upiId = process.env.UPI_ID || 'yourname@paytm';
  const upiName = process.env.UPI_NAME || 'AK Exporter';

  const upiLink = buildUPILink(amount, orderId, upiId, upiName);

  try {
    const qrDataURL = await QRCode.toDataURL(upiLink, {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      quality: 0.95,
      margin: 2,
      color: { dark: '#000000', light: '#FFFFFF' },
      width: 300,
    });
    return { upiLink, qrDataURL, upiId, upiName };
  } catch (err) {
    console.error('QR generation error:', err);
    return { upiLink, qrDataURL: null, upiId, upiName };
  }
}

// Razorpay payment order creation (optional)
async function createRazorpayOrder(amount, orderId) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || keyId.includes('xxxx')) {
    return null; // Razorpay not configured
  }

  try {
    const axios = require('axios');
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const res = await axios.post('https://api.razorpay.com/v1/orders', {
      amount: amount * 100, // paise
      currency: 'INR',
      receipt: `AKE${orderId}`,
      notes: { order_id: orderId, platform: 'ak-exporter' }
    }, {
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' }
    });
    return res.data;
  } catch (err) {
    console.error('Razorpay error:', err.message);
    return null;
  }
}

// UPI payment apps deep links for mobile
function getUPIApps(upiLink) {
  const encoded = encodeURIComponent(upiLink);
  return [
    { name: 'PhonePe', icon: '📲', link: `phonepe://pay?${upiLink.split('?')[1]}` },
    { name: 'Google Pay', icon: '🔵', link: `tez://upi/pay?${upiLink.split('?')[1]}` },
    { name: 'Paytm', icon: '💙', link: `paytmmp://pay?${upiLink.split('?')[1]}` },
    { name: 'Any UPI App', icon: '🏦', link: upiLink },
  ];
}

module.exports = { generateUPIQR, buildUPILink, createRazorpayOrder, getUPIApps };
