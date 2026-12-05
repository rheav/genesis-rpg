import {
  createFrame,
  clearFrame,
  composite,
  posed,
  skeleton,
  poseAt,
  FONTS,
  textWidth,
  Target,
  STAND,
  READY,
  SKINS,
  DUMMY_PAL,
  hex,
  mix,
  clamp,
} from '../vendor/pixelfx/src/core/index.js';
import { createFx } from '../vendor/pixelfx/src/core/fx.js';

import * as consecrationMod from '../vendor/pixelfx/src/fx/holy/consecration.js';
import * as divineShieldMod from '../vendor/pixelfx/src/fx/holy/divine-shield.js';
import * as featherBurstMod from '../vendor/pixelfx/src/fx/holy/feather-burst.js';
import * as haloMod from '../vendor/pixelfx/src/fx/holy/halo.js';
import * as healAoeMod from '../vendor/pixelfx/src/fx/holy/heal-aoe.js';
import * as healMod from '../vendor/pixelfx/src/fx/holy/heal.js';
import * as holyArrowMod from '../vendor/pixelfx/src/fx/holy/holy-arrow.js';
import * as holyPillarMod from '../vendor/pixelfx/src/fx/holy/holy-pillar.js';
import * as resurrectionMod from '../vendor/pixelfx/src/fx/holy/resurrection.js';
import * as smiteMod from '../vendor/pixelfx/src/fx/holy/smite.js';
import * as sunburstMod from '../vendor/pixelfx/src/fx/holy/sunburst.js';
import * as blessingMod from '../vendor/pixelfx/src/fx/holy/blessing.js';

import * as blackHoleMod from '../vendor/pixelfx/src/fx/shadow/black-hole.js';
import * as curseMod from '../vendor/pixelfx/src/fx/shadow/curse.js';
import * as darkExplosionMod from '../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import * as eclipseMod from '../vendor/pixelfx/src/fx/shadow/eclipse.js';
import * as graspingHandsMod from '../vendor/pixelfx/src/fx/shadow/grasping-hands.js';
import * as hexSigilMod from '../vendor/pixelfx/src/fx/shadow/hex-sigil.js';
import * as necroSkullsMod from '../vendor/pixelfx/src/fx/shadow/necro-skulls.js';
import * as plagueMiasmaMod from '../vendor/pixelfx/src/fx/shadow/plague-miasma.js';
import * as soulDrainMod from '../vendor/pixelfx/src/fx/shadow/soul-drain.js';
import * as skullBoltMod from '../vendor/pixelfx/src/fx/shadow/skull-bolt.js';

import * as scytheReapMod from '../vendor/pixelfx/src/fx/melee/scythe-reap.js';
import * as blinkOutMod from '../vendor/pixelfx/src/fx/arcane/blink-out.js';
import * as blinkInMod from '../vendor/pixelfx/src/fx/arcane/blink-in.js';
import * as runeCircleMod from '../vendor/pixelfx/src/fx/arcane/rune-circle.js';
import * as hitSparkMod from '../vendor/pixelfx/src/fx/impacts/hit-spark.js';
import * as birdMod from '../vendor/pixelfx/src/fx/critters/bird.js';
import * as batMod from '../vendor/pixelfx/src/fx/critters/bat.js';
import * as cursedStatusMod from '../vendor/pixelfx/src/fx/status/cursed.js';

export const YAW_STEPS = 24;
export const YAW_STEP = (Math.PI * 2) / YAW_STEPS;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const SYMBOL_UINT32 = Object.fromEntries(
  Object.entries(DUMMY_PAL).map(([k, v]) => [k, hex(v) >>> 0])
);

export const HERO_PALETTES = {
  necromancer: {
    A: '#d4d0c2',
    B: '#2a1d3a',
    C: '#1c1229',
    D: '#10091a',
    E: '#42a878',
    F: '#1e5c44',
    G: '#8f83ab',
    J: '#130b1f',
  },
  cleric: {
    A: '#f2c8a4',
    B: '#f4f0e4',
    C: '#dad2bf',
    D: '#a69c88',
    E: '#ffd65c',
    F: '#b88322',
    G: '#3b82d6',
    J: '#1d4587',
  },
  skeleton: {
    A: '#d6d4c8',
    B: '#9e9c92',
    C: '#6b6a64',
    D: '#3e3d3a',
    E: '#e05040',
    F: '#8f241c',
    G: '#b0b8c4',
    J: '#262422',
  },
  cultist: {
    A: '#c4b8b0',
    B: '#522238',
    C: '#351424',
    D: '#1d0a14',
    E: '#f05a30',
    F: '#992818',
    G: '#78687a',
    J: '#1b0d18',
  },
};

const GEAR = {
  ink: hex('#0b0912') >>> 0,
  obsidianHi: hex('#4f366e') >>> 0,
  obsidianMid: hex('#2e1c47') >>> 0,
  obsidianDark: hex('#1a0e2b') >>> 0,
  obsidianDeep: hex('#0f071a') >>> 0,
  blightBright: hex('#9efcd0') >>> 0,
  blightCore: hex('#4ee69e') >>> 0,
  blightDark: hex('#1d6e4c') >>> 0,
  soulViolet: hex('#c78cff') >>> 0,
  boneHi: hex('#f5edd6') >>> 0,
  boneMid: hex('#c8bca0') >>> 0,
  boneDark: hex('#7a6f5a') >>> 0,
  necroCyan: hex('#8affef') >>> 0,

  ivoryHi: hex('#fffdf5') >>> 0,
  ivoryMid: hex('#ece4cf') >>> 0,
  ivoryDark: hex('#b5ab94') >>> 0,
  goldHi: hex('#fff7c8') >>> 0,
  goldMid: hex('#ffd65c') >>> 0,
  goldDark: hex('#b57c1c') >>> 0,
  azureHi: hex('#78ccff') >>> 0,
  azureMid: hex('#3b82d6') >>> 0,
  azureDark: hex('#1b4585') >>> 0,
  holyWhite: hex('#ffffff') >>> 0,
  bowString: hex('#e8fbff') >>> 0,

  steelHi: hex('#ffffff') >>> 0,
  steelMid: hex('#a4afc6') >>> 0,
  steelDark: hex('#566078') >>> 0,
  rust: hex('#7c2c24') >>> 0,
  plumeHi: hex('#ff595e') >>> 0,
  cowlHi: hex('#8a2232') >>> 0,
  cowlMid: hex('#561522') >>> 0,
  cowlDark: hex('#2b111c') >>> 0,
  emberHi: hex('#fff09a') >>> 0,
  emberMid: hex('#ff7b24') >>> 0,
  emberDark: hex('#c4281c') >>> 0,
};

const RARITY_VISUALS = {
  common: { trim: 0, edge: 0, glow: 0, auraCount: 0 },
  rare: {
    trim: hex('#5cb8ff') >>> 0,
    edge: hex('#b8e6ff') >>> 0,
    glow: hex('#3b94f5') & 0xffffff,
    auraCount: 2,
  },
  epic: {
    trim: hex('#c96bff') >>> 0,
    edge: hex('#f2c8ff') >>> 0,
    glow: hex('#a842eb') & 0xffffff,
    auraCount: 3,
  },
  legendary: {
    trim: hex('#ffb830') >>> 0,
    edge: hex('#fff6b0') >>> 0,
    glow: hex('#ff9c1a') & 0xffffff,
    auraCount: 4,
  },
};

const TEXT_OUTLINE = hex('#080710') >>> 0;
const TEXT_WHITE = hex('#f4f7ff') >>> 0;
const TEXT_GOLD = hex('#ffe468') >>> 0;
const OUTLINE_OFFSETS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [1, 1],
];

const PAL_CACHE = new WeakMap();

function toUint32(v) {
  if (typeof v === 'number') return v >>> 0;
  if (typeof v === 'string') return hex(v) >>> 0;
  return 0;
}

function normalizePaletteMap(paletteMap) {
  if (!paletteMap) return null;
  let norm = PAL_CACHE.get(paletteMap);
  if (norm) return norm;
  norm = new Map();
  for (const [k, v] of Object.entries(paletteMap)) {
    const ku = SYMBOL_UINT32[k] ?? (k.startsWith('#') ? hex(k) >>> 0 : 0);
    const vu = toUint32(v);
    if (ku && vu) norm.set(ku, vu);
  }
  PAL_CACHE.set(paletteMap, norm);
  return norm;
}

/** Snap an angle in radians to the 24 discrete 15-degree directions in (-PI, PI]. */
export function snapYaw(rad) {
  let a = Math.round((Number.isFinite(rad) ? rad : 0) / YAW_STEP) * YAW_STEP;
  a = ((a + Math.PI) % (Math.PI * 2) + (Math.PI * 2)) % (Math.PI * 2) - Math.PI;
  if (a <= -Math.PI + 1e-6) a = Math.PI;
  return Number(a.toFixed(6));
}

function resolveAim3D(whole) {
  const fwdX = Math.cos(whole);
  const fwdZ = Math.sin(whole);
  const rightX = -fwdZ;
  const rightZ = fwdX;
  const faceSign = fwdX >= -0.05 ? 1 : -1;
  return { whole, fwdX, fwdZ, rightX, rightZ, faceSign };
}

function putPixel(frame, px, py, color, alpha = 1, skinInfo = null, clearLight = false) {
  if (!color || alpha <= 0) return;
  if (px < 0 || py < 0 || px >= frame.w || py >= frame.h) return;
  if (alpha < 1 && alpha <= BAYER[((py & 3) << 2) | (px & 3)]) return;
  const idx = py * frame.w + px;
  frame.color[idx] = skinInfo ? (mix(color, skinInfo.col, skinInfo.w) >>> 0) : color;
  if (clearLight) frame.light[idx] = 0;
}

function addLightPixel(frame, px, py, color, k) {
  if (k <= 0.004 || px < 0 || py < 0 || px >= frame.w || py >= frame.h) return;
  const idx = py * frame.w + px;
  const d = frame.light[idx];
  const r = Math.min(255, ((d & 255) + (color & 255) * k) | 0);
  const g = Math.min(255, (((d >>> 8) & 255) + ((color >>> 8) & 255) * k) | 0);
  const b = Math.min(255, (((d >>> 16) & 255) + ((color >>> 16) & 255) * k) | 0);
  frame.light[idx] = (255 << 24) | (b << 16) | (g << 8) | r;
}

function addGlow(frame, cx, cy, r, color, k) {
  if (r < 1 || k <= 0.004) return;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(frame.w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(frame.h - 1, Math.ceil(cy + r));
  for (let sy = y0; sy <= y1; sy++) {
    const dy = (sy + 0.5 - cy) / r;
    for (let sx = x0; sx <= x1; sx++) {
      const dx = (sx + 0.5 - cx) / r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= 1) continue;
      const f = 1 - Math.sqrt(d2);
      addLightPixel(frame, sx, sy, color, f * f * k);
    }
  }
}

function setGear(map, lx, ly, c) {
  const x = Math.round(lx);
  const y = Math.round(ly);
  if (x < -1000 || x > 1000 || y < -1000 || y > 1000) return;
  map.set((y + 1024) * 2048 + (x + 1024), c);
}

function commitGearPixels(frame, pxMap, sx, sy, alpha, skinInfo) {
  const outline = new Set();
  for (const [key] of pxMap) {
    const x = ((key % 2048) + 2048) % 2048 - 1024;
    const y = Math.floor((key - (x + 1024)) / 2048) - 1024;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nk = (y + dy + 1024) * 2048 + (x + dx + 1024);
      if (!pxMap.has(nk)) outline.add(nk);
    }
  }
  for (const nk of outline) {
    const x = ((nk % 2048) + 2048) % 2048 - 1024;
    const y = Math.floor((nk - (x + 1024)) / 2048) - 1024;
    putPixel(frame, sx + x, sy + y, GEAR.ink, alpha, skinInfo, true);
  }
  for (const [key, c] of pxMap) {
    const x = ((key % 2048) + 2048) % 2048 - 1024;
    const y = Math.floor((key - (x + 1024)) / 2048) - 1024;
    putPixel(frame, sx + x, sy + y, c, alpha, skinInfo, true);
  }
}

function tintCol(base, tint, w = 0.55) {
  return tint ? mix(base, tint, w) >>> 0 : base;
}

function computeWeaponDir(pose, aim3d, defaultSa) {
  const sa = pose.sa ?? defaultSa;
  const wl = Math.max(0.4, pose.wl ?? 1);
  const ax = Math.cos(sa) * wl;
  const ay = -Math.sin(sa) * wl;
  const az = Math.sqrt(Math.max(0, 1 - wl * wl)) * (pose.wz ?? 1);
  const wx = ax * aim3d.fwdX - az * aim3d.fwdZ;
  const wz = ax * aim3d.fwdZ + az * aim3d.fwdX;
  const screenDx = wx + aim3d.rightX * (1 - Math.abs(aim3d.fwdX)) * 0.25;
  const screenDy = -ay + wz * 0.48;
  const rawLen = Math.hypot(screenDx, screenDy) || 1;
  const dx = screenDx / rawLen;
  const dy = screenDy / rawLen;
  const sx = -dy * aim3d.faceSign;
  const sy = dx * aim3d.faceSign;
  return { dx, dy, sx, sy, lenScale: clamp(Math.max(0.58, rawLen), 0.58, 1.05) };
}

function drawShroudCloak(map, joints, aim3d, hiCol, midCol, darkCol, rimCol, ragged = false) {
  const nx = joints.neck[0];
  const ny = joints.neck[1];
  const wy = joints.waist[1];
  const az = Math.abs(aim3d.fwdZ);
  const cx = nx - aim3d.fwdX * (3.2 + (1 - az) * 1.1);
  const baseHalf = 1.6 + az * 3.4;
  for (let dy = -2; dy <= 15; dy++) {
    const py = ny + dy;
    if (py > wy + 13) break;
    const hw = Math.max(1, Math.round(baseHalf + dy * (0.14 + az * 0.08)));
    for (let dx = -hw; dx <= hw; dx++) {
      if (ragged && dy >= 13 && (Math.abs(dx) & 1) === 1 && dy === 15) continue;
      const isEdge = Math.abs(dx) === hw || dy >= 14;
      const fold = az > 0.45 && Math.abs(dx) === Math.round(hw * 0.48);
      let c = midCol;
      if (isEdge) c = dy >= 13 && rimCol ? rimCol : darkCol;
      else if (fold) c = darkCol;
      else if (dy <= 1 && Math.abs(dx) <= 2) c = hiCol;
      setGear(map, cx + dx, py, c);
    }
  }
}

