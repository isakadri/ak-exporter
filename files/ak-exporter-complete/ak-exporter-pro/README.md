# AK Exporter — Full Stack Instagram Growth Service

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your values
```

### 3. Run the Server
```bash
npm start
# or for development with auto-reload:
npm run dev
```

### 4. Open in Browser
```
http://localhost:3000
```

---

## 🔐 Admin Login
- URL: `http://localhost:3000` → Click **Admin**
- Username: `admin`
- Password: `AKexporter@2024`

---

## 📁 Project Structure
```
ak-exporter-pro/
├── server.js              ← Main Express server
├── .env.example           ← Environment template (copy to .env)
├── package.json
├── db/
│   └── database.js        ← SQLite schema + prepared statements
├── routes/
│   ├── orders.js          ← Customer order APIs
│   └── admin.js           ← Admin APIs
├── services/
│   ├── whatsapp.js        ← WhatsApp notifications (CallMeBot)
│   └── upi.js             ← UPI QR code generation
├── public/
│   └── index.html         ← Full frontend (landing + admin + user panel)
└── data/
    └── akexporter.db      ← SQLite database (auto-created)
```

---

## 💳 UPI Payment Setup

1. Open `.env`
2. Set `UPI_ID=yourname@paytm` (or any UPI VPA)
3. Set `UPI_NAME=AK Exporter`
4. Restart the server

Customers will see:
- Live QR code to scan
- Direct UPI app deep links (PhonePe, GPay, Paytm)
- TXN ID submission form
- Admin gets notified via WhatsApp

**Optional: Razorpay (Auto Payment Verification)**
1. Create account at https://dashboard.razorpay.com
2. Get API keys from Settings > API Keys
3. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `.env`
4. Set webhook URL in Razorpay: `http://yourdomain.com/api/orders/razorpay-verify`

---

## 📱 WhatsApp Notifications Setup (FREE via CallMeBot)

**Step 1:** Save this number in WhatsApp: **+34 644 59 72 21** (name: CallMeBot)

**Step 2:** Send this exact message to that number:
```
I allow callmebot to send me messages
```

**Step 3:** You'll receive your API key reply in 1-2 minutes

**Step 4:** Update `.env`:
```
WHATSAPP_PHONE=919876543210   # Your number with country code (no +)
WHATSAPP_APIKEY=12345         # Key from CallMeBot
```

**What triggers notifications:**
- 🛒 New order placed → Admin notified instantly
- 💳 Payment submitted → Admin notified
- ✅ Status changes to processing/completed → Customer notified

---

## 🛠️ API Endpoints

### Customer APIs (Public)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/orders` | Place new order |
| GET | `/api/orders/my/:phone` | View own orders by phone |
| POST | `/api/orders/:id/payment` | Submit payment proof |

### Admin APIs (Requires login)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/admin/login` | Admin login |
| GET | `/api/admin/stats` | Dashboard stats |
| GET | `/api/admin/orders` | All orders (filterable) |
| PATCH | `/api/admin/orders/:id/status` | Update order status |
| GET | `/api/admin/payments` | All payment submissions |
| PATCH | `/api/admin/payments/:id/verify` | Verify/reject payment |
| GET | `/api/admin/settings` | Get settings |
| POST | `/api/admin/settings` | Update settings |
| GET | `/api/admin/export/csv` | Download CSV |

---

## 🌐 Deployment (Production)

### Deploy to VPS/Server (Recommended)
```bash
# Install PM2 for process management
npm install -g pm2

# Start with PM2
pm2 start server.js --name ak-exporter

# Auto-start on reboot
pm2 startup
pm2 save
```

### Deploy to Railway (Free Tier)
1. Push to GitHub
2. Connect Railway to your repo
3. Add environment variables in Railway dashboard
4. Deploy!

### Deploy to Render (Free Tier)
1. Push to GitHub
2. New Web Service on render.com
3. Build command: `npm install`
4. Start command: `node server.js`

---

## 💰 Pricing (Configurable in Admin Panel)
| Service | Rate |
|---------|------|
| Followers | ₹220 / 1,000 |
| Likes | ₹60 / 1,000 |
| Views | ₹40 / 1,000 |
| Comments | ₹150 / 100 |

---

## 🗄️ Database
- SQLite via `better-sqlite3`
- Auto-created at `./data/akexporter.db`
- Tables: `orders`, `users`, `payments`, `admins`, `settings`
- Backup: just copy the `.db` file

---

## 📞 Support
WhatsApp: +91 98765 43210
Email: support@akexporter.com
