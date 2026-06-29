import { useState } from 'react';
import NotificationSettings from '../components/NotificationSettings.jsx';

export default function Settings({ userId }) {
  const [cleared, setCleared] = useState(false);

  function handleClearUser() {
    if (!confirm('Remove your user ID from this device? Your data stays on the server, but you\'ll be treated as a new user.')) return;
    localStorage.removeItem('burnout_user_id');
    window.location.reload();
  }

  return (
    <div className="screen">
      <div style={{ marginBottom: 24 }}>
        <h2>Settings</h2>
      </div>

      <h3 style={{ fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500, marginBottom: 10 }}>Notifications</h3>
      <NotificationSettings userId={userId} />

      <div style={{ marginTop: 24, marginBottom: 10 }}>
        <h3 style={{ fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>About</h3>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[
            ['Your user ID', userId?.slice(0, 8) + '…'],
            ['Data storage', 'Local SQLite on your server'],
            ['Version', '1.0.0'],
          ].map(([label, val]) => (
            <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: 'var(--text-2)' }}>{label}</span>
              <span style={{ fontSize: 13, color: 'var(--text-3)', fontFamily: 'var(--font-mono, monospace)' }}>{val}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 24, marginBottom: 10 }}>
        <h3 style={{ fontSize: 13, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>How the score works</h3>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            ['🌙', 'Sleep', '28%', 'Earliest signal — changes 5–7 days before burnout'],
            ['⚡', 'Work output', '20%', 'Declining output means the tank is draining'],
            ['📱', 'Screen time', '18%', 'Compensatory scrolling is a stress behavior'],
            ['😐', 'Mood', '15%', 'Trajectory matters more than today\'s number'],
            ['🍕', 'Takeout', '12%', 'Proxy for "too depleted to cook"'],
            ['👥', 'Social', '7%', 'Withdrawal is a late but important signal'],
          ].map(([icon, label, weight, desc]) => (
            <div key={label} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontSize: 16, marginTop: 1 }}>{icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                  <span style={{ fontSize: 13, color: 'var(--text-1)', fontWeight: 500 }}>{label}</span>
                  <span style={{ fontSize: 12, color: 'var(--purple)', fontWeight: 600 }}>{weight}</span>
                </div>
                <span style={{ fontSize: 11, color: 'var(--text-3)' }}>{desc}</span>
              </div>
            </div>
          ))}
        </div>
        <p style={{ marginTop: 12, fontSize: 12, color: 'var(--text-3)', lineHeight: 1.6 }}>
          If 3+ signals are simultaneously elevated, a convergence multiplier kicks in — that's when scores spike fast and warnings get urgent.
        </p>
      </div>

      <div style={{ marginTop: 8, marginBottom: 40 }}>
        <button
          className="btn btn-ghost btn-full"
          style={{ color: 'var(--red)', borderColor: 'rgba(239,68,68,0.3)', fontSize: 13 }}
          onClick={handleClearUser}
        >
          Reset this device
        </button>
      </div>
    </div>
  );
}
