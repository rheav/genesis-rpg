// Procedural WebAudio adaptive music engine with Overworld, Dungeon, and Boss themes.

const TARGET_GAIN = 0.14;
const LOOKAHEAD_SEC = 0.22;
const TICK_MS = 85;

function midiToHz(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

// Each theme defines step duration (16th/8th feel), loop length in steps, and clean melodic/harmonic patterns.
const THEMES = {
  overworld: {
    stepSec: 0.32, // ~94 BPM eighth notes
    length: 32,
    // Warm D Dorian progression: Dm9 -> Bbmaj7 -> Csus2 -> Am7
    arp: [
      62, 69, 72, 74, 69, 72, 69, 64,
      58, 65, 69, 72, 69, 65, 62, null,
      60, 67, 72, 74, 72, 67, 64, 67,
      57, 64, 69, 72, 69, 64, 67, null,
    ],
    padRoots: {
      0: [50, 57],
      8: [46, 53],
      16: [48, 55],
      24: [45, 52],
    },
    bass: [
      38, null, null, null, 45, null, null, null,
      34, null, null, null, 41, null, null, null,
      36, null, null, null, 43, null, null, null,
      33, null, null, null, 40, null, null, null,
    ],
    arpType: 'triangle',
    arpCutoff: 2400,
    arpDecay: 0.42,
    arpGain: 0.34,
    padGain: 0.18,
    bassGain: 0.26,
  },
  dungeon: {
    stepSec: 0.28, // ~107 BPM tense subterranean pulse
    length: 32,
    // C harmonic / natural minor mystery
    arp: [
      60, null, 67, null, 63, null, 71, 72,
      null, 67, null, 63, null, 62, null, null,
      56, null, 63, null, 60, null, 67, 68,
      null, 63, null, 59, null, null, 55, null,
    ],
    padRoots: {
      0: [48, 55],
      16: [44, 51],
    },
    bass: [
      36, null, 36, null, 43, null, 36, null,
      39, null, 36, null, 38, null, 43, null,
      32, null, 32, null, 39, null, 32, null,
      31, null, 36, null, 31, null, 43, null,
    ],
    arpType: 'sine',
    arpCutoff: 1900,
    arpDecay: 0.65,
    arpGain: 0.32,
    padGain: 0.16,
    bassGain: 0.34,
  },
  boss: {
    stepSec: 0.165, // ~182 BPM 8ths (~91/136 urgent pulse)
    length: 32,
    // Driving E minor battle motif
    arp: [
      64, 67, 71, 64, 72, 71, 67, 64,
      62, 66, 69, 62, 71, 69, 66, 62,
      60, 64, 67, 60, 71, 67, 64, 60,
      59, 63, 66, 71, 74, 71, 66, 63,
    ],
    padRoots: {
      0: [52, 59],
      8: [50, 57],
      16: [48, 55],
      24: [47, 54],
    },
    bass: [
      40, 40, 52, 40, 43, 40, 47, 40,
      38, 38, 50, 38, 42, 38, 45, 38,
      36, 36, 48, 36, 43, 36, 48, 36,
      35, 35, 47, 35, 39, 42, 47, 42,
    ],
    arpType: 'sawtooth',
    arpCutoff: 2100,
    arpDecay: 0.17,
    arpGain: 0.25,
    padGain: 0.15,
    bassGain: 0.36,
    perc: true,
  },
};

function normalizeTheme(themeName) {
  const key = String(themeName || 'overworld').trim().toLowerCase();
  if (key === 'dungeon' || key === 'crypt' || key === 'catacombs' || key === 'sanctum') {
    return 'dungeon';
  }
  if (key === 'boss') {
    return 'boss';
  }
  return 'overworld';
}

/**
 * Pure WebAudio procedural soundtrack controller supporting Overworld, Dungeon, and Boss themes.
 */
export function createMusicEngine(getContext = null) {
  let ownCtx = null;
  let pipelineCtx = null;
  let masterGain = null;
  let compNode = null;
  let currentTheme = 'overworld';
  let active = false;
  let muted = false;
  let destroyed = false;
  let timerId = 0;
  let nextStepTime = 0;
  let stepIndex = 0;
  const activeVoices = new Set();

  function resolveContext() {
    if (destroyed) return null;
    try {
      if (typeof getContext === 'function') {
        const provided = getContext();
        if (provided) return provided;
      }
      if (!ownCtx && typeof AudioContext !== 'undefined') {
        ownCtx = new AudioContext();
      }
      return ownCtx;
    } catch {
      return null;
    }
  }

  function ensurePipeline(ctx) {
    if (!ctx || destroyed) return false;
    if (masterGain && pipelineCtx === ctx) return true;
    try {
      pipelineCtx = ctx;
      masterGain = ctx.createGain();
      masterGain.gain.value = 0;
      if (typeof ctx.createDynamicsCompressor === 'function') {
        compNode = ctx.createDynamicsCompressor();
        compNode.threshold.value = -10;
        compNode.knee.value = 6;
        compNode.ratio.value = 6;
        compNode.release.value = 0.15;
        masterGain.connect(compNode).connect(ctx.destination);
      } else {
        masterGain.connect(ctx.destination);
      }
      return true;
    } catch {
      pipelineCtx = null;
      masterGain = null;
      compNode = null;
      return false;
    }
  }

  function stopVoices(immediate = false) {
    const ctx = resolveContext();
    const now = ctx ? ctx.currentTime : 0;
    for (const v of activeVoices) {
      try {
        if (v.gain && ctx) {
          v.gain.gain.cancelScheduledValues(now);
          if (immediate) {
            v.gain.gain.setValueAtTime(0, now);
          } else {
            v.gain.gain.setTargetAtTime(0, now, 0.02);
          }
        }
        v.node?.stop?.(immediate ? now : now + 0.05);
      } catch {
        // Ignore already-stopped nodes
      }
    }
    activeVoices.clear();
  }

  function syncMasterGain(immediate = false) {
    const ctx = resolveContext();
    if (!ctx || !masterGain || pipelineCtx !== ctx) return;
    const target = active && !muted && ctx.state === 'running' ? TARGET_GAIN : 0;
    const now = ctx.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(now);
      if (immediate || target === 0) {
        masterGain.gain.setTargetAtTime(target, now, target === 0 ? 0.03 : 0.12);
      } else {
        masterGain.gain.setTargetAtTime(target, now, 0.18);
      }
    } catch {
      // Safe fallback
    }
  }

  function scheduleTone(ctx, { freq, type, time, attack, decay, peak, cutoff = 2000 }) {
    if (!ctx || !masterGain || !Number.isFinite(freq) || freq <= 0) return;
    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);

      const voice = { node: osc, gain };
      activeVoices.add(voice);
      osc.onended = () => activeVoices.delete(voice);
      osc.start(time);
      osc.stop(time + attack + decay + 0.03);
    } catch {
      // Ignore scheduling errors on teardown/suspend
    }
  }

  function scheduleBossPulse(ctx, time, accent = false) {
    if (!ctx || !masterGain) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(accent ? 128 : 94, time);
      osc.frequency.exponentialRampToValueAtTime(38, time + 0.09);
      gain.gain.setValueAtTime(accent ? 0.34 : 0.22, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
      osc.connect(gain);
      gain.connect(masterGain);
      const voice = { node: osc, gain };
      activeVoices.add(voice);
      osc.onended = () => activeVoices.delete(voice);
      osc.start(time);
      osc.stop(time + 0.13);
    } catch {
      // Safe fallback
    }
  }

  function scheduleStep(ctx, theme, step, time) {
    const arpNote = theme.arp[step % theme.arp.length];
    if (arpNote != null) {
      scheduleTone(ctx, {
        freq: midiToHz(arpNote),
        type: theme.arpType,
        time,
        attack: 0.012,
        decay: theme.arpDecay,
        peak: theme.arpGain,
        cutoff: theme.arpCutoff,
      });
    }

    const bassNote = theme.bass[step % theme.bass.length];
    if (bassNote != null) {
      scheduleTone(ctx, {
        freq: midiToHz(bassNote),
        type: theme === THEMES.boss ? 'sawtooth' : 'triangle',
        time,
        attack: 0.015,
        decay: theme.stepSec * (theme === THEMES.boss ? 1.1 : 2.6),
        peak: theme.bassGain,
        cutoff: theme === THEMES.boss ? 580 : 420,
      });
    }

    const padChord = theme.padRoots[step % theme.length];
    if (Array.isArray(padChord)) {
      const padDur = theme.stepSec * 7.5;
      for (let i = 0; i < padChord.length; i++) {
        scheduleTone(ctx, {
          freq: midiToHz(padChord[i]),
          type: 'sine',
          time,
          attack: 0.18,
          decay: padDur,
          peak: theme.padGain,
          cutoff: 720,
        });
      }
    }

    if (theme.perc && step % 2 === 0) {
      scheduleBossPulse(ctx, time, step % 4 === 0);
    }
  }

  function pump() {
    if (destroyed || !active || muted) return;
    const ctx = resolveContext();
    if (!ctx || ctx.state !== 'running') return;
    if (!ensurePipeline(ctx)) return;
    syncMasterGain();

    const theme = THEMES[currentTheme] || THEMES.overworld;
    const now = ctx.currentTime;
    if (nextStepTime < now - theme.stepSec) {
      nextStepTime = now + 0.03;
    }
    let guard = 0;
    while (nextStepTime < now + LOOKAHEAD_SEC && guard < 12) {
      scheduleStep(ctx, theme, stepIndex, nextStepTime);
      nextStepTime += theme.stepSec;
      stepIndex = (stepIndex + 1) % theme.length;
      guard++;
    }
  }

  function stopLoop(immediate = false) {
    if (timerId) {
      clearInterval(timerId);
      timerId = 0;
    }
    syncMasterGain(immediate);
    if (immediate) {
      stopVoices(true);
    }
  }

  function startLoop() {
    if (destroyed || !active || muted) return;
    const ctx = resolveContext();
    if (!ctx || ctx.state !== 'running') return;
    if (!ensurePipeline(ctx)) return;

    syncMasterGain();
    if (!timerId) {
      nextStepTime = Math.max(nextStepTime, ctx.currentTime + 0.02);
      pump();
      timerId = setInterval(pump, TICK_MS);
    }
  }

  function setTheme(themeName) {
    const next = normalizeTheme(themeName);
    if (next === currentTheme) return;
    currentTheme = next;
    stepIndex = 0;
    const ctx = resolveContext();
    if (ctx && active && !muted && ctx.state === 'running') {
      stopVoices(false);
      nextStepTime = ctx.currentTime + 0.04;
      pump();
    }
  }

  function setActive(bool) {
    const next = Boolean(bool) && !destroyed;
    if (next === active) {
      if (next && !muted) startLoop();
      return;
    }
    active = next;
    if (active && !muted) {
      startLoop();
    } else {
      stopLoop(!active);
    }
  }

  function setMuted(bool) {
    const next = Boolean(bool);
    muted = next;
    if (muted) {
      stopLoop(true);
    } else if (active) {
      startLoop();
    }
  }

  function unlock() {
    if (destroyed) return;
    const ctx = resolveContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'running') {
        if (active && !muted) startLoop();
      } else {
        ctx
          .resume()
          .then(() => {
            if (active && !muted && !destroyed) startLoop();
          })
          .catch(() => {});
      }
    } catch {
      // Safe when autoplay policy blocks resume outside user gesture
    }
  }

  function destroy() {
    destroyed = true;
    active = false;
    stopLoop(true);
    try {
      masterGain?.disconnect?.();
      compNode?.disconnect?.();
    } catch {
      // Ignore disconnect errors
    }
    pipelineCtx = null;
    masterGain = null;
    compNode = null;
    if (ownCtx && typeof ownCtx.close === 'function') {
      ownCtx.close().catch(() => {});
    }
    ownCtx = null;
  }

  return {
    setTheme,
    setActive,
    setMuted,
    unlock,
    destroy,
    getTheme: () => currentTheme,
    isActive: () => active,
    isMuted: () => muted,
  };
}