function drawBoneRibPauldron(map, sh, aim3d, rar) {
  if (!sh) return;
  const sideDir = Math.sign(sh[0] - aim3d.fwdX * 0.2) || aim3d.faceSign;
  const ribHi = tintCol(GEAR.boneHi, rar.edge, 0.35);
  const ribMid = tintCol(GEAR.boneMid, rar.trim, 0.3);
  const ribDark = GEAR.boneDark;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      setGear(map, sh[0] + dx, sh[1] + dy, dy === -1 ? ribHi : dx === 1 ? ribDark : ribMid);
    }
  }
  // Curved upturned beast-rib spike
  setGear(map, sh[0] + sideDir * 2, sh[1] - 1, ribMid);
  setGear(map, sh[0] + sideDir * 2, sh[1] - 2, ribHi);
  setGear(map, sh[0] + sideDir * 1, sh[1] - 2, ribDark);
}

function drawGoldPauldron(map, sh, aim3d, rar) {
  if (!sh) return;
  const goldHi = tintCol(GEAR.goldHi, rar.edge, 0.35);
  const goldMid = tintCol(GEAR.goldMid, rar.trim, 0.35);
  const azMid = tintCol(GEAR.azureMid, rar.trim, 0.3);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const c = dy === -1 ? goldHi : dy === 1 ? azMid : dx * aim3d.faceSign > 0 ? GEAR.goldDark : goldMid;
      setGear(map, sh[0] + dx, sh[1] + dy, c);
    }
  }
}

function drawPhylacterySkull(frame, map, handPos, clock, sx, sy, isBack, rar) {
  const bob = Math.sin(clock * 4.2) * 1.4;
  const ox = handPos[0];
  const oy = handPos[1] - 4 + bob;
  const eyeCol = rar.trim ? tintCol(GEAR.blightBright, rar.edge, 0.45) : GEAR.blightBright;
  for (let dy = -2; dy <= 1; dy++) {
    const hw = dy === 1 ? 1 : 2;
    for (let dx = -hw; dx <= hw; dx++) {
      const c = dy < 0 && dx <= 0 ? GEAR.boneHi : dy === 1 ? GEAR.boneDark : GEAR.boneMid;
      setGear(map, ox + dx, oy + dy, c);
    }
  }
  setGear(map, ox - 1, oy, GEAR.obsidianDeep);
  setGear(map, ox + 1, oy, GEAR.obsidianDeep);
  setGear(map, ox, oy, eyeCol);
  if (!isBack) {
    addGlow(frame, sx + ox, sy + oy, 9, rar.glow || (GEAR.blightCore & 0xffffff), 0.46);
  }
}

function drawClericHalo(frame, joints, sx, sy, aim3d, alpha, skinInfo, clock, rar) {
  const cx = joints.head[0] - aim3d.fwdX * 0.6;
  const cy = joints.head[1] - 2.6;
  const isNorth = aim3d.fwdZ < -0.25;
  const spin = clock * 0.6;
  const goldHi = tintCol(GEAR.goldHi, rar.edge, 0.4);
  const goldMid = tintCol(GEAR.goldMid, rar.trim, 0.45);
  const azNode = tintCol(GEAR.azureHi, rar.edge, 0.4);

  addGlow(frame, sx + cx, sy + cy, 15, rar.glow || (GEAR.goldMid & 0xffffff), isNorth ? 0.24 : 0.34);

  // Stained-glass hexagonal geometric outer halo
  for (let k = 0; k < 6; k++) {
    const a0 = spin + (k * Math.PI) / 3;
    const a1 = spin + ((k + 1) * Math.PI) / 3;
    const x0 = Math.cos(a0) * 7.4;
    const y0 = Math.sin(a0) * 7.4;
    const x1 = Math.cos(a1) * 7.4;
    const y1 = Math.sin(a1) * 7.4;
    for (let s = 0; s <= 5; s++) {
      const u = s / 5;
      const rx = x0 + (x1 - x0) * u;
      const ry = y0 + (y1 - y0) * u;
      if (isNorth && ry > 1.2) continue;
      const px = Math.round(sx + cx + rx);
      const py = Math.round(sy + cy + ry);
      const isCorner = s === 0 || s === 5;
      const col = isCorner ? ((k & 1) === 0 ? azNode : goldHi) : goldMid;
      putPixel(frame, px, py, col, alpha, skinInfo, false);
      addLightPixel(frame, px, py, col & 0xffffff, isNorth ? 0.24 : 0.35);
    }
  }
}

function drawHolyGreatbow(frame, map, handPos, aim3d, isBack, sx, sy, clock, rar) {
  const ax = aim3d.fwdX;
  const ay = aim3d.fwdZ * 0.72;
  const alen = Math.hypot(ax, ay) || 1;
  const ux = ax / alen;
  const uy = ay / alen;
  const px = -uy;
  const py = ux;

  const hx = handPos[0] + ux * 2.5;
  const hy = handPos[1] - 3 + uy * 2.5;
  const limbSpan = 8.4 - Math.abs(aim3d.fwdZ) * 1.5;
  const curveScale = 1 - Math.abs(aim3d.fwdZ) * 0.26;
  const goldPrism = tintCol(GEAR.goldHi, rar.edge, 0.35);
  const goldBody = tintCol(GEAR.goldMid, rar.trim, 0.35);
  const cyanCore = GEAR.azureHi;

  for (let s = -limbSpan; s <= limbSpan; s += 0.45) {
    const u = Math.abs(s) / limbSpan;
    const curve = (1 - u * u) * 5.2 * curveScale;
    const bx = hx + ux * curve + px * s;
    const by = hy + uy * curve + py * s;
    const c = u < 0.22 ? cyanCore : u > 0.8 ? goldPrism : goldBody;
    setGear(map, bx, by, c);
    setGear(map, bx + ux * 0.8, by + uy * 0.8, u > 0.6 ? goldBody : goldPrism);
  }
  const strPull = 1.6 + 0.6 * Math.sin(clock * 4);
  for (let s = -limbSpan + 0.8; s <= limbSpan - 0.8; s += 0.45) {
    const drawBack = (1 - Math.abs(s) / limbSpan) * strPull;
    setGear(map, hx - ux * (0.9 + drawBack) + px * s, hy - uy * (0.9 + drawBack) + py * s, GEAR.bowString);
  }
  // Nocked luminous Solar Arrow
  for (let t = -2; t <= 8; t += 0.55) {
    setGear(map, hx + ux * t, hy + uy * t, t >= 6 ? GEAR.holyWhite : t < 0 ? cyanCore : goldPrism);
  }
  if (!isBack) {
    addGlow(frame, sx + hx + ux * 5, sy + hy + uy * 5, 13, rar.glow || (GEAR.goldMid & 0xffffff), 0.44);
    addGlow(frame, sx + hx + ux * 7, sy + hy + uy * 7, 7, GEAR.azureHi & 0xffffff, 0.32);
  }
}

function drawSacredChaliceOrTome(frame, map, handPos, aim3d, isBack, sx, sy, rar) {
  const cx = handPos[0] + aim3d.fwdX * 0.8;
  const cy = handPos[1];
  const goldHi = tintCol(GEAR.goldHi, rar.edge, 0.4);
  const goldMid = tintCol(GEAR.goldMid, rar.trim, 0.4);
  setGear(map, cx - 1, cy - 2, goldHi);
  setGear(map, cx, cy - 2, GEAR.azureHi);
  setGear(map, cx + 1, cy - 2, goldMid);
  setGear(map, cx, cy - 1, goldMid);
  setGear(map, cx - 1, cy, GEAR.goldDark);
  setGear(map, cx, cy, goldMid);
  setGear(map, cx + 1, cy, GEAR.goldDark);
  if (!isBack) {
    addGlow(frame, sx + cx, sy + cy - 2, 10, GEAR.azureHi & 0xffffff, 0.42);
  }
}

function drawNecroWeapon(frame, map, pose, joints, sx, sy, aim3d, stance, isBack, rar) {
  const hx = joints.handN[0];
  const hy = joints.handN[1];

  if (stance === 'staff') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, aim3d, -1.32);
    const top = Math.round(16 * lenScale);
    for (let i = -11; i <= top - 2; i += 0.48) {
      const w = i > top - 5 ? 0.95 : 0.72;
      for (let k = -w; k <= w; k += 0.48) {
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, k > 0 ? GEAR.boneDark : GEAR.boneMid);
      }
    }
    // Horned skull cradle + swirling blight-violet phylactery orb
    setGear(map, hx + dx * (top - 1) + px * 2.2, hy + dy * (top - 1) + py * 2.2, GEAR.boneHi);
    setGear(map, hx + dx * (top - 1) - px * 2.2, hy + dy * (top - 1) - py * 2.2, GEAR.boneHi);
    setGear(map, hx + dx * (top + 0.5) + px * 2.6, hy + dy * (top + 0.5) + py * 2.6, GEAR.obsidianHi);
    setGear(map, hx + dx * (top + 0.5) - px * 2.6, hy + dy * (top + 0.5) - py * 2.6, GEAR.obsidianHi);
    const ox = hx + dx * (top + 2.8);
    const oy = hy + dy * (top + 2.8);
    const core = tintCol(GEAR.blightBright, rar.edge, 0.45);
    const mid = tintCol(GEAR.blightCore, rar.trim, 0.5);
    for (let dy0 = -2; dy0 <= 2; dy0++) {
      for (let dx0 = -2; dx0 <= 2; dx0++) {
        const d = Math.hypot(dx0, dy0);
        if (d > 2.2) continue;
        setGear(map, ox + dx0, oy + dy0, d < 0.9 ? core : d < 1.6 ? mid : GEAR.soulViolet);
      }
    }
    if (!isBack) {
      addGlow(frame, sx + ox, sy + oy, 15, rar.glow || (GEAR.blightCore & 0xffffff), 0.5);
    }
    return;
  }

  // Default stance: Towering 2H Bone & Ghost-Flame Scythe
  const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, aim3d, -1.16);
  const top = Math.round(17 * lenScale);
  for (let i = -11; i <= top; i += 0.45) {
    const rib = ((Math.round(i + 15) % 3) === 0);
    for (let k = -0.7; k <= 0.7; k += 0.45) {
      setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, rib ? GEAR.boneHi : k > 0 ? GEAR.boneDark : GEAR.boneMid);
    }
  }
  // Skull pommel & top socket
  setGear(map, hx + dx * top, hy + dy * top, GEAR.boneHi);
  setGear(map, hx + dx * top + px, hy + dy * top + py, GEAR.blightCore);

  // Sweeping ghostly crescent scythe blade curving along -px (or behind blade edge)
  const edgeHi = tintCol(GEAR.necroCyan, rar.edge, 0.4);
  const bladeMid = tintCol(GEAR.blightCore, rar.trim, 0.5);
  const bladeDark = GEAR.obsidianHi;
  for (let s = 0; s <= 15; s += 0.45) {
    const u = s / 15;
    const reach = s;
    const backDrop = -u * u * 7.5 + 1.2;
    const w = (1 - u * 0.72) * 2.2;
    for (let k = -w; k <= w; k += 0.45) {
      const bx = hx + dx * (top + backDrop + k * 0.4) + px * reach;
      const by = hy + dy * (top + backDrop + k * 0.4) + py * reach;
      const c = k > w * 0.3 ? edgeHi : k > -w * 0.2 ? bladeMid : bladeDark;
      setGear(map, bx, by, c);
    }
  }
  if (!isBack) {
    const gx = sx + hx + dx * (top - 1) + px * 7;
    const gy = sy + hy + dy * (top - 1) + py * 7;
    addGlow(frame, gx, gy, 15, rar.glow || (GEAR.blightCore & 0xffffff), 0.46);
  }
}

function drawClericWeapon(frame, map, pose, joints, sx, sy, aim3d, stance, isBack, clock, rar) {
  if (stance === 'holy_bow') {
    const hx = joints.handN[0];
    const hy = joints.handN[1];
    setGear(map, hx, hy, GEAR.goldHi);
    setGear(map, hx + aim3d.fwdX, hy, GEAR.azureHi);
    return;
  }

  // Solar Sun-Censer Staff
  const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, aim3d, -1.24);
  const hx = joints.handN[0];
  const hy = joints.handN[1];
  const top = Math.round(16 * lenScale);
  const goldHi = tintCol(GEAR.goldHi, rar.edge, 0.4);
  const goldMid = tintCol(GEAR.goldMid, rar.trim, 0.45);
  for (let i = -10; i <= top; i += 0.45) {
    const wrap = i > top - 4;
    for (let k = -0.65; k <= 0.65; k += 0.45) {
      setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, wrap ? goldMid : k > 0 ? GEAR.ivoryDark : GEAR.ivoryHi);
    }
  }
  // Curved shepherd crook top + dangling censer lantern
  setGear(map, hx + dx * (top + 1) + px * 1.4, hy + dy * (top + 1) + py * 1.4, goldHi);
  setGear(map, hx + dx * (top + 2) + px * 2.5, hy + dy * (top + 2) + py * 2.5, goldMid);
  setGear(map, hx + dx * (top + 1.5) + px * 3.5, hy + dy * (top + 1.5) + py * 3.5, goldMid);

  const sway = Math.sin(clock * 3.8) * 0.6;
  const cx = hx + dx * (top - 0.5) + px * (3.6 + sway);
  const cy = hy + dy * (top - 0.5) + py * (3.6 + sway) + 2;
  setGear(map, cx, cy - 2, GEAR.goldDark);
  setGear(map, cx - 1, cy - 1, goldMid);
  setGear(map, cx, cy - 1, GEAR.holyWhite);
  setGear(map, cx + 1, cy - 1, goldMid);
  setGear(map, cx - 1, cy, GEAR.azureMid);
  setGear(map, cx, cy, goldHi);
  setGear(map, cx + 1, cy, GEAR.azureMid);
  setGear(map, cx, cy + 1, goldMid);
  if (!isBack) {
    addGlow(frame, sx + cx, sy + cy, 15, rar.glow || (GEAR.goldMid & 0xffffff), 0.48);
  }
}

