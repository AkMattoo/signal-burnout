const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../data/burnout.db');
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

let db;
let initPromise;

function init() {
  if (initPromise) return initPromise;
  initPromise = initSqlJs().then(SQL => {
    if (fs.existsSync(DB_PATH)) {
      db = new SQL.Database(fs.readFileSync(DB_PATH));
    } else {
      db = new SQL.Database();
    }
    db.run('PRAGMA foreign_keys = ON');
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL,
      created_at INTEGER DEFAULT (strftime('%s','now')))`);
    db.run(`CREATE TABLE IF NOT EXISTS daily_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL, log_date TEXT NOT NULL,
      sleep_hours REAL, sleep_quality INTEGER,
      screen_time_hours REAL, work_output_score INTEGER,
      takeout_ordered INTEGER DEFAULT 0,
      social_interactions INTEGER DEFAULT 0,
      exercise_minutes INTEGER DEFAULT 0,
      mood_score INTEGER, notes TEXT,
      created_at INTEGER DEFAULT (strftime('%s','now')),
      UNIQUE(user_id, log_date))`);
    db.run(`CREATE TABLE IF NOT EXISTS burnout_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL, score_date TEXT NOT NULL,
      risk_score REAL NOT NULL, risk_level TEXT NOT NULL,
      contributing_factors TEXT NOT NULL, recommendation TEXT NOT NULL,
      computed_at INTEGER DEFAULT (strftime('%s','now')))`);
    db.run(`CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      notify_daily_reminder INTEGER DEFAULT 1,
      notify_risk_spike INTEGER DEFAULT 1,
      created_at INTEGER DEFAULT (strftime('%s','now')))`);
    persist();
  });
  return initPromise;
}

function persist() {
  if (!db) return;
  fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
}

// Coerce undefined -> null for sql.js
function coerce(params) {
  return params.map(v => (v === undefined ? null : v));
}

function run(sql, params = []) {
  db.run(sql, coerce(params));
  persist();
}

function get(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(coerce(params));
  const row = stmt.step() ? stmt.getAsObject() : null;
  stmt.free();
  return row;
}

function all(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(coerce(params));
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

module.exports = { init, run, get, all };
