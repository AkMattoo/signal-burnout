import { useState, useEffect } from 'react';
import { api } from '../utils/api.js';

const TYPE_STYLES = {
  danger: { color: 'var(--red)', bg: 'var(--red-dim)', border: 'rgba(239,68,68,0.2)' },
  warning: { color: 'var(--orange)', bg: 'var(--orange-dim)', border: 'rgba(249,115,22,0.2)' },
  success: { color: 'var(--green)', bg: 'var(--green-dim)', border: 'rgba(34,197,94,0.2)' },
};

const ICON_MAP = {
  moon: '🌙', pizza: '🍕', 'mood-sad': '😔', 'device-mobile': '📱',
  'chart-line-down': '📉', 'circle-check': '✅',
};

export default function Insights({ userId }) {
  const [insights, setInsights] = useState([]);
  const [message, setMessage] = useState('');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getInsights(userId), api.getLogs(userId, 14)])
      .then(([ins, ls]) => {
        setInsights(ins.insights || []);
        setMessage(ins.message || '');
        setLogs(ls);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [userId]);

  // Compute streaks from logs
  const logsArr = [...logs].sort((a, b) => a.log_date > b.log_date ? 1 : -1);
  const takeoutStreak = (() => {
    let streak = 0;
    for (const l of [...logsArr].reverse()) {
      if (l.takeout_ordered) streak++; else break;
    }
    return streak;
  })();

  const sleepDebtDays = logs.filter(l => l.sleep_hours < 6.5).length;
  const avgSleepRecent = logs.slice(0, 7).filter(l => l.sleep_hours).length
    ? (logs.slice(0, 7).filter(l => l.sleep_hours).reduce((a, b) => a + b.sleep_hours, 0) / logs.slice(0, 7).filter(l => l.sleep_hours).length).toFixed(1)
    : null;

  return (
    <div className="screen">
      <div style={{ marginBottom: 24 }}>
        <h2>Insights</h2>
        <p style={{ marginTop: 4, fontSize: 13 }}>Pattern analysis across your last 14 days.</p>
      </div>

      {loading && <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-3)' }}>Analyzing patterns…</div>}

      {!loading && message && insights.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>🔍</div>
          <p>{message}</p>
        </div>
      )}

      {/* Stat chips */}
      {logs.length >= 3 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          {avgSleepRecent && (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '8px 14px' }}>
              <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 2 }}>7-day avg sleep</div>
              <div style={{ fontSize: 16, fontWeight: 600, color: avgSleepRecent < 6.5 ? 'var(--orange)' : 'var(--green)' }}>{avgSleepRecent}h</div>
            </div>
          )}
          {sleepDebtDays > 0 && (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '8px 14px' }}>
              <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 2 }}>Under 6.5h sleep</div>
              <div style={{ fontSize: 16, fontWeight: 600, color: sleepDebtDays > 4 ? 'var(--red)' : 'var(--orange)' }}>{sleepDebtDays} days</div>
            </div>
          )}
          {takeoutStreak > 1 && (
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '8px 14px' }}>
              <div style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 2 }}>Takeout streak</div>
              <div style={{ fontSize: 16, fontWeight: 600, color: takeoutStreak > 3 ? 'var(--red)' : 'var(--yellow)' }}>{takeoutStreak} days</div>
            </div>
          )}
        </div>
      )}

      {/* Insight cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {insights.map((ins, i) => {
          const style = TYPE_STYLES[ins.type] || TYPE_STYLES.success;
          return (
            <div key={i} className="card fade-up"
              style={{ border: `1px solid ${style.border}`, background: style.bg, animationDelay: `${i * 0.05}s` }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ fontSize: 20, marginTop: 1 }}>{ICON_MAP[ins.icon] || '💡'}</div>
                <p style={{ fontSize: 14, color: 'var(--text-1)', lineHeight: 1.6 }}>{ins.text}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* 14-day mood sparkline table */}
      {logs.length >= 3 && (
        <div className="card" style={{ marginTop: 16 }}>
          <h3 style={{ marginBottom: 14, fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>14-day mood trail</h3>
          <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', height: 50 }}>
            {[...logs].reverse().map((l, i) => {
              const val = l.mood_score || 5;
              const pct = (val / 10) * 100;
              const color = val >= 7 ? 'var(--green)' : val >= 5 ? 'var(--yellow)' : 'var(--red)';
              return (
                <div key={i} title={`${l.log_date}: ${val}/10`}
                  style={{ flex: 1, height: `${pct}%`, background: color, borderRadius: 3, minHeight: 4, transition: 'height 0.4s', opacity: 0.8 }} />
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-3)', marginTop: 6 }}>
            <span>14 days ago</span><span>Today</span>
          </div>
        </div>
      )}
    </div>
  );
}
