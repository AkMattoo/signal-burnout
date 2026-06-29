require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const cron = require('node-cron');
const { init } = require('./models/db');
const apiRoutes = require('./routes/api');
const pushRoutes = require('./routes/push');

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ─────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // handled by nginx in prod
}));

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',');
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.some(o => origin.startsWith(o.trim()))) return cb(null, true);
    cb(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  credentials: true,
}));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false }));
app.use(express.json({ limit: '50kb' }));

// ── Routes ─────────────────────────────────────────────────────────────
app.get('/health', (_, res) => res.json({ status: 'ok', ts: Date.now(), env: process.env.NODE_ENV }));
app.get('/api/vapid-public-key', (_, res) => {
  res.json({ key: process.env.VAPID_PUBLIC_KEY || '' });
});
app.use('/api', apiRoutes);
app.use('/api', pushRoutes);

// ── 404 / Error ────────────────────────────────────────────────────────
app.use((_, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

// ── Cron Jobs ──────────────────────────────────────────────────────────
function startCronJobs() {
  if (!process.env.VAPID_PUBLIC_KEY) {
    console.log('[cron] VAPID keys not set — skipping push cron jobs');
    return;
  }

  const { sendDailyReminders, sendWeeklyDigest } = require('./services/pushService');

  // Daily reminder at 8:30pm (server time — set TZ env to match your users)
  cron.schedule('30 20 * * *', async () => {
    console.log('[cron] firing daily reminders');
    try { await sendDailyReminders(); } catch (e) { console.error('[cron] reminder error:', e.message); }
  });

  // Weekly digest every Sunday at 6pm
  cron.schedule('0 18 * * 0', async () => {
    console.log('[cron] firing weekly digest');
    try { await sendWeeklyDigest(); } catch (e) { console.error('[cron] digest error:', e.message); }
  });

  console.log('[cron] push notification jobs scheduled');
}

// ── Boot ───────────────────────────────────────────────────────────────
init().then(() => {
  app.listen(PORT, () => {
    console.log(`🔥 Burnout API → http://localhost:${PORT}`);
    startCronJobs();
  });
}).catch(err => {
  console.error('Failed to init DB:', err);
  process.exit(1);
});
