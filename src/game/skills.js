import {
  createFx,
  poseAt,
  posed,
  STAND,
  READY,
  DUMMY_PAL,
  PAL,
  hex,
  clamp,
} from '../../vendor/pixelfx/src/core/index.js';

import * as swordSlashMod from '../../vendor/pixelfx/src/fx/melee/sword-slash.js';
import * as doubleSlashMod from '../../vendor/pixelfx/src/fx/melee/double-slash.js';
import * as heavyCleaveMod from '../../vendor/pixelfx/src/fx/melee/heavy-cleave.js';
import * as swordComboMod from '../../vendor/pixelfx/src/fx/moves/sword-combo.js';
import * as dashStrikeMod from '../../vendor/pixelfx/src/fx/moves/dash-strike.js';
import * as groundPoundMod from '../../vendor/pixelfx/src/fx/moves/ground-pound.js';
import * as groundSlamMod from '../../vendor/pixelfx/src/fx/impacts/ground-slam.js';
import * as divineShieldMod from '../../vendor/pixelfx/src/fx/holy/divine-shield.js';
import * as shieldBlockMod from '../../vendor/pixelfx/src/fx/impacts/shield-block.js';
import * as parryMod from '../../vendor/pixelfx/src/fx/impacts/parry.js';
import * as blessingMod from '../../vendor/pixelfx/src/fx/holy/blessing.js';

import * as fireballThrowMod from '../../vendor/pixelfx/src/fx/moves/fireball-throw.js';
import * as fireballMod from '../../vendor/pixelfx/src/fx/fire/fireball.js';
import * as smallExplosionMod from '../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import * as plasmaShotMod from '../../vendor/pixelfx/src/fx/projectiles/plasma-shot.js';
import * as spellChargeMod from '../../vendor/pixelfx/src/fx/arcane/spell-charge.js';
import * as frostNovaMod from '../../vendor/pixelfx/src/fx/ice/frost-nova.js';
import * as freezeMod from '../../vendor/pixelfx/src/fx/ice/freeze.js';
import * as iceShatterMod from '../../vendor/pixelfx/src/fx/ice/ice-shatter.js';
import * as lightningCallMod from '../../vendor/pixelfx/src/fx/moves/lightning-call.js';
import * as lightningStrikeMod from '../../vendor/pixelfx/src/fx/lightning/lightning-strike.js';
import * as chainLightningMod from '../../vendor/pixelfx/src/fx/lightning/chain-lightning.js';
import * as thunderclapMod from '../../vendor/pixelfx/src/fx/lightning/thunderclap.js';
import * as forceFieldMod from '../../vendor/pixelfx/src/fx/scifi/force-field.js';
import * as blinkOutMod from '../../vendor/pixelfx/src/fx/arcane/blink-out.js';
import * as blinkInMod from '../../vendor/pixelfx/src/fx/arcane/blink-in.js';

import * as hitFlashMod from '../../vendor/pixelfx/src/fx/impacts/hit-flash.js';
import * as hitSparkMod from '../../vendor/pixelfx/src/fx/impacts/hit-spark.js';
import * as critHitMod from '../../vendor/pixelfx/src/fx/impacts/crit-hit.js';
import * as ricochetMod from '../../vendor/pixelfx/src/fx/impacts/ricochet.js';
import * as fireRingMod from '../../vendor/pixelfx/src/fx/fire/fire-ring.js';
import * as earthSpikeMod from '../../vendor/pixelfx/src/fx/nature/earth-spike.js';
import * as poofMod from '../../vendor/pixelfx/src/fx/spawn/poof.js';
import * as hasteMod from '../../vendor/pixelfx/src/fx/status/haste.js';
import * as arrowShotMod from '../../vendor/pixelfx/src/fx/moves/arrow-shot.js';
import * as arrowMod from '../../vendor/pixelfx/src/fx/projectiles/arrow.js';
import * as daggerFlurryMod from '../../vendor/pixelfx/src/fx/melee/dagger-flurry.js';
import * as clawSwipeMod from '../../vendor/pixelfx/src/fx/melee/claw-swipe.js';
import * as starFallMod from '../../vendor/pixelfx/src/fx/arcane/star-fall.js';
import * as fireTornadoMod from '../../vendor/pixelfx/src/fx/fire/fire-tornado.js';
import * as meteorCallMod from '../../vendor/pixelfx/src/fx/moves/meteor-call.js';
import * as meteorMod from '../../vendor/pixelfx/src/fx/fire/meteor.js';
import * as blizzardVortexMod from '../../vendor/pixelfx/src/fx/ice/blizzard-vortex.js';
import * as iceLanceMod from '../../vendor/pixelfx/src/fx/ice/ice-lance.js';
import * as holySmiteMod from '../../vendor/pixelfx/src/fx/moves/holy-smite.js';
import * as smiteMod from '../../vendor/pixelfx/src/fx/holy/smite.js';
import * as poisonCloudMod from '../../vendor/pixelfx/src/fx/nature/poison-cloud.js';
import * as scytheReapMod from '../../vendor/pixelfx/src/fx/melee/scythe-reap.js';
import * as birdMod from '../../vendor/pixelfx/src/fx/critters/bird.js';
import * as wispMod from '../../vendor/pixelfx/src/fx/critters/wisp.js';
import * as arcaneOrbMod from '../../vendor/pixelfx/src/fx/arcane/arcane-orb.js';
import * as healMod from '../../vendor/pixelfx/src/fx/holy/heal.js';
import * as blessedHammerMod from '../../vendor/pixelfx/src/fx/holy/blessed-hammer.js';
import * as consecrationMod from '../../vendor/pixelfx/src/fx/holy/consecration.js';
import * as celestialCleaveMod from '../../vendor/pixelfx/src/fx/holy/celestial-cleave.js';
import * as holyPillarMod from '../../vendor/pixelfx/src/fx/holy/holy-pillar.js';
import * as resurrectionMod from '../../vendor/pixelfx/src/fx/holy/resurrection.js';
import * as holyArrowMod from '../../vendor/pixelfx/src/fx/holy/holy-arrow.js';
import * as skullBoltMod from '../../vendor/pixelfx/src/fx/shadow/skull-bolt.js';
import * as plagueMiasmaMod from '../../vendor/pixelfx/src/fx/shadow/plague-miasma.js';
import * as hexSigilMod from '../../vendor/pixelfx/src/fx/shadow/hex-sigil.js';
import * as blackHoleMod from '../../vendor/pixelfx/src/fx/shadow/black-hole.js';
import * as darkExplosionMod from '../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import * as batMod from '../../vendor/pixelfx/src/fx/critters/bat.js';
import { getActiveMasteryForSkill } from './upgrades.js';
import { Z_SCALE } from '../engine/camera.js';
import { WORLD_BOUNDS } from '../engine/arena.js';

const STEEL_HEX = {
  hi: '#ffffff',
  a: '#e8edf6',
  b: '#a4afc6',
  d: '#68748f',
  gold: '#ffd84a',
  goldD: '#b8862a',
  grip: '#7a3a2a',
  gripD: '#4a2018',
  wood: '#8a5a32',
  woodD: '#5a3820',
  dark: '#3a3448',
  darkD: '#262033',
  olive: '#58663f',
  oliveA: '#7d8c58',
  oliveD: '#3a4529',
};

let nextSeed = 100;
const seed = () => (nextSeed = (nextSeed + 7) % 99991);

/**
 * Build a Map<uint32, uint32> remapping DUMMY_PAL and STEEL colors for `blitPosed`.
 */
export const VOID_PAL = ['#090412', '#1f1038', '#421d7a', '#7035c2', '#9d5cec', '#b678ff', '#e4d4ff', '#ffffff'];
export const PLAGUE_PAL = ['#0c1f1a', '#163d2e', '#266e4a', '#3aa366', '#6ae696', '#a8f5be', '#e8fff0', '#ffffff'];

export function createPaletteMap(dummyOverrides = {}, steelOverrides = {}) {
  const map = new Map();
  for (const [k, srcHex] of Object.entries(DUMMY_PAL)) {
    const dstHex = dummyOverrides[k] ?? srcHex;
    map.set(hex(srcHex) >>> 0, hex(dstHex) >>> 0);
  }
  for (const [k, srcHex] of Object.entries(STEEL_HEX)) {
    const dstHex = steelOverrides[k] ?? srcHex;
    map.set(hex(srcHex) >>> 0, hex(dstHex) >>> 0);
  }
  return map;
}

export const PALETTE_MAPS = {
  knight: createPaletteMap(
    {
      k: '#0e101a',
      A: '#eef4ff',
      B: '#bcc9dd',
      C: '#7b8aa6',
      D: '#4a556e',
      E: '#c23442',
      F: '#8b1f2c',
      G: '#4e111a',
      J: '#262b3d',
      m: '#ffd452',
    },
    {
      hi: '#ffffff',
      a: '#eef4ff',
      b: '#aebdd6',
      d: '#667594',
      gold: '#ffd84a',
      goldD: '#b88424',
    }
  ),
  mage: createPaletteMap(
    {
      k: '#14091f',
      A: '#9248cc',
      B: '#6a2e9e',
      C: '#4d1f78',
      D: '#30124d',
      E: '#f0c49a',
      F: '#c48660',
      G: '#6e3d24',
      J: '#241138',
      m: '#66ecff',
    },
    {
      hi: '#e0fbff',
      a: '#6be5ff',
      b: '#6e4526',
      d: '#3d2212',
      gold: '#c8d4e8',
      goldD: '#7a879e',
    }
  ),
  skeleton: createPaletteMap(
    {
      k: '#120d0c',
      A: '#f4ebd4',
      B: '#d6c8a8',
      C: '#a39274',
      D: '#6e5e49',
      E: '#3d322e',
      F: '#261e1d',
      G: '#171214',
      J: '#3a2c24',
      m: '#ff5238',
    },
    {
      hi: '#d8c8b8',
      a: '#9e826c',
      b: '#704938',
      d: '#47281e',
      gold: '#8a5c32',
      goldD: '#54351b',
    }
  ),
  cultist: createPaletteMap(
    {
      k: '#0c070a',
      A: '#ba362e',
      B: '#7d2025',
      C: '#441623',
      D: '#24121b',
      E: '#ff8a2a',
      F: '#c44218',
      G: '#5e1a12',
      J: '#1f0e14',
      m: '#ffd452',
    },
    {
      hi: '#ffb668',
      a: '#8c3b2b',
      b: '#4f2026',
      d: '#2c131b',
      gold: '#ff8a2a',
      goldD: '#a83c18',
    }
  ),
  ranger: createPaletteMap(
    {
      k: '#0b1410',
      A: '#4aa873',
      B: '#2f7852',
      C: '#1d4a34',
      D: '#112c1f',
      E: '#4a3228',
      F: '#332019',
      G: '#1f130f',
      J: '#26201a',
      m: '#ffd84a',
    },
    {
      hi: '#f2f7ec',
      a: '#84d89e',
      b: '#6e4728',
      d: '#3d2514',
      gold: '#ffd84a',
      goldD: '#a87d24',
    }
  ),
  archer: createPaletteMap(
    {
      k: '#10140e',
      A: '#dfd8c2',
      B: '#afa388',
      C: '#58663f',
      D: '#333d24',
      E: '#3d2a20',
      F: '#261a14',
      G: '#17100c',
      J: '#2a2c22',
      m: '#ff7048',
    },
    {
      hi: '#eef4e0',
      a: '#a3b58c',
      b: '#6e4b2b',
      d: '#3d2817',
      gold: '#c29244',
      goldD: '#785622',
    }
  ),
  summoner: createPaletteMap(
    {
      k: '#0e0717',
      A: '#8246c2',
      B: '#53258c',
      C: '#33155c',
      D: '#1b0b33',
      E: '#e06eff',
      F: '#9e2ec2',
      G: '#4f1266',
      J: '#1c1026',
      m: '#ff5cb8',
    },
    {
      hi: '#f7c2ff',
      a: '#a45cf0',
      b: '#4c2673',
      d: '#281140',
      gold: '#ff6ae6',
      goldD: '#9c2ea6',
    }
  ),
  ghost: createPaletteMap(
    {
      k: '#10142a',
      A: '#d8e4ff',
      B: '#a3b8e2',
      C: '#6b84bb',
      D: '#3e4f86',
      E: '#232c52',
      F: '#172040',
      G: '#10142a',
      J: '#1b2442',
      m: '#ffffff',
    },
    {}
  ),
  paladin: createPaletteMap(
    {
      k: '#12101a',
      A: '#f6f8ff',
      B: '#cfd8ec',
      C: '#8d9bba',
      D: '#55607d',
      E: '#d93848',
      F: '#9e1f2f',
      G: '#59111d',
      J: '#2e2738',
      m: '#ffe05c',
    },
    {
      hi: '#ffffff',
      a: '#f4f8ff',
      b: '#ffd85c',
      d: '#b07b20',
      gold: '#ffe46b',
      goldD: '#b57b1b',
    }
  ),
  necromancer: createPaletteMap(
    {
      k: '#090612',
      A: '#d4d0c8',
      B: '#8e869c',
      C: '#4a3560',
      D: '#241736',
      E: '#b678ff',
      F: '#6ae696',
      G: '#1b3f30',
      J: '#181026',
      m: '#6ae696',
    },
    {
      hi: '#e4fff0',
      a: '#a89fc2',
      b: '#5c4b7d',
      d: '#281d40',
      gold: '#6ae696',
      goldD: '#1e5c42',
    }
  ),
  cleric: createPaletteMap(
    {
      k: '#1c1524',
      A: '#fbf7ee',
      B: '#e6dcc8',
      C: '#337cb8',
      D: '#1d4d7a',
      E: '#ffd859',
      F: '#68dcff',
      G: '#c9882c',
      J: '#9e8868',
      m: '#68dcff',
    },
    {
      hi: '#ffffff',
      a: '#ffe88c',
      b: '#d49a35',
      d: '#754616',
      gold: '#ffd859',
      goldD: '#a86518',
    }
  ),
};

/**
 * Construct a pixelfx `actor` mask/pixels descriptor from a live 3D rig pose.
 * Used by `onBody: true` effects (`hit-flash`, `freeze`, `blink-out`, `burning`).
 */
export function buildActorFromPose(pose, paletteMap) {
  const r = posed(pose);
  if (!r || !r.n) {
    return buildBoxActor(20, 38, 0, -38, '#9aa4b8');
  }
  const x0 = r.x0;
  const y0 = r.y0;
  const w = Math.max(1, r.x1 - x0 + 1);
  const h = Math.max(1, r.y1 - y0 + 1);
  const maskData = new Uint8Array(w * h);
  const pixels = new Uint32Array(w * h);
  for (let i = 0; i < r.n; i++) {
    const lx = r.xs[i] - x0;
    const ly = r.ys[i] - y0;
    if (lx < 0 || ly < 0 || lx >= w || ly >= h) continue;
    const idx = ly * w + lx;
    maskData[idx] = 1;
    const raw = r.color[i] >>> 0;
    pixels[idx] = paletteMap ? paletteMap.get(raw) ?? raw : raw;
  }
  return {
    mask: { w, h, data: maskData },
    pixels,
    x: x0,
    y: y0,
    w,
    h,
    k: 2,
    head: [0, y0],
    chest: [0, Math.round(y0 + h * 0.42)],
  };
}

/**
 * Build a simple capsule/box `actor` mask for non-rig entities (dummy, flying skull).
 */
export function buildBoxActor(w, h, x = -Math.floor(w / 2), y = -h, tintHex = '#b8a078') {
  const maskData = new Uint8Array(w * h);
  const pixels = new Uint32Array(w * h);
  const col = hex(tintHex) >>> 0;
  const cx = (w - 1) * 0.5;
  const cy = (h - 1) * 0.5;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const nx = (px - cx) / (w * 0.5);
      const ny = (py - cy) / (h * 0.5);
      if (nx * nx + ny * ny <= 1.05) {
        const idx = py * w + px;
        maskData[idx] = 1;
        pixels[idx] = col;
      }
    }
  }
  return {
    mask: { w, h, data: maskData },
    pixels,
    x,
    y,
    w,
    h,
    k: 2,
    head: [0, y],
    chest: [0, Math.round(y + h * 0.5)],
  };
}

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

function syncPlayerYawFromAim(player, angle) {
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

export function spawnWorldFx(ctx, mod, wx, wz, wy = 0, opts = {}) {
  const { worldFx } = getCombatWorld(ctx);
  const { rotate2d, angle, pivotY, layer, ...fxOpts } = opts || {};
  const fx = createFx(mod, { x: 0, y: 0, seed: seed(), light: 0.38, ...fxOpts });
  const entry = { wx, wz, wy, fx };
  if (rotate2d) entry.rotate2d = true;
  if (Number.isFinite(angle)) entry.angle = angle;
  if (Number.isFinite(pivotY)) entry.pivotY = pivotY;
  if (layer !== undefined) entry.layer = layer;
  worldFx.push(entry);
  return fx;
}

function resolveFloatingTextColor(str, isCrit, palette) {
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
  while (floatingTexts.length >= 24) {
    floatingTexts.shift();
  }
  const str = String(text ?? '');
  const isMinor = str.startsWith('+');
  const duration = isCrit ? 0.72 : 0.56;
  const color = resolveFloatingTextColor(str, isCrit, palette);
  const entry = {
    wx: (wx || 0) + (Math.random() - 0.5) * 10,
    wz: (wz || 0) + (isCrit ? 2 : 1),
    wy: (wy || 0) + (isCrit ? 28 : 22),
    vx: (Math.random() - 0.5) * 18,
    vy: isCrit ? 28 : 21,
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

function makeProjectileAngle(vx, vz, zScale = Z_SCALE) {
  const flip = vx < 0;
  const svy = vz * zScale;
  const angle = flip ? -Math.atan2(svy, Math.max(1e-3, -vx)) : Math.atan2(svy, Math.max(1e-3, vx));
  return { flip, angle };
}

export function getPlayerAimVector(player, input, ctx = null) {
  const zs = getZScale(ctx);
  const aim = input?.getAimWorld?.();
  const aimActive =
    aim &&
    Number.isFinite(aim.wx) &&
    Number.isFinite(aim.wz) &&
    (input?.isAimActive ? input.isAimActive() : true);
  if (aimActive) {
    const dx = aim.wx - player.wx;
    const dz = aim.wz - player.wz;
    const dist = Math.hypot(dx, dz);
    if (dist > 6) {
      const dirX = dx / dist;
      const dirZ = dz / dist;
      return {
        dirX,
        dirZ,
        angle: Math.atan2(dirZ * zs, dirX),
        wx: aim.wx,
        wz: aim.wz,
        face: Math.abs(dirX) > 0.08 ? (dirX >= 0 ? 1 : -1) : player.face || 1,
        hasExplicitAim: true,
      };
    }
  }
  const move = input?.getMoveVector?.();
  if (move && Math.hypot(move.moveX, move.moveZ) > 0.1) {
    const mLen = Math.hypot(move.moveX, move.moveZ);
    const dirX = move.moveX / mLen;
    const dirZ = move.moveZ / mLen;
    return {
      dirX,
      dirZ,
      angle: Math.atan2(dirZ * zs, dirX),
      wx: player.wx + dirX * 135,
      wz: player.wz + dirZ * 135,
      face: Math.abs(dirX) > 0.08 ? (dirX >= 0 ? 1 : -1) : player.face || 1,
      hasExplicitAim: false,
    };
  }
  if (Number.isFinite(player.aimDirX) && Number.isFinite(player.aimDirZ)) {
    const d = Math.hypot(player.aimDirX, player.aimDirZ);
    if (d > 0.1) {
      const dirX = player.aimDirX / d;
      const dirZ = player.aimDirZ / d;
      return {
        dirX,
        dirZ,
        angle: Math.atan2(dirZ * zs, dirX),
        wx: player.wx + dirX * 135,
        wz: player.wz + dirZ * 135,
        face: Math.abs(dirX) > 0.08 ? (dirX >= 0 ? 1 : -1) : player.face || 1,
        hasExplicitAim: false,
      };
    }
  }
  const f = (player.face ?? 1) < 0 ? -1 : 1;
  return {
    dirX: f,
    dirZ: 0,
    angle: f < 0 ? Math.PI : 0,
    wx: player.wx + f * 135,
    wz: player.wz,
    face: f,
    hasExplicitAim: false,
  };
}

function findBestAimPoint(player, input, ctx, maxDist = 280) {
  const vec = getPlayerAimVector(player, input, ctx);
  if (vec.hasExplicitAim) {
    return vec;
  }
  // If player has non-horizontal directional input (WASD aim), honor that direction cleanly
  if (Math.abs(vec.dirZ) > 0.15) {
    return vec;
  }
  const zs = getZScale(ctx);
  const { monsters } = getCombatWorld(ctx);
  let best = null;
  let bestScore = Infinity;
  for (const m of monsters) {
    if (!m || m.hp <= 0) continue;
    const dx = m.wx - player.wx;
    const dz = m.wz - player.wz;
    if (dx * vec.dirX + dz * vec.dirZ < -12) continue;
    const dist = Math.hypot(dx, (dz / zs) * 1.15);
    if (dist <= maxDist && dist < bestScore) {
      bestScore = dist;
      best = m;
    }
  }
  if (best) {
    const dx = best.wx - player.wx;
    const dz = best.wz - player.wz;
    const d = Math.hypot(dx, dz) || 1;
    return {
      dirX: dx / d,
      dirZ: dz / d,
      angle: Math.atan2((dz / d) * zs, dx / d),
      wx: best.wx,
      wz: best.wz,
      face: Math.abs(dx) > 4 ? (dx >= 0 ? 1 : -1) : vec.face,
      hasExplicitAim: false,
    };
  }
  return vec;
}

function getActorDescForMonster(m) {
  if (m.kind === 'dummy') {
    return buildBoxActor(24, 44, -12, -44, '#c9a26c');
  }
  if (m.kind === 'skull') {
    return buildBoxActor(22, 22, -11, -48, '#efe2bf');
  }
  if (m.kind === 'slime') {
    return buildBoxActor(26, 22, -13, -22, '#47c752');
  }
  if (m.kind === 'ghost') {
    return buildBoxActor(22, 34, -11, -44, '#a3b8e2');
  }
  return buildActorFromPose(m.pose || { ...STAND, face: m.face }, m.paletteMap);
}

function addTimedPlayerFx(player, mod, lifeSec, opts = {}, entryOpts = {}) {
  const fx = createFx(mod, { x: 0, y: 0, seed: seed(), light: 0.38, ...opts });
  const origUpdate = fx.update.bind(fx);
  const origDone = fx.done ? fx.done.bind(fx) : () => false;
  let elapsed = 0;
  fx.update = (dt) => {
    elapsed += dt;
    origUpdate(dt);
  };
  fx.done = () => elapsed >= lifeSec || Boolean(origDone());
  player.fxList.push({ fx, ...entryOpts });
  return fx;
}

function spawnParryRadiantBurst(player) {
  const actorDesc = buildActorFromPose(player.pose, player.paletteMap);
  addTimedPlayerFx(player, blessingMod, 0.72, { actor: actorDesc, light: 0.38 });
}

const SILENT_STATUS_FX = Object.freeze({
  update() {},
  draw() {},
  stop() {},
  done() {
    return false;
  },
});

function setMonsterStatusSkin(m, skinName, durSec = 1.2) {
  if (!m) return;
  m.skin = skinName;
  m.skinTimer = Math.max(m.skinTimer || 0, Math.min(durSec, 1.4));
  m.skinAlpha = 0.48;
}

/**
 * Apply a status effect (`burning`, `frozen`, `stunned`) to a monster.
 */
export function applyStatusToMonster(m, statusName, duration, ctx, statusOpts = {}) {
  if (!m || m.hp <= 0) return;
  if (!m.statusesMap) m.statusesMap = {};

  if (statusName === 'burning') {
    const existing = m.statusesMap.burning;
    setMonsterStatusSkin(m, 'char', duration);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      return;
    }
    m.statusesMap.burning = { timer: duration, tickTimer: 0.55, fx: SILENT_STATUS_FX };
  } else if (statusName === 'frozen') {
    const existing = m.statusesMap.frozen;
    m.telegraph = null;
    m.attackState = null;
    m.skin = 'ice';
    m.skinAlpha = 0.65;
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      existing.solidTimer = Math.max(existing.solidTimer, Math.max(0, duration - 0.8));
      return;
    }
    const actorDesc = getActorDescForMonster(m);
    const fx = createFx(freezeMod, { x: 0, y: 0, actor: actorDesc, light: 0.35, seed: seed() });
    // Advance past brief ground snap so crystal climb starts immediately
    fx.update(0.14);
    m.statusesMap.frozen = {
      timer: duration,
      solidTimer: Math.max(0.8, duration - 0.8),
      fx,
    };
    m.fxList.push({ fx, tag: 'status-frozen' });
  } else if (statusName === 'stunned' || statusName === 'electrified') {
    const isElectric = Boolean(statusName === 'electrified' || statusOpts?.electrified);
    const existing = m.statusesMap.stunned;
    m.telegraph = null;
    m.attackState = null;
    setMonsterStatusSkin(m, isElectric ? 'shock' : 'holy', duration);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      if (isElectric) existing.electrified = true;
      return;
    }
    m.statusesMap.stunned = { timer: duration, fx: SILENT_STATUS_FX, electrified: isElectric };
  } else if (statusName === 'bleeding') {
    const existing = m.statusesMap.bleeding;
    setMonsterStatusSkin(m, 'red', duration);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      existing.stacks = Math.min(3, (existing.stacks || 1) + 1);
      return;
    }
    m.statusesMap.bleeding = { timer: duration, tickTimer: 0.45, stacks: 1, fx: SILENT_STATUS_FX };
  } else if (statusName === 'poisoned') {
    const existing = m.statusesMap.poisoned;
    setMonsterStatusSkin(m, 'poison', duration);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      existing.stacks = Math.min(3, (existing.stacks || 1) + 1);
      return;
    }
    m.statusesMap.poisoned = { timer: duration, tickTimer: 0.5, stacks: 1, fx: SILENT_STATUS_FX };
  } else if (statusName === 'blighted') {
    const existing = m.statusesMap.blighted;
    setMonsterStatusSkin(m, 'poison', duration);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      existing.stacks = Math.min(4, (existing.stacks || 1) + 1);
      return;
    }
    m.statusesMap.blighted = { timer: duration, tickTimer: 0.5, stacks: 1, fx: SILENT_STATUS_FX };
  } else if (statusName === 'cursed') {
    const existing = m.statusesMap.cursed;
    setMonsterStatusSkin(m, 'shadow', duration);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      return;
    }
    m.statusesMap.cursed = { timer: duration, stacks: 1, fx: SILENT_STATUS_FX };
  } else if (statusName === 'searing') {
    const existing = m.statusesMap.searing;
    setMonsterStatusSkin(m, 'holy', 0.85);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      existing.stacks = Math.min(3, (existing.stacks || 1) + 1);
      return;
    }
    m.statusesMap.searing = { timer: duration, stacks: 1, fx: null };
  }
  void ctx;
}

