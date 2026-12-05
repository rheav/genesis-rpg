import {
  context as plinkContext,
  muted as plinkMuted,
  play as plinkPlay,
  preload as plinkPreload,
  stopAll as plinkStopAll,
  unlockAudio,
  volume as plinkVolume,
} from '../../vendor/plinkfx/core.js';
import {
  block,
  bossIntro,
  bowTwang,
  cardDeal,
  chargeUp,
  chestOpen,
  click,
  coin,
  crateBreak,
  crit,
  dash,
  deny,
  doorOpen,
  enchant,
  equip,
  explosion,
  explosionBig,
  fireball,
  gameOver,
  ghostMoan,
  heal,
  heart,
  hit,
  hitHeavy,
  hurt,
  ice,
  jumpHigh,
  kaChing,
  landHeavy,
  levelUp,
  lever,
  lightning,
  magicMissile,
  notify,
  pageTurn,
  pickupItem,
  portal,
  potionDrink,
  powerup,
  puzzleSolved,
  ricochet,
  roundStart,
  select,
  slimeBlob,
  spellCast,
  stab,
  stepGrass,
  stepStone,
  swing,
  swordClash,
  teleport,
  thunderCrack,
  victory,
  whoosh,
  windLoop,
  xpOrb,
} from '../../vendor/plinkfx/sounds.js';
import { createMusicEngine } from './music.js';

