import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/api.js';

function SliderField({ label, min, max, step = 1, value, onChange, unit = '', emoji }) {
  return (
    <div className="field">
      <label>{emoji} {label}</label>
      <div className="slider-row">
        <input
          type="range" min={min} max={max} step={step}
          value={value ?? Math.round((min + max) / 2)}
          onChange={e => onChange(parseFloat(e.target.value))}
        />
        <span className="slider-val">{value != null ? value : '—'}{unit}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>
        <span>{min}{unit}</span><span>{max}{unit}</span>
      </div>
    </div>
  );
}

export default function LogDay({ userId }) {
  const navigate = useNavigate();
  const today = new Date().toISOString().split('T')[0];

  const [form, setForm] = useState({
    log_date: today,
    sleep_hours: null,
    sleep_quality: null,
    screen_time_hours: null,
    work_output_score: null,
    takeout_ordered: false,
    social_interactions: null,
    exercise_minutes: null,
    mood_score: null,
    notes: '',
  });

  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [score, setScore] = useState(null);

  // Prefill with existing data for today
  useEffect(() => {
    api.getLog(userId, today).then(log => {
      if (log) setForm(prev => ({ ...prev, ...log, takeout_ordered: !!log.takeout_ordered }));
    }).catch(() => {});
  }, [userId, today]);

  const set = (key) => (val) => setForm(f => ({ ...f, [key]: val }));

  async function handleSave() {
    const missing = ['sleep_hours', 'mood_score', 'work_output_score'].filter(k => form[k] == null);
    if (missing.length) {
      alert('Please rate at least: sleep, mood, and work output.');
      return;
    }
    setLoading(true);
    try {
      const result = await api.saveLog(userId, form);
      setSaved(true);
      if (result.burnoutScore) setScore(result.burnoutScore);
    } catch (e) {
      alert('Could not save: ' + e.message);
    } finally {
      setLoading(false);
    }
  }

  if (saved && score) {
    const RISK_COLORS = { low: 'var(--green)', moderate: 'var(--yellow)', elevated: 'var(--orange)', critical: 'var(--red)' };
    return (
      <div className="screen" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: '80vh' }}>
        <div className="fade-up" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>
            {score.riskLevel === 'low' ? '✅' : score.riskLevel === 'moderate' ? '⚠️' : score.riskLevel === 'elevated' ? '🔶' : '🔴'}
          </div>
          <h2 style={{ marginBottom: 8 }}>Logged ✓</h2>
          <div style={{ fontSize: 48, fontWeight: 700, fontFamily: 'var(--font-display)', color: RISK_COLORS[score.riskLevel], marginBottom: 4 }}>
            {score.score}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 16 }}>burnout risk score</div>
          <div className={`card bg-risk-${score.riskLevel}`} style={{ textAlign: 'left', marginBottom: 24, border: `1px solid ${RISK_COLORS[score.riskLevel]}33` }}>
            <p style={{ fontSize: 14, color: 'var(--text-2)' }}>{score.recommendation}</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => navigate('/')}>Dashboard</button>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => navigate('/insights')}>Insights →</button>
          </div>
        </div>
      </div>
    );
  }

  const dateLabel = new Date(today + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div className="screen">
      <div style={{ marginBottom: 24 }}>
        <p style={{ fontSize: 12, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>{dateLabel}</p>
        <h2>How was today?</h2>
        <p style={{ marginTop: 4, fontSize: 13 }}>Takes 60 seconds. These numbers catch what you won't notice yourself.</p>
      </div>

      {/* Sleep */}
      <div className="card" style={{ marginBottom: 12 }}>
        <h3 style={{ marginBottom: 14, fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>Sleep</h3>
        <SliderField label="Hours slept" min={3} max={11} step={0.5} value={form.sleep_hours} onChange={set('sleep_hours')} unit="h" emoji="🌙" />
        <SliderField label="Sleep quality" min={1} max={5} value={form.sleep_quality} onChange={set('sleep_quality')} unit="/5" emoji="💤" />
      </div>

      {/* Work & output */}
      <div className="card" style={{ marginBottom: 12 }}>
        <h3 style={{ marginBottom: 14, fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>Work & output</h3>
        <SliderField label="How much did you get done?" min={1} max={10} value={form.work_output_score} onChange={set('work_output_score')} unit="/10" emoji="⚡" />
        <SliderField label="Exercise" min={0} max={120} step={5} value={form.exercise_minutes} onChange={set('exercise_minutes')} unit="min" emoji="🏃" />
      </div>

      {/* Screen & social */}
      <div className="card" style={{ marginBottom: 12 }}>
        <h3 style={{ marginBottom: 14, fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>Screens & social</h3>
        <SliderField label="Screen time (outside work)" min={0} max={10} step={0.5} value={form.screen_time_hours} onChange={set('screen_time_hours')} unit="h" emoji="📱" />
        <SliderField label="Meaningful social interactions" min={0} max={10} value={form.social_interactions} onChange={set('social_interactions')} emoji="👥" />
      </div>

      {/* Mood & food */}
      <div className="card" style={{ marginBottom: 12 }}>
        <h3 style={{ marginBottom: 14, fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>Mood & fuel</h3>
        <SliderField label="Overall mood" min={1} max={10} value={form.mood_score} onChange={set('mood_score')} unit="/10" emoji="😐" />
        <div className="field">
          <label>🍕 Ordered takeout today?</label>
          <div className="chips">
            <button className={`chip ${form.takeout_ordered ? '' : 'active'}`} onClick={() => set('takeout_ordered')(false)}>Cooked / skipped</button>
            <button className={`chip ${form.takeout_ordered ? 'active' : ''}`} onClick={() => set('takeout_ordered')(true)}>Ordered in</button>
          </div>
        </div>
      </div>

      {/* Notes */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="field" style={{ marginBottom: 0 }}>
          <label>📝 Anything on your mind?</label>
          <textarea
            placeholder="Optional. Patterns you're noticing, big stressors, etc."
            value={form.notes}
            onChange={e => set('notes')(e.target.value)}
            rows={3}
          />
        </div>
      </div>

      <button
        className="btn btn-primary btn-full"
        onClick={handleSave}
        disabled={loading}
        style={{ marginBottom: 8 }}
      >
        {loading ? 'Analyzing…' : 'Save & get my score →'}
      </button>
      <button className="btn btn-ghost btn-full" onClick={() => navigate('/')}>Cancel</button>
    </div>
  );
}
