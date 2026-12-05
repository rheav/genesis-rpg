import { PAL, clamp, createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as darkExplosionMod from '../../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import * as smallExplosionMod from '../../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import * as poofMod from '../../../vendor/pixelfx/src/fx/spawn/poof.js';
import { Z_SCALE } from '../../engine/camera.js';
import { WORLD_BOUNDS } from '../../engine/arena.js';
import { PLAGUE_PAL, VOID_PAL } from './palettes.js';

let nextSeed = 100;
export const seed = () => (nextSeed = (nextSeed + 7) % 99991);

export function getCombatWorld(ctx) {
  const mgr = ctx?.monsterManager || ctx || {};
  return {
    mgr,
    monsters: mgr.monsters || ctx?.monsters || [],
    projectiles: mgr.projectiles || ctx?.projectiles || [],
    destructibles: mgr.destructibles || ctx?.destructibles || [],
    pickups: mgr.pickups || ctx?.pickups || [],
    worldFx: mgr.worldFx || ctx?.worldFx || [],
    floatingTexts: mgr.floatingTexts || ctx?.floatingTexts || [],
    timedEvents: mgr.timedEvents || null,
  };
}

export function emitSfx(ctx, cue, wx, combo = 0) {
  ctx?.playSfx?.(cue, { wx, combo });
}

export function getZScale(ctx) {
  return ctx?.camera?.zScale ?? ctx?.sceneManager?.activeScene?.zScale ?? ctx?.scene?.zScale ?? Z_SCALE;
}

export const YAW_STEPS = 24;
export const YAW_STEP = (Math.PI * 2) / YAW_STEPS;

export function normalizeYaw(rad) {
  let a = Number.isFinite(rad) ? rad : 0;
  const tau = Math.PI * 2;
  a = ((a + Math.PI) % tau + tau) % tau - Math.PI;
  if (a <= -Math.PI + 1e-9) a = Math.PI;
  return a === 0 ? 0 : a;
}

export function snapYaw(rad) {
  const norm = normalizeYaw(rad);
  const idx = Math.round(norm / YAW_STEP);
  return normalizeYaw(idx * YAW_STEP);
}

export function turnTowardYaw(currentYaw, targetYaw, maxStep) {
  const cur = Number.isFinite(currentYaw) ? currentYaw : 0;
  const tgt = Number.isFinite(targetYaw) ? targetYaw : cur;
  const diff = Math.atan2(Math.sin(tgt - cur), Math.cos(tgt - cur));
  if (!Number.isFinite(maxStep) || Math.abs(diff) <= maxStep) return normalizeYaw(tgt);
  return normalizeYaw(cur + Math.sign(diff) * maxStep);
}

export function syncPlayerYawFromAim(player, angle) {
  const yaw = snapYaw(angle);
  player._rawYaw = yaw;
  player.yaw = yaw;
  player.face = Math.cos(yaw) >= -0.05 ? 1 : -1;
  return yaw;
}

export function getWorldBounds(ctx) {
  const sc = ctx?.sceneManager?.activeScene || ctx?.scene;
  if (sc && Number.isFinite(sc.worldWidth) && Number.isFinite(sc.worldHeight)) {
    return {
      minX: 24,
      maxX: sc.worldWidth - 24,
      minZ: 24,
      maxZ: sc.worldHeight - 24,
    };
  }
  return WORLD_BOUNDS;
}

export function clampPosSafe(wx, wz, radius, ctx) {
  if (ctx?.sceneManager?.clampPos) return ctx.sceneManager.clampPos(wx, wz, radius);
  if (ctx?.scene?.clampPos) return ctx.scene.clampPos(wx, wz, radius);
  if (ctx?.arena?.clampPos) return ctx.arena.clampPos(wx, wz, radius);
  if (ctx?.clampPos) return ctx.clampPos(wx, wz, radius);
  const b = getWorldBounds(ctx);
  return {
    wx: clamp(wx, b.minX, b.maxX),
    wz: clamp(wz, b.minZ, b.maxZ),
  };
}

export function advanceAlongWorld(player, dx, dz, ctx) {
  // substeps shorter than the radius: one big clamp could land past a thin wall (closed boss door)
  const r = player.radius || 10;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.8)));
  for (let i = 0; i < n; i++) {
    const next = clampPosSafe(player.wx + dx / n, player.wz + dz / n, r, ctx);
    player.wx = next.wx;
    player.wz = next.wz;
  }
}