const CUE_MAP = {
  swing: { sound: swing, volume: 0.75, rate: 1, cooldown: 0.05, voices: 3 },
  comboSlash: { sound: whoosh, volume: 0.78, rate: 1.22, cooldown: 0.04, voices: 4 },
  dash: { sound: dash, volume: 0.85, rate: 1, cooldown: 0.08, voices: 2 },
  groundPound: { sound: landHeavy, volume: 0.95, rate: 0.85, cooldown: 0.12, voices: 2 },
  hit: { sound: hit, volume: 0.85, rate: 1, cooldown: 0.035, voices: 4 },
  crit: { sound: crit, volume: 0.9, rate: 1, cooldown: 0.04, voices: 3 },
  parry: { sound: swordClash, volume: 0.85, rate: 1.05, cooldown: 0.06, voices: 2 },
  block: { sound: block, volume: 0.8, rate: 1, cooldown: 0.05, voices: 3 },
  ricochet: { sound: ricochet, volume: 0.82, rate: 1.05, cooldown: 0.05, voices: 3 },
  arcaneBolt: { sound: magicMissile, volume: 0.72, rate: 1, cooldown: 0.05, voices: 4 },
  fireball: { sound: fireball, volume: 0.85, rate: 1, cooldown: 0.08, voices: 3 },
  explosion: { sound: explosion, volume: 0.85, rate: 1, cooldown: 0.08, voices: 2 },
  frost: { sound: ice, volume: 0.85, rate: 1, cooldown: 0.08, voices: 2 },
  shatter: { sound: ice, volume: 0.92, rate: 1.25, cooldown: 0.06, voices: 3 },
  lightning: { sound: lightning, volume: 0.85, rate: 1, cooldown: 0.1, voices: 2 },
  blink: { sound: teleport, volume: 0.8, rate: 1.1, cooldown: 0.08, voices: 2 },
  hurt: { sound: hurt, volume: 0.8, rate: 1, cooldown: 0.12, voices: 2 },
  wave: { sound: roundStart, volume: 0.8, rate: 1, cooldown: 0.25, voices: 1 },
  select: { sound: select, volume: 0.75, rate: 1, cooldown: 0.04, voices: 2 },
  step: { sound: stepStone, volume: 0.48, rate: 1, cooldown: 0.24, voices: 2 },

  // Phase 3 cues
  coin: { sound: coin, volume: 0.72, rate: 1, cooldown: 0.04, voices: 4 },
  xp: { sound: xpOrb, volume: 0.65, rate: 1, cooldown: 0.03, voices: 5 },
  heal: { sound: heart, volume: 0.82, rate: 1, cooldown: 0.08, voices: 2 },
  powerup: { sound: powerup, volume: 0.82, rate: 1, cooldown: 0.1, voices: 2 },
  levelUp: { sound: levelUp, volume: 0.9, rate: 1, cooldown: 0.25, voices: 1 },
  barrel: { sound: explosionBig, volume: 0.92, rate: 1, cooldown: 0.08, voices: 2 },
  crateBreak: { sound: crateBreak, volume: 0.82, rate: 1, cooldown: 0.06, voices: 3 },
  bossIntro: { sound: bossIntro, volume: 0.92, rate: 1, cooldown: 0.4, voices: 1 },
  stagger: { sound: swordClash, volume: 0.92, rate: 0.78, cooldown: 0.12, voices: 2 },
  portal: { sound: portal, volume: 0.85, rate: 1, cooldown: 0.3, voices: 1 },
  cardDeal: { sound: cardDeal, volume: 0.75, rate: 1, cooldown: 0.05, voices: 3 },
  victory: { sound: victory, volume: 0.85, rate: 1, cooldown: 0.4, voices: 1 },
  gameOver: { sound: gameOver, volume: 0.82, rate: 1, cooldown: 0.4, voices: 1 },

  // Phase 5 Open World & Dungeon cues
  chestOpen: { sound: chestOpen, volume: 0.85, rate: 1, cooldown: 0.12, voices: 2 },
  lever: { sound: lever, volume: 0.82, rate: 1, cooldown: 0.12, voices: 2 },
  doorOpen: { sound: doorOpen, volume: 0.88, rate: 1, cooldown: 0.2, voices: 2 },
  campfire: { sound: heal, volume: 0.55, rate: 1, cooldown: 0.65, voices: 2 },
  mapOpen: { sound: pageTurn, volume: 0.72, rate: 1, cooldown: 0.08, voices: 2 },
  spikes: { sound: hitHeavy, volume: 0.82, rate: 1.05, cooldown: 0.18, voices: 2 },
  stepGrass: { sound: stepGrass, volume: 0.45, rate: 1, cooldown: 0.24, voices: 2 },

  // Phase 6 Classes, Gear, NPCs, Quests, Puzzles & World Events
  arrow: { sound: bowTwang, volume: 0.78, rate: 1, cooldown: 0.05, voices: 4 },
  dagger: { sound: stab, volume: 0.76, rate: 1.08, cooldown: 0.04, voices: 4 },
  slime: { sound: slimeBlob, volume: 0.74, rate: 1, cooldown: 0.08, voices: 3 },
  ghost: { sound: ghostMoan, volume: 0.76, rate: 1, cooldown: 0.14, voices: 2 },
  potion: { sound: potionDrink, volume: 0.84, rate: 1, cooldown: 0.14, voices: 2 },
  equip: { sound: equip, volume: 0.84, rate: 1, cooldown: 0.08, voices: 2 },
  buy: { sound: kaChing, volume: 0.8, rate: 1, cooldown: 0.08, voices: 2 },
  quest: { sound: victory, volume: 0.84, rate: 1, cooldown: 0.35, voices: 1 },
  puzzle: { sound: puzzleSolved, volume: 0.88, rate: 1, cooldown: 0.35, voices: 1 },
  event: { sound: notify, volume: 0.82, rate: 1, cooldown: 0.25, voices: 2 },

  // Phase 8 Paladin cues
  holySmite: { sound: thunderCrack, volume: 0.9, rate: 1.05, cooldown: 0.14, voices: 2 },
  hammerSwing: { sound: landHeavy, volume: 0.88, rate: 0.96, cooldown: 0.06, voices: 3 },
  consecration: { sound: enchant, volume: 0.85, rate: 1.0, cooldown: 0.25, voices: 2 },
  stanceSwap: { sound: equip, volume: 0.85, rate: 1.12, cooldown: 0.08, voices: 2 },
  blessedHammer: { sound: whoosh, volume: 0.78, rate: 1.15, cooldown: 0.06, voices: 4 },

  // Phase 12 Necromancer & Cleric cues
  darkCast: { sound: magicMissile, volume: 0.78, rate: 0.76, cooldown: 0.05, voices: 4 },
  curseHex: { sound: ghostMoan, volume: 0.78, rate: 1.05, cooldown: 0.12, voices: 3 },
  scytheReap: { sound: whoosh, volume: 0.9, rate: 0.88, cooldown: 0.08, voices: 3 },
  soulDrain: { sound: teleport, volume: 0.82, rate: 0.78, cooldown: 0.14, voices: 2 },
  holyChime: { sound: enchant, volume: 0.8, rate: 1.18, cooldown: 0.05, voices: 4 },
  solarBowDraw: { sound: bowTwang, volume: 0.84, rate: 1.16, cooldown: 0.08, voices: 3 },
  solarPiercer: { sound: thunderCrack, volume: 0.84, rate: 1.32, cooldown: 0.1, voices: 2 },
  sanctuaryChoir: { sound: heal, volume: 0.88, rate: 1.04, cooldown: 0.2, voices: 2 },

  // cues the game already emitted with no entry (they were silent), and a UI error sound
  charge: { sound: chargeUp, volume: 0.8, rate: 1, cooldown: 0.2, voices: 2 },
  jump: { sound: jumpHigh, volume: 0.8, rate: 1, cooldown: 0.15, voices: 2 },
  magic: { sound: spellCast, volume: 0.78, rate: 1, cooldown: 0.08, voices: 3 },
  pickup: { sound: pickupItem, volume: 0.75, rate: 1, cooldown: 0.05, voices: 3 },
  ui: { sound: click, volume: 0.7, rate: 1, cooldown: 0.04, voices: 2 },
  error: { sound: deny, volume: 0.75, rate: 1, cooldown: 0.12, voices: 2 },
};