export function setPlayerSprint(player, active, ctx = null) {
  if (!player) return false;
  const next = Boolean(active);
  if (player.sprinting === next) return next;
  player.sprinting = next;
  if (!next && Array.isArray(player.fxList)) {
    for (const e of player.fxList) {
      if (e.tag === 'sprint-haste') e.fx?.stop?.();
    }
    player.fxList = player.fxList.filter((e) => e.tag !== 'sprint-haste');
  } else if (next && Array.isArray(player.fxList)) {
    const actor = buildActorFromPose(player.pose || STAND, player.paletteMap);
    const fx = createFx(hasteMod, { x: 0, y: 0, actor, light: 0.35, seed: seed() });
    player.fxList.push({ fx, tag: 'sprint-haste' });
    ctx?.playSfx?.('dash', { wx: player.wx });
  }
  return next;
}

export function createPlayerCompanion(heroId = 'knight', wx = 580, wz = 220) {
  let kind = 'squire';
  let name = 'Golden Squire';
  let fx;
  let wy = 14;
  if (heroId === 'mage') {
    kind = 'wisp';
    name = 'Arcane Wisp';
    wy = 22;
    fx = createFx(wispMod, {
      x: 0,
      y: 0,
      palette: ['#180b33', '#301259', '#4f1d8c', '#7c3aed', '#a855f7', '#e9d5ff', '#ffffff'],
      hover: 18,
      light: 0.34,
      seed: seed(),
    });
  } else if (heroId === 'ranger') {
    kind = 'hawk';
    name = 'Shadow Hawk';
    wy = 24;
    fx = createFx(birdMod, {
      x: 0,
      y: 0,
      palette: ['#120e0b', '#362417', '#5c3d24', '#8a5d36', '#b88652', '#e0be8c', '#fff4dc'],
      breast: ['#24120c', '#6e2816', '#b84b24', '#f08a42'],
      light: 0.34,
      seed: seed(),
    });
  } else if (heroId === 'paladin') {
    kind = 'seraph';
    name = 'Celestial Seraph';
    wy = 22;
    fx = createFx(birdMod, {
      x: 0,
      y: 0,
      palette: ['#4b3917', '#8f6c28', '#d4a644', '#f4dc8a', '#fbf7ee', '#ffffff', '#ffffff'],
      breast: ['#85601d', '#d4a644', '#ffe485', '#fff9db'],
      light: 0.34,
      seed: seed(),
    });
  } else if (heroId === 'necromancer') {
    kind = 'raven';
    name = 'Plague Raven';
    wy = 24;
    fx = createFx(batMod, {
      x: 0,
      y: 0,
      palette: ['#090612', '#1b1130', '#3a225c', '#5b3986', '#8a5ec2', '#b678ff', '#e4d4ff'],
      eyes: ['#0d2e22', '#2d855c', '#6ae696', '#e8fff0'],
      light: 0.34,
      seed: seed(),
    });
  } else if (heroId === 'cleric') {
    kind = 'dove';
    name = 'Solar Dove';
    wy = 24;
    fx = createFx(birdMod, {
      x: 0,
      y: 0,
      palette: ['#5c3d16', '#9e7024', '#d4a644', '#f2da88', '#fbf7ee', '#ffffff', '#ffffff'],
      breast: ['#2c68a3', '#4ea8de', '#ffd859', '#fff4cc'],
      light: 0.34,
      seed: seed(),
    });
  } else {
    wy = 16;
    fx = createFx(wispMod, {
      x: 0,
      y: 0,
      palette: ['#1c1824', '#3a3448', '#68748f', '#b8862a', '#e8c468', '#fff4cc', '#ffffff'],
      hover: 14,
      light: 0.32,
      seed: seed(),
    });
  }

  return {
    kind,
    name,
    wx: wx - 20,
    wz: wz - 12,
    wy,
    face: 1,
    cooldown: 2.0,
    assistInterval:
      kind === 'squire' ? 8.0 : kind === 'seraph' || kind === 'raven' || kind === 'dove' ? 7.5 : 7.0,
    fx,
    fxList: [{ fx, ox: 0, oz: 0, oy: 0 }],
  };
}

export function updatePlayerCompanion(player, dt, ctx = null) {
  const comp = player?.companion;
  if (!comp || !dt) return;

  comp.fx?.update?.(dt);
  const targetWx = player.wx - (player.face || 1) * 22;
  const targetWz = player.wz - 10;
  const t = 1 - Math.exp(-7 * dt);
  comp.wx += (targetWx - comp.wx) * t;
  comp.wz += (targetWz - comp.wz) * t;
  comp.face = player.face || 1;
  if (comp.fx?.options && 'flip' in comp.fx.options) {
    comp.fx.options.flip = comp.face < 0;
  }

  if (player.hp <= 0) return;
  comp.cooldown = Math.max(0, (comp.cooldown || 0) - dt);
  if (comp.cooldown > 0) return;

  const { monsters } = getCombatWorld(ctx);
  if (!Array.isArray(monsters) || monsters.length === 0) return;

  const maxRange = comp.kind === 'squire' ? 145 : comp.kind === 'seraph' ? 165 : 175;
  const zs = getZScale(ctx);
  let target = null;
  let bestScore = Infinity;
  for (const m of monsters) {
    if (!m || m.hp <= 0) continue;
    const engaged =
      m.kind === 'dummy'
        ? (m.lastHitAge ?? 99) < 5
        : Boolean(m.aggroed && ((player.lastAttackAge ?? 99) < 7 || (m.lastHitAge ?? 99) < 7));
    if (!engaged) continue;
    const d = Math.hypot(m.wx - player.wx, (m.wz - player.wz) / zs);
    // Seraph prioritizes Undead targets first within tactical support range
    const score = comp.kind === 'seraph' && m.isUndead ? d - 1000 : d;
    if (d <= maxRange && score < bestScore) {
      bestScore = score;
      target = m;
    }
  }
  if (!target) return;

  comp.cooldown =
    comp.assistInterval ||
    (comp.kind === 'squire' ? 8.0 : comp.kind === 'seraph' || comp.kind === 'raven' || comp.kind === 'dove' ? 7.5 : 7.0);
  comp.face = target.wx >= comp.wx ? 1 : -1;

  if (comp.kind === 'raven') {
    spawnWorldFx(ctx, hitSparkMod, target.wx, target.wz + 2, 16, { height: 16, palette: PAL.arcane });
    applyDamageToMonster(
      target,
      4,
      {
        player,
        fromWx: comp.wx,
        fromWz: comp.wz,
        knockback: 18,
        critChance: 0,
        skipUpgradeScale: true,
        noProc: true,
        isSpell: true,
        palette: VOID_PAL,
      },
      ctx
    );
    if (target.hp > 0 && target.statusesMap) {
      let extended = false;
      for (const k of ['blighted', 'poisoned', 'cursed']) {
        if (target.statusesMap[k]) {
          target.statusesMap[k].timer += 1.5;
          extended = true;
        }
      }
      if (extended) {
        spawnFloatingText(ctx, target.wx, target.wz, 28, 'HEX +1.5S', false, '#6ae696');
      }
    }
    emitSfx(ctx, 'darkCast', comp.wx, 0);
  } else if (comp.kind === 'dove') {
    spawnWorldFx(ctx, hitSparkMod, target.wx, target.wz + 2, 14, {
      height: 12,
      light: 0.36,
      palette: PAL.gold,
    });
    applyDamageToMonster(
      target,
      5,
      {
        player,
        fromWx: comp.wx,
        fromWz: comp.wz,
        knockback: 22,
        critChance: 0,
        status: 'searing',
        statusDuration: 5.0,
        skipUpgradeScale: true,
        noProc: true,
        isSpell: true,
        palette: PAL.gold,
      },
      ctx
    );
    if (player.hp < player.maxHp) {
      const prevHp = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + 6);
      const healed = Math.max(0, Math.round(player.hp - prevHp));
      if (healed > 0) {
        spawnFloatingText(ctx, player.wx, player.wz, 24, `+${healed} HP`, false, '#ffe468');
      }
    }
    emitSfx(ctx, 'holyChime', comp.wx, 0);
  } else if (comp.kind === 'seraph') {
    spawnWorldFx(ctx, hitSparkMod, target.wx, target.wz + 2, 14, {
      height: 14,
      light: 0.36,
      palette: PAL.gold,
    });
    applyDamageToMonster(
      target,
      6,
      {
        player,
        fromWx: comp.wx,
        fromWz: comp.wz,
        knockback: 35,
        postureDmg: 8,
        critChance: 0,
        skipUpgradeScale: true,
        noProc: true,
        palette: PAL.gold,
        element: 'heavy',
      },
      ctx
    );
    const prevFaith = player.resource;
    player.resource = Math.min(player.maxResource, player.resource + 3);
    const gainedFaith = Math.round(player.resource - prevFaith);
    if (gainedFaith > 0) {
      spawnFloatingText(ctx, player.wx, player.wz, 24, `+${gainedFaith} FTH`, false, '#ffe468');
    }
    emitSfx(ctx, 'hit', target.wx, 0);
  } else if (comp.kind === 'squire') {
    spawnWorldFx(ctx, hitSparkMod, target.wx, target.wz + 1, 14, { height: 14, palette: PAL.gold });
    applyDamageToMonster(
      target,
      5,
      {
        player,
        fromWx: comp.wx,
        fromWz: comp.wz,
        knockback: 35,
        postureDmg: 8,
        critChance: 0,
        skipUpgradeScale: true,
        noProc: true,
        palette: PAL.gold,
        element: 'heavy',
      },
      ctx
    );
    if (player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + 4);
      spawnFloatingText(ctx, player.wx, player.wz, 24, '+4 HP', false, '#74e87e');
    }
    emitSfx(ctx, 'hit', comp.wx, 0);
  } else if (comp.kind === 'wisp') {
    const dx = target.wx - comp.wx;
    const dz = target.wz - comp.wz;
    const d = Math.hypot(dx, dz) || 1;
    spawnMageProjectile(
      player,
      { dirX: dx / d, dirZ: dz / d, face: dx >= 0 ? 1 : -1 },
      {
        kind: 'companion-orb',
        mod: arcaneOrbMod,
        speed: 225,
        damage: 5,
        critChance: 0,
        knockback: 25,
        radius: 8,
        maxDist: 220,
        element: 'ice',
        status: 'frozen',
        statusDuration: 1.3,
        skipUpgradeScale: true,
        noProc: true,
        isSpell: true,
        palette: PAL.ice,
        hitSfx: 'arcaneBolt',
      },
      ctx
    );
    emitSfx(ctx, 'magic', comp.wx, 0);
  } else {
    // Ranger Hawk tactical dive + brief bleed
    spawnWorldFx(ctx, hitSparkMod, target.wx, target.wz + 2, 16, { height: 14, palette: PAL.blood });
    applyDamageToMonster(
      target,
      4,
      {
        player,
        fromWx: comp.wx,
        fromWz: comp.wz,
        knockback: 25,
        critChance: 0,
        status: 'bleeding',
        statusDuration: 2.0,
        element: 'physical',
        skipUpgradeScale: true,
        noProc: true,
        palette: PAL.blood,
        postureDmg: 5,
      },
      ctx
    );
    emitSfx(ctx, 'dagger', target.wx, 0);
  }
}

export function clearMonsterStatus(m, statusName) {
  if (!m?.statusesMap?.[statusName]) return false;
  delete m.statusesMap[statusName];
  const tag = `status-${statusName}`;
  if (Array.isArray(m.fxList)) {
    for (const e of m.fxList) {
      if (e.tag === tag) e.fx?.stop?.();
    }
    m.fxList = m.fxList.filter((e) => e.tag !== tag);
  }
  if (statusName === 'frozen') {
    m.skin = null;
    m.skinAlpha = 0;
    m.skinTimer = 0;
    m.targetObj?.hit?.({ skin: undefined });
  }
  return true;
}

export function triggerChainArc(srcMonster, arcDmg, player, ctx, excludeIds = null) {
  if (!srcMonster) return false;
  const { monsters } = getCombatWorld(ctx);
  let target = null;
  let bestD = Infinity;
  const zs = getZScale(ctx);
  for (const cand of monsters) {
    if (!cand || cand.hp <= 0 || cand.id === srcMonster.id) continue;
    if (excludeIds && excludeIds.has(cand.id)) continue;
    const d = Math.hypot(cand.wx - srcMonster.wx, (cand.wz - srcMonster.wz) / zs);
    if (d <= 210 && (d < bestD || (target?.kind === 'dummy' && cand.kind !== 'dummy'))) {
      if (target && cand.kind === 'dummy' && target.kind !== 'dummy') continue;
      bestD = d;
      target = cand;
    }
  }
  if (!target) return false;

  const { flip, angle } = makeProjectileAngle(target.wx - srcMonster.wx, target.wz - srcMonster.wz, zs);
  const arcFx = spawnWorldFx(ctx, chainLightningMod, srcMonster.wx, srcMonster.wz + 2, 14, {
    flip,
    angle,
    palette: PAL.volt,
  });
  arcFx.update(0.11);

  applyDamageToMonster(
    target,
    arcDmg,
    {
      player,
      fromWx: srcMonster.wx,
      fromWz: srcMonster.wz,
      knockback: 45,
      critChance: 0.25,
      element: 'lightning',
      status: 'stunned',
      statusDuration: 0.65,
      electrified: true,
      skin: 'shock',
      palette: PAL.volt,
      noProc: true,
      isSpell: true,
      skipUpgradeScale: true,
    },
    ctx
  );
  emitSfx(ctx, 'lightning', target.wx, player?.combo || 0);
  return true;
}

export function spawnScorchedPool(player, wx, wz, radius = 56, stacks = 1, ctx = {}) {
  const reach = Math.max(36, Math.round(radius));
  const poolFx = spawnWorldFx(ctx, fireRingMod, wx, wz, 0, {
    palette: PAL.fire,
    reach,
    light: 0.36,
  });
  poolFx.update(0.32);

  let poolElapsed = 0;
  let tickTimer = 0.22;
  const origUpdate = poolFx.update.bind(poolFx);
  const origDone = poolFx.done ? poolFx.done.bind(poolFx) : () => false;
  const dotDmg = 7 + stacks * 4;
  poolFx.update = (dt) => {
    origUpdate(dt);
    poolElapsed += dt;
    if (poolElapsed > 2.5) return;
    tickTimer -= dt;
    if (tickTimer <= 0) {
      tickTimer = 0.48;
      const { monsters } = getCombatWorld(ctx);
      const zs = getZScale(ctx);
      for (const m of monsters) {
        if (!m || m.hp <= 0) continue;
        const d = Math.hypot(m.wx - wx, (m.wz - wz) / zs);
        if (d <= reach + (m.radius || 10)) {
          applyDamageToMonster(
            m,
            dotDmg,
            {
              player,
              fromWx: wx,
              fromWz: wz,
              knockback: 0,
              isDot: true,
              status: 'burning',
              statusDuration: 2.2,
              palette: PAL.fire,
              silent: true,
              noProc: true,
            },
            ctx
          );
        }
      }
      hitDestructiblesInBox(wx, wz, reach * 0.85, reach * 0.55, dotDmg, { fromWx: wx, fromWz: wz }, ctx);
    }
  };
  poolFx.done = () => poolElapsed >= 2.5 || Boolean(origDone());
  return poolFx;
}

export function hitDestructiblesInBox(cx, cz, rangeX, rangeZ, damage, opts = {}, ctx = {}, hitSet = null) {
  const { mgr, destructibles } = getCombatWorld(ctx);
  let hits = 0;
  if (Array.isArray(destructibles) && destructibles.length > 0) {
    for (let i = destructibles.length - 1; i >= 0; i--) {
      const d = destructibles[i];
      if (!d || d.hp <= 0) continue;
      if (hitSet && hitSet.has(d.id)) continue;
      const rad = d.radius || 14;
      if (Math.abs(d.wx - cx) <= rangeX + rad && Math.abs(d.wz - cz) <= rangeZ + rad * 0.65) {
        if (hitSet) hitSet.add(d.id);
        if (mgr.damageDestructible) {
          mgr.damageDestructible(d, damage, ctx, opts);
        } else {
          d.hp = Math.max(0, d.hp - Math.round(damage));
          d.flashTimer = 0.12;
        }
        hits++;
      }
    }
  }
  // Hitting an unopened Mimic chest awakens its ambush!
  const chests = ctx?.sceneManager?.activeScene?.chests || ctx?.scene?.chests;
  if (Array.isArray(chests)) {
    for (let ci = 0; ci < chests.length; ci++) {
      const ch = chests[ci];
      if (!ch || ch.opened || ch.kind !== 'mimic') continue;
      if (hitSet && hitSet.has(ch.id)) continue;
      const rad = ch.radius || 14;
      if (Math.abs(ch.wx - cx) <= rangeX + rad && Math.abs(ch.wz - cz) <= rangeZ + rad * 0.65) {
        if (hitSet) hitSet.add(ch.id);
        if (ctx?.sceneManager?.triggerMimicChest) {
          ctx.sceneManager.triggerMimicChest(ch, opts?.player || ctx?.player || null, ctx);
        } else {
          ch.opened = true;
          mgr.spawnMimicAmbush?.(ch, ctx, opts?.player || ctx?.player || null);
        }
        hits++;
      }
    }
  }
  return hits;
}

/**
 * Apply damage, knockback, posture pressure, elemental synergies, upgrade procs, and statuses.
 */
export function applyDamageToMonster(m, rawDmg, opts = {}, ctx = {}) {
  if (!m || m.hp <= 0) return { hit: false, killed: false, damage: 0 };
  const {
    player: optPlayer = null,
    fromWx = m.wx,
    fromWz = m.wz,
    knockback = 90,
    critChance = 0.12,
    forceCrit = false,
    status = null,
    statusDuration = 0,
    skin = null,
    palette = null,
    shiver = 0,
    silent = false,
    isDot = false,
    element = 'physical',
    isAoe = false,
    isSpell = false,
    noProc = false,
    skipUpgradeScale = false,
    postureDmg = undefined,
    undeadMult = undefined,
    allowUndeadBane = false,
    suppressSmiteBanner = false,
  } = opts;

  void suppressSmiteBanner;
  const player = optPlayer || ctx?.player || null;
  const mods = player?.mods || {};
  const isUndeadBane = Boolean(
    (player?.id === 'paladin' || player?.id === 'cleric') && m.isUndead && (!isDot || allowUndeadBane)
  );
  const effPalette = isUndeadBane ? (palette || PAL.gold) : palette;

  let scaledBase = rawDmg;
  if (!isDot && player && !skipUpgradeScale) {
    scaledBase *= player.dmgMult || 1;
    if (element === 'fire' || element === 'ice' || element === 'lightning' || isSpell) {
      scaledBase *= mods.spellDamageMult || 1;
    } else {
      scaledBase *= mods.meleeDamageMult || 1;
    }
    if (isAoe) {
      scaledBase *= mods.aoeDamageMult || 1;
    }
    if (player.id === 'necromancer' && (player.lichFormTimer || 0) > 0) {
      scaledBase *= 1.25;
    }
  }
  if (isUndeadBane) {
    scaledBase *= Math.max(1.35, undeadMult || 1.35);
  }
  if (!isDot && m.statusesMap?.cursed) {
    scaledBase *= 1.15;
  }

  // Elemental Synergies
  const comboMult = mods.elementalComboMult || 1;
  let synergyTag = null;
  let synergyMult = 1;
  if (!isDot) {
    if (m.statusesMap?.frozen && element === 'fire') {
      synergyTag = 'MELT';
      synergyMult = 1.35 * comboMult;
    } else if (m.statusesMap?.frozen && element === 'heavy') {
      synergyTag = 'SHATTER';
      synergyMult = 1.45 * comboMult;
    } else if (m.statusesMap?.burning && element === 'lightning') {
      synergyTag = 'OVERLOAD';
      synergyMult = 1.35 * comboMult;
    }
  }

  const isStaggered = !isDot && (m.staggeredTimer || 0) > 0;
  const critFromPlayer = player?.critBonus ?? (mods.critChanceBonus || 0);
  const finalCritChance = critChance + critFromPlayer;
  const isCrit = !isDot && (forceCrit || isStaggered || synergyTag !== null || Math.random() < finalCritChance);

  let dmgMult = 1;
  if (synergyTag) {
    dmgMult = synergyMult * (isStaggered ? 1.2 : 1);
  } else if (isCrit) {
    dmgMult = isStaggered ? 1.35 * comboMult : 1.35;
  }

  let damage = Math.max(1, Math.round(scaledBase * dmgMult));

  if (m.eliteShield > 0 && !isDot) {
    const absorbed = Math.min(m.eliteShield, damage);
    m.eliteShield -= absorbed;
    damage = Math.max(0, damage - absorbed);
    if (m.eliteShield <= 0) {
      m.eliteShield = 0;
      m.fxList = Array.isArray(m.fxList) ? m.fxList.filter((e) => e.tag !== 'elite-shield') : [];
      spawnFloatingText(ctx, m.wx, m.wz, 28, 'SHIELD BROKEN!', true, PAL.arcane);
      emitSfx(ctx, 'shatter', m.wx, opts.combo ?? 0);
    }
  }

  m.hp = Math.max(0, m.hp - damage);
  m.outOfCombatTimer = 0;
  m.showHpBar = true;
  m.lastHitAge = 0;

  if (ctx?.mgr?.markTarget) {
    ctx.mgr.markTarget(m);
  } else {
    const { mgr } = getCombatWorld(ctx);
    if (mgr && typeof mgr === 'object') {
      mgr.lastTargetId = m.id;
      mgr.lastTargetTimer = 5.0;
    }
  }

  // Knockback vector away from source
  const dx = m.wx - fromWx;
  const dz = m.wz - fromWz;
  const dist = Math.hypot(dx, dz) || 1;
  const kbX = Math.abs(dx) < 1 && Math.abs(dz) < 1 ? (m.face ? -m.face : 1) : dx / dist;
  const kbZ = Math.abs(dx) < 1 && Math.abs(dz) < 1 ? 0 : dz / dist;
  const kbScale = m.kind === 'dummy' ? 0 : m.isBoss ? 0.35 : m.kind === 'skeleton' ? 0.78 : 1.0;

  if (knockback > 0 && kbScale > 0 && !isDot) {
    m.vx = (m.vx || 0) + kbX * knockback * kbScale;
    m.vz = (m.vz || 0) + kbZ * knockback * 0.45 * kbScale;
  }

  // Visual hit feedback
  if (m.kind === 'dummy' && m.targetObj) {
    const pushDir = fromWx <= m.wx ? 1 : -1;
    m.targetObj.hit({
      push: pushDir * (isCrit ? 3.2 : 1.9),
      straw: isCrit ? 22 : isDot ? 3 : 10,
      flash: 0.06,
      skin: skin ?? undefined,
      shiver: shiver || (isCrit ? 0.3 : 0),
      y: -24,
    });
    if (skin) {
      m.skin = skin;
      m.skinTimer = Math.max(m.skinTimer || 0, 0.55);
    }
    if (m.hp <= 0) {
      m.hp = m.maxHp;
      m.targetObj.hit({ push: pushDir * 3.0, straw: 26, flash: 0.08 });
    }
  } else {
    if (m.kind !== 'skull' && !isDot && !m.isBoss) {
      m.hurtTimer = 0.22;
    } else if (m.isBoss && !isDot && isStaggered) {
      m.hurtTimer = 0.14;
    }
    m.flashTimer = isDot ? 0.06 : 0.1;
    if (skin) {
      m.skin = skin;
      m.skinTimer = Math.max(m.skinTimer || 0, 0.55);
    }
  }

  if (!isDot) {
    const side = fromWx <= m.wx ? -1 : 1;
    const fxPal = Array.isArray(effPalette) ? effPalette : null;
    if (isCrit) {
      spawnWorldFx(ctx, critHitMod, m.wx, m.wz + 1, 0, {
        height: 24,
        aim: side < 0 ? 0.12 : Math.PI - 0.12,
        ...(fxPal ? { palette: fxPal } : {}),
      });
    } else {
      spawnWorldFx(ctx, hitSparkMod, m.wx, m.wz + 1, 0, {
        height: 22,
        aim: side < 0 ? 0.1 : Math.PI - 0.1,
        ...(fxPal ? { palette: fxPal } : {}),
      });
      if (m.kind !== 'dummy' && m.kind !== 'skull') {
        const actorDesc = getActorDescForMonster(m);
        const hf = createFx(hitFlashMod, { x: 0, y: 0, side, actor: actorDesc, light: 0.36, seed: seed() });
        m.fxList.push({ fx: hf });
      }
    }
  }

  spawnFloatingText(ctx, m.wx, m.wz, 0, isCrit ? `${damage}!` : `-${damage}`, isCrit, effPalette);

  // Posture build & Stagger break
  if (m.maxPosture > 0 && m.hp > 0 && !isDot && (m.staggeredTimer || 0) <= 0) {
    const banePostureMult = isUndeadBane ? 1.35 : 1;
    const pGain =
      (postureDmg ?? (element === 'heavy' ? 28 : element === 'lightning' ? 15 : isCrit ? 14 : 9)) *
      (mods.postureMult || 1) *
      banePostureMult;
    m.posture = Math.min(m.maxPosture, (m.posture || 0) + pGain);
    m.postureDecayDelay = 3.2;
    if (m.posture >= m.maxPosture) {
      m.staggeredTimer = 1.6;
      m.telegraph = null;
      m.attackState = null;
      spawnFloatingText(ctx, m.wx, m.wz, 28, 'STAGGERED!', true, PAL.gold);
      emitSfx(ctx, 'stagger', m.wx, opts.combo ?? 0);
      ctx?.addHitstop?.(0.1);
      ctx?.addShake?.(1.6, 0.2);
    }
  }

  // Trigger Elemental Synergy Burst FX & Secondary Effects
  if (synergyTag === 'MELT') {
    clearMonsterStatus(m, 'frozen');
    spawnWorldFx(ctx, smallExplosionMod, m.wx, m.wz + 1, 0, { size: 0.62, light: 0.38 });
    spawnFloatingText(ctx, m.wx, m.wz, 36, 'MELT!', true, PAL.fire);
    emitSfx(ctx, 'shatter', m.wx, opts.combo ?? 0);
  } else if (synergyTag === 'SHATTER') {
    clearMonsterStatus(m, 'frozen');
    const shFx = spawnWorldFx(ctx, iceShatterMod, m.wx, m.wz + 2, 0, { palette: PAL.ice });
    shFx.update(0.62);
    spawnFloatingText(ctx, m.wx, m.wz, 36, 'SHATTER!', true, PAL.ice);
    emitSfx(ctx, 'shatter', m.wx, opts.combo ?? 0);
    const { monsters } = getCombatWorld(ctx);
    const splashDmg = Math.max(10, Math.round(rawDmg * 0.55 * comboMult));
    for (const near of monsters) {
      if (!near || near.hp <= 0 || near.id === m.id) continue;
      if (Math.abs(near.wx - m.wx) <= 78 && Math.abs(near.wz - m.wz) <= 48) {
        applyDamageToMonster(
          near,
          splashDmg,
          {
            player,
            fromWx: m.wx,
            fromWz: m.wz,
            forceCrit: true,
            knockback: 110,
            element: 'ice',
            skin: 'ice',
            palette: PAL.ice,
            noProc: true,
            skipUpgradeScale: true,
          },
          ctx
        );
      }
    }
  } else if (synergyTag === 'OVERLOAD') {
    clearMonsterStatus(m, 'burning');
    spawnWorldFx(ctx, smallExplosionMod, m.wx, m.wz + 1, 0, {
      size: 0.72,
      palette: PAL.volt,
    });
    spawnFloatingText(ctx, m.wx, m.wz, 36, 'OVERLOAD!', true, PAL.volt);
    emitSfx(ctx, 'explosion', m.wx, opts.combo ?? 0);
    if (m.hp > 0) {
      applyStatusToMonster(m, 'stunned', 0.9, ctx, { electrified: true });
    }
    triggerChainArc(m, Math.max(12, Math.round(rawDmg * 0.65 * comboMult)), player, ctx);
  }

  // Apply status unless just consumed by an elemental reaction
  if (
    status &&
    statusDuration > 0 &&
    m.hp > 0 &&
    !(synergyTag === 'MELT' && status === 'burning') &&
    !(synergyTag === 'OVERLOAD' && status === 'burning')
  ) {
    applyStatusToMonster(m, status, statusDuration, ctx, {
      electrified: Boolean(opts.electrified || element === 'lightning' || skin === 'shock'),
      element,
      skin,
    });
  }

  // Storm Conduit proc
  if (!isDot && !noProc && (mods.stormConduitChance || 0) > 0 && Math.random() < mods.stormConduitChance) {
    triggerChainArc(m, Math.round(14 * (mods.spellDamageMult || 1)), player, ctx);
  }

  if (!silent) {
    emitSfx(ctx, isCrit ? 'crit' : 'hit', m.wx, opts.combo ?? 0);
  }

  const killed = m.kind !== 'dummy' && m.hp <= 0;

  // Gear Lifesteal heal on direct hit
  const lifestealPct = !isDot && !noProc && player ? (player.lifesteal || 0) : 0;
  if (lifestealPct > 0 && damage > 0 && player.hp > 0 && player.hp < player.maxHp) {
    const leeched = Math.max(1, Math.min(18, Math.round(damage * lifestealPct)));
    player.hp = Math.min(player.maxHp, player.hp + leeched);
    if (leeched >= 2) {
      spawnFloatingText(ctx, player.wx, player.wz, 22, `+${leeched}`, false, PAL.poison);
    }
  }

  // Vampiric Edge heal on kill
  if (killed && !noProc && player && (mods.vampiricHeal || 0) > 0 && player.hp > 0) {
    player.hp = Math.min(player.maxHp, player.hp + mods.vampiricHeal);
    spawnFloatingText(ctx, player.wx, player.wz, 18, `+${mods.vampiricHeal}`, false, PAL.poison);
    emitSfx(ctx, 'heal', player.wx, 0);
  }

  return { hit: true, killed, isCrit, damage, synergyTag };
}

