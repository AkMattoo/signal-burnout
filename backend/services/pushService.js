const webpush = require('web-push');
const { init, run, get, all } = require('../models/db');
const { analyzeLogs } = require('./burnoutEngine');

webpush.setVapidDetails(
  'mailto:' + (process.env.VAPID_EMAIL || 'signal@burnout.app'),
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

// Send a push to a single subscription object
async function sendPush(sub, payload) {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload)
    );
    return true;
  } catch (err) {
    if (err.statusCode === 410 || err.statusCode === 404) {
      // Subscription expired — remove it
      run('DELETE FROM push_subscriptions WHERE endpoint = ?', [sub.endpoint]);
    }
    return false;
  }
}

// Daily reminder at 8:30pm — "hey, log today"
async function sendDailyReminders() {
  await init();
  const today = new Date().toISOString().split('T')[0];
  // Get all users who haven't logged today
  const subs = all(`
    SELECT ps.*, u.name
    FROM push_subscriptions ps
    JOIN users u ON u.id = ps.user_id
    WHERE ps.notify_daily_reminder = 1
    AND ps.user_id NOT IN (
      SELECT user_id FROM daily_logs WHERE log_date = ?
    )
  `, [today]);

  let sent = 0;
  for (const sub of subs) {
    const ok = await sendPush(sub, {
      title: '📡 Signal — log today?',
      body: `Hey ${sub.name}, takes 60 seconds. Your patterns can't predict without data.`,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-72.png',
      tag: 'daily-reminder',
      renotify: false,
      data: { url: '/log' },
      actions: [
        { action: 'log', title: 'Log now' },
        { action: 'dismiss', title: 'Later' },
      ]
    });
    if (ok) sent++;
  }
  console.log(`[push] daily reminders: ${sent}/${subs.length} sent`);
  return sent;
}

// Risk spike alert — fires whenever a new log pushes score into elevated/critical
async function sendRiskAlert(userId, score) {
  await init();
  if (score.riskLevel !== 'elevated' && score.riskLevel !== 'critical') return;

  const subs = all(`
    SELECT * FROM push_subscriptions
    WHERE user_id = ? AND notify_risk_spike = 1
  `, [userId]);

  const EMOJI = { elevated: '🟠', critical: '🔴' };
  const URGENCY = { elevated: 'Your burnout risk is elevated.', critical: '⚠️ High burnout risk detected.' };

  for (const sub of subs) {
    await sendPush(sub, {
      title: `${EMOJI[score.riskLevel]} Signal — ${URGENCY[score.riskLevel]}`,
      body: score.recommendation,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-72.png',
      tag: 'risk-alert',
      renotify: true,
      vibrate: score.riskLevel === 'critical' ? [200, 100, 200, 100, 400] : [200, 100, 200],
      data: { url: '/' },
      actions: [
        { action: 'view', title: 'See my score' },
      ]
    });
  }
}

// Weekly digest — Sunday evening summary
async function sendWeeklyDigest() {
  await init();
  const users = all('SELECT DISTINCT user_id FROM push_subscriptions WHERE notify_daily_reminder = 1');

  for (const { user_id } of users) {
    const logs = all(
      'SELECT * FROM daily_logs WHERE user_id = ? ORDER BY log_date DESC LIMIT 7',
      [user_id]
    );
    if (logs.length < 3) continue;

    const score = analyzeLogs(logs);
    if (!score) continue;

    const subs = all('SELECT * FROM push_subscriptions WHERE user_id = ?', [user_id]);
    const user = get('SELECT name FROM users WHERE id = ?', [user_id]);
    const avgSleep = logs.filter(l => l.sleep_hours).reduce((a, b) => a + b.sleep_hours, 0) / logs.filter(l => l.sleep_hours).length;

    for (const sub of subs) {
      await sendPush(sub, {
        title: `📊 Weekly signal for ${user?.name || 'you'}`,
        body: `Risk: ${score.score}/100 (${score.riskLevel}) · Avg sleep: ${avgSleep.toFixed(1)}h · ${logs.length} days logged`,
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-72.png',
        tag: 'weekly-digest',
        data: { url: '/insights' },
      });
    }
  }
}

module.exports = { sendDailyReminders, sendRiskAlert, sendWeeklyDigest, sendPush };
