const express = require('express');
const { init, run, get, all } = require('../models/db');
const { sendDailyReminders } = require('../services/pushService');

const router = express.Router();

// Save a push subscription for a user
router.post('/subscribe/:userId', async (req, res) => {
  await init();
  const { userId } = req.params;
  const { subscription, notify_daily_reminder = 1, notify_risk_spike = 1 } = req.body;

  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    return res.status(400).json({ error: 'Invalid subscription object' });
  }

  const user = get('SELECT id FROM users WHERE id = ?', [userId]);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const existing = get('SELECT id FROM push_subscriptions WHERE endpoint = ?', [subscription.endpoint]);
  if (existing) {
    run(`UPDATE push_subscriptions SET
      user_id=?, p256dh=?, auth=?,
      notify_daily_reminder=?, notify_risk_spike=?
      WHERE endpoint=?`,
      [userId, subscription.keys.p256dh, subscription.keys.auth,
       notify_daily_reminder ? 1 : 0, notify_risk_spike ? 1 : 0,
       subscription.endpoint]);
  } else {
    run(`INSERT INTO push_subscriptions
      (user_id, endpoint, p256dh, auth, notify_daily_reminder, notify_risk_spike)
      VALUES (?,?,?,?,?,?)`,
      [userId, subscription.endpoint, subscription.keys.p256dh, subscription.keys.auth,
       notify_daily_reminder ? 1 : 0, notify_risk_spike ? 1 : 0]);
  }

  res.json({ ok: true });
});

// Remove subscription (user turns off notifications)
router.delete('/subscribe/:userId', async (req, res) => {
  await init();
  const { endpoint } = req.body;
  if (!endpoint) return res.status(400).json({ error: 'endpoint required' });
  run('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?', [req.params.userId, endpoint]);
  res.json({ ok: true });
});

// Get subscription status for a user
router.get('/subscribe/:userId/status', async (req, res) => {
  await init();
  const subs = all('SELECT id, notify_daily_reminder, notify_risk_spike FROM push_subscriptions WHERE user_id = ?', [req.params.userId]);
  res.json({ subscribed: subs.length > 0, count: subs.length, settings: subs[0] || null });
});

// Update notification preferences
router.patch('/subscribe/:userId/settings', async (req, res) => {
  await init();
  const { notify_daily_reminder, notify_risk_spike } = req.body;
  run(`UPDATE push_subscriptions SET notify_daily_reminder=?, notify_risk_spike=? WHERE user_id=?`,
    [notify_daily_reminder ? 1 : 0, notify_risk_spike ? 1 : 0, req.params.userId]);
  res.json({ ok: true });
});

// Manual trigger for testing (dev only)
router.post('/push/test/:userId', async (req, res) => {
  if (process.env.NODE_ENV === 'production') return res.status(403).json({ error: 'dev only' });
  await init();
  const { sendPush } = require('../services/pushService');
  const subs = all('SELECT * FROM push_subscriptions WHERE user_id = ?', [req.params.userId]);
  if (!subs.length) return res.status(404).json({ error: 'No subscriptions' });
  const results = await Promise.all(subs.map(sub => sendPush(sub, {
    title: '📡 Signal test notification',
    body: 'Push notifications are working correctly.',
    icon: '/icons/icon-192.png',
    tag: 'test',
    data: { url: '/' },
  })));
  res.json({ sent: results.filter(Boolean).length, total: subs.length });
});

module.exports = router;
