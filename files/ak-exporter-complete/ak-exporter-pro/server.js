// server.js - AK Exporter Main Server
require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// =============================================
// MIDDLEWARE
// =============================================
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'ak-exporter-secret-change-this',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // set true if using HTTPS
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// =============================================
// ROUTES
// =============================================
app.use('/api/orders', require('./routes/orders'));
app.use('/api/admin', require('./routes/admin'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), service: 'AK Exporter' });
});

// Serve main HTML for all other routes (SPA)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// =============================================
// START SERVER
// =============================================
app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════╗');
  console.log('║      AK EXPORTER - SERVER STARTED        ║');
  console.log('╚══════════════════════════════════════════╝');
  console.log(`🚀 Running at: http://localhost:${PORT}`);
  console.log(`🔐 Admin panel: http://localhost:${PORT} → click Admin Login`);
  console.log(`📋 Admin credentials: admin / AKexporter@2024`);
  console.log(`💾 Database: ./data/akexporter.db`);
  console.log('');
  console.log('📱 WhatsApp: Set WHATSAPP_PHONE and WHATSAPP_APIKEY in .env');
  console.log('💳 UPI:      Set UPI_ID and UPI_NAME in .env');
  console.log('');
});

module.exports = app;
