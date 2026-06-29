/**
 * Burnout Prediction Engine
 *
 * Detects pre-burnout patterns BEFORE the crash using a multi-signal
 * weighted model with trend analysis, not just point-in-time snapshots.
 */

const WEIGHTS = {
  sleep: 0.28,        // Biggest signal — sleep changes precede burnout by 5-7 days
  screen_time: 0.18,  // Compensatory scrolling / doom-spiraling
  work_output: 0.20,  // Declining output = tank is draining
  takeout: 0.12,      // Proxy for "I can't even think about cooking"
  mood: 0.15,         // Self-reported mood trajectory
  social: 0.07,       // Withdrawal is a late-stage warning
};

const OPTIMAL = {
  sleep_hours: 7.5,
  screen_time_hours: 3.0,
  work_output_score: 7.0,
  takeout_ordered: 0.5,       // ~3x/week baseline
  mood_score: 7.0,
  social_interactions: 3.0,
};

function scoreSignal(value, optimal, direction = 'lower-is-worse') {
  if (value == null) return 0.5; // neutral if missing
  const delta = value - optimal;
  if (direction === 'lower-is-worse') {
    // Sleep, mood, work output: less than optimal = bad
    if (value >= optimal) return Math.max(0, 1 - (delta / optimal) * 0.3);
    return Math.max(0, Math.min(1, 1 + (delta / optimal) * 1.5));
  } else {
    // Screen time, takeout: more than optimal = bad
    if (value <= optimal) return Math.max(0, 1 - (Math.abs(delta) / optimal) * 0.2);
    return Math.max(0, Math.min(1, 1 - (delta / optimal) * 0.8));
  }
}

function computeTrendScore(values) {
  // Returns slope: negative = worsening trend
  if (!values || values.length < 3) return 0;
  const n = values.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  values.forEach((y, x) => {
    sumX += x; sumY += y; sumXY += x * y; sumX2 += x * x;
  });
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  return slope;
}