export function spawnWorldFx(ctx, mod, wx, wz, wy = 0, opts = {}) {
  const { worldFx } = getCombatWorld(ctx);
  const { rotate2d, angle, pivotY, layer, budget, ...fxOpts } = opts || {};
  // budget (opt-in, death bursts only) for several cultist/summoner deaths at once: extras become a cheap poof;
  // attack cues, boss deaths and impacts always play in full
  const cap = !budget ? Infinity : mod === darkExplosionMod ? 2 : mod === smallExplosionMod ? 4 : Infinity;
  if (cap !== Infinity && worldFx.reduce((n, e) => n + (e.fx?.meta === mod.meta), 0) >= cap) mod = poofMod;
  const fx = createFx(mod, { x: 0, y: 0, seed: seed(), light: 0.38, ...fxOpts });
  const entry = { wx, wz, wy, fx };
  if (rotate2d) entry.rotate2d = true;
  if (Number.isFinite(angle)) entry.angle = angle;
  if (Number.isFinite(pivotY)) entry.pivotY = pivotY;
  if (layer !== undefined) entry.layer = layer;
  worldFx.push(entry);
  return fx;
}

export function resolveFloatingTextColor(str, isCrit, palette) {
  if (typeof palette === 'string' && palette.startsWith('#')) return palette;
  if (
    palette === PAL.gold ||
    palette === PAL.holy ||
    str.includes('FAITH') ||
    str.includes('HAMMER') ||
    str.includes('SWORD') ||
    str.includes('PARRY') ||
    str.includes('REFLECT') ||
    str.includes('STAGGER')
  ) {
    return '#ffe468';
  }
  if (palette === PAL.fire || str.includes('MELT')) return '#ff7048';
  if (palette === PAL.ice || str.includes('SHATTER') || str.includes('MANA') || str.includes('FROZEN')) {
    return '#8ae8ff';
  }
  if (palette === VOID_PAL) return '#b678ff';
  if (palette === PLAGUE_PAL) return '#6ae696';
  if (palette === PAL.poison || str.includes('HP')) return '#74e87e';
  if (palette === PAL.volt || str.includes('OVERLOAD')) return '#ffe468';
  if (palette === PAL.arcane) return '#d29cff';
  if (palette === PAL.blood) return '#ff6b6b';
  return isCrit ? '#ffe468' : '#f4f7ff';
}

export function spawnFloatingText(ctx, wx, wz, wy, text, isCrit = false, palette = null) {
  const { floatingTexts } = getCombatWorld(ctx);
  if (!Array.isArray(floatingTexts)) return null;
  const str = String(text ?? '');
  const isMinor = str.startsWith('+');
  const color = resolveFloatingTextColor(str, isCrit, palette);
  // Merge simultaneous minor popups of the same kind and color nearby ('+10 XP' + '+10 XP' -> '+20 XP');
  // the color keeps a monster's self-heal apart from the player's lifesteal
  if (isMinor && !isCrit) {
    const kind = str.replace(/\d+/g, '#');
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const prev = floatingTexts[i];
      if (!prev || prev.age > 0.34) continue;
      if (
        prev.isMinor &&
        prev.color === color &&
        String(prev.text).replace(/\d+/g, '#') === kind &&
        Math.abs((prev.wx || 0) - (wx || 0)) <= 36 &&
        Math.abs((prev.wz || 0) - (wz || 0)) <= 28
      ) {
        const sum = (parseInt(String(prev.text).slice(1), 10) || 0) + (parseInt(str.slice(1), 10) || 0);
        if (sum > 0) prev.text = str.replace(/\d+/, String(sum));
        prev.age = 0;
        return prev;
      }
    }
  }
  while (floatingTexts.length >= 10) {
    floatingTexts.shift();
  }
  const duration = isCrit ? 0.64 : 0.48;
  const entry = {
    wx: (wx || 0) + (Math.random() - 0.5) * 8,
    wz: (wz || 0) + (isCrit ? 2 : 1),
    wy: (wy || 0) + (isCrit ? 28 : 22),
    vx: (Math.random() - 0.5) * 14,
    vy: isCrit ? 26 : 19,
    age: 0,
    duration,
    text: str,
    isCrit: Boolean(isCrit),
    isMinor,
    color,
    outline: '#080710',
    fx: {
      update(dt) {
        if (!dt || dt <= 0) return;
        entry.age += dt;
        entry.wx += entry.vx * dt;
        entry.wy += entry.vy * dt;
        entry.vy *= Math.exp(-2.4 * dt);
      },
      done() {
        return entry.age >= entry.duration;
      },
    },
  };
  floatingTexts.push(entry);
  return entry;
}
