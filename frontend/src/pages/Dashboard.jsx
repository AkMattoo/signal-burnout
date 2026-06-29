import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/api.js';
import ScoreGauge from '../components/ScoreGauge.jsx';
import SignalBars from '../components/SignalBars.jsx';

const RISK_COLORS = { low: 'var(--green)', moderate: 'var(--yellow)', elevated: 'var(--orange)', critical: 'var(--red)' };
const RISK_LABELS = { low: 'All clear', moderate: 'Watch it', elevated: 'Elevated risk', critical: 'High risk' };

export default function Dashboard({ userId }) {
  const [score, setScore] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([api.getScore(userId), api.getUser(userId)])
      .then(([s, u]) => { setScore(s); setUser(u); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [userId]);

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <div className="screen">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <p style={{ fontSize: 12, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 2 }}>{today}</p>
          <h1 style={{ fontSize: 22 }}>Hi, {user?.name || '…'} 👋</h1>
        </div>
        <button
          onClick={() => navigate('/log')}
          className="btn btn-primary"
          style={{ padding: '10px 16px', fontSize: 13 }}
        >
          + Log today
        </button>
      </div>

      {loading && (
        <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-3)' }}>
          Reading your signals…
        </div>
      )}

      {!loading && score && score.score !== null && (
        <>
          {/* Main score card */}
          <div
            className={`card-raised bg-risk-${score.riskLevel} fade-up`}
            style={{ marginBottom: 16, border: `1px solid ${RISK_COLORS[score.riskLevel]}33` }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <ScoreGauge score={score.score} riskLevel={score.riskLevel} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span className={`pill risk-${score.riskLevel}`}
                    style={{ background: `${RISK_COLORS[score.riskLevel]}22`, border: `1px solid ${RISK_COLORS[score.riskLevel]}44` }}>
                    {RISK_LABELS[score.riskLevel]}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.6, marginTop: 6 }}>
                  {score.recommendation}
                </p>
              </div>
            </div>
          </div>

          {/* Signal breakdown */}
          {score.signals && (
            <div className="card fade-up" style={{ marginBottom: 16, animationDelay: '0.05s' }}>
              <h3 style={{ marginBottom: 14, fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>Signal breakdown</h3>
              <SignalBars signals={score.signals} />
            </div>
          )}

          {/* This week's stats */}
          <div className="card fade-up" style={{ marginBottom: 16, animationDelay: '0.1s' }}>
            <h3 style={{ marginBottom: 14, fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>This week</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {[
                { label: 'Avg sleep', val: score.avgSleep ? `${score.avgSleep}h` : '—', icon: '🌙', ok: score.avgSleep >= 7 },
                { label: 'Avg mood', val: score.avgMood ? `${score.avgMood}/10` : '—', icon: '😐', ok: score.avgMood >= 6 },
                { label: 'Avg output', val: score.avgOutput ? `${score.avgOutput}/10` : '—', icon: '⚡', ok: score.avgOutput >= 6 },
                { label: 'Takeout days', val: score.takeoutDays != null ? `${score.takeoutDays}/7` : '—', icon: '🍕', ok: score.takeoutDays <= 3 },
              ].map(({ label, val, icon, ok }) => (
                <div key={label} style={{ background: 'var(--bg-input)', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ fontSize: 18, marginBottom: 4 }}>{icon}</div>
                  <div style={{ fontSize: 18, fontWeight: 600, color: ok ? 'var(--text-1)' : 'var(--orange)', fontFamily: 'var(--font-display)' }}>{val}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>{label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Contributing factors */}
          {score.contributingFactors?.length > 0 && (
            <div className="card fade-up" style={{ marginBottom: 16, animationDelay: '0.15s' }}>
              <h3 style={{ marginBottom: 14, fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>Top signals driving risk</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {score.contributingFactors.map((f, i) => (
                  <div key={f.key} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, color: 'var(--text-1)', marginBottom: 4 }}>{f.label}</div>
                      <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                        <div style={{
                          height: '100%', width: `${f.severity}%`, borderRadius: 2,
                          background: f.severity > 70 ? 'var(--red)' : f.severity > 50 ? 'var(--orange)' : 'var(--yellow)',
                          transition: 'width 0.6s ease',
                        }} />
                      </div>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-2)', minWidth: 32, textAlign: 'right' }}>{f.severity}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-3)', paddingBottom: 8 }}>
            Based on {score.basedOnDays} days of data · Updates each time you log
          </p>
        </>
      )}

      {!loading && (!score || score.score === null) && (
        <div className="card fade-up" style={{ textAlign: 'center', padding: '40px 20px' }}>
          <div style={{ fontSize: 36, marginBottom: 16 }}>📡</div>
          <h3 style={{ marginBottom: 8 }}>No signal yet</h3>
          <p style={{ marginBottom: 20 }}>Log at least 3 days so Signal can start reading your patterns.</p>
          <button className="btn btn-primary" onClick={() => navigate('/log')}>
            Log today's data →
          </button>
        </div>
      )}
    </div>
  );
}
