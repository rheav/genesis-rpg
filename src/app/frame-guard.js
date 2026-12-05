// Runs one phase of the frame (input, update, render, hud) so a throw cannot stop the rAF loop.
// Each distinct error is logged once with its stack; the overlay (src/app/error-overlay.js) counts repeats.
const logged = new Set();

export function reportError(phase, err) {
  const key = `${phase}: ${err?.message ?? err}`;
  if (!logged.has(key) && logged.size < 50) {
    logged.add(key);
    console.error(`[genesis] ${phase} failed`, err);
  }
  window.genesisShowError?.(key);
}

export function runPhase(phase, fn, arg) {
  try {
    fn(arg);
  } catch (err) {
    reportError(phase, err);
  }
}
