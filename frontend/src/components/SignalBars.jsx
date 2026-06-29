const SIGNAL_META = {
  sleep: { label: 'Sleep', emoji: '🌙' },
  screen_time: { label: 'Screen time', emoji: '📱' },
  work_output: { label: 'Output', emoji: '⚡' },
  takeout: { label: 'Takeout', emoji: '🍕' },
  mood: { label: 'Mood', emoji: '😐' },
  social: { label: 'Social', emoji: '👥' },
};

function riskColor(val) {
  if (val < 35) return 'var(--green)';
  if (val < 55) return 'var(--yellow)';
  if (val < 75) return 'var(--orange)';
  return 'var(--red)';
}

export default function SignalBars({ signals }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {Object.entries(signals).map(([key, val]) => {
        const meta = SIGNAL_META[key];
        if (!meta) return null;
        const color = riskColor(val);
        return (
          <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 14, width: 20, textAlign: 'center' }}>{meta.emoji}</span>
            <span style={{ fontSize: 12, color: 'var(--text-2)', width: 70, flexShrink: 0 }}>{meta.label}</span>
            <div style={{ flex: 1, height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{
                height: '100%', width: `${val}%`, background: color,
                borderRadius: 2, transition: 'width 0.5s ease',
              }} />
            </div>
            <span style={{ fontSize: 11, color, minWidth: 28, textAlign: 'right', fontWeight: 600 }}>{val}%</span>
          </div>
        );
      })}
    </div>
  );
}