function drawNecroAttachments(frame, pose, joints, sx, sy, aim3d, isBackPass, opts) {
  const map = new Map();
  const alpha = opts.alpha ?? 1;
  const skinInfo = opts._skinInfo;
  const clock = opts.clock ?? 0;
  const rar = RARITY_VISUALS[opts.rarity || 'common'] || RARITY_VISUALS.common;
  const stance = opts.stance || 'scythe';
  const cloakInFront = aim3d.fwdZ < -0.22;
  const frontVisible = aim3d.fwdZ >= -0.24;

  const shroudHi = tintCol(GEAR.obsidianHi, rar.trim, 0.25);
  const shroudMid = GEAR.obsidianMid;
  const shroudDark = GEAR.obsidianDark;
  const shroudRim = tintCol(GEAR.blightDark, rar.edge, 0.3);

  if (isBackPass) {
    if (!cloakInFront) {
      drawShroudCloak(map, joints, aim3d, shroudHi, shroudMid, shroudDark, shroudRim, true);
    }
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawBoneRibPauldron(map, sh, aim3d, rar);
    }
    if (opts.defending && !frontVisible) {
      const wx = joints.chest[0] + aim3d.fwdX * 6;
      const wy = joints.chest[1] + 2 + aim3d.fwdZ * 2.5;
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setGear(map, wx + dx, wy + dy, Math.abs(dx) === 2 ? GEAR.boneMid : GEAR.obsidianHi);
        }
      }
    } else if (!opts.defending && joints.handF[2] < joints.chest[2] - 0.6) {
      drawPhylacterySkull(frame, map, joints.handF, clock, sx, sy, true, rar);
    }
    if (!pose.weapon && joints.handN[2] < joints.chest[2] - 0.9) {
      drawNecroWeapon(frame, map, pose, joints, sx, sy, aim3d, stance, true, rar);
    }
    if (map.size > 0) commitGearPixels(frame, map, sx, sy, alpha, skinInfo);
    return;
  }

  // Front Pass: tattered dark vestments, skull belt, hooded horned cowl, glowing eyes
  const waistX = joints.waist[0];
  const waistY = joints.waist[1];
  const hemY = Math.min(-2, Math.round(Math.max(joints.ankleN[1], joints.ankleF[1]) + 1));
  const topY = Math.round(waistY) - 1;
  const height = Math.max(10, hemY - topY);
  for (let py = topY; py <= hemY; py++) {
    const u = (py - topY) / height;
    const hw = 4.0 + u * 3.4;
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      if (py >= hemY - 1 && (Math.abs(dx) & 1) === 1) continue;
      const c = py >= hemY - 2 ? shroudRim : dx < -1 ? shroudHi : dx > 2 ? shroudDark : shroudMid;
      setGear(map, waistX + dx, py, c);
    }
  }

  if (cloakInFront) {
    drawShroudCloak(map, joints, aim3d, shroudHi, shroudMid, shroudDark, shroudRim, true);
  }

  for (const sh of [joints.shoulderN, joints.shoulderF]) {
    if (sh && sh[2] >= joints.chest[2] - 0.5) drawBoneRibPauldron(map, sh, aim3d, rar);
  }

  // Bone & Skull Belt Clasp
  const beltY = Math.round(waistY);
  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, waistX + dx, beltY, GEAR.obsidianDeep);
  }
  if (frontVisible) {
    const bx = Math.round(waistX + aim3d.fwdX * 1.1);
    setGear(map, bx - 1, beltY - 1, GEAR.boneHi);
    setGear(map, bx, beltY - 1, GEAR.boneHi);
    setGear(map, bx + 1, beltY - 1, GEAR.boneMid);
    setGear(map, bx, beltY, GEAR.blightCore);
    setGear(map, bx - 1, beltY, GEAR.boneDark);
    setGear(map, bx + 1, beltY, GEAR.boneDark);
  }

  // Hooded Obsidian Skull Cowl + Curved Horns
  const hx = joints.head[0];
  const hy = joints.head[1];
  const cy = joints.crown[1];
  const sideMode = Math.abs(aim3d.fwdX) >= 0.4;
  for (let row = -2; row <= 5; row++) {
    const ly = cy + row;
    const hw = row <= -2 ? 1.5 : row <= -1 ? 2.6 : row <= 1 ? 3.8 : 4.1;
    const backShift = -aim3d.fwdX * (row <= 0 ? 0.8 : 0.4);
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      const gx = hx + backShift + dx;
      if (frontVisible && row >= 1 && row <= 4) {
        if (sideMode) {
          const forward = (gx - hx) * aim3d.faceSign;
          if (forward >= 0 && forward <= 2.4) continue;
        } else if (Math.abs(gx - (hx + aim3d.fwdX * 1.1)) <= 2.0) {
          continue;
        }
      }
      const c = !frontVisible && Math.abs(dx) <= 0.6 ? shroudDark : row <= 0 && dx <= 0 ? shroudHi : shroudMid;
      setGear(map, gx, ly, c);
    }
  }

  // Sweeping Horned Obsidian Crown Horns (always visible around cowl at 360)
  const hornSpread = 2.4 + Math.abs(aim3d.rightX) * 1.4;
  for (const s of [-1, 1]) {
    const baseX = hx + s * hornSpread - aim3d.fwdX * 0.7;
    setGear(map, baseX, cy + 1, GEAR.boneDark);
    setGear(map, baseX + s * 0.9, cy, GEAR.boneMid);
    setGear(map, baseX + s * 1.2 - aim3d.fwdX * 0.5, cy - 1, GEAR.boneHi);
    setGear(map, baseX + s * 0.7 - aim3d.fwdX * 0.9, cy - 2, GEAR.obsidianHi);
  }

  if (frontVisible) {
    const eyeCol = rar.trim ? tintCol(GEAR.blightBright, rar.edge, 0.4) : GEAR.blightBright;
    if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
      setGear(map, hx - 1.2 + aim3d.fwdX * 0.7, hy, eyeCol);
      setGear(map, hx + 1.2 + aim3d.fwdX * 0.7, hy, eyeCol);
      addGlow(frame, sx + hx, sy + hy, 6, GEAR.blightCore & 0xffffff, 0.44);
    } else {
      const ex = hx + aim3d.fwdX * 1.8;
      setGear(map, ex, hy, eyeCol);
      addGlow(frame, sx + ex, sy + hy, 6, GEAR.blightCore & 0xffffff, 0.44);
    }
    // Blight bone collar teeth/clasp
    for (let dx = -2; dx <= 2; dx += 2) {
      setGear(map, joints.neck[0] + dx + aim3d.fwdX * 0.6, joints.neck[1] + 2, GEAR.boneMid);
    }
  }

  if (opts.defending && frontVisible) {
    const wx = joints.chest[0] + aim3d.fwdX * 6;
    const wy = joints.chest[1] + 2 + aim3d.fwdZ * 2.5;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        setGear(map, wx + dx, wy + dy, Math.abs(dx) === 2 ? GEAR.boneHi : dy === 0 && dx === 0 ? GEAR.blightBright : GEAR.obsidianHi);
      }
    }
    addGlow(frame, sx + wx, sy + wy, 13, GEAR.blightCore & 0xffffff, 0.42);
  } else if (!opts.defending && joints.handF[2] >= joints.chest[2] - 0.6) {
    drawPhylacterySkull(frame, map, joints.handF, clock, sx, sy, false, rar);
  }

  if (!pose.weapon && joints.handN[2] >= joints.chest[2] - 0.9) {
    drawNecroWeapon(frame, map, pose, joints, sx, sy, aim3d, stance, false, rar);
  }

  if (map.size > 0) commitGearPixels(frame, map, sx, sy, alpha, skinInfo);
}

function drawClericAttachments(frame, pose, joints, sx, sy, aim3d, isBackPass, opts) {
  const map = new Map();
  const alpha = opts.alpha ?? 1;
  const skinInfo = opts._skinInfo;
  const clock = opts.clock ?? 0;
  const rar = RARITY_VISUALS[opts.rarity || 'common'] || RARITY_VISUALS.common;
  const stance = opts.stance || 'censer';
  const cloakInFront = aim3d.fwdZ < -0.22;
  const frontVisible = aim3d.fwdZ >= -0.24;

  const capeHi = tintCol(GEAR.azureHi, rar.edge, 0.25);
  const capeMid = tintCol(GEAR.azureMid, rar.trim, 0.3);
  const capeDark = GEAR.azureDark;
  const goldTrim = tintCol(GEAR.goldMid, rar.trim, 0.35);

  if (isBackPass) {
    if (!cloakInFront) {
      drawShroudCloak(map, joints, aim3d, capeHi, capeMid, capeDark, goldTrim, false);
    }
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawGoldPauldron(map, sh, aim3d, rar);
    }
    if (!opts.defending && joints.handF[2] < joints.chest[2] - 0.6) {
      if (stance === 'holy_bow') {
        drawHolyGreatbow(frame, map, joints.handF, aim3d, true, sx, sy, clock, rar);
      } else {
        drawSacredChaliceOrTome(frame, map, joints.handF, aim3d, true, sx, sy, rar);
      }
    }
    if (!pose.weapon && joints.handN[2] < joints.chest[2] - 0.9) {
      drawClericWeapon(frame, map, pose, joints, sx, sy, aim3d, stance, true, clock, rar);
    }
    if (map.size > 0) commitGearPixels(frame, map, sx, sy, alpha, skinInfo);
    drawClericHalo(frame, joints, sx, sy, aim3d, alpha, skinInfo, clock, rar);
    return;
  }

  // Front Pass: Pearl-ivory cassock robe, gold hem, azure front stole, Mitre crown + lappets
  const waistX = joints.waist[0];
  const waistY = joints.waist[1];
  const chestX = joints.chest[0];
  const chestY = joints.chest[1];
  const hemY = Math.min(-2, Math.round(Math.max(joints.ankleN[1], joints.ankleF[1]) + 1));
  const topY = Math.round(waistY) - 1;
  const height = Math.max(10, hemY - topY);
  for (let py = topY; py <= hemY; py++) {
    const u = (py - topY) / height;
    const hw = 4.2 + u * 3.3;
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      let c = dx < -1 ? GEAR.ivoryHi : dx > 2 ? GEAR.ivoryDark : GEAR.ivoryMid;
      if (py >= hemY - 1) c = goldTrim;
      setGear(map, waistX + dx, py, c);
    }
  }

  if (cloakInFront) {
    drawShroudCloak(map, joints, aim3d, capeHi, capeMid, capeDark, goldTrim, false);
  }

  for (const sh of [joints.shoulderN, joints.shoulderF]) {
    if (sh && sh[2] >= joints.chest[2] - 0.5) drawGoldPauldron(map, sh, aim3d, rar);
  }

  // Golden Waist Sash + Parted Azure Priestly Stole on chest (front only)
  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, waistX + dx, Math.round(waistY), Math.abs(dx) <= 1 ? GEAR.goldHi : goldTrim);
  }
  if (frontVisible) {
    const sxC = Math.round(chestX + aim3d.fwdX * 0.7);
    const gap = Math.abs(aim3d.fwdZ) > 0.45 ? 1.5 : 0.8;
    for (let py = Math.round(chestY); py <= Math.round(waistY) + 5; py++) {
      setGear(map, sxC - gap, py, py > waistY + 3 ? goldTrim : capeMid);
      setGear(map, sxC + gap, py, py > waistY + 3 ? goldTrim : capeMid);
    }
    setGear(map, sxC, Math.round(chestY) + 1, GEAR.goldHi);
  }

  // Ornate Golden Cathedral Mitre Hat + Azure Jewel + Twin Nape Lappets
  const hx = joints.head[0];
  const hy = joints.head[1];
  const cx = joints.crown[0];
  const cy = joints.crown[1];
  for (let row = -4; row <= 0; row++) {
    const w = row <= -3 ? 1 : row === -2 ? 2 : 3;
    for (let dx = -w; dx <= w; dx++) {
      let c = dx < 0 ? GEAR.ivoryHi : GEAR.ivoryMid;
      if (Math.abs(dx) === w || row === 0) c = goldTrim;
      if (dx === 0 && row === -2) c = GEAR.azureHi;
      setGear(map, cx + dx - aim3d.fwdX * 0.2, cy + row, c);
    }
  }
  if (frontVisible) {
    if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
      setGear(map, hx - 1.1 + aim3d.fwdX * 0.6, hy, GEAR.ink);
      setGear(map, hx + 1.1 + aim3d.fwdX * 0.6, hy, GEAR.ink);
    } else {
      setGear(map, hx + aim3d.fwdX * 1.8, hy, GEAR.ink);
    }
  } else {
    // Classic twin priestly mitre ribbons hanging down the nape on North back-views!
    for (let dy = 1; dy <= 4; dy++) {
      setGear(map, hx - 1.4, hy + dy, dy === 4 ? goldTrim : capeMid);
      setGear(map, hx + 1.4, hy + dy, dy === 4 ? goldTrim : capeMid);
    }
  }

  if (opts.defending) {
    const sxD = joints.chest[0] + aim3d.fwdX * 6;
    const syD = joints.chest[1] + 1 + aim3d.fwdZ * 2.5;
    if (frontVisible) {
      for (let dy = -5; dy <= 5; dy++) {
        const hw = Math.max(0, 3 - Math.floor(Math.abs(dy) * 0.5));
        for (let dx = -hw; dx <= hw; dx++) {
          const isRim = Math.abs(dx) === hw || Math.abs(dy) === 5;
          setGear(map, sxD + dx, syD + dy, isRim ? GEAR.goldHi : dx === 0 || dy === 0 ? GEAR.azureHi : GEAR.ivoryHi);
        }
      }
      addGlow(frame, sx + sxD, sy + syD, 15, GEAR.goldMid & 0xffffff, 0.44);
    }
  } else if (joints.handF[2] >= joints.chest[2] - 0.6) {
    if (stance === 'holy_bow') {
      drawHolyGreatbow(frame, map, joints.handF, aim3d, false, sx, sy, clock, rar);
    } else {
      drawSacredChaliceOrTome(frame, map, joints.handF, aim3d, false, sx, sy, rar);
    }
  }

  if (!pose.weapon && joints.handN[2] >= joints.chest[2] - 0.9) {
    drawClericWeapon(frame, map, pose, joints, sx, sy, aim3d, stance, false, clock, rar);
  }

  if (map.size > 0) commitGearPixels(frame, map, sx, sy, alpha, skinInfo);
}