/**
 * Resolve a 2.5D box hitbox around `(cx, cz)` against all alive monsters & destructibles.
 */
function hitMonstersInBox(player, cx, cz, rangeX, rangeZ, damage, hitOpts, ctx, hitSet = null) {
  const { monsters } = getCombatWorld(ctx);
  const aoeRadMult = hitOpts?.isAoe ? player?.mods?.aoeRadiusMult || 1 : 1;
  const rx = rangeX * aoeRadMult;
  const rz = rangeZ * aoeRadMult;
  let hits = 0;
  let anyCrit = false;
  for (const m of monsters) {
    if (!m || m.hp <= 0) continue;
    if (hitSet && hitSet.has(m.id)) continue;
    const dx = m.wx - cx;
    const dz = m.wz - cz;
    const rad = m.radius || 10;
    if (Math.abs(dx) <= rx + rad && Math.abs(dz) <= rz + rad * 0.5) {
      if (hitSet) hitSet.add(m.id);
      const nextCombo = (player.combo || 0) + hits + 1;
      const res = applyDamageToMonster(
        m,
        damage,
        { player, fromWx: player.wx, fromWz: player.wz, combo: nextCombo, ...hitOpts },
        ctx
      );
      if (res.hit) {
        hits++;
        if (res.isCrit) anyCrit = true;
      }
    }
  }
  const destHits = hitDestructiblesInBox(
    cx,
    cz,
    rx,
    rz,
    damage,
    { player, fromWx: player.wx, fromWz: player.wz, ...hitOpts },
    ctx,
    hitSet
  );
  if (hits > 0) {
    player.combo = (player.combo || 0) + hits;
    player.comboTimer = 3.2;
  }
  return { hits: hits + destHits, monsterHits: hits, destHits, anyCrit };
}

function advanceAlongWorld(player, dx, dz, ctx) {
  const next = clampPosSafe(player.wx + dx, player.wz + dz, player.radius || 10, ctx);
  player.wx = next.wx;
  player.wz = next.wz;
}

/**
 * Reflect an enemy projectile back at monsters along aim / towards nearest threat.
 */
export function reflectProjectile(pr, player, ctx, triggerFx = false) {
  if (!pr || pr.owner === 'player') return false;
  const mods = player.mods || {};
  const hasMirror = (mods.mirrorAegis || 0) > 0;
  const speedMult = hasMirror ? 2.0 : 1.55;
  const dmgMult = hasMirror ? 2.0 : 1.65;

  const { monsters } = getCombatWorld(ctx);
  let target = null;
  let bestD = Infinity;
  for (const m of monsters) {
    if (!m || m.hp <= 0 || m.kind === 'dummy') continue;
    const d = Math.hypot(m.wx - pr.wx, m.wz - pr.wz);
    if (d < bestD && d <= 360) {
      bestD = d;
      target = m;
    }
  }

  let dirX = -(pr.vx || 1);
  let dirZ = -(pr.vz || 0);
  if (target) {
    dirX = target.wx - pr.wx;
    dirZ = target.wz - pr.wz;
  } else if (Number.isFinite(player.aimDirX)) {
    dirX = player.aimDirX;
    dirZ = player.aimDirZ || 0;
  }
  const len = Math.hypot(dirX, dirZ) || 1;
  dirX /= len;
  dirZ /= len;

  const baseSpeed = Math.hypot(pr.vx || 180, pr.vz || 0) || 180;
  const newSpeed = Math.max(240, baseSpeed * speedMult);
  pr.owner = 'player';
  pr.vx = dirX * newSpeed;
  pr.vz = dirZ * newSpeed;
  pr.traveled = 0;
  pr.maxDist = 420;
  pr.radius = Math.max(pr.radius || 9, 12);

  const reflectedDmg = Math.max(18, Math.round((pr.damage || 16) * dmgMult));
  const { flip, angle } = makeProjectileAngle(pr.vx, pr.vz, getZScale(ctx));
  const boltFx = createFx(plasmaShotMod, {
    x: 0,
    y: 0,
    flip,
    angle,
    palette: hasMirror ? PAL.gold : PAL.arcane,
    size: hasMirror ? 5 : 4,
    speed: newSpeed,
    light: 0.38,
    seed: seed(),
  });
  pr.fxList = [{ fx: boltFx }];
  pr.onHit = (targetHit, c) => {
    if (targetHit && (targetHit.kind === 'barrel' || targetHit.kind === 'crate')) {
      hitDestructiblesInBox(pr.wx, pr.wz, 10, 10, reflectedDmg, { fromWx: player.wx, fromWz: player.wz }, c);
      return;
    }
    if (hasMirror) {
      spawnWorldFx(c, smallExplosionMod, pr.wx, pr.wz, 0, { size: 0.72, palette: PAL.gold });
      hitMonstersInBox(
        player,
        pr.wx,
        pr.wz,
        52 * (mods.aoeRadiusMult || 1),
        34 * (mods.aoeRadiusMult || 1),
        reflectedDmg,
        {
          forceCrit: true,
          knockback: 165,
          postureDmg: 32,
          element: 'heavy',
          isAoe: true,
          palette: PAL.gold,
        },
        c
      );
      emitSfx(c, 'explosion', pr.wx, player.combo || 0);
      c?.addShake?.(1.6, 0.18);
    } else if (targetHit) {
      applyDamageToMonster(
        targetHit,
        reflectedDmg,
        {
          player,
          fromWx: pr.wx - pr.vx * 0.05,
          fromWz: pr.wz - pr.vz * 0.05,
          forceCrit: true,
          knockback: 150,
          postureDmg: 28,
          palette: PAL.gold,
        },
        c
      );
      c?.addHitstop?.(0.06);
    }
  };

  spawnWorldFx(ctx, ricochetMod, pr.wx, pr.wz + 2, 14, { flip: dirX < 0 });
  if (triggerFx) {
    spawnFloatingText(ctx, player.wx, player.wz, 16, 'REFLECT!', true, PAL.gold);
    emitSfx(ctx, 'ricochet', pr.wx, player.combo || 0);
  }
  return true;
}

function triggerPaladinParryBonus(player, ctx, alreadyHitMirror = false) {
  if (player.id !== 'paladin') return;
  player.lastAttackAge = 0;
  spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 2, 16, { height: 18, palette: PAL.gold });
  const prevHp = player.hp;
  player.hp = Math.min(player.maxHp, player.hp + 12);
  const healed = Math.max(0, Math.round(player.hp - prevHp));
  const healActor = buildActorFromPose(player.pose, player.paletteMap);
  player.fxList.push({ fx: createFx(healMod, { x: 0, y: 0, actor: healActor, light: 0.36 }), ox: 0, oz: 0, oy: 0 });
  spawnFloatingText(ctx, player.wx, player.wz, 24, `+${healed || 12} HP`, false, '#74e87e');

  const hasMirror = (player.mods?.mirrorAegis || 0) > 0;
  const burstDmg = 26 + (hasMirror && !alreadyHitMirror ? 20 * player.mods.mirrorAegis : 0);
  hitMonstersInBox(
    player,
    player.wx,
    player.wz,
    104,
    64,
    burstDmg,
    {
      forceCrit: true,
      knockback: 175,
      postureDmg: 42,
      status: 'stunned',
      statusDuration: 2.0,
      isAoe: true,
      palette: PAL.gold,
    },
    ctx
  );
}

export function tryParryProjectiles(player, ctx, radius = 68) {
  const { projectiles } = getCombatWorld(ctx);
  if (!Array.isArray(projectiles) || projectiles.length === 0) return 0;
  const zs = getZScale(ctx);
  let reflected = 0;
  for (const pr of projectiles) {
    if (!pr || pr.owner !== 'enemy') continue;
    const d = Math.hypot(pr.wx - player.wx, (pr.wz - player.wz) / zs);
    if (d <= radius + (pr.radius || 8)) {
      if (reflectProjectile(pr, player, ctx, reflected === 0)) {
        reflected++;
      }
    }
  }
  if (reflected > 0) {
    player.parryWindow = 0;
    player.invulnTimer = Math.max(player.invulnTimer, 0.45);
    player.resource = Math.min(player.maxResource, player.resource + 25);
    player.fxList.push({ fx: createFx(parryMod, { x: 0, y: 0, height: 28, light: 0.38, seed: seed() }) });
    spawnParryRadiantBurst(player);
    emitSfx(ctx, 'parry', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.11);
    ctx?.addShake?.(1.7, 0.18);
    ctx?.showBanner?.('REFLECT!', 700);
    if ((player.mods?.mirrorAegis || 0) > 0) {
      hitMonstersInBox(
        player,
        player.wx,
        player.wz,
        82 * (player.mods.aoeRadiusMult || 1),
        52 * (player.mods.aoeRadiusMult || 1),
        24 * player.mods.mirrorAegis,
        {
          forceCrit: true,
          knockback: 175,
          postureDmg: 38,
          status: 'stunned',
          statusDuration: 1.5,
          isAoe: true,
          palette: PAL.gold,
        },
        ctx
      );
    }
    triggerPaladinParryBonus(player, ctx, true);
  }
  return reflected;
}

// ---- Player action state machine

export function startPlayerAction(player, key, input, ctx) {
  const norm = String(key || '').trim().toLowerCase();

  // Defense / Parry / Blink / Shadow Evasion / Wraith Step / Angelic Glide ('2' or 'def')
  if (norm === '2' || norm === 'def') {
    if (
      player.id === 'mage' ||
      player.id === 'ranger' ||
      player.id === 'necromancer' ||
      player.id === 'cleric'
    ) {
      const move = input?.getMoveVector?.() || { moveX: 0, moveZ: 0 };
      const moveMag = Math.hypot(move.moveX, move.moveZ);
      const mods = player.mods || {};
      const baseCost = player.id === 'necromancer' || player.id === 'cleric' ? 12 : 10;
      const blinkCost = Math.max(4, Math.round(baseCost * (mods.mobilityCostMult ?? 1)));
      const baseBlinkCd = player.id === 'necromancer' || player.id === 'cleric' ? 0.9 : 0.85;
      const blinkCd = Number(
        (baseBlinkCd * (mods.mobilityCdMult ?? 1) * (player.cooldownMult ?? 1)).toFixed(2)
      );
      if (moveMag > 0.15 && player.blinkCooldown <= 0 && player.resource >= blinkCost) {
        player.resource -= blinkCost;
        player.blinkCooldown = blinkCd;
        player.action = null;
        player.defending = false;
        player.invulnTimer = Math.max(player.invulnTimer, 0.44);
        const zs = getZScale(ctx);
        const dashYaw = syncPlayerYawFromAim(player, Math.atan2(move.moveZ * zs, move.moveX));
        const dist =
          player.id === 'ranger'
            ? 92
            : player.id === 'necromancer'
            ? 94
            : 96;
        const stepDx = (move.moveX / moveMag) * dist;
        const stepDz = (move.moveZ / moveMag) * dist * (zs >= 0.9 ? 1.0 : 0.72);
        const steps = 6;
        let curX = player.wx;
        let curZ = player.wz;
        const rad = player.radius || 10;
        const wallBlocked = ctx?.sceneManager?.isWallBlocked || ctx?.scene?.isWallBlocked;
        const cursePassed = new Set();

        if (player.id === 'ranger' || player.id === 'cleric') {
          // Minimal mobility departure (finish FX handles arrival cleanly)
        } else {
          const outPose = cleanPose(
            player.pose || DEFENSE_POSES[player.id] || DEFENSE_POSES.mage,
            1,
            dashYaw
          );
          const actorOut = buildActorFromPose(outPose, player.paletteMap);
          spawnWorldFx(ctx, blinkOutMod, player.wx, player.wz, 0, {
            actor: actorOut,
            flip: false,
            light: 0.36,
            ...(player.id === 'necromancer'
              ? { palette: ['#090412', '#1d0d36', '#3d196e', '#6c2cb8', '#b678ff', '#6ae696', '#d8ffeb', '#ffffff'] }
              : {}),
          });
        }

        const startWx = player.wx;
        const startWz = player.wz;
        for (let st = 1; st <= steps; st++) {
          const nx = startWx + (stepDx * st) / steps;
          const nz = startWz + (stepDz * st) / steps;
          if (typeof wallBlocked === 'function' && wallBlocked(nx, nz, rad)) {
            break;
          }
          const clampedStep = clampPosSafe(nx, nz, rad, ctx);
          curX = clampedStep.wx;
          curZ = clampedStep.wz;
          if (player.id === 'necromancer') {
            for (const m of getCombatWorld(ctx).monsters) {
              if (!m || m.hp <= 0 || cursePassed.has(m.id)) continue;
              if (Math.hypot(m.wx - curX, (m.wz - curZ) / zs) <= 62 + (m.radius || 10)) {
                cursePassed.add(m.id);
                applyStatusToMonster(m, 'cursed', 4.0, ctx);
                applyStatusToMonster(m, 'blighted', 3.5, ctx);
              }
            }
          }
          if ((player.id === 'ranger' || player.id === 'cleric') && (st === 3 || st === 6) && Array.isArray(player.ghosts) && player.ghosts.length < 2) {
            const defPose = DEFENSE_POSES[player.id] || DEFENSE_POSES.ranger;
            player.ghosts.push({
              pose: { ...defPose, weapon: undefined, face: 1, yaw: dashYaw },
              face: 1,
              yaw: dashYaw,
              wx: curX,
              wz: curZ,
              wy: 2,
              alpha: 0.35,
              life: 0.22,
              maxLife: 0.22,
              tint: player.id === 'cleric' ? '#ffd859' : '#1d4a34',
            });
          }
        }
        player.wx = curX;
        player.wz = curZ;

        if (player.id === 'ranger') {
          spawnWorldFx(ctx, poofMod, player.wx, player.wz, 4, { size: 0.65, light: 0.35 });
          emitSfx(ctx, 'blink', player.wx, player.combo || 0);
          ctx?.addShake?.(0.65, 0.1);
        } else if (player.id === 'cleric') {
          spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 1, 16, { height: 14, light: 0.36, palette: PAL.gold });
          const prevHp = player.hp;
          player.hp = Math.min(player.maxHp, player.hp + 10);
          const healed = Math.max(0, Math.round(player.hp - prevHp));
          if (healed > 0) {
            spawnFloatingText(ctx, player.wx, player.wz, 24, `+${healed} HP`, false, '#ffe468');
          }
          emitSfx(ctx, 'holyChime', player.wx, player.combo || 0);
          ctx?.addShake?.(0.6, 0.1);
        } else {
          const landPose = { ...poseAt(blinkInMod.act.poses, 0.48), weapon: undefined, face: 1, yaw: dashYaw };
          const actorIn = buildActorFromPose(landPose, player.paletteMap);
          const blinkInFx = createFx(blinkInMod, {
            x: 0,
            y: 0,
            actor: actorIn,
            flip: false,
            light: 0.36,
            ...(player.id === 'necromancer'
              ? { palette: ['#090412', '#1d0d36', '#3d196e', '#6c2cb8', '#b678ff', '#6ae696', '#d8ffeb', '#ffffff'] }
              : {}),
          });
          blinkInFx.update(0.16);
          player.fxList.push({ fx: blinkInFx, tag: 'blink-in' });
          player.blinkHideTimer = 0.24;
          emitSfx(ctx, player.id === 'necromancer' ? 'curseHex' : 'blink', player.wx, player.combo || 0);
          ctx?.addShake?.(0.7, 0.1);
        }
        return true;
      }
    }

    // Enter Guard / Arcane Ward / Shadow Evasion / Soul Ward / Seraphic Ward stance
    if (
      player.action &&
      player.action.kind !== 'atk' &&
      player.action.elapsed < (player.action.cancelAt ?? Infinity)
    ) {
      return false;
    }
    player.action = null;
    player.defending = true;
    if (player.id === 'knight' || player.id === 'paladin') {
      player.parryWindow = player.id === 'paladin' ? 0.3 : 0.28;
      if (!player.fxList.some((e) => e.tag === 'guard-aura')) {
        const fx = createFx(divineShieldMod, {
          x: 0,
          y: 0,
          radius: player.id === 'paladin' ? 24 : 22,
          light: 0.38,
          seed: seed(),
        });
        player.fxList.push({ fx, tag: 'guard-aura' });
      }
      tryParryProjectiles(player, ctx, player.id === 'paladin' ? 74 : 68);
    } else if (player.id === 'cleric') {
      player.parryWindow = 0.28;
      if (!player.fxList.some((e) => e.tag === 'ward-aura')) {
        const fx = createFx(divineShieldMod, {
          x: 0,
          y: 0,
          radius: 24,
          light: 0.38,
          seed: seed(),
        });
        player.fxList.push({ fx, tag: 'ward-aura' });
      }
      tryParryProjectiles(player, ctx, 72);
    } else if (player.id === 'ranger') {
      if (!player.fxList.some((e) => e.tag === 'evade-aura')) {
        const smoke = createFx(poofMod, { x: 0, y: 0, size: 0.58, light: 0.35, seed: seed() });
        player.fxList.push({ fx: smoke, tag: 'evade-aura' });
      }
    } else {
      const wardPal =
        player.id === 'necromancer'
          ? ['#0c0814', '#1f1038', '#3c1e6e', '#6c34bd', '#9d5cec', '#6ae696', '#d8ffeb', '#ffffff']
          : PAL.arcane;
      if (!player.fxList.some((e) => e.tag === 'ward-aura')) {
        const fx = createFx(forceFieldMod, {
          x: 0,
          y: 0,
          palette: wardPal,
          radius: 28,
          light: 0.36,
          seed: seed(),
        });
        player.fxList.push({ fx, tag: 'ward-aura' });
      }
      if ((player.mods?.mirrorAegis || 0) > 0) {
        tryParryProjectiles(player, ctx, 62);
      }
    }
    return true;
  }

  // Cancel guard & sprint if triggering an attack or skill
  if (player.defending) {
    stopPlayerDefense(player);
  }
  if (norm !== '2' && norm !== 'def' && player.sprinting) {
    setPlayerSprint(player, false, ctx);
  }

  if (player.action) {
    // Allow buffering/canceling only near the end of basic attack recovery
    if (!(player.action.kind === 'atk' && player.action.elapsed >= player.action.cancelAt)) {
      return false;
    }
  }

  // Basic Attack ('1' or 'atk')
  if (norm === '1' || norm === 'atk') {
    player.lastAttackAge = 0;
    if (player.id === 'knight') return startKnightSlash(player, input, ctx);
    if (player.id === 'paladin') return startPaladinStrike(player, input, ctx);
    if (player.id === 'ranger') return startRangerQuickShot(player, input, ctx);
    if (player.id === 'necromancer') return startNecroSkullBolt(player, input, ctx);
    if (player.id === 'cleric') return startClericRadiantBolt(player, input, ctx);
    return startMageBolt(player, input, ctx);
  }

  // Skills ('3', '4', '5')
  if (norm === '3' || norm === '4' || norm === '5') {
    const slot = player.skills.find((s) => s.key === norm);
    if (!slot) return false;
    if (slot.cooldown > 0.01) return false;
    if (player.resource < slot.cost) return false;
    player.lastAttackAge = 0;
    player.resource -= slot.cost;
    slot.cooldown = slot.maxCooldown;

    const mastery = getActiveMasteryForSkill(player, norm);
    const activeId = mastery?.id || slot.masteryId || slot.id;

    if (player.id === 'knight') {
      if (activeId === 'storm-dash') return startKnightStormDash(player, input, ctx);
      if (activeId === 'blood-cleave') return startKnightBloodCleave(player, input, ctx);
      if (activeId === 'holy-smite') return startKnightHolySmite(player, input, ctx);
      if (activeId === 'seismic-tremor') return startKnightSeismicTremor(player, input, ctx);
      if (norm === '3') return startKnightBladeCombo(player, input, ctx);
      if (norm === '4') return startKnightDashStrike(player, input, ctx);
      if (norm === '5') return startKnightGroundPound(player, input, ctx);
    } else if (player.id === 'paladin') {
      if (activeId === 'orbiting-hammers') return startPaladinBlessedHammers(player, input, ctx, 'orbiting');
      if (activeId === 'radiant-hammers') return startPaladinBlessedHammers(player, input, ctx, 'radiant');
      if (activeId === 'cathedral-judgment') return startPaladinCathedralJudgment(player, input, ctx);
      if (activeId === 'archangel-descent') return startPaladinArchangelDescent(player, input, ctx);
      if (norm === '3') return startPaladinBlessedHammers(player, input, ctx, 'base');
      if (norm === '4') return startPaladinConsecration(player, input, ctx);
      if (norm === '5') return startPaladinHeavensWrath(player, input, ctx);
    } else if (player.id === 'necromancer') {
      if (activeId === 'hex-detonation') return startNecroHexSigil(player, input, ctx, true);
      if (activeId === 'orbiting-death-skulls') return startNecroOrbitSkulls(player, input, ctx);
      if (activeId === 'void-black-hole') return startNecroVoidBlackHole(player, input, ctx);
      if (activeId === 'lich-reaper-form') return startNecroSoulHarvest(player, input, ctx, true);
      if (norm === '3') return startNecroHexSigil(player, input, ctx, false);
      if (norm === '4') return startNecroPlagueMiasma(player, input, ctx);
      if (norm === '5') return startNecroSoulHarvest(player, input, ctx, false);
    } else if (player.id === 'cleric') {
      if (activeId === 'solar-constellation-bow') return startClericSolarPiercer(player, input, ctx, 'constellation');
      if (activeId === 'prism-halo-beam') return startClericSolarPiercer(player, input, ctx, 'twin');
      if (activeId === 'choir-of-resurrection') return startClericChoirResurrection(player, input, ctx);
      if (activeId === 'cathedral-halo-storm') return startClericHaloStorm(player, input, ctx);
      if (norm === '3') return startClericSolarPiercer(player, input, ctx, 'base');
      if (norm === '4') return startClericSanctuaryWell(player, input, ctx);
      if (norm === '5') return startClericJudgementOfDawn(player, input, ctx);
    } else if (player.id === 'ranger') {
      if (activeId === 'shadow-reap') return startRangerShadowReap(player, input, ctx);
      if (activeId === 'frost-fangs') return startRangerFrostFangs(player, input, ctx);
      if (activeId === 'venom-rain') return startRangerVenomRain(player, input, ctx);
      if (activeId === 'piercing-nova') return startRangerPiercingNova(player, input, ctx);
      if (norm === '3') return startRangerDaggerFlurry(player, input, ctx);
      if (norm === '4') return startRangerArrowVolley(player, input, ctx);
      if (norm === '5') return startRangerStarfall(player, input, ctx);
    } else {
      if (activeId === 'fire-tornado') return startMageFireTornado(player, input, ctx);
      if (activeId === 'meteor-call') return startMageMeteorCall(player, input, ctx);
      if (activeId === 'blizzard-vortex') return startMageBlizzardVortex(player, input, ctx);
      if (activeId === 'shatter-lance') return startMageShatterLance(player, input, ctx);
      if (norm === '3') return startMageFireball(player, input, ctx);
      if (norm === '4') return startMageFrostNova(player, input, ctx);
      if (norm === '5') return startMageLightningCall(player, input, ctx);
    }
  }
  return false;
}