function analyzeLogs(logs) {
  // logs: array of daily_log rows, newest first, max 14 days
  if (!logs.length) return null;

  const recent = logs.slice(0, 7);   // last 7 days for current score
  const earlier = logs.slice(7, 14); // prior 7 days for trend

  // --- Per-signal risk scores (0 = healthy, 1 = critical) ---
  const signals = {};

  // Sleep
  const sleepVals = recent.map(l => l.sleep_hours).filter(v => v != null);
  const avgSleep = sleepVals.length ? sleepVals.reduce((a, b) => a + b) / sleepVals.length : null;
  const sleepTrend = computeTrendScore(
    recent.map(l => l.sleep_hours || OPTIMAL.sleep_hours).reverse()
  );
  const sleepRisk = 1 - scoreSignal(avgSleep, OPTIMAL.sleep_hours, 'lower-is-worse');
  const sleepTrendRisk = sleepTrend < -0.2 ? 0.2 : 0; // worsening trend bonus
  signals.sleep = Math.min(1, sleepRisk + sleepTrendRisk);

  // Screen time
  const screenVals = recent.map(l => l.screen_time_hours).filter(v => v != null);
  const avgScreen = screenVals.length ? screenVals.reduce((a, b) => a + b) / screenVals.length : null;
  const screenTrend = computeTrendScore(
    recent.map(l => l.screen_time_hours || OPTIMAL.screen_time_hours).reverse()
  );
  const screenRisk = 1 - scoreSignal(avgScreen, OPTIMAL.screen_time_hours, 'higher-is-worse');
  const screenTrendRisk = screenTrend > 0.3 ? 0.15 : 0;
  signals.screen_time = Math.min(1, screenRisk + screenTrendRisk);

  // Work output
  const outputVals = recent.map(l => l.work_output_score).filter(v => v != null);
  const avgOutput = outputVals.length ? outputVals.reduce((a, b) => a + b) / outputVals.length : null;
  const outputTrend = computeTrendScore(
    recent.map(l => l.work_output_score || OPTIMAL.work_output_score).reverse()
  );
  const outputRisk = 1 - scoreSignal(avgOutput, OPTIMAL.work_output_score, 'lower-is-worse');
  const outputTrendRisk = outputTrend < -0.3 ? 0.2 : 0;
  signals.work_output = Math.min(1, outputRisk + outputTrendRisk);

  // Takeout
  const takeoutDays = recent.filter(l => l.takeout_ordered).length;
  const takeoutRisk = Math.min(1, takeoutDays / 7);  // 7/7 = critical
  signals.takeout = takeoutRisk;

  // Mood
  const moodVals = recent.map(l => l.mood_score).filter(v => v != null);
  const avgMood = moodVals.length ? moodVals.reduce((a, b) => a + b) / moodVals.length : null;
  const moodTrend = computeTrendScore(
    recent.map(l => l.mood_score || OPTIMAL.mood_score).reverse()
  );
  const moodRisk = 1 - scoreSignal(avgMood, OPTIMAL.mood_score, 'lower-is-worse');
  const moodTrendRisk = moodTrend < -0.3 ? 0.15 : 0;
  signals.mood = Math.min(1, moodRisk + moodTrendRisk);

  // Social withdrawal
  const socialVals = recent.map(l => l.social_interactions).filter(v => v != null);
  const avgSocial = socialVals.length ? socialVals.reduce((a, b) => a + b) / socialVals.length : null;
  const socialRisk = 1 - scoreSignal(avgSocial, OPTIMAL.social_interactions, 'lower-is-worse');
  signals.social = socialRisk;

  // --- Weighted composite score ---
  const rawScore =
    signals.sleep * WEIGHTS.sleep +
    signals.screen_time * WEIGHTS.screen_time +
    signals.work_output * WEIGHTS.work_output +
    signals.takeout * WEIGHTS.takeout +
    signals.mood * WEIGHTS.mood +
    signals.social * WEIGHTS.social;

  // Amplify if multiple signals are simultaneously bad (convergence multiplier)
  const highRiskCount = Object.values(signals).filter(s => s > 0.65).length;
  const convergenceBonus = highRiskCount >= 3 ? 0.08 * (highRiskCount - 2) : 0;

  const finalScore = Math.min(100, Math.round((rawScore + convergenceBonus) * 100));

  // --- Risk level ---
  let riskLevel, emoji;
  if (finalScore < 30) { riskLevel = 'low'; emoji = '🟢'; }
  else if (finalScore < 55) { riskLevel = 'moderate'; emoji = '🟡'; }
  else if (finalScore < 75) { riskLevel = 'elevated'; emoji = '🟠'; }
  else { riskLevel = 'critical'; emoji = '🔴'; }

  // --- Contributing factors (sorted by impact) ---
  const factorMap = {
    sleep: { label: 'Sleep deprivation', signal: signals.sleep },
    work_output: { label: 'Declining output', signal: signals.work_output },
    mood: { label: 'Mood decline', signal: signals.mood },
    screen_time: { label: 'Excessive screen time', signal: signals.screen_time },
    takeout: { label: 'Skipping cooking', signal: signals.takeout },
    social: { label: 'Social withdrawal', signal: signals.social },
  };
  const factors = Object.entries(factorMap)
    .filter(([, v]) => v.signal > 0.4)
    .sort((a, b) => b[1].signal - a[1].signal)
    .map(([key, v]) => ({ key, label: v.label, severity: Math.round(v.signal * 100) }));

  // --- Recommendation ---
  const recommendation = generateRecommendation(riskLevel, factors, signals, { avgSleep, avgScreen, takeoutDays });

  return {
    score: finalScore,
    riskLevel,
    emoji,
    signals: Object.fromEntries(Object.entries(signals).map(([k, v]) => [k, Math.round(v * 100)])),
    contributingFactors: factors,
    recommendation,
    basedOnDays: recent.length,
    avgSleep: avgSleep ? Math.round(avgSleep * 10) / 10 : null,
    avgScreen: avgScreen ? Math.round(avgScreen * 10) / 10 : null,
    avgMood: avgMood ? Math.round(avgMood * 10) / 10 : null,
    avgOutput: avgOutput ? Math.round(avgOutput * 10) / 10 : null,
    takeoutDays,
  };
}

function generateRecommendation(riskLevel, factors, signals, stats) {
  const topFactor = factors[0]?.key;

  const recs = {
    low: `You're in good shape. Keep your current patterns — especially ${stats.avgSleep ? `the ${stats.avgSleep}h sleep` : 'your sleep routine'}.`,
    moderate: buildModerateRec(topFactor, stats),
    elevated: buildElevatedRec(topFactor, factors, stats),
    critical: buildCriticalRec(factors, stats),
  };

  return recs[riskLevel];
}

function buildModerateRec(topFactor, stats) {
  const base = "Early warning signs detected.";
  if (topFactor === 'sleep') return `${base} Sleep is dipping (avg ${stats.avgSleep}h). Block a 9pm wind-down tonight — screens off, no Slack.`;
  if (topFactor === 'takeout') return `${base} Ordering takeout ${stats.takeoutDays}x this week. Try prepping one batch meal this weekend.`;
  if (topFactor === 'screen_time') return `${base} Screen time is climbing. Set a hard phone cutoff 1h before bed.`;
  return `${base} Watch your ${topFactor?.replace('_', ' ')} pattern over the next few days.`;
}

function buildElevatedRec(topFactor, factors, stats) {
  const signals = factors.map(f => f.label.toLowerCase()).join(', ');
  return `Multiple stress signals converging: ${signals}. Take a protected recovery day this week — no async messages, minimal output. Real recovery happens before the crash, not after.`;
}

function buildCriticalRec(factors, stats) {
  return `High burnout risk. Your patterns over the last 7 days — ${stats.avgSleep ? `only ${stats.avgSleep}h sleep,` : ''} ${stats.takeoutDays ? `${stats.takeoutDays} takeout orders,` : ''} declining output — are textbook pre-crash. Block tomorrow afternoon for full offline rest. Tell someone you trust what's going on.`;
}

module.exports = { analyzeLogs };