function drawMobAttachments(frame, pose, joints, sx, sy, aim3d, kind, isBackPass) {
  const map = new Map();
  const frontVisible = aim3d.fwdZ >= -0.24;
  const hx = joints.head[0];
  const hy = joints.head[1];
  const cx = joints.crown[0];
  const cy = joints.crown[1];

  if (isBackPass) {
    if (kind === 'axe' && joints.handF[2] < joints.chest[2] - 0.6) {
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const d = Math.hypot(dx, dy);
          if (d <= 3.1) setGear(map, joints.handF[0] + dx, joints.handF[1] + dy, d > 2.1 ? GEAR.steelDark : d < 1.1 ? GEAR.steelHi : GEAR.rust);
        }
      }
    }
    if (joints.handN[2] < joints.chest[2] - 0.9) {
      drawMobHandWeapon(frame, map, pose, joints, sx, sy, aim3d, kind, true);
    }
    if (map.size > 0) commitGearPixels(frame, map, sx, sy, 1, null);
    return;
  }

  if (kind === 'axe') {
    for (const side of [-1, 1]) {
      setGear(map, cx + side * 2, cy, GEAR.boneDark);
      setGear(map, cx + side * 3, cy - 1, GEAR.boneMid);
      setGear(map, cx + side * 3, cy - 2, GEAR.boneHi);
    }
    if (frontVisible) {
      if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
        putPixel(frame, sx + Math.round(hx - 1.2 + aim3d.fwdX * 0.8), sy + Math.round(hy), GEAR.plumeHi, 1, null, true);
        putPixel(frame, sx + Math.round(hx + 1.2 + aim3d.fwdX * 0.8), sy + Math.round(hy), GEAR.plumeHi, 1, null, true);
      } else {
        putPixel(frame, sx + Math.round(hx + aim3d.fwdX * 2), sy + Math.round(hy), GEAR.plumeHi, 1, null, true);
      }
    }
    if (joints.handF[2] >= joints.chest[2] - 0.6) {
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const d = Math.hypot(dx, dy);
          if (d <= 3.1) setGear(map, joints.handF[0] + dx, joints.handF[1] + dy, d > 2.1 ? GEAR.steelDark : d < 1.1 ? GEAR.steelHi : GEAR.rust);
        }
      }
    }
  } else if (kind === 'staff') {
    for (let dx = -4; dx <= 4; dx++) {
      setGear(map, hx + dx, cy + 1, Math.abs(dx) > 2 ? GEAR.cowlDark : GEAR.cowlMid);
    }
    for (let row = 0; row <= 4; row++) {
      const w = Math.max(0, 3 - Math.floor(row * 0.65));
      const tilt = -aim3d.fwdX * (row > 1 ? row * 0.65 : 0);
      for (let dx = -w; dx <= w; dx++) {
        setGear(map, cx + dx + tilt, cy - row, dx <= 0 ? GEAR.cowlHi : GEAR.cowlDark);
      }
    }
    if (frontVisible) {
      putPixel(frame, sx + Math.round(hx + aim3d.fwdX * 2), sy + Math.round(hy), GEAR.emberHi, 1, null, true);
      addGlow(frame, sx + hx + aim3d.fwdX * 2, sy + hy, 5, GEAR.emberMid & 0xffffff, 0.35);
    }
  }

  if (joints.handN[2] >= joints.chest[2] - 0.9) {
    drawMobHandWeapon(frame, map, pose, joints, sx, sy, aim3d, kind, false);
  }
  if (map.size > 0) commitGearPixels(frame, map, sx, sy, 1, null);
}

function drawMobHandWeapon(frame, map, pose, joints, sx, sy, aim3d, kind, isBack) {
  const hx = joints.handN[0];
  const hy = joints.handN[1];
  if (kind === 'axe') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, aim3d, -0.82);
    const top = Math.round(15 * lenScale);
    for (let i = -4; i <= top; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, i > top - 4 ? GEAR.steelDark : GEAR.boneDark);
    }
    for (let i = top - 5; i <= top + 1; i += 0.45) {
      const u = (i - (top - 5)) / 6;
      const reach = 4.6 + Math.sin(u * Math.PI) * 2.2;
      for (let k = 0; k <= reach; k += 0.45) {
        if (u > 0.35 && u < 0.62 && k > reach - 1.5) continue;
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, k > reach - 1.3 ? GEAR.steelHi : GEAR.steelMid);
      }
    }
  } else if (kind === 'staff') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, aim3d, -1.3);
    const top = Math.round(15 * lenScale);
    for (let i = -8; i <= top - 2; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, GEAR.steelDark);
    }
    const ox = hx + dx * (top + 1);
    const oy = hy + dy * (top + 1);
    setGear(map, ox, oy, GEAR.emberHi);
    setGear(map, ox + px, oy + py, GEAR.emberMid);
    setGear(map, ox - px, oy - py, GEAR.emberMid);
    if (!isBack) addGlow(frame, sx + ox, sy + oy, 11, GEAR.emberMid & 0xffffff, 0.42);
  }
}

/**
 * Render a posed Necromancer, Cleric, or sandbox enemy with full 24-angle 3D occlusion.
 */
export function renderPrototypeHero(frame, sx, sy, opts = {}) {
  const pose = opts.pose || STAND;
  const heroId = opts.heroId || opts.attachment || 'necromancer';
  const rawYaw = opts.yaw ?? pose.yaw ?? 0;
  const whole = snapYaw(rawYaw);
  const poseForRig = pose.yaw === whole && (pose.face ?? 1) === 1 ? pose : { ...pose, face: 1, yaw: whole };
  const r = posed(poseForRig);
  const aim3d = resolveAim3D(whole);

  if (opts.ghost) {
    const k = clamp(opts.alpha ?? 0.45, 0, 1);
    const gc = toUint32(opts.ghostColor || (heroId === 'cleric' ? '#78ccff' : '#4ee69e'));
    const r0 = (gc & 255) * k;
    const g0 = ((gc >>> 8) & 255) * k;
    const b0 = ((gc >>> 16) & 255) * k;
    for (let i = 0; i < r.n; i++) {
      const px = sx + r.xs[i];
      const py = sy + r.ys[i];
      if (px < 0 || py < 0 || px >= frame.w || py >= frame.h) continue;
      const idx = py * frame.w + px;
      const d = frame.light[idx];
      frame.light[idx] =
        (255 << 24) |
        (Math.min(255, ((d >>> 16) & 255) + b0) << 16) |
        (Math.min(255, ((d >>> 8) & 255) + g0) << 8) |
        Math.min(255, (d & 255) + r0);
    }
    return;
  }

  const pal = opts.paletteMap || HERO_PALETTES[heroId] || HERO_PALETTES.necromancer;
  const normMap = normalizePaletteMap(pal);
  const alpha = opts.alpha ?? 1;
  const skinSpec = opts.skin && SKINS[opts.skin] ? { col: SKINS[opts.skin][0] >>> 0, w: clamp(SKINS[opts.skin][1] * (opts.skinAlpha ?? 1), 0, 1) } : null;
  const joints = skeleton(poseForRig).joints;

  if (heroId === 'necromancer') {
    drawNecroAttachments(frame, poseForRig, joints, sx, sy, aim3d, true, { ...opts, _skinInfo: skinSpec });
  } else if (heroId === 'cleric') {
    drawClericAttachments(frame, poseForRig, joints, sx, sy, aim3d, true, { ...opts, _skinInfo: skinSpec });
  } else if (heroId === 'axe' || heroId === 'staff') {
    drawMobAttachments(frame, poseForRig, joints, sx, sy, aim3d, heroId, true);
  }

  const W = frame.w;
  const H = frame.h;
  for (let i = 0; i < r.n; i++) {
    const px = sx + r.xs[i];
    const py = sy + r.ys[i];
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    if (alpha < 1 && alpha <= BAYER[((py & 3) << 2) | (px & 3)]) continue;
    let c = r.color[i] >>> 0;
    const remapped = normMap?.get(c);
    if (remapped !== undefined) c = remapped;
    if (skinSpec) c = mix(c, skinSpec.col, skinSpec.w) >>> 0;
    const idx = py * W + px;
    frame.color[idx] = c;
    frame.light[idx] = 0;
  }

  if (heroId === 'necromancer') {
    drawNecroAttachments(frame, poseForRig, joints, sx, sy, aim3d, false, { ...opts, _skinInfo: skinSpec });
  } else if (heroId === 'cleric') {
    drawClericAttachments(frame, poseForRig, joints, sx, sy, aim3d, false, { ...opts, _skinInfo: skinSpec });
  } else if (heroId === 'axe' || heroId === 'staff') {
    drawMobAttachments(frame, poseForRig, joints, sx, sy, aim3d, heroId, false);
  }

  const rar = RARITY_VISUALS[opts.rarity || 'common'] || RARITY_VISUALS.common;
  if (rar.auraCount > 0) {
    const clock = opts.clock ?? 0;
    addGlow(frame, sx, sy - 18, 22, rar.glow, 0.22 + 0.06 * Math.sin(clock * 5));
    for (let m = 0; m < rar.auraCount; m++) {
      const a = clock * 2.8 + (m * Math.PI * 2) / rar.auraCount;
      const mx = Math.round(sx + Math.cos(a) * 12);
      const my = Math.round(sy - 17 + Math.sin(a * 1.3) * 9);
      putPixel(frame, mx, my, (m & 1) === 0 ? rar.edge : rar.trim, 0.9, skinSpec, false);
      addLightPixel(frame, mx, my, rar.glow, 0.48);
    }
  }
}

const ROT_SIZE = 512;
const ROT_HALF = 256;
let rotPool = null;

function drawFxRotatedOrDirect(frame, entry, sx, sy, layer) {
  if (layer && entry?.layer && entry.layer !== layer) return;
  const fx = entry?.fx ?? entry;
  if (!fx || typeof fx.draw !== 'function') return;

  if (entry.rotate2d && Number.isFinite(entry.angle)) {
    if (!rotPool) rotPool = createFrame(ROT_SIZE, ROT_SIZE, 0, 0);
    clearFrame(rotPool);
    const angle = entry.angle;
    const pivotY = entry.pivotY ?? -18;
    rotPool.ox = -ROT_HALF;
    rotPool.oy = -(ROT_HALF - pivotY);
    fx.draw(rotPool, layer);

    const rotC = rotPool.color;
    const rotL = rotPool.light;
    let minX = ROT_SIZE;
    let maxX = -1;
    let minY = ROT_SIZE;
    let maxY = -1;
    for (let y = 0; y < ROT_SIZE; y++) {
      const row = y * ROT_SIZE;
      for (let x = 0; x < ROT_SIZE; x++) {
        const i = row + x;
        if (rotC[i] !== 0 || (rotL[i] & 0x00ffffff) !== 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX) return;

    const mirrorY = entry.noMirror ? false : Math.cos(angle) < -0.05;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const cx = Math.round(sx);
    const cy = Math.round(sy + pivotY);

    let dMinX = frame.w;
    let dMaxX = -1;
    let dMinY = frame.h;
    let dMaxY = -1;
    const bxCoords = [minX - ROT_HALF - 1, maxX - ROT_HALF + 1];
    const byRaw = [minY - ROT_HALF - 1, maxY - ROT_HALF + 1];
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        const lx = bxCoords[ix];
        const ly = mirrorY ? -byRaw[iy] : byRaw[iy];
        const rx = cx + lx * cosA - ly * sinA;
        const ry = cy + lx * sinA + ly * cosA;
        if (rx < dMinX) dMinX = rx;
        if (rx > dMaxX) dMaxX = rx;
        if (ry < dMinY) dMinY = ry;
        if (ry > dMaxY) dMaxY = ry;
      }
    }
    const x0 = Math.max(0, Math.floor(dMinX));
    const x1 = Math.min(frame.w - 1, Math.ceil(dMaxX));
    const y0 = Math.max(0, Math.floor(dMinY));
    const y1 = Math.min(frame.h - 1, Math.ceil(dMaxY));
    if (x1 < x0 || y1 < y0) return;

    const dstC = frame.color;
    const dstL = frame.light;
    const W = frame.w;
    for (let py = y0; py <= y1; py++) {
      const dy = py - cy;
      const dstRow = py * W;
      for (let px = x0; px <= x1; px++) {
        const dx = px - cx;
        const sx0 = dx * cosA + dy * sinA;
        const sy0 = -dx * sinA + dy * cosA;
        const syFinal = mirrorY ? -sy0 : sy0;
        const srcX = Math.round(ROT_HALF + sx0);
        const srcY = Math.round(ROT_HALF + syFinal);
        if (srcX < minX || srcX > maxX || srcY < minY || srcY > maxY) continue;
        const si = srcY * ROT_SIZE + srcX;
        const c = rotC[si];
        const l = rotL[si];
        if (c === 0 && (l & 0x00ffffff) === 0) continue;
        const di = dstRow + px;
        if (c !== 0) {
          const ca = c >>> 24;
          if (ca >= 252) {
            dstC[di] = c;
          } else if (ca > 0) {
            const d = dstC[di];
            if (d === 0) {
              dstC[di] = c;
            } else {
              const a = ca / 255;
              const da = (d >>> 24) / 255;
              const oa = a + da * (1 - a);
              const k = a / oa;
              const r = ((c & 255) * k + (d & 255) * (1 - k)) & 255;
              const g = (((c >>> 8) & 255) * k + ((d >>> 8) & 255) * (1 - k)) & 255;
              const b = (((c >>> 16) & 255) * k + ((d >>> 16) & 255) * (1 - k)) & 255;
              dstC[di] = (((oa * 255) & 255) << 24) | (b << 16) | (g << 8) | r;
            }
          }
        }
        if ((l & 0x00ffffff) !== 0) {
          const dl = dstL[di];
          const r = Math.min(255, (dl & 255) + (l & 255));
          const g = Math.min(255, ((dl >>> 8) & 255) + ((l >>> 8) & 255));
          const b = Math.min(255, ((dl >>> 16) & 255) + ((l >>> 16) & 255));
          dstL[di] = (255 << 24) | (b << 16) | (g << 8) | r;
        }
      }
    }
    return;
  }

  frame.ox = -Math.round(sx);
  frame.oy = -Math.round(sy);
  fx.draw(frame, layer);
  frame.ox = 0;
  frame.oy = 0;
}