export function stopPlayerDefense(player) {
  player.defending = false;
  player.parryWindow = 0;
  for (const entry of player.fxList) {
    if (entry.tag === 'guard-aura' || entry.tag === 'ward-aura' || entry.tag === 'evade-aura') {
      entry.fx.stop?.();
    }
  }
  player.fxList = player.fxList.filter(
    (e) => e.tag !== 'guard-aura' && e.tag !== 'ward-aura' && e.tag !== 'evade-aura'
  );
}

// ---- Ranger Attacks & Skills

function startRangerQuickShot(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 380);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'atk',
    id: 'quick-shot',
    elapsed: 0,
    actT: 0,
    duration: 0.44,
    cancelAt: 0.33,
    aim,
    fired: false,
  };
  return true;
}

function startRangerDaggerFlurry(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'dagger-flurry',
    elapsed: 0,
    actT: 0,
    duration: 0.72,
    cancelAt: 0.62,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    fxSpawned: false,
    hitsDone: 0,
    stepDone: false,
  };
  emitSfx(ctx, 'dagger', player.wx, player.combo || 0);
  return true;
}

function startRangerArrowVolley(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 380);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'arrow-volley',
    elapsed: 0,
    actT: 0,
    duration: 0.52,
    cancelAt: 0.44,
    aim,
    angle,
    clawDone: false,
    arrowsFired: false,
  };
  emitSfx(ctx, 'dagger', player.wx, player.combo || 0);
  return true;
}

function startRangerStarfall(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 360);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const rawTx = useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 145;
  const rawTz = useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 125;
  const clamped = clampPosSafe(rawTx, rawTz, 24, ctx);
  const sdx = clamped.wx - player.wx;
  const sdz = clamped.wz - player.wz;
  const zs = getZScale(ctx);
  syncPlayerYawFromAim(player, Math.hypot(sdx, sdz) > 6 ? Math.atan2(sdz * zs, sdx) : aim.angle);

  const targetWx = clamped.wx;
  const targetWz = clamped.wz;

  const starFx = spawnWorldFx(ctx, starFallMod, targetWx, targetWz, 0, {
    palette: PAL.arcane,
    light: 0.38,
  });
  if (starFx) {
    const origUpdate = starFx.update.bind(starFx);
    const origDone = starFx.done ? starFx.done.bind(starFx) : () => false;
    let age = 0;
    starFx.update = (dt) => {
      age += dt;
      origUpdate(dt);
    };
    starFx.done = () => age >= 1.8 || Boolean(origDone());
  }

  player.action = {
    kind: 'skill',
    id: 'starfall-barrage',
    elapsed: 0,
    actT: 0,
    duration: 0.76,
    cancelAt: 0.62,
    targetWx,
    targetWz,
    wavesDone: 0,
  };
  emitSfx(ctx, 'magic', player.wx, player.combo || 0);
  return true;
}

// ---- Phase 7 Skill Mastery Starters

function startMageFireTornado(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 320);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'fire-tornado',
    elapsed: 0,
    duration: 0.42,
    cancelAt: 0.34,
    aim,
    spawned: false,
  };
  emitSfx(ctx, 'fireball', player.wx, player.combo || 0);
  return true;
}

function startMageMeteorCall(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 340);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const clamped = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 135,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 120,
    24,
    ctx
  );
  const zs = getZScale(ctx);
  const mdx = clamped.wx - player.wx;
  const mdz = clamped.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(mdx, mdz) > 6 ? Math.atan2(mdz * zs, mdx) : aim.angle);
  const mFx = spawnWorldFx(ctx, meteorMod, clamped.wx, clamped.wz, 0, { palette: PAL.fire, light: 0.4 });
  mFx?.update?.(0.35);
  player.action = {
    kind: 'skill',
    id: 'meteor-call',
    elapsed: 0,
    actT: 0.8,
    duration: 0.56,
    cancelAt: 0.45,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    impacted: false,
  };
  emitSfx(ctx, 'fireball', player.wx, player.combo || 0);
  return true;
}

function startMageBlizzardVortex(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 300);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const clamped = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 110,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 95,
    24,
    ctx
  );
  const zs = getZScale(ctx);
  const bdx = clamped.wx - player.wx;
  const bdz = clamped.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(bdx, bdz) > 6 ? Math.atan2(bdz * zs, bdx) : aim.angle);
  player.action = {
    kind: 'skill',
    id: 'blizzard-vortex',
    elapsed: 0,
    actT: -0.1,
    duration: 0.56,
    cancelAt: 0.45,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    spawned: false,
  };
  emitSfx(ctx, 'frost', player.wx, player.combo || 0);
  return true;
}

function startMageShatterLance(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'shatter-lance',
    elapsed: 0,
    actT: -0.1,
    duration: 0.52,
    cancelAt: 0.42,
    launched: false,
  };
  emitSfx(ctx, 'frost', player.wx, player.combo || 0);
  return true;
}

function startKnightHolySmite(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  const target = clampPosSafe(player.wx + aim.dirX * 48, player.wz + aim.dirZ * 26, 20, ctx);
  player.action = {
    kind: 'skill',
    id: 'holy-smite',
    elapsed: 0,
    actT: -0.1,
    duration: 0.72,
    cancelAt: 0.6,
    angle,
    targetWx: target.wx,
    targetWz: target.wz,
    smote: false,
  };
  emitSfx(ctx, 'parry', player.wx, player.combo || 0);
  return true;
}

function startKnightSeismicTremor(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.36);
  player.action = {
    kind: 'skill',
    id: 'seismic-tremor',
    elapsed: 0,
    actT: -0.12,
    duration: 0.78,
    cancelAt: 0.66,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    spikesDone: 0,
  };
  emitSfx(ctx, 'swing', player.wx, player.combo || 0);
  return true;
}

function startKnightStormDash(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.3);
  player.action = {
    kind: 'skill',
    id: 'storm-dash',
    elapsed: 0,
    actT: -0.1,
    duration: 0.54,
    cancelAt: 0.44,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    dashDist: 165,
    dashedDist: 0,
    ghostTimer: 0,
    arcTimer: 0,
    hitSet: new Set(),
    slashSpawned: false,
  };
  emitSfx(ctx, 'dash', player.wx, player.combo || 0);
  return true;
}

function startKnightBloodCleave(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.28);
  player.action = {
    kind: 'skill',
    id: 'blood-cleave',
    elapsed: 0,
    actT: -0.1,
    duration: 0.58,
    cancelAt: 0.46,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    dashDist: 84,
    dashedDist: 0,
    ghostTimer: 0,
    hitSet: new Set(),
    cleaved: false,
  };
  emitSfx(ctx, 'dash', player.wx, player.combo || 0);
  return true;
}

function startRangerVenomRain(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 360);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const clamped = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 135,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 120,
    24,
    ctx
  );
  const zs = getZScale(ctx);
  const vdx = clamped.wx - player.wx;
  const vdz = clamped.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(vdx, vdz) > 6 ? Math.atan2(vdz * zs, vdx) : aim.angle);
  player.action = {
    kind: 'skill',
    id: 'venom-rain',
    elapsed: 0,
    duration: 0.58,
    cancelAt: 0.48,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    cloudSpawned: false,
  };
  emitSfx(ctx, 'arrow', player.wx, player.combo || 0);
  return true;
}

function startRangerPiercingNova(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 360);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'piercing-nova',
    elapsed: 0,
    duration: 0.52,
    cancelAt: 0.42,
    aim,
    fired: false,
  };
  emitSfx(ctx, 'arrow', player.wx, player.combo || 0);
  return true;
}

function startRangerShadowReap(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'shadow-reap',
    elapsed: 0,
    actT: -0.15,
    duration: 0.58,
    cancelAt: 0.48,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    fxSpawned: false,
    reaped: false,
  };
  emitSfx(ctx, 'dagger', player.wx, player.combo || 0);
  return true;
}

function startRangerFrostFangs(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'frost-fangs',
    elapsed: 0,
    actT: 0,
    duration: 0.72,
    cancelAt: 0.62,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    fxSpawned: false,
    hitsDone: 0,
  };
  emitSfx(ctx, 'dagger', player.wx, player.combo || 0);
  return true;
}

// ---- Knight Attacks & Skills

function startKnightSlash(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'atk',
    id: 'sword-slash',
    elapsed: 0,
    actT: -0.18,
    duration: 0.46,
    cancelAt: 0.34,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    fxSpawned: false,
    hitDone: false,
    stepped: false,
  };
  emitSfx(ctx, 'swing', player.wx, player.combo || 0);
  return true;
}

function startKnightBladeCombo(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'blade-combo',
    elapsed: 0,
    actT: -0.14,
    duration: 1.62,
    cancelAt: 1.48,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    stage: 0,
    hitFlags: [false, false, false, false],
    fxFlags: [false, false, false],
  };
  emitSfx(ctx, 'comboSlash', player.wx, player.combo || 0);
  return true;
}

function startKnightDashStrike(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.24);
  player.action = {
    kind: 'skill',
    id: 'dash-strike',
    elapsed: 0,
    actT: -0.12,
    duration: 0.56,
    cancelAt: 0.46,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    dashDist: 128,
    dashedDist: 0,
    ghostTimer: 0,
    hitSet: new Set(),
    slashSpawned: false,
  };
  emitSfx(ctx, 'dash', player.wx, player.combo || 0);
  return true;
}

function startKnightGroundPound(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  syncPlayerYawFromAim(player, aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.36);
  player.action = {
    kind: 'skill',
    id: 'ground-pound',
    elapsed: 0,
    actT: -0.15,
    duration: 0.85,
    cancelAt: 0.74,
    slammed: false,
  };
  emitSfx(ctx, 'swing', player.wx, player.combo || 0);
  return true;
}

// ---- Mage Attacks & Skills

function startMageBolt(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 280);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'atk',
    id: 'arcane-bolt',
    elapsed: 0,
    duration: 0.42,
    cancelAt: 0.31,
    fired: false,
    aim,
  };
  emitSfx(ctx, 'arcaneBolt', player.wx, player.combo || 0);
  return true;
}

function startMageFireball(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 300);
  syncPlayerYawFromAim(player, aim.angle);
  const chargeFx = createFx(spellChargeMod, {
    x: 0,
    y: 0,
    palette: PAL.fire,
    flip: player.face < 0,
    light: 0.36,
    seed: seed(),
  });
  player.fxList.push({ fx: chargeFx, tag: 'cast-charge' });
  player.action = {
    kind: 'skill',
    id: 'fireball',
    elapsed: 0,
    duration: 0.46,
    cancelAt: 0.36,
    fired: false,
    aim,
    chargeFx,
  };
  emitSfx(ctx, 'fireball', player.wx, player.combo || 0);
  return true;
}

function startMageFrostNova(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  if (aim.hasExplicitAim) syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'frost-nova',
    elapsed: 0,
    actT: -0.14,
    duration: 0.62,
    cancelAt: 0.52,
    erupted: false,
    fxStarted: false,
  };
  emitSfx(ctx, 'frost', player.wx, player.combo || 0);
  return true;
}

function startMageLightningCall(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 290);
  let tx = aim.wx;
  let tz = aim.wz;
  const dx = tx - player.wx;
  const dz = tz - player.wz;
  const dist = Math.hypot(dx, dz);
  if (dist > 300) {
    tx = player.wx + (dx / dist) * 300;
    tz = player.wz + (dz / dist) * 300;
  }
  const bounds = getWorldBounds(ctx);
  const targetWx = clamp(tx, bounds.minX + 10, bounds.maxX - 10);
  const targetWz = clamp(tz, bounds.minZ + 6, bounds.maxZ - 6);
  const zs = getZScale(ctx);
  const ldx = targetWx - player.wx;
  const ldz = targetWz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(ldx, ldz) > 6 ? Math.atan2(ldz * zs, ldx) : aim.angle);

  const aoeRad = player.mods?.aoeRadiusMult || 1;
  const strikeFx = spawnWorldFx(ctx, lightningStrikeMod, targetWx, targetWz, 0, { light: 0.4 });
  const origUpdate = strikeFx.update.bind(strikeFx);
  const bolts = [
    { delay: 0.76, dmg: 20, stun: 1.6, amp: 1.4, crit: false, fired: false },
    { delay: 1.04, dmg: 14, stun: 0, amp: 0.9, crit: false, fired: false },
    { delay: 1.26, dmg: 18, stun: 0.6, amp: 1.5, crit: false, fired: false },
  ];
  let strikeElapsed = 0;
  strikeFx.update = (dt) => {
    origUpdate(dt);
    strikeElapsed += dt;
    for (const s of bolts) {
      if (!s.fired && strikeElapsed >= s.delay) {
        s.fired = true;
        const res = hitMonstersInBox(
          player,
          targetWx,
          targetWz,
          44 * aoeRad,
          30 * aoeRad,
          s.dmg,
          {
            forceCrit: s.crit,
            critChance: 0.3,
            knockback: 45,
            status: s.stun > 0 ? 'stunned' : null,
            statusDuration: s.stun,
            electrified: true,
            skin: 'shock',
            palette: PAL.volt,
            element: 'lightning',
            isAoe: true,
            isSpell: true,
            postureDmg: s.crit ? 22 : 14,
          },
          ctx
        );
        emitSfx(ctx, 'lightning', targetWx, player.combo || 0);
        ctx?.addShake?.(s.amp, 0.2);
        if (res.hits > 0) ctx?.addHitstop?.(s.crit ? 0.09 : 0.05);
      }
    }
  };

  player.action = {
    kind: 'skill',
    id: 'lightning-call',
    elapsed: 0,
    actT: 0.08,
    duration: 0.56,
    cancelAt: 0.44,
  };
  emitSfx(ctx, 'arcaneBolt', player.wx, player.combo || 0);
  return true;
}

// ---- Paladin Attacks & Skills

function spawnConsecrationZone(player, wx, wz, ctx) {
  const { worldFx } = getCombatWorld(ctx);
  const clamped = clampPosSafe(wx, wz, 18, ctx);
  const aoeRad = player.mods?.aoeRadiusMult || 1;
  const zoneRad = Math.round(108 * aoeRad);
  const consFx = createFx(consecrationMod, {
    x: 0,
    y: 0,
    radius: 78,
    light: 0.36,
    seed: seed(),
  });
  const origUpdate = consFx.update.bind(consFx);
  const origDone = consFx.done ? consFx.done.bind(consFx) : () => false;
  let age = 0;
  let pulseTimer = 0.08;
  let healAccum = 0;
  consFx.update = (dtStep) => {
    age += dtStep;
    origUpdate(dtStep);
    pulseTimer -= dtStep;
    if (pulseTimer <= 0 && age <= 2.65) {
      pulseTimer = 0.34;
      hitMonstersInBox(
        player,
        clamped.wx,
        clamped.wz,
        zoneRad,
        zoneRad * 0.65,
        13,
        {
          critChance: 0.14,
          knockback: 0,
          element: 'heavy',
          isAoe: true,
          isSpell: true,
          allowUndeadBane: true,
          postureDmg: 9,
          palette: PAL.gold,
          silent: true,
        },
        ctx
      );
    }
    if (player && player.hp > 0 && age <= 2.7) {
      const zs = getZScale(ctx);
      const dist = Math.hypot(player.wx - clamped.wx, (player.wz - clamped.wz) / zs);
      if (dist <= zoneRad + (player.radius || 10)) {
        const missing = Math.max(0, player.maxHp - player.hp);
        const hAmt = 9 * dtStep;
        player.hp = Math.min(player.maxHp, player.hp + hAmt);
        healAccum += Math.min(missing, hAmt);
        if (healAccum >= 4.5) {
          const shown = Math.round(healAccum);
          healAccum = 0;
          spawnFloatingText(ctx, player.wx, player.wz, 22, `+${shown} HP`, false, PAL.gold);
        }
      }
    }
  };
  consFx.done = () => age >= 2.75 || Boolean(origDone());
  worldFx.push({ wx: clamped.wx, wz: clamped.wz, wy: 0, fx: consFx });
  emitSfx(ctx, 'consecration', clamped.wx, player.combo || 0);
  return consFx;
}

function spawnBlessedHammers(player, aim, variant = 'base', ctx = {}) {
  const { projectiles } = getCombatWorld(ctx);
  const aoeRad = player.mods?.aoeRadiusMult || 1;
  const zs = getZScale(ctx);
  const count = variant === 'orbiting' ? 5 : 3;
  const duration = variant === 'orbiting' ? 2.6 : variant === 'radiant' ? 2.2 : 2.1;
  const maxRadius = (variant === 'orbiting' ? 210 : 165) * aoeRad;
  const damage = variant === 'orbiting' ? 24 : variant === 'radiant' ? 23 : 20;
  const postureDmg = variant === 'orbiting' ? 28 : 22;
  const radius = variant === 'orbiting' ? 18 : 14;
  const baseAngle = aim ? Math.atan2((aim.dirZ || 0), (aim.dirX ?? player.face)) : 0;
  let lastRadiantHealAt = -1;

  for (let i = 0; i < count; i++) {
    const startAngle = baseAngle + (i * Math.PI * 2) / count;
    const fx = createFx(blessedHammerMod, {
      x: 0,
      y: 0,
      light: 0.36,
      seed: seed(),
    });
    let centerWx = player.wx;
    let centerWz = player.wz;
    let age = 0;

    projectiles.push({
      owner: 'player',
      kind: variant === 'orbiting' ? 'orbiting-hammer' : 'blessed-hammer',
      pierce: true,
      ignoreWalls: true,
      ignoreBounds: true,
      hitInterval: 0.48,
      hitCooldowns: new Map(),
      wx: centerWx + Math.cos(startAngle) * 24,
      wz: centerWz + Math.sin(startAngle) * 24 * zs,
      wy: 18,
      vx: -Math.sin(startAngle) * 140,
      vz: Math.cos(startAngle) * 140 * zs,
      radius,
      shadowRadius: variant === 'orbiting' ? 9 : 7,
      traveled: 0,
      maxDist: 9999,
      fxList: [{ fx }],
      customUpdate(dtStep) {
        age += dtStep;
        if (age >= duration) return 'expire';
        const follow = 1 - Math.exp(-1.4 * dtStep);
        centerWx += (player.wx - centerWx) * follow;
        centerWz += (player.wz - centerWz) * follow;
        const frac = clamp(age / duration, 0, 1);
        const r = 24 + (maxRadius - 24) * frac;
        const spinRate = variant === 'orbiting' ? 5.6 : 4.8;
        const theta = startAngle + age * spinRate;
        const prevWx = this.wx;
        const prevWz = this.wz;
        this.wx = centerWx + Math.cos(theta) * r;
        this.wz = centerWz + Math.sin(theta) * r * zs;
        this.vx = (this.wx - prevWx) / Math.max(0.001, dtStep);
        this.vz = (this.wz - prevWz) / Math.max(0.001, dtStep);
        return null;
      },
      onHit(target, c) {
        if (target && (target.kind === 'barrel' || target.kind === 'crate' || target.kind === 'mimic')) {
          hitDestructiblesInBox(
            this.wx,
            this.wz,
            16,
            14,
            damage,
            { player, fromWx: centerWx, fromWz: centerWz },
            c
          );
          return;
        }
        if (!target) return;
        const res = applyDamageToMonster(
          target,
          damage,
          {
            player,
            fromWx: centerWx,
            fromWz: centerWz,
            critChance: 0.15,
            knockback: 85,
            postureDmg,
            element: 'heavy',
            isAoe: true,
            palette: PAL.gold,
          },
          c
        );
        if (res.hit) {
          player.combo = (player.combo || 0) + 1;
          player.comboTimer = 3.2;
          c?.addHitstop?.(res.isCrit ? 0.05 : 0.02);
          c?.addShake?.(res.isCrit ? 1.0 : 0.5, 0.12);
          if (variant === 'radiant') {
            hitMonstersInBox(
              player,
              this.wx,
              this.wz,
              54,
              36,
              12,
              {
                critChance: 0.14,
                knockback: 55,
                element: 'heavy',
                isAoe: true,
                postureDmg: 9,
                palette: PAL.gold,
                noProc: true,
                silent: true,
              },
              c
            );
            if (age - lastRadiantHealAt >= 0.35 && player.hp > 0) {
              lastRadiantHealAt = age;
              const prevHp = player.hp;
              player.hp = Math.min(player.maxHp, player.hp + 5);
              const healed = Math.max(0, Math.round(player.hp - prevHp));
              if (healed > 0) {
                spawnFloatingText(c, player.wx, player.wz, 22, `+${healed} HP`, false, PAL.gold);
              }
            }
          }
        }
      },
    });
  }
  emitSfx(ctx, 'blessedHammer', player.wx, player.combo || 0);
}

function startPaladinStrike(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 120);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  const isSword = player.weaponStance === 'sword_shield';
  if (isSword) {
    player.action = {
      kind: 'atk',
      id: 'paladin-sunblade',
      elapsed: 0,
      actT: -0.08,
      duration: 0.42,
      cancelAt: 0.3,
      dirX: aim.dirX,
      dirZ: aim.dirZ,
      angle,
      fxSpawned: false,
      stepped: false,
      hitDone: false,
    };
    emitSfx(ctx, 'swing', player.wx, player.combo || 0);
  } else {
    player.action = {
      kind: 'atk',
      id: 'paladin-hammer-cleave',
      elapsed: 0,
      actT: -0.24,
      duration: 0.68,
      cancelAt: 0.5,
      dirX: aim.dirX,
      dirZ: aim.dirZ,
      angle,
      fxSpawned: false,
      stepped: false,
      hitDone: false,
    };
    emitSfx(ctx, 'hammerSwing', player.wx, player.combo || 0);
  }
  return true;
}

function startPaladinBlessedHammers(player, input, ctx, variant = 'base') {
  const aim = findBestAimPoint(player, input, ctx, 180);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'paladin-hammers',
    variant,
    elapsed: 0,
    actT: -0.1,
    duration: 0.42,
    cancelAt: 0.28,
    aim,
    launched: false,
  };
  emitSfx(ctx, 'blessedHammer', player.wx, player.combo || 0);
  return true;
}

function startPaladinConsecration(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 140);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'paladin-consecration',
    elapsed: 0,
    actT: -0.1,
    duration: 0.44,
    cancelAt: 0.3,
    castDone: false,
  };
  emitSfx(ctx, 'consecration', player.wx, player.combo || 0);
  return true;
}

function startPaladinHeavensWrath(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 280);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const target = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 105,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 65,
    24,
    ctx
  );
  const zs = getZScale(ctx);
  const hdx = target.wx - player.wx;
  const hdz = target.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(hdx, hdz) > 6 ? Math.atan2(hdz * zs, hdx) : aim.angle);
  player.action = {
    kind: 'skill',
    id: 'paladin-heavens-wrath',
    elapsed: 0,
    actT: 0,
    duration: 0.68,
    cancelAt: 0.52,
    targetWx: target.wx,
    targetWz: target.wz,
    smote: false,
  };
  emitSfx(ctx, 'charge', player.wx, player.combo || 0);
  return true;
}