const PRELOAD_SOUNDS = Array.from(
  new Set([...Object.values(CUE_MAP).map((c) => c.sound), windLoop])
);

let unlockListenersBound = false;
let preloaded = false;

function clampVal(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/**
 * Spatialized & combo-reactive audio controller powered by vendored plinkfx.
 */
export function createAudio(options = {}) {
  let mutedState = false;
  const cueLastAt = new Map(); // cooldowns per cue: cues that share a sound (parry/stagger) no longer block each other
  const warnedCues = new Set();
  let ambienceDesired = false;
  let windVoice = null;
  let panResolver = typeof options.getPanCenter === 'function' ? options.getPanCenter : null;
  let halfSpanProvider = options.halfSpan ?? 400;
  const music = createMusicEngine(() =>
    typeof AudioContext !== 'undefined' ? plinkContext() : null
  );

  try {
    plinkVolume(0.9);
    plinkMuted(false);
    if (!unlockListenersBound) {
      unlockListenersBound = true;
      unlockAudio();
    }
  } catch {
    // Safe if AudioContext is unavailable
  }

  function resolveHalfSpan() {
    const val = typeof halfSpanProvider === 'function' ? halfSpanProvider() : halfSpanProvider;
    return Number.isFinite(val) && val > 0 ? val : 400;
  }

  function warmup() {
    if (preloaded) return;
    preloaded = true;
    try {
      plinkPreload(PRELOAD_SOUNDS, 4).catch?.(() => {});
    } catch {
      // Safe fallback
    }
  }

  function syncAmbience() {
    const shouldPlay = ambienceDesired && !mutedState;
    if (!shouldPlay) {
      if (windVoice) {
        try {
          windVoice.stop(0.25);
        } catch {
          // Ignore stop errors
        }
        windVoice = null;
      }
      return;
    }

    if (windVoice) return;
    if (typeof AudioContext === 'undefined') return;

    try {
      const ctx = plinkContext();
      if (!ctx || ctx.state !== 'running') return;
      windVoice = plinkPlay(windLoop, {
        volume: 0.12,
        loop: true,
        voices: 1,
        cooldown: 0,
      }) || null;
    } catch {
      windVoice = null;
    }
  }

  function setAmbienceActive(active) {
    ambienceDesired = Boolean(active);
    syncAmbience();
  }

  function unlock() {
    if (typeof AudioContext === 'undefined') return;
    try {
      const ctx = plinkContext();
      if (ctx) {
        if (ctx.state === 'running') {
          syncAmbience();
          music.unlock();
        } else {
          ctx
            .resume()
            .then(() => {
              syncAmbience();
              music.unlock();
            })
            .catch(() => {});
        }
      }
      warmup();
    } catch {
      // Safe when blocked or unavailable
    }
  }

  function setPanContext(resolverFn, spanPxOrFn) {
    panResolver = typeof resolverFn === 'function' ? resolverFn : null;
    if (typeof spanPxOrFn === 'function' || (Number.isFinite(spanPxOrFn) && spanPxOrFn > 0)) {
      halfSpanProvider = spanPxOrFn;
    }
  }

  function computePan(opts) {
    if (!opts) return 0;
    if (Number.isFinite(opts.pan)) {
      return clampVal(opts.pan, -1, 1);
    }
    if (Number.isFinite(opts.wx)) {
      const centerWx = Number.isFinite(opts.centerWx)
        ? opts.centerWx
        : panResolver
          ? panResolver()
          : null;
      if (Number.isFinite(centerWx)) {
        return clampVal((opts.wx - centerWx) / resolveHalfSpan(), -0.85, 0.85);
      }
    }
    return 0;
  }

  function computeRate(cfg, opts) {
    let rate = cfg.rate ?? 1;
    if (opts && Number.isFinite(opts.rate) && opts.rate > 0) {
      rate *= opts.rate;
    }
    const combo = opts && Number.isFinite(opts.combo) ? opts.combo : 0;
    if (combo > 1) {
      rate *= 1 + Math.min(combo - 1, 10) * 0.025;
    }
    return clampVal(rate, 0.5, 2.0);
  }

  function play(name, opts = {}) {
    if (mutedState) return undefined;
    const cfg = CUE_MAP[name];
    if (!cfg) {
      if (!warnedCues.has(name)) {
        warnedCues.add(name);
        console.warn(`[audio] unknown cue "${name}" (no CUE_MAP entry)`);
      }
      return undefined;
    }
    const now = performance.now() / 1000;
    if (now - (cueLastAt.get(name) ?? -Infinity) < cfg.cooldown) return undefined;
    cueLastAt.set(name, now);

    try {
      const voice = plinkPlay(cfg.sound, {
        volume: opts && Number.isFinite(opts.volume) ? cfg.volume * opts.volume : cfg.volume,
        rate: computeRate(cfg, opts),
        pan: computePan(opts),
        cooldown: 0,
        voices: cfg.voices,
      });
      if (ambienceDesired && !windVoice) {
        syncAmbience();
      }
      return voice;
    } catch {
      return undefined;
    }
  }

  function setMuted(bool) {
    mutedState = Boolean(bool);
    music.setMuted(mutedState);
    try {
      plinkMuted(mutedState);
      if (mutedState) {
        syncAmbience();
        plinkStopAll();
      } else {
        syncAmbience();
      }
    } catch {
      // Safe fallback
    }
  }

  function isMuted() {
    return mutedState;
  }

  function setMusicTheme(themeName) {
    music.setTheme(themeName);
  }

  function setMusicActive(active) {
    music.setActive(active);
  }

  function destroy() {
    ambienceDesired = false;
    syncAmbience();
    music.destroy();
  }

  return {
    play,
    setMuted,
    isMuted,
    unlock,
    setAmbienceActive,
    setPanContext,
    setMusicTheme,
    setMusicActive,
    music,
    destroy,
  };
}