function drawGroundShadow(frame, sx, sy, rx, ry, maxAlpha = 115) {
  const x0 = Math.max(0, Math.floor(sx - rx));
  const x1 = Math.min(frame.w - 1, Math.ceil(sx + rx));
  const y0 = Math.max(0, Math.floor(sy - ry));
  const y1 = Math.min(frame.h - 1, Math.ceil(sy + ry));
  for (let py = y0; py <= y1; py++) {
    const dy = (py - sy) / ry;
    for (let px = x0; px <= x1; px++) {
      const dx = (px - sx) / rx;
      if (dx * dx + dy * dy > 1) continue;
      const a = Math.round(maxAlpha * (1 - (dx * dx + dy * dy) * 0.55));
      if (a <= BAYER[((py & 3) << 2) | (px & 3)] * 255) continue;
      const idx = py * frame.w + px;
      const d = frame.color[idx];
      if (!d) continue;
      const r = ((d & 255) * (255 - a)) >> 8;
      const g = (((d >>> 8) & 255) * (255 - a)) >> 8;
      const b = (((d >>> 16) & 255) * (255 - a)) >> 8;
      frame.color[idx] = (255 << 24) | (b << 16) | (g << 8) | r;
    }
  }
}

function drawPixelText(frame, text, cx, y0, col, isBig = false, alpha = 1) {
  const str = String(text || '').trim();
  if (!str || alpha <= 0.04) return;
  const fontKey = isBig ? 'big' : 'mini';
  const font = FONTS[fontKey];
  const w = textWidth(str, fontKey);
  if (w <= 0) return;
  const x0 = Math.round(cx - w * 0.5);
  const glyphs = font.glyphs;

  let curX = x0;
  for (let i = 0; i < str.length; i++) {
    const g = glyphs[str[i]] ?? glyphs[str[i].toUpperCase()];
    if (!g) {
      curX += font.space + font.gap;
      continue;
    }
    for (let r = 0; r < font.h; r++) {
      for (let c = 0; c < g.w; c++) {
        if (!g.rows[r][c]) continue;
        for (let o = 0; o < OUTLINE_OFFSETS.length; o++) {
          putPixel(frame, curX + c + OUTLINE_OFFSETS[o][0], y0 + r + OUTLINE_OFFSETS[o][1], TEXT_OUTLINE, alpha, null, true);
        }
      }
    }
    curX += g.w + font.gap;
  }
  curX = x0;
  for (let i = 0; i < str.length; i++) {
    const g = glyphs[str[i]] ?? glyphs[str[i].toUpperCase()];
    if (!g) {
      curX += font.space + font.gap;
      continue;
    }
    for (let r = 0; r < font.h; r++) {
      const cVal = r === 0 && isBig ? (mix(col, hex('#ffffff') >>> 0, 0.35) >>> 0) : col;
      for (let c = 0; c < g.w; c++) {
        if (g.rows[r][c]) putPixel(frame, curX + c, y0 + r, cVal, alpha, null, true);
      }
    }
    curX += g.w + font.gap;
  }
}

function hash2(x, y) {
  let n = ((x * 374761393) ^ (y * 668265263)) >>> 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function createCompanionFx(heroId) {
  if (heroId === 'cleric') {
    return createFx(birdMod, {
      palette: ['#2c2840', '#696285', '#abb4cf', '#e4e8f5', '#f7f5ed', '#fffbe6', '#ffffff'],
      breast: ['#8c5814', '#d99220', '#ffd24c', '#fff6b0'],
      seed: 12,
    });
  }
  return createFx(batMod, {
    palette: ['#090612', '#171024', '#2a1a3d', '#3e2759', '#5c3c80', '#7e5ea6', '#98d4b0'],
    eyes: ['#103824', '#3be088', '#8effc0', '#ffffff'],
    seed: 7,
  });
}

function resolveAnimPose(heroId, stance, animMode, t, yaw) {
  const basePose = { ...READY, face: 1, yaw };
  if (animMode === 'walk') {
    const ph = t * 8.5;
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    return {
      ...basePose,
      crouch: 1.5 + Math.abs(s) * 1.4,
      lean: 2.2,
      fx: 7 + s * 4,
      fy: -18 - Math.abs(c) * 2,
      bx: -4 - s * 4,
      by: -16,
      ffx: 2 + s * 6,
      ffy: -4 - Math.max(0, c) * 2.5,
      fbx: -2 - s * 6,
      fby: -4 - Math.max(0, -c) * 2.5,
      sa: -0.9 + s * 0.25,
    };
  }
  if (animMode === 'attack') {
    if (heroId === 'cleric' && stance === 'holy_bow') {
      const cyc = (t % 1.1) / 1.1;
      const pull = cyc < 0.55 ? cyc / 0.55 : 1 - (cyc - 0.55) / 0.45;
      return {
        ...basePose,
        fx: 10 - pull * 4,
        fy: -22,
        bx: 11,
        by: -22,
        crouch: 2,
        lean: pull > 0.7 ? -1 : 2,
        ffx: 6,
        fbx: -6,
        sa: -0.45,
      };
    }
    const track = heroId === 'necromancer' && stance === 'scythe' ? scytheReapMod.act.poses : [
      [0, { ...basePose, crouch: 2, fx: 5, fy: -28, sa: -2.0 }],
      [0.18, { ...basePose, crouch: 1, lean: -2, fx: 3, fy: -36, sa: -2.4 }],
      [0.32, { ...basePose, crouch: 5, lean: 5, fx: 16, fy: -18, sa: 0.55 }],
      [0.72, { ...basePose, crouch: 3, lean: 2, fx: 12, fy: -21, sa: -0.4 }],
      [1.0, basePose],
    ];
    const p = poseAt(track, t % 1.05);
    return { ...p, weapon: undefined, offWeapon: undefined, x: 0, y: 0, face: 1, yaw };
  }
  if (animMode === 'cast') {
    const bob = Math.sin(t * 7);
    return {
      ...basePose,
      crouch: 2 + bob * 0.8,
      lean: -1.5,
      fx: 9,
      fy: -32 + bob * 2,
      bx: -6,
      by: -31 - bob * 2,
      sa: -1.45,
      hy: -1,
    };
  }
  if (animMode === 'guard') {
    return {
      ...basePose,
      crouch: 4,
      lean: 1,
      fx: 7,
      fy: -21,
      bx: 9,
      by: -21,
      ffx: 5,
      fbx: -5,
      sa: -1.1,
    };
  }
  // Idle subtle breathing
  const breath = Math.sin(t * 3.1);
  return {
    ...basePose,
    two: heroId === 'necromancer' && stance === 'scythe',
    crouch: 1 + breath * 0.5,
    fy: -20 + breath * 0.6,
    by: -18 - breath * 0.4,
    sa: stance === 'scythe' ? -1.15 : stance === 'holy_bow' ? -0.6 : -1.18,
  };
}

function facingCompass(rad) {
  const a = snapYaw(rad);
  const dirs = ['E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW', 'N', 'NNE', 'NE', 'ENE'];
  const deg = ((a * 180) / Math.PI + 360) % 360;
  return dirs[Math.round(deg / 22.5) % 16];
}

/**
 * Interactive 360-degree crisp pixel-art turntable controller for Necromancer and Cleric.
 */
export function createTurntableController(canvas, options = {}) {
  const TW = 160;
  const TH = 120;
  canvas.width = TW;
  canvas.height = TH;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.imageSmoothingEnabled = false;

  const frame = createFrame(TW, TH, 0, 0);
  const bg = new Uint32Array(TW * TH);
  const imgData = ctx.createImageData(TW, TH);

  // Obsidian stone turntable chamber floor with concentric sigil plinth
  const plinthCx = 80;
  const plinthCy = 88;
  for (let y = 0; y < TH; y++) {
    for (let x = 0; x < TW; x++) {
      const n = hash2(x >> 1, y >> 1);
      if (y < 42) {
        const arch = Math.sin((x / TW) * Math.PI) * 14;
        const c = y < 12 + arch * 0.4 ? hex('#0c0914') : n > 0.72 ? hex('#191326') : hex('#140f1f');
        bg[y * TW + x] = c >>> 0;
      } else {
        const dx = x - plinthCx;
        const dy = (y - plinthCy) * 2.25;
        const r = Math.hypot(dx, dy);
        let c = n > 0.8 ? hex('#211b2f') : n < 0.2 ? hex('#171222') : hex('#1c1729');
        if (r < 34) {
          c = r > 31 && r < 33.5 ? hex('#44385c') : r < 24 && r > 22 ? hex('#352b4a') : hex('#241d34');
        }
        bg[y * TW + x] = c >>> 0;
      }
    }
  }

  const state = {
    heroId: options.heroId || 'necromancer',
    yaw: snapYaw(options.yaw ?? Math.PI * 0.25),
    stance: options.stance || (options.heroId === 'cleric' ? 'censer' : 'scythe'),
    animMode: options.animMode || 'idle',
    rarity: options.rarity || 'common',
    autoSpin: options.autoSpin ?? false,
    showCompanion: options.showCompanion ?? true,
    clock: 0,
    spinAccum: 0,
  };

  let companionFx = createCompanionFx(state.heroId);
  let companionHero = state.heroId;
  let castAuraFx = createFx(haloMod, { rays: 6 });
  let guardShieldFx = createFx(divineShieldMod, { radius: 26 });
  let rafId = 0;
  let lastTs = 0;
  let dragging = false;
  let dragLastX = 0;

  function renderOnce() {
    if (state.heroId !== companionHero) {
      companionHero = state.heroId;
      companionFx = createCompanionFx(state.heroId);
    }
    clearFrame(frame);
    frame.color.set(bg);

    const isCleric = state.heroId === 'cleric';
    const glowRgb = isCleric ? (hex('#3b82d6') & 0xffffff) : (hex('#3d9970') & 0xffffff);
    addGlow(frame, plinthCx, plinthCy, 38, glowRgb, 0.24);

    // Pedestal facing indicator arrow dot along yaw ellipse
    const ax = plinthCx + Math.cos(state.yaw) * 32;
    const ay = plinthCy + Math.sin(state.yaw) * 14;
    const markerCol = isCleric ? GEAR.goldHi : GEAR.blightBright;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        putPixel(frame, Math.round(ax) + dx, Math.round(ay) + dy, Math.abs(dx) + Math.abs(dy) <= 1 ? markerCol : GEAR.ink, 1, null, true);
      }
    }
    addLightPixel(frame, Math.round(ax), Math.round(ay), markerCol & 0xffffff, 0.65);

    const sx = plinthCx;
    const sy = plinthCy;
    drawGroundShadow(frame, sx, sy, 12, 5, 118);

    const pose = resolveAnimPose(state.heroId, state.stance, state.animMode, state.clock, state.yaw);
    if (state.animMode === 'cast') {
      drawFxRotatedOrDirect(frame, castAuraFx, sx, sy, 'back');
    }
    if (state.animMode === 'guard') {
      drawFxRotatedOrDirect(frame, guardShieldFx, sx, sy, 'back');
    }

    renderPrototypeHero(frame, sx, sy, {
      heroId: state.heroId,
      yaw: state.yaw,
      stance: state.stance,
      rarity: state.rarity,
      defending: state.animMode === 'guard',
      pose,
      clock: state.clock,
    });

    if (state.animMode === 'cast') {
      drawFxRotatedOrDirect(frame, castAuraFx, sx, sy, 'front');
    }
    if (state.animMode === 'guard') {
      drawFxRotatedOrDirect(frame, guardShieldFx, sx, sy, 'front');
    }

    if (state.showCompanion && companionFx) {
      const compAngle = state.clock * 1.15 + Math.PI * 0.75;
      const cx = sx + Math.cos(compAngle) * 28;
      const cy = sy + Math.sin(compAngle) * 8 - 26;
      drawGroundShadow(frame, cx, sy + Math.sin(compAngle) * 8, 5, 2, 70);
      drawFxRotatedOrDirect(frame, companionFx, cx, cy);
    }

    const deg = Math.round((((state.yaw * 180) / Math.PI) + 360) % 360);
    drawPixelText(frame, `${facingCompass(state.yaw)} ${deg}°`, 80, 10, isCleric ? TEXT_GOLD : GEAR.blightBright, false, 0.92);

    composite(frame, imgData.data, bg, 1.0);
    ctx.putImageData(imgData, 0, 0);
  }

  function step(dt) {
    state.clock += dt;
    if (state.autoSpin && !dragging) {
      state.spinAccum += dt * 1.15;
      state.yaw = snapYaw(state.spinAccum);
    }
    if (companionFx) companionFx.update(dt);
    castAuraFx.update(dt);
    guardShieldFx.update(dt);
    renderOnce();
  }

  function setState(partial = {}) {
    if (partial.heroId && partial.heroId !== state.heroId) {
      state.heroId = partial.heroId;
      state.stance = partial.stance || (partial.heroId === 'cleric' ? 'censer' : 'scythe');
    }
    if (partial.stance !== undefined) state.stance = partial.stance;
    if (partial.animMode !== undefined) state.animMode = partial.animMode;
    if (partial.rarity !== undefined) state.rarity = partial.rarity;
    if (partial.autoSpin !== undefined) state.autoSpin = Boolean(partial.autoSpin);
    if (partial.showCompanion !== undefined) state.showCompanion = Boolean(partial.showCompanion);
    if (typeof partial.angleDeg === 'number' && Number.isFinite(partial.angleDeg)) {
      const rad = (partial.angleDeg * Math.PI) / 180;
      state.yaw = snapYaw(rad);
      state.spinAccum = state.yaw;
    } else if (typeof partial.yaw === 'number' && Number.isFinite(partial.yaw)) {
      state.yaw = snapYaw(partial.yaw);
      state.spinAccum = state.yaw;
    }
    renderOnce();
  }

  function getState() {
    const deg = Math.round((((state.yaw * 180) / Math.PI) + 360) % 360);
    return {
      heroId: state.heroId,
      yaw: state.yaw,
      angleDeg: deg,
      facingLabel: facingCompass(state.yaw),
      stance: state.stance,
      animMode: state.animMode,
      rarity: state.rarity,
      autoSpin: state.autoSpin,
      showCompanion: state.showCompanion,
    };
  }

  function onPointerDown(e) {
    dragging = true;
    dragLastX = e.clientX;
    state.spinAccum = state.yaw;
    canvas.setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - dragLastX;
    dragLastX = e.clientX;
    state.spinAccum += dx * 0.032;
    const next = snapYaw(state.spinAccum);
    if (next !== state.yaw) {
      state.yaw = next;
      options.onRotate?.(getState());
    }
    renderOnce();
  }
  function onPointerUp(e) {
    dragging = false;
    canvas.releasePointerCapture?.(e.pointerId);
  }

  if (typeof canvas.addEventListener === 'function') {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
  }

  function loop(ts) {
    if (!rafId) return;
    const dt = lastTs ? clamp((ts - lastTs) / 1000, 0.004, 0.05) : 1 / 60;
    lastTs = ts;
    step(dt);
    rafId = globalThis.requestAnimationFrame(loop);
  }

  function start() {
    if (rafId || typeof globalThis.requestAnimationFrame !== 'function') {
      renderOnce();
      return;
    }
    lastTs = 0;
    rafId = globalThis.requestAnimationFrame(loop);
  }

  function stop() {
    if (rafId && typeof globalThis.cancelAnimationFrame === 'function') {
      globalThis.cancelAnimationFrame(rafId);
    }
    rafId = 0;
  }

  function destroy() {
    stop();
    if (typeof canvas.removeEventListener === 'function') {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    }
  }

  renderOnce();
  return { setState, getState, step, renderOnce, start, stop, destroy };
}