function startPaladinCathedralJudgment(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 280);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const target = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 110,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 65,
    24,
    ctx
  );
  const zs = getZScale(ctx);
  const cdx = target.wx - player.wx;
  const cdz = target.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(cdx, cdz) > 6 ? Math.atan2(cdz * zs, cdx) : aim.angle);
  player.action = {
    kind: 'skill',
    id: 'cathedral-judgment',
    elapsed: 0,
    actT: 0,
    duration: 0.85,
    cancelAt: 0.64,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    targetWx: target.wx,
    targetWz: target.wz,
    pillarsDone: 0,
  };
  emitSfx(ctx, 'charge', player.wx, player.combo || 0);
  return true;
}

function startPaladinArchangelDescent(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 260);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const target = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 115,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 65,
    20,
    ctx
  );
  const zs = getZScale(ctx);
  const adx = target.wx - player.wx;
  const adz = target.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(adx, adz) > 6 ? Math.atan2(adz * zs, adx) : aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.45);
  player.action = {
    kind: 'skill',
    id: 'archangel-descent',
    elapsed: 0,
    actT: 0,
    duration: 0.78,
    cancelAt: 0.62,
    startWx: player.wx,
    startWz: player.wz,
    targetWx: target.wx,
    targetWz: target.wz,
    slammed: false,
  };
  emitSfx(ctx, 'jump', player.wx, player.combo || 0);
  return true;
}

// ---- Necromancer Attacks & Skills

function resolveTargetedPoint(player, input, ctx, fallbackDistX = 120, fallbackDistZ = 95, clampRad = 24) {
  const aim = findBestAimPoint(player, input, ctx, 340);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const clamped = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * fallbackDistX,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * fallbackDistZ,
    clampRad,
    ctx
  );
  const zs = getZScale(ctx);
  const tdx = clamped.wx - player.wx;
  const tdz = clamped.wz - player.wz;
  const yawAngle = Math.hypot(tdx, tdz) > 6 ? Math.atan2(tdz * zs, tdx) : aim.angle;
  return { aim, clamped, angle: syncPlayerYawFromAim(player, yawAngle) };
}

function startNecroSkullBolt(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 320);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'atk',
    id: 'skull-bolt',
    elapsed: 0,
    duration: 0.46,
    cancelAt: 0.34,
    aim,
    angle,
    fired: false,
  };
  emitSfx(ctx, 'darkCast', player.wx, player.combo || 0);
  return true;
}

function startNecroHexSigil(player, input, ctx, detonate = false) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 125, 95, 24);
  player.action = {
    kind: 'skill',
    id: detonate ? 'hex-detonation' : 'hex-sigil',
    detonate,
    elapsed: 0,
    actT: 0,
    duration: 0.48,
    cancelAt: 0.36,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    castDone: false,
  };
  emitSfx(ctx, 'curseHex', player.wx, player.combo || 0);
  return true;
}

function startNecroOrbitSkulls(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'orbiting-death-skulls',
    elapsed: 0,
    actT: 0,
    duration: 0.46,
    cancelAt: 0.34,
    spawned: false,
  };
  emitSfx(ctx, 'curseHex', player.wx, player.combo || 0);
  return true;
}

function startNecroPlagueMiasma(player, input, ctx) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 120, 95, 24);
  player.action = {
    kind: 'skill',
    id: 'plague-miasma',
    elapsed: 0,
    actT: 0,
    duration: 0.52,
    cancelAt: 0.38,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    spawned: false,
  };
  emitSfx(ctx, 'darkCast', player.wx, player.combo || 0);
  return true;
}

function startNecroSoulHarvest(player, input, ctx, lichForm = false) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: lichForm ? 'lich-reaper-form' : 'soul-harvest',
    lichForm,
    elapsed: 0,
    actT: -0.18,
    duration: 0.58,
    cancelAt: 0.46,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    fxSpawned: false,
    reaped: false,
  };
  emitSfx(ctx, 'scytheReap', player.wx, player.combo || 0);
  return true;
}

function startNecroVoidBlackHole(player, input, ctx) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 130, 100, 26);
  player.action = {
    kind: 'skill',
    id: 'void-black-hole',
    elapsed: 0,
    actT: 0,
    duration: 0.54,
    cancelAt: 0.4,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    spawned: false,
  };
  emitSfx(ctx, 'curseHex', player.wx, player.combo || 0);
  return true;
}

// ---- Cleric Attacks & Skills

function startClericRadiantBolt(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 330);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'atk',
    id: 'radiant-bolt',
    elapsed: 0,
    duration: 0.44,
    cancelAt: 0.32,
    aim,
    angle,
    fired: false,
  };
  emitSfx(ctx, 'holyChime', player.wx, player.combo || 0);
  return true;
}

function startClericSolarPiercer(player, input, ctx, variant = 'base') {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'solar-piercer',
    variant,
    elapsed: 0,
    actT: 0,
    duration: variant === 'twin' ? 0.64 : 0.54,
    cancelAt: variant === 'twin' ? 0.52 : 0.42,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    bowDrawn: false,
    bowTwoDrawn: false,
    firedOne: false,
    firedTwo: false,
  };
  emitSfx(ctx, 'solarBowDraw', player.wx, player.combo || 0);
  return true;
}

function startClericSanctuaryWell(player, input, ctx) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 95, 70, 24);
  player.action = {
    kind: 'skill',
    id: 'sanctuary-well',
    elapsed: 0,
    actT: -0.1,
    duration: 0.46,
    cancelAt: 0.32,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    spawned: false,
  };
  emitSfx(ctx, 'sanctuaryChoir', player.wx, player.combo || 0);
  return true;
}

function startClericJudgementOfDawn(player, input, ctx) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 120, 80, 24);
  player.action = {
    kind: 'skill',
    id: 'judgement-of-dawn',
    elapsed: 0,
    actT: 0,
    duration: 0.68,
    cancelAt: 0.52,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    smote: false,
  };
  emitSfx(ctx, 'holyChime', player.wx, player.combo || 0);
  return true;
}

function startClericChoirResurrection(player, input, ctx) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 70, 50, 22);
  player.action = {
    kind: 'skill',
    id: 'choir-of-resurrection',
    elapsed: 0,
    actT: 0,
    duration: 0.64,
    cancelAt: 0.48,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    triggered: false,
  };
  emitSfx(ctx, 'sanctuaryChoir', player.wx, player.combo || 0);
  return true;
}

function startClericHaloStorm(player, input, ctx) {
  const { aim, clamped } = resolveTargetedPoint(player, input, ctx, 110, 72, 24);
  player.action = {
    kind: 'skill',
    id: 'cathedral-halo-storm',
    elapsed: 0,
    actT: 0,
    duration: 0.78,
    cancelAt: 0.58,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    pillarsDone: 0,
  };
  emitSfx(ctx, 'sanctuaryChoir', player.wx, player.combo || 0);
  return true;
}

function cleanPose(p, face, yaw = undefined) {
  if (Number.isFinite(yaw)) {
    const baseYaw = Number.isFinite(p?.yaw) ? p.yaw : 0;
    return {
      ...p,
      weapon: undefined,
      offWeapon: undefined,
      x: 0,
      y: 0,
      face: 1,
      yaw: snapYaw(yaw + baseYaw),
    };
  }
  return { ...p, weapon: undefined, offWeapon: undefined, x: 0, y: 0, face };
}

function resolveActionAngle(act, player, ctx = null) {
  if (Number.isFinite(act?.angle)) return snapYaw(act.angle);
  if (Number.isFinite(act?.aim?.angle)) return snapYaw(act.aim.angle);
  if (Number.isFinite(act?.dirX) && Number.isFinite(act?.dirZ)) {
    return snapYaw(Math.atan2(act.dirZ * getZScale(ctx), act.dirX));
  }
  return snapYaw(Number.isFinite(player?.yaw) ? player.yaw : (player?.face < 0 ? Math.PI : 0));
}

/**
 * Advance active player action & return pose overrides (or null if idle/walking).
 */
