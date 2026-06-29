import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/api.js';

const RISK_DOT = { low: '🟢', moderate: '🟡', elevated: '🟠', critical: '🔴' };

export default function History({ userId }) {
  const [logs, setLogs] = useState([]);
  const [scoreHistory, setScoreHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([api.getLogs(userId, 30), api.getScoreHistory(userId)])
      .then(([ls, sh]) => { setLogs(ls); setScoreHistory(sh); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [userId]);

  const formatDate = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' });

  return (
    <div className="screen">
      <div style={{ marginBottom: 24 }}>
        <h2>History</h2>
        <p style={{ marginTop: 4, fontSize: 13 }}>Your last 30 days of data.</p>
      </div>

      {loading && <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-3)' }}>Loading…</div>}

      {!loading && logs.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>📋</div>
          <p style={{ marginBottom: 16 }}>No logs yet. Start tracking to see your history.</p>
          <button className="btn btn-primary" onClick={() => navigate('/log')}>Log today →</button>
        </div>
      )}

      {/* Score trend bars */}
      {scoreHistory.length >= 2 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h3 style={{ marginBottom: 14, fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>Burnout score trend</h3>
          <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', height: 60 }}>
            {[...scoreHistory].reverse().map((s, i) => {
              const pct = s.risk_score;
              const color = s.risk_level === 'low' ? 'var(--green)' : s.risk_level === 'moderate' ? 'var(--yellow)' : s.risk_level === 'elevated' ? 'var(--orange)' : 'var(--red)';
              return (
                <div key={i} title={`${s.score_date}: ${s.risk_score} (${s.risk_level})`}
                  style={{ flex: 1, height: `${Math.max(8, pct)}%`, background: color, borderRadius: 3, minHeight: 4, opacity: 0.85 }} />
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-3)', marginTop: 6 }}>
            <span>Older</span><span>Recent</span>
          </div>
        </div>
      )}

      {/* Log list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {logs.map(log => (
          <div key={log.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)', marginBottom: 4 }}>{formatDate(log.log_date)}</div>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                {log.sleep_hours != null && (
                  <span style={{ fontSize: 12, color: 'var(--text-2)' }}>🌙 {log.sleep_hours}h</span>
                )}
                {log.mood_score != null && (
                  <span style={{ fontSize: 12, color: 'var(--text-2)' }}>😐 {log.mood_score}/10</span>
                )}
                {log.work_output_score != null && (
                  <span style={{ fontSize: 12, color: 'var(--text-2)' }}>⚡ {log.work_output_score}/10</span>
                )}
                {log.takeout_ordered ? (
                  <span style={{ fontSize: 12, color: 'var(--yellow)' }}>🍕 takeout</span>
                ) : null}
                {log.screen_time_hours != null && (
                  <span style={{ fontSize: 12, color: 'var(--text-2)' }}>📱 {log.screen_time_hours}h</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
