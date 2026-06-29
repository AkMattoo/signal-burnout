import { useState } from 'react';
import { usePushNotifications } from '../hooks/usePushNotifications.js';

export default function NotificationSettings({ userId }) {
  const { status, error, subscribe, unsubscribe, updateSettings } = usePushNotifications(userId);
  const [settings, setSettings] = useState({ daily_reminder: true, risk_spike: true });
  const [loading, setLoading] = useState(false);
  const [testSent, setTestSent] = useState(false);

  const isSubscribed = status === 'subscribed';
  const isUnsupported = status === 'unsupported';

  async function handleToggle() {
    setLoading(true);
    if (isSubscribed) {
      await unsubscribe();
    } else {
      await subscribe(settings);
    }
    setLoading(false);
  }

  async function handleSettingChange(key, value) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    if (isSubscribed) await updateSettings(next);
  }

  async function handleTest() {
    const res = await fetch(`/api/push/test/${userId}`, { method: 'POST' });
    if (res.ok) { setTestSent(true); setTimeout(() => setTestSent(false), 3000); }
  }

  if (isUnsupported) {
    return (
      <div className="card" style={{ marginBottom: 12, opacity: 0.6 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <span style={{ fontSize: 20 }}>🔕</span>
          <div>
            <h3 style={{ fontSize: 14, marginBottom: 4 }}>Push notifications</h3>
            <p style={{ fontSize: 13 }}>Not supported in this browser. Add Signal to your home screen for notification support.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: isSubscribed ? 16 : 0 }}>
        <div style={{
          width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
          background: isSubscribed ? 'var(--purple-dim)' : 'var(--bg-input)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
        }}>
          {isSubscribed ? '🔔' : '🔕'}
        </div>
        <div style={{ flex: 1 }}>
          <h3 style={{ fontSize: 14, marginBottom: 2 }}>Push notifications</h3>
          <p style={{ fontSize: 12 }}>
            {isSubscribed ? 'Enabled — Signal will alert you before a crash' : 'Get warned before burnout hits'}
          </p>
        </div>
        <button
          className={`btn ${isSubscribed ? 'btn-ghost' : 'btn-primary'}`}
          style={{ padding: '8px 14px', fontSize: 13, flexShrink: 0 }}
          onClick={handleToggle}
          disabled={loading || status === 'requesting'}
        >
          {loading ? '…' : isSubscribed ? 'Off' : 'Enable'}
        </button>
      </div>

      {status === 'denied' && (
        <div style={{ marginTop: 8, padding: '10px 12px', background: 'var(--red-dim)', borderRadius: 8, border: '1px solid rgba(239,68,68,0.2)' }}>
          <p style={{ fontSize: 12, color: 'var(--red)' }}>
            Notifications blocked. Go to browser Settings → Site permissions → Notifications → allow this site.
          </p>
        </div>
      )}

      {error && !isSubscribed && (
        <p style={{ fontSize: 12, color: 'var(--red)', marginTop: 8 }}>{error}</p>
      )}

      {isSubscribed && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="divider" style={{ margin: '0 0 4px' }} />

          {/* Settings toggles */}
          {[
            { key: 'daily_reminder', label: 'Daily reminder at 8:30pm', sub: "If you haven't logged, you'll get a nudge" },
            { key: 'risk_spike', label: 'Risk spike alerts', sub: 'Immediate alert when score hits elevated or critical' },
          ].map(({ key, label, sub }) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, color: 'var(--text-1)', marginBottom: 2 }}>{label}</div>
                <div style={{ fontSize: 11, color: 'var(--text-3)' }}>{sub}</div>
              </div>
              <Toggle
                checked={settings[key]}
                onChange={v => handleSettingChange(key, v)}
              />
            </div>
          ))}

          <div className="divider" style={{ margin: '4px 0' }} />

          <button
            className="btn btn-ghost"
            style={{ fontSize: 12, padding: '8px 14px', width: 'fit-content' }}
            onClick={handleTest}
          >
            {testSent ? '✓ Sent!' : 'Send test notification'}
          </button>
        </div>
      )}
    </div>
  );
}

function Toggle({ checked, onChange }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      style={{
        width: 44, height: 26, borderRadius: 13, border: 'none', cursor: 'pointer',
        background: checked ? 'var(--purple)' : 'var(--bg-input)',
        position: 'relative', transition: 'background 0.2s', flexShrink: 0,
        outline: 'none',
      }}
      role="switch"
      aria-checked={checked}
    >
      <span style={{
        position: 'absolute', top: 3, left: checked ? 21 : 3,
        width: 20, height: 20, borderRadius: '50%', background: 'white',
        transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
      }} />
    </button>
  );
}