export function updatePlayerAction(player, dt, ctx) {
  const act = player.action;
  if (!act) return null;

  act.elapsed += dt;

  // ---- Knight Sword Slash
  if (act.id === 'sword-slash') {
    const dirX = act.dirX ?? player.face;
    const dirZ = act.dirZ ?? 0;
    const windSpeed = act.actT < 0 ? 1.35 : 0.85;
    act.actT += dt * windSpeed;
    if (!act.fxSpawned && act.actT >= 0) {
      act.fxSpawned = true;
      const fxAngle = resolveActionAngle(act, player, ctx);
      const fx = createFx(swordSlashMod, {
        x: 0,
        y: 0,
        flip: false,
        light: 0.38,
        seed: seed(),
      });
      player.fxList.push({ fx, rotate2d: true, angle: fxAngle, pivotY: -18 });
    }
    if (!act.stepped && act.actT >= 0.01) {
      act.stepped = true;
      advanceAlongWorld(player, dirX * 6, dirZ * 6, ctx);
    }
    if (!act.hitDone && act.actT >= 0.06) {
      act.hitDone = true;
      const res = hitMonstersInBox(
        player,
        player.wx + dirX * 26,
        player.wz + dirZ * 20,
        38,
        28,
        13,
        { critChance: 0.12, knockback: 105, postureDmg: 10 },
        ctx
      );
      if (res.hits > 0) {
        player.resource = Math.min(player.maxResource, player.resource + Math.min(12, res.hits * 4));
        ctx?.addHitstop?.(res.anyCrit ? 0.085 : 0.045);
        ctx?.addShake?.(res.anyCrit ? 1.4 : 0.75, 0.14);
      }
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(swordSlashMod.act.poses, act.actT), 1, player.yaw);
  }

  // ---- Knight Skill 1: Blade Combo
  if (act.id === 'blade-combo') {
    const dirX = act.dirX ?? player.face;
    const dirZ = act.dirZ ?? 0;
    const fxAngle = resolveActionAngle(act, player, ctx);
    const speed = act.actT < 0 ? 1.8 : 1.0;
    act.actT += dt * speed;

    // 3 chained FX + 4 hit beats matching sword-combo timing (0.06, 0.56, 0.66, 1.375)
    if (!act.fxFlags[0] && act.actT >= 0) {
      act.fxFlags[0] = true;
      player.fxList.push({
        fx: createFx(swordSlashMod, { x: 0, y: 0, flip: false, light: 0.38, seed: seed() }),
        rotate2d: true,
        angle: fxAngle,
        pivotY: -18,
      });
    }
    if (!act.hitFlags[0] && act.actT >= 0.06) {
      act.hitFlags[0] = true;
      advanceAlongWorld(player, dirX * 12, dirZ * 10, ctx);
      const r1 = hitMonstersInBox(
        player,
        player.wx + dirX * 28,
        player.wz + dirZ * 22,
        40,
        26,
        12,
        { critChance: 0.14, knockback: 60, postureDmg: 10 },
        ctx
      );
      if (r1.hits > 0) {
        ctx?.addHitstop?.(0.04);
        ctx?.addShake?.(0.8, 0.11);
      }
    }

    if (!act.fxFlags[1] && act.actT >= 0.5) {
      act.fxFlags[1] = true;
      emitSfx(ctx, 'comboSlash', player.wx, (player.combo || 0) + 1);
      player.fxList.push({
        fx: createFx(doubleSlashMod, { x: 0, y: 0, flip: false, light: 0.38, seed: seed() }),
        rotate2d: true,
        angle: fxAngle,
        pivotY: -18,
      });
    }
    if (!act.hitFlags[1] && act.actT >= 0.56) {
      act.hitFlags[1] = true;
      advanceAlongWorld(player, dirX * 10, dirZ * 8, ctx);
      const r2 = hitMonstersInBox(
        player,
        player.wx + dirX * 30,
        player.wz + dirZ * 22,
        42,
        28,
        11,
        { critChance: 0.14, knockback: 45, postureDmg: 10 },
        ctx
      );
      if (r2.hits > 0) ctx?.addShake?.(0.75, 0.1);
    }
    if (!act.hitFlags[2] && act.actT >= 0.66) {
      act.hitFlags[2] = true;
      const r3 = hitMonstersInBox(
        player,
        player.wx + dirX * 30,
        player.wz + dirZ * 22,
        42,
        28,
        11,
        { critChance: 0.14, knockback: 65, postureDmg: 10 },
        ctx
      );
      if (r3.hits > 0) {
        ctx?.addHitstop?.(0.05);
        ctx?.addShake?.(1.0, 0.12);
      }
    }

    if (!act.fxFlags[2] && act.actT >= 1.04) {
      act.fxFlags[2] = true;
      emitSfx(ctx, 'comboSlash', player.wx, (player.combo || 0) + 2);
      spawnWorldFx(ctx, heavyCleaveMod, player.wx, player.wz, 0, {
        flip: false,
        rotate2d: true,
        angle: fxAngle,
        pivotY: -18,
        light: 0.4,
      });
    }
    if (!act.hitFlags[3] && act.actT >= 1.375) {
      act.hitFlags[3] = true;
      advanceAlongWorld(player, dirX * 12, dirZ * 10, ctx);
      const hitCx = player.wx + dirX * 34;
      const hitCz = player.wz + dirZ * 24;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const r4 = hitMonstersInBox(
        player,
        hitCx,
        hitCz,
        48,
        30,
        24,
        { critChance: 0.22, knockback: 165, element: 'heavy', isAoe: true, postureDmg: 26, palette: PAL.fire },
        ctx
      );
      if ((player.mods?.scorchedEarth || 0) > 0) {
        spawnScorchedPool(
          player,
          hitCx,
          hitCz,
          50 * aoeRad,
          player.mods.scorchedEarth,
          ctx
        );
      }
      if (r4.hits > 0) {
        ctx?.addHitstop?.(0.11);
        ctx?.addShake?.(1.8, 0.2);
      } else {
        ctx?.addShake?.(1.0, 0.14);
      }
    }

    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(swordComboMod.act.poses, act.actT), 1, player.yaw);
  }

  // ---- Knight Skill 2: Dash Strike
  if (act.id === 'dash-strike') {
    const dirX = act.dirX ?? player.face;
    const dirZ = act.dirZ ?? 0;
    const fxAngle = resolveActionAngle(act, player, ctx);
    const speed = act.actT < 0 ? 1.8 : 1.0;
    act.actT += dt * speed;
    if (act.actT >= 0 && act.actT <= 0.24) {
      const targetDist = act.dashDist * clamp(act.actT / 0.2, 0, 1);
      const step = targetDist - act.dashedDist;
      if (step > 0) {
        act.dashedDist = targetDist;
        advanceAlongWorld(player, dirX * step, dirZ * step, ctx);
      }
      act.ghostTimer -= dt;
      if (act.ghostTimer <= 0 && (act.ghostsSpawned || 0) < 2 && player.ghosts.length < 2) {
        act.ghostTimer = 0.085;
        act.ghostsSpawned = (act.ghostsSpawned || 0) + 1;
        const gYaw = snapYaw(player.yaw);
        const gPose = cleanPose(poseAt(dashStrikeMod.act.poses, Math.min(0.16, act.actT)), 1, gYaw);
        player.ghosts.push({
          wx: player.wx,
          wz: player.wz,
          wy: player.wy,
          face: 1,
          yaw: gYaw,
          pose: gPose,
          alpha: 0.36,
          tint: '#7ec4ff',
          life: 0.22,
          maxLife: 0.22,
        });
      }
      // Pierce foes along the 360-degree dash path
      const r = hitMonstersInBox(
        player,
        player.wx,
        player.wz,
        30,
        26,
        26,
        { critChance: 0.18, knockback: 130, postureDmg: 18 },
        ctx,
        act.hitSet
      );
      if (r.hits > 0) {
        ctx?.addHitstop?.(0.08);
        ctx?.addShake?.(1.4, 0.18);
      }
    }
    if (!act.slashSpawned && act.actT >= 0.16) {
      act.slashSpawned = true;
      emitSfx(ctx, 'swing', player.wx, player.combo || 0);
      player.fxList.push({
        fx: createFx(swordSlashMod, { x: 0, y: 0, flip: false, light: 0.4, seed: seed() }),
        rotate2d: true,
        angle: fxAngle,
        pivotY: -18,
      });
      const rEnd = hitMonstersInBox(
        player,
        player.wx + dirX * 26,
        player.wz + dirZ * 20,
        38,
        28,
        26,
        { critChance: 0.24, knockback: 155, postureDmg: 24 },
        ctx,
        act.hitSet
      );
      if (rEnd.hits > 0) {
        ctx?.addHitstop?.(0.11);
        ctx?.addShake?.(1.7, 0.2);
      }
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(dashStrikeMod.act.poses, Math.min(0.45, act.actT)), 1, player.yaw);
  }

  // ---- Knight Skill 3: Ground Pound
  if (act.id === 'ground-pound') {
    const speed = act.actT < 0 ? 2.0 : 1.25;
    act.actT += dt * speed;
    const rawPose = poseAt(groundPoundMod.act.poses, act.actT);
    player.wy = Math.max(0, -(rawPose.y || 0));

    if (!act.slammed && act.actT >= 0.62) {
      act.slammed = true;
      player.wy = 0;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      spawnWorldFx(ctx, groundSlamMod, player.wx, player.wz, 0, {
        reach: Math.round(92 * aoeRad),
        light: 0.4,
      });
      const r = hitMonstersInBox(
        player,
        player.wx,
        player.wz,
        96,
        56,
        34,
        {
          critChance: 0.18,
          knockback: 195,
          status: 'stunned',
          statusDuration: 1.6,
          element: 'heavy',
          isAoe: true,
          postureDmg: 34,
          palette: PAL.gold,
        },
        ctx
      );
      if ((player.mods?.scorchedEarth || 0) > 0) {
        spawnScorchedPool(
          player,
          player.wx,
          player.wz,
          76 * aoeRad,
          player.mods.scorchedEarth,
          ctx
        );
      }
      emitSfx(ctx, 'groundPound', player.wx, player.combo || 0);
      ctx?.addShake?.(2.2, 0.26);
      if (r.hits > 0) ctx?.addHitstop?.(0.12);
    }

    if (act.elapsed >= act.duration) {
      player.wy = 0;
      player.action = null;
      return null;
    }
    return cleanPose(rawPose, 1, player.yaw);
  }

  // ---- Mage Basic Attack: Arcane Bolt
  if (act.id === 'arcane-bolt') {
    if (!act.fired && act.elapsed >= 0.14) {
      act.fired = true;
      spawnMageProjectile(player, act.aim, {
        kind: 'arcane-bolt',
        mod: plasmaShotMod,
        modOpts: { palette: PAL.arcane, size: 4, speed: 210, light: 0.38 },
        speed: 225,
        damage: 12,
        critChance: 0.12,
        knockback: 65,
        radius: 9,
        maxDist: 320,
        manaRefundOnHit: 4,
        isSpell: true,
        element: 'physical',
      }, ctx);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    const poseKey = act.elapsed < 0.14 ? 0.5 : 0.95;
    return { ...cleanPose(poseAt(fireballThrowMod.act.poses, poseKey), 1, player.yaw), sa: act.elapsed < 0.14 ? -1.45 : -0.35 };
  }

  // ---- Mage Skill 1: Fireball
  if (act.id === 'fireball') {
    if (!act.fired && act.elapsed >= 0.24) {
      act.fired = true;
      if (act.chargeFx) {
        act.chargeFx.stop?.();
        player.fxList = player.fxList.filter((e) => e.fx !== act.chargeFx);
      }
      spawnMageProjectile(player, act.aim, {
        kind: 'fireball',
        mod: fireballMod,
        modOpts: { radius: 5, speed: 140, light: 0.38 },
        speed: 225,
        damage: 28,
        critChance: 0.16,
        knockback: 130,
        radius: 11,
        maxDist: 330,
        aoeRangeX: 58,
        aoeRangeZ: 38,
        status: 'burning',
        statusDuration: 3.2,
        explosive: true,
        element: 'fire',
        isAoe: true,
        isSpell: true,
      }, ctx);
    }
    if (act.elapsed >= act.duration) {
      if (act.chargeFx) {
        act.chargeFx.stop?.();
        player.fxList = player.fxList.filter((e) => e.fx !== act.chargeFx);
      }
      player.action = null;
      return null;
    }
    const tPose = act.elapsed < 0.22 ? 0.25 : 0.95;
    return { ...cleanPose(poseAt(fireballThrowMod.act.poses, tPose), 1, player.yaw), sa: act.elapsed < 0.22 ? -1.55 : -0.25 };
  }

  // ---- Mage Skill 2: Frost Nova
  if (act.id === 'frost-nova') {
    const speed = act.actT < 0 ? 1.8 : 1.4;
    act.actT += dt * speed;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    if (!act.fxStarted && act.actT >= 0.02) {
      act.fxStarted = true;
      spawnWorldFx(ctx, frostNovaMod, player.wx, player.wz, 0, {
        reach: Math.round(92 * aoeRad),
        light: 0.38,
      });
    }
    if (!act.erupted && act.actT >= 0.42) {
      act.erupted = true;
      const r = hitMonstersInBox(
        player,
        player.wx,
        player.wz,
        96,
        58,
        22,
        {
          critChance: 0.14,
          knockback: 68,
          status: 'frozen',
          statusDuration: 2.4,
          skin: 'ice',
          palette: PAL.ice,
          element: 'ice',
          isAoe: true,
          isSpell: true,
          postureDmg: 18,
        },
        ctx
      );
      ctx?.addShake?.(1.4, 0.18);
      if (r.hits > 0) ctx?.addHitstop?.(0.08);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(frostNovaMod.act.poses, act.actT), 1, player.yaw), sa: act.actT < 0.42 ? -1.65 : -0.6 };
  }

  // ---- Mage Skill 3: Lightning Call
  if (act.id === 'lightning-call') {
    act.actT += dt * 1.45;
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(lightningCallMod.act.poses, act.actT), 1, player.yaw), sa: act.actT < 0.72 ? -1.65 : -0.4 };
  }

  // ---- Ranger Basic Attack: Quick Shot
  if (act.id === 'quick-shot') {
    if (!act.fired && act.elapsed >= 0.16) {
      act.fired = true;
      spawnMageProjectile(
        player,
        act.aim,
        {
          kind: 'arrow',
          mod: arrowMod,
          modOpts: { speed: 210, light: 0.36 },
          speed: 300,
          damage: 12,
          critChance: 0.12,
          knockback: 45,
          radius: 9,
          maxDist: 380,
          manaRefundOnHit: 6,
          element: 'physical',
          isSpell: false,
          hitSfx: 'arrow',
          palette: PAL.poison,
        },
        ctx
      );
      emitSfx(ctx, 'arrow', player.wx, player.combo || 0);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    const tPose = act.elapsed < 0.16 ? 0.35 : 0.85;
    return { ...cleanPose(poseAt(arrowShotMod.act.poses, tPose), 1, player.yaw), sa: -0.95 };
  }

  // ---- Ranger Skill 1: Dagger Flurry
  if (act.id === 'dagger-flurry') {
    act.actT += dt * 1.35;
    if (!act.stepDone && act.elapsed >= 0.08) {
      act.stepDone = true;
      player.vx = (player.vx || 0) + act.dirX * 155;
      player.vz = (player.vz || 0) + act.dirZ * 95;
    }
    if (!act.fxSpawned && act.elapsed >= 0.06) {
      act.fxSpawned = true;
      const fxAngle = resolveActionAngle(act, player, ctx);
      const fx = createFx(daggerFlurryMod, {
        x: 0,
        y: 0,
        flip: false,
        light: 0.38,
        seed: seed(),
      });
      player.fxList.push({ fx, ox: act.dirX * 10, oz: 1, rotate2d: true, angle: fxAngle, pivotY: -18 });
    }
    const hitTimes = [0.14, 0.32, 0.5];
    if (act.hitsDone < hitTimes.length && act.elapsed >= hitTimes[act.hitsDone]) {
      const idx = act.hitsDone;
      act.hitsDone += 1;
      const dmg = idx === 2 ? 15 : 10;
      const cx = player.wx + act.dirX * 30;
      const cz = player.wz + act.dirZ * 20;
      const res = hitMonstersInBox(
        player,
        cx,
        cz,
        36,
        24,
        dmg,
        {
          critChance: idx === 2 ? 0.18 : 0.12,
          knockback: idx === 2 ? 120 : 45,
          status: 'bleeding',
          statusDuration: 4.0,
          element: 'physical',
          isSpell: false,
          postureDmg: idx === 2 ? 14 : 7,
          palette: PAL.blood,
        },
        ctx
      );
      hitDestructiblesInBox(cx, cz, 32, 22, dmg, { player, fromWx: player.wx, fromWz: player.wz }, ctx);
      if (idx > 0) emitSfx(ctx, 'dagger', player.wx, player.combo || 0);
      if (res.hits > 0) ctx?.addHitstop?.(idx === 2 ? 0.06 : 0.025);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(daggerFlurryMod.act.poses, Math.min(0.95, act.actT)), 1, player.yaw) };
  }

  // ---- Ranger Skill 2: Arrow Volley (3 piercing fan arrows + close claw swipe)
  if (act.id === 'arrow-volley') {
    if (!act.clawDone && act.elapsed >= 0.08) {
      act.clawDone = true;
      const fxAngle = resolveActionAngle(act, player, ctx);
      const clawFx = createFx(clawSwipeMod, {
        x: 0,
        y: 0,
        flip: false,
        palette: PAL.poison,
        light: 0.38,
        seed: seed(),
      });
      player.fxList.push({ fx: clawFx, ox: act.aim.dirX * 14, oz: 1, rotate2d: true, angle: fxAngle, pivotY: -18 });
      const cx = player.wx + act.aim.dirX * 32;
      const cz = player.wz + act.aim.dirZ * 22;
      hitMonstersInBox(
        player,
        cx,
        cz,
        42,
        28,
        16,
        {
          critChance: 0.14,
          knockback: 130,
          status: 'bleeding',
          statusDuration: 3.2,
          element: 'physical',
          isSpell: false,
          postureDmg: 12,
          palette: PAL.poison,
        },
        ctx
      );
    }
    if (!act.arrowsFired && act.elapsed >= 0.2) {
      act.arrowsFired = true;
      const baseAng = Math.atan2(act.aim.dirZ, act.aim.dirX);
      const fanAngles = [-0.22, 0, 0.22];
      for (const delta of fanAngles) {
        const a = baseAng + delta;
        const dx = Math.cos(a);
        const dz = Math.sin(a);
        spawnMageProjectile(
          player,
          { dirX: dx, dirZ: dz, face: dx >= 0 ? 1 : -1 },
          {
            kind: 'arrow',
            mod: arrowMod,
            modOpts: { light: 0.36 },
            speed: 310,
            damage: 18,
            critChance: 0.15,
            knockback: 85,
            radius: 10,
            maxDist: 380,
            pierce: true,
            element: 'physical',
            isSpell: false,
            hitSfx: 'arrow',
            palette: PAL.poison,
          },
          ctx
        );
      }
      emitSfx(ctx, 'arrow', player.wx, player.combo || 0);
      ctx?.addShake?.(0.8, 0.12);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    const tPose = act.elapsed < 0.2 ? 0.38 : 0.92;
    return { ...cleanPose(poseAt(arrowShotMod.act.poses, tPose), 1, player.yaw) };
  }

  // ---- Ranger Skill 3: Starfall Barrage (at cursor aim)
  if (act.id === 'starfall-barrage') {
    const waveTimes = [0.16, 0.38, 0.6];
    if (act.wavesDone < waveTimes.length && act.elapsed >= waveTimes[act.wavesDone]) {
      const waveIdx = act.wavesDone;
      act.wavesDone += 1;
      const res = hitMonstersInBox(
        player,
        act.targetWx,
        act.targetWz,
        66,
        44,
        waveIdx === 2 ? 20 : 15,
        {
          critChance: waveIdx === 2 ? 0.2 : 0.14,
          knockback: waveIdx === 2 ? 130 : 40,
          status: waveIdx === 2 ? 'stunned' : 'bleeding',
          statusDuration: waveIdx === 2 ? 1.4 : 3.5,
          element: 'physical',
          isAoe: true,
          isSpell: false,
          postureDmg: 15,
          palette: PAL.arcane,
        },
        ctx
      );
      hitDestructiblesInBox(
        act.targetWx,
        act.targetWz,
        58,
        38,
        22,
        { player, fromWx: act.targetWx, fromWz: act.targetWz },
        ctx
      );
      emitSfx(ctx, 'arrow', act.targetWx, player.combo || 0);
      ctx?.addShake?.(waveIdx === 2 ? 1.6 : 0.8, 0.14);
      if (res.hits > 0) ctx?.addHitstop?.(waveIdx === 2 ? 0.08 : 0.03);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(arrowShotMod.act.poses, Math.min(0.9, 0.2 + act.elapsed)), 1, player.yaw) };
  }

  // ---- Phase 7 Mastery Handlers ----

  // Mage Tier 5A: Homing Fire Tornado
  if (act.id === 'fire-tornado') {
    if (!act.spawned && act.elapsed >= 0.16) {
      act.spawned = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const { worldFx, monsters } = getCombatWorld(ctx);
      let vx = act.aim.dirX * 125;
      let vz = act.aim.dirZ * 125;
      let fxWx = player.wx + act.aim.dirX * 20;
      let fxWz = player.wz + act.aim.dirZ * 12;
      const tornFx = createFx(fireTornadoMod, {
        x: 0,
        y: 0,
        palette: PAL.fire,
        height: Math.round(72 * aoeRad),
        light: 0.38,
        seed: seed(),
      });
      const entry = { wx: fxWx, wz: fxWz, wy: 0, fx: tornFx };
      let age = 0;
      let pulseTimer = 0.08;
      const origUpdate = tornFx.update.bind(tornFx);
      tornFx.update = (dtStep) => {
        age += dtStep;
        origUpdate(dtStep);
        // Gentle homing steer toward nearest alive non-dummy or aggro target
        let target = null;
        let best = 240;
        for (const m of monsters) {
          if (!m || m.hp <= 0 || m.kind === 'dummy') continue;
          const d = Math.hypot(m.wx - entry.wx, m.wz - entry.wz);
          if (d < best) {
            best = d;
            target = m;
          }
        }
        if (target && best > 8) {
          const dx = target.wx - entry.wx;
          const dz = target.wz - entry.wz;
          const steer = Math.min(1, dtStep * 3.5);
          vx += ((dx / best) * 125 - vx) * steer;
          vz += ((dz / best) * 125 - vz) * steer;
        }
        const safe = clampPosSafe(entry.wx + vx * dtStep, entry.wz + vz * dtStep, 16, ctx);
        entry.wx = safe.wx;
        entry.wz = safe.wz;
        pulseTimer -= dtStep;
        if (pulseTimer <= 0 && age <= 2.45) {
          pulseTimer = 0.32;
          hitMonstersInBox(
            player,
            entry.wx,
            entry.wz,
            48,
            34,
            10,
            {
              critChance: 0.14,
              knockback: 45,
              status: 'burning',
              statusDuration: 2.8,
              skin: 'char',
              palette: PAL.fire,
              element: 'fire',
              isAoe: true,
              isSpell: true,
              postureDmg: 9,
            },
            ctx
          );
        }
      };
      tornFx.done = () => age >= 2.5;
      worldFx.push(entry);
      emitSfx(ctx, 'explosion', entry.wx, player.combo || 0);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(fireballThrowMod.act.poses, 0.72), 1, player.yaw), sa: -0.65 };
  }

  // Mage Tier 5B: Meteor Call
  if (act.id === 'meteor-call') {
    act.actT += dt * 2.2;
    if (!act.impacted && act.elapsed >= 0.28) {
      act.impacted = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const r = hitMonstersInBox(
        player,
        act.targetWx,
        act.targetWz,
        88,
        56,
        44,
        {
          critChance: 0.2,
          knockback: 165,
          status: 'burning',
          statusDuration: 3.6,
          skin: 'char',
          palette: PAL.fire,
          element: 'fire',
          isAoe: true,
          isSpell: true,
          postureDmg: 30,
        },
        ctx
      );
      if ((player.mods?.scorchedEarth || 0) > 0) {
        spawnScorchedPool(player, act.targetWx, act.targetWz, 82 * aoeRad, player.mods.scorchedEarth, ctx);
      }
      emitSfx(ctx, 'explosion', act.targetWx, player.combo || 0);
      ctx?.addShake?.(2.2, 0.24);
      if (r.hits > 0) ctx?.addHitstop?.(0.11);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(meteorCallMod.act.poses, Math.min(2.15, act.actT)), 1, player.yaw), sa: -1.1 };
  }

  // Mage Tier 10A: Blizzard Vortex (Cryo Pull + Freeze)
  if (act.id === 'blizzard-vortex') {
    act.actT += dt * 1.5;
    if (!act.spawned && act.elapsed >= 0.22) {
      act.spawned = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const { worldFx, monsters } = getCombatWorld(ctx);
      const bvFx = createFx(blizzardVortexMod, {
        x: 0,
        y: 0,
        palette: PAL.ice,
        height: Math.round(74 * aoeRad),
        light: 0.38,
        seed: seed(),
      });
      const entry = { wx: act.targetWx, wz: act.targetWz, wy: 0, fx: bvFx };
      let age = 0;
      let pulseTimer = 0.05;
      const origUpdate = bvFx.update.bind(bvFx);
      bvFx.update = (dtStep) => {
        age += dtStep;
        origUpdate(dtStep);
        // Gentle pull inward
        for (const m of monsters) {
          if (!m || m.hp <= 0 || m.kind === 'dummy' || m.isBoss) continue;
          const dx = entry.wx - m.wx;
          const dz = entry.wz - m.wz;
          const dist = Math.hypot(dx, dz);
          if (dist > 14 && dist <= 135 * aoeRad) {
            m.wx += (dx / dist) * 44 * dtStep;
            m.wz += (dz / dist) * 32 * dtStep;
          }
        }
        pulseTimer -= dtStep;
        if (pulseTimer <= 0 && age <= 2.35) {
          pulseTimer = 0.44;
          hitMonstersInBox(
            player,
            entry.wx,
            entry.wz,
            92,
            58,
            11,
            {
              critChance: 0.14,
              knockback: 0,
              status: 'frozen',
              statusDuration: 2.2,
              skin: 'ice',
              palette: PAL.ice,
              element: 'ice',
              isAoe: true,
              isSpell: true,
              postureDmg: 10,
            },
            ctx
          );
        }
      };
      bvFx.done = () => age >= 2.4;
      worldFx.push(entry);
      emitSfx(ctx, 'shatter', entry.wx, player.combo || 0);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.actT)), 1, player.yaw), sa: -1.4 };
  }

  // Mage Tier 10B: Shatter Lance (8-way Piercing Ice Lances)
  if (act.id === 'shatter-lance') {
    act.actT += dt * 1.6;
    if (!act.launched && act.elapsed >= 0.2) {
      act.launched = true;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const dx = Math.cos(a);
        const dz = Math.sin(a);
        spawnMageProjectile(
          player,
          { dirX: dx, dirZ: dz, face: dx >= 0 ? 1 : -1 },
          {
            kind: 'ice-lance',
            mod: iceLanceMod,
            modOpts: { length: 36, light: 0.36 },
            speed: 295,
            damage: 20,
            critChance: 0.16,
            knockback: 85,
            radius: 10,
            maxDist: 340,
            pierce: true,
            status: 'frozen',
            statusDuration: 2.2,
            element: 'ice',
            isSpell: true,
            hitSfx: 'shatter',
            palette: PAL.ice,
            postureDmg: 14,
          },
          ctx
        );
      }
      emitSfx(ctx, 'shatter', player.wx, player.combo || 0);
      ctx?.addShake?.(1.3, 0.16);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.actT)), 1, player.yaw), sa: -0.9 };
  }

  // Knight Tier 5A: Holy Smite (+28 HP heal)
  if (act.id === 'holy-smite') {
    act.actT += dt * 1.5;
    if (!act.smote && act.elapsed >= 0.32) {
      act.smote = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const smFx = spawnWorldFx(ctx, smiteMod, act.targetWx, act.targetWz, 0, { palette: PAL.gold, light: 0.4 });
      smFx?.update?.(0.45);

      // Heal Knight +28 HP
      const prevHp = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + 28);
      spawnFloatingText(ctx, player.wx, player.wz, 20, `+${Math.max(28, Math.round(player.hp - prevHp)) || 28} HP`, true, PAL.gold);

      const r = hitMonstersInBox(
        player,
        act.targetWx,
        act.targetWz,
        96 * aoeRad,
        62 * aoeRad,
        38,
        {
          critChance: 0.18,
          knockback: 165,
          status: 'stunned',
          statusDuration: 1.6,
          element: 'heavy',
          isAoe: true,
          postureDmg: 36,
          palette: PAL.gold,
        },
        ctx
      );
      emitSfx(ctx, 'groundPound', act.targetWx, player.combo || 0);
      ctx?.addShake?.(2.0, 0.22);
      if (r.hits > 0) ctx?.addHitstop?.(0.11);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(holySmiteMod.act.poses, act.actT), 1, player.yaw);
  }

  // Knight Tier 5B: Seismic Tremor (Triple Cascading Earth Spikes)
  if (act.id === 'seismic-tremor') {
    act.actT += dt * 1.45;
    const rawPose = poseAt(groundPoundMod.act.poses, Math.min(0.95, act.actT));
    player.wy = act.spikesDone === 0 ? Math.max(0, -(rawPose.y || 0)) : 0;
    const spikeTimes = [0.24, 0.38, 0.52];
    if (act.spikesDone < spikeTimes.length && act.elapsed >= spikeTimes[act.spikesDone]) {
      const idx = act.spikesDone;
      act.spikesDone += 1;
      player.wy = 0;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const dist = (idx + 1) * 44;
      const sx = act.targetWx ?? player.wx + act.dirX * dist;
      const sz = act.targetWz ?? player.wz + act.dirZ * dist * 0.72;
      void sx; void sz;
      const px = player.wx + act.dirX * dist;
      const pz = player.wz + act.dirZ * dist * 0.72;
      const spFx = spawnWorldFx(ctx, earthSpikeMod, px, pz, 0, {
        height: Math.round((56 + idx * 8) * aoeRad),
        light: 0.38,
      });
      spFx?.update?.(0.28);
      const r = hitMonstersInBox(
        player,
        px,
        pz,
        54,
        36,
        24,
        {
          critChance: 0.16,
          knockback: 130,
          status: 'stunned',
          statusDuration: 1.4,
          element: 'heavy',
          isAoe: true,
          postureDmg: 24,
          palette: PAL.fire,
        },
        ctx
      );
      emitSfx(ctx, 'groundPound', px, player.combo || 0);
      ctx?.addShake?.(1.6, 0.16);
      if (r.hits > 0) ctx?.addHitstop?.(0.06);
    }
    if (act.elapsed >= act.duration) {
      player.wy = 0;
      player.action = null;
      return null;
    }
    return cleanPose(rawPose, 1, player.yaw);
  }

  // Knight Tier 10A: Storm Dash (Chain Lightning Trail)
  if (act.id === 'storm-dash') {
    const dirX = act.dirX ?? player.face;
    const dirZ = act.dirZ ?? 0;
    act.actT += dt * (act.actT < 0 ? 1.8 : 1.0);
    if (act.actT >= 0 && act.actT <= 0.26) {
      const targetDist = act.dashDist * clamp(act.actT / 0.22, 0, 1);
      const step = targetDist - act.dashedDist;
      if (step > 0) {
        act.dashedDist = targetDist;
        advanceAlongWorld(player, dirX * step, dirZ * step, ctx);
      }
      if (!act.thunderSpawned) {
        act.thunderSpawned = true;
        spawnWorldFx(ctx, thunderclapMod, player.wx, player.wz + 1, 0, {
          actor: buildBoxActor(16, 30, -8, -30, '#e8fcff'),
          reach: 52,
          light: 0.36,
        });
      }
      act.ghostTimer -= dt;
      if (act.ghostTimer <= 0 && (act.ghostsSpawned || 0) < 2 && player.ghosts.length < 2) {
        act.ghostTimer = 0.085;
        act.ghostsSpawned = (act.ghostsSpawned || 0) + 1;
        const gYaw = snapYaw(player.yaw);
        player.ghosts.push({
          wx: player.wx,
          wz: player.wz,
          wy: player.wy,
          face: 1,
          yaw: gYaw,
          pose: cleanPose(poseAt(dashStrikeMod.act.poses, Math.min(0.16, act.actT)), 1, gYaw),
          alpha: 0.36,
          tint: '#ffe066',
          life: 0.22,
          maxLife: 0.22,
        });
      }
      hitMonstersInBox(
        player,
        player.wx,
        player.wz,
        40,
        30,
        28,
        {
          critChance: 0.18,
          knockback: 125,
          status: 'electrified',
          statusDuration: 1.5,
          element: 'lightning',
          palette: PAL.volt,
          postureDmg: 22,
        },
        ctx,
        act.hitSet
      );
    }
    if (!act.slashSpawned && act.actT >= 0.16) {
      act.slashSpawned = true;
      emitSfx(ctx, 'lightning', player.wx, player.combo || 0);
      triggerChainArc(
        { id: 'storm-dash-origin', wx: player.wx, wz: player.wz },
        20,
        player,
        ctx
      );
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(dashStrikeMod.act.poses, Math.min(0.45, act.actT)), 1, player.yaw);
  }

  // Knight Tier 10B: Blood Cleave (Bleeding + 15% HP Lifesteal Finisher)
  if (act.id === 'blood-cleave') {
    const dirX = act.dirX ?? player.face;
    const dirZ = act.dirZ ?? 0;
    act.actT += dt * (act.actT < 0 ? 1.8 : 1.0);
    if (act.actT >= 0 && act.actT <= 0.2) {
      const targetDist = act.dashDist * clamp(act.actT / 0.18, 0, 1);
      const step = targetDist - act.dashedDist;
      if (step > 0) {
        act.dashedDist = targetDist;
        advanceAlongWorld(player, dirX * step, dirZ * step, ctx);
      }
      hitMonstersInBox(
        player,
        player.wx,
        player.wz,
        28,
        24,
        13,
        {
          critChance: 0.15,
          knockback: 40,
          status: 'bleeding',
          statusDuration: 3.0,
          element: 'heavy',
          palette: PAL.blood,
          postureDmg: 10,
        },
        ctx,
        act.hitSet
      );
    }
    if (!act.cleaved && act.elapsed >= 0.22) {
      act.cleaved = true;
      const fxAngle = resolveActionAngle(act, player, ctx);
      spawnWorldFx(ctx, heavyCleaveMod, player.wx, player.wz, 0, {
        flip: false,
        rotate2d: true,
        angle: fxAngle,
        pivotY: -18,
        palette: PAL.blood,
        light: 0.38,
      });
      const cx = player.wx - dirX * 4;
      const cz = player.wz - dirZ * 4;
      const { monsters } = getCombatWorld(ctx);
      let totalLeech = 0;
      for (const m of monsters) {
        if (!m || m.hp <= 0) continue;
        if (Math.abs(m.wx - cx) <= 68 + (m.radius || 10) && Math.abs(m.wz - cz) <= 38) {
          const r = applyDamageToMonster(
            m,
            34,
            {
              player,
              fromWx: player.wx,
              fromWz: player.wz,
              critChance: 0.22,
              knockback: 165,
              status: 'bleeding',
              statusDuration: 4.5,
              element: 'heavy',
              palette: PAL.blood,
              postureDmg: 30,
            },
            ctx
          );
          if (r.hit) totalLeech += Math.max(4, Math.round(r.damage * 0.15));
        }
      }
      if (totalLeech > 0 && player.hp > 0) {
        player.hp = Math.min(player.maxHp, player.hp + totalLeech);
        spawnFloatingText(ctx, player.wx, player.wz, 22, `+${totalLeech} HP`, true, PAL.blood);
      }
      emitSfx(ctx, 'swing', player.wx, player.combo || 0);
      ctx?.addHitstop?.(0.09);
      ctx?.addShake?.(1.6, 0.18);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(dashStrikeMod.act.poses, Math.min(0.45, Math.max(0, act.actT))), 1, player.yaw);
  }

  // Ranger Tier 5A: Venom Rain (Poison Cloud + Poisoned DoT)
  if (act.id === 'venom-rain') {
    if (!act.cloudSpawned && act.elapsed >= 0.2) {
      act.cloudSpawned = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const { worldFx } = getCombatWorld(ctx);
      const pcFx = createFx(poisonCloudMod, {
        x: 0,
        y: 0,
        spread: 0.9 * aoeRad,
        light: 0.36,
        seed: seed(),
      });
      const entry = { wx: act.targetWx, wz: act.targetWz, wy: 0, fx: pcFx };
      let age = 0;
      let pulseTimer = 0.02;
      const origUpdate = pcFx.update.bind(pcFx);
      pcFx.update = (dtStep) => {
        age += dtStep;
        origUpdate(dtStep);
        pulseTimer -= dtStep;
        if (pulseTimer <= 0 && age <= 2.55) {
          pulseTimer = 0.38;
          hitMonstersInBox(
            player,
            entry.wx,
            entry.wz,
            78,
            52,
            11,
            {
              critChance: 0.14,
              knockback: 25,
              status: 'poisoned',
              statusDuration: 4.5,
              element: 'physical',
              isAoe: true,
              isSpell: false,
              palette: PAL.poison,
              postureDmg: 9,
            },
            ctx
          );
        }
      };
      pcFx.done = () => age >= 2.6;
      worldFx.push(entry);
      emitSfx(ctx, 'slime', entry.wx, player.combo || 0);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(arrowShotMod.act.poses, Math.min(0.9, 0.3 + act.elapsed)), 1, player.yaw) };
  }

  // Ranger Tier 5B: Piercing Nova (10-Arrow High-Crit Radial Spread)
  if (act.id === 'piercing-nova') {
    if (!act.fired && act.elapsed >= 0.18) {
      act.fired = true;
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const dx = Math.cos(a);
        const dz = Math.sin(a);
        spawnMageProjectile(
          player,
          { dirX: dx, dirZ: dz, face: dx >= 0 ? 1 : -1 },
          {
            kind: 'arrow',
            mod: arrowMod,
            modOpts: { light: 0.35 },
            speed: 320,
            damage: 21,
            critChance: 0.32,
            knockback: 95,
            radius: 10,
            maxDist: 380,
            pierce: true,
            status: 'bleeding',
            statusDuration: 3.5,
            element: 'physical',
            isSpell: false,
            hitSfx: 'arrow',
            palette: PAL.gold,
            postureDmg: 16,
          },
          ctx
        );
      }
      emitSfx(ctx, 'arrow', player.wx, player.combo || 0);
      ctx?.addShake?.(1.4, 0.16);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(arrowShotMod.act.poses, Math.min(0.9, 0.25 + act.elapsed)), 1, player.yaw) };
  }

  // Ranger Tier 10A: Shadow Reap (Scythe Reap + Resets Skill 4 & 2 CDs)
  if (act.id === 'shadow-reap') {
    act.actT += dt * 1.45;
    if (!act.fxSpawned && act.elapsed >= 0.08) {
      act.fxSpawned = true;
      const fxAngle = resolveActionAngle(act, player, ctx);
      const actor = buildActorFromPose(cleanPose(player.pose, 1, 0), player.paletteMap);
      const reapFx = createFx(scytheReapMod, {
        x: 0,
        y: 0,
        actor,
        flip: false,
        light: 0.38,
        seed: seed(),
      });
      player.fxList.push({ fx: reapFx, rotate2d: true, angle: fxAngle, pivotY: -18 });
    }
    if (!act.reaped && act.elapsed >= 0.2) {
      act.reaped = true;
      const cx = player.wx + act.dirX * 34;
      const cz = player.wz + act.dirZ * 22;
      const r = hitMonstersInBox(
        player,
        cx,
        cz,
        66,
        42,
        32,
        {
          critChance: 0.24,
          knockback: 135,
          status: 'bleeding',
          statusDuration: 4.5,
          element: 'physical',
          isAoe: true,
          isSpell: false,
          postureDmg: 28,
          palette: PAL.arcane,
        },
        ctx
      );
      // Reset Shadow Roll (blinkCooldown) and Skill 4 (Arrow Volley)
      player.blinkCooldown = 0;
      const s4 = player.skills?.find((s) => s.key === '4');
      if (s4) s4.cooldown = 0;
      spawnFloatingText(ctx, player.wx, player.wz, 28, 'COOLDOWNS RESET!', true, PAL.arcane);
      emitSfx(ctx, 'dagger', cx, player.combo || 0);
      if (r.hits > 0) ctx?.addHitstop?.(0.085);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(scytheReapMod.act.poses, Math.min(1.5, Math.max(-0.2, act.actT))), 1, player.yaw) };
  }

  // Ranger Tier 10B: Frost Fangs (Chill + Bleed Flurry)
  if (act.id === 'frost-fangs') {
    act.actT += dt * 1.35;
    if (!act.fxSpawned && act.elapsed >= 0.06) {
      act.fxSpawned = true;
      const fxAngle = resolveActionAngle(act, player, ctx);
      player.fxList.push({
        fx: createFx(daggerFlurryMod, {
          x: 0,
          y: 0,
          flip: false,
          palette: PAL.ice,
          light: 0.38,
          seed: seed(),
        }),
        ox: act.dirX * 10,
        oz: 1,
        rotate2d: true,
        angle: fxAngle,
        pivotY: -18,
      });
    }
    const hitTimes = [0.14, 0.32, 0.5];
    if (act.hitsDone < hitTimes.length && act.elapsed >= hitTimes[act.hitsDone]) {
      const idx = act.hitsDone;
      act.hitsDone += 1;
      const cx = player.wx + act.dirX * 32;
      const cz = player.wz + act.dirZ * 22;
      hitMonstersInBox(
        player,
        cx,
        cz,
        40,
        28,
        idx === 2 ? 17 : 13,
        {
          critChance: 0.16,
          knockback: idx === 2 ? 120 : 40,
          status: idx === 2 ? 'frozen' : 'bleeding',
          statusDuration: idx === 2 ? 2.4 : 4.2,
          skin: 'ice',
          element: 'ice',
          isSpell: false,
          postureDmg: 14,
          palette: PAL.ice,
        },
        ctx
      );
      if (idx > 0) emitSfx(ctx, 'shatter', cx, player.combo || 0);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(daggerFlurryMod.act.poses, Math.min(0.95, act.actT)), 1, player.yaw) };
  }

  // ---- Paladin Sunblade & Cross Aegis Fast Strike (+15% Attack Speed)
  if (act.id === 'paladin-sunblade') {
    const dirX = act.dirX ?? player.face;
    const dirZ = act.dirZ ?? 0;
    const fxAngle = resolveActionAngle(act, player, ctx);
    const spdScale = 1.0;
    act.actT += dt * (act.actT < 0 ? 1.5 : spdScale);
    if (!act.fxSpawned && act.actT >= 0) {
      act.fxSpawned = true;
      const fx = createFx(swordSlashMod, {
        x: 0,
        y: 0,
        flip: false,
        palette: PAL.gold,
        light: 0.38,
        seed: seed(),
      });
      player.fxList.push({ fx, rotate2d: true, angle: fxAngle, pivotY: -18 });
    }
    if (!act.stepped && act.actT >= 0.01) {
      act.stepped = true;
      advanceAlongWorld(player, dirX * 5, dirZ * 5, ctx);
    }
    if (!act.hitDone && act.actT >= 0.06) {
      act.hitDone = true;
      const hitWx = player.wx + dirX * 26;
      const hitWz = player.wz + dirZ * 18;
      const res = hitMonstersInBox(
        player,
        hitWx,
        hitWz,
        42,
        28,
        14,
        { critChance: 0.12, knockback: 95, postureDmg: 12, palette: PAL.gold },
        ctx
      );
      if (res.hits > 0) {
        const prevRes = player.resource;
        player.resource = Math.min(player.maxResource, player.resource + 8);
        const gained = Math.round(player.resource - prevRes);
        if (gained > 0) {
          spawnFloatingText(ctx, player.wx, player.wz, 22, `+${gained} FTH`, false, '#ffe468');
        }
        ctx?.addHitstop?.(res.anyCrit ? 0.06 : 0.035);
        ctx?.addShake?.(res.anyCrit ? 1.1 : 0.6, 0.12);
      }
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(swordSlashMod.act.poses, act.actT), 1, player.yaw);
  }

  // ---- Paladin 2H Celestial Hammer Cleave (holy/celestial-cleave)
  if (act.id === 'paladin-hammer-cleave') {
    const dirX = act.dirX ?? player.face;
    const dirZ = act.dirZ ?? 0;
    const fxAngle = resolveActionAngle(act, player, ctx);
    act.actT += dt * (act.actT < 0 ? 1.45 : 1.15);
    if (!act.fxSpawned && act.actT >= 0) {
      act.fxSpawned = true;
      const fx = createFx(celestialCleaveMod, {
        x: 0,
        y: 0,
        flip: false,
        light: 0.38,
        seed: seed(),
      });
      player.fxList.push({ fx, rotate2d: true, angle: fxAngle, pivotY: -18 });
    }
    if (!act.stepped && act.actT >= 0.08) {
      act.stepped = true;
      advanceAlongWorld(player, dirX * 8, dirZ * 6, ctx);
    }
    if (!act.hitDone && act.actT >= 0.22) {
      act.hitDone = true;
      const hitWx = player.wx + dirX * 32;
      const hitWz = player.wz + dirZ * 22;
      const res = hitMonstersInBox(
        player,
        hitWx,
        hitWz,
        52,
        34,
        22,
        {
          critChance: 0.14,
          knockback: 135,
          element: 'heavy',
          postureDmg: 22,
          palette: PAL.gold,
        },
        ctx
      );
      if (res.hits > 0) {
        const prevRes = player.resource;
        player.resource = Math.min(player.maxResource, player.resource + 8);
        const gained = Math.round(player.resource - prevRes);
        if (gained > 0) {
          spawnFloatingText(ctx, player.wx, player.wz, 22, `+${gained} FTH`, false, '#ffe468');
        }
        ctx?.addHitstop?.(res.anyCrit ? 0.065 : 0.05);
        ctx?.addShake?.(res.anyCrit ? 1.4 : 1.0, 0.16);
      }
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(celestialCleaveMod.act.poses, clamp(act.actT, -0.38, 1.06)), 1, player.yaw);
  }

  // ---- Paladin Skill 3 / Masteries: Blessed Hammers (holy/blessed-hammer)
  if (act.id === 'paladin-hammers') {
    const spdScale = player.weaponStance === 'sword_shield' ? 1.15 : 1.0;
    act.actT += dt * 1.45 * spdScale;
    if (!act.launched && act.elapsed >= 0.14) {
      act.launched = true;
      spawnBlessedHammers(player, act.aim, act.variant || 'base', ctx);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(celestialCleaveMod.act.poses, clamp(act.actT, -0.38, 0.85)), 1, player.yaw);
  }

  // ---- Paladin Skill 4: Consecration (holy/consecration)
  if (act.id === 'paladin-consecration') {
    const spdScale = player.weaponStance === 'sword_shield' ? 1.15 : 1.0;
    act.actT += dt * 1.5 * spdScale;
    if (!act.castDone && act.elapsed >= 0.16) {
      act.castDone = true;
      spawnConsecrationZone(player, player.wx, player.wz, ctx);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.2, act.actT)), 1, player.yaw);
  }

  // ---- Paladin Skill 5: Heaven's Wrath (moves/holy-smite + holy/smite + holy/feather-burst)
  if (act.id === 'paladin-heavens-wrath') {
    const spdScale = player.weaponStance === 'sword_shield' ? 1.15 : 1.0;
    act.actT += dt * 1.55 * spdScale;
    if (!act.smote && act.elapsed >= 0.34) {
      act.smote = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const smFx = spawnWorldFx(ctx, smiteMod, act.targetWx, act.targetWz, 0, {
        palette: PAL.gold,
        light: 0.4,
      });
      smFx?.update?.(0.45);
      const r = hitMonstersInBox(
        player,
        act.targetWx,
        act.targetWz,
        106 * aoeRad,
        68 * aoeRad,
        44,
        {
          critChance: 0.2,
          knockback: 170,
          status: 'stunned',
          statusDuration: 1.6,
          element: 'heavy',
          isAoe: true,
          postureDmg: 42,
          undeadMult: 1.6,
          palette: PAL.gold,
        },
        ctx
      );
      emitSfx(ctx, 'holySmite', act.targetWx, player.combo || 0);
      ctx?.addShake?.(2.1, 0.24);
      if (r.hits > 0) ctx?.addHitstop?.(0.11);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.8, act.actT)), 1, player.yaw);
  }

  // ---- Paladin Tier 10A: Cathedral Judgment (3x Cascading holy/holy-pillar)
  if (act.id === 'cathedral-judgment') {
    act.actT += dt * 1.45;
    const times = [0.18, 0.36, 0.54];
    const offsets = [0, -56, 56];
    while (act.pillarsDone < times.length && act.elapsed >= times[act.pillarsDone]) {
      const idx = act.pillarsDone;
      act.pillarsDone += 1;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const rawWx = act.targetWx + (idx === 0 ? 0 : (act.dirX || player.face) * (idx * 34) + offsets[idx] * 0.45);
      const rawWz = act.targetWz + (idx === 0 ? 0 : (idx === 1 ? -18 : 18));
      const pos = clampPosSafe(rawWx, rawWz, 20, ctx);
      const hpFx = spawnWorldFx(ctx, holyPillarMod, pos.wx, pos.wz, 0, {
        shafts: 4,
        light: 0.38,
        seed: seed(),
      });
      hpFx?.update?.(0.45);
      const r = hitMonstersInBox(
        player,
        pos.wx,
        pos.wz,
        74 * aoeRad,
        48 * aoeRad,
        32,
        {
          critChance: 0.18,
          knockback: 125,
          status: 'stunned',
          statusDuration: 1.5,
          element: 'heavy',
          isAoe: true,
          postureDmg: 30,
          undeadMult: 1.6,
          palette: PAL.gold,
        },
        ctx
      );
      emitSfx(ctx, 'holySmite', pos.wx, player.combo || 0);
      ctx?.addShake?.(1.7, 0.18);
      if (r.hits > 0) ctx?.addHitstop?.(0.065);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.8, act.actT)), 1, player.yaw);
  }

  // ---- Paladin Tier 10B: Archangel Descent (Leap + Slam + Consecration + holy/resurrection shockwave)
  if (act.id === 'archangel-descent') {
    act.actT += dt * 1.45;
    const leapEnd = 0.42;
    if (!act.slammed) {
      const u = clamp(act.elapsed / leapEnd, 0, 1);
      const pos = clampPosSafe(
        act.startWx + (act.targetWx - act.startWx) * u,
        act.startWz + (act.targetWz - act.startWz) * u,
        player.radius || 10,
        ctx
      );
      player.wx = pos.wx;
      player.wz = pos.wz;
      player.wy = Math.sin(u * Math.PI) * 56;
    }
    if (!act.slammed && act.elapsed >= leapEnd) {
      act.slammed = true;
      player.wy = 0;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      spawnConsecrationZone(player, player.wx, player.wz, ctx);

      const r = hitMonstersInBox(
        player,
        player.wx,
        player.wz,
        104 * aoeRad,
        66 * aoeRad,
        52,
        {
          critChance: 0.22,
          knockback: 190,
          status: 'stunned',
          statusDuration: 1.8,
          element: 'heavy',
          isAoe: true,
          postureDmg: 48,
          undeadMult: 1.6,
          palette: PAL.gold,
        },
        ctx
      );
      emitSfx(ctx, 'hammerSwing', player.wx, player.combo || 0);
      ctx?.addShake?.(2.4, 0.24);
      if (r.hits > 0) ctx?.addHitstop?.(0.12);
    }
    if (act.elapsed >= act.duration) {
      player.wy = 0;
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(celestialCleaveMod.act.poses, clamp(act.actT, -0.38, 1.06)), 1, player.yaw);
  }

  // ---- Necromancer Basic Attack: Skull Bolt
  if (act.id === 'skull-bolt') {
    if (!act.fired && act.elapsed >= 0.14) {
      act.fired = true;
      spawnMageProjectile(
        player,
        act.aim,
        {
          kind: 'skull-bolt',
          mod: skullBoltMod,
          modOpts: { speed: 220, light: 0.38 },
          speed: 248,
          damage: 13,
          critChance: 0.12,
          knockback: 55,
          radius: 10,
          maxDist: 330,
          pierce: (player.lichFormTimer || 0) > 0,
          manaRefundOnHit: 6,
          resourceLabel: 'SOUL',
          status: 'blighted',
          statusDuration: 3.5,
          isSpell: true,
          element: 'physical',
          palette: VOID_PAL,
          hitSfx: 'darkCast',
        },
        ctx
      );
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    const poseKey = act.elapsed < 0.14 ? 0.45 : 0.95;
    return { ...cleanPose(poseAt(fireballThrowMod.act.poses, poseKey), 1, player.yaw), sa: act.elapsed < 0.14 ? -1.45 : -0.3 };
  }

  // ---- Necromancer Skill 1: Hex Sigil (+ Mastery: Hex Detonation)
  if (act.id === 'hex-sigil' || act.id === 'hex-detonation') {
    if (!act.castDone && act.elapsed >= 0.18) {
      act.castDone = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const hsFx = spawnWorldFx(ctx, hexSigilMod, act.targetWx, act.targetWz + 1, 0, {
        palette: ['#06040b', '#1b0b33', '#3b1566', '#6922b8', '#9d4cf5', '#b678ff', '#6ae696', '#f4eaff'],
        light: 0.38,
      });
      if (hsFx) {
        let hAge = 0;
        let detonated = false;
        const origU = hsFx.update.bind(hsFx);
        hsFx.update = (dtStep) => {
          hAge += dtStep;
          origU(dtStep);
          if (act.detonate && !detonated && hAge >= 1.4) {
            detonated = true;
            spawnWorldFx(ctx, darkExplosionMod, act.targetWx, act.targetWz, 0, {
              size: 0.9 * aoeRad,
              palette: ['#090412', '#26104a', '#522296', '#8d48e6', '#b678ff', '#6ae696', '#e8ffef'],
              light: 0.4,
            });
            const detRes = hitMonstersInBox(
              player,
              act.targetWx,
              act.targetWz,
              84 * aoeRad,
              54 * aoeRad,
              26,
              {
                critChance: 0.18,
                knockback: 110,
                status: 'blighted',
                statusDuration: 4.0,
                element: 'physical',
                isAoe: true,
                isSpell: true,
                palette: PLAGUE_PAL,
                postureDmg: 22,
              },
              ctx
            );
            emitSfx(ctx, 'explosion', act.targetWx, player.combo || 0);
            ctx?.addShake?.(1.4, 0.16);
            if (detRes.hits > 0) ctx?.addHitstop?.(0.06);
          }
        };
      }
      const r = hitMonstersInBox(
        player,
        act.targetWx,
        act.targetWz,
        74 * aoeRad,
        48 * aoeRad,
        18,
        {
          critChance: 0.12,
          knockback: 35,
          status: 'cursed',
          statusDuration: 6.0,
          element: 'physical',
          isAoe: true,
          isSpell: true,
          palette: VOID_PAL,
          postureDmg: 14,
        },
        ctx
      );
      if (r.hits > 0) ctx?.addHitstop?.(0.045);
      ctx?.addShake?.(0.9, 0.12);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.elapsed)), 1, player.yaw), sa: -1.35 };
  }

  // ---- Necromancer Tier 5B Mastery: Orbiting Death Skulls
  if (act.id === 'orbiting-death-skulls') {
    if (!act.spawned && act.elapsed >= 0.16) {
      act.spawned = true;
      const { projectiles } = getCombatWorld(ctx);
      const zs = getZScale(ctx);

      for (let i = 0; i < 3; i++) {
        const baseA = (i / 3) * Math.PI * 2;
        let age = 0;
        const skullFx = createFx(skullBoltMod, { x: 0, y: 0, speed: 180, light: 0.36, seed: seed() });
        projectiles.push({
          owner: 'player',
          kind: 'orbit-skull',
          pierce: true,
          ignoreWalls: true,
          ignoreBounds: true,
          hitInterval: 0.55,
          hitCooldowns: new Map(),
          wx: player.wx + Math.cos(baseA) * 54,
          wz: player.wz + Math.sin(baseA) * 54 * zs,
          wy: 18,
          vx: -Math.sin(baseA) * 120,
          vz: Math.cos(baseA) * 120 * zs,
          radius: 13,
          traveled: 0,
          maxDist: 9999,
          fxList: [{ fx: skullFx }],
          customUpdate(dtStep) {
            age += dtStep;
            if (age >= 5.0) return 'expire';
            const th = baseA + age * 3.8;
            this.wx = player.wx + Math.cos(th) * 56;
            this.wz = player.wz + Math.sin(th) * 56 * zs;
            this.vx = -Math.sin(th) * 140;
            this.vz = Math.cos(th) * 140 * zs;
            return null;
          },
          onHit(target, c) {
            if (!target || target.hp <= 0) return;
            applyDamageToMonster(
              target,
              14,
              {
                player,
                fromWx: player.wx,
                fromWz: player.wz,
                knockback: 45,
                status: 'blighted',
                statusDuration: 3.5,
                isSpell: true,
                isAoe: true,
                palette: PLAGUE_PAL,
                postureDmg: 10,
              },
              c
            );
            if (target.hp > 0) applyStatusToMonster(target, 'cursed', 4.0, c);
            emitSfx(c, 'darkCast', this.wx, 0);
          },
        });
      }
      ctx?.addShake?.(1.0, 0.14);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.elapsed)), 1, player.yaw), sa: -1.4 };
  }

  // ---- Necromancer Skill 2: Plague Miasma (Ground Blight + Poison + Grasping Slow)
  if (act.id === 'plague-miasma') {
    if (!act.spawned && act.elapsed >= 0.2) {
      act.spawned = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const { worldFx, monsters } = getCombatWorld(ctx);
      const poolRad = Math.min(64, Math.round(62 * aoeRad));
      const pmFx = createFx(plagueMiasmaMod, {
        x: 0,
        y: 0,
        radius: poolRad,
        light: 0.36,
        seed: seed(),
      });
      const entry = { wx: act.targetWx, wz: act.targetWz, wy: 0, fx: pmFx };
      let age = 0;
      let pulseTimer = 0.05;
      const origU = pmFx.update.bind(pmFx);
      const origDone = pmFx.done ? pmFx.done.bind(pmFx) : () => false;
      pmFx.update = (dtStep) => {
        age += dtStep;
        origU(dtStep);
        pulseTimer -= dtStep;
        if (pulseTimer <= 0 && age < 2.65) {
          pulseTimer = 0.44;
          const rX = 78 * aoeRad;
          const rZ = 54 * aoeRad;
          const hitSet = new Set();
          for (const m of monsters) {
            if (!m || m.hp <= 0) continue;
            if (Math.abs(m.wx - entry.wx) <= rX + (m.radius || 10) && Math.abs(m.wz - entry.wz) <= rZ + 8) {
              m.graspingSlowTimer = Math.max(m.graspingSlowTimer || 0, 0.75);
              applyStatusToMonster(m, 'blighted', 3.5, ctx);
              hitSet.add(m.id);
            }
          }
          if (hitSet.size > 0) {
            hitMonstersInBox(
              player,
              entry.wx,
              entry.wz,
              rX,
              rZ,
              9,
              {
                critChance: 0.1,
                knockback: 12,
                isDot: true,
                status: 'poisoned',
                statusDuration: 3.5,
                isAoe: true,
                isSpell: true,
                palette: PLAGUE_PAL,
                silent: true,
              },
              ctx
            );
          }
        }
      };
      pmFx.done = () => age >= 2.75 || Boolean(origDone());
      worldFx.push(entry);
      emitSfx(ctx, 'slime', entry.wx, player.combo || 0);
      ctx?.addShake?.(0.9, 0.14);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.elapsed)), 1, player.yaw), sa: -1.1 };
  }

  // ---- Necromancer Skill 3 / Lich Form: Soul Harvest (Stack Detonation + Drain)
  if (act.id === 'soul-harvest' || act.id === 'lich-reaper-form') {
    act.actT += dt * 1.45;
    if (!act.fxSpawned && act.elapsed >= 0.08) {
      act.fxSpawned = true;
      const fxAngle = resolveActionAngle(act, player, ctx);
      const actor = buildActorFromPose(cleanPose(player.pose, 1, 0), player.paletteMap);
      const reapFx = createFx(scytheReapMod, {
        x: 0,
        y: 0,
        actor,
        flip: false,
        palette: ['#07040c', '#180a2e', '#381666', '#6c2cb8', '#b678ff', '#6ae696', '#d8fff2', '#ffffff'],
        light: 0.4,
        seed: seed(),
      });
      player.fxList.push({ fx: reapFx, rotate2d: true, angle: fxAngle, pivotY: -18 });
    }
    if (!act.reaped && act.elapsed >= 0.22) {
      act.reaped = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const stanceReach = player.weaponStance === 'scythe' ? 1.15 : 1.0;
      const cx = player.wx + (act.dirX || player.face) * 32 * stanceReach;
      const cz = player.wz + (act.dirZ || 0) * 22 * stanceReach;
      const rX = 72 * aoeRad * stanceReach;
      const rZ = 48 * aoeRad * stanceReach;
      const { monsters } = getCombatWorld(ctx);
      let hitsCount = 0;
      let anyCrit = false;
      for (const m of monsters) {
        if (!m || m.hp <= 0) continue;
        if (Math.abs(m.wx - cx) <= rX + (m.radius || 10) && Math.abs(m.wz - cz) <= rZ) {
          const stackBonus =
            (m.statusesMap?.blighted?.stacks || 0) +
            (m.statusesMap?.poisoned?.stacks || 0) +
            (m.statusesMap?.cursed ? 1 : 0);
          const dmg = (act.lichForm ? 48 : 36) + stackBonus * 10;
          const res = applyDamageToMonster(
            m,
            dmg,
            {
              player,
              fromWx: player.wx,
              fromWz: player.wz,
              critChance: act.lichForm ? 0.24 : 0.16,
              knockback: 115,
              element: 'physical',
              isAoe: true,
              isSpell: true,
              postureDmg: act.lichForm ? 34 : 24,
              palette: stackBonus > 0 ? PLAGUE_PAL : VOID_PAL,
            },
            ctx
          );
          if (res.hit) {
            hitsCount++;
            if (res.isCrit) anyCrit = true;
            if (stackBonus > 0 && m.hp > 0) {
              clearMonsterStatus(m, 'blighted');
              clearMonsterStatus(m, 'poisoned');
              spawnFloatingText(ctx, m.wx, m.wz, 28, `HARVEST x${stackBonus}`, true, '#6ae696');
            }
          }
        }
      }
      hitDestructiblesInBox(cx, cz, rX, rZ, 34, { player, fromWx: player.wx, fromWz: player.wz }, ctx);
      if (hitsCount > 0) {
        const healAmt = Math.min(28, hitsCount * 5);
        const soulGain = Math.min(24, hitsCount * 4);
        player.hp = Math.min(player.maxHp, player.hp + healAmt);
        player.resource = Math.min(player.maxResource, player.resource + soulGain);
        spawnFloatingText(ctx, player.wx, player.wz, 24, `+${healAmt} HP`, false, '#6ae696');
        emitSfx(ctx, 'soulDrain', player.wx, player.combo || 0);
        ctx?.addHitstop?.(anyCrit ? 0.1 : 0.065);
        ctx?.addShake?.(1.7, 0.18);
      }
      if (act.lichForm) {
        player.lichFormTimer = 6.0;
        spawnFloatingText(ctx, player.wx, player.wz, 34, 'LICH FORM!', true, '#b678ff');
      }
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(scytheReapMod.act.poses, Math.min(1.5, Math.max(-0.2, act.actT))), 1, player.yaw);
  }

  // ---- Necromancer Tier 10A Mastery: Void Black Hole
  if (act.id === 'void-black-hole') {
    if (!act.spawned && act.elapsed >= 0.2) {
      act.spawned = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const { worldFx, monsters } = getCombatWorld(ctx);
      const bhFx = createFx(blackHoleMod, { x: 0, y: 0, light: 0.38, seed: seed() });
      const entry = { wx: act.targetWx, wz: act.targetWz, wy: 0, fx: bhFx };
      let age = 0;
      let pulseTimer = 0.25;
      let collapsed = false;
      const origU = bhFx.update.bind(bhFx);
      bhFx.update = (dtStep) => {
        age += dtStep;
        origU(dtStep);
        for (const m of monsters) {
          if (!m || m.hp <= 0 || m.kind === 'dummy' || m.isBoss) continue;
          const dx = entry.wx - m.wx;
          const dz = entry.wz - m.wz;
          const dist = Math.hypot(dx, dz);
          if (dist > 14 && dist <= 155 * aoeRad) {
            m.wx += (dx / dist) * 66 * dtStep;
            m.wz += (dz / dist) * 48 * dtStep;
          }
        }
        pulseTimer -= dtStep;
        if (pulseTimer <= 0 && age < 1.8) {
          pulseTimer = 0.42;
          hitMonstersInBox(
            player,
            entry.wx,
            entry.wz,
            96 * aoeRad,
            64 * aoeRad,
            12,
            {
              knockback: 0,
              status: 'cursed',
              statusDuration: 5.0,
              isAoe: true,
              isSpell: true,
              palette: VOID_PAL,
              silent: true,
            },
            ctx
          );
        }
        if (!collapsed && age >= 1.85) {
          collapsed = true;
          spawnWorldFx(ctx, darkExplosionMod, entry.wx, entry.wz, 0, { size: 0.95, light: 0.4 });
          const r = hitMonstersInBox(
            player,
            entry.wx,
            entry.wz,
            106 * aoeRad,
            68 * aoeRad,
            52,
            {
              critChance: 0.24,
              knockback: 145,
              status: 'blighted',
              statusDuration: 4.0,
              isAoe: true,
              isSpell: true,
              postureDmg: 36,
              palette: PLAGUE_PAL,
            },
            ctx
          );
          if (r.hits > 0) {
            const healAmt = Math.min(30, r.hits * 6);
            player.hp = Math.min(player.maxHp, player.hp + healAmt);
            emitSfx(ctx, 'soulDrain', entry.wx, player.combo || 0);
            ctx?.addShake?.(2.0, 0.22);
          }
        }
      };
      bhFx.done = () => age >= 2.2;
      worldFx.push(entry);
      emitSfx(ctx, 'explosion', entry.wx, player.combo || 0);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.elapsed)), 1, player.yaw), sa: -1.45 };
  }

  // ---- Cleric Basic Attack: Radiant Bolt
  if (act.id === 'radiant-bolt') {
    if (!act.fired && act.elapsed >= 0.14) {
      act.fired = true;
      spawnMageProjectile(
        player,
        act.aim,
        {
          kind: 'radiant-bolt',
          mod: plasmaShotMod,
          modOpts: { palette: PAL.gold, size: 4.5, speed: 220, light: 0.36 },
          speed: 245,
          damage: 12,
          critChance: 0.12,
          knockback: 55,
          radius: 9,
          maxDist: 340,
          manaRefundOnHit: 6,
          resourceLabel: 'GRACE',
          status: 'searing',
          statusDuration: 5.5,
          isSpell: true,
          element: 'heavy',
          palette: PAL.gold,
          hitSfx: 'holyChime',
        },
        ctx
      );
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    const tPose = act.elapsed < 0.14 ? 0.35 : 0.85;
    return { ...cleanPose(poseAt(arrowShotMod.act.poses, tPose), 1, player.yaw), sa: -0.9 };
  }

  // ---- Cleric Skill 1: Holy Bow Solar Piercer (+ Twin / Constellation Masteries)
  if (act.id === 'solar-piercer') {
    const fxAngle = resolveActionAngle(act, player, ctx);
    const angles =
      act.variant === 'constellation'
        ? [fxAngle - 0.24, fxAngle, fxAngle + 0.24]
        : [fxAngle];

    if (!act.bowDrawn) {
      act.bowDrawn = true;
      for (const ang of angles) {
        const arrowFx = createFx(holyArrowMod, {
          x: 0,
          y: 0,
          flip: false,
          range: 220,
          light: 0.38,
          seed: seed(),
        });
        player.fxList.push({ fx: arrowFx, rotate2d: true, angle: ang, pivotY: -18 });
      }
    }
    if (act.variant === 'twin' && !act.bowTwoDrawn && act.elapsed >= 0.16) {
      act.bowTwoDrawn = true;
      const arrowFx2 = createFx(holyArrowMod, {
        x: 0,
        y: 0,
        flip: false,
        range: 220,
        light: 0.38,
        seed: seed(),
      });
      player.fxList.push({ fx: arrowFx2, rotate2d: true, angle: fxAngle, pivotY: -18 });
    }

    const sweepPiercerLine = (lineAngle, forceCrit = false) => {
      const zs = getZScale(ctx);
      const cos = Math.cos(lineAngle);
      const sin = Math.sin(lineAngle);
      const stanceMult = player.weaponStance === 'holy_bow' ? 1.15 : 1.0;
      const { monsters } = getCombatWorld(ctx);
      let lineHits = 0;
      let anyCrit = false;
      for (const m of monsters) {
        if (!m || m.hp <= 0) continue;
        const dx = m.wx - player.wx;
        const dy = (m.wz - player.wz) * zs;
        const along = dx * cos + dy * sin;
        const perp = Math.abs(-dx * sin + dy * cos);
        if (along >= -8 && along <= 240 && perp <= 24 + (m.radius || 10)) {
          const searingStacks = m.statusesMap?.searing?.stacks || 0;
          const baseDmg = Math.round(34 * stanceMult) + searingStacks * 12;
          const res = applyDamageToMonster(
            m,
            baseDmg,
            {
              player,
              fromWx: player.wx,
              fromWz: player.wz,
              critChance: forceCrit ? 1.0 : 0.16,
              forceCrit,
              knockback: 95,
              undeadMult: 1.35,
              element: 'heavy',
              isSpell: true,
              postureDmg: 22,
              palette: PAL.gold,
            },
            ctx
          );
          if (res.hit) {
            lineHits++;
            if (res.isCrit) anyCrit = true;
            if (searingStacks > 0) {
              clearMonsterStatus(m, 'searing');
              spawnFloatingText(ctx, m.wx, m.wz, 30, `SEARING x${searingStacks}!`, true, '#ffe468');
            }
          }
        }
      }
      for (const stepDist of [60, 125, 190]) {
        hitDestructiblesInBox(
          player.wx + cos * stepDist,
          player.wz + (sin * stepDist) / (zs || 0.72),
          24,
          18,
          34,
          { player, fromWx: player.wx, fromWz: player.wz },
          ctx
        );
      }
      emitSfx(ctx, 'solarPiercer', player.wx, player.combo || 0);
      ctx?.addShake?.(anyCrit ? 1.5 : 1.1, 0.16);
      if (lineHits > 0) ctx?.addHitstop?.(anyCrit ? 0.08 : 0.05);
    };

    if (!act.firedOne && act.elapsed >= 0.34) {
      act.firedOne = true;
      for (const ang of angles) sweepPiercerLine(ang, false);
    }
    if (act.variant === 'twin' && !act.firedTwo && act.elapsed >= 0.5) {
      act.firedTwo = true;
      sweepPiercerLine(fxAngle, true);
    }

    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    const bowT = act.elapsed < 0.34 ? 0.36 : 0.92;
    return { ...cleanPose(poseAt(arrowShotMod.act.poses, bowT), 1, player.yaw), sa: -0.92 };
  }

  // ---- Cleric Skill 2: Sanctuary Well (Healing Zone + Holy Burn AoE)
  if (act.id === 'sanctuary-well') {
    act.actT += dt * 1.4;
    if (!act.spawned && act.elapsed >= 0.16) {
      act.spawned = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const { worldFx } = getCombatWorld(ctx);
      const consFx = createFx(consecrationMod, { x: 0, y: 0, radius: 78, light: 0.36, seed: seed() });
      const entry = { wx: act.targetWx, wz: act.targetWz, wy: 0, fx: consFx };
      let age = 0;
      let pulseTimer = 0.08;
      let healAccum = 0;
      const origU = consFx.update.bind(consFx);
      const origDone = consFx.done ? consFx.done.bind(consFx) : () => false;
      consFx.update = (dtStep) => {
        age += dtStep;
        origU(dtStep);
        pulseTimer -= dtStep;
        if (pulseTimer <= 0 && age <= 2.95) {
          pulseTimer = 0.36;
          hitMonstersInBox(
            player,
            entry.wx,
            entry.wz,
            90 * aoeRad,
            58 * aoeRad,
            10,
            {
              critChance: 0.14,
              knockback: 0,
              element: 'heavy',
              isAoe: true,
              isSpell: true,
              allowUndeadBane: true,
              undeadMult: 1.35,
              postureDmg: 8,
              palette: PAL.gold,
              silent: true,
            },
            ctx
          );
        }
        if (player && player.hp > 0 && age <= 3.0) {
          const zs = getZScale(ctx);
          const d = Math.hypot(player.wx - entry.wx, (player.wz - entry.wz) / zs);
          if (d <= 92 * aoeRad + (player.radius || 10)) {
            const censerMult = player.weaponStance === 'censer' ? 1.2 : 1.0;
            const hRate = 13 * censerMult * dtStep;
            const missing = Math.max(0, player.maxHp - player.hp);
            player.hp = Math.min(player.maxHp, player.hp + hRate);
            healAccum += Math.min(missing, hRate);
            if (healAccum >= 4.0) {
              const shown = Math.round(healAccum);
              healAccum = 0;
              if (shown > 0) {
                spawnFloatingText(ctx, player.wx, player.wz, 22, `+${shown} HP`, false, '#74e87e');
              }
            }
          }
        }
      };
      consFx.done = () => age >= 3.0 || Boolean(origDone());
      worldFx.push(entry);
      ctx?.addShake?.(0.8, 0.12);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.2, act.actT)), 1, player.yaw);
  }

  // ---- Cleric Skill 3: Judgement of Dawn
  if (act.id === 'judgement-of-dawn') {
    act.actT += dt * 1.5;
    if (!act.smote && act.elapsed >= 0.34) {
      act.smote = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const smFx = spawnWorldFx(ctx, smiteMod, act.targetWx, act.targetWz, 0, {
        palette: PAL.gold,
        light: 0.42,
      });
      smFx?.update?.(0.42);

      const r = hitMonstersInBox(
        player,
        act.targetWx,
        act.targetWz,
        106 * aoeRad,
        68 * aoeRad,
        46,
        {
          critChance: 0.2,
          knockback: 165,
          status: 'stunned',
          statusDuration: 1.5,
          element: 'heavy',
          isAoe: true,
          isSpell: true,
          postureDmg: 42,
          undeadMult: 1.6,
          palette: PAL.gold,
        },
        ctx
      );
      const prevHp = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + 18);
      const healed = Math.max(0, Math.round(player.hp - prevHp));
      spawnFloatingText(ctx, player.wx, player.wz, 24, `+${healed || 18} HP`, true, '#74e87e');
      emitSfx(ctx, 'holySmite', act.targetWx, player.combo || 0);
      ctx?.addShake?.(2.0, 0.22);
      if (r.hits > 0) ctx?.addHitstop?.(0.1);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.8, act.actT)), 1, player.yaw);
  }

  // ---- Cleric Tier 10A Mastery: Choir of Resurrection
  if (act.id === 'choir-of-resurrection') {
    act.actT += dt * 1.5;
    if (!act.triggered && act.elapsed >= 0.3) {
      act.triggered = true;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const actorDesc = buildActorFromPose(player.pose, player.paletteMap);
      const resFx = spawnWorldFx(ctx, resurrectionMod, player.wx, player.wz + 2, 0, {
        actor: actorDesc,
        light: 0.38,
        seed: seed(),
      });
      if (resFx) {
        let resAge = 0;
        const origResU = resFx.update.bind(resFx);
        const origResD = resFx.done ? resFx.done.bind(resFx) : () => false;
        resFx.update = (dtStep) => {
          resAge += dtStep;
          origResU(dtStep);
        };
        resFx.done = () => resAge >= 1.5 || Boolean(origResD());
        resFx.update(1.1);
      }

      const prevHp = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + 45);
      const healed = Math.max(0, Math.round(player.hp - prevHp));
      spawnFloatingText(ctx, player.wx, player.wz, 28, `+${healed || 45} HP · MIRACLE!`, true, PAL.gold);

      for (const s of player.skills || []) {
        if (s.key === '3' || s.key === '4') s.cooldown = Number((s.cooldown * 0.5).toFixed(2));
      }

      const r = hitMonstersInBox(
        player,
        act.targetWx,
        act.targetWz,
        118 * aoeRad,
        74 * aoeRad,
        54,
        {
          critChance: 0.24,
          knockback: 185,
          status: 'stunned',
          statusDuration: 1.8,
          element: 'heavy',
          isAoe: true,
          isSpell: true,
          postureDmg: 48,
          undeadMult: 1.6,
          palette: PAL.gold,
        },
        ctx
      );
      emitSfx(ctx, 'holySmite', player.wx, player.combo || 0);
      ctx?.addShake?.(2.2, 0.22);
      if (r.hits > 0) ctx?.addHitstop?.(0.11);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.8, act.actT)), 1, player.yaw);
  }

  // ---- Cleric Tier 10B Mastery: Cathedral Halo Storm
  if (act.id === 'cathedral-halo-storm') {
    act.actT += dt * 1.45;
    const times = [0.16, 0.34, 0.52];
    while (act.pillarsDone < times.length && act.elapsed >= times[act.pillarsDone]) {
      const idx = act.pillarsDone;
      act.pillarsDone += 1;
      const aoeRad = player.mods?.aoeRadiusMult || 1;
      const pos = clampPosSafe(
        act.targetWx + (act.dirX || player.face) * (idx * 38),
        act.targetWz + (idx === 1 ? -16 : idx === 2 ? 16 : 0),
        20,
        ctx
      );
      const smFx = spawnWorldFx(ctx, smiteMod, pos.wx, pos.wz, 0, {
        palette: PAL.gold,
        light: 0.4,
        seed: seed(),
      });
      smFx?.update?.(0.42);
      const r = hitMonstersInBox(
        player,
        pos.wx,
        pos.wz,
        80 * aoeRad,
        52 * aoeRad,
        36,
        {
          critChance: 0.2,
          knockback: 130,
          status: 'stunned',
          statusDuration: 1.4,
          element: 'heavy',
          isAoe: true,
          isSpell: true,
          postureDmg: 32,
          undeadMult: 1.6,
          palette: PAL.gold,
        },
        ctx
      );
      emitSfx(ctx, 'holySmite', pos.wx, player.combo || 0);
      ctx?.addShake?.(1.6, 0.16);
      if (r.hits > 0) ctx?.addHitstop?.(0.06);
    }
    if (act.elapsed >= act.duration) {
      player.action = null;
      return null;
    }
    return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.8, act.actT)), 1, player.yaw);
  }

  player.action = null;
  return null;
}