/**
 * Interactive 480x240 PixelFX combat sandbox proving Piercing Holy Arrow + Necromancer DoT/Curse/Soul loops.
 */
export function createCombatSandboxController(canvas, onEvent) {
  const SB_W = 480;
  const SB_H = 240;
  canvas.width = SB_W;
  canvas.height = SB_H;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.imageSmoothingEnabled = false;

  const frame = createFrame(SB_W, SB_H, 0, 0);
  const bg = new Uint32Array(SB_W * SB_H);
  const imgData = ctx.createImageData(SB_W, SB_H);

  // Build Obsidian Cathedral Sanctum arena stone floor + gothic upper arches
  for (let y = 0; y < SB_H; y++) {
    for (let x = 0; x < SB_W; x++) {
      if (y < 46) {
        const arch = (x % 80) - 40;
        const insideArch = y > 10 && Math.hypot(arch * 0.72, y - 46) < 28;
        const mortar = y === 45 || y === 44 ? hex('#3a3250') : y === 43 ? hex('#534873') : null;
        let c = mortar ?? (insideArch ? hex('#09070f') : hash2(x >> 2, y >> 2) > 0.65 ? hex('#1c172b') : hex('#141020'));
        if (!mortar && (x % 80 === 0 || x % 80 === 1)) c = hex('#29223b');
        bg[y * SB_W + x] = c >>> 0;
      } else {
        const tx = Math.floor(x / 24);
        const ty = Math.floor((y - 46) / 18);
        const joint = x % 24 === 0 || (y - 46) % 18 === 0;
        const n = hash2(tx * 13 + (x >> 1), ty * 17 + (y >> 1));
        let c = joint ? hex('#120e1c') : ((tx + ty) & 1) === 0 ? hex('#1d182b') : hex('#221c33');
        if (!joint && n > 0.88) c = hex('#2a233d');
        else if (!joint && n < 0.1) c = hex('#181424');
        // Subtle floor rune circle near center
        const dRing = Math.hypot(x - 260, (y - 148) * 1.9);
        if (Math.abs(dRing - 72) < 1.2 || Math.abs(dRing - 42) < 0.9) {
          c = hex('#332b4a');
        }
        bg[y * SB_W + x] = c >>> 0;
      }
    }
  }

  const state = {
    heroId: 'cleric',
    stance: 'censer',
    rarity: 'rare',
    masteryLv5: false,
    masteryLv10: false,
    autoDemo: false,
    demoTimer: 0,
    demoStep: 0,
    clock: 0,
    totalDamage: 0,
    shakeMag: 0,
    shakeTimer: 0,
    hero: {
      wx: 102,
      wz: 148,
      wy: 0,
      yaw: 0,
      hp: 122,
      maxHp: 122,
      resource: 130,
      maxResource: 130,
      defending: false,
      defendTimer: 0,
      animMode: 'idle',
      animTimer: 0,
      skin: null,
      skinAlpha: 0,
      fxList: [],
      ghosts: [],
    },
    enemies: [],
    pools: [],
    projectiles: [],
    worldFx: [],
    floatingTexts: [],
    eventLog: [],
    necroSkullsFx: null,
    companionFx: createCompanionFx('cleric'),
    companionTimer: 3.5,
  };

  function logEvent(msg) {
    state.eventLog.unshift(msg);
    if (state.eventLog.length > 6) state.eventLog.length = 6;
  }

  function spawnFloat(wx, wz, wy, text, { isCrit = false, isMinor = false, color = '#f4f7ff' } = {}) {
    if (state.floatingTexts.length >= 24) state.floatingTexts.shift();
    state.floatingTexts.push({
      wx,
      wz,
      wy,
      vx: (Math.random() - 0.5) * 10,
      vy: isMinor ? 14 : 20,
      age: 0,
      duration: isCrit ? 0.72 : 0.56,
      text: String(text),
      isCrit,
      isMinor,
      color: toUint32(color),
    });
  }

  function spawnLineup() {
    state.enemies = [
      {
        id: 'dummy-1',
        name: 'Bone Dummy',
        kind: 'dummy',
        isUndead: false,
        wx: 154,
        wz: 148,
        wy: 0,
        yaw: Math.PI,
        hp: 999,
        maxHp: 999,
        blight: 0,
        blightTimer: 0,
        poison: 0,
        poisonTimer: 0,
        curseTimer: 0,
        searing: 0,
        searingTimer: 0,
        skin: null,
        skinAlpha: 0,
        hitFx: null,
        curseFx: null,
        poisonFx: null,
        dotTick: 0,
        respawnTimer: 0,
        targetObj: new Target(0),
      },
      {
        id: 'skel-1',
        name: 'Skeletal Vanguard',
        kind: 'skeleton',
        weaponType: 'axe',
        isUndead: true,
        wx: 210,
        wz: 152,
        wy: 0,
        yaw: Math.PI,
        hp: 210,
        maxHp: 210,
        blight: 0,
        blightTimer: 0,
        poison: 0,
        poisonTimer: 0,
        curseTimer: 0,
        searing: 0,
        searingTimer: 0,
        skin: null,
        skinAlpha: 0,
        curseFx: null,
        poisonFx: null,
        dotTick: 0,
        respawnTimer: 0,
      },
      {
        id: 'skel-2',
        name: 'Risen Sentinel',
        kind: 'skeleton',
        weaponType: 'axe',
        isUndead: true,
        wx: 268,
        wz: 146,
        wy: 0,
        yaw: Math.PI,
        hp: 210,
        maxHp: 210,
        blight: 0,
        blightTimer: 0,
        poison: 0,
        poisonTimer: 0,
        curseTimer: 0,
        searing: 0,
        searingTimer: 0,
        skin: null,
        skinAlpha: 0,
        curseFx: null,
        poisonFx: null,
        dotTick: 0,
        respawnTimer: 0,
      },
      {
        id: 'cult-1',
        name: 'Dread Acolyte',
        kind: 'cultist',
        weaponType: 'staff',
        isUndead: true,
        wx: 326,
        wz: 150,
        wy: 0,
        yaw: Math.PI,
        hp: 240,
        maxHp: 240,
        blight: 0,
        blightTimer: 0,
        poison: 0,
        poisonTimer: 0,
        curseTimer: 0,
        searing: 0,
        searingTimer: 0,
        skin: null,
        skinAlpha: 0,
        curseFx: null,
        poisonFx: null,
        dotTick: 0,
        respawnTimer: 0,
      },
    ];
  }

  function resetArena() {
    state.pools = [];
    state.projectiles = [];
    state.worldFx = [];
    state.floatingTexts = [];
    state.hero.fxList = [];
    state.hero.ghosts = [];
    state.hero.wx = 102;
    state.hero.wz = 148;
    state.hero.yaw = 0;
    state.hero.maxHp = state.heroId === 'cleric' ? 122 : 108;
    state.hero.hp = state.hero.maxHp;
    state.hero.maxResource = state.heroId === 'cleric' ? 130 : 120;
    state.hero.resource = state.hero.maxResource;
    state.totalDamage = 0;
    state.eventLog = [];
    spawnLineup();
    emitSnapshot();
  }

  function applyDamage(enemy, rawDmg, opts = {}) {
    if (!enemy || enemy.hp <= 0) return 0;
    let dmg = rawDmg;
    const isUndeadHit = opts.holy && enemy.isUndead;
    if (isUndeadHit) {
      dmg = Math.round(dmg * (opts.undeadMult || 1.35));
    }
    if (opts.isDot && enemy.curseTimer > 0) {
      dmg = Math.round(dmg * 1.35);
    }
    dmg = Math.max(1, Math.round(dmg));

    if (enemy.kind === 'dummy') {
      enemy.hp = Math.max(1, enemy.hp - dmg);
      if (enemy.hp < 120) enemy.hp = enemy.maxHp;
      enemy.targetObj?.hit?.({ push: opts.fromX > enemy.wx ? -1.4 : 1.4, straw: 7 });
    } else {
      enemy.hp = Math.max(0, enemy.hp - dmg);
      if (enemy.hp === 0) enemy.respawnTimer = 2.4;
    }

    enemy.skin = opts.skin || (opts.holy ? 'holy' : 'flash');
    enemy.skinAlpha = 0.85;
    state.totalDamage += dmg;

    const isCrit = Boolean(opts.isCrit || isUndeadHit);
    const col = isUndeadHit ? '#ffe468' : opts.color || '#f4f7ff';
    spawnFloat(enemy.wx, enemy.wz, 28 + Math.random() * 8, `${dmg}${isUndeadHit || opts.isCrit ? '!' : ''}`, {
      isCrit,
      isMinor: Boolean(opts.isMinor),
      color: col,
    });

    if (opts.spark !== false) {
      const sp = createFx(hitSparkMod, { seed: Math.floor(Math.random() * 99) + 1 });
      state.worldFx.push({ wx: enemy.wx, wz: enemy.wz, wy: 14, fx: sp });
    }
    return dmg;
  }

  function getAimTargetPoint(maxDist = 175) {
    const dx = Math.cos(state.hero.yaw);
    const dz = Math.sin(state.hero.yaw);
    return {
      wx: clamp(state.hero.wx + dx * maxDist, 32, SB_W - 32),
      wz: clamp(state.hero.wz + dz * maxDist, 64, SB_H - 18),
    };
  }

  function spawnArrowRay(angle, baseDmg) {
    const arrowFx = createFx(holyArrowMod, { flip: false });
    state.hero.fxList.push({
      fx: arrowFx,
      rotate2d: true,
      angle,
      pivotY: -20,
      noMirror: true,
    });

    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    let piercedCount = 0;
    for (const m of state.enemies) {
      if (m.hp <= 0) continue;
      const dx = m.wx - state.hero.wx;
      const dz = m.wz - state.hero.wz;
      const along = dx * ux + dz * uy;
      const perp = Math.abs(-dx * uy + dz * ux);
      if (along >= -6 && along <= 228 && perp <= 22) {
        piercedCount++;
        const searingBonus = m.searing * 9;
        if (m.searing > 0) m.searing = 0;
        applyDamage(m, baseDmg + searingBonus, {
          holy: true,
          undeadMult: 1.35,
          color: '#ffe468',
          skin: 'holy',
          isCrit: true,
          fromX: state.hero.wx,
        });
      }
    }
    return piercedCount;
  }

  function triggerSkill(slot) {
    const h = state.hero;
    const EFFECT_TO_SLOT = {
      skull_bolt: 1,
      orb_blight: 1,
      radiant_bolt: 1,
      wraith_step: 2,
      angelic_glide: 2,
      hex_sigil: 3,
      solar_piercer: 3,
      plague_miasma: 4,
      sanctuary_well: 4,
      soul_harvest: 5,
      judgement_dawn: 5,
    };
    if (typeof slot === 'string' && EFFECT_TO_SLOT[slot]) {
      slot = EFFECT_TO_SLOT[slot];
    }
    const isCleric = state.heroId === 'cleric';
    const aimYaw = h.yaw;

    if (slot === 'stance') {
      if (isCleric) {
        state.stance = state.stance === 'censer' ? 'holy_bow' : 'censer';
      } else {
        state.stance = state.stance === 'scythe' ? 'staff' : 'scythe';
      }
      logEvent(`${isCleric ? 'Clérigo' : 'Necromante'} alternou arma: ${state.stance}`);
      emitSnapshot();
      return;
    }

    if (isCleric) {
      if (slot === 1 || slot === '1') {
        h.animMode = 'attack';
        h.animTimer = 0.42;
        h.resource = Math.min(h.maxResource, h.resource + 6);
        const speed = 285;
        state.projectiles.push({
          wx: h.wx + Math.cos(aimYaw) * 14,
          wz: h.wz + Math.sin(aimYaw) * 14,
          vx: Math.cos(aimYaw) * speed,
          vz: Math.sin(aimYaw) * speed,
          life: 1.2,
          kind: 'radiant',
          pierce: false,
          hitIds: new Set(),
          fx: createFx(blessingMod, {}),
        });
        logEvent('Clérigo [1] Radiant Bolt (+6 Grace, Searing)');
      } else if (slot === 2 || slot === '2' || slot === 'guard') {
        h.defending = true;
        h.defendTimer = 0.9;
        h.animMode = 'guard';
        h.animTimer = 0.8;
        h.hp = Math.min(h.maxHp, h.hp + 10);
        h.hero?.ghosts;
        h.fxList.push({ fx: createFx(divineShieldMod, { radius: 28 }), layer: 'front' });
        state.worldFx.push({ wx: h.wx, wz: h.wz, wy: 14, fx: createFx(featherBurstMod, {}) });
        spawnFloat(h.wx, h.wz, 34, '+10 HP', { isMinor: true, color: '#78f09c' });
        logEvent('Clérigo [2] Seraphic Ward (+10 HP & Cúpula Prismática)');
      } else if (slot === 3 || slot === '3') {
        state.stance = 'holy_bow';
        h.animMode = 'attack';
        h.animTimer = 0.58;
        h.resource = Math.max(0, h.resource - 18);
        let pierced = spawnArrowRay(aimYaw, 38);
        if (state.masteryLv5) {
          pierced += spawnArrowRay(aimYaw - 0.22, 30);
          pierced += spawnArrowRay(aimYaw + 0.22, 30);
        }
        state.shakeMag = 2.4;
        state.shakeTimer = 0.14;
        logEvent(`Clérigo [3] Flecha Divina perfurou ${pierced} alvo(s)!`);
      } else if (slot === 4 || slot === '4') {
        h.animMode = 'cast';
        h.animTimer = 0.55;
        h.resource = Math.max(0, h.resource - 24);
        const pt = getAimTargetPoint(155);
        state.pools.push({
          kind: 'sanctuary',
          wx: pt.wx,
          wz: pt.wz,
          radius: 74,
          timer: 4.2,
          tick: 0.1,
          fxA: createFx(consecrationMod, { r: 72, fill: '#f6d25a' }),
          fxB: createFx(healAoeMod, { reach: 72 }),
        });
        logEvent('Clérigo [4] Santuário consagrado (Cura AoE + Queima Sagrada)');
      } else if (slot === 5 || slot === '5') {
        h.animMode = 'cast';
        h.animTimer = 0.65;
        h.resource = Math.max(0, h.resource - 38);
        const pt = getAimTargetPoint(165);
        state.worldFx.push({ wx: pt.wx, wz: pt.wz, wy: 0, fx: createFx(holyPillarMod, {}) });
        state.worldFx.push({ wx: pt.wx, wz: pt.wz, wy: 22, fx: createFx(sunburstMod, {}) });
        state.worldFx.push({ wx: pt.wx, wz: pt.wz, wy: 0, fx: createFx(smiteMod, {}) });
        if (state.masteryLv10) {
          const resFx = createFx(resurrectionMod, {});
          resFx.update(1.45);
          h.fxList.push({ fx: resFx });
          state.worldFx.push({ wx: h.wx, wz: h.wz, wy: 0, fx: createFx(haloMod, {}) });
        }
        for (const m of state.enemies) {
          if (m.hp <= 0) continue;
          if (Math.hypot(m.wx - pt.wx, m.wz - pt.wz) <= 95 || state.masteryLv10) {
            applyDamage(m, state.masteryLv10 ? 70 : 54, {
              holy: true,
              undeadMult: 1.6,
              color: '#ffe468',
              skin: 'holy',
              isCrit: true,
              fromX: pt.wx,
            });
          }
        }
        h.hp = Math.min(h.maxHp, h.hp + 18);
        spawnFloat(h.wx, h.wz, 36, '+18 HP', { isMinor: true, color: '#78f09c' });
        state.shakeMag = 3.5;
        state.shakeTimer = 0.22;
        logEvent(`Clérigo [5] ${state.masteryLv10 ? 'Choir of Resurrection' : 'Judgement of Dawn'}!`);
      }
      emitSnapshot();
      return;
    }

    // Necromancer skills
    if (slot === 1 || slot === '1') {
      h.animMode = 'attack';
      h.animTimer = 0.4;
      h.resource = Math.min(h.maxResource, h.resource + 6);
      const speed = 250;
      state.projectiles.push({
        wx: h.wx + Math.cos(aimYaw) * 14,
        wz: h.wz + Math.sin(aimYaw) * 14,
        vx: Math.cos(aimYaw) * speed,
        vz: Math.sin(aimYaw) * speed,
        angle: aimYaw,
        rotate2d: true,
        life: 1.35,
        kind: 'blight',
        pierce: false,
        hitIds: new Set(),
        fx: createFx(skullBoltMod, { flip: false, speed }),
      });
      logEvent('Necromante [1] Raio Caveira (+6 Soul, +Blight & Curse)');
    } else if (slot === 2 || slot === '2' || slot === 'guard') {
      h.defending = true;
      h.defendTimer = 0.9;
      h.animMode = 'guard';
      h.animTimer = 0.75;
      state.worldFx.push({ wx: h.wx, wz: h.wz, wy: 0, fx: createFx(blinkOutMod, {}) });
      state.worldFx.push({ wx: h.wx, wz: h.wz, wy: 0, fx: createFx(blinkInMod, {}) });
      logEvent('Necromante [2] Soul Ward & Wraith Step');
    } else if (slot === 3 || slot === '3') {
      h.animMode = 'cast';
      h.animTimer = 0.52;
      h.resource = Math.max(0, h.resource - 18);
      const pt = getAimTargetPoint(165);
      state.worldFx.push({ wx: pt.wx, wz: pt.wz, wy: 0, fx: createFx(hexSigilMod, {}) });
      state.worldFx.push({ wx: pt.wx, wz: pt.wz, wy: 0, fx: createFx(curseMod, {}) });
      let cursedCount = 0;
      for (const m of state.enemies) {
        if (m.hp <= 0) continue;
        if (Math.hypot(m.wx - pt.wx, m.wz - pt.wz) <= 88) {
          m.curseTimer = 6.5;
          m.curseFx = m.curseFx || createFx(cursedStatusMod, {});
          cursedCount++;
          applyDamage(m, 18, { color: '#d490ff', skin: 'char', fromX: h.wx });
          spawnFloat(m.wx, m.wz, 38, 'CURSED', { isMinor: true, color: '#d490ff' });
        }
      }
      logEvent(`Necromante [3] Hex Sigil amaldiçoou ${cursedCount} inimigo(s) (+35% DoT)`);
    } else if (slot === 4 || slot === '4') {
      h.animMode = 'cast';
      h.animTimer = 0.56;
      h.resource = Math.max(0, h.resource - 26);
      const pt = getAimTargetPoint(165);
      state.pools.push({
        kind: 'miasma',
        wx: pt.wx,
        wz: pt.wz,
        radius: 76,
        timer: 3.1,
        tick: 0.08,
        fxA: createFx(plagueMiasmaMod, { radius: 72 }),
        fxB: createFx(graspingHandsMod, {}),
      });
      logEvent('Necromante [4] Miasma da Peste + Mãos Espectrais');
    } else if (slot === 5 || slot === '5') {
      state.stance = 'scythe';
      h.animMode = 'attack';
      h.animTimer = 0.65;
      h.resource = Math.max(0, h.resource - 34);
      h.fxList.push({
        fx: createFx(scytheReapMod, { flip: false }),
        rotate2d: true,
        angle: aimYaw,
        pivotY: -18,
      });
      const pt = getAimTargetPoint(120);
      state.worldFx.push({ wx: h.wx, wz: h.wz, wy: 0, fx: createFx(soulDrainMod, {}) });
      state.worldFx.push({ wx: pt.wx, wz: pt.wz, wy: 0, fx: createFx(eclipseMod, {}) });
      if (state.masteryLv10) {
        state.worldFx.push({ wx: pt.wx, wz: pt.wz, wy: 0, fx: createFx(blackHoleMod, {}) });
        state.worldFx.push({ wx: pt.wx, wz: pt.wz, wy: 0, fx: createFx(darkExplosionMod, {}) });
      }
      let harvested = 0;
      for (const m of state.enemies) {
        if (m.hp <= 0) continue;
        if (Math.hypot(m.wx - pt.wx, m.wz - pt.wz) <= 105 || Math.hypot(m.wx - h.wx, m.wz - h.wz) <= 135) {
          const stacks = m.blight + m.poison + (m.curseTimer > 0 ? 2 : 0);
          const burst = 28 + stacks * 15;
          applyDamage(m, burst, {
            color: stacks > 0 ? '#9efcd0' : '#d490ff',
            skin: 'char',
            isCrit: stacks >= 2,
            fromX: h.wx,
          });
          m.blight = Math.max(0, m.blight - 2);
          m.poison = Math.max(0, m.poison - 2);
          harvested++;
        }
      }
      if (harvested > 0) {
        h.hp = Math.min(h.maxHp, h.hp + 16);
        h.resource = Math.min(h.maxResource, h.resource + 22);
        spawnFloat(h.wx, h.wz, 36, '+16 HP', { isMinor: true, color: '#9efcd0' });
      }
      state.shakeMag = 3.2;
      state.shakeTimer = 0.2;
      logEvent(`Necromante [5] Soul Harvest ceifou ${harvested} inimigo(s)!`);
    }
    emitSnapshot();
  }

  function step(dt) {
    state.clock += dt;
    const h = state.hero;

    if (state.shakeTimer > 0) {
      state.shakeTimer = Math.max(0, state.shakeTimer - dt);
      if (state.shakeTimer === 0) state.shakeMag = 0;
    }
    if (h.defendTimer > 0) {
      h.defendTimer -= dt;
      if (h.defendTimer <= 0) h.defending = false;
    }
    if (h.animTimer > 0) {
      h.animTimer -= dt;
      if (h.animTimer <= 0) h.animMode = h.defending ? 'guard' : 'idle';
    }
    h.resource = Math.min(h.maxResource, h.resource + dt * 5);

    if (state.autoDemo) {
      state.demoTimer += dt;
      if (state.demoTimer >= 1.75) {
        state.demoTimer = 0;
        const seq = [1, 3, 4, 5, 2];
        triggerSkill(seq[state.demoStep % seq.length]);
        state.demoStep++;
      }
    }

    // Companion assist pulse
    state.companionFx?.update(dt);
    state.companionTimer -= dt;
    if (state.companionTimer <= 0) {
      state.companionTimer = 5.5;
      const alive = state.enemies.find((m) => m.hp > 0);
      if (alive) {
        if (state.heroId === 'cleric') {
          h.hp = Math.min(h.maxHp, h.hp + 6);
          alive.searing = Math.min(5, alive.searing + 1);
          alive.searingTimer = 6.0;
          spawnFloat(h.wx, h.wz, 38, '+6 HP', { isMinor: true, color: '#fff3a8' });
        } else {
          applyDamage(alive, 5, { color: '#9efcd0', isMinor: true, spark: false });
          if (alive.curseTimer > 0) alive.curseTimer += 1.5;
        }
      }
    }

    // Hero Lv5 Necro Skulls orbit
    if (state.heroId === 'necromancer' && state.masteryLv5) {
      if (!state.necroSkullsFx) state.necroSkullsFx = createFx(necroSkullsMod, {});
      state.necroSkullsFx.update(dt);
    }

    // Update hero FX
    for (let i = h.fxList.length - 1; i >= 0; i--) {
      const fx = h.fxList[i].fx ?? h.fxList[i];
      fx.update(dt);
      if (fx.done?.()) h.fxList.splice(i, 1);
    }

    // Update projectiles
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      p.life -= dt;
      p.wx += p.vx * dt;
      p.wz += p.vz * dt;
      p.fx.update(dt);
      let hit = false;
      for (const m of state.enemies) {
        if (m.hp <= 0 || p.hitIds.has(m.id)) continue;
        if (Math.hypot(m.wx - p.wx, m.wz - p.wz) <= 18) {
          p.hitIds.add(m.id);
          if (p.kind === 'radiant') {
            m.searing = Math.min(5, m.searing + 1);
            m.searingTimer = 6;
            applyDamage(m, 13, { holy: true, undeadMult: 1.35, color: '#ffe468', fromX: h.wx });
          } else {
            m.blight = Math.min(5, m.blight + 1);
            m.blightTimer = 6;
            m.curseTimer = Math.max(m.curseTimer, 4.0);
            m.curseFx = m.curseFx || createFx(cursedStatusMod, {});
            applyDamage(m, 13, { color: '#9efcd0', skin: 'char', fromX: h.wx });
          }
          hit = true;
          break;
        }
      }
      if (hit || p.life <= 0 || p.wx < 0 || p.wx > SB_W || p.wz < 40 || p.wz > SB_H) {
        state.projectiles.splice(i, 1);
      }
    }

    // Update pools (Sanctuary / Plague Miasma)
    for (let i = state.pools.length - 1; i >= 0; i--) {
      const pl = state.pools[i];
      pl.timer -= dt;
      pl.tick -= dt;
      pl.fxA?.update(dt);
      pl.fxB?.update(dt);
      if (pl.tick <= 0) {
        pl.tick = pl.kind === 'sanctuary' ? 0.55 : 0.5;
        if (pl.kind === 'sanctuary' && Math.hypot(h.wx - pl.wx, h.wz - pl.wz) <= pl.radius + 35) {
          h.hp = Math.min(h.maxHp, h.hp + 8);
          spawnFloat(h.wx, h.wz, 34, '+8 HP', { isMinor: true, color: '#78f09c' });
          state.worldFx.push({ wx: h.wx, wz: h.wz, wy: 0, fx: createFx(healMod, {}) });
        }
        for (const m of state.enemies) {
          if (m.hp <= 0) continue;
          if (Math.hypot(m.wx - pl.wx, m.wz - pl.wz) <= pl.radius) {
            if (pl.kind === 'sanctuary') {
              applyDamage(m, 14, { holy: true, undeadMult: 1.35, isMinor: true, color: '#ffe468', spark: false });
            } else {
              m.poison = Math.min(5, m.poison + 1);
              m.poisonTimer = 4.5;
              m.blight = Math.min(5, m.blight + 1);
              m.blightTimer = 5.0;
              applyDamage(m, 9, { isDot: true, isMinor: true, color: '#8eff9c', skin: 'poison', spark: false });
            }
          }
        }
      }
      if (pl.timer <= 0) state.pools.splice(i, 1);
    }

    // Update enemies (DoT ticks, flash fade, target wobble, respawn)
    for (const m of state.enemies) {
      if (m.skinAlpha > 0) m.skinAlpha = Math.max(0, m.skinAlpha - dt * 3.8);
      m.targetObj?.step?.(dt);
      if (m.hp <= 0) {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          m.hp = m.maxHp;
          m.blight = 0;
          m.poison = 0;
          m.curseTimer = 0;
          m.searing = 0;
          m.curseFx = null;
          m.poisonFx = null;
        }
        continue;
      }
      if (m.curseTimer > 0) {
        m.curseTimer = Math.max(0, m.curseTimer - dt);
        m.curseFx?.update(dt);
        if (m.curseTimer === 0) m.curseFx = null;
      }
      if (m.poisonTimer > 0) {
        m.poisonTimer = Math.max(0, m.poisonTimer - dt);
        m.poisonFx?.update(dt);
        if (m.poisonTimer === 0) {
          m.poison = 0;
          m.poisonFx = null;
        }
      }
      if (m.blightTimer > 0) {
        m.blightTimer = Math.max(0, m.blightTimer - dt);
        if (m.blightTimer === 0) m.blight = 0;
      }
      if (m.searingTimer > 0) {
        m.searingTimer = Math.max(0, m.searingTimer - dt);
        if (m.searingTimer === 0) m.searing = 0;
      }
      if (m.blight > 0 || m.poison > 0) {
        m.dotTick += dt;
        if (m.dotTick >= 0.65) {
          m.dotTick = 0;
          const dotDmg = m.blight * 4 + m.poison * 5;
          applyDamage(m, dotDmg, { isDot: true, isMinor: true, color: m.curseTimer > 0 ? '#d89eff' : '#8ef79e', spark: false });
        }
      }
    }

    for (let i = state.worldFx.length - 1; i >= 0; i--) {
      const fx = state.worldFx[i].fx ?? state.worldFx[i];
      fx.update(dt);
      if (fx.done?.()) state.worldFx.splice(i, 1);
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.age += dt;
      ft.wx += ft.vx * dt;
      ft.wy += ft.vy * dt;
      ft.vy *= 0.92;
      if (ft.age >= ft.duration) state.floatingTexts.splice(i, 1);
    }

    renderOnce();
  }

  function renderOnce() {
    clearFrame(frame);
    frame.color.set(bg);

    const sxOff = state.shakeMag > 0 ? Math.round((Math.random() - 0.5) * state.shakeMag * 2) : 0;
    const syOff = state.shakeMag > 0 ? Math.round((Math.random() - 0.5) * state.shakeMag * 2) : 0;

    // 1. Ground pools
    for (const pl of state.pools) {
      if (pl.fxA) drawFxRotatedOrDirect(frame, pl.fxA, pl.wx + sxOff, pl.wz + syOff);
      if (pl.fxB) drawFxRotatedOrDirect(frame, pl.fxB, pl.wx + sxOff, pl.wz + syOff);
    }

    // 2. Subtle Holy Arrow / aim line reticle on ground
    const ux = Math.cos(state.hero.yaw);
    const uy = Math.sin(state.hero.yaw);
    const reticleCol = state.heroId === 'cleric' ? GEAR.goldMid : GEAR.blightCore;
    for (let d = 22; d <= 225; d += 12) {
      const rx = Math.round(state.hero.wx + ux * d + sxOff);
      const rz = Math.round(state.hero.wz + uy * d + syOff);
      putPixel(frame, rx, rz, reticleCol, 0.55, null, false);
    }

    // 3. Y-sorted actors + worldFx
    const list = [];
    list.push({ type: 'hero', wz: state.hero.wz, data: state.hero });
    for (const m of state.enemies) {
      if (m.hp > 0) list.push({ type: 'enemy', wz: m.wz, data: m });
    }
    for (const wf of state.worldFx) {
      list.push({ type: 'worldFx', wz: wf.wz ?? 0, data: wf });
    }
    for (const pr of state.projectiles) {
      list.push({ type: 'proj', wz: pr.wz, data: pr });
    }
    list.sort((a, b) => a.wz - b.wz);

    for (const item of list) {
      if (item.type === 'hero') {
        const h = item.data;
        const sx = Math.round(h.wx + sxOff);
        const sy = Math.round(h.wz - h.wy + syOff);
        drawGroundShadow(frame, sx, sy, 10, 4.5, 115);
        for (const f of h.fxList) drawFxRotatedOrDirect(frame, f, sx, sy, 'back');
        if (state.heroId === 'necromancer' && state.masteryLv5 && state.necroSkullsFx) {
          drawFxRotatedOrDirect(frame, state.necroSkullsFx, sx, sy, 'back');
        }
        const pose = resolveAnimPose(state.heroId, state.stance, h.animMode, state.clock, h.yaw);
        renderPrototypeHero(frame, sx, sy, {
          heroId: state.heroId,
          yaw: h.yaw,
          stance: state.stance,
          rarity: state.rarity,
          defending: h.defending,
          pose,
          clock: state.clock,
        });
        for (const f of h.fxList) drawFxRotatedOrDirect(frame, f, sx, sy, 'front');
        if (state.heroId === 'necromancer' && state.masteryLv5 && state.necroSkullsFx) {
          drawFxRotatedOrDirect(frame, state.necroSkullsFx, sx, sy, 'front');
        }
        // Orbiting companion beside hero
        const compAngle = state.clock * 1.4;
        const cx = sx - 20 + Math.cos(compAngle) * 5;
        const cy = sy - 28 + Math.sin(compAngle) * 3;
        drawFxRotatedOrDirect(frame, state.companionFx, cx, cy);
      } else if (item.type === 'enemy') {
        const m = item.data;
        const sx = Math.round(m.wx + sxOff);
        const sy = Math.round(m.wz + syOff);
        drawGroundShadow(frame, sx, sy, 9, 4, 105);
        if (m.targetObj) {
          m.targetObj.draw(frame.color, frame.w, frame.h, sx, sy, true);
          m.targetObj.drawStraw(frame.color, frame.w, frame.h, sx, sy, true);
        } else {
          const mobPose = { ...STAND, face: 1, yaw: m.yaw };
          const showSkin = m.skinAlpha > 0.05 ? m.skin : m.poison > 0 ? 'poison' : m.blight > 0 ? 'shadow' : null;
          const showSkinA = m.skinAlpha > 0.05 ? m.skinAlpha : showSkin ? 0.42 : 0;
          renderPrototypeHero(frame, sx, sy, {
            heroId: m.weaponType,
            yaw: m.yaw,
            pose: mobPose,
            paletteMap: m.kind === 'cultist' ? HERO_PALETTES.cultist : HERO_PALETTES.skeleton,
            skin: showSkin,
            skinAlpha: showSkinA,
          });
        }
        if (m.curseFx) drawFxRotatedOrDirect(frame, m.curseFx, sx, sy);
        if (m.poison > 0 || m.blight > 0) {
          for (let b = 0; b < 3; b++) {
            const ph = state.clock * 3.4 + b * 2.1 + sx * 0.1;
            const bx0 = Math.round(sx + Math.sin(ph * 1.3) * 6);
            const by0 = Math.round(sy - 4 - ((ph * 7) % 24));
            putPixel(frame, bx0, by0, b === 0 ? GEAR.blightBright : GEAR.blightCore, 0.9, null, false);
            addLightPixel(frame, bx0, by0, GEAR.blightCore & 0xffffff, 0.35);
          }
        }

        // Compact HP bar + micro status tag
        const barW = 24;
        const bx = sx - 12;
        const by = sy - 42;
        const fillW = Math.round((m.hp / m.maxHp) * (barW - 2));
        for (let py = by; py < by + 4; py++) {
          for (let px = bx; px < bx + barW; px++) {
            const border = py === by || py === by + 3 || px === bx || px === bx + barW - 1;
            const c = border ? GEAR.ink : px - bx - 1 < fillW ? (m.isUndead ? hex('#e04646') : hex('#54bd6e')) >>> 0 : hex('#1d1724') >>> 0;
            putPixel(frame, px, py, c, 1, null, true);
          }
        }
        const tags = [];
        if (m.curseTimer > 0) tags.push('HEX');
        if (m.blight > 0) tags.push(`B${m.blight}`);
        if (m.poison > 0) tags.push(`P${m.poison}`);
        if (m.searing > 0) tags.push(`S${m.searing}`);
        if (tags.length > 0) {
          drawPixelText(frame, tags.join(' '), sx, by - 7, m.curseTimer > 0 ? GEAR.soulViolet : GEAR.goldHi, false, 0.95);
        }
      } else if (item.type === 'worldFx') {
        const wf = item.data;
        drawFxRotatedOrDirect(frame, wf, (wf.wx ?? 0) + sxOff, (wf.wz ?? 0) - (wf.wy ?? 0) + syOff);
      } else if (item.type === 'proj') {
        const pr = item.data;
        if (pr.rotate2d && Number.isFinite(pr.angle)) {
          drawFxRotatedOrDirect(
            frame,
            { fx: pr.fx, rotate2d: true, angle: pr.angle, pivotY: 0 },
            pr.wx + sxOff,
            pr.wz - 14 + syOff
          );
        } else {
          drawFxRotatedOrDirect(frame, pr.fx, pr.wx + sxOff, pr.wz - 14 + syOff);
        }
      }
    }

    // 4. Compact 5-7px floating numbers
    for (const ft of state.floatingTexts) {
      const u = clamp(ft.age / ft.duration, 0, 1);
      const a = u > 0.68 ? clamp(1 - (u - 0.68) / 0.32, 0, 1) : 1;
      const sx = Math.round(ft.wx + sxOff);
      const sy = Math.round(ft.wz - ft.wy + syOff) - (ft.isCrit ? 7 : 5);
      drawPixelText(frame, ft.text, sx, sy, ft.color, ft.isCrit && !ft.isMinor, a);
    }

    composite(frame, imgData.data, bg, 1.0);
    ctx.putImageData(imgData, 0, 0);
  }

  function getSnapshot() {
    return {
      heroId: state.heroId,
      stance: state.stance,
      rarity: state.rarity,
      masteryLv5: state.masteryLv5,
      masteryLv10: state.masteryLv10,
      autoDemo: state.autoDemo,
      hp: Math.round(state.hero.hp),
      maxHp: state.hero.maxHp,
      resource: Math.round(state.hero.resource),
      maxResource: state.hero.maxResource,
      resourceName: state.heroId === 'cleric' ? 'GRACE' : 'SOUL',
      yaw: state.hero.yaw,
      angleDeg: Math.round((((state.hero.yaw * 180) / Math.PI) + 360) % 360),
      totalDamage: state.totalDamage,
      activeFxCount: state.worldFx.length + state.pools.length + state.projectiles.length + state.hero.fxList.length,
      enemies: state.enemies.map((e) => ({
        id: e.id,
        name: e.name,
        hp: Math.round(e.hp),
        maxHp: e.maxHp,
        isUndead: e.isUndead,
        blight: e.blight,
        poison: e.poison,
        cursed: e.curseTimer > 0,
        searing: e.searing,
      })),
      log: state.eventLog.slice(),
    };
  }

  let snapshotAccum = 0;
  function emitSnapshot() {
    onEvent?.(getSnapshot());
  }

  function setHero(heroId) {
    if (heroId !== 'necromancer' && heroId !== 'cleric') return;
    state.heroId = heroId;
    state.stance = heroId === 'cleric' ? 'censer' : 'scythe';
    state.companionFx = createCompanionFx(heroId);
    state.necroSkullsFx = heroId === 'necromancer' && state.masteryLv5 ? createFx(necroSkullsMod, {}) : null;
    resetArena();
  }

  function setStance(stance) {
    state.stance = stance;
    renderOnce();
    emitSnapshot();
  }

  function setRarity(rarity) {
    state.rarity = rarity || 'common';
    renderOnce();
    emitSnapshot();
  }

  function setMastery(keyOrObj, val) {
    if (typeof keyOrObj === 'object' && keyOrObj !== null) {
      if (keyOrObj.lv5 !== undefined) state.masteryLv5 = Boolean(keyOrObj.lv5);
      if (keyOrObj.lv10 !== undefined) state.masteryLv10 = Boolean(keyOrObj.lv10);
    } else if (keyOrObj === 'lv5') {
      state.masteryLv5 = Boolean(val);
    } else if (keyOrObj === 'lv10') {
      state.masteryLv10 = Boolean(val);
    }
    state.necroSkullsFx = state.heroId === 'necromancer' && state.masteryLv5 ? createFx(necroSkullsMod, {}) : null;
    renderOnce();
    emitSnapshot();
  }

  function setAimAngle(rad) {
    state.hero.yaw = snapYaw(rad);
    renderOnce();
  }

  function setAutoDemo(enabled) {
    state.autoDemo = Boolean(enabled);
    state.demoTimer = 0;
    emitSnapshot();
  }

  function onPointerMove(e) {
    const rect = canvas.getBoundingClientRect?.();
    if (!rect || !rect.width || !rect.height) return;
    const cx = ((e.clientX - rect.left) / rect.width) * SB_W;
    const cy = ((e.clientY - rect.top) / rect.height) * SB_H;
    state.hero.yaw = snapYaw(Math.atan2(cy - state.hero.wz, cx - state.hero.wx));
  }

  function onPointerDown(e) {
    onPointerMove(e);
    triggerSkill(e.button === 2 ? 3 : 1);
  }

  if (typeof canvas.addEventListener === 'function') {
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
  }

  let rafId = 0;
  let lastTs = 0;
  function loop(ts) {
    if (!rafId) return;
    const dt = lastTs ? clamp((ts - lastTs) / 1000, 0.004, 0.05) : 1 / 60;
    lastTs = ts;
    step(dt);
    snapshotAccum += dt;
    if (snapshotAccum >= 0.16) {
      snapshotAccum = 0;
      emitSnapshot();
    }
    rafId = globalThis.requestAnimationFrame(loop);
  }

  function start() {
    if (rafId || typeof globalThis.requestAnimationFrame !== 'function') {
      renderOnce();
      return;
    }
    lastTs = 0;
    rafId = globalThis.requestAnimationFrame(loop);
  }

  function stop() {
    if (rafId && typeof globalThis.cancelAnimationFrame === 'function') {
      globalThis.cancelAnimationFrame(rafId);
    }
    rafId = 0;
  }

  function destroy() {
    stop();
    if (typeof canvas.removeEventListener === 'function') {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    }
  }

  spawnLineup();
  renderOnce();
  return {
    setHero,
    setStance,
    setRarity,
    setMastery,
    setAimAngle,
    setAutoDemo,
    triggerSkill,
    spawnLineup,
    resetArena,
    step,
    renderOnce,
    start,
    stop,
    destroy,
    getSnapshot,
  };
}
