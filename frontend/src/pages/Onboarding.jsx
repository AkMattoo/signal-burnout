import { useState } from 'react';
import { api } from '../utils/api.js';

export default function Onboarding({ onComplete }) {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleStart() {
    if (!name.trim()) return;
    setLoading(true);
    setError('');
    try {
      const user = await api.createUser(name.trim());
      onComplete(user.id);
    } catch (e) {
      setError('Could not connect to server. Make sure the backend is running.');
      setLoading(false);
    }
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '32px 24px' }}>
      <div className="fade-up">
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📡</div>
          <h1 style={{ marginBottom: 8 }}>Signal</h1>
          <p style={{ fontSize: 16, color: 'var(--text-2)', lineHeight: 1.7 }}>
            Your personal burnout radar. Reads your patterns — sleep, output, screen time, what you're eating — and warns you <em style={{ color: 'var(--purple)' }}>before</em> the crash, not after.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 24, padding: '16px', background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
          {[
            ['🌙', 'Sleep quality & hours'],
            ['💻', 'Work output & focus'],
            ['📱', 'Screen time patterns'],
            ['🍕', 'Takeout as a stress signal'],
            ['😶', 'Mood trajectory over time'],
          ].map(([icon, label]) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--text-2)' }}>
              <span style={{ width: 24, textAlign: 'center' }}>{icon}</span>
              {label}
            </div>
          ))}
        </div>

        <div className="field">
          <label>Your name</label>
          <input
            type="text"
            placeholder="First name is fine"
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleStart()}
            autoFocus
          />
        </div>

        {error && <p style={{ color: 'var(--red)', fontSize: 13, marginBottom: 12 }}>{error}</p>}

        <button
          className="btn btn-primary btn-full"
          onClick={handleStart}
          disabled={!name.trim() || loading}
        >
          {loading ? 'Setting up…' : 'Start tracking →'}
        </button>

        <p style={{ textAlign: 'center', marginTop: 16, fontSize: 12, color: 'var(--text-3)' }}>
          All data stays local. Nothing leaves your server.
        </p>
      </div>
    </div>
  );
}