function spawnMageProjectile(player, aim, cfg, ctx) {
  const { projectiles } = getCombatWorld(ctx);
  const aoeRad = player.mods?.aoeRadiusMult || 1;
  const isSpellProj = cfg.isSpell ?? (cfg.element === 'fire' || cfg.element === 'ice' || cfg.element === 'lightning');
  const dirX =
    Number.isFinite(aim?.dirX) && Number.isFinite(aim?.dirZ)
      ? aim.dirX
      : (() => {
          const dx = (aim?.wx ?? player.wx + player.face * 120) - player.wx;
          const dz = (aim?.wz ?? player.wz) - player.wz;
          const d = Math.hypot(dx, dz) || 1;
          return dx / d;
        })();
  const dirZ =
    Number.isFinite(aim?.dirX) && Number.isFinite(aim?.dirZ)
      ? aim.dirZ
      : (() => {
          const dx = (aim?.wx ?? player.wx + player.face * 120) - player.wx;
          const dz = (aim?.wz ?? player.wz) - player.wz;
          const d = Math.hypot(dx, dz) || 1;
          return dz / d;
        })();

  const startWx = player.wx + dirX * 14;
  const startWz = player.wz + dirZ * 10;

  const vx = dirX * cfg.speed;
  const vz = dirZ * cfg.speed;
  const { flip, angle } = makeProjectileAngle(vx, vz, getZScale(ctx));
  const fx = createFx(cfg.mod, {
    x: 0,
    y: 0,
    flip,
    angle,
    light: 0.38,
    seed: seed(),
    ...(cfg.modOpts || {}),
  });

  projectiles.push({
    owner: 'player',
    kind: cfg.kind,
    pierce: Boolean(cfg.pierce),
    wx: startWx,
    wz: startWz,
    wy: 22,
    vx,
    vz,
    radius: cfg.radius || 9,
    shadowRadius: 7,
    traveled: 0,
    maxDist: cfg.maxDist || 320,
    fxList: [{ fx }],
    onHit(target, c) {
      if (cfg.explosive) {
        spawnWorldFx(c, smallExplosionMod, this.wx, this.wz, 0, { size: 0.74 * aoeRad, light: 0.4 });
        const r = hitMonstersInBox(
          player,
          this.wx,
          this.wz,
          cfg.aoeRangeX || 58,
          cfg.aoeRangeZ || 38,
          cfg.damage,
          {
            critChance: cfg.critChance || 0.25,
            knockback: cfg.knockback || 130,
            status: cfg.status || null,
            statusDuration: cfg.statusDuration || 0,
            skin: 'char',
            palette: PAL.fire,
            element: cfg.element || 'fire',
            isAoe: true,
            isSpell: isSpellProj,
            postureDmg: 22,
          },
          c
        );
        if ((player.mods?.scorchedEarth || 0) > 0) {
          spawnScorchedPool(
            player,
            this.wx,
            this.wz,
            (cfg.aoeRangeX || 56) * aoeRad,
            player.mods.scorchedEarth,
            c
          );
        }
        emitSfx(c, 'explosion', this.wx, player.combo || 0);
        c?.addShake?.(1.7, 0.2);
        if (r.hits > 0) c?.addHitstop?.(0.085);
      } else if (target && (target.kind === 'barrel' || target.kind === 'crate' || target.kind === 'mimic')) {
        hitDestructiblesInBox(
          this.wx,
          this.wz,
          14,
          14,
          cfg.damage,
          { player, fromWx: player.wx, fromWz: player.wz },
          c
        );
        emitSfx(c, cfg.hitSfx || 'hit', this.wx, player.combo || 0);
      } else if (target) {
        const res = applyDamageToMonster(
          target,
          cfg.damage,
          {
            player,
            fromWx: this.wx - this.vx * 0.05,
            fromWz: this.wz - this.vz * 0.05,
            critChance: cfg.critChance ?? 0.12,
            knockback: cfg.knockback || 75,
            combo: (player.combo || 0) + 1,
            palette: cfg.palette || PAL.arcane,
            isSpell: isSpellProj,
            skipUpgradeScale: Boolean(cfg.skipUpgradeScale),
            noProc: Boolean(cfg.noProc),
            element: cfg.element || 'physical',
            status: cfg.status || null,
            statusDuration: cfg.statusDuration || 0,
            postureDmg: cfg.postureDmg ?? 9,
          },
          c
        );
        if (res.hit) {
          player.combo = (player.combo || 0) + 1;
          player.comboTimer = 3.2;
          if (cfg.kind === 'skull-bolt') {
            if (target.hp > 0) {
              applyStatusToMonster(target, 'cursed', 4.0, c);
              if ((target.graspingSlowTimer || 0) > 0) {
                applyDamageToMonster(
                  target,
                  6,
                  {
                    player,
                    fromWx: this.wx,
                    fromWz: this.wz,
                    knockback: 0,
                    critChance: 0,
                    noProc: true,
                    silent: true,
                    isSpell: true,
                    palette: PLAGUE_PAL,
                  },
                  c
                );
              }
            }
          }
          if (cfg.manaRefundOnHit) {
            const prevRes = player.resource;
            player.resource = Math.min(player.maxResource, player.resource + cfg.manaRefundOnHit);
            const gained = Math.round(player.resource - prevRes);
            if (gained > 0 && cfg.resourceLabel) {
              spawnFloatingText(
                c,
                player.wx,
                player.wz,
                22,
                `+${gained} ${cfg.resourceLabel}`,
                false,
                cfg.resourceLabel === 'GRACE' ? '#ffe468' : '#b678ff'
              );
            }
          }
          c?.addHitstop?.(res.isCrit ? 0.06 : 0.025);
          c?.addShake?.(res.isCrit ? 1.1 : 0.5, 0.1);
        }
      } else {
        // Hit a wall or pillar
        spawnWorldFx(c, hitSparkMod, this.wx, this.wz, 0, {
          height: 20,
          palette: cfg.palette || PAL.arcane,
        });
      }
    },
  });
}

