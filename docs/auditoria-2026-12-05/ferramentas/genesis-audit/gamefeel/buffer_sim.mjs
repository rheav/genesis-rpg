// Simulates main.js tick + startPlayerAction acceptance rule for a basic attack (kind 'atk').
// Press at fixed interval T; accepted only if no action or elapsed >= cancelAt (no buffer).
function sim({ T, cancelAt, duration, buffer = 0, fps = 60, seconds = 20, jitter = 0 }) {
  const dt = 1 / fps; let t = 0, action = null, accepted = 0, dropped = 0, nextPress = 0.05, buffered = null;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  while (t < seconds) {
    t += dt;
    // events that arrived before this frame
    const presses = [];
    while (nextPress <= t) { presses.push(nextPress); nextPress += T + (rnd() - 0.5) * 2 * jitter; }
    const canStart = () => !action || action.elapsed >= cancelAt;
    for (const p of presses) {
      if (canStart()) { action = { elapsed: 0 }; accepted++; }
      else if (buffer > 0) { buffered = p; }
      else dropped++;
    }
    if (buffered !== null && canStart()) {
      if (t - buffered <= buffer) { action = { elapsed: 0 }; accepted++; } else dropped++;
      buffered = null;
    }
    if (action) { action.elapsed += dt; if (action.elapsed >= duration) action = null; }
  }
  return { attacksPerSec: +(accepted / seconds).toFixed(2), dropPct: +((dropped / (accepted + dropped)) * 100).toFixed(0) };
}
const atk = { cancelAt: 0.42, duration: 0.56 }; // knight sword-slash
console.log('Knight sword-slash cancelAt 0.42 (max 2.38/s)');
for (const T of [0.25, 0.30, 0.35, 0.40, 0.45]) {
  const a = sim({ T, ...atk, jitter: 0.04 }), b = sim({ T, ...atk, buffer: 0.18, jitter: 0.04 });
  console.log(`click every ${T}s (+-40ms): no-buffer ${a.attacksPerSec}/s drop ${a.dropPct}% | buffer180ms ${b.attacksPerSec}/s drop ${b.dropPct}%`);
}
