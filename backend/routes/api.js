const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { init, run, get, all } = require("../models/db");
const { analyzeLogs } = require('../services/burnoutEngine');

const router = express.Router();

// ── Users ──────────────────────────────────────────────────────────────
router.post('/users', async (req, res) => {
  await init();
  const { name } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Name is required' });
  const id = uuidv4();
  run('INSERT INTO users (id, name) VALUES (?, ?)', [id, name.trim()]);
  res.status(201).json({ id, name: name.trim() });
});

router.get('/users/:id', async (req, res) => {
  await init();
  const user = get('SELECT * FROM users WHERE id = ?', [req.params.id]);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// ── Daily Logs ─────────────────────────────────────────────────────────
router.post('/logs/:userId', async (req, res) => {
  await init();
  const { userId } = req.params;
  const user = get('SELECT id FROM users WHERE id = ?', [userId]);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const {
    log_date, sleep_hours, sleep_quality, screen_time_hours,
    work_output_score, takeout_ordered, social_interactions,
    exercise_minutes, mood_score, notes,
  } = req.body;
  if (!log_date) return res.status(400).json({ error: 'log_date required (YYYY-MM-DD)' });

  // Check if row exists
  const existing = get('SELECT id FROM daily_logs WHERE user_id = ? AND log_date = ?', [userId, log_date]);
  if (existing) {
    run(`UPDATE daily_logs SET
      sleep_hours=?, sleep_quality=?, screen_time_hours=?, work_output_score=?,
      takeout_ordered=?, social_interactions=?, exercise_minutes=?, mood_score=?, notes=?
      WHERE user_id=? AND log_date=?`,
      [sleep_hours, sleep_quality, screen_time_hours, work_output_score,
       takeout_ordered ? 1 : 0, social_interactions, exercise_minutes, mood_score, notes,
       userId, log_date]);
  } else {
    run(`INSERT INTO daily_logs
      (user_id, log_date, sleep_hours, sleep_quality, screen_time_hours,
       work_output_score, takeout_ordered, social_interactions, exercise_minutes, mood_score, notes)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [userId, log_date, sleep_hours, sleep_quality, screen_time_hours,
       work_output_score, takeout_ordered ? 1 : 0, social_interactions, exercise_minutes, mood_score, notes]);
  }

  const logs = all('SELECT * FROM daily_logs WHERE user_id = ? ORDER BY log_date DESC LIMIT 14', [userId]);
  const score = logs.length >= 2 ? analyzeLogs(logs) : null;
  if (score) {
    const today = new Date().toISOString().split('T')[0];
    const existing_score = get('SELECT id FROM burnout_scores WHERE user_id=? AND score_date=?', [userId, today]);
    if (!existing_score) {
      run(`INSERT INTO burnout_scores (user_id, score_date, risk_score, risk_level, contributing_factors, recommendation)
           VALUES (?,?,?,?,?,?)`,
        [userId, today, score.score, score.riskLevel, JSON.stringify(score.contributingFactors), score.recommendation]);
      // Fire risk spike push if elevated/critical (async, don't block response)
      if (process.env.VAPID_PUBLIC_KEY && (score.riskLevel === 'elevated' || score.riskLevel === 'critical')) {
        const { sendRiskAlert } = require('../services/pushService');
        sendRiskAlert(userId, score).catch(e => console.error('[push] alert error:', e.message));
      }
    }
  }
  res.status(201).json({ message: 'Log saved', burnoutScore: score });
});

router.get('/logs/:userId', async (req, res) => {
  await init();
  const { days = 14 } = req.query;
  const logs = all('SELECT * FROM daily_logs WHERE user_id = ? ORDER BY log_date DESC LIMIT ?', [req.params.userId, parseInt(days)]);
  res.json(logs);
});

router.get('/logs/:userId/:date', async (req, res) => {
  await init();
  const log = get('SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?', [req.params.userId, req.params.date]);
  res.json(log || null);
});

// ── Burnout Score ──────────────────────────────────────────────────────
router.get('/score/:userId', async (req, res) => {
  await init();
  const logs = all('SELECT * FROM daily_logs WHERE user_id = ? ORDER BY log_date DESC LIMIT 14', [req.params.userId]);
  if (!logs.length) return res.json({ score: null, message: 'Not enough data yet. Log at least 3 days.' });
  const result = analyzeLogs(logs);
  res.json(result || { score: null });
});

router.get('/score/:userId/history', async (req, res) => {
  await init();
  const history = all(
    'SELECT score_date, risk_score, risk_level, recommendation FROM burnout_scores WHERE user_id = ? ORDER BY score_date DESC LIMIT 30',
    [req.params.userId]
  );
  res.json(history);
});

// ── Insights ───────────────────────────────────────────────────────────
router.get('/insights/:userId', async (req, res) => {
  await init();
  const logs = all('SELECT * FROM daily_logs WHERE user_id = ? ORDER BY log_date DESC LIMIT 14', [req.params.userId]);
  if (logs.length < 3) return res.json({ insights: [], message: 'Log a few more days for personalized insights.' });

  const insights = [];

  const sleepVals = logs.slice(0, 7).map(l => l.sleep_hours).filter(Boolean);
  if (sleepVals.length >= 3) {
    const avg = sleepVals.reduce((a, b) => a + b) / sleepVals.length;
    if (avg < 6) insights.push({ type: 'danger', icon: 'moon', text: `Averaging ${avg.toFixed(1)}h sleep this week — nearly an hour below minimum. Sleep debt compounds.` });
    else if (avg < 6.5) insights.push({ type: 'warning', icon: 'moon', text: `Sleep is at ${avg.toFixed(1)}h/night. The gap to 7.5h feels small but the cognitive impact is real.` });
  }

  const recentTakeout = logs.slice(0, 5).filter(l => l.takeout_ordered).length;
  if (recentTakeout >= 4) insights.push({ type: 'warning', icon: 'pizza', text: `Ordered takeout ${recentTakeout} of the last 5 days. Classic "too depleted to cook" signal.` });

  const moodVals = logs.slice(0, 7).map(l => l.mood_score).filter(Boolean);
  if (moodVals.length >= 4) {
    const recent = moodVals.slice(0, 3).reduce((a, b) => a + b) / 3;
    const earlier = moodVals.slice(3).reduce((a, b) => a + b) / moodVals.slice(3).length;
    if (recent < earlier - 1.5) insights.push({ type: 'danger', icon: 'mood-sad', text: `Mood dropped ${(earlier - recent).toFixed(1)} points over the last 3 days. Pay attention to this trajectory.` });
  }

  const screenHigh = logs.slice(0, 3).filter(l => l.screen_time_hours > 5).length;
  const sleepLow = logs.slice(0, 3).filter(l => l.sleep_hours < 6.5).length;
  if (screenHigh >= 2 && sleepLow >= 2) {
    insights.push({ type: 'danger', icon: 'device-mobile', text: `High screen time + low sleep together for ${screenHigh} days. This combo depletes faster than either alone.` });
  }

  const outputVals = logs.slice(0, 7).map(l => l.work_output_score).filter(Boolean);
  if (outputVals.length >= 3) {
    const recentOut = outputVals.slice(0, 3).reduce((a, b) => a + b) / 3;
    if (recentOut < 4) insights.push({ type: 'danger', icon: 'chart-line-down', text: `Work output averaging ${recentOut.toFixed(1)}/10 this week. Your tank is running low.` });
  }

  if (!insights.length) insights.push({ type: 'success', icon: 'circle-check', text: 'No major patterns detected. Your signals look stable — keep the routine going.' });

  res.json({ insights });
});

module.exports = router;