/**
 * Resolve incoming hit while player is defending (Parry / Shield Block / Arcane Ward).
 * Returns `{ handled: boolean, damage: number, reflected?: boolean }`.
 */
export function resolvePlayerDefense(player, dmg, fromWx, fromWz, attacker, ctx, incomingProj = null) {
  if (!player.defending) return { handled: false, damage: dmg, reflected: false };
  const mods = player.mods || {};
  const hasMirror = (mods.mirrorAegis || 0) > 0;

  // Knight (0.28s) & Paladin (0.30s) timed parry window
  if ((player.id === 'knight' || player.id === 'paladin') && player.parryWindow > 0) {
    player.parryWindow = 0;
    player.lastAttackAge = 0;
    player.invulnTimer = Math.max(player.invulnTimer, 0.48);
    player.resource = Math.min(player.maxResource, player.resource + 25);

    const parryFx = createFx(parryMod, { x: 0, y: 0, height: 28, light: 0.38, seed: seed() });
    player.fxList.push({ fx: parryFx });
    spawnParryRadiantBurst(player);

    let reflectedProj = false;
    if (incomingProj) {
      reflectedProj = reflectProjectile(incomingProj, player, ctx, false);
    }

    spawnFloatingText(ctx, player.wx, player.wz, 10, reflectedProj ? 'REFLECT!' : 'PARRY!', true, PAL.gold);
    emitSfx(ctx, reflectedProj ? 'ricochet' : 'parry', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.11);
    ctx?.addShake?.(1.6, 0.18);
    ctx?.showBanner?.(reflectedProj ? 'REFLECT!' : 'PARRY!', 700);

    // Counter-stun & posture break nearby attacker
    if (attacker && attacker.hp > 0) {
      const dist = Math.hypot(attacker.wx - player.wx, attacker.wz - player.wz);
      if (dist <= 110) {
        applyDamageToMonster(
          attacker,
          hasMirror ? 28 : player.id === 'paladin' ? 24 : 18,
          {
            player,
            fromWx: player.wx,
            fromWz: player.wz,
            forceCrit: true,
            knockback: 145,
            status: 'stunned',
            statusDuration: 2.2,
            postureDmg: 52,
            element: 'heavy',
            palette: PAL.gold,
            silent: true,
          },
          ctx
        );
      }
    }

    if (player.id === 'paladin') {
      triggerPaladinParryBonus(player, ctx, false);
    } else if (hasMirror) {
      hitMonstersInBox(
        player,
        player.wx,
        player.wz,
        82,
        52,
        24 * mods.mirrorAegis,
        {
          forceCrit: true,
          knockback: 175,
          postureDmg: 38,
          status: 'stunned',
          statusDuration: 1.5,
          isAoe: true,
          palette: PAL.gold,
        },
        ctx
      );
    }
    return { handled: true, damage: 0, reflected: reflectedProj };
  }

  // Cleric Seraphic Ward / Mirror Aegis projectile reflection
  if ((player.id === 'cleric' || (player.id === 'mage' && hasMirror)) && incomingProj) {
    const reflected = reflectProjectile(incomingProj, player, ctx, true);
    if (reflected) {
      emitSfx(ctx, 'parry', player.wx, player.combo || 0);
      ctx?.addHitstop?.(0.08);
      ctx?.addShake?.(1.3, 0.14);
      if (hasMirror) {
        hitMonstersInBox(
          player,
          player.wx,
          player.wz,
          74,
          48,
          18 * mods.mirrorAegis,
          {
            forceCrit: true,
            knockback: 155,
            postureDmg: 28,
            isAoe: true,
            isSpell: true,
            palette: player.id === 'cleric' ? PAL.gold : PAL.arcane,
          },
          ctx
        );
      }
      return { handled: true, damage: 0, reflected: true };
    }
  }

  // Cleric Seraphic Ward (75% Holy mitigation)
  if (player.id === 'cleric') {
    const graceCost = 4;
    const hasGrace = player.resource >= graceCost;
    if (hasGrace) player.resource -= graceCost;
    const finalDmg = Math.max(1, Math.round(dmg * (hasGrace ? 0.25 : 0.45)));

    spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 1, 0, {
      height: 22,
      palette: PAL.gold,
    });
    emitSfx(ctx, 'block', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.035);
    ctx?.addShake?.(0.65, 0.1);
    spawnFloatingText(ctx, player.wx, player.wz, 6, `-${finalDmg}`, false, PAL.gold);
    return { handled: true, damage: finalDmg, reflected: false };
  }

  // Necromancer Soul Ward (65% Spectral mitigation + curses melee attackers)
  if (player.id === 'necromancer') {
    const soulCost = 4;
    const hasSoul = player.resource >= soulCost;
    if (hasSoul) player.resource -= soulCost;
    const finalDmg = Math.max(1, Math.round(dmg * (hasSoul ? 0.35 : 0.55)));
    if (attacker && attacker.hp > 0) {
      applyStatusToMonster(attacker, 'cursed', 4.0, ctx);
      applyStatusToMonster(attacker, 'blighted', 3.5, ctx);
    }

    spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 1, 0, {
      height: 22,
      palette: VOID_PAL,
    });
    emitSfx(ctx, 'block', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.035);
    ctx?.addShake?.(0.65, 0.1);
    spawnFloatingText(ctx, player.wx, player.wz, 6, `-${finalDmg}`, false, '#b678ff');
    return { handled: true, damage: finalDmg, reflected: false };
  }

  // Knight & Paladin Shield Block (Paladin Sacred Aegis = 80% mitigation)
  if (player.id === 'knight' || player.id === 'paladin') {
    const faceToHit = (fromWx - player.wx) * player.face;
    const frontal = faceToHit >= -16;
    const resCost = player.id === 'paladin' ? 5 : 8;
    const hasRes = player.resource >= resCost;
    if (hasRes) player.resource -= resCost;

    const mult =
      player.id === 'paladin'
        ? hasRes
          ? 0.2
          : 0.38
        : frontal
        ? hasRes
          ? 0.22
          : 0.45
        : 0.65;
    const finalDmg = Math.max(1, Math.round(dmg * mult));

    const blockFx = createFx(shieldBlockMod, {
      x: 0,
      y: 0,
      flip: fromWx < player.wx,
      light: 0.38,
      seed: seed(),
    });
    player.fxList.push({ fx: blockFx });

    emitSfx(ctx, 'block', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.045);
    ctx?.addShake?.(0.8, 0.12);
    spawnFloatingText(
      ctx,
      player.wx,
      player.wz,
      6,
      `-${finalDmg}`,
      false,
      player.id === 'paladin' ? PAL.gold : PAL.ice
    );
    return { handled: true, damage: finalDmg, reflected: false };
  }

  // Ranger Shadow Evasion (65% damage mitigation)
  if (player.id === 'ranger') {
    const focusCost = 3;
    const hasFocus = player.resource >= focusCost;
    if (hasFocus) player.resource -= focusCost;
    const finalDmg = Math.max(1, Math.round(dmg * (hasFocus ? 0.35 : 0.5)));

    spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 1, 0, {
      height: 20,
      palette: PAL.poison,
    });
    emitSfx(ctx, 'block', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.03);
    ctx?.addShake?.(0.55, 0.1);
    spawnFloatingText(ctx, player.wx, player.wz, 6, `-${finalDmg}`, false, PAL.poison);
    return { handled: true, damage: finalDmg, reflected: false };
  }

  // Mage Arcane Ward
  const manaCost = 4;
  const hasMana = player.resource >= manaCost;
  if (hasMana) player.resource -= manaCost;
  const finalDmg = Math.max(1, Math.round(dmg * (hasMana ? 0.28 : 0.55)));

  spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 1, 0, {
    height: 22,
    palette: PAL.arcane,
  });
  emitSfx(ctx, 'block', player.wx, player.combo || 0);
  ctx?.addHitstop?.(0.035);
  ctx?.addShake?.(0.7, 0.1);
  spawnFloatingText(ctx, player.wx, player.wz, 6, `-${finalDmg}`, false, PAL.arcane);
  return { handled: true, damage: finalDmg, reflected: false };
}

/**
 * Intercept an enemy projectile colliding with the player (supports Parry/Ward Reflect).
 */
export function resolveIncomingProjectileOnPlayer(pr, player, ctx) {
  if (!player || player.hp <= 0 || player.invulnTimer > 0) return { consumed: false, reflected: false };
  if (player.defending) {
    const defRes = resolvePlayerDefense(player, pr.damage || 15, pr.wx, pr.wz, null, ctx, pr);
    if (defRes.reflected) {
      return { consumed: false, reflected: true };
    }
    if (defRes.handled) {
      if (defRes.damage > 0) {
        player.hp = Math.max(0, player.hp - defRes.damage);
        const dir = player.wx >= pr.wx ? 1 : -1;
        player.vx += dir * 65;
        player.invulnTimer = 0.25;
      }
      return { consumed: true, reflected: false };
    }
  }
  const hit = player.takeDamage(pr.damage || 15, pr.wx, pr.wz, ctx);
  return { consumed: hit, reflected: false };
}

export const DEFENSE_POSES = {
  knight: {
    ...READY,
    crouch: 5,
    lean: 2,
    fx: 7,
    fy: -22,
    bx: 13,
    by: -24,
    armsFront: true,
    sa: -1.15,
    ffx: 8,
    fbx: -8,
  },
  mage: {
    turn: 0.9,
    crouch: 3,
    lean: 1,
    fx: -8,
    fy: -34,
    bx: 9,
    by: -34,
    ffx: -4,
    fbx: 5,
  },
  ranger: {
    ...READY,
    crouch: 6,
    lean: -2.2,
    fx: 8,
    fy: -23,
    bx: -6,
    by: -17,
    ffx: 7,
    fbx: -8,
    sa: -0.58,
  },
  paladin: {
    ...READY,
    crouch: 5,
    lean: 2,
    fx: 8,
    fy: -23,
    bx: 14,
    by: -24,
    armsFront: true,
    sa: -1.1,
    ffx: 8,
    fbx: -8,
  },
  necromancer: {
    turn: 0.9,
    crouch: 3.5,
    lean: 1.5,
    fx: -8,
    fy: -33,
    bx: 9,
    by: -33,
    ffx: -4,
    fbx: 5,
  },
  cleric: {
    turn: 1.0,
    crouch: 3,
    lean: 1,
    fx: -4,
    fy: -28,
    bx: 6,
    by: -28,
    armsFront: true,
    hy: 1,
    ffx: -4,
    fbx: 5,
  },
};

export const HURT_POSE_TRACK = hitFlashMod.act.poses;
export { STAND, READY };
