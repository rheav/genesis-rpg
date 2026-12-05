import {
  createFrame,
  clearFrame,
  posed,
  skeleton,
  FONTS,
  textWidth,
  STAND,
  SKINS,
  DUMMY_PAL,
  hex,
  mix,
  clamp,
  rand,
} from '../../vendor/pixelfx/src/core/index.js';
import { FRAME_W, FRAME_H, Z_SCALE, MIN_FRAME_W, MAX_FRAME_W } from './camera.js';
import { getSprite, getTile, blitBuffer } from './assets.js';
import { ORGANIC_HERO_IDS, renderOrganicHero } from './organicSprites.js';
import { drawMinimapEvents } from './renderer/minimapEvents.js';
import { compositeOpaque } from './renderer/composite.js';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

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

const SYMBOL_UINT32 = Object.fromEntries([
  ...Object.entries(DUMMY_PAL).map(([k, v]) => [k, hex(v) >>> 0]),
  ...Object.entries(STEEL_HEX).map(([k, v]) => [k, hex(v) >>> 0]),
]);

const SHADOW_RGB = hex('#080610') & 0xffffff;
const GHOST_DEFAULT = hex('#8fb4ff') >>> 0;

const GEAR = {
  ink: hex('#0e0c14') >>> 0,
  steelHi: hex('#ffffff') >>> 0,
  steelA: hex('#e8edf6') >>> 0,
  steelB: hex('#9fb0cc') >>> 0,
  steelD: hex('#5a6782') >>> 0,
  goldHi: hex('#fff3a8') >>> 0,
  gold: hex('#ffd84a') >>> 0,
  goldD: hex('#b8862a') >>> 0,
  grip: hex('#7a3a2a') >>> 0,
  gripD: hex('#4a2018') >>> 0,
  wood: hex('#7c4e2b') >>> 0,
  woodD: hex('#4c2d17') >>> 0,

  plumeHi: hex('#ff595e') >>> 0,
  plumeMid: hex('#c92a38') >>> 0,
  plumeDark: hex('#781622') >>> 0,
  shieldRed: hex('#9e2434') >>> 0,
  shieldRedD: hex('#6e1522') >>> 0,

  hatHi: hex('#4a5db5') >>> 0,
  hatMid: hex('#2d3a7c') >>> 0,
  hatDark: hex('#1a224d') >>> 0,
  robeInk: hex('#14091f') >>> 0,
  robeHi: hex('#9248cc') >>> 0,
  robeMid: hex('#6a2e9e') >>> 0,
  robeDark: hex('#3e1b63') >>> 0,
  robeDeep: hex('#27103f') >>> 0,
  beardHi: hex('#ffffff') >>> 0,
  beardMid: hex('#e2e9f2') >>> 0,
  beardDark: hex('#9fb0c7') >>> 0,
  beltHi: hex('#8a5730') >>> 0,
  beltMid: hex('#5e371c') >>> 0,
  beltDark: hex('#3a200e') >>> 0,
  buckleHi: hex('#eef5ff') >>> 0,
  buckleMid: hex('#9aa8bd') >>> 0,
  gnarlHi: hex('#8a5b35') >>> 0,
  gnarlMid: hex('#5d3a20') >>> 0,
  gnarlDark: hex('#361f10') >>> 0,
  crystCore: hex('#e8fcff') >>> 0,
  crystBright: hex('#6be5ff') >>> 0,
  crystMid: hex('#28a2eb') >>> 0,
  crystDark: hex('#1458a6') >>> 0,
  orbCore: hex('#ffffff') >>> 0,
  orbBright: hex('#8ae8ff') >>> 0,
  orbMid: hex('#3cb8f0') >>> 0,
  orbRim: hex('#7a48e8') >>> 0,

  boneHi: hex('#f0e7cf') >>> 0,
  boneMid: hex('#c8bca0') >>> 0,
  boneDark: hex('#8a7f68') >>> 0,
  rust: hex('#7c2c24') >>> 0,

  cowlHi: hex('#8a2232') >>> 0,
  cowlMid: hex('#561522') >>> 0,
  cowlDark: hex('#2b111c') >>> 0,
  emberHi: hex('#fff09a') >>> 0,
  emberMid: hex('#ff7b24') >>> 0,
  emberDark: hex('#c4281c') >>> 0,

  rangerHi: hex('#4aa873') >>> 0,
  rangerMid: hex('#2f7852') >>> 0,
  rangerDark: hex('#1d4a34') >>> 0,
  rangerDeep: hex('#112c1f') >>> 0,
  leatherHi: hex('#7d4d2c') >>> 0,
  leatherMid: hex('#54321c') >>> 0,
  leatherDark: hex('#2e1a0d') >>> 0,
  featherRed: hex('#e85845') >>> 0,
  bowString: hex('#f2e2a0') >>> 0,
  eyeEmerald: hex('#82ff9e') >>> 0,

  apronHi: hex('#855533') >>> 0,
  apronMid: hex('#59361e') >>> 0,
  apronDark: hex('#331c0d') >>> 0,
  alchHi: hex('#44b57c') >>> 0,
  alchMid: hex('#257d56') >>> 0,
  alchDark: hex('#164a35') >>> 0,
  alchFlask: hex('#56f0d8') >>> 0,
  alchFlaskHi: hex('#e0fff9') >>> 0,
  cmdHi: hex('#e04646') >>> 0,
  cmdMid: hex('#9c222a') >>> 0,
  cmdDark: hex('#571018') >>> 0,

  palTabardHi: hex('#ffffff') >>> 0,
  palTabardMid: hex('#e8ecf5') >>> 0,
  palTabardDark: hex('#b5c0d4') >>> 0,
  palCrimsonHi: hex('#e03b44') >>> 0,
  palCrimsonMid: hex('#a61e2b') >>> 0,
  palCrimsonDark: hex('#5e0f18') >>> 0,
  palHaloCore: hex('#fff7c8') >>> 0,
  palHaloMid: hex('#ffd24c') >>> 0,
  palHaloDark: hex('#d48a1e') >>> 0,
  palCoreHi: hex('#d8f8ff') >>> 0,
  palCoreMid: hex('#34a4f4') >>> 0,
  palCoreDark: hex('#1b589c') >>> 0,

  necroHi: hex('#4f366e') >>> 0,
  necroMid: hex('#2e1c47') >>> 0,
  necroDark: hex('#1a0e2b') >>> 0,
  necroDeep: hex('#0f071a') >>> 0,
  blightBright: hex('#9efcd0') >>> 0,
  blightCore: hex('#4ee69e') >>> 0,
  blightDark: hex('#1d6e4c') >>> 0,
  soulViolet: hex('#c78cff') >>> 0,
  necroCyan: hex('#8affef') >>> 0,

  ivoryHi: hex('#fffdf5') >>> 0,
  ivoryMid: hex('#ece4cf') >>> 0,
  ivoryDark: hex('#b5ab94') >>> 0,
  azureHi: hex('#78ccff') >>> 0,
  azureMid: hex('#3b82d6') >>> 0,
  azureDark: hex('#1b4585') >>> 0,
  holyWhite: hex('#ffffff') >>> 0,
  bowLightStr: hex('#e8fbff') >>> 0,
};

const ELEMENT_AURA = {
  fire: { edge: hex('#ff9c3b') >>> 0, core: hex('#fff0a6') >>> 0, glow: hex('#ff6d29') & 0xffffff },
  ice: { edge: hex('#5ce6ff') >>> 0, core: hex('#e8fcff') >>> 0, glow: hex('#3ec8ff') & 0xffffff },
  lightning: { edge: hex('#b56eff') >>> 0, core: hex('#f2dbff') >>> 0, glow: hex('#9b4dff') & 0xffffff },
  blood: { edge: hex('#e8304a') >>> 0, core: hex('#ff9ea8') >>> 0, glow: hex('#d91c38') & 0xffffff },
};

const RARITY_COLORS = {
  common: { main: hex('#dce4f0') >>> 0, hi: hex('#ffffff') >>> 0, glow: hex('#b8c7dc') & 0xffffff },
  rare: { main: hex('#4ca6ff') >>> 0, hi: hex('#b8e2ff') >>> 0, glow: hex('#3b8ef5') & 0xffffff },
  epic: { main: hex('#c25bff') >>> 0, hi: hex('#f0c2ff') >>> 0, glow: hex('#a642eb') & 0xffffff },
  legendary: { main: hex('#ffb830') >>> 0, hi: hex('#fff3b0') >>> 0, glow: hex('#ff9c1a') & 0xffffff },
};

const NPC_PALETTES = {
  blacksmith: {
    A: '#ebb48c',
    B: '#d49068',
    C: '#a36548',
    D: '#6e3f2d',
    E: '#5c4134',
    F: '#3f2b22',
    G: '#2a1c17',
    J: '#1c120e',
  },
  alchemist: {
    A: '#f5cfa8',
    B: '#52c48c',
    C: '#2f9668',
    D: '#1d6647',
    E: '#257d56',
    F: '#194f3a',
    G: '#113628',
    J: '#1c1222',
  },
  commander: {
    A: '#f2e0a8',
    B: '#e04e48',
    C: '#b0282e',
    D: '#781822',
    E: '#808ca6',
    F: '#4e5870',
    G: '#303647',
    J: '#1e222e',
  },
};

const NPC_BADGE_GLYPHS = {
  '!': ['010', '010', '010', '000', '010'],
  '?': ['111', '001', '010', '000', '010'],
};

const PIL_THEMES = {
  courtyard: {
    ink: hex('#0c0a14') >>> 0,
    hi: hex('#5a5373') >>> 0,
    lit: hex('#47415c') >>> 0,
    mid: hex('#363147') >>> 0,
    dark: hex('#262233') >>> 0,
    deep: hex('#1a1724') >>> 0,
    rune: hex('#4e75a3') >>> 0,
    moss: hex('#284635') >>> 0,
    mossD: hex('#1b3024') >>> 0,
  },
  crypt: {
    ink: hex('#09101f') >>> 0,
    hi: hex('#78a8cf') >>> 0,
    lit: hex('#4b759c') >>> 0,
    mid: hex('#325173') >>> 0,
    dark: hex('#203552') >>> 0,
    deep: hex('#132238') >>> 0,
    rune: hex('#8ae8ff') >>> 0,
    moss: hex('#9de0ff') >>> 0,
    mossD: hex('#4e98c9') >>> 0,
  },
  sanctum: {
    ink: hex('#0a0614') >>> 0,
    hi: hex('#5e4687') >>> 0,
    lit: hex('#453269') >>> 0,
    mid: hex('#30214d') >>> 0,
    dark: hex('#211636') >>> 0,
    deep: hex('#140c24') >>> 0,
    rune: hex('#b57aff') >>> 0,
    moss: hex('#7542b8') >>> 0,
    mossD: hex('#49247a') >>> 0,
  },
};

const DESTR = {
  ink: hex('#0e0c14') >>> 0,
  woodHi: hex('#c48a52') >>> 0,
  woodLit: hex('#9e6839') >>> 0,
  woodMid: hex('#754825') >>> 0,
  woodDark: hex('#4d2d16') >>> 0,
  barrelHi: hex('#d9463e') >>> 0,
  barrelMid: hex('#a62826') >>> 0,
  barrelDark: hex('#691519') >>> 0,
  ironHi: hex('#9ca8bd') >>> 0,
  ironMid: hex('#5b6478') >>> 0,
  ironDark: hex('#343947') >>> 0,
  hazardHi: hex('#fff099') >>> 0,
  hazardGlow: hex('#ff6d29') >>> 0,
};

const HP_INK = hex('#0b0a14') >>> 0;
const HP_BG = hex('#1d1626') >>> 0;
const HP_FILL = hex('#d93040') >>> 0;
const HP_HI = hex('#ff7078') >>> 0;

const POSTURE_FILL = hex('#ebae34') >>> 0;
const POSTURE_HI = hex('#ffe682') >>> 0;
const STAGGER_FILL = hex('#62e2ff') >>> 0;
const STAGGER_HI = hex('#ffffff') >>> 0;

const ENRAGE_RIM = hex('#ff3048') >>> 0;

const TEL_FILL_RGB = hex('#ff3244') & 0xffffff;
const TEL_HOT_RGB = hex('#ff9c42') & 0xffffff;
const TEL_EDGE = hex('#ff6854') >>> 0;
const TEL_BRIGHT = hex('#ffd2a6') >>> 0;

const AIM_DEFAULT = hex('#7cf2ff') >>> 0;
const AIM_CORE = hex('#ffffff') >>> 0;

const INTERACT_RING_DEFAULT = hex('#ffe066') >>> 0;
const INTERACT_RING_CORE = hex('#fff7c2') >>> 0;
const KEYCAP_INK = hex('#0e0c14') >>> 0;
const KEYCAP_FACE = hex('#f7e6a3') >>> 0;
const KEYCAP_HI = hex('#fffbe6') >>> 0;
const KEYCAP_SHADE = hex('#c99a3b') >>> 0;
const KEYCAP_GLYPH = hex('#1c1226') >>> 0;
const WORLD_VOID_COL = hex('#100d18') >>> 0;

const AUTO_ANIM_FPS = {
  ts_water_foam: 7,
  ts_water_rock_1: 6,
  ts_water_rock_2: 6,
  ts_water_rock_3: 6,
  ts_water_rock_4: 6,
  ts_pine_tree: 4.5,
  ts_sheep: 6,
  ts_watchtower_blue: 7,
  ts_watchtower_red: 7,
  dungeon_spout_lava: 8,
  dungeon_spout_lava_compact: 8,
  dungeon_spout_water: 8,
  dungeon_coin: 8,
  dungeon_heart: 6,
  dungeon_bomb: 8,
};

const FLAT_GROUND_SPRITES = new Set([
  'ts_water_foam',
  'ts_water_rock_1',
  'ts_water_rock_2',
  'ts_water_rock_3',
  'ts_water_rock_4',
  'ts_bridge_h',
  'ts_bridge_v',
  'ts_bridge_shadow_tile',
  'ts_bridge_plank_broken',
  'ts_bridge_plank_broken_2',
  'ts_bridge_rubble_corner',
  'ts_tile_shadow',
  'dungeon_spikes',
  'dungeon_stairs_down',
  'dungeon_pit',
  'dungeon_ladder_pit',
  'dungeon_skull_floor',
  'dungeon_button_red',
  'dungeon_button_blue',
]);

const NO_SHADOW_SPRITES = new Set([
  'ts_grass_tufts',
  'ts_sand_tufts',
  'ts_bone_diag',
  'ts_bone_upright',
  'dungeon_banner_red',
  'dungeon_banner_blue',
  'dungeon_banner_green',
  'dungeon_banner_gold',
  'dungeon_wall_top_cap',
  'dungeon_wall_edge_left',
  'dungeon_wall_pillar',
  'dungeon_spout_lava',
  'dungeon_spout_lava_compact',
  'dungeon_spout_water',
  'dungeon_spout_slime',
  'dungeon_arch_tall',
  'dungeon_gate_corridor_full',
  'dungeon_gate_tall_shadow',
  'dungeon_door_closed',
  'dungeon_door_open',
  'dungeon_door_arch_closed',
  'dungeon_door_arch_open',
]);

const KEY_GLYPHS = {
  E: ['11111', '10000', '11110', '10000', '11111'],
  F: ['11111', '10000', '11110', '10000', '10000'],
  Q: ['01110', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '11110', '10100', '10010'],
  X: ['10001', '01010', '00100', '01010', '10001'],
  ' ': ['00000', '01110', '11111', '01110', '00000'],
};

const PAL_CACHE = new WeakMap();
const PILLAR_CACHE = new WeakMap();
const DESTR_CACHE = new Map();

function toUint32Color(v) {
  if (typeof v === 'number') return v >>> 0;
  if (typeof v === 'string') return hex(v) >>> 0;
  return 0;
}

function normalizePaletteMap(paletteMap) {
  if (!paletteMap) return null;
  let norm = PAL_CACHE.get(paletteMap);
  if (norm) return norm;

  norm = new Map();
  if (paletteMap instanceof Map) {
    for (const [k, v] of paletteMap.entries()) {
      const ku = typeof k === 'string' && SYMBOL_UINT32[k] !== undefined ? SYMBOL_UINT32[k] : toUint32Color(k);
      const vu = toUint32Color(v);
      if (ku && vu) norm.set(ku, vu);
    }
  } else if (typeof paletteMap === 'object') {
    for (const [k, v] of Object.entries(paletteMap)) {
      let ku = 0;
      if (SYMBOL_UINT32[k] !== undefined) {
        ku = SYMBOL_UINT32[k];
      } else if (k.startsWith('#')) {
        ku = hex(k) >>> 0;
      } else {
        const num = Number(k);
        if (!Number.isNaN(num)) ku = num >>> 0;
      }
      const vu = toUint32Color(v);
      if (ku && vu) norm.set(ku, vu);
    }
  }

  PAL_CACHE.set(paletteMap, norm);
  return norm;
}

function resolveSkin(skin, skinAlpha) {
  if (!skin) return null;
  let col = 0;
  let baseAmt = 0;
  if (typeof skin === 'string') {
    if (SKINS[skin]) {
      col = SKINS[skin][0] >>> 0;
      baseAmt = SKINS[skin][1];
    } else if (skin.startsWith('#')) {
      col = hex(skin) >>> 0;
      baseAmt = 0.6;
    }
  } else if (Array.isArray(skin)) {
    col = toUint32Color(skin[0]);
    baseAmt = skin[1] ?? 0.6;
  } else if (typeof skin === 'number') {
    col = skin >>> 0;
    baseAmt = 0.6;
  }
  if (!col) return null;
  const w = clamp(baseAmt * (skinAlpha ?? 1), 0, 1);
  if (w <= 0.005) return null;
  return { col, w };
}

function tintColor(c, skinInfo) {
  if (!skinInfo) return c;
  if (skinInfo.w >= 0.995) return skinInfo.col;
  return mix(c, skinInfo.col, skinInfo.w) >>> 0;
}

function putPixel(frame, px, py, color, alpha = 1, skinInfo = null, clearLight = false) {
  if (!color || alpha <= 0) return;
  if (px < 0 || py < 0 || px >= frame.w || py >= frame.h) return;
  if (alpha < 1 && alpha <= BAYER[((py & 3) << 2) | (px & 3)]) return;
  const idx = py * frame.w + px;
  frame.color[idx] = tintColor(color, skinInfo);
  if (clearLight) frame.light[idx] = 0;
}

function addLightPixel(frame, px, py, color, k) {
  const lk = k * 0.48;
  if (lk <= 0.004 || px < 0 || py < 0 || px >= frame.w || py >= frame.h) return;
  const idx = py * frame.w + px;
  const d = frame.light[idx];
  const r = Math.min(255, ((d & 255) + (color & 255) * lk) | 0);
  const g = Math.min(255, (((d >>> 8) & 255) + ((color >>> 8) & 255) * lk) | 0);
  const b = Math.min(255, (((d >>> 16) & 255) + ((color >>> 16) & 255) * lk) | 0);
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

function commitGearPixels(frame, pxMap, sx, sy, alpha, skinInfo) {
  const outline = new Set();
  for (const [key] of pxMap) {
    const x = ((key % 4096) + 4096) % 4096 - 2048;
    const y = Math.floor((key - (x + 2048)) / 4096) - 2048;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nk = (y + dy + 2048) * 4096 + (x + dx + 2048);
      if (!pxMap.has(nk)) outline.add(nk);
    }
  }
  for (const nk of outline) {
    const x = ((nk % 4096) + 4096) % 4096 - 2048;
    const y = Math.floor((nk - (x + 2048)) / 4096) - 2048;
    putPixel(frame, sx + x, sy + y, GEAR.ink, alpha, skinInfo, true);
  }
  for (const [key, c] of pxMap) {
    const x = ((key % 4096) + 4096) % 4096 - 2048;
    const y = Math.floor((key - (x + 2048)) / 4096) - 2048;
    putPixel(frame, sx + x, sy + y, c, alpha, skinInfo, true);
  }
}

function setGear(map, lx, ly, c) {
  const x = Math.round(lx);
  const y = Math.round(ly);
  if (x < -2000 || x > 2000 || y < -2000 || y > 2000) return;
  map.set((y + 2048) * 4096 + (x + 2048), c);
}

const YAW_STEPS = 24;
const YAW_STEP = (Math.PI * 2) / YAW_STEPS;

function normalizeSnappedYaw(rad) {
  let a = Math.round(rad / YAW_STEP) * YAW_STEP;
  a = ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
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

function computeWeaponDir(pose, joints, aim3d, defaultSa) {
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
  void joints;
  return { dx, dy, sx, sy, lenScale: clamp(Math.max(0.58, rawLen), 0.58, 1.05) };
}

function resolveVisualOverrides(opts) {
  const gv = opts?.gearVisuals;
  if (!gv) return { weaponTint: 0, helmTint: 0, capeTint: 0, elemAura: null };
  return {
    weaponTint: gv.weaponTint ? toUint32Color(gv.weaponTint) : 0,
    helmTint: gv.helmTint ? toUint32Color(gv.helmTint) : 0,
    capeTint: gv.capeTint ? toUint32Color(gv.capeTint) : 0,
    elemAura: gv.auraElement ? ELEMENT_AURA[gv.auraElement] || null : null,
  };
}

function tintGearCol(base, tint, weight = 0.62) {
  return tint ? mix(base, tint, weight) >>> 0 : base;
}

function drawBackCloak(map, joints, aim3d, midCol, darkCol, maxRows = 14, widthBias = 0, extra = null) {
  const nx = joints.neck[0];
  const ny = joints.neck[1];
  const wy = joints.waist[1];
  const az = Math.abs(aim3d.fwdZ);
  const cx = nx - aim3d.fwdX * (3.2 + (1 - az) * 1.1);
  const baseHalf = 1.5 + widthBias * 0.5 + az * 3.1;
  const ragged = Boolean(extra?.ragged);
  const hiCol = extra?.hiCol ?? midCol;
  const rimCol = extra?.rimCol ?? darkCol;
  for (let dy = -2; dy <= maxRows; dy++) {
    const py = ny + dy;
    if (py > wy + 13) break;
    const hw = Math.max(1, Math.round(baseHalf + dy * (0.14 + az * 0.08)));
    for (let dx = -hw; dx <= hw; dx++) {
      if (ragged && dy >= maxRows - 1 && (Math.abs(dx) & 1) === 1 && dy === maxRows) continue;
      const onRim = Math.abs(dx) === hw || dy >= maxRows - 1;
      const fold = az > 0.45 && Math.abs(dx) === Math.round(hw * 0.46);
      let c = midCol;
      if (onRim) c = dy >= maxRows - 2 ? rimCol : darkCol;
      else if (fold) c = darkCol;
      else if (dy <= 1 && Math.abs(dx) <= 2) c = hiCol;
      setGear(map, cx + dx, py, c);
    }
  }
}

function drawQuiver(map, joints, aim3d) {
  const nx = joints.neck[0];
  const ny = joints.neck[1];
  const qx0 = nx - aim3d.fwdX * 2.4 + aim3d.rightX * 1.4;
  const stepX = -aim3d.fwdX * 0.36 - aim3d.rightX * 0.65;
  const backTip = -aim3d.fwdX * 0.8 + aim3d.rightX * 0.5;
  for (let i = 0; i < 6; i++) {
    const qx = qx0 + stepX * i;
    const qy = ny + i;
    setGear(map, qx, qy, i < 2 ? GEAR.leatherHi : GEAR.leatherMid);
    setGear(map, qx - aim3d.fwdX, qy, GEAR.leatherDark);
  }
  for (let a = 0; a < 3; a++) {
    const ax = qx0 + stepX * (a * 1.1) - aim3d.fwdX * 0.6;
    const ay = ny - 1 - (a === 1 ? 1 : 0);
    setGear(map, ax, ay, GEAR.leatherMid);
    setGear(map, ax + backTip, ay - 1, a === 1 ? GEAR.gold : GEAR.featherRed);
  }
}

function drawPauldron(map, sh, hi, mid, dark, aim3d) {
  if (!sh) return;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const c = dy === -1 ? hi : dx * aim3d.faceSign > 0 ? dark : mid;
      setGear(map, sh[0] + dx, sh[1] + dy, c);
    }
  }
}

function drawRecurveBow(frame, map, handPos, aim3d, vis, isBack, sx, sy) {
  const ax = aim3d.fwdX;
  const ay = aim3d.fwdZ * 0.72;
  const alen = Math.hypot(ax, ay) || 1;
  const ux = ax / alen;
  const uy = ay / alen;
  const px = -uy;
  const py = ux;

  const hx = handPos[0] + ux * 2;
  const hy = handPos[1] - 3 + uy * 2;
  const bowWood = GEAR.leatherHi;
  const bowMid = GEAR.leatherMid;
  const hornCol = tintGearCol(GEAR.gold, vis?.weaponTint || vis?.elemAura?.edge, 0.55);
  const stringCol = tintGearCol(GEAR.bowString, vis?.weaponTint || vis?.elemAura?.core, 0.5);
  const limbSpan = 7 - Math.abs(aim3d.fwdZ) * 1.4;
  const curveScale = 1 - Math.abs(aim3d.fwdZ) * 0.28;

  for (let s = -limbSpan; s <= limbSpan; s += 0.5) {
    const ady = Math.abs(s) * (7 / limbSpan);
    const curve = (ady <= 2 ? 4.2 : ady <= 5 ? 3.2 - (ady - 2) * 0.7 : 0.8 - (ady - 5) * 0.9) * curveScale;
    const bx = hx + ux * curve + px * s;
    const by = hy + uy * curve + py * s;
    const c = ady >= 6 ? hornCol : s < 0 ? bowWood : bowMid;
    setGear(map, bx, by, c);
    if (ady <= 4) setGear(map, bx - ux, by - uy, GEAR.leatherDark);
  }
  for (let s = -limbSpan + 1; s <= limbSpan - 1; s += 0.5) {
    setGear(map, hx - ux * 0.8 + px * s, hy - uy * 0.8 + py * s, stringCol);
  }
  for (let t = 0; t <= 6; t += 0.65) {
    setGear(
      map,
      hx + ux * (t - 0.5),
      hy + uy * (t - 0.5),
      t >= 5 ? tintGearCol(GEAR.steelHi, vis?.weaponTint, 0.55) : GEAR.goldD
    );
  }
  if (!isBack && vis?.elemAura) {
    addGlow(frame, sx + hx + ux * 3, sy + hy + uy * 3, 10, vis.elemAura.glow, 0.34);
  }
}

function drawPaladinHalo(frame, joints, sx, sy, aim3d, alpha, skinInfo, vis) {
  const cx = joints.head[0] - aim3d.fwdX * 0.7;
  const cy = joints.head[1] - 2.0;
  const isNorth = aim3d.fwdZ < -0.25;
  const core = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.42);
  const mid = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.55);
  const dark = tintGearCol(GEAR.palHaloDark, vis?.helmTint, 0.58);

  addGlow(frame, sx + cx, sy + cy, 15, mid & 0xffffff, isNorth ? 0.24 : 0.34);

  const degStart = isNorth ? -168 : -205;
  const degEnd = isNorth ? -12 : 25;
  for (let deg = degStart; deg <= degEnd; deg += 10) {
    const a = (deg * Math.PI) / 180;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    for (let r = 5.4; r <= 6.5; r += 0.55) {
      const px = Math.round(sx + cx + ux * r);
      const py = Math.round(sy + cy + uy * r);
      const c = r < 5.9 ? core : mid;
      putPixel(frame, px, py, c, alpha, skinInfo, false);
      addLightPixel(frame, px, py, mid & 0xffffff, isNorth ? 0.2 : 0.32);
    }
  }

  for (const deg of [-178, -135, -90, -45, -2]) {
    if (isNorth && (deg === -178 || deg === -2)) continue;
    const a = (deg * Math.PI) / 180;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    for (let s = 0; s < 3; s++) {
      const r = 7.0 + s * 1.1;
      const px = Math.round(sx + cx + ux * r);
      const py = Math.round(sy + cy + uy * r);
      const c = s === 0 ? core : s === 1 ? mid : dark;
      putPixel(frame, px, py, c, alpha, skinInfo, false);
      addLightPixel(frame, px, py, mid & 0xffffff, (isNorth ? 0.24 : 0.36) * (1 - s * 0.25));
    }
  }
}

function drawBoneRibPauldron(map, sh, aim3d, vis) {
  if (!sh) return;
  const sideDir = Math.sign(sh[0] - aim3d.fwdX * 0.2) || aim3d.faceSign;
  const ribHi = tintGearCol(GEAR.boneHi, vis?.helmTint, 0.35);
  const ribMid = tintGearCol(GEAR.boneMid, vis?.helmTint, 0.35);
  const ribDark = GEAR.boneDark;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      setGear(map, sh[0] + dx, sh[1] + dy, dy === -1 ? ribHi : dx === 1 ? ribDark : ribMid);
    }
  }
  setGear(map, sh[0] + sideDir * 2, sh[1] - 1, ribMid);
  setGear(map, sh[0] + sideDir * 2, sh[1] - 2, ribHi);
  setGear(map, sh[0] + sideDir * 1, sh[1] - 2, ribDark);
}

function drawPhylacterySkull(frame, map, handPos, clock, sx, sy, isBack, vis) {
  const bob = Math.sin(clock * 4.2) * 1.4;
  const ox = handPos[0];
  const oy = handPos[1] - 4 + bob;
  const eyeCol = tintGearCol(GEAR.blightBright, vis?.weaponTint || vis?.elemAura?.core, 0.45);
  for (let dy = -2; dy <= 1; dy++) {
    const hw = dy === 1 ? 1 : 2;
    for (let dx = -hw; dx <= hw; dx++) {
      const c = dy < 0 && dx <= 0 ? GEAR.boneHi : dy === 1 ? GEAR.boneDark : GEAR.boneMid;
      setGear(map, ox + dx, oy + dy, c);
    }
  }
  setGear(map, ox - 1, oy, GEAR.necroDeep);
  setGear(map, ox + 1, oy, GEAR.necroDeep);
  setGear(map, ox, oy, eyeCol);
  if (!isBack) {
    const gCol = vis?.elemAura?.glow ?? (vis?.weaponTint ? (vis.weaponTint & 0xffffff) : (GEAR.blightCore & 0xffffff));
    addGlow(frame, sx + ox, sy + oy, 9, gCol, 0.46);
  }
}

function drawClericHalo(frame, joints, sx, sy, aim3d, alpha, skinInfo, clock, vis) {
  const cx = joints.head[0] - aim3d.fwdX * 0.6;
  const cy = joints.head[1] - 2.6;
  const isNorth = aim3d.fwdZ < -0.25;
  const spin = clock * 0.6;
  const goldHi = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.42);
  const goldMid = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.48);
  const azNode = tintGearCol(GEAR.azureHi, vis?.helmTint, 0.42);

  addGlow(frame, sx + cx, sy + cy, 15, goldMid & 0xffffff, isNorth ? 0.24 : 0.34);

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

function drawHolyGreatbow(frame, map, handPos, aim3d, isBack, sx, sy, clock, vis) {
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
  const wTint = vis?.weaponTint || vis?.elemAura?.edge || 0;
  const goldPrism = tintGearCol(GEAR.palHaloCore, vis?.elemAura?.core || wTint, 0.42);
  const goldBody = tintGearCol(GEAR.palHaloMid, wTint, 0.45);
  const cyanCore = tintGearCol(GEAR.azureHi, vis?.elemAura?.core, 0.4);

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
    setGear(map, hx - ux * (0.9 + drawBack) + px * s, hy - uy * (0.9 + drawBack) + py * s, GEAR.bowLightStr);
  }
  for (let t = -2; t <= 8; t += 0.55) {
    setGear(map, hx + ux * t, hy + uy * t, t >= 6 ? GEAR.holyWhite : t < 0 ? cyanCore : goldPrism);
  }
  if (!isBack) {
    const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.palHaloMid & 0xffffff));
    addGlow(frame, sx + hx + ux * 5, sy + hy + uy * 5, 13, gCol, 0.44);
    addGlow(frame, sx + hx + ux * 7, sy + hy + uy * 7, 7, GEAR.azureHi & 0xffffff, 0.32);
  }
}

function drawSacredChaliceOrTome(frame, map, handPos, aim3d, isBack, sx, sy, vis) {
  const cx = handPos[0] + aim3d.fwdX * 0.8;
  const cy = handPos[1];
  const goldHi = tintGearCol(GEAR.palHaloCore, vis?.weaponTint, 0.4);
  const goldMid = tintGearCol(GEAR.palHaloMid, vis?.weaponTint, 0.45);
  setGear(map, cx - 1, cy - 2, goldHi);
  setGear(map, cx, cy - 2, GEAR.azureHi);
  setGear(map, cx + 1, cy - 2, goldMid);
  setGear(map, cx, cy - 1, goldMid);
  setGear(map, cx - 1, cy, GEAR.palHaloDark);
  setGear(map, cx, cy, goldMid);
  setGear(map, cx + 1, cy, GEAR.palHaloDark);
  if (!isBack) {
    addGlow(frame, sx + cx, sy + cy - 2, 10, GEAR.azureHi & 0xffffff, 0.42);
  }
}

function drawBackAttachments(frame, pose, joints, sx, sy, opts) {
  const kind = opts.attachment;
  if (!kind) return;
  const alpha = opts.alpha ?? 1;
  const skinInfo = opts._skinInfo;
  const vis = opts._vis;
  const aim3d = opts._aim3d;
  const stance = opts.weaponStance || 'hammer';
  const map = new Map();
  const cloakInFront = aim3d.fwdZ < -0.22;
  const frontVisible = aim3d.fwdZ >= -0.24;

  if (kind === 'knight') {
    if (!cloakInFront && vis?.capeTint) {
      drawBackCloak(
        map,
        joints,
        aim3d,
        tintGearCol(GEAR.shieldRed, vis.capeTint, 0.72),
        tintGearCol(GEAR.shieldRedD, vis.capeTint, 0.8),
        13,
        0
      );
    }
    const pHi = tintGearCol(GEAR.steelHi, vis?.helmTint, 0.45);
    const pMid = tintGearCol(GEAR.steelB, vis?.helmTint, 0.55);
    const pDark = tintGearCol(GEAR.steelD, vis?.helmTint, 0.6);
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawPauldron(map, sh, pHi, pMid, pDark, aim3d);
    }
    if (opts.defending && !frontVisible) {
      const shX = joints.chest[0] + aim3d.fwdX * 6;
      const shY = joints.chest[1] + 2 + aim3d.fwdZ * 2.5;
      drawKiteShield(map, shX, shY, aim3d, vis?.capeTint, false);
    } else if (!opts.defending && joints.handF[2] < joints.chest[2] - 0.6) {
      drawKiteShield(map, joints.handF[0], joints.handF[1] + 1, aim3d, vis?.capeTint, false);
    }
  } else if (kind === 'paladin') {
    if (!cloakInFront) {
      const cloakMid = tintGearCol(GEAR.palCrimsonMid, vis?.capeTint, 0.68);
      const cloakDark = tintGearCol(GEAR.palCrimsonDark, vis?.capeTint, 0.74);
      drawBackCloak(map, joints, aim3d, cloakMid, cloakDark, 14, 1);
    }
    const goldHi = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.45);
    const goldMid = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.55);
    const goldDark = tintGearCol(GEAR.palHaloDark, vis?.helmTint, 0.6);
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawPauldron(map, sh, goldHi, goldMid, goldDark, aim3d);
    }
    if (opts.defending && !frontVisible) {
      const shX = joints.chest[0] + aim3d.fwdX * 6;
      const shY = joints.chest[1] + 2 + aim3d.fwdZ * 2.5;
      drawKiteShield(map, shX, shY, aim3d, vis?.capeTint, true);
    } else if (stance === 'sword_shield' && !pose.two && !opts.defending && joints.handF[2] < joints.chest[2] - 0.6) {
      drawKiteShield(map, joints.handF[0], joints.handF[1] + 1, aim3d, vis?.capeTint, true);
    }
  } else if (kind === 'mage') {
    if (!cloakInFront) {
      const cloakMid = tintGearCol(GEAR.robeDark, vis?.capeTint, 0.65);
      const cloakDeep = tintGearCol(GEAR.robeDeep, vis?.capeTint, 0.72);
      drawBackCloak(map, joints, aim3d, cloakMid, cloakDeep, 14, 0);
    }
    if (joints.handF[2] < joints.chest[2] - 0.6) {
      drawWarlockSleeve(map, joints.elbowF, joints.handF, aim3d, true, vis);
    }
    if (joints.handN[2] < joints.chest[2] - 0.9) {
      drawWarlockSleeve(map, joints.elbowN, joints.handN, aim3d, true, vis);
    }
  } else if (kind === 'ranger') {
    if (!cloakInFront) {
      const cloakMid = tintGearCol(GEAR.rangerDark, vis?.capeTint, 0.65);
      const cloakDeep = tintGearCol(GEAR.rangerDeep, vis?.capeTint, 0.72);
      drawBackCloak(map, joints, aim3d, cloakMid, cloakDeep, 13, -1);
      drawQuiver(map, joints, aim3d);
    }
    if (!opts.defending && joints.handF[2] < joints.chest[2] - 0.6) {
      drawRecurveBow(frame, map, joints.handF, aim3d, vis, true, sx, sy);
    }
  } else if (kind === 'npc_commander') {
    if (!cloakInFront) {
      drawBackCloak(map, joints, aim3d, GEAR.cmdMid, GEAR.cmdDark, 14, 0);
    }
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawPauldron(map, sh, GEAR.gold, GEAR.cmdHi, GEAR.cmdDark, aim3d);
    }
  } else if (kind === 'necromancer') {
    const necroStance = opts.weaponStance || 'scythe';
    const cloakHi = tintGearCol(GEAR.necroHi, vis?.capeTint, 0.45);
    const cloakMid = tintGearCol(GEAR.necroMid, vis?.capeTint, 0.55);
    const cloakDark = tintGearCol(GEAR.necroDark, vis?.capeTint, 0.62);
    const cloakRim = tintGearCol(GEAR.blightDark, vis?.capeTint, 0.35);
    if (!cloakInFront) {
      drawBackCloak(map, joints, aim3d, cloakMid, cloakDark, 15, 0, {
        hiCol: cloakHi,
        rimCol: cloakRim,
        ragged: true,
      });
    }
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawBoneRibPauldron(map, sh, aim3d, vis);
    }
    if (opts.defending && !frontVisible) {
      const wx = joints.chest[0] + aim3d.fwdX * 6;
      const wy = joints.chest[1] + 2 + aim3d.fwdZ * 2.5;
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setGear(map, wx + dx, wy + dy, Math.abs(dx) === 2 ? GEAR.boneMid : GEAR.necroHi);
        }
      }
    } else if (!opts.defending && necroStance === 'staff' && joints.handF[2] < joints.chest[2] - 0.6) {
      drawPhylacterySkull(frame, map, joints.handF, opts.clock ?? 0, sx, sy, true, vis);
    }
  } else if (kind === 'cleric') {
    const clericStance = opts.weaponStance || 'holy_bow';
    const capeHi = tintGearCol(GEAR.azureHi, vis?.capeTint, 0.45);
    const capeMid = tintGearCol(GEAR.azureMid, vis?.capeTint, 0.55);
    const capeDark = tintGearCol(GEAR.azureDark, vis?.capeTint, 0.62);
    const goldTrim = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.45);
    if (!cloakInFront) {
      drawBackCloak(map, joints, aim3d, capeMid, capeDark, 15, 1, {
        hiCol: capeHi,
        rimCol: goldTrim,
      });
    }
    const gHi = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.42);
    const gMid = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.48);
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawPauldron(map, sh, gHi, gMid, capeMid, aim3d);
    }
    if (!opts.defending && joints.handF[2] < joints.chest[2] - 0.6) {
      if (clericStance === 'holy_bow') {
        drawHolyGreatbow(frame, map, joints.handF, aim3d, true, sx, sy, opts.clock ?? 0, vis);
      } else {
        drawSacredChaliceOrTome(frame, map, joints.handF, aim3d, true, sx, sy, vis);
      }
    }
  } else if (kind === 'axe' && joints.handF[2] < joints.chest[2] - 0.6) {
    drawBuckler(map, joints.handF[0], joints.handF[1]);
  }

  if (!pose.weapon && joints.handN[2] < joints.chest[2] - 0.9) {
    drawHandWeapon(frame, map, kind, pose, joints, sx, sy, aim3d, true, vis, opts);
  }
  if (map.size > 0) commitGearPixels(frame, map, sx, sy, alpha, skinInfo);

  if (kind === 'paladin') {
    drawPaladinHalo(frame, joints, sx, sy, aim3d, alpha, skinInfo, vis);
  } else if (kind === 'cleric') {
    drawClericHalo(frame, joints, sx, sy, aim3d, alpha, skinInfo, opts.clock ?? 0, vis);
  }
}

function drawWarlockSleeve(map, elbow, hand, aim3d, isBack, vis) {
  const ex = elbow[0];
  const ey = elbow[1];
  const hx = hand[0];
  const hy = hand[1];
  const hiCol = tintGearCol(GEAR.robeHi, vis?.capeTint, 0.55);
  const midCol = tintGearCol(GEAR.robeMid, vis?.capeTint, 0.62);
  const darkCol = tintGearCol(GEAR.robeDark, vis?.capeTint, 0.65);
  const deepCol = tintGearCol(GEAR.robeDeep, vis?.capeTint, 0.7);
  for (let s = 0; s <= 5; s++) {
    const u = s / 5;
    const ax = ex + (hx - ex) * u;
    const ay = ey + (hy - ey) * u;
    const drop = Math.round(1.5 + u * 4.5);
    for (let dy = 0; dy <= drop; dy++) {
      const c = isBack ? deepCol : dy <= 1 ? hiCol : dy >= drop - 1 ? darkCol : midCol;
      setGear(map, ax, ay + dy, c);
      if (u > 0.55) {
        setGear(map, ax - aim3d.faceSign, ay + dy, isBack ? deepCol : midCol);
      }
    }
  }
}

function drawWarlockRobeAndGear(frame, map, pose, joints, sx, sy, aim3d, opts) {
  const vis = opts._vis;
  const robeHi = tintGearCol(GEAR.robeHi, vis?.capeTint, 0.52);
  const robeMid = tintGearCol(GEAR.robeMid, vis?.capeTint, 0.6);
  const robeDark = tintGearCol(GEAR.robeDark, vis?.capeTint, 0.65);
  const robeDeep = tintGearCol(GEAR.robeDeep, vis?.capeTint, 0.7);
  const hoodHi = tintGearCol(robeHi, vis?.helmTint, 0.58);
  const hoodMid = tintGearCol(robeMid, vis?.helmTint, 0.62);
  const hoodDark = tintGearCol(robeDark, vis?.helmTint, 0.65);
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  const waistX = joints.waist[0];
  const waistY = joints.waist[1];
  const pelvisX = joints.pelvis[0];
  const ankleMidX = (joints.ankleN[0] + joints.ankleF[0]) * 0.5;
  const stride = clamp(joints.ankleN[0] - joints.ankleF[0], -8, 8);
  const hemY = Math.min(-2, Math.round(Math.max(joints.ankleN[1], joints.ankleF[1]) + 1));
  const topY = Math.round(waistY) - 1;
  const height = Math.max(10, hemY - topY);

  for (let py = topY; py <= hemY; py++) {
    const u = (py - topY) / height;
    const cx = waistX + (ankleMidX - waistX) * u * 0.45 + (pelvisX - waistX) * (1 - u) * 0.5;
    const hw = 4.2 + u * (3.2 + Math.abs(stride) * 0.22);
    const foldA = Math.round(cx - hw * 0.35 + stride * 0.1 * u);
    const foldB = Math.round(cx + hw * 0.28 + stride * 0.08 * u);
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      const lx = Math.round(cx + dx);
      if (py === hemY && Math.abs(dx) > hw - 0.8) continue;
      let c;
      if (py >= hemY - 1) {
        c = dx < 0 ? robeMid : robeDeep;
      } else if (Math.abs(lx - foldA) <= 0.6 || Math.abs(lx - foldB) <= 0.6) {
        c = robeDeep;
      } else if (dx < -hw * 0.35) {
        c = robeHi;
      } else if (dx > hw * 0.45) {
        c = robeDark;
      } else {
        c = robeMid;
      }
      setGear(map, lx, py, c);
    }
  }
  const bootOff = Math.round(aim3d.fwdX * 1.3);
  setGear(map, joints.ankleN[0] + bootOff, hemY + 1, GEAR.beltMid);
  setGear(map, joints.ankleN[0] + bootOff * 2, hemY + 1, GEAR.beltDark);
  setGear(map, joints.ankleF[0] + bootOff, hemY + 1, GEAR.beltDark);

  const beltY = Math.round(waistY);
  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, waistX + dx, beltY - 1, dx < 0 ? GEAR.beltHi : GEAR.beltMid);
    setGear(map, waistX + dx, beltY, dx > 1 ? GEAR.beltDark : GEAR.beltMid);
  }
  if (frontVisible) {
    for (let dy = 1; dy <= 5; dy++) {
      setGear(map, waistX + aim3d.fwdX * 2, beltY + dy, dy > 3 ? GEAR.beltDark : GEAR.beltMid);
      if (dy <= 4) {
        setGear(map, waistX + aim3d.fwdX * 1, beltY + dy, GEAR.beltHi);
      }
    }
    const bx = Math.round(waistX + aim3d.fwdX * 1.1);
    setGear(map, bx - 1, beltY - 1, GEAR.buckleHi);
    setGear(map, bx, beltY - 1, GEAR.buckleHi);
    setGear(map, bx + 1, beltY - 1, GEAR.buckleMid);
    setGear(map, bx - 1, beltY, GEAR.buckleHi);
    setGear(map, bx, beltY, GEAR.buckleMid);
    setGear(map, bx + 1, beltY, GEAR.buckleMid);
  }

  const hx = joints.head[0];
  const hy = joints.head[1];
  const cy = joints.crown[1];
  const nx = joints.neck[0];
  const ny = joints.neck[1];

  if (cloakInFront) {
    drawBackCloak(map, joints, aim3d, robeDark, robeDeep, 13, 0);
  }

  for (let dx = -5; dx <= 5; dx++) {
    setGear(map, nx + dx, ny + 1, dx < -1 ? robeHi : dx > 2 ? robeDark : robeMid);
    if (Math.abs(dx) <= 4) {
      setGear(map, nx + dx, ny + 2, dx < 0 ? robeMid : robeDark);
    }
  }

  const sideMode = Math.abs(aim3d.fwdX) >= 0.4;
  for (let row = -2; row <= 5; row++) {
    const ly = cy + row;
    const hw = row <= -2 ? 1.5 : row <= -1 ? 2.5 : row <= 1 ? 3.8 : 4.2;
    const backShift = row <= 0 ? -aim3d.fwdX * 0.8 : -aim3d.fwdX * 0.5;
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      const gx = hx + backShift + dx;
      if (frontVisible && row >= 1 && row <= 4) {
        if (sideMode) {
          const forward = (gx - hx) * aim3d.faceSign;
          if (forward >= 0 && forward <= 2.5) {
            if (row === 1) setGear(map, gx, ly, robeDeep);
            continue;
          }
        } else if (Math.abs(gx - (hx + aim3d.fwdX * 1.1)) <= 2.1) {
          if (row === 1) setGear(map, gx, ly, robeDeep);
          continue;
        }
      }
      let c = hoodMid;
      if (!frontVisible && Math.abs(dx) <= 0.6 && row >= 1) c = hoodDark;
      else if (row <= 0 && dx <= 0) c = hoodHi;
      else if (dx * aim3d.faceSign < -1.5 || row >= 4) c = hoodDark;
      setGear(map, gx, ly, c);
    }
  }

  if (frontVisible) {
    const eyeY = hy - 0.2;
    if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
      const exC = hx + aim3d.fwdX * 0.8;
      setGear(map, exC - 1.2, eyeY - 1, GEAR.beardHi);
      setGear(map, exC + 1.2, eyeY - 1, GEAR.beardHi);
      setGear(map, exC - 1.2, eyeY, GEAR.crystBright);
      setGear(map, exC + 1.2, eyeY, GEAR.crystBright);
      addGlow(frame, sx + exC, sy + eyeY, 5, GEAR.crystBright & 0xffffff, 0.4);
    } else {
      const eyeX = hx + aim3d.fwdX * 1.8;
      setGear(map, eyeX - aim3d.faceSign, eyeY - 1, GEAR.beardHi);
      setGear(map, eyeX, eyeY - 1, GEAR.beardMid);
      setGear(map, eyeX, eyeY, GEAR.crystBright);
      setGear(map, eyeX + aim3d.faceSign * 0.8, eyeY, GEAR.crystCore);
      addGlow(frame, sx + eyeX, sy + eyeY, 5, GEAR.crystBright & 0xffffff, 0.42);
    }

    const beardTop = Math.round(hy + 1);
    const beardBot = Math.min(Math.round(waistY) - 2, beardTop + 8);
    const beardSpan = 2.2 + Math.abs(aim3d.fwdZ) * 0.45;
    for (let py = beardTop; py <= beardBot; py++) {
      const u = (py - beardTop) / Math.max(1, beardBot - beardTop);
      const hw = u < 0.25 ? beardSpan : (beardSpan + 0.2) * (1 - (u - 0.25) / 0.88);
      const sway = Math.round(aim3d.fwdX * (0.8 - u * 0.6));
      for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
        const gx = Math.round(hx + sway + dx);
        let c;
        if (u < 0.2 && Math.abs(dx) <= 1) c = GEAR.beardHi;
        else if (dx < 0) c = GEAR.beardHi;
        else if (dx === Math.ceil(hw)) c = GEAR.beardDark;
        else c = (py + dx) % 3 === 0 ? GEAR.beardDark : GEAR.beardMid;
        setGear(map, gx, py, c);
      }
    }
  }

  if (joints.handF[2] >= joints.chest[2] - 0.6) {
    drawWarlockSleeve(map, joints.elbowF, joints.handF, aim3d, false, vis);
  }
  if (joints.handN[2] >= joints.chest[2] - 0.9) {
    drawWarlockSleeve(map, joints.elbowN, joints.handN, aim3d, false, vis);
  }
  if (opts.defending) {
    addGlow(frame, sx + joints.handF[0], sy + joints.handF[1], 11, GEAR.crystBright & 0xffffff, 0.48);
  }
  void pose;
}

function drawRangerGear(frame, map, joints, sx, sy, aim3d, opts) {
  const vis = opts._vis;
  const hi = tintGearCol(GEAR.rangerHi, vis?.helmTint || vis?.capeTint, 0.5);
  const mid = tintGearCol(GEAR.rangerMid, vis?.helmTint || vis?.capeTint, 0.56);
  const dark = tintGearCol(GEAR.rangerDark, vis?.capeTint, 0.62);
  const deep = tintGearCol(GEAR.rangerDeep, vis?.capeTint, 0.68);
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  const hx = joints.head[0];
  const hy = joints.head[1];
  const cy = joints.crown[1];
  const nx = joints.neck[0];
  const ny = joints.neck[1];
  const wx = joints.waist[0];
  const wy = joints.waist[1];

  if (cloakInFront) {
    drawBackCloak(map, joints, aim3d, dark, deep, 13, -1);
    drawQuiver(map, joints, aim3d);
  }

  const sideMode = Math.abs(aim3d.fwdX) >= 0.4;
  for (let row = -2; row <= 4; row++) {
    const ly = cy + row;
    const hw = row <= -2 ? 1.4 : row <= -1 ? 2.4 : row <= 1 ? 3.5 : 3.8;
    const backShift = -aim3d.fwdX * (row <= 0 ? 0.9 : 0.4);
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      const gx = hx + backShift + dx;
      if (frontVisible && row >= 2 && row <= 4) {
        if (sideMode) {
          const forward = (gx - hx) * aim3d.faceSign;
          if (forward >= 0 && forward <= 2.4) continue;
        } else if (Math.abs(gx - (hx + aim3d.fwdX * 1.1)) <= 2.0) {
          continue;
        }
      }
      const c = !frontVisible && Math.abs(dx) <= 0.6 ? dark : row <= 0 && dx <= 0 ? hi : dx * aim3d.faceSign < -1.4 ? dark : mid;
      setGear(map, gx, ly, c);
    }
  }
  setGear(map, hx - aim3d.fwdX * 3.5, cy + (cloakInFront ? 1 : 0), dark);
  setGear(map, hx - aim3d.fwdX * 4.5, cy + (cloakInFront ? 2 : 1), deep);

  if (frontVisible) {
    if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
      setGear(map, hx - 1.1 + aim3d.fwdX * 0.8, hy, GEAR.eyeEmerald);
      setGear(map, hx + 1.1 + aim3d.fwdX * 0.8, hy, GEAR.eyeEmerald);
    } else {
      setGear(map, hx + aim3d.fwdX * 1.8, hy, GEAR.eyeEmerald);
    }
  }

  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, nx + dx, ny + 1, dx < 0 ? hi : dx > 2 ? dark : mid);
    if (Math.abs(dx) <= 3) setGear(map, nx + dx, ny + 2, dx <= 0 ? mid : dark);
  }
  if (frontVisible) {
    for (let s = 0; s <= 6; s++) {
      const u = s / 6;
      const sxOff = Math.abs(aim3d.fwdX) >= 0.35 ? -aim3d.fwdX * 2 + aim3d.fwdX * u * 4 : -2 + u * 4;
      setGear(map, nx + sxOff, ny + 2 + (wy - ny - 2) * u, GEAR.leatherMid);
    }
  }
  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, wx + dx, Math.round(wy), frontVisible && Math.abs(dx) <= 1 ? GEAR.gold : GEAR.leatherDark);
  }

  const toeDir = Math.round(aim3d.fwdX);
  for (const foot of [joints.ankleN, joints.ankleF]) {
    for (let dy = -3; dy <= 0; dy++) {
      setGear(map, foot[0], foot[1] + dy, dy === -3 ? GEAR.leatherHi : GEAR.leatherMid);
      setGear(map, foot[0] + toeDir, foot[1] + dy, dy === 0 ? GEAR.leatherDark : GEAR.leatherMid);
    }
  }

  if (opts.defending || joints.handF[2] >= joints.chest[2] - 0.6) {
    drawRecurveBow(frame, map, joints.handF, aim3d, vis, false, sx, sy);
    if (opts.defending) {
      addGlow(frame, sx + joints.chest[0], sy + joints.chest[1], 13, GEAR.rangerHi & 0xffffff, 0.34);
    }
  }
}

function drawNpcFrontGear(frame, map, kind, joints, sx, sy, aim3d) {
  const hx = joints.head[0];
  const hy = joints.head[1];
  const cx = joints.crown[0];
  const cy = joints.crown[1];
  const chestX = joints.chest[0];
  const chestY = joints.chest[1];
  const wy = joints.waist[1];
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  if (kind === 'npc_blacksmith') {
    if (frontVisible) {
      const bx = Math.round(aim3d.fwdX * 1.4);
      setGear(map, hx + bx, hy + 1.5, GEAR.leatherDark);
      setGear(map, hx + aim3d.fwdX * 1.0, hy + 2.5, GEAR.leatherDark);
      for (let py = Math.round(chestY); py <= Math.round(wy + 6); py++) {
        const hw = py > wy ? 3.6 : 3.0;
        for (let dx = -Math.floor(hw); dx <= Math.floor(hw); dx++) {
          setGear(map, chestX + dx, py, dx < 0 ? GEAR.apronHi : dx === Math.floor(hw) ? GEAR.apronDark : GEAR.apronMid);
        }
      }
      setGear(map, chestX + aim3d.faceSign * 2, Math.round(chestY) - 1, GEAR.apronHi);
      setGear(map, chestX - aim3d.faceSign * 2, Math.round(chestY) - 1, GEAR.apronHi);
    } else {
      for (let dx = -3; dx <= 3; dx++) {
        setGear(map, chestX + dx, Math.round(wy), GEAR.apronDark);
      }
      setGear(map, chestX - 2, Math.round(chestY), GEAR.apronMid);
      setGear(map, chestX + 2, Math.round(chestY), GEAR.apronMid);
      setGear(map, chestX - 1, Math.round(chestY) + 2, GEAR.apronMid);
      setGear(map, chestX + 1, Math.round(chestY) + 2, GEAR.apronMid);
    }
  } else if (kind === 'npc_alchemist') {
    if (frontVisible) {
      if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
        setGear(map, hx - 1.2 + aim3d.fwdX * 0.8, hy - 0.5, GEAR.alchFlaskHi);
        setGear(map, hx + 1.2 + aim3d.fwdX * 0.8, hy - 0.5, GEAR.alchFlaskHi);
      } else {
        setGear(map, hx + aim3d.fwdX * 1.8, hy - 0.5, GEAR.alchFlaskHi);
        setGear(map, hx + aim3d.fwdX * 1.0, hy - 0.5, GEAR.alchFlask);
      }
    }
    for (let dx = -4; dx <= 4; dx++) {
      setGear(map, joints.neck[0] + dx, joints.neck[1] + 1, frontVisible && Math.abs(dx) <= 1 ? GEAR.gold : GEAR.alchHi);
      setGear(map, joints.waist[0] + dx, Math.round(wy), frontVisible && Math.abs(dx) <= 1 ? GEAR.gold : GEAR.alchDark);
    }
    for (let py = Math.round(chestY + 1); py <= Math.round(wy + 5); py++) {
      for (let dx = -3; dx <= 3; dx++) {
        setGear(map, chestX + dx, py, dx < 0 ? GEAR.alchHi : dx > 1 ? GEAR.alchDark : GEAR.alchMid);
      }
    }
  } else if (kind === 'npc_commander') {
    if (cloakInFront) {
      drawBackCloak(map, joints, aim3d, GEAR.cmdMid, GEAR.cmdDark, 14, 0);
    }
    setGear(map, cx, cy - 1, GEAR.gold);
    setGear(map, cx - aim3d.fwdX, cy - 2, GEAR.cmdHi);
    setGear(map, cx, cy - 2, GEAR.gold);
    setGear(map, cx - aim3d.fwdX * 2, cy - 2, GEAR.cmdHi);
    setGear(map, cx - aim3d.fwdX * 3, cy - 1, GEAR.cmdMid);
    setGear(map, cx - aim3d.fwdX * 4, cy + (cloakInFront ? 1 : 0), GEAR.cmdDark);
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] >= joints.chest[2] - 0.5) drawPauldron(map, sh, GEAR.gold, GEAR.cmdHi, GEAR.cmdDark, aim3d);
    }
    if (frontVisible) {
      for (let s = 0; s <= 4; s++) {
        const sxOff = Math.abs(aim3d.fwdX) >= 0.35 ? -aim3d.fwdX * 2 + aim3d.fwdX * s : -2 + s;
        setGear(map, chestX + sxOff, Math.round(chestY + s), s === 2 ? GEAR.gold : GEAR.cmdHi);
      }
    }
  }
  void frame;
  void sx;
  void sy;
}

function drawPaladinFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts) {
  const vis = opts._vis;
  const stance = opts.weaponStance || 'hammer';
  const hx = joints.head[0];
  const hy = joints.head[1];
  const cx = joints.crown[0];
  const cy = joints.crown[1];
  const chestX = joints.chest[0];
  const chestY = joints.chest[1];
  const wy = joints.waist[1];
  const goldHi = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.45);
  const goldMid = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.55);
  const goldDark = tintGearCol(GEAR.palHaloDark, vis?.helmTint, 0.6);
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  if (cloakInFront) {
    const cloakMid = tintGearCol(GEAR.palCrimsonMid, vis?.capeTint, 0.68);
    const cloakDark = tintGearCol(GEAR.palCrimsonDark, vis?.capeTint, 0.74);
    drawBackCloak(map, joints, aim3d, cloakMid, cloakDark, 14, 1);
  }

  setGear(map, cx - aim3d.fwdX, cy - 1, goldDark);
  setGear(map, cx, cy - 1, goldMid);
  setGear(map, cx + aim3d.fwdX, cy - 1, goldHi);
  setGear(map, cx, cy - 2, goldHi);
  if (frontVisible) {
    if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
      for (let dx = -1; dx <= 1; dx++) {
        setGear(map, hx + dx, hy, GEAR.ink);
        setGear(map, hx + dx, hy - 1, dx === 0 ? GEAR.palCoreHi : goldMid);
      }
    } else {
      setGear(map, hx + aim3d.fwdX * 1.1, hy, GEAR.ink);
      setGear(map, hx + aim3d.fwdX * 2.0, hy, GEAR.ink);
      setGear(map, hx + aim3d.fwdX * 1.1, hy - 1, goldMid);
      setGear(map, hx + aim3d.fwdX * 2.0, hy - 1, GEAR.palCoreHi);
    }
  } else {
    for (let dx = -2; dx <= 2; dx++) {
      setGear(map, hx + dx, hy, Math.abs(dx) <= 1 ? goldMid : GEAR.steelB);
      setGear(map, hx + dx, hy + 1, GEAR.steelD);
    }
  }

  for (const sh of [joints.shoulderN, joints.shoulderF]) {
    if (sh && sh[2] >= joints.chest[2] - 0.5) drawPauldron(map, sh, goldHi, goldMid, goldDark, aim3d);
  }

  if (frontVisible) {
    const ankleMidX = (joints.ankleN[0] + joints.ankleF[0]) * 0.5;
    const hemY = Math.min(-4, Math.round(Math.max(joints.ankleN[1], joints.ankleF[1]) - 1));
    const topY = Math.round(chestY);
    const tabardH = Math.max(8, hemY - topY);
    const widthScale = 0.7 + 0.3 * Math.abs(aim3d.fwdZ);
    for (let py = topY; py <= hemY; py++) {
      const u = (py - topY) / tabardH;
      const tx = chestX + (ankleMidX - chestX) * u * 0.35 + aim3d.fwdX * 0.4;
      const hw = Math.max(1, Math.round((u < 0.35 ? 3 : 2) * widthScale));
      for (let dx = -hw; dx <= hw; dx++) {
        let c = dx < 0 ? GEAR.palTabardHi : dx === hw ? GEAR.palTabardDark : GEAR.palTabardMid;
        if (py >= hemY - 1 || (Math.abs(dx) === hw && u > 0.35)) {
          c = py === hemY ? goldMid : goldDark;
        }
        setGear(map, tx + dx, py, c);
      }
    }

    for (let dx = -3; dx <= 3; dx++) {
      setGear(map, joints.waist[0] + dx, Math.round(wy), Math.abs(dx) <= 1 ? goldHi : GEAR.palCrimsonMid);
    }

    const crX = Math.round(chestX + aim3d.fwdX * 0.6);
    const crY = Math.round(chestY + 2);
    for (let dy = -2; dy <= 2; dy++) setGear(map, crX, crY + dy, dy < 0 ? goldHi : goldMid);
    for (let dx = -2; dx <= 2; dx++) setGear(map, crX + dx, crY - 1, dx <= 0 ? goldHi : goldDark);
  }

  const defFront = opts.defending && frontVisible;
  const activeFrontShield = !opts.defending && stance === 'sword_shield' && !pose.two && joints.handF[2] >= joints.chest[2] - 0.6;
  if (defFront || activeFrontShield) {
    const shX = opts.defending ? joints.chest[0] + aim3d.fwdX * 6 : joints.handF[0];
    const shY = opts.defending ? joints.chest[1] + 2 + aim3d.fwdZ * 2.5 : joints.handF[1] + 1;
    drawKiteShield(map, shX, shY, aim3d, vis?.capeTint, true);
    if (opts.defending) {
      addGlow(frame, sx + shX, sy + shY, 15, GEAR.palHaloMid & 0xffffff, 0.38);
      addGlow(frame, sx + shX, sy + shY, 8, GEAR.palCoreMid & 0xffffff, 0.25);
    }
  }
}

function drawNecroFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts) {
  const vis = opts._vis;
  const clock = opts.clock ?? 0;
  const stance = opts.weaponStance || 'scythe';
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  const shroudHi = tintGearCol(GEAR.necroHi, vis?.capeTint, 0.45);
  const shroudMid = tintGearCol(GEAR.necroMid, vis?.capeTint, 0.55);
  const shroudDark = tintGearCol(GEAR.necroDark, vis?.capeTint, 0.62);
  const shroudRim = tintGearCol(GEAR.blightDark, vis?.capeTint, 0.35);
  const hoodHi = tintGearCol(shroudHi, vis?.helmTint, 0.45);
  const hoodMid = tintGearCol(shroudMid, vis?.helmTint, 0.5);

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
    drawBackCloak(map, joints, aim3d, shroudMid, shroudDark, 15, 0, {
      hiCol: shroudHi,
      rimCol: shroudRim,
      ragged: true,
    });
  }

  for (const sh of [joints.shoulderN, joints.shoulderF]) {
    if (sh && sh[2] >= joints.chest[2] - 0.5) drawBoneRibPauldron(map, sh, aim3d, vis);
  }

  const beltY = Math.round(waistY);
  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, waistX + dx, beltY, GEAR.necroDeep);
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
      const c = !frontVisible && Math.abs(dx) <= 0.6 ? shroudDark : row <= 0 && dx <= 0 ? hoodHi : hoodMid;
      setGear(map, gx, ly, c);
    }
  }

  const hornSpread = 2.4 + Math.abs(aim3d.rightX) * 1.4;
  for (const s of [-1, 1]) {
    const baseX = hx + s * hornSpread - aim3d.fwdX * 0.7;
    setGear(map, baseX, cy + 1, GEAR.boneDark);
    setGear(map, baseX + s * 0.9, cy, GEAR.boneMid);
    setGear(map, baseX + s * 1.2 - aim3d.fwdX * 0.5, cy - 1, GEAR.boneHi);
    setGear(map, baseX + s * 0.7 - aim3d.fwdX * 0.9, cy - 2, hoodHi);
  }

  if (frontVisible) {
    const eyeCol = tintGearCol(GEAR.blightBright, vis?.helmTint, 0.4);
    if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
      setGear(map, hx - 1.2 + aim3d.fwdX * 0.7, hy, eyeCol);
      setGear(map, hx + 1.2 + aim3d.fwdX * 0.7, hy, eyeCol);
      addGlow(frame, sx + hx, sy + hy, 6, GEAR.blightCore & 0xffffff, 0.44);
    } else {
      const ex = hx + aim3d.fwdX * 1.8;
      setGear(map, ex, hy, eyeCol);
      addGlow(frame, sx + ex, sy + hy, 6, GEAR.blightCore & 0xffffff, 0.44);
    }
    for (let dx = -2; dx <= 2; dx += 2) {
      setGear(map, joints.neck[0] + dx + aim3d.fwdX * 0.6, joints.neck[1] + 2, GEAR.boneMid);
    }
  }

  if (opts.defending && frontVisible) {
    const wx = joints.chest[0] + aim3d.fwdX * 6;
    const wy = joints.chest[1] + 2 + aim3d.fwdZ * 2.5;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        setGear(map, wx + dx, wy + dy, Math.abs(dx) === 2 ? GEAR.boneHi : dy === 0 && dx === 0 ? GEAR.blightBright : GEAR.necroHi);
      }
    }
    addGlow(frame, sx + wx, sy + wy, 13, GEAR.blightCore & 0xffffff, 0.42);
  } else if (!opts.defending && stance === 'staff' && joints.handF[2] >= joints.chest[2] - 0.6) {
    drawPhylacterySkull(frame, map, joints.handF, clock, sx, sy, false, vis);
  }
  void pose;
}

function drawClericFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts) {
  const vis = opts._vis;
  const clock = opts.clock ?? 0;
  const stance = opts.weaponStance || 'holy_bow';
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  const capeHi = tintGearCol(GEAR.azureHi, vis?.capeTint, 0.45);
  const capeMid = tintGearCol(GEAR.azureMid, vis?.capeTint, 0.55);
  const capeDark = tintGearCol(GEAR.azureDark, vis?.capeTint, 0.62);
  const goldTrim = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.45);
  const goldHi = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.42);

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
    drawBackCloak(map, joints, aim3d, capeMid, capeDark, 15, 1, {
      hiCol: capeHi,
      rimCol: goldTrim,
    });
  }

  for (const sh of [joints.shoulderN, joints.shoulderF]) {
    if (sh && sh[2] >= joints.chest[2] - 0.5) drawPauldron(map, sh, goldHi, goldTrim, capeMid, aim3d);
  }

  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, waistX + dx, Math.round(waistY), Math.abs(dx) <= 1 ? goldHi : goldTrim);
  }
  if (frontVisible) {
    const sxC = Math.round(chestX + aim3d.fwdX * 0.7);
    const gap = Math.abs(aim3d.fwdZ) > 0.45 ? 1.5 : 0.8;
    for (let py = Math.round(chestY); py <= Math.round(waistY) + 5; py++) {
      setGear(map, sxC - gap, py, py > waistY + 3 ? goldTrim : capeMid);
      setGear(map, sxC + gap, py, py > waistY + 3 ? goldTrim : capeMid);
    }
    setGear(map, sxC, Math.round(chestY) + 1, goldHi);
  }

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
    for (let dy = 1; dy <= 4; dy++) {
      setGear(map, hx - 1.4, hy + dy, dy === 4 ? goldTrim : capeMid);
      setGear(map, hx + 1.4, hy + dy, dy === 4 ? goldTrim : capeMid);
    }
  }

  if (opts.defending && frontVisible) {
    const sxD = joints.chest[0] + aim3d.fwdX * 6;
    const syD = joints.chest[1] + 1 + aim3d.fwdZ * 2.5;
    for (let dy = -5; dy <= 5; dy++) {
      const hw = Math.max(0, 3 - Math.floor(Math.abs(dy) * 0.5));
      for (let dx = -hw; dx <= hw; dx++) {
        const isRim = Math.abs(dx) === hw || Math.abs(dy) === 5;
        setGear(map, sxD + dx, syD + dy, isRim ? goldHi : dx === 0 || dy === 0 ? GEAR.azureHi : GEAR.ivoryHi);
      }
    }
    addGlow(frame, sx + sxD, sy + syD, 15, GEAR.palHaloMid & 0xffffff, 0.44);
  } else if (!opts.defending && joints.handF[2] >= joints.chest[2] - 0.6) {
    if (stance === 'holy_bow') {
      drawHolyGreatbow(frame, map, joints.handF, aim3d, false, sx, sy, clock, vis);
    } else {
      drawSacredChaliceOrTome(frame, map, joints.handF, aim3d, false, sx, sy, vis);
    }
  }
  void pose;
}

function drawFrontAttachments(frame, pose, joints, sx, sy, opts) {
  const kind = opts.attachment;
  if (!kind) return;
  const alpha = opts.alpha ?? 1;
  const skinInfo = opts._skinInfo;
  const vis = opts._vis;
  const aim3d = opts._aim3d;
  const map = new Map();
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  const hx = joints.head[0];
  const hy = joints.head[1];
  const cx = joints.crown[0];
  const cy = joints.crown[1];

  if (kind === 'knight') {
    if (cloakInFront && vis?.capeTint) {
      drawBackCloak(
        map,
        joints,
        aim3d,
        tintGearCol(GEAR.shieldRed, vis.capeTint, 0.72),
        tintGearCol(GEAR.shieldRedD, vis.capeTint, 0.8),
        13,
        0
      );
    }
    const phHi = tintGearCol(GEAR.steelHi, vis?.helmTint, 0.45);
    const phMid = tintGearCol(GEAR.steelB, vis?.helmTint, 0.55);
    const phDark = tintGearCol(GEAR.steelD, vis?.helmTint, 0.6);
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] >= joints.chest[2] - 0.5) drawPauldron(map, sh, phHi, phMid, phDark, aim3d);
    }

    const pHi = tintGearCol(GEAR.plumeHi, vis?.helmTint, 0.72);
    const pMid = tintGearCol(GEAR.plumeMid, vis?.helmTint, 0.72);
    const pDark = tintGearCol(GEAR.plumeDark, vis?.helmTint, 0.72);
    setGear(map, cx, cy - 1, tintGearCol(GEAR.gold, vis?.helmTint, 0.55));
    setGear(map, cx - aim3d.fwdX, cy - 2, pHi);
    setGear(map, cx, cy - 2, pHi);
    setGear(map, cx - aim3d.fwdX * 2, cy - 2, pMid);
    setGear(map, cx - aim3d.fwdX * 3, cy - 1, pMid);
    setGear(map, cx - aim3d.fwdX * 4, cy + (cloakInFront ? 1 : 0), pDark);
    setGear(map, cx - aim3d.fwdX * 4, cy + (cloakInFront ? 2 : 1), pDark);
    if (frontVisible) {
      if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
        for (let dx = -1; dx <= 1; dx++) {
          setGear(map, hx + dx, hy, GEAR.ink);
          setGear(map, hx + dx, hy - 1, dx === 0 ? GEAR.steelHi : tintGearCol(GEAR.gold, vis?.helmTint, 0.5));
        }
      } else {
        setGear(map, hx + aim3d.fwdX * 2, hy, GEAR.ink);
        setGear(map, hx + aim3d.fwdX * 1.1, hy, GEAR.ink);
        setGear(map, hx + aim3d.fwdX * 1.1, hy - 1, tintGearCol(GEAR.gold, vis?.helmTint, 0.5));
        setGear(map, hx + aim3d.fwdX * 2, hy - 1, GEAR.steelHi);
      }
    } else {
      for (let dx = -2; dx <= 2; dx++) {
        setGear(map, hx + dx, hy, GEAR.steelB);
        setGear(map, hx + dx, hy + 1, GEAR.steelD);
      }
    }
    const defFront = opts.defending && frontVisible;
    const armFront = !opts.defending && joints.handF[2] >= joints.chest[2] - 0.6;
    if (defFront || armFront) {
      const shX = opts.defending ? joints.chest[0] + aim3d.fwdX * 6 : joints.handF[0];
      const shY = opts.defending ? joints.chest[1] + 2 + aim3d.fwdZ * 2.5 : joints.handF[1] + 1;
      drawKiteShield(map, shX, shY, aim3d, vis?.capeTint, false);
      if (opts.defending) addGlow(frame, sx + shX, sy + shY, 13, GEAR.gold & 0xffffff, 0.25);
    }
  } else if (kind === 'paladin') {
    drawPaladinFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts);
  } else if (kind === 'necromancer') {
    drawNecroFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts);
  } else if (kind === 'cleric') {
    drawClericFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts);
  } else if (kind === 'mage') {
    drawWarlockRobeAndGear(frame, map, pose, joints, sx, sy, aim3d, opts);
  } else if (kind === 'ranger') {
    drawRangerGear(frame, map, joints, sx, sy, aim3d, opts);
  } else if (kind === 'npc_blacksmith' || kind === 'npc_alchemist' || kind === 'npc_commander') {
    drawNpcFrontGear(frame, map, kind, joints, sx, sy, aim3d);
  } else if (kind === 'axe') {
    for (const side of [-1, 1]) {
      setGear(map, cx + side * 2, cy, GEAR.boneDark);
      setGear(map, cx + side * 3, cy - 1, GEAR.boneMid);
      setGear(map, cx + side * 3, cy - 2, GEAR.boneHi);
    }
    if (frontVisible) {
      if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
        putPixel(frame, sx + Math.round(hx - 1.2 + aim3d.fwdX * 0.8), sy + Math.round(hy), GEAR.plumeHi, alpha, skinInfo, true);
        putPixel(frame, sx + Math.round(hx + 1.2 + aim3d.fwdX * 0.8), sy + Math.round(hy), GEAR.plumeHi, alpha, skinInfo, true);
      } else {
        putPixel(frame, sx + Math.round(hx + aim3d.fwdX * 2), sy + Math.round(hy), GEAR.plumeHi, alpha, skinInfo, true);
      }
    }
    if (joints.handF[2] >= joints.chest[2] - 0.6) {
      drawBuckler(map, joints.handF[0], joints.handF[1]);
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
      if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
        putPixel(frame, sx + Math.round(hx - 1.1 + aim3d.fwdX * 0.8), sy + Math.round(hy), GEAR.emberHi, alpha, skinInfo, true);
        putPixel(frame, sx + Math.round(hx + 1.1 + aim3d.fwdX * 0.8), sy + Math.round(hy), GEAR.emberHi, alpha, skinInfo, true);
        addGlow(frame, sx + hx, sy + hy, 5, GEAR.emberMid & 0xffffff, 0.35);
      } else {
        putPixel(frame, sx + Math.round(hx + aim3d.fwdX * 2), sy + Math.round(hy), GEAR.emberHi, alpha, skinInfo, true);
        addGlow(frame, sx + hx + aim3d.fwdX * 2, sy + hy, 5, GEAR.emberMid & 0xffffff, 0.35);
      }
    }
  }

  if (!pose.weapon && joints.handN[2] >= joints.chest[2] - 0.9) {
    drawHandWeapon(frame, map, kind, pose, joints, sx, sy, aim3d, false, vis, opts);
  } else if (kind === 'mage' && pose.weapon) {
    const glowCol = vis?.weaponTint ? (vis.weaponTint & 0xffffff) : (vis?.elemAura?.glow ?? (GEAR.crystBright & 0xffffff));
    addGlow(frame, sx + joints.handN[0], sy + joints.handN[1], 10, glowCol, 0.4);
  } else if (kind === 'paladin' && pose.weapon) {
    const glowCol = vis?.weaponTint ? (vis.weaponTint & 0xffffff) : (GEAR.palCoreMid & 0xffffff);
    addGlow(frame, sx + joints.handN[0], sy + joints.handN[1], 14, glowCol, 0.42);
    addGlow(frame, sx + joints.handN[0], sy + joints.handN[1], 10, GEAR.palHaloMid & 0xffffff, 0.28);
  }

  if (map.size > 0) commitGearPixels(frame, map, sx, sy, alpha, skinInfo);
}

function drawKiteShield(map, cx, cy, aim3d, capeTint = 0, isPaladin = false) {
  const red = tintGearCol(GEAR.shieldRed, capeTint, 0.55);
  const redD = tintGearCol(GEAR.shieldRedD, capeTint, 0.62);
  const xScale = 0.68 + 0.32 * (1 - Math.abs(aim3d.fwdZ));
  for (let dy = -5; dy <= 5; dy++) {
    const baseHw = dy < 0 ? 3 : Math.max(0, 3 - (dy / 5) * 2.5);
    const hw = Math.max(dy === 5 ? 0 : 1, Math.round(baseHw * xScale));
    for (let dx = -hw; dx <= hw; dx++) {
      const isEdge = Math.abs(dx) === hw || dy === -5 || dy === 5;
      let c;
      if (isPaladin) {
        if (isEdge) c = dx * aim3d.faceSign >= 0 ? GEAR.steelHi : GEAR.steelB;
        else if (dx === 0 || dy === -1) c = dy === -1 && dx === 0 ? GEAR.palHaloCore : GEAR.palHaloMid;
        else c = dx < 0 ? GEAR.palTabardHi : GEAR.palTabardDark;
      } else {
        if (isEdge) c = dx * aim3d.faceSign >= 0 ? GEAR.steelHi : GEAR.steelB;
        else if (dx === 0 || dy === -1) c = GEAR.gold;
        else c = dx < 0 ? red : redD;
      }
      setGear(map, cx + dx, cy + dy, c);
    }
  }
}

function drawBuckler(map, cx, cy) {
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > 3.2) continue;
      const c = d > 2.2 ? GEAR.steelD : d < 1.1 ? GEAR.steelHi : GEAR.rust;
      setGear(map, cx + dx, cy + dy, c);
    }
  }
}

function drawHandWeapon(frame, map, kind, pose, joints, sx, sy, aim3d, isBack, vis, opts) {
  const hx = joints.handN[0];
  const hy = joints.handN[1];
  const wTint = vis?.weaponTint || vis?.elemAura?.edge || 0;
  const eCore = vis?.elemAura?.core || vis?.weaponTint || 0;

  if (kind === 'paladin') {
    const stance = opts?.weaponStance || 'hammer';
    if (stance === 'sword_shield') {
      // Glowing golden-white Sunblade
      const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -0.92);
      const L = Math.round(20 * lenScale);
      const edgeHi = tintGearCol(GEAR.palHaloCore, eCore, 0.45);
      const bladeMid = tintGearCol(GEAR.palHaloMid, wTint, 0.55);
      const bladeDark = tintGearCol(GEAR.palHaloDark, wTint, 0.55);
      for (let i = -3; i <= 1; i += 0.5) {
        setGear(map, hx + dx * i, hy + dy * i, i < -2 ? GEAR.palHaloCore : GEAR.palCrimsonMid);
      }
      for (let k = -3.0; k <= 3.0; k += 0.5) {
        setGear(map, hx + dx * 2 + px * k, hy + dy * 2 + py * k, Math.abs(k) > 2 ? GEAR.palHaloDark : GEAR.palHaloCore);
      }
      for (let i = 3; i <= L; i += 0.45) {
        const u = (i - 3) / Math.max(1, L - 3);
        const w = u > 0.78 ? (1 - (u - 0.78) / 0.22) * 1.45 : 1.45;
        for (let k = -w; k <= w; k += 0.45) {
          const c = Math.abs(k) < 0.4 ? edgeHi : k > 0 ? edgeHi : u > 0.6 ? bladeMid : bladeDark;
          setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, c);
        }
      }
      if (!isBack) {
        const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.palHaloMid & 0xffffff));
        addGlow(frame, sx + hx + dx * (L * 0.65), sy + hy + dy * (L * 0.65), 14, gCol, 0.38);
      }
      return;
    }

    // Towering 2H Celestial Warhammer (wrapped leather shaft, winged gold collar, twin silver heads & glowing cyan orbs)
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.08);
    const top = Math.round(16 * lenScale);
    for (let i = -9; i <= top - 4; i += 0.45) {
      const gripStripe = (Math.floor(i + 12) & 1) === 0;
      for (let k = -0.7; k <= 0.7; k += 0.45) {
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, gripStripe ? GEAR.leatherHi : GEAR.leatherDark);
      }
    }
    // Golden pommel with cyan core gem
    setGear(map, hx + dx * -10, hy + dy * -10, GEAR.palCoreMid);
    setGear(map, hx + dx * -10 + px, hy + dy * -10 + py, GEAR.palHaloDark);
    setGear(map, hx + dx * -10 - px, hy + dy * -10 - py, GEAR.palHaloDark);

    // Winged gold collar below hammerhead
    for (let k = -3.6; k <= 3.6; k += 0.45) {
      const ak = Math.abs(k);
      const wingUp = ak > 1.8 ? (ak - 1.8) * 0.55 : 0;
      setGear(map, hx + dx * (top - 3 + wingUp) + px * k, hy + dy * (top - 3 + wingUp) + py * k, ak > 2.4 ? GEAR.palHaloCore : GEAR.palHaloMid);
      setGear(map, hx + dx * (top - 2 + wingUp) + px * k, hy + dy * (top - 2 + wingUp) + py * k, GEAR.palHaloDark);
    }

    // Twin broad silver-steel warhammer head blocks + cyan celestial core orbs
    const cOrbHi = tintGearCol(GEAR.palCoreHi, eCore, 0.45);
    const cOrbMid = tintGearCol(GEAR.palCoreMid, wTint, 0.55);
    const cOrbDark = tintGearCol(GEAR.palCoreDark, wTint, 0.6);
    for (let i = top - 1; i <= top + 4; i += 0.45) {
      const u = (i - (top - 1)) / 5;
      for (let k = -5.2; k <= 5.2; k += 0.45) {
        const ak = Math.abs(k);
        if (ak > 4.6 && (u < 0.12 || u > 0.88)) continue;
        let c;
        if (ak <= 1.7 && u >= 0.2 && u <= 0.8) {
          c = ak < 0.85 && u > 0.3 && u < 0.7 ? cOrbHi : cOrbMid;
        } else if (ak <= 2.3 && u >= 0.15 && u <= 0.85) {
          c = GEAR.palHaloMid;
        } else if (ak >= 3.2 && ak <= 4.3 && u >= 0.25 && u <= 0.75) {
          c = ak < 3.8 && u > 0.35 && u < 0.65 ? cOrbHi : cOrbDark;
        } else {
          c = ak > 4.2 ? GEAR.steelHi : u > 0.65 ? GEAR.steelA : GEAR.steelB;
        }
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, c);
      }
    }
    if (!isBack) {
      const headX = sx + hx + dx * (top + 1.5);
      const headY = sy + hy + dy * (top + 1.5);
      addGlow(frame, headX, headY, 17, cOrbMid & 0xffffff, 0.46);
      addGlow(frame, headX, headY, 12, GEAR.palHaloMid & 0xffffff, 0.3);
    }
    return;
  }

  if (kind === 'knight' || kind === 'npc_commander') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -0.92);
    const L = Math.round((kind === 'npc_commander' ? 22 : 20) * lenScale);
    const edgeHi = tintGearCol(GEAR.steelHi, eCore, 0.5);
    const bladeMid = tintGearCol(GEAR.steelA, wTint, 0.62);
    const bladeDark = tintGearCol(GEAR.steelD, wTint, 0.55);
    for (let i = -3; i <= 1; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, i < -2 ? GEAR.gold : GEAR.grip);
    }
    for (let k = -2.8; k <= 2.8; k += 0.5) {
      setGear(map, hx + dx * 2 + px * k, hy + dy * 2 + py * k, Math.abs(k) > 2 ? GEAR.goldD : GEAR.gold);
    }
    for (let i = 3; i <= L; i += 0.45) {
      const u = (i - 3) / Math.max(1, L - 3);
      const w = u > 0.78 ? (1 - (u - 0.78) / 0.22) * 1.4 : 1.4;
      for (let k = -w; k <= w; k += 0.45) {
        const c = k > 0.35 ? edgeHi : k < -0.35 ? bladeDark : bladeMid;
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, c);
      }
    }
    if (!isBack && vis?.elemAura) {
      addGlow(frame, sx + hx + dx * (L * 0.7), sy + hy + dy * (L * 0.7), 11, vis.elemAura.glow, 0.36);
    }
  } else if (kind === 'mage') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.36);
    const top = Math.round(16 * lenScale);
    for (let i = -12; i <= top - 1; i += 0.45) {
      const twist = Math.sin(i * 0.48) * 0.65;
      const w = i > top - 4 ? 1.05 : 0.78;
      for (let k = -w; k <= w; k += 0.45) {
        const c = k < -0.25 ? GEAR.gnarlHi : k > 0.3 ? GEAR.gnarlDark : GEAR.gnarlMid;
        setGear(map, hx + dx * i + px * (k + twist), hy + dy * i + py * (k + twist), c);
      }
    }
    setGear(map, hx + dx * (top - 1) + px * 2.2, hy + dy * (top - 1) + py * 2.2, GEAR.gnarlHi);
    setGear(map, hx + dx * top + px * 2.6, hy + dy * top + py * 2.6, GEAR.gnarlMid);
    setGear(map, hx + dx * (top - 1) - px * 2.2, hy + dy * (top - 1) - py * 2.2, GEAR.gnarlMid);
    setGear(map, hx + dx * top - px * 2.6, hy + dy * top - py * 2.6, GEAR.gnarlDark);

    const cCore = tintGearCol(GEAR.crystCore, eCore, 0.45);
    const cBright = tintGearCol(GEAR.crystBright, wTint, 0.65);
    const cMid = tintGearCol(GEAR.crystMid, wTint, 0.68);
    const cDark = tintGearCol(GEAR.crystDark, wTint, 0.72);
    const stampShard = (baseI, tipI, offK, baseW) => {
      for (let i = baseI; i <= tipI; i += 0.42) {
        const u = (i - baseI) / Math.max(1, tipI - baseI);
        const w = baseW * (1 - u * 0.88);
        for (let k = -w; k <= w; k += 0.42) {
          let c = cMid;
          if (u > 0.72 || k < -w * 0.35) c = cCore;
          else if (k < w * 0.25) c = cBright;
          else c = cDark;
          setGear(map, hx + dx * i + px * (offK + k), hy + dy * i + py * (offK + k), c);
        }
      }
    };
    stampShard(top, top + 5.5, -2.1, 1.35);
    stampShard(top, top + 6.0, 2.0, 1.35);
    stampShard(top + 0.5, top + 8.5, 0.0, 1.8);

    const ox = hx + dx * (top + 4.5);
    const oy = hy + dy * (top + 4.5);
    if (!isBack) {
      const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.crystBright & 0xffffff));
      addGlow(frame, sx + ox, sy + oy, 16, gCol, 0.52);
      addGlow(frame, sx + ox, sy + oy, 7, cCore & 0xffffff, 0.42);
    }
  } else if (kind === 'ranger') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -0.58);
    const L = Math.round(11 * lenScale);
    const edgeHi = tintGearCol(GEAR.steelHi, eCore, 0.52);
    const bladeMid = tintGearCol(GEAR.steelB, wTint, 0.65);
    const bladeDark = tintGearCol(GEAR.steelD, wTint, 0.65);
    for (let i = -2; i <= 1; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, i === 1 ? GEAR.gold : GEAR.leatherDark);
    }
    for (let i = 2; i <= L; i += 0.45) {
      const u = (i - 2) / Math.max(1, L - 2);
      const curve = u * u * 1.4;
      const w = (1 - u * 0.72) * 1.1;
      for (let k = -w; k <= w; k += 0.45) {
        const c = k > 0.25 ? edgeHi : k < -0.25 ? bladeDark : bladeMid;
        setGear(map, hx + dx * i + px * (k + curve), hy + dy * i + py * (k + curve), c);
      }
    }
    if (!isBack && vis?.elemAura) {
      addGlow(frame, sx + hx + dx * 6, sy + hy + dy * 6, 8, vis.elemAura.glow, 0.34);
    }
  } else if (kind === 'necromancer') {
    const stance = opts?.weaponStance || 'scythe';
    if (stance === 'staff') {
      const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.32);
      const top = Math.round(16 * lenScale);
      for (let i = -11; i <= top - 2; i += 0.48) {
        const w = i > top - 5 ? 0.95 : 0.72;
        for (let k = -w; k <= w; k += 0.48) {
          setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, k > 0 ? GEAR.boneDark : GEAR.boneMid);
        }
      }
      setGear(map, hx + dx * (top - 1) + px * 2.2, hy + dy * (top - 1) + py * 2.2, GEAR.boneHi);
      setGear(map, hx + dx * (top - 1) - px * 2.2, hy + dy * (top - 1) - py * 2.2, GEAR.boneHi);
      setGear(map, hx + dx * (top + 0.5) + px * 2.6, hy + dy * (top + 0.5) + py * 2.6, GEAR.necroHi);
      setGear(map, hx + dx * (top + 0.5) - px * 2.6, hy + dy * (top + 0.5) - py * 2.6, GEAR.necroHi);
      const ox = hx + dx * (top + 2.8);
      const oy = hy + dy * (top + 2.8);
      const core = tintGearCol(GEAR.blightBright, eCore, 0.45);
      const mid = tintGearCol(GEAR.blightCore, wTint, 0.55);
      for (let dy0 = -2; dy0 <= 2; dy0++) {
        for (let dx0 = -2; dx0 <= 2; dx0++) {
          const d = Math.hypot(dx0, dy0);
          if (d > 2.2) continue;
          setGear(map, ox + dx0, oy + dy0, d < 0.9 ? core : d < 1.6 ? mid : GEAR.soulViolet);
        }
      }
      if (!isBack) {
        const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.blightCore & 0xffffff));
        addGlow(frame, sx + ox, sy + oy, 15, gCol, 0.5);
      }
    } else {
      const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.16);
      const top = Math.round(17 * lenScale);
      for (let i = -11; i <= top; i += 0.45) {
        const rib = ((Math.round(i + 15) % 3) === 0);
        for (let k = -0.7; k <= 0.7; k += 0.45) {
          setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, rib ? GEAR.boneHi : k > 0 ? GEAR.boneDark : GEAR.boneMid);
        }
      }
      setGear(map, hx + dx * top, hy + dy * top, GEAR.boneHi);
      setGear(map, hx + dx * top + px, hy + dy * top + py, GEAR.blightCore);
      const edgeHi = tintGearCol(GEAR.necroCyan, eCore, 0.45);
      const bladeMid = tintGearCol(GEAR.blightCore, wTint, 0.55);
      const bladeDark = GEAR.necroHi;
      for (let s = 0; s <= 15; s += 0.45) {
        const u = s / 15;
        const backDrop = -u * u * 7.5 + 1.2;
        const w = (1 - u * 0.72) * 2.2;
        for (let k = -w; k <= w; k += 0.45) {
          const bx = hx + dx * (top + backDrop + k * 0.4) + px * s;
          const by = hy + dy * (top + backDrop + k * 0.4) + py * s;
          const c = k > w * 0.3 ? edgeHi : k > -w * 0.2 ? bladeMid : bladeDark;
          setGear(map, bx, by, c);
        }
      }
      if (!isBack) {
        const gx = sx + hx + dx * (top - 1) + px * 7;
        const gy = sy + hy + dy * (top - 1) + py * 7;
        const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.blightCore & 0xffffff));
        addGlow(frame, gx, gy, 15, gCol, 0.46);
      }
    }
  } else if (kind === 'cleric') {
    const stance = opts?.weaponStance || 'holy_bow';
    if (stance === 'holy_bow') {
      setGear(map, hx, hy, GEAR.palHaloCore);
      setGear(map, hx + Math.round(aim3d.fwdX), hy, GEAR.azureHi);
    } else {
      const clock = opts?.clock ?? 0;
      const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.24);
      const top = Math.round(16 * lenScale);
      const goldHi = tintGearCol(GEAR.palHaloCore, eCore, 0.45);
      const goldMid = tintGearCol(GEAR.palHaloMid, wTint, 0.55);
      for (let i = -10; i <= top; i += 0.45) {
        const wrap = i > top - 4;
        for (let k = -0.65; k <= 0.65; k += 0.45) {
          setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, wrap ? goldMid : k > 0 ? GEAR.ivoryDark : GEAR.ivoryHi);
        }
      }
      setGear(map, hx + dx * (top + 1) + px * 1.4, hy + dy * (top + 1) + py * 1.4, goldHi);
      setGear(map, hx + dx * (top + 2) + px * 2.5, hy + dy * (top + 2) + py * 2.5, goldMid);
      setGear(map, hx + dx * (top + 1.5) + px * 3.5, hy + dy * (top + 1.5) + py * 3.5, goldMid);
      const sway = Math.sin(clock * 3.8) * 0.6;
      const cx = hx + dx * (top - 0.5) + px * (3.6 + sway);
      const cy = hy + dy * (top - 0.5) + py * (3.6 + sway) + 2;
      setGear(map, cx, cy - 2, GEAR.palHaloDark);
      setGear(map, cx - 1, cy - 1, goldMid);
      setGear(map, cx, cy - 1, GEAR.holyWhite);
      setGear(map, cx + 1, cy - 1, goldMid);
      setGear(map, cx - 1, cy, GEAR.azureMid);
      setGear(map, cx, cy, goldHi);
      setGear(map, cx + 1, cy, GEAR.azureMid);
      setGear(map, cx, cy + 1, goldMid);
      if (!isBack) {
        const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.palHaloMid & 0xffffff));
        addGlow(frame, sx + cx, sy + cy, 15, gCol, 0.48);
      }
    }
  } else if (kind === 'npc_blacksmith') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.05);
    const top = Math.round(13 * lenScale);
    for (let i = -3; i <= top; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, GEAR.woodD);
    }
    for (let i = top - 2; i <= top + 2; i += 0.45) {
      for (let k = -3.4; k <= 3.4; k += 0.45) {
        const hot = Math.abs(k) > 2.3;
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, hot ? GEAR.emberMid : k > 0 ? GEAR.steelB : GEAR.steelD);
      }
    }
    if (!isBack) addGlow(frame, sx + hx + dx * top, sy + hy + dy * top, 12, GEAR.emberMid & 0xffffff, 0.42);
  } else if (kind === 'npc_alchemist') {
    const fxOff = Math.round(aim3d.fwdX * 2);
    setGear(map, hx + fxOff, hy - 3, GEAR.leatherHi);
    for (let dy = -2; dy <= 2; dy++) {
      const hw = dy <= -1 ? 1 : 2.2;
      for (let dx0 = -Math.ceil(hw); dx0 <= Math.ceil(hw); dx0++) {
        const c = dy <= -1 ? GEAR.alchFlaskHi : dx0 < 0 ? GEAR.alchFlaskHi : GEAR.alchFlask;
        setGear(map, hx + fxOff + dx0, hy + dy, c);
      }
    }
    if (!isBack) addGlow(frame, sx + hx + fxOff, sy + hy, 11, GEAR.alchFlask & 0xffffff, 0.45);
  } else if (kind === 'axe') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -0.82);
    const top = Math.round(16 * lenScale);
    for (let i = -5; i <= top; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, i > top - 4 ? GEAR.steelD : GEAR.woodD);
    }
    for (let i = top - 5; i <= top + 1; i += 0.45) {
      const u = (i - (top - 5)) / 6;
      const reach = 4.8 + Math.sin(u * Math.PI) * 2.4;
      for (let k = 0; k <= reach; k += 0.45) {
        if (u > 0.35 && u < 0.62 && k > reach - 1.6) continue;
        let c = GEAR.steelD;
        if (k > reach - 1.3) c = GEAR.steelHi;
        else if (k > reach - 2.4) c = GEAR.steelB;
        else if (u < 0.25) c = GEAR.rust;
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, c);
      }
    }
  } else if (kind === 'staff') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.3);
    const top = Math.round(16 * lenScale);
    for (let i = -9; i <= top - 2; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, i > top - 5 ? GEAR.steelD : GEAR.gripD);
    }
    setGear(map, hx + dx * (top - 1) + px * 2, hy + dy * (top - 1) + py * 2, GEAR.steelB);
    setGear(map, hx + dx * (top - 1) - px * 2, hy + dy * (top - 1) - py * 2, GEAR.steelB);
    setGear(map, hx + dx * (top + 1) + px * 2.2, hy + dy * (top + 1) + py * 2.2, GEAR.steelD);
    setGear(map, hx + dx * (top + 1) - px * 2.2, hy + dy * (top + 1) - py * 2.2, GEAR.steelD);
    const ox = hx + dx * (top + 1.2);
    const oy = hy + dy * (top + 1.2);
    for (let oy0 = -1.5; oy0 <= 1.5; oy0++) {
      for (let ox0 = -1.5; ox0 <= 1.5; ox0++) {
        const d = Math.hypot(ox0, oy0);
        if (d > 1.8) continue;
        setGear(map, ox + ox0, oy + oy0, d < 0.8 ? GEAR.emberHi : d < 1.3 ? GEAR.emberMid : GEAR.emberDark);
      }
    }
    if (!isBack) addGlow(frame, sx + ox, sy + oy, 14, GEAR.emberMid & 0xffffff, 0.45);
  }
}

export function blitPosed(frame, pose, sx, sy, opts = {}) {
  // Only heroId picks the organic hero: monsters reuse hero names as gear kinds (archer 'ranger', overlord 'knight')
  const heroKey = ORGANIC_HERO_IDS.has(opts.heroId) ? opts.heroId : null;
  if (heroKey) {
    renderOrganicHero(frame, sx, sy, { ...opts, pose, heroId: heroKey });
    return;
  }
  if (!pose) return;
  const alpha = opts.alpha ?? 1;
  if (alpha <= 0.005) return;

  const rawYaw = opts.yaw ?? pose.yaw;
  let whole;
  let poseForRig;
  if (typeof rawYaw === 'number' && Number.isFinite(rawYaw)) {
    whole = normalizeSnappedYaw(rawYaw);
    poseForRig = pose.yaw === whole && (pose.face ?? 1) === 1 ? pose : { ...pose, face: 1, yaw: whole };
  } else {
    const face = (opts.face ?? pose.face ?? 1) < 0 ? -1 : 1;
    whole = face < 0 ? Math.PI : 0;
    poseForRig = pose.face === face ? pose : { ...pose, face };
  }
  const r = posed(poseForRig);

  if (opts.ghost) {
    const ghostAlpha = typeof opts.ghost === 'object' ? (opts.ghost.alpha ?? 0.45) : (opts.alpha ?? 0.45);
    const gc = toUint32Color(opts.ghostColor ?? (typeof opts.ghost === 'object' ? opts.ghost.tint : null) ?? GHOST_DEFAULT) || GHOST_DEFAULT;
    const k = clamp(ghostAlpha, 0, 1);
    const r0 = (gc & 255) * k;
    const g0 = ((gc >>> 8) & 255) * k;
    const b0 = ((gc >>> 16) & 255) * k;
    const W = frame.w;
    const H = frame.h;
    for (let i = 0; i < r.n; i++) {
      const px = sx + r.xs[i];
      const py = sy + r.ys[i];
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const idx = py * W + px;
      const d = frame.light[idx];
      frame.light[idx] =
        (255 << 24) |
        (Math.min(255, ((d >>> 16) & 255) + b0) << 16) |
        (Math.min(255, ((d >>> 8) & 255) + g0) << 8) |
        Math.min(255, (d & 255) + r0);
    }
    return;
  }

  const normMap = normalizePaletteMap(opts.paletteMap);
  const skinInfo = resolveSkin(opts.skin, opts.skinAlpha);
  const hasGear = Boolean(opts.attachment);
  const joints = hasGear ? skeleton(poseForRig).joints : null;
  const vis = resolveVisualOverrides(opts);
  const aim3d = hasGear ? resolveAim3D(whole) : null;
  const gearOpts = hasGear ? { ...opts, face: aim3d.faceSign, _aim3d: aim3d, _skinInfo: skinInfo, _vis: vis } : null;

  if (joints) {
    drawBackAttachments(frame, poseForRig, joints, sx, sy, gearOpts);
  }

  const W = frame.w;
  const H = frame.h;
  const C = frame.color;
  const L = frame.light;
  const clock = opts.clock ?? 0;
  const enragePulse = opts.enraged ? (0.45 + 0.35 * Math.sin(clock * 9)) : 0;

  for (let i = 0; i < r.n; i++) {
    const px = sx + r.xs[i];
    const py = sy + r.ys[i];
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    if (alpha < 1 && alpha <= BAYER[((py & 3) << 2) | (px & 3)]) continue;

    let c = r.color[i] >>> 0;
    if (normMap) {
      const remapped = normMap.get(c);
      if (remapped !== undefined) c = remapped;
    }
    if (enragePulse > 0 && r.ink[i]) {
      c = mix(c, ENRAGE_RIM, enragePulse) >>> 0;
    }
    if (skinInfo) c = tintColor(c, skinInfo);

    const idx = py * W + px;
    C[idx] = c;
    L[idx] = 0;
  }

  if (opts.enraged) {
    addGlow(frame, sx, sy - 20, 24, ENRAGE_RIM & 0xffffff, 0.24 + enragePulse * 0.2);
  }

  if (joints) {
    drawFrontAttachments(frame, poseForRig, joints, sx, sy, gearOpts);
  }

  if (vis.elemAura) {
    const elem = vis.elemAura;
    addGlow(frame, sx, sy - 18, 22, elem.glow, 0.2 + 0.07 * Math.sin(clock * 6));
    for (let m = 0; m < 4; m++) {
      const a = clock * 3.1 + m * (Math.PI * 0.5);
      const mx = Math.round(sx + Math.cos(a) * 11);
      const my = Math.round(sy - 17 + Math.sin(a * 1.4) * 9);
      putPixel(frame, mx, my, (m & 1) === 0 ? elem.core : elem.edge, 0.85, skinInfo, false);
      addLightPixel(frame, mx, my, elem.glow, 0.45);
    }
  }
}

function drawGroundShadow(frame, sx, sy, rx, ry, maxAlpha = 128) {
  if (rx <= 0 || ry <= 0) return;
  const W = frame.w;
  const H = frame.h;
  const C = frame.color;
  const x0 = Math.max(0, Math.floor(sx - rx));
  const x1 = Math.min(W - 1, Math.ceil(sx + rx));
  const y0 = Math.max(0, Math.floor(sy - ry));
  const y1 = Math.min(H - 1, Math.ceil(sy + ry));

  for (let py = y0; py <= y1; py++) {
    const ny = (py + 0.25 - sy) / ry;
    const ny2 = ny * ny;
    if (ny2 > 1) continue;
    for (let px = x0; px <= x1; px++) {
      const nx = (px + 0.25 - sx) / rx;
      const d2 = nx * nx + ny2;
      if (d2 > 1) continue;
      const idx = py * W + px;
      const existing = C[idx];
      if ((existing >>> 24) === 255) continue;
      const a = d2 < 0.56 ? maxAlpha : (maxAlpha * 0.58) | 0;
      if (a > (existing >>> 24)) {
        C[idx] = (a << 24) | SHADOW_RGB;
      }
    }
  }
}

function drawPillarShadow(frame, p, sx, sy) {
  const rx = (p.radius || 14) + 2;
  const ry = Math.max(4, Math.round(rx * 0.46));
  drawGroundShadow(frame, sx, sy + 1, rx, ry, 140);

  const W = frame.w;
  const H = frame.h;
  const C = frame.color;
  const castLen = Math.round((p.height || 64) * 0.36);
  for (let d = 1; d <= castLen; d++) {
    const cx = sx + d * 0.72;
    const cy = sy + d * 0.26;
    const hw = rx * (1 - (d / castLen) * 0.45);
    const a = Math.round(92 * (1 - (d / castLen) * 0.5));
    const py = Math.round(cy);
    if (py < 0 || py >= H) continue;
    const ix0 = Math.max(0, Math.floor(cx - hw));
    const ix1 = Math.min(W - 1, Math.ceil(cx + hw));
    for (let px = ix0; px <= ix1; px++) {
      const idx = py * W + px;
      const existing = C[idx];
      if ((existing >>> 24) === 255) continue;
      if (a > (existing >>> 24)) C[idx] = (a << 24) | SHADOW_RGB;
    }
  }
}

function buildPillarSprite(p) {
  const PIL = PIL_THEMES[p.theme] || PIL_THEMES.courtyard;
  const r = p.radius || 14;
  const h = p.height || 64;
  const seed = p.seed || 11;
  const capRy = Math.max(3, Math.round(r * 0.42));
  const shaftTop = -h;

  const xs = [];
  const ys = [];
  const cs = [];
  const push = (lx, ly, c) => {
    xs.push(lx);
    ys.push(ly);
    cs.push(c);
  };

  const topR = r + 2;
  for (let py = shaftTop - capRy; py <= shaftTop + 5; py++) {
    for (let dx = -topR - 1; dx <= topR + 1; dx++) {
      if (py <= shaftTop + capRy) {
        const dy = (py - shaftTop) / capRy;
        const d2 = (dx / topR) ** 2 + dy * dy;
        if (d2 > 1.15) continue;
        if (p.broken && dx > 2 && py < shaftTop + (dx - 2) * 0.45) continue;
        const onOutline = d2 > 0.88 || (p.broken && dx > 1 && Math.abs(py - (shaftTop + (dx - 2) * 0.45)) < 1.1);
        if (onOutline) {
          push(dx, py, PIL.ink);
        } else {
          const lit = -dx / topR;
          push(dx, py, lit > 0.35 ? PIL.hi : lit > -0.1 ? PIL.lit : lit > -0.5 ? PIL.mid : PIL.dark);
        }
      } else {
        const cw = topR - (py - (shaftTop + capRy));
        if (Math.abs(dx) > cw) continue;
        if (Math.abs(dx) >= cw - 0.9 || py === shaftTop + 5) push(dx, py, PIL.ink);
        else push(dx, py, dx < -cw * 0.3 ? PIL.lit : dx < cw * 0.25 ? PIL.mid : PIL.dark);
      }
    }
  }

  const shaftStart = shaftTop + 6;
  const baseStart = -6;
  for (let py = shaftStart; py <= 0; py++) {
    const isBase = py >= baseStart;
    const curR = isBase ? r + (py > -3 ? 2 : 1) : r;
    const ryFoot = Math.max(3, Math.round(curR * 0.42));
    const bandRow = Math.floor((py - shaftStart) / 14);
    const isRuneBand = py >= shaftTop + Math.round(h * 0.45) && py <= shaftTop + Math.round(h * 0.54);

    for (let dx = -curR; dx <= curR; dx++) {
      if (py > -ryFoot) {
        const ell = (dx / curR) ** 2 + ((py + ryFoot * 0.25) / ryFoot) ** 2;
        if (ell > 1.05) continue;
        if (ell > 0.82 && py >= -1) {
          push(dx, py, PIL.ink);
          continue;
        }
      }

      if (Math.abs(dx) === curR || (isBase && py === baseStart && Math.abs(dx) <= curR)) {
        push(dx, py, PIL.ink);
        continue;
      }

      if (p.broken && Math.abs(dx) > curR - 2 && rand(Math.floor(py / 4), dx, seed) > 0.72) {
        push(dx, py, PIL.ink);
        continue;
      }

      const nx = dx / curR;
      let col;
      if ((py - shaftStart) % 14 === 0 && !isBase) {
        col = PIL.deep;
      } else if (isRuneBand && Math.abs(dx) < curR - 2 && (Math.abs(dx) % 4 === 1) && py % 2 === 0) {
        col = PIL.rune;
      } else {
        const flute = Math.sin(nx * Math.PI * 3.5) * 0.14;
        const shade = -nx * 0.75 + flute + (rand(dx, py, seed) - 0.5) * 0.08;
        col = shade > 0.48 ? PIL.hi : shade > 0.12 ? PIL.lit : shade > -0.24 ? PIL.mid : shade > -0.58 ? PIL.dark : PIL.deep;
        if (rand(Math.floor(dx / 2), bandRow, seed + 5) > 0.9 && (py % 3 === 0)) {
          col = PIL.deep;
        }
      }

      if (py > -10 && rand(dx, py, seed + 17) > 0.68 && nx < 0.4) {
        col = py > -5 ? PIL.mossD : PIL.moss;
      }

      push(dx, py, col);
    }
  }

  return {
    n: xs.length,
    xs: new Int16Array(xs),
    ys: new Int16Array(ys),
    color: new Uint32Array(cs),
  };
}

function drawPillar(frame, p, sx, sy) {
  let sprite = PILLAR_CACHE.get(p);
  if (!sprite) {
    sprite = buildPillarSprite(p);
    PILLAR_CACHE.set(p, sprite);
  }
  const W = frame.w;
  const H = frame.h;
  const C = frame.color;
  const L = frame.light;
  const { n, xs, ys, color } = sprite;
  for (let i = 0; i < n; i++) {
    const px = sx + xs[i];
    const py = sy + ys[i];
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    const idx = py * W + px;
    C[idx] = color[i];
    L[idx] = 0;
  }
}

function buildDestructibleSprite(kind) {
  const xs = [];
  const ys = [];
  const cs = [];
  const push = (lx, ly, c) => {
    xs.push(lx);
    ys.push(ly);
    cs.push(c);
  };

  if (kind === 'barrel') {
    // 2.5D explosive iron-bound red barrel (18w x 22h, feet at y=0)
    for (let ly = -21; ly <= 0; ly++) {
      const v = (ly + 21) / 21;
      const bulge = Math.sin(v * Math.PI);
      const hw = Math.round(6.2 + bulge * 2.2);
      const isTopRim = ly === -20 || ly === -19;
      const isBand = ly === -16 || ly === -15 || ly === -6 || ly === -5;

      for (let dx = -hw; dx <= hw; dx++) {
        if (ly === -21 || ly === 0 || Math.abs(dx) === hw) {
          push(dx, ly, DESTR.ink);
          continue;
        }
        const nx = dx / Math.max(1, hw);
        if (isTopRim) {
          push(dx, ly, ly === -20 ? DESTR.ironHi : DESTR.woodDark);
          continue;
        }
        if (isBand) {
          const rivet = Math.abs(dx) % 4 === 1;
          push(dx, ly, rivet ? DESTR.ironHi : nx < 0 ? DESTR.ironMid : DESTR.ironDark);
          continue;
        }
        // Explosive flame rune badge on center
        if (ly >= -12 && ly <= -9 && Math.abs(dx) <= 2) {
          push(dx, ly, Math.abs(dx) <= 1 && ly >= -11 && ly <= -10 ? DESTR.hazardHi : DESTR.hazardGlow);
          continue;
        }
        const stave = Math.abs(dx) % 3 === 0;
        let c = nx < -0.25 ? DESTR.barrelHi : nx < 0.35 ? DESTR.barrelMid : DESTR.barrelDark;
        if (stave && nx > -0.5) c = DESTR.barrelDark;
        push(dx, ly, c);
      }
    }
  } else {
    // 2.5D reinforced wooden supply crate (20w x 20h, feet at y=0)
    const hw = 9;
    for (let ly = -19; ly <= 0; ly++) {
      for (let dx = -hw; dx <= hw; dx++) {
        const isBorder = ly === -19 || ly === 0 || Math.abs(dx) === hw;
        if (isBorder) {
          push(dx, ly, DESTR.ink);
          continue;
        }
        if (ly === -13) {
          push(dx, ly, DESTR.ink);
          continue;
        }
        // Corner iron brackets
        const nearCorner = (Math.abs(dx) >= hw - 2) && (ly <= -16 || (ly <= -11 && ly >= -13) || ly >= -3);
        if (nearCorner) {
          push(dx, ly, dx < 0 ? DESTR.ironHi : DESTR.ironDark);
          continue;
        }
        if (ly < -13) {
          // Top lit lid face
          const plank = Math.abs(dx) % 5 === 0;
          push(dx, ly, plank ? DESTR.woodMid : DESTR.woodHi);
          continue;
        }
        // Front face with frame & diagonal crossbrace
        const frameEdge = ly === -12 || ly === -1 || Math.abs(dx) === hw - 1;
        const diag = Math.abs((ly + 6.5) - dx * 0.68) < 1.2;
        if (frameEdge) {
          push(dx, ly, ly === -12 || dx < 0 ? DESTR.woodLit : DESTR.woodMid);
        } else if (diag) {
          push(dx, ly, dx < 0 ? DESTR.woodHi : DESTR.woodLit);
        } else {
          const plank = (ly + 12) % 4 === 0;
          push(dx, ly, plank ? DESTR.woodDark : DESTR.woodMid);
        }
      }
    }
  }

  return {
    n: xs.length,
    xs: new Int16Array(xs),
    ys: new Int16Array(ys),
    color: new Uint32Array(cs),
  };
}

function drawDestructible(frame, d, sx, sy, clock) {
  const kind = d.kind === 'barrel' ? 'barrel' : 'crate';
  let sprite = DESTR_CACHE.get(kind);
  if (!sprite) {
    sprite = buildDestructibleSprite(kind);
    DESTR_CACHE.set(kind, sprite);
  }
  const skinInfo = d.flashTimer > 0 ? resolveSkin('flash', Math.min(1, d.flashTimer * 12)) : null;
  const W = frame.w;
  const H = frame.h;
  const C = frame.color;
  const L = frame.light;
  const { n, xs, ys, color } = sprite;

  for (let i = 0; i < n; i++) {
    const px = sx + xs[i];
    const py = sy + ys[i];
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    const idx = py * W + px;
    C[idx] = tintColor(color[i], skinInfo);
    L[idx] = 0;
  }

  if (kind === 'barrel') {
    const pulse = 0.25 + 0.1 * Math.sin(clock * 6 + (d.wx || 0) * 0.1);
    addGlow(frame, sx, sy - 10, 14, DESTR.hazardGlow, pulse);
  }

  if (d.hp > 0 && d.maxHp > 0 && d.hp < d.maxHp) {
    drawTinyBar(frame, sx, sy - 25, d.hp, d.maxHp, HP_FILL, HP_HI);
  }
}

function drawTinyBar(frame, sx, y0, val, maxVal, fillCol, hiCol, barH = 4) {
  const barW = 22;
  const x0 = clamp(Math.round(sx - barW * 0.5), 2, frame.w - barW - 2);
  const ry0 = clamp(Math.round(y0), 3, frame.h - barH - 2);
  const ratio = clamp((val || 0) / Math.max(1, maxVal || 1), 0, 1);
  const fillW = val > 0 ? Math.max(1, Math.round((barW - 2) * ratio)) : 0;

  for (let py = 0; py < barH; py++) {
    for (let px = 0; px < barW; px++) {
      const gx = x0 + px;
      const gy = ry0 + py;
      const idx = gy * frame.w + gx;
      if (px === 0 || px === barW - 1 || py === 0 || py === barH - 1) {
        frame.color[idx] = HP_INK;
      } else if (px - 1 < fillW) {
        frame.color[idx] = py === 1 && barH >= 4 ? hiCol : fillCol;
      } else {
        frame.color[idx] = HP_BG;
      }
      frame.light[idx] = 0;
    }
  }
}

const LAVA_GLOW_RGB = hex('#ff6d29') & 0xffffff;
const SLIME_GLOW_RGB = hex('#5ce64a') & 0xffffff;
const MINE_GLOW_RGB = hex('#ffcc55') & 0xffffff;
const CHEST_GLOW_RGB = hex('#ffd24a') & 0xffffff;
const KEYCAP_GLOW_RGB = hex('#ffdf7a') & 0xffffff;
const BUTTON_BLUE_RGB = hex('#56d8ff') & 0xffffff;
const BUTTON_RED_RGB = hex('#ff595e') & 0xffffff;
const EVENT_RIFT_COL = hex('#e052ff') >>> 0;
const EVENT_RIFT_HI = hex('#f7b8ff') >>> 0;
const EVENT_AMBUSH_COL = hex('#ffae34') >>> 0;
const EVENT_AMBUSH_HI = hex('#fff0a8') >>> 0;
const CORE_COL = hex('#58e8ff') >>> 0;
const CORE_MID = hex('#2fa4f0') >>> 0;
const CORE_HI = hex('#eefcff') >>> 0;

function drawMonsterBars(frame, sx, sy, m, clock) {
  const maxHp = Math.max(1, m.maxHp || 1);
  const hp = clamp(m.hp || 0, 0, maxHp);
  const headOffset = m.barOffset ?? (m.targetObj ? 56 : m.kind === 'skull' ? 64 : m.kind === 'slime' ? 32 : 46);
  const y0 = clamp(Math.round(sy - headOffset), 3, frame.h - 10);

  drawTinyBar(frame, sx, y0, hp, maxHp, HP_FILL, HP_HI, 4);

  if (m.maxPosture > 0) {
    const staggered = (m.staggeredTimer || 0) > 0;
    const flash = staggered && (Math.floor(clock * 14) & 1) === 0;
    const fill = staggered ? (flash ? STAGGER_HI : STAGGER_FILL) : POSTURE_FILL;
    const hi = staggered ? STAGGER_HI : POSTURE_HI;
    const val = staggered ? m.maxPosture : clamp(m.posture || 0, 0, m.maxPosture);
    drawTinyBar(frame, sx, y0 + 4, val, m.maxPosture, fill, hi, 3);
  }
}

function blendTelegraphPixel(frame, px, py, rgb, alpha, lightAdd = 0) {
  if (px < 0 || py < 0 || px >= frame.w || py >= frame.h) return;
  const idx = py * frame.w + px;
  const d = frame.color[idx];
  const da = (d >>> 24) / 255;
  // over an opaque ground overlay (bridge, spikes, stairs) tint it and stay opaque, so the warning still shows
  const oa = da >= 0.99 ? 1 : alpha + da * (1 - alpha);
  if (oa <= 0.005) return;
  const k = alpha / oa;
  const r = (((rgb & 255) * k + (d & 255) * (1 - k)) & 255);
  const g = ((((rgb >>> 8) & 255) * k + ((d >>> 8) & 255) * (1 - k)) & 255);
  const b = ((((rgb >>> 16) & 255) * k + ((d >>> 16) & 255) * (1 - k)) & 255);
  frame.color[idx] = (((oa * 255) & 255) << 24) | (b << 16) | (g << 8) | r;
  if (lightAdd > 0.005) addLightPixel(frame, px, py, rgb, lightAdd);
}

function resolveTelegraphAngle(tel, monster) {
  if (typeof tel.angle === 'number') return tel.angle;
  if (tel.dir && typeof tel.dir === 'object') {
    return Math.atan2(tel.dir.z ?? tel.dir.dz ?? 0, tel.dir.x ?? tel.dir.dx ?? 1);
  }
  if (typeof tel.toWx === 'number' && typeof tel.toWz === 'number') {
    const sx0 = tel.wx ?? monster.wx;
    const sz0 = tel.wz ?? monster.wz;
    return Math.atan2(tel.toWz - sz0, tel.toWx - sx0);
  }
  const face = typeof tel.dir === 'number' ? tel.dir : (monster.face ?? 1);
  return face < 0 ? Math.PI : 0;
}

function paintTelegraphCell(frame, px, py, onBorder, u, frontThresh, progress, borderCol, fillRgb) {
  if (onBorder) {
    putPixel(frame, px, py, borderCol, 0.94, null, true);
    addLightPixel(frame, px, py, fillRgb, 0.14 + 0.1 * progress);
    return;
  }
  if (u <= progress) {
    const front = u > frontThresh;
    blendTelegraphPixel(
      frame,
      px,
      py,
      front ? TEL_HOT_RGB : fillRgb,
      front ? 0.48 : 0.24 + 0.12 * progress,
      front ? 0.14 : 0.04
    );
    return;
  }
  blendTelegraphPixel(frame, px, py, fillRgb, 0.12, 0.01);
}

function drawTelegraph(frame, tel, monster, camera, shakeX, shakeY) {
  const kind = tel.kind || tel.type || tel.shape || 'circle';
  const twx = tel.wx ?? monster.wx;
  const twz = tel.wz ?? monster.wz;
  const pos = camera.worldToScreen(twx, twz, 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;
  const zScale = camera.zScale ?? Z_SCALE;

  let progress = tel.progress;
  if (progress === undefined) {
    if (tel.duration > 0) {
      progress = tel.t !== undefined ? tel.t / tel.duration : 1 - (tel.remaining ?? 0) / tel.duration;
    } else {
      progress = 0.5;
    }
  }
  progress = clamp(progress, 0, 1);

  const fillRgb = tel.color ? (toUint32Color(tel.color) & 0xffffff) : TEL_FILL_RGB;
  const hotFlash = progress > 0.82 ? Math.sin(progress * 40) * 0.5 + 0.5 : 0;
  const borderCol = hotFlash > 0.5 ? TEL_BRIGHT : TEL_EDGE;

  if (kind === 'circle') {
    const radius = tel.radius ?? tel.rangeX ?? tel.r ?? 36;
    const rx = Math.max(4, radius);
    const ry = Math.max(3, radius * zScale);
    if (sx + rx < 0 || sx - rx >= frame.w || sy + ry < 0 || sy - ry >= frame.h) return;
    const x0 = Math.max(0, Math.floor(sx - rx - 1));
    const x1 = Math.min(frame.w - 1, Math.ceil(sx + rx + 1));
    const y0 = Math.max(0, Math.floor(sy - ry - 1));
    const y1 = Math.min(frame.h - 1, Math.ceil(sy + ry + 1));

    for (let py = y0; py <= y1; py++) {
      const dz = (py - sy) / zScale;
      if (Math.abs(dz) > radius) continue;
      // only the x span inside the circle on this row (+1 px slack; the d test below stays authoritative)
      const half = Math.sqrt(radius * radius - dz * dz) + 1;
      const xa = Math.max(x0, Math.floor(sx - half));
      const xb = Math.min(x1, Math.ceil(sx + half));
      for (let px = xa; px <= xb; px++) {
        const dx = px - sx;
        const d = Math.sqrt(dx * dx + dz * dz) / radius;
        if (d > 1) continue;
        paintTelegraphCell(
          frame,
          px,
          py,
          d > 1 - 1.4 / radius,
          d,
          progress - 1.6 / radius,
          progress,
          borderCol,
          fillRgb
        );
      }
    }
  } else if (kind === 'cone') {
    const radius = tel.radius ?? tel.range ?? tel.rangeX ?? tel.length ?? 68;
    const halfAngle =
      tel.halfAngle ??
      tel.spread ??
      (tel.arc ? tel.arc * 0.5 : (tel.rangeZ && tel.rangeX ? clamp(Math.atan2(tel.rangeZ, tel.rangeX), 0.25, 1.2) : 0.55));
    const ang = resolveTelegraphAngle(tel, monster);
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const cosHalf = Math.cos(halfAngle);
    const rx = radius + 2;
    const ry = radius * zScale + 2;
    if (sx + rx < 0 || sx - rx >= frame.w || sy + ry < 0 || sy - ry >= frame.h) return;
    const x0 = Math.max(0, Math.floor(sx - rx));
    const x1 = Math.min(frame.w - 1, Math.ceil(sx + rx));
    const y0 = Math.max(0, Math.floor(sy - ry));
    const y1 = Math.min(frame.h - 1, Math.ceil(sy + ry));

    for (let py = y0; py <= y1; py++) {
      const dz = (py - sy) / zScale;
      if (Math.abs(dz) > radius) continue;
      const half = Math.sqrt(radius * radius - dz * dz) + 1;
      const xa = Math.max(x0, Math.floor(sx - half));
      const xb = Math.min(x1, Math.ceil(sx + half));
      for (let px = xa; px <= xb; px++) {
        const dx = px - sx;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 2 || dist > radius) continue;
        const u = dist / radius;
        const dot = (dx * cosA + dz * sinA) / dist;
        if (dot < cosHalf) continue;

        const onBorder =
          dist >= radius - 1.4 || Math.abs(Math.acos(clamp(dot, -1, 1)) - halfAngle) * dist < 1.3;
        paintTelegraphCell(frame, px, py, onBorder, u, progress - 2 / radius, progress, borderCol, fillRgb);
      }
    }
  } else if (kind === 'line') {
    const ang = resolveTelegraphAngle(tel, monster);
    const length =
      typeof tel.toWx === 'number' && typeof tel.toWz === 'number'
        ? Math.max(12, Math.hypot(tel.toWx - twx, tel.toWz - twz))
        : (tel.length ?? tel.rangeX ?? tel.range ?? tel.radius ?? 110);
    const halfW = (tel.width ?? (tel.rangeZ ? tel.rangeZ * 2 : 22)) * 0.5;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);

    const endX = length * cosA;
    const endZ = length * sinA;
    const minX = Math.min(0, endX) - halfW - 2;
    const maxX = Math.max(0, endX) + halfW + 2;
    const minZ = Math.min(0, endZ) - halfW - 2;
    const maxZ = Math.max(0, endZ) + halfW + 2;

    if (sx + maxX < 0 || sx + minX >= frame.w || sy + maxZ * zScale < 0 || sy + minZ * zScale >= frame.h) return;

    const x0 = Math.max(0, Math.floor(sx + minX));
    const x1 = Math.min(frame.w - 1, Math.ceil(sx + maxX));
    const y0 = Math.max(0, Math.floor(sy + minZ * zScale));
    const y1 = Math.min(frame.h - 1, Math.ceil(sy + maxZ * zScale));

    for (let py = y0; py <= y1; py++) {
      const dz = (py - sy) / zScale;
      for (let px = x0; px <= x1; px++) {
        const dx = px - sx;
        const along = dx * cosA + dz * sinA;
        const perp = Math.abs(-dx * sinA + dz * cosA);
        if (along < 0 || along > length || perp > halfW) continue;

        const onBorder = perp >= halfW - 1.3 || along <= 1.2 || along >= length - 1.3;
        paintTelegraphCell(frame, px, py, onBorder, along / length, progress - 3 / length, progress, borderCol, fillRgb);
      }
    }
  }
}

function drawAimCursor(frame, aimCursor, player, camera, shakeX, shakeY, clock) {
  const pos = camera.worldToScreen(aimCursor.wx, aimCursor.wz, 0);
  const ax = pos.sx + shakeX;
  const ay = pos.sy + shakeY;
  const zScale = camera.zScale ?? Z_SCALE;
  const col = aimCursor.color ? toUint32Color(aimCursor.color) : AIM_DEFAULT;
  const colRgb = col & 0xffffff;

  // Subtle dotted line from player feet toward aim target
  if (player) {
    const pPos = camera.worldToScreen(player.wx, player.wz, 0);
    const px = pPos.sx + shakeX;
    const py = pPos.sy + shakeY;
    const dx = ax - px;
    const dy = ay - py;
    const dist = Math.hypot(dx, dy);
    if (dist > 28) {
      const step = 12;
      const offset = (clock * 28) % step;
      for (let d = 14 + offset; d < dist - 12; d += step) {
        const lx = Math.round(px + (dx * d) / dist);
        const ly = Math.round(py + (dy * d) / dist);
        blendTelegraphPixel(frame, lx, ly, colRgb, 0.42, 0.14);
      }
    }
  }

  // Crisp ground target reticle scaled by zScale
  const rx = 8;
  const ry = zScale >= 0.9 ? 7 : 5;
  for (let i = 0; i < 16; i++) {
    if ((i & 1) === 1 && i % 4 !== 1) continue;
    const a = (i / 16) * Math.PI * 2 + clock * 1.4;
    const px = Math.round(ax + Math.cos(a) * rx);
    const py = Math.round(ay + Math.sin(a) * ry);
    putPixel(frame, px, py, col, 0.9);
    addLightPixel(frame, px, py, colRgb, 0.25);
  }
  const tickY = ry + 1;
  for (const [tx, ty] of [[-10, 0], [-9, 0], [9, 0], [10, 0], [0, -tickY], [0, tickY]]) {
    putPixel(frame, ax + tx, ay + ty, col, 0.85);
  }
  putPixel(frame, ax, ay, AIM_CORE, 0.95);
  addGlow(frame, ax, ay, 10, colRgb, 0.26);
}

function blitTransitionFrame(destFrame, transFrame) {
  const tw = transFrame.w;
  const th = transFrame.h;
  const dw = destFrame.w;
  const dh = destFrame.h;
  const sC = transFrame.color;
  const sL = transFrame.light;
  const dC = destFrame.color;
  const dL = destFrame.light;

  for (let y = 0; y < dh; y++) {
    const sy = ((y * th) / dh) | 0;
    const sRow = sy * tw;
    const dRow = y * dw;
    for (let x = 0; x < dw; x++) {
      const sx = ((x * tw) / dw) | 0;
      const si = sRow + sx;
      const di = dRow + x;
      const tc = sC[si];
      if (tc) {
        const ta = tc >>> 24;
        if (ta === 255) {
          dC[di] = tc;
        } else if (ta > 0) {
          const da = (dC[di] >>> 24) / 255;
          const fa = ta / 255;
          const oa = fa + da * (1 - fa);
          if (oa > 0.004) {
            const k = fa / oa;
            const d = dC[di];
            const r = (((tc & 255) * k + (d & 255) * (1 - k)) & 255);
            const g = ((((tc >>> 8) & 255) * k + ((d >>> 8) & 255) * (1 - k)) & 255);
            const b = ((((tc >>> 16) & 255) * k + ((d >>> 16) & 255) * (1 - k)) & 255);
            dC[di] = (((oa * 255) & 255) << 24) | (b << 16) | (g << 8) | r;
          }
        }
      }
      const tl = sL[si];
      if (tl & 0xffffff) {
        const dl = dL[di];
        const r = Math.min(255, (dl & 255) + (tl & 255));
        const g = Math.min(255, ((dl >>> 8) & 255) + ((tl >>> 8) & 255));
        const b = Math.min(255, ((dl >>> 16) & 255) + ((tl >>> 16) & 255));
        dL[di] = (255 << 24) | (b << 16) | (g << 8) | r;
      }
    }
  }
}

function resolveDoorSpriteId(spriteId, d) {
  let id = spriteId;
  if (!id && d) {
    if (d.arched) id = d.open || d.opened ? 'dungeon_door_arch_open' : 'dungeon_door_arch_closed';
    else id = d.open || d.opened ? 'dungeon_door_open' : 'dungeon_door_closed';
  }
  if (!id) return null;
  if (d && (d.open || d.opened)) {
    if (id === 'dungeon_door_closed') return 'dungeon_door_open';
    if (id === 'dungeon_door_arch_closed') return 'dungeon_door_arch_open';
  } else if (d && (d.open === false || d.opened === false)) {
    if (id === 'dungeon_door_open') return 'dungeon_door_closed';
    if (id === 'dungeon_door_arch_open') return 'dungeon_door_arch_closed';
  }
  return id;
}

function resolveSpriteFrame(spriteId, d, clock) {
  if (typeof d.frame === 'number') return d.frame | 0;
  const animFps = AUTO_ANIM_FPS[spriteId];
  if (animFps && d.animated !== false) {
    const fps = d.fps ?? d.animSpeed ?? animFps;
    const phase = d.animPhase ?? ((d.wx || 0) * 0.031 + (d.wz || 0) * 0.019);
    return Math.floor(clock * fps + phase);
  }
  if (spriteId.startsWith('dungeon_chest_')) {
    if (d.opened || d.open || d.aggro) return 2;
    if (d.opening || d.peeking) return 1;
    return 0;
  }
  if (spriteId === 'dungeon_lever') {
    return d.active || d.on || d.pulled || d.open ? 1 : 0;
  }
  if (spriteId.startsWith('dungeon_button_')) {
    return d.pressed || d.active ? 1 : 0;
  }
  if (spriteId === 'dungeon_spikes') {
    if (d.active || d.extended) return 3;
    if (d.warn || d.peeking) return 1;
    return 0;
  }
  if (spriteId === 'ts_pine_tree_hit') {
    return Math.floor(clock * 12) & 1;
  }
  return 0;
}

function isGroundOverlayProp(pr) {
  return Boolean(pr && (pr.ground === true || pr.layer === 'ground' || FLAT_GROUND_SPRITES.has(pr.spriteId)));
}

function drawSpriteEntity(frame, d, sx, sy, clock, defaultSpriteId = null, isGround = false) {
  let rawId = d.spriteId || defaultSpriteId;
  if (!rawId && d.color && d.pressed !== undefined) {
    rawId = d.color === 'blue' ? 'dungeon_button_blue' : 'dungeon_button_red';
  }
  const spriteId = resolveDoorSpriteId(rawId, d);
  if (!spriteId) return null;
  const frameIdx = resolveSpriteFrame(spriteId, d, clock);
  const buf = getSprite(spriteId, frameIdx, d.scale);
  if (!buf) return null;

  const flash = d.flashTimer > 0 ? clamp(d.flashTimer * 10, 0.25, 0.9) : d.flash;
  const flipX = Boolean(d.flipX !== undefined ? d.flipX : (d.face !== undefined && d.face < 0));

  blitBuffer(frame, buf, sx, sy, {
    flipX,
    anchor: d.anchor,
    alpha: d.alpha ?? 1,
    dither: Boolean(d.dither),
    flash,
    tint: d.tint,
    tintAlpha: d.tintAlpha,
    clearLight: d.clearLight ?? !isGround,
  });

  if (d.glow) {
    const g = d.glow;
    addGlow(
      frame,
      sx + (g.dx || 0),
      sy + (g.dy ?? -12),
      g.r ?? 24,
      toUint32Color(g.color || '#ffb84d') & 0xffffff,
      g.k ?? 0.3
    );
  } else if (spriteId === 'dungeon_spout_lava' || spriteId === 'dungeon_spout_lava_compact') {
    addGlow(frame, sx, sy - 16, 26, LAVA_GLOW_RGB, 0.24 + 0.08 * Math.sin(clock * 7 + (d.wx || 0)));
  } else if (spriteId === 'dungeon_spout_slime') {
    addGlow(frame, sx, sy - 14, 22, SLIME_GLOW_RGB, 0.22);
  } else if (spriteId === 'ts_mine_active') {
    addGlow(frame, sx, sy - 20, 32, MINE_GLOW_RGB, 0.24);
  } else if (spriteId === 'dungeon_chest_treasure' && !d.opened && !d.open) {
    addGlow(frame, sx, sy - 10, 14, CHEST_GLOW_RGB, 0.16 + 0.06 * Math.sin(clock * 4 + (d.wx || 0)));
  } else if (spriteId === 'dungeon_button_blue') {
    addGlow(frame, sx, sy - 4, d.pressed ? 16 : 11, BUTTON_BLUE_RGB, d.pressed ? 0.34 : 0.16);
  } else if (spriteId === 'dungeon_button_red') {
    addGlow(frame, sx, sy - 4, d.pressed ? 16 : 11, BUTTON_RED_RGB, d.pressed ? 0.34 : 0.16);
  }

  return buf;
}

function drawEntityShadow(frame, item, sx, sy, defaultRx = 12, defaultRy = 4, defaultAlpha = 110) {
  if (!item || item.noShadow || item.shadow === false) return;

  if (item.useTileShadow || item.shadowSpriteId) {
    const sBuf = getSprite(item.shadowSpriteId || 'ts_tile_shadow', 0, item.shadowScale);
    if (sBuf) {
      blitBuffer(frame, sBuf, sx + (item.shadowDx || 0), sy + (item.shadowDy || 0), {
        alpha: item.shadowAlpha ?? 0.65,
        clearLight: false,
      });
      return;
    }
  }

  const id = item.spriteId;
  if (id && item.shadowRx === undefined && NO_SHADOW_SPRITES.has(id)) return;

  let rx = defaultRx;
  let ry = defaultRy;
  let alpha = defaultAlpha;

  if (item.shadowRx !== undefined) {
    rx = item.shadowRx;
    ry = item.shadowRy ?? Math.max(3, Math.round(rx * 0.35));
    alpha = item.shadowAlpha ?? defaultAlpha;
  } else if (id) {
    if (id.startsWith('ts_castle_')) {
      rx = 84;
      ry = 18;
      alpha = 95;
    } else if (id.startsWith('ts_watchtower_')) {
      rx = 46;
      ry = 12;
      alpha = 95;
    } else if (
      id.startsWith('ts_house_') ||
      id.startsWith('ts_tower_') ||
      id === 'ts_goblin_tent' ||
      id.startsWith('ts_mine_')
    ) {
      rx = 36;
      ry = 10;
      alpha = 95;
    } else if (id.startsWith('ts_pine_tree')) {
      rx = 22;
      ry = 7;
      alpha = 105;
    } else if (id === 'ts_rock_l' || id === 'ts_bush_l') {
      rx = 15;
      ry = 5;
      alpha = 100;
    } else if (
      id === 'ts_rock_m' ||
      id === 'ts_bush_m' ||
      id === 'ts_scarecrow' ||
      id === 'ts_wood_rubble'
    ) {
      rx = 11;
      ry = 4;
      alpha = 100;
    } else if (id === 'ts_sheep') {
      rx = 9;
      ry = 3;
      alpha = 105;
    } else if (id.startsWith('dungeon_pillar')) {
      rx = 13;
      ry = 5;
      alpha = 115;
    } else if (id.startsWith('dungeon_chest_')) {
      rx = 11;
      ry = 4;
      alpha = 110;
    }
  }

  drawGroundShadow(frame, sx, sy, rx, ry, alpha);
}

function drawGroundRing(frame, target, camera, shakeX, shakeY, clock) {
  const pos = camera.worldToScreen(target.wx, target.wz, 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;
  const zScale = camera.zScale ?? Z_SCALE;
  const pulse = Math.sin(clock * 6);
  const rx = Math.max(10, (target.interactRadius ?? target.radius ?? 22) + pulse * 2);
  const ry = Math.max(6, rx * (zScale >= 0.9 ? 0.56 : 0.42));
  if (sx + rx < 0 || sx - rx >= frame.w || sy + ry < 0 || sy - ry >= frame.h) return;

  const col = target.highlightColor ? toUint32Color(target.highlightColor) : INTERACT_RING_DEFAULT;
  const rgb = col & 0xffffff;
  const coreRgb = INTERACT_RING_CORE & 0xffffff;
  const x0 = Math.max(0, Math.floor(sx - rx - 1));
  const x1 = Math.min(frame.w - 1, Math.ceil(sx + rx + 1));
  const y0 = Math.max(0, Math.floor(sy - ry - 1));
  const y1 = Math.min(frame.h - 1, Math.ceil(sy + ry + 1));

  for (let py = y0; py <= y1; py++) {
    const ny = (py - sy) / ry;
    const ny2 = ny * ny;
    if (ny2 > 1) continue;
    const half = rx * Math.sqrt(1 - ny2) + 1;
    const xa = Math.max(x0, Math.floor(sx - half));
    const xb = Math.min(x1, Math.ceil(sx + half));
    for (let px = xa; px <= xb; px++) {
      const nx = (px - sx) / rx;
      const d = Math.sqrt(nx * nx + ny2);
      if (d > 1) continue;
      if (d >= 1 - 2.1 / rx) {
        const hi = pulse > 0 && d >= 1 - 1.1 / rx;
        putPixel(frame, px, py, hi ? INTERACT_RING_CORE : col, 0.92);
        addLightPixel(frame, px, py, hi ? coreRgb : rgb, 0.32 + 0.12 * pulse);
      } else {
        blendTelegraphPixel(frame, px, py, rgb, 0.11 + 0.04 * pulse, 0.06);
      }
    }
  }
  addGlow(frame, sx, sy, rx * 1.1, rgb, 0.18 + 0.07 * pulse);
}

function drawKeyPrompt(frame, target, camera, shakeX, shakeY, clock) {
  const pos = camera.worldToScreen(target.wx, target.wz, target.wy || 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;

  let heightOffset = target.promptY ?? target.heightOffset;
  if (heightOffset === undefined) {
    const id = target.spriteId || '';
    if (
      id.startsWith('ts_castle_') ||
      id.startsWith('ts_watchtower_') ||
      id.startsWith('ts_house_') ||
      id.startsWith('ts_tower_') ||
      id.startsWith('ts_mine_') ||
      id.startsWith('ts_pine_tree')
    ) {
      heightOffset = 58;
    } else if (id.startsWith('dungeon_chest_') || id === 'dungeon_lever') {
      heightOffset = 38;
    } else {
      heightOffset = 44;
    }
  }

  const bob = Math.round(Math.sin(clock * 5.2) * 1.5);
  const cx = clamp(sx, 10, frame.w - 10);
  const cy = clamp(sy - heightOffset + bob, 10, frame.h - 10);
  const x0 = cx - 6;
  const y0 = cy - 6;

  addGlow(frame, cx, cy, 13, KEYCAP_GLOW_RGB, 0.25);

  for (let dy = 0; dy < 13; dy++) {
    for (let dx = 0; dx < 13; dx++) {
      if ((dx === 0 || dx === 12) && (dy === 0 || dy === 12)) continue;
      let c = KEYCAP_FACE;
      if (dx === 0 || dx === 12 || dy === 0 || dy === 12) {
        c = KEYCAP_INK;
      } else if (dy >= 10) {
        c = KEYCAP_SHADE;
      } else if (dy === 1) {
        c = KEYCAP_HI;
      }
      putPixel(frame, x0 + dx, y0 + dy, c, 1, null, true);
    }
  }

  const ch = String(target.promptKey || target.key || 'E').trim().charAt(0).toUpperCase() || 'E';
  const glyph = KEY_GLYPHS[ch] || KEY_GLYPHS.E;
  for (let gy = 0; gy < 5; gy++) {
    const row = glyph[gy];
    for (let gx = 0; gx < 5; gx++) {
      if (row[gx] === '1') {
        putPixel(frame, cx - 2 + gx, cy - 3 + gy, KEYCAP_GLYPH, 1, null, true);
      }
    }
  }
}

function drawNpcBadge(frame, npc, sx, sy, clock, raised = false) {
  const icon = npc.questIndicator || npc.questIcon || npc.role || 'quest';
  const bob = Math.round(Math.sin(clock * 4.2 + (npc.wx || 0) * 0.04) * 1.5);
  const cx = clamp(sx, 8, frame.w - 8);
  const cy = clamp(sy - (raised ? 60 : 46) + bob, 8, frame.h - 8);

  if (icon === 'anvil') {
    addGlow(frame, cx, cy, 11, LAVA_GLOW_RGB, 0.28);
    const hitAnvil = (dx, dy) =>
      (dy === -2 && Math.abs(dx) <= 3) ||
      (dy === -1 && Math.abs(dx) <= 2) ||
      (dy === 0 && Math.abs(dx) <= 1) ||
      (dy === 1 && Math.abs(dx) <= 2);
    for (let dy = -3; dy <= 2; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (hitAnvil(dx, dy)) {
          putPixel(frame, cx + dx, cy + dy, dy === -2 ? GEAR.steelHi : GEAR.steelB, 1, null, true);
        } else if (
          hitAnvil(dx - 1, dy) ||
          hitAnvil(dx + 1, dy) ||
          hitAnvil(dx, dy - 1) ||
          hitAnvil(dx, dy + 1)
        ) {
          putPixel(frame, cx + dx, cy + dy, KEYCAP_INK, 1, null, true);
        }
      }
    }
    return;
  }

  if (icon === 'potion') {
    addGlow(frame, cx, cy, 11, BUTTON_BLUE_RGB, 0.3);
    const hitFlask = (dx, dy) =>
      (dy === -3 && dx === 0) ||
      (dy === -2 && Math.abs(dx) <= 1) ||
      (dy === -1 && Math.abs(dx) <= 1) ||
      (dy >= 0 && dy <= 3 && Math.abs(dx) <= 2 && !(dy === 3 && Math.abs(dx) === 2));
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (hitFlask(dx, dy)) {
          const c = dy === -3 ? GEAR.leatherHi : dy <= -1 ? GEAR.steelHi : dx < 0 ? GEAR.alchFlaskHi : GEAR.alchFlask;
          putPixel(frame, cx + dx, cy + dy, c, 1, null, true);
        } else if (
          hitFlask(dx - 1, dy) ||
          hitFlask(dx + 1, dy) ||
          hitFlask(dx, dy - 1) ||
          hitFlask(dx, dy + 1)
        ) {
          putPixel(frame, cx + dx, cy + dy, KEYCAP_INK, 1, null, true);
        }
      }
    }
    return;
  }

  const isClaim = icon === '?' || icon === 'claim' || Boolean(npc.questClaimable);
  const ch = isClaim ? '?' : '!';
  const bg = isClaim ? GEAR.alchFlask : GEAR.gold;
  const gRgb = bg & 0xffffff;
  addGlow(frame, cx, cy, 11, gRgb, 0.3);

  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if ((dx === -3 || dx === 3) && (dy === -4 || dy === 4)) continue;
      const border = Math.abs(dx) === 3 || Math.abs(dy) === 4;
      putPixel(frame, cx + dx, cy + dy, border ? KEYCAP_INK : bg, 1, null, true);
    }
  }
  const pat = NPC_BADGE_GLYPHS[ch];
  for (let gy = 0; gy < 5; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      if (pat[gy][gx] === '1') {
        putPixel(frame, cx - 1 + gx, cy - 2 + gy, KEYCAP_INK, 1, null, true);
      }
    }
  }
}

function drawEventBeaconGround(frame, ev, camera, shakeX, shakeY, clock) {
  if (!ev || ev.completed || ev.wx === undefined) return;
  const pos = camera.worldToScreen(ev.wx, ev.wz, 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;
  const zScale = camera.zScale ?? Z_SCALE;
  const pulse = Math.sin(clock * 4.5);
  const rx = Math.max(18, (ev.radius ?? 44) * 0.72 + pulse * 3);
  const ry = Math.max(10, rx * (zScale >= 0.9 ? 0.62 : 0.44));
  if (sx + rx < 0 || sx - rx >= frame.w || sy + ry < 0 || sy - ry >= frame.h) return;

  const isRift = ev.kind === 'unstable_rift';
  const mainCol = isRift ? EVENT_RIFT_COL : EVENT_AMBUSH_COL;
  const hiCol = isRift ? EVENT_RIFT_HI : EVENT_AMBUSH_HI;
  const rgb = mainCol & 0xffffff;

  const x0 = Math.max(0, Math.floor(sx - rx - 1));
  const x1 = Math.min(frame.w - 1, Math.ceil(sx + rx + 1));
  const y0 = Math.max(0, Math.floor(sy - ry - 1));
  const y1 = Math.min(frame.h - 1, Math.ceil(sy + ry + 1));
  for (let py = y0; py <= y1; py++) {
    const ny = (py - sy) / ry;
    const ny2 = ny * ny;
    if (ny2 > 1) continue;
    const half = rx * Math.sqrt(1 - ny2) + 1;
    const xa = Math.max(x0, Math.floor(sx - half));
    const xb = Math.min(x1, Math.ceil(sx + half));
    for (let px = xa; px <= xb; px++) {
      const nx = (px - sx) / rx;
      const d = Math.sqrt(nx * nx + ny2);
      if (d > 1) continue;
      if (d >= 1 - 2.4 / rx) {
        const hi = d >= 1 - 1.2 / rx && pulse > -0.2;
        putPixel(frame, px, py, hi ? hiCol : mainCol, 0.88);
        addLightPixel(frame, px, py, rgb, 0.3 + 0.14 * pulse);
      } else {
        blendTelegraphPixel(frame, px, py, rgb, 0.08 + 0.03 * pulse, 0.05);
      }
    }
  }
  addGlow(frame, sx, sy, rx * 1.15, rgb, 0.24 + 0.08 * pulse);
}

function drawEventBeaconColumn(frame, ev, sx, sy, clock) {
  if (!ev || ev.completed) return;
  const isRift = ev.kind === 'unstable_rift';
  const col = isRift ? EVENT_RIFT_COL : EVENT_AMBUSH_COL;
  const hiCol = isRift ? EVENT_RIFT_HI : EVENT_AMBUSH_HI;
  const rgb = col & 0xffffff;

  for (let h = 2; h <= 46; h++) {
    const alpha = 0.55 * (1 - h / 50);
    putPixel(frame, sx, sy - h, h < 18 ? hiCol : col, alpha);
    addLightPixel(frame, sx, sy - h, rgb, alpha * 0.65);
  }
  for (let i = 0; i < 6; i++) {
    const u = ((clock * 0.7 + i / 6) % 1);
    const my = Math.round(sy - u * 44);
    const mx = Math.round(sx + Math.sin(clock * 4 + i * 1.9) * (6 - u * 4));
    putPixel(frame, mx, my, hiCol, 0.85 * (1 - u * 0.6));
    addLightPixel(frame, mx, my, rgb, 0.45);
  }
  addGlow(frame, sx, sy - 16, 20, rgb, 0.24 + 0.08 * Math.sin(clock * 6));
}

function drawSpecialPickup(frame, pk, sx, sy, clock, hasBaseVisual) {
  if (pk.kind === 'core') {
    const glowRgb = CORE_COL & 0xffffff;
    addGlow(frame, sx, sy - 8, 16, glowRgb, 0.34 + 0.1 * Math.sin(clock * 6));
    if (!hasBaseVisual) {
      for (let dy = -5; dy <= 4; dy++) {
        const hw = Math.max(1, 3 - Math.abs(dy + 0.5) * 0.55);
        for (let dx = -Math.floor(hw); dx <= Math.floor(hw); dx++) {
          const c = dx < 0 && dy < 0 ? CORE_HI : Math.abs(dx) === Math.floor(hw) ? CORE_MID : CORE_COL;
          putPixel(frame, sx + dx, sy - 8 + dy, c, 1, null, true);
        }
      }
    }
    return;
  }

  if (pk.kind === 'gear') {
    const rar = RARITY_COLORS[pk.rarity] || RARITY_COLORS.rare;
    const beamH = pk.rarity === 'legendary' ? 32 : pk.rarity === 'epic' ? 26 : 20;
    for (let h = 2; h <= beamH; h++) {
      const a = 0.65 * (1 - h / (beamH + 2));
      putPixel(frame, sx, sy - h, h < 10 ? rar.hi : rar.main, a);
      addLightPixel(frame, sx, sy - h, rar.glow, a * 0.6);
    }
    addGlow(frame, sx, sy - 9, 15, rar.glow, 0.32 + 0.08 * Math.sin(clock * 5));
    if (!hasBaseVisual) {
      for (let dy = -4; dy <= 3; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const edge = Math.abs(dx) === 4 || dy === -4 || dy === 3;
          const c = edge ? KEYCAP_INK : dy === -1 ? rar.hi : dy < 0 ? GEAR.leatherHi : rar.main;
          putPixel(frame, sx + dx, sy - 6 + dy, c, 1, null, true);
        }
      }
    }
  }
}

const WEATHER_COL = {
  rainTail: hex('#5674a8') >>> 0,
  rainMid: hex('#9cc0f0') >>> 0,
  rainTip: hex('#e8f4ff') >>> 0,
  rainLight: hex('#9cc0f0') & 0xffffff,
  snowTail: hex('#9cb0d0') >>> 0,
  snowMid: hex('#d8e4f6') >>> 0,
  snowHi: hex('#ffffff') >>> 0,
  fireflyMid: hex('#9ad02a') >>> 0,
  fireflyHi: hex('#f4ffb8') >>> 0,
  fireflyGlow: hex('#a6eb36') & 0xffffff,
  sporeMid: hex('#5ce64a') >>> 0,
  sporeHi: hex('#b4ff8a') >>> 0,
  emberMid: hex('#ffae42') >>> 0,
  emberHi: hex('#fff0a8') >>> 0,
  sprintWind: hex('#dceeff') >>> 0,
  sprintDust: hex('#cbb592') >>> 0,
  poisonRim: hex('#1e4d26') & 0xffffff,
  poisonPool: hex('#3fa838') & 0xffffff,
  poisonBubble: hex('#9eff59') >>> 0,
  shrineDark: hex('#262033') >>> 0,
  shrineMid: hex('#47415c') >>> 0,
  shrineHi: hex('#766c94') >>> 0,
  shrineRune: hex('#d86eff') >>> 0,
  shrineRuneHi: hex('#ffeb99') >>> 0,
};

function resolveNightFactor(state, scene) {
  if (scene?.isDungeon) return 0;
  if (typeof state.nightFactor === 'number') return clamp(state.nightFactor, 0, 1);
  if (typeof state.dayTime === 'number') {
    const raw = (1 - Math.sin(state.dayTime * Math.PI * 2)) * 0.5;
    return clamp(Math.pow(raw, 1.35), 0, 1);
  }
  return 0;
}

function resolveTwilightFactor(state, scene) {
  if (scene?.isDungeon || typeof state.dayTime !== 'number') return 0;
  return clamp(1 - Math.abs(Math.sin(state.dayTime * Math.PI * 2)) * 3.1, 0, 1);
}

function applyAmbientTint(bgSlice, frame, nightFactor, twilightFactor) {
  const nAmt = clamp(nightFactor * 0.5, 0, 0.55);
  const tAmt = clamp(twilightFactor * 0.14 * (1 - nightFactor * 0.6), 0, 0.2);
  const wAmt = nAmt + tAmt;
  if (wAmt <= 0.008) return;

  // Target blend: deep moonlight #1c2544 (28, 37, 68) + warm twilight #d47838 (212, 120, 56)
  const mr = (28 * nAmt + 212 * tAmt) / wAmt;
  const mg = (37 * nAmt + 120 * tAmt) / wAmt;
  const mb = (68 * nAmt + 56 * tAmt) / wAmt;
  const w = Math.min(180, Math.round(wAmt * 256));
  const inv = 256 - w;
  const mrW = (mr * w) | 0;
  const mgW = (mg * w) | 0;
  const mbW = (mb * w) | 0;

  const n = bgSlice.length;
  for (let i = 0; i < n; i++) {
    const c = bgSlice[i];
    const r = ((c & 255) * inv + mrW) >> 8;
    const g = (((c >>> 8) & 255) * inv + mgW) >> 8;
    const b = (((c >>> 16) & 255) * inv + mbW) >> 8;
    bgSlice[i] = 0xff000000 | (b << 16) | (g << 8) | r;
  }

  const C = frame.color;
  for (let i = 0; i < n; i++) {
    const c = C[i];
    if (!c) continue;
    const r = ((c & 255) * inv + mrW) >> 8;
    const g = (((c >>> 8) & 255) * inv + mgW) >> 8;
    const b = (((c >>> 16) & 255) * inv + mbW) >> 8;
    C[i] = (c & 0xff000000) | (b << 16) | (g << 8) | r;
  }
}

function drawWeatherOverlay(frame, weather, nightFactor, clock) {
  if (!weather || weather === 'clear') return;
  const W = frame.w;
  const H = frame.h;

  if (weather === 'rain_storm') {
    const count = 66;
    const slantX = -0.22;
    const speed = 440;
    for (let i = 0; i < count; i++) {
      const len = 6 + ((rand(11, i, 1) * 5) | 0);
      const u = (clock * (0.9 + rand(11, i, 2) * 0.45) * (speed / H) + rand(11, i, 3)) % 1;
      const hx = ((rand(11, i, 4) * (W + 80) + u * H * slantX) % (W + 40) + (W + 40)) % (W + 40) - 20;
      const hy = u * (H + 24) - 12;
      for (let s = 0; s < len; s++) {
        const px = Math.round(hx - s * slantX);
        const py = Math.round(hy - s);
        const col = s === 0 ? WEATHER_COL.rainTip : s < len * 0.55 ? WEATHER_COL.rainMid : WEATHER_COL.rainTail;
        putPixel(frame, px, py, col, s === 0 ? 0.9 : 0.62);
      }
      if (u > 0.94 && (i & 3) === 0) {
        const sx = Math.round(hx);
        const sy = Math.round(hy);
        putPixel(frame, sx - 2, sy, WEATHER_COL.rainMid, 0.55);
        putPixel(frame, sx + 2, sy, WEATHER_COL.rainMid, 0.55);
      }
    }
    const boltPhase = clock % 7.5;
    if (boltPhase < 0.14) {
      const k = (1 - boltPhase / 0.14) * 0.22;
      const L = frame.light;
      const addB = (255 * k) | 0;
      const addG = (225 * k) | 0;
      const addR = (195 * k) | 0;
      for (let i = 0; i < L.length; i += 2) {
        const d = L[i];
        const r = Math.min(255, (d & 255) + addR);
        const g = Math.min(255, ((d >>> 8) & 255) + addG);
        const b = Math.min(255, ((d >>> 16) & 255) + addB);
        L[i] = (255 << 24) | (b << 16) | (g << 8) | r;
      }
    }
    return;
  }

  if (weather === 'blizzard') {
    const count = 76;
    for (let i = 0; i < count; i++) {
      const len = 4 + ((rand(23, i, 1) * 6) | 0);
      const spd = 1.05 + rand(23, i, 2) * 0.65;
      const u = (clock * spd + rand(23, i, 3)) % 1;
      const x = ((u * (W + 120) - 60) % (W + 60) + (W + 60)) % (W + 60) - 30;
      const yBase = rand(23, i, 4) * H;
      const y = (yBase + u * 55 + Math.sin(clock * 3 + i) * 5) % H;
      for (let s = 0; s < len; s++) {
        const px = Math.round(x - s * 1.15);
        const py = Math.round(y - s * 0.25);
        const col = s === 0 ? WEATHER_COL.snowHi : s < len * 0.6 ? WEATHER_COL.snowMid : WEATHER_COL.snowTail;
        putPixel(frame, px, py, col, s === 0 ? 0.92 : 0.6);
      }
    }
    return;
  }

  if (weather === 'fireflies_night') {
    const count = 24;
    const glowBoost = 0.26 + nightFactor * 0.28;
    for (let i = 0; i < count; i++) {
      const bx = rand(37, i, 1) * W;
      const by = rand(37, i, 2) * H;
      const spd = 0.6 + rand(37, i, 3) * 0.7;
      const ph = rand(37, i, 4) * Math.PI * 2;
      const x = Math.round(bx + Math.sin(clock * spd + ph) * 26);
      const y = Math.round(by + Math.cos(clock * (spd * 0.85) + ph * 1.3) * 16);
      const pulse = Math.max(0, Math.sin(clock * (1.6 + rand(37, i, 5) * 1.8) + ph * 2));
      if (pulse < 0.08) continue;
      putPixel(frame, x, y, pulse > 0.6 ? WEATHER_COL.fireflyHi : WEATHER_COL.fireflyMid, Math.min(1, pulse * 1.3));
      if (pulse > 0.4) {
        addGlow(frame, x, y, 10, WEATHER_COL.fireflyGlow, pulse * glowBoost);
      }
    }
    return;
  }

  if (weather === 'poison_fog') {
    const count = 32;
    for (let i = 0; i < count; i++) {
      const u = (clock * (0.14 + rand(53, i, 1) * 0.12) + rand(53, i, 2)) % 1;
      const x = Math.round(rand(53, i, 3) * W + Math.sin(clock * 1.5 + i) * 14);
      const y = Math.round(H - u * H);
      const a = Math.sin(u * Math.PI);
      if (a <= 0.1) continue;
      putPixel(frame, x, y, a > 0.6 ? WEATHER_COL.sporeHi : WEATHER_COL.sporeMid, a * 0.85);
      addGlow(frame, x, y, 8, SLIME_GLOW_RGB, a * 0.18);
    }
    return;
  }

  if (weather === 'heat_shimmer') {
    const count = 26;
    for (let i = 0; i < count; i++) {
      const u = (clock * (0.2 + rand(71, i, 1) * 0.18) + rand(71, i, 2)) % 1;
      const x = Math.round(rand(71, i, 3) * W + Math.sin(clock * 4 + i * 1.7) * 6);
      const y = Math.round(H - u * H);
      const a = Math.sin(u * Math.PI);
      if (a <= 0.12) continue;
      putPixel(frame, x, y, a > 0.55 ? WEATHER_COL.emberHi : WEATHER_COL.emberMid, a * 0.8);
      addGlow(frame, x, y, 7, MINE_GLOW_RGB, a * 0.16);
    }
  }
}

function drawPoisonPoolGround(frame, pool, camera, shakeX, shakeY, clock) {
  if (!pool || pool.wx === undefined) return;
  const pos = camera.worldToScreen(pool.wx, pool.wz, 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;
  const zScale = camera.zScale ?? Z_SCALE;
  const rx = Math.max(14, pool.radius ?? 32);
  const ry = Math.max(8, rx * (zScale >= 0.9 ? 0.62 : 0.44));
  if (sx + rx < 0 || sx - rx >= frame.w || sy + ry < 0 || sy - ry >= frame.h) return;

  const x0 = Math.max(0, Math.floor(sx - rx));
  const x1 = Math.min(frame.w - 1, Math.ceil(sx + rx));
  const y0 = Math.max(0, Math.floor(sy - ry));
  const y1 = Math.min(frame.h - 1, Math.ceil(sy + ry));

  for (let py = y0; py <= y1; py++) {
    const ny = (py - sy) / ry;
    const ny2 = ny * ny;
    if (ny2 > 1) continue;
    const half = rx * Math.sqrt(1 - ny2) + 1;
    const xa = Math.max(x0, Math.floor(sx - half));
    const xb = Math.min(x1, Math.ceil(sx + half));
    for (let px = xa; px <= xb; px++) {
      const nx = (px - sx) / rx;
      const d = Math.sqrt(nx * nx + ny2);
      if (d > 1) continue;
      if (d >= 1 - 1.9 / rx) {
        blendTelegraphPixel(frame, px, py, WEATHER_COL.poisonRim, 0.55, 0.05);
      } else {
        const wave = Math.sin(px * 0.25 + py * 0.2 - clock * 3) * 0.06;
        blendTelegraphPixel(frame, px, py, WEATHER_COL.poisonPool, 0.36 + wave, 0.12);
      }
    }
  }

  // Animated rising poison bubbles
  for (let b = 0; b < 5; b++) {
    const u = (clock * 0.8 + b * 0.21 + (pool.wx || 0) * 0.01) % 1;
    const ang = b * 1.45 + (pool.wz || 0) * 0.1;
    const dist = (0.2 + b * 0.14) * rx * 0.72;
    const bx = Math.round(sx + Math.cos(ang) * dist);
    const by = Math.round(sy + Math.sin(ang) * dist * (ry / rx) - u * 5);
    putPixel(frame, bx, by, WEATHER_COL.poisonBubble, 1 - u * 0.7);
    if (u < 0.35) putPixel(frame, bx + 1, by, WEATHER_COL.poisonBubble, 0.65);
  }
  addGlow(frame, sx, sy, rx * 1.05, SLIME_GLOW_RGB, 0.26 + 0.06 * Math.sin(clock * 4 + (pool.wx || 0)));
  if (pool.fx) {
    drawFxEntry(frame, pool, pool.wx, pool.wz, 0, camera, shakeX, shakeY, 'back');
    drawFxEntry(frame, pool, pool.wx, pool.wz, 0, camera, shakeX, shakeY, 'front');
  }
}

function drawSprintTrail(frame, player, camera, shakeX, shakeY, clock) {
  const pos = camera.worldToScreen(player.wx, player.wz, 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;
  let dirX = -(player.face ?? 1);
  let dirY = 0;
  const vx = player.vx || 0;
  const vz = player.vz || 0;
  const vLen = Math.hypot(vx, vz);
  if (vLen > 4) {
    dirX = -vx / vLen;
    dirY = (-vz / vLen) * (camera.zScale ?? Z_SCALE);
  }

  for (let i = 0; i < 4; i++) {
    const phase = (clock * 11 + i * 0.27) % 1;
    const yOff = -3 - i * 5;
    const startDist = 6 + phase * 10;
    const streakLen = 10;
    for (let s = 0; s < streakLen; s++) {
      const d = startDist + s;
      const px = Math.round(sx + dirX * d);
      const py = Math.round(sy + yOff + dirY * d);
      const col = i === 0 ? WEATHER_COL.sprintDust : WEATHER_COL.sprintWind;
      const a = (1 - phase * 0.45) * (1 - s / streakLen);
      putPixel(frame, px, py, col, Math.min(1, a * 1.15));
      if (i > 0 && s < 4) addLightPixel(frame, px, py, BUTTON_BLUE_RGB, a * 0.35);
    }
  }
  addGlow(frame, sx + dirX * 10, sy - 9, 14, BUTTON_BLUE_RGB, 0.24);
}

function drawCompanion(frame, comp, player, sx, sy, clock) {
  const kind = comp.kind || player?.id || 'knight';
  const hasFx = Boolean(comp.fx || (Array.isArray(comp.fxList) && comp.fxList.length > 0));
  if (hasFx && kind !== 'seraph' && kind !== 'raven' && kind !== 'dove') return;

  if (kind === 'raven' || kind === 'necromancer') {
    const beat = Math.sin(clock * 12) > 0 ? -1 : 1;
    const face = (comp.face ?? player?.face ?? 1) < 0 ? -1 : 1;
    addGlow(frame, sx, sy, 14, GEAR.blightCore & 0xffffff, 0.32 + 0.08 * Math.sin(clock * 6));
    addGlow(frame, sx, sy, 9, GEAR.soulViolet & 0xffffff, 0.22);

    const ravenMap = new Map();
    for (const side of [-1, 1]) {
      setGear(ravenMap, side * 2, -1 + beat, GEAR.necroHi);
      setGear(ravenMap, side * 3, -2 + beat, GEAR.soulViolet);
      setGear(ravenMap, side * 4, -1 + beat, GEAR.blightCore);
      setGear(ravenMap, side * 2, beat, GEAR.necroMid);
      setGear(ravenMap, side * 3, 1 + beat, GEAR.necroDark);
    }
    setGear(ravenMap, 0, -2, GEAR.necroHi);
    setGear(ravenMap, face, -2, GEAR.boneHi);
    setGear(ravenMap, face * 2, -2, GEAR.boneMid);
    setGear(ravenMap, face, -1, GEAR.blightBright);
    setGear(ravenMap, 0, -1, GEAR.necroMid);
    setGear(ravenMap, 0, 0, GEAR.necroDark);
    setGear(ravenMap, -face, 1, GEAR.blightDark);
    commitGearPixels(frame, ravenMap, sx, sy, 1, null);
    return;
  }

  if (kind === 'dove' || kind === 'cleric') {
    const beat = Math.sin(clock * 11) > 0 ? -1 : 1;
    const face = (comp.face ?? player?.face ?? 1) < 0 ? -1 : 1;
    addGlow(frame, sx, sy, 15, GEAR.palHaloMid & 0xffffff, 0.36 + 0.08 * Math.sin(clock * 6));
    addGlow(frame, sx, sy, 8, GEAR.azureHi & 0xffffff, 0.22);

    const doveMap = new Map();
    for (let dx = -1; dx <= 1; dx++) {
      setGear(doveMap, dx, -4, dx === 0 ? GEAR.palHaloCore : GEAR.palHaloMid);
    }
    for (const side of [-1, 1]) {
      setGear(doveMap, side * 2, -1 + beat, GEAR.ivoryHi);
      setGear(doveMap, side * 3, -2 + beat, GEAR.ivoryHi);
      setGear(doveMap, side * 4, -1 + beat, GEAR.palHaloCore);
      setGear(doveMap, side * 2, beat, GEAR.ivoryMid);
      setGear(doveMap, side * 3, 1 + beat, GEAR.palHaloMid);
    }
    setGear(doveMap, 0, -2, GEAR.ivoryHi);
    setGear(doveMap, face, -1, GEAR.palHaloCore);
    setGear(doveMap, face * 2, -1, GEAR.palHaloMid);
    setGear(doveMap, 0, -1, GEAR.ivoryHi);
    setGear(doveMap, 0, 0, GEAR.azureHi);
    setGear(doveMap, -face, 1, GEAR.ivoryMid);
    commitGearPixels(frame, doveMap, sx, sy, 1, null);
    return;
  }

  if (kind === 'seraph') {
    const beat = Math.sin(clock * 11) > 0 ? -1 : 1;
    const face = (comp.face ?? player?.face ?? 1) < 0 ? -1 : 1;
    addGlow(frame, sx, sy, 15, GEAR.palHaloMid & 0xffffff, 0.36 + 0.08 * Math.sin(clock * 6));
    addGlow(frame, sx, sy, 7, GEAR.palCoreMid & 0xffffff, 0.25);

    const seraphMap = new Map();
    for (let dx = -2; dx <= 2; dx++) {
      setGear(seraphMap, dx, -4, Math.abs(dx) <= 1 ? GEAR.palHaloCore : GEAR.palHaloMid);
    }
    for (const side of [-1, 1]) {
      setGear(seraphMap, side * 2, -1 + beat, GEAR.palHaloCore);
      setGear(seraphMap, side * 3, -2 + beat, GEAR.palHaloCore);
      setGear(seraphMap, side * 4, -1 + beat, GEAR.palHaloMid);
      setGear(seraphMap, side * 2, beat, GEAR.palHaloMid);
      setGear(seraphMap, side * 3, 1 + beat, GEAR.palHaloDark);
    }
    setGear(seraphMap, 0, -2, GEAR.palHaloCore);
    setGear(seraphMap, 0, -1, GEAR.palTabardHi);
    setGear(seraphMap, face, -1, GEAR.palHaloCore);
    setGear(seraphMap, 0, 0, GEAR.palCoreHi);
    setGear(seraphMap, 0, 1, GEAR.palHaloMid);
    setGear(seraphMap, 0, 2, GEAR.palHaloDark);
    commitGearPixels(frame, seraphMap, sx, sy, 1, null);
    return;
  }

  if (kind === 'ranger' || kind === 'bird' || kind === 'hawk') {
    const flap = Math.sin(clock * 14) > 0 ? -2 : 2;
    const face = (comp.face ?? player?.face ?? 1) < 0 ? -1 : 1;
    // Hawk body + flapping emerald/amber wings
    putPixel(frame, sx, sy, GEAR.leatherHi, 1, null, true);
    putPixel(frame, sx + face, sy, GEAR.leatherMid, 1, null, true);
    putPixel(frame, sx + face * 2, sy, GEAR.gold, 1, null, true);
    putPixel(frame, sx - face, sy, GEAR.rangerHi, 1, null, true);
    putPixel(frame, sx - face * 2, sy + 1, GEAR.rangerDark, 1, null, true);
    putPixel(frame, sx - 1, sy + flap, GEAR.rangerHi, 1, null, true);
    putPixel(frame, sx - 2, sy + flap, GEAR.leatherHi, 1, null, true);
    putPixel(frame, sx + 1, sy - 1, GEAR.rangerMid, 1, null, true);
    addGlow(frame, sx, sy, 9, WEATHER_COL.fireflyGlow, 0.22);
  } else if (kind === 'mage' || kind === 'wisp' || kind === 'arcane-orb') {
    addGlow(frame, sx, sy, 14, CORE_COL & 0xffffff, 0.36 + 0.08 * Math.sin(clock * 6));
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dy * dy > 5) continue;
        const c = dx === 0 && dy === 0 ? CORE_HI : Math.abs(dx) + Math.abs(dy) <= 2 ? CORE_COL : GEAR.crystDark;
        putPixel(frame, sx + dx, sy + dy, c, 1, null, true);
      }
    }
    const mx = Math.round(sx + Math.cos(clock * 5) * 5);
    const my = Math.round(sy + Math.sin(clock * 5) * 3);
    putPixel(frame, mx, my, WEATHER_COL.shrineRune, 0.9);
  } else {
    // Knight squire radiant golden mini shield + floating halo
    addGlow(frame, sx, sy, 13, CHEST_GLOW_RGB, 0.34);
    for (let dx = -2; dx <= 2; dx++) {
      putPixel(frame, sx + dx, sy - 4, Math.abs(dx) <= 1 ? GEAR.goldHi : GEAR.gold, 1, null, true);
    }
    for (let dy = -2; dy <= 2; dy++) {
      const hw = dy === 2 ? 1 : 2;
      for (let dx = -hw; dx <= hw; dx++) {
        const edge = Math.abs(dx) === hw || dy === -2 || dy === 2;
        putPixel(frame, sx + dx, sy + dy, edge ? GEAR.steelHi : dx === 0 ? GEAR.gold : GEAR.shieldRed, 1, null, true);
      }
    }
  }
}

function drawStashOverlay(frame, d, sx, sy, clock) {
  addGlow(frame, sx, sy - 10, 20, MINE_GLOW_RGB, 0.32 + 0.08 * Math.sin(clock * 5));
  for (let i = 0; i < 3; i++) {
    const u = (clock * 0.65 + i * 0.33) % 1;
    const px = Math.round(sx + Math.sin(clock * 3 + i * 2.1) * 9);
    const py = Math.round(sy - 14 - u * 12);
    putPixel(frame, px, py, i === 0 ? GEAR.goldHi : GEAR.gold, 1 - u * 0.6);
  }
}

function drawBossRushShrine(frame, d, sx, sy, clock) {
  const hasBase = Boolean(d.spriteId || d.fx);
  if (!hasBase) {
    // Obsidian Boss-Rush obelisk with glowing violet-gold rune core
    for (let dy = -24; dy <= 0; dy++) {
      const hw = dy >= -3 ? 6 : dy >= -7 ? 5 : dy <= -21 ? 2 : 4;
      for (let dx = -hw; dx <= hw; dx++) {
        const edge = Math.abs(dx) === hw || dy === -24 || dy === 0;
        let c = edge ? KEYCAP_INK : dx < 0 ? WEATHER_COL.shrineHi : dx > 2 ? WEATHER_COL.shrineDark : WEATHER_COL.shrineMid;
        if (!edge && Math.abs(dx) <= 1 && dy <= -8 && dy >= -18) {
          c = (dy & 1) === 0 ? WEATHER_COL.shrineRune : WEATHER_COL.shrineRuneHi;
        }
        putPixel(frame, sx + dx, sy + dy, c, 1, null, true);
      }
    }
    const floatY = Math.round(-29 + Math.sin(clock * 4) * 1.5);
    for (let dy = -2; dy <= 2; dy++) {
      const hw = Math.abs(dy) === 2 ? 0 : Math.abs(dy) === 1 ? 1 : 2;
      for (let dx = -hw; dx <= hw; dx++) {
        putPixel(frame, sx + dx, sy + floatY + dy, dx === 0 && dy === 0 ? WEATHER_COL.shrineRuneHi : WEATHER_COL.shrineRune, 1, null, true);
      }
    }
  }
  const pulse = Math.sin(clock * 4.5);
  addGlow(frame, sx, sy - 18, 28, EVENT_RIFT_COL & 0xffffff, 0.36 + 0.1 * pulse);
  addGlow(frame, sx, sy - 26, 14, MINE_GLOW_RGB, 0.25);
  for (let i = 0; i < 4; i++) {
    const a = clock * 2.5 + i * Math.PI * 0.5;
    const ox = Math.round(sx + Math.cos(a) * 13);
    const oy = Math.round(sy - 18 + Math.sin(a) * 5);
    putPixel(frame, ox, oy, (i & 1) === 0 ? WEATHER_COL.shrineRuneHi : WEATHER_COL.shrineRune, 0.9);
  }
}

function drawTileGridToSlice(bgSlice, scene, viewX, viewY, frameW, frameH) {
  const tileSize = scene.tileSize || 32;
  const cols = scene.cols || 0;
  const rows = scene.rows || 0;
  const grid = scene.tileGrid || scene.tiles;
  if (!grid || cols <= 0 || rows <= 0) {
    bgSlice.fill(scene.voidColor ?? WORLD_VOID_COL);
    return;
  }

  const bgView = { w: frameW, h: frameH, color: bgSlice, light: null };
  const c0 = clamp(Math.floor(viewX / tileSize), 0, cols - 1);
  const c1 = clamp(Math.floor((viewX + frameW - 1) / tileSize), 0, cols - 1);
  const r0 = clamp(Math.floor(viewY / tileSize), 0, rows - 1);
  const r1 = clamp(Math.floor((viewY + frameH - 1) / tileSize), 0, rows - 1);

  if (viewX < 0 || viewY < 0 || viewX + frameW > cols * tileSize || viewY + frameH > rows * tileSize) {
    bgSlice.fill(scene.voidColor ?? WORLD_VOID_COL);
  }

  const is2D = Array.isArray(grid[0]);
  for (let r = r0; r <= r1; r++) {
    const dy = r * tileSize - viewY;
    for (let c = c0; c <= c1; c++) {
      const cell = is2D ? grid[r]?.[c] : grid[r * cols + c];
      if (!cell) continue;
      const dx = c * tileSize - viewX;
      if (Array.isArray(cell)) {
        for (let k = 0; k < cell.length; k++) {
          const layer = cell[k];
          if (!layer || !layer.setId) continue;
          const buf = getTile(layer.setId, layer.col ?? 0, layer.row ?? 0, layer.scale);
          if (buf) blitBuffer(bgView, buf, dx, dy, { anchor: 'topLeft', clearLight: false });
        }
      } else if (cell.setId) {
        const buf = getTile(cell.setId, cell.col ?? 0, cell.row ?? 0, cell.scale);
        if (buf) blitBuffer(bgView, buf, dx, dy, { anchor: 'topLeft', clearLight: false });
      }
    }
  }
}

function copyBgSlice(bgSlice, bgSource, viewX, viewY, frameW, frameH) {
  const src = bgSource.bgBuffer;
  const srcW = bgSource.width;
  const srcH = bgSource.height;

  if (viewX >= 0 && viewX + frameW <= srcW && viewY >= 0 && viewY + frameH <= srcH) {
    for (let y = 0; y < frameH; y++) {
      const sOff = (viewY + y) * srcW + viewX;
      bgSlice.set(src.subarray(sOff, sOff + frameW), y * frameW);
    }
    return;
  }

  for (let y = 0; y < frameH; y++) {
    const sy = clamp(viewY + y, 0, srcH - 1);
    const sRow = sy * srcW;
    const dRow = y * frameW;
    if (viewX >= 0 && viewX + frameW <= srcW) {
      bgSlice.set(src.subarray(sRow + viewX, sRow + viewX + frameW), dRow);
    } else {
      for (let x = 0; x < frameW; x++) {
        const sx = clamp(viewX + x, 0, srcW - 1);
        bgSlice[dRow + x] = src[sRow + sx];
      }
    }
  }
}

const TEXT_OUTLINE_DEFAULT = hex('#080710') >>> 0;
const TEXT_DEFAULT_WHITE = hex('#f4f7ff') >>> 0;
const TEXT_DEFAULT_GOLD = hex('#ffe468') >>> 0;
const TEXT_OUTLINE_OFFSETS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [1, 1],
];

function drawCompactFloatingText(frame, ft, camera, shakeX, shakeY) {
  const str = String(ft.text).trim();
  if (!str) return;

  const dur = Math.max(0.12, ft.duration || 0.56);
  const age = ft.age ?? ft.fx?.t ?? 0;
  const u = clamp(age / dur, 0, 1);
  const alpha = u > 0.68 ? clamp(1 - (u - 0.68) / 0.32, 0, 1) : 1;
  if (alpha <= 0.04) return;

  const fontKey = !ft.isMinor && (ft.isCrit || ft.isTag || ft.big) ? 'big' : 'mini';
  const font = FONTS[fontKey];
  const totalW = textWidth(str, fontKey);
  if (totalW <= 0) return;

  const pos = camera.worldToScreen(ft.wx ?? 0, ft.wz ?? 0, ft.wy ?? 0);
  const x0 = Math.round(pos.sx + shakeX - totalW * 0.5);
  const y0 = Math.round(pos.sy + shakeY - font.h - (age < 0.045 ? 1 : 0));
  if (x0 + totalW + 2 < 0 || x0 - 2 >= frame.w || y0 + font.h + 2 < 0 || y0 - 2 >= frame.h) return;

  const paletteColor = Array.isArray(ft.palette) && ft.palette.length ? ft.palette[ft.palette.length - 1] : null;
  const fillBase = ft.color
    ? toUint32Color(ft.color)
    : paletteColor
      ? toUint32Color(paletteColor)
      : ft.isCrit
        ? TEXT_DEFAULT_GOLD
        : TEXT_DEFAULT_WHITE;
  const fillCol = age < 0.045 ? (mix(fillBase, AIM_CORE, 0.6) >>> 0) : fillBase;
  const topCol = fontKey === 'big' ? (mix(fillCol, AIM_CORE, 0.32) >>> 0) : fillCol;
  const outlineCol = ft.outline ? toUint32Color(ft.outline) : TEXT_OUTLINE_DEFAULT;
  const glyphs = font.glyphs;

  // Pass 1: crisp 1px dark outline + 1px bottom-right shadow
  let cx = x0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const g = glyphs[ch] ?? glyphs[ch.toUpperCase()];
    if (!g) {
      cx += font.space + font.gap;
      continue;
    }
    const rows = g.rows;
    for (let r = 0; r < font.h; r++) {
      const row = rows[r];
      for (let c = 0; c < g.w; c++) {
        if (!row[c]) continue;
        const px = cx + c;
        const py = y0 + r;
        for (let o = 0; o < TEXT_OUTLINE_OFFSETS.length; o++) {
          putPixel(frame, px + TEXT_OUTLINE_OFFSETS[o][0], py + TEXT_OUTLINE_OFFSETS[o][1], outlineCol, alpha, null, true);
        }
      }
    }
    cx += g.w + font.gap;
  }

  // Pass 2: bright crisp glyph pixels (zero bloom/starburst)
  cx = x0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const g = glyphs[ch] ?? glyphs[ch.toUpperCase()];
    if (!g) {
      cx += font.space + font.gap;
      continue;
    }
    const rows = g.rows;
    for (let r = 0; r < font.h; r++) {
      const row = rows[r];
      const col = r === 0 ? topCol : fillCol;
      for (let c = 0; c < g.w; c++) {
        if (row[c]) {
          putPixel(frame, cx + c, y0 + r, col, alpha, null, true);
        }
      }
    }
    cx += g.w + font.gap;
  }
}

const ROT_SIZE = 512;
const ROT_HALF = 256;
let rotFramePool = null;

function getRotFrame() {
  if (!rotFramePool) rotFramePool = createFrame(ROT_SIZE, ROT_SIZE, 0, 0);
  return clearFrame(rotFramePool);
}

function drawFxEntry(frame, entry, baseWx, baseWz, baseWy, camera, shakeX, shakeY, layer) {
  if (layer && entry?.layer && entry.layer !== layer) return;
  const fx = entry?.fx ?? entry;
  if (!fx || typeof fx.draw !== 'function') return;

  const wx = baseWx + (entry.ox ?? 0);
  const wz = baseWz + (entry.oz ?? 0);
  const wy = baseWy + (entry.oy ?? 0);
  const pos = camera.worldToScreen(wx, wz, wy);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;

  if (entry.rotate2d && Number.isFinite(entry.angle)) {
    const angle = entry.angle;
    const pivotY = entry.pivotY ?? -18;
    const rf = getRotFrame();
    rf.ox = -ROT_HALF;
    rf.oy = -(ROT_HALF - pivotY);
    fx.draw(rf, layer);

    const rotC = rf.color;
    const rotL = rf.light;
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
              const r = (((c & 255) * k + (d & 255) * (1 - k)) & 255);
              const g = ((((c >>> 8) & 255) * k + ((d >>> 8) & 255) * (1 - k)) & 255);
              const b = ((((c >>> 16) & 255) * k + ((d >>> 16) & 255) * (1 - k)) & 255);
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

  frame.ox = -sx;
  frame.oy = -sy;
  fx.draw(frame, layer);
  frame.ox = 0;
  frame.oy = 0;
}

function drawFxGroup(frame, group, baseWx, baseWz, baseWy, camera, shakeX, shakeY, layer) {
  if (!group) return;
  if (Array.isArray(group)) {
    for (let i = 0; i < group.length; i++) {
      drawFxEntry(frame, group[i], baseWx, baseWz, baseWy, camera, shakeX, shakeY, layer);
    }
  } else {
    drawFxEntry(frame, group, baseWx, baseWz, baseWy, camera, shakeX, shakeY, layer);
  }
}

function shouldDrawMonsterBar(d, player) {
  if (!d || !(d.hp > 0) || !(d.maxHp > 0)) return false;
  if (d.showHpBar === false && !d.aggroed) return false; // spawn default hides the bar only until engaged or hit
  if (d.hp < d.maxHp) return true;
  if ((d.staggeredTimer || 0) > 0 || ((d.maxPosture || 0) > 0 && (d.posture || 0) > 0)) return true;
  if (d.isBoss) return true;
  if (!player) return false;
  const dx = (d.wx ?? 0) - (player.wx ?? 0);
  const dz = (d.wz ?? 0) - (player.wz ?? 0);
  if (dx * dx + dz * dz > 145 * 145) return false;
  if (d.kind === 'dummy') {
    return (d.flashTimer || 0) > 0 || (d.lastHitAge != null && d.lastHitAge < 3.5);
  }
  return Boolean(
    d.aggroed ||
    (d.flashTimer || 0) > 0 ||
    d.telegraph ||
    d.state === 'windup' ||
    d.state === 'attack' ||
    d.state === 'chase' ||
    (d.lastHitAge != null && d.lastHitAge < 4.0)
  );
}

let minimapTerrainCanvas = null;

function isMainMinimapNpc(npc) {
  if (!npc) return false;
  const tag = String(npc.role || npc.id || npc.name || '').toLowerCase();
  return (
    tag.includes('blacksmith') ||
    tag.includes('garin') ||
    tag.includes('alchemist') ||
    tag.includes('lyra') ||
    tag.includes('commander') ||
    tag.includes('vane')
  );
}

/**
 * Render a clean, uncluttered minimap with optional golden objective guide arrow.
 * @param {HTMLCanvasElement} targetCanvas
 * @param {object} minimapData
 * @param {{ minimapGuide?: { wx?: number, wz?: number, guideWx?: number, guideWz?: number, label?: string }, showGuideLabel?: boolean }} [opts]
 */
export function drawMinimap(targetCanvas, minimapData = {}, opts = {}) {
  if (!targetCanvas || typeof targetCanvas.getContext !== 'function') return;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const data = minimapData || {};
  const cw = targetCanvas.width || 160;
  const ch = targetCanvas.height || 120;
  const worldW = Math.max(1, Number(data.worldWidth ?? data.width) || 3072);
  const worldH = Math.max(1, Number(data.worldHeight ?? data.height) || 2304);

  ctx.fillStyle = '#090c14';
  ctx.fillRect(0, 0, cw, ch);

  const colors = data.minimapColors || data.colors;
  const cols = Number(data.cols) || 96;
  const rows = Number(data.rows) || 72;
  if (colors && colors.length >= cols * rows && typeof document !== 'undefined' && typeof document.createElement === 'function') {
    if (!minimapTerrainCanvas) {
      minimapTerrainCanvas = document.createElement('canvas');
    }
    if (minimapTerrainCanvas.width !== cols || minimapTerrainCanvas.height !== rows) {
      minimapTerrainCanvas.width = cols;
      minimapTerrainCanvas.height = rows;
    }
    const offCtx = minimapTerrainCanvas.getContext?.('2d');
    if (offCtx) {
      const img = offCtx.createImageData(cols, rows);
      const px = img.data;
      for (let i = 0; i < cols * rows; i++) {
        const c = colors[i] >>> 0;
        const j = i * 4;
        px[j] = c & 0xff;
        px[j + 1] = (c >>> 8) & 0xff;
        px[j + 2] = (c >>> 16) & 0xff;
        px[j + 3] = 255;
      }
      offCtx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(minimapTerrainCanvas, 0, 0, cw, ch);
    }
  } else if (Array.isArray(data.regions)) {
    for (let i = 0; i < data.regions.length; i++) {
      const r = data.regions[i];
      if (!r || r.x0 == null || r.z0 == null || r.x1 == null || r.z1 == null) continue;
      const rx = (r.x0 / worldW) * cw;
      const ry = (r.z0 / worldH) * ch;
      const rw = Math.max(2, ((r.x1 - r.x0) / worldW) * cw);
      const rh = Math.max(2, ((r.z1 - r.z0) / worldH) * ch);
      ctx.fillStyle = r.color || 'rgba(46, 62, 92, 0.38)';
      ctx.fillRect(rx, ry, rw, rh);
    }
  }

  const toPx = (wx, wz) => ({
    x: Math.round((clamp(Number(wx) || 0, 0, worldW) / worldW) * cw),
    y: Math.round((clamp(Number(wz) || 0, 0, worldH) / worldH) * ch),
  });

  // 1. Dungeon Portals (overworld entrances + active dungeon return portal)
  const dungeons = data.inDungeon ? [] : data.dungeons || data.dungeonEntrances || []; // overworld positions
  for (let i = 0; i < dungeons.length; i++) {
    const dg = dungeons[i];
    if (!dg) continue;
    const p = toPx(dg.wx, dg.wz);
    const r = 4;
    ctx.fillStyle = '#05060a';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r - 1);
    ctx.lineTo(p.x + r + 1, p.y);
    ctx.lineTo(p.x, p.y + r + 1);
    ctx.lineTo(p.x - r - 1, p.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = dg.cleared ? '#4be08a' : '#b46cff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r);
    ctx.lineTo(p.x + r, p.y);
    ctx.lineTo(p.x, p.y + r);
    ctx.lineTo(p.x - r, p.y);
    ctx.closePath();
    ctx.fill();
  }

  if (data.portal && data.portal.active !== false) {
    const p = toPx(data.portal.wx, data.portal.wz);
    ctx.strokeStyle = '#63e6ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 2. Main NPCs only (Blacksmith, Alchemist, Commander)
  if (Array.isArray(data.npcs)) {
    for (let i = 0; i < data.npcs.length; i++) {
      const npc = data.npcs[i];
      if (!isMainMinimapNpc(npc)) continue;
      const p = toPx(npc.wx, npc.wz);
      const role = String(npc.role || npc.id || npc.name || '').toLowerCase();
      const color = role.includes('blacksmith') || role.includes('garin')
        ? '#ff9c42'
        : role.includes('alchemist') || role.includes('lyra')
          ? '#3de0c8'
          : '#ffd66b';
      const r = 2.5;
      ctx.fillStyle = '#05060a';
      ctx.fillRect(Math.round(p.x - r - 1), Math.round(p.y - r - 1), Math.round(r * 2 + 2), Math.round(r * 2 + 2));
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(p.x - r), Math.round(p.y - r), Math.round(r * 2), Math.round(r * 2));
      ctx.fillStyle = '#fff5cf';
      ctx.fillRect(p.x - 1, Math.round(p.y - r), 2, 1);
    }
  }

  // 3. Live Bosses only (skip camp/trash monster swarms)
  if (Array.isArray(data.monsters)) {
    for (let i = 0; i < data.monsters.length; i++) {
      const m = data.monsters[i];
      if (!m || !m.isBoss || m.dead || (m.hp !== undefined && m.hp <= 0)) continue;
      const p = toPx(m.wx, m.wz);
      const r = 4;
      ctx.fillStyle = '#05060a';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r - 1);
      ctx.lineTo(p.x + r + 1, p.y);
      ctx.lineTo(p.x, p.y + r + 1);
      ctx.lineTo(p.x - r - 1, p.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ff3d63';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x + r, p.y);
      ctx.lineTo(p.x, p.y + r);
      ctx.lineTo(p.x - r, p.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffe680';
      ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
    }
  }

  // 3b. Timed world events (pulsing ring)
  drawMinimapEvents(ctx, data.events, toPx);

  // 4. Player central highlight
  let playerPx = null;
  if (data.player) {
    playerPx = toPx(data.player.wx, data.player.wz);
    const r = 3.5;
    ctx.fillStyle = '#05060a';
    ctx.beginPath();
    ctx.arc(playerPx.x, playerPx.y, r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5b8';
    ctx.beginPath();
    ctx.arc(playerPx.x, playerPx.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd257';
    ctx.fillRect(playerPx.x - 1, playerPx.y - 1, 2, 2);
  }

  // 5. Current Objective Marker + Golden Directional Arrow
  const guide = opts.minimapGuide ?? data.minimapGuide ?? data.questGuide ?? null;
  const gWx = guide ? Number(guide.wx ?? guide.guideWx) : NaN;
  const gWz = guide ? Number(guide.wz ?? guide.guideWz) : NaN;
  if (guide && Number.isFinite(gWx) && Number.isFinite(gWz)) {
    const rawGx = (gWx / worldW) * cw;
    const rawGy = (gWz / worldH) * ch;
    const mx = clamp(Math.round(rawGx), 6, cw - 6);
    const my = clamp(Math.round(rawGy), 6, ch - 6);
    const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.006);

    // Pulsing golden outer ring + target diamond
    ctx.strokeStyle = 'rgba(255, 214, 102, 0.92)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mx, my, 4.5 + pulse * 2.2, 0, Math.PI * 2);
    ctx.stroke();

    const mr = 3.5;
    ctx.fillStyle = '#05060a';
    ctx.beginPath();
    ctx.moveTo(mx, my - mr - 1);
    ctx.lineTo(mx + mr + 1, my);
    ctx.lineTo(mx, my + mr + 1);
    ctx.lineTo(mx - mr - 1, my);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffd257';
    ctx.beginPath();
    ctx.moveTo(mx, my - mr);
    ctx.lineTo(mx + mr, my);
    ctx.lineTo(mx, my + mr);
    ctx.lineTo(mx - mr, my);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff9d6';
    ctx.fillRect(mx - 1, my - 1, 2, 2);

    // Directional golden arrow pointing from player toward objective
    if (playerPx) {
      const dx = rawGx - playerPx.x;
      const dy = rawGy - playerPx.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= 8) {
        const ang = Math.atan2(dy, dx);
        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        const pxVec = -uy;
        const pyVec = ux;
        const arrowDist = Math.min(11, Math.max(8, dist - 5));
        const tipX = playerPx.x + ux * (arrowDist + 4.2);
        const tipY = playerPx.y + uy * (arrowDist + 4.2);
        const baseX = playerPx.x + ux * (arrowDist - 1.2);
        const baseY = playerPx.y + uy * (arrowDist - 1.2);

        ctx.fillStyle = '#05060a';
        ctx.beginPath();
        ctx.moveTo(tipX + ux * 1.3, tipY + uy * 1.3);
        ctx.lineTo(baseX + pxVec * 3.8, baseY + pyVec * 3.8);
        ctx.lineTo(baseX - pxVec * 3.8, baseY - pyVec * 3.8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffd257';
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(baseX + pxVec * 2.6, baseY + pyVec * 2.6);
        ctx.lineTo(baseX - pxVec * 2.6, baseY - pyVec * 2.6);
        ctx.closePath();
        ctx.fill();
      }
    }

    const label = typeof guide.label === 'string' ? guide.label.trim() : '';
    if (label && opts.showGuideLabel !== false && cw >= 110 && typeof ctx.fillText === 'function') {
      const shortLabel = label.length > 22 ? `${label.slice(0, 21)}…` : label;
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = Math.min(cw - 8, (ctx.measureText?.(shortLabel)?.width || shortLabel.length * 5.5) + 8);
      const lx = Math.round(cw * 0.5);
      const ly = ch - 9;
      ctx.fillStyle = 'rgba(7, 9, 16, 0.78)';
      ctx.fillRect(Math.round(lx - tw * 0.5), ly - 6, Math.round(tw), 12);
      ctx.fillStyle = '#ffe184';
      ctx.fillText(shortLabel, lx, ly + 0.5);
    }
  }
}

export function createRenderer(canvas) {
  let latestMinimapGuide = null;
  let curFrameW = FRAME_W;
  let curFrameH = FRAME_H;
  canvas.width = curFrameW;
  canvas.height = curFrameH;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.imageSmoothingEnabled = false;

  let frame = createFrame(curFrameW, curFrameH, 0, 0);
  let bgSlice = new Uint32Array(curFrameW * curFrameH);
  let imageData = ctx.createImageData(curFrameW, curFrameH);
  let transFrame = null;
  const drawList = [];
  const renderedRefs = new Set();

  function inFrustum(sx, sy, padX = 280, padTop = 240, padBottom = 260) {
    return sx >= -padX && sx <= curFrameW + padX && sy >= -padTop && sy <= curFrameH + padBottom;
  }

  function resize(viewW, viewH) {
    const vw = Math.max(1, Number(viewW) || FRAME_W);
    const vh = Math.max(1, Number(viewH) || FRAME_H);
    const nextW = Math.max(
      MIN_FRAME_W,
      Math.min(MAX_FRAME_W, Math.round(FRAME_H * (vw / vh)) & ~1)
    );
    if (nextW !== curFrameW) {
      curFrameW = nextW;
      canvas.width = curFrameW;
      canvas.height = curFrameH;
      if (ctx) ctx.imageSmoothingEnabled = false;
      frame = createFrame(curFrameW, curFrameH, 0, 0);
      bgSlice = new Uint32Array(curFrameW * curFrameH);
      imageData = ctx.createImageData(curFrameW, curFrameH);
    }
    return { frameW: curFrameW, frameH: curFrameH };
  }

  function renderGroundArray(arr, camera, shakeX, shakeY, clock) {
    if (!arr || arr.length === 0) return;
    for (let i = 0; i < arr.length; i++) {
      const ov = arr[i];
      if (!ov || ov.visible === false) continue;
      const pos = camera.worldToScreen(ov.wx ?? 0, ov.wz ?? 0, ov.wy || 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 200, 180, 180)) continue;
      if (ov.spriteId) drawSpriteEntity(frame, ov, sx, sy, clock, null, true);
      if (ov.fx) {
        drawFxEntry(frame, ov, ov.wx ?? 0, ov.wz ?? 0, ov.wy || 0, camera, shakeX, shakeY, 'back');
        drawFxEntry(frame, ov, ov.wx ?? 0, ov.wz ?? 0, ov.wy || 0, camera, shakeX, shakeY, 'front');
      }
    }
  }

  function render(state = {}, camera, arena, opts = {}) {
    const clock = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
    clearFrame(frame);
    frame.ox = 0;
    frame.oy = 0;
    const minimapGuide = opts?.minimapGuide ?? state.minimapGuide ?? null;
    latestMinimapGuide = minimapGuide;

    const camX = Math.round(camera.x || 0);
    const camY = Math.round(camera.y || 0);
    const shakeX = Math.round(camera.shakeX || 0);
    const shakeY = Math.round(camera.shakeY || 0);
    const viewX = camX - shakeX;
    const viewY = camY - shakeY;

    const scene = state.scene || (arena && typeof arena.fillBackground === 'function' ? arena : null);
    const bgSource = state.scene || arena;

    // 0. Background / Terrain Pass
    if (scene && typeof scene.fillBackground === 'function') {
      scene.fillBackground(bgSlice, viewX, viewY, curFrameW, curFrameH, clock);
    } else if (bgSource?.bgBuffer) {
      copyBgSlice(bgSlice, bgSource, viewX, viewY, curFrameW, curFrameH);
    } else if (scene && (scene.tileGrid || scene.tiles)) {
      drawTileGridToSlice(bgSlice, scene, viewX, viewY, curFrameW, curFrameH);
    } else {
      bgSlice.fill(WORLD_VOID_COL);
    }

    const arenaProps = arena && arena !== scene ? arena.props || [] : [];
    const pillars = (scene?.pillars && !scene.fillBackground ? scene.pillars : arena?.pillars) || [];
    const sceneProps = scene?.props || [];
    const chests = state.chests || scene?.chests || [];
    const levers = state.levers || scene?.levers || [];
    const doors = state.doors || scene?.doors || [];
    const buttons = state.buttons || scene?.buttons || [];
    const npcs = state.npcs || scene?.npcs || [];
    const shrines = state.shrines || scene?.shrines || [];
    const stashChest = state.stash || scene?.stash || null;
    const bossShrine = state.bossShrine || scene?.bossShrine || null;
    const poisonPools = state.poisonPools || scene?.poisonPools || [];
    const activeEvent = state.activeEvent || scene?.activeEvent || null;
    const destructibles = state.destructibles || [];
    const pickups = state.pickups || [];
    const portal = state.portal && state.portal.active !== false ? state.portal : null;
    const player = state.player || null;
    const companion = player?.companion || state.companion || null;
    const monsters = state.monsters || [];
    const projectiles = state.projectiles || [];
    const worldFx = state.worldFx || [];
    const floatingTexts = state.floatingTexts || [];
    const overlayFx = state.overlayFx || [];

    const nightFactor = resolveNightFactor(state, scene);
    const twilightFactor = resolveTwilightFactor(state, scene);
    const weather = state.weather ?? scene?.weather ?? null;

    // 0.5. Flat terrain overlays (water foam, rocks, bridges, dungeon spikes/stairs/decals/buttons, poison pools)
    renderGroundArray(scene?.waterDecor, camera, shakeX, shakeY, clock);
    renderGroundArray(scene?.terrainOverlays, camera, shakeX, shakeY, clock);
    renderGroundArray(scene?.decals, camera, shakeX, shakeY, clock);
    renderGroundArray(state.terrainOverlays, camera, shakeX, shakeY, clock);
    renderGroundArray(state.traps, camera, shakeX, shakeY, clock);
    renderGroundArray(buttons, camera, shakeX, shakeY, clock);

    for (let i = 0; i < poisonPools.length; i++) {
      drawPoisonPoolGround(frame, poisonPools[i], camera, shakeX, shakeY, clock);
    }

    // Also render any scene.props marked as flat ground tiles before shadows/actors
    for (let i = 0; i < sceneProps.length; i++) {
      const pr = sceneProps[i];
      if (!pr || pr.visible === false || !isGroundOverlayProp(pr)) continue;
      const pos = camera.worldToScreen(pr.wx, pr.wz, pr.wy || 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 200, 180, 180)) continue;
      if (pr.spriteId) drawSpriteEntity(frame, pr, sx, sy, clock, null, true);
      if (pr.fx) {
        drawFxEntry(frame, pr, pr.wx, pr.wz, pr.wy || 0, camera, shakeX, shakeY, 'back');
        drawFxEntry(frame, pr, pr.wx, pr.wz, pr.wy || 0, camera, shakeX, shakeY, 'front');
      }
    }

    // 1. 2.5D ground shadows (wy = 0)
    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      const pos = camera.worldToScreen(p.wx, p.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 60, 80, 100)) continue;
      drawPillarShadow(frame, p, sx, sy);
    }

    for (let i = 0; i < arenaProps.length; i++) {
      const pr = arenaProps[i];
      const pos = camera.worldToScreen(pr.wx, pr.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 80, 80, 80)) continue;
      drawGroundShadow(frame, sx, sy, pr.shadowRx ?? 12, pr.shadowRy ?? 4, 110);
    }

    renderedRefs.clear();
    for (let i = 0; i < sceneProps.length; i++) {
      const pr = sceneProps[i];
      if (!pr || pr.visible === false || isGroundOverlayProp(pr)) continue;
      renderedRefs.add(pr);
      const pos = camera.worldToScreen(pr.wx, pr.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 280, 240, 260)) continue;
      drawEntityShadow(frame, pr, sx, sy, 12, 4, 105);
    }

    for (let i = 0; i < chests.length; i++) {
      const ch = chests[i];
      if (!ch || renderedRefs.has(ch)) continue;
      renderedRefs.add(ch);
      const pos = camera.worldToScreen(ch.wx, ch.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 60, 60, 60)) continue;
      drawEntityShadow(frame, ch, sx, sy, 11, 4, 110);
    }

    for (let i = 0; i < levers.length; i++) {
      const lv = levers[i];
      const pos = camera.worldToScreen(lv.wx, lv.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 50, 50, 50)) continue;
      drawEntityShadow(frame, lv, sx, sy, 8, 3, 100);
    }

    for (let i = 0; i < destructibles.length; i++) {
      const d = destructibles[i];
      const pos = camera.worldToScreen(d.wx, d.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 48, 48, 48)) continue;
      drawGroundShadow(frame, sx, sy, d.radius || 10, 4, 120);
    }

    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i];
      const pos = camera.worldToScreen(pk.wx, pk.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 48, 48, 48)) continue;
      const scale = clamp(1 - (pk.wy || 0) / 80, 0.5, 1);
      drawGroundShadow(frame, sx, sy, 7 * scale, 3 * scale, 95);
    }

    if (portal) {
      const pos = camera.worldToScreen(portal.wx, portal.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (inFrustum(sx, sy, 90, 90, 90)) {
        drawGroundShadow(frame, sx, sy, 20, 6, 110);
      }
    }

    if (stashChest && stashChest.wx !== undefined && !renderedRefs.has(stashChest)) {
      renderedRefs.add(stashChest);
      const pos = camera.worldToScreen(stashChest.wx, stashChest.wz, 0);
      if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) {
        drawGroundShadow(frame, pos.sx + shakeX, pos.sy + shakeY, 12, 4, 115);
      }
    }

    if (bossShrine && bossShrine.wx !== undefined && !renderedRefs.has(bossShrine)) {
      renderedRefs.add(bossShrine);
      const pos = camera.worldToScreen(bossShrine.wx, bossShrine.wz, 0);
      if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 80, 80, 80)) {
        drawGroundShadow(frame, pos.sx + shakeX, pos.sy + shakeY, 14, 5, 120);
      }
    }

    for (let i = 0; i < shrines.length; i++) {
      const sh = shrines[i];
      if (!sh || renderedRefs.has(sh)) continue;
      renderedRefs.add(sh);
      const pos = camera.worldToScreen(sh.wx, sh.wz, 0);
      if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 80, 80, 80)) {
        drawGroundShadow(frame, pos.sx + shakeX, pos.sy + shakeY, 14, 5, 120);
      }
    }

    if (player) {
      const pos = camera.worldToScreen(player.wx, player.wz, 0);
      const scale = clamp(1 - (player.wy || 0) / 120, 0.45, 1);
      drawGroundShadow(frame, pos.sx + shakeX, pos.sy + shakeY, 10 * scale, 4 * scale, Math.round(125 * scale));
    }

    if (companion && companion.wx !== undefined) {
      const pos = camera.worldToScreen(companion.wx, companion.wz, 0);
      if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 50, 50, 50)) {
        drawGroundShadow(frame, pos.sx + shakeX, pos.sy + shakeY, 6, 2.5, 85);
      }
    }

    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      const pos = camera.worldToScreen(m.wx, m.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 70, 70, 90)) continue;
      const scale = clamp(1 - (m.wy || 0) / 120, 0.45, 1);
      const rx = m.targetObj ? 11 : m.kind === 'skull' ? 8 : 10;
      const ry = m.targetObj ? 4 : m.kind === 'skull' ? 3 : 4;
      drawGroundShadow(frame, sx, sy, rx * scale, ry * scale, Math.round(115 * scale));
    }

    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      const pos = camera.worldToScreen(npc.wx, npc.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 70, 70, 90)) continue;
      drawGroundShadow(frame, sx, sy, 10, 4, 120);
    }

    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      const pos = camera.worldToScreen(pr.wx, pr.wz, 0);
      const sx = pos.sx + shakeX;
      const sy = pos.sy + shakeY;
      if (!inFrustum(sx, sy, 70, 70, 70)) continue;
      const scale = clamp(1 - (pr.wy || 0) / 120, 0.4, 1);
      const rx = (pr.shadowRadius ?? Math.max(4, (pr.radius ?? 6) * 0.85)) * scale;
      const ry = Math.max(2, rx * 0.42);
      drawGroundShadow(frame, sx, sy, rx, ry, Math.round(95 * scale));
    }

    // 1.5. Active World Event beacon & Nearby interactable pulsing ground ring
    if (activeEvent && !activeEvent.completed) {
      drawEventBeaconGround(frame, activeEvent, camera, shakeX, shakeY, clock);
    }

    if (state.nearbyInteractable && state.nearbyInteractable.wx !== undefined) {
      drawGroundRing(frame, state.nearbyInteractable, camera, shakeX, shakeY, clock);
    }

    // 2. Ground attack telegraphs & Aim reticle (before actors)
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (m.telegraph) drawTelegraph(frame, m.telegraph, m, camera, shakeX, shakeY);
    }

    if (state.aimCursor) {
      drawAimCursor(frame, state.aimCursor, player, camera, shakeX, shakeY, clock);
    }

    // 3. Frustum-culled Y-sort (wz ascending) across all scene objects
    drawList.length = 0;
    renderedRefs.clear();
    let seq = 0;

    for (let i = 0; i < arenaProps.length; i++) {
      const pr = arenaProps[i];
      const pos = camera.worldToScreen(pr.wx, pr.wz, pr.wy || 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 120, 120, 140)) continue;
      drawList.push({ type: 'prop', wz: pr.sortY ?? pr.wz, zBias: pr.zBias || 0, order: seq++, data: pr });
    }

    for (let i = 0; i < sceneProps.length; i++) {
      const pr = sceneProps[i];
      if (!pr || pr.visible === false || isGroundOverlayProp(pr)) continue;
      renderedRefs.add(pr);
      const pos = camera.worldToScreen(pr.wx, pr.wz, pr.wy || 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 280, 240, 260)) continue;
      drawList.push({ type: 'sceneProp', wz: pr.sortY ?? pr.wz, zBias: pr.zBias || 0, order: seq++, data: pr });
    }

    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      const pos = camera.worldToScreen(p.wx, p.wz, 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 60, 80, 120)) continue;
      drawList.push({ type: 'pillar', wz: p.sortY ?? p.wz, zBias: p.zBias || 0, order: seq++, data: p });
    }

    for (let i = 0; i < doors.length; i++) {
      const dr = doors[i];
      const pos = camera.worldToScreen(dr.wx, dr.wz, dr.wy || 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 120, 120, 140)) continue;
      drawList.push({ type: 'door', wz: dr.sortY ?? dr.wz, zBias: dr.zBias || 0, order: seq++, data: dr });
    }

    for (let i = 0; i < chests.length; i++) {
      const ch = chests[i];
      if (!ch || renderedRefs.has(ch)) continue;
      renderedRefs.add(ch);
      const pos = camera.worldToScreen(ch.wx, ch.wz, ch.wy || 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) continue;
      drawList.push({ type: 'chest', wz: ch.sortY ?? ch.wz, zBias: ch.zBias || 0, order: seq++, data: ch });
    }

    for (let i = 0; i < levers.length; i++) {
      const lv = levers[i];
      const pos = camera.worldToScreen(lv.wx, lv.wz, lv.wy || 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) continue;
      drawList.push({ type: 'lever', wz: lv.sortY ?? lv.wz, zBias: lv.zBias || 0, order: seq++, data: lv });
    }

    for (let i = 0; i < destructibles.length; i++) {
      const d = destructibles[i];
      const pos = camera.worldToScreen(d.wx, d.wz, 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 48, 48, 64)) continue;
      drawList.push({ type: 'destructible', wz: d.sortY ?? d.wz, zBias: 0, order: seq++, data: d });
    }

    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i];
      const pos = camera.worldToScreen(pk.wx, pk.wz, pk.wy || 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) continue;
      drawList.push({ type: 'pickup', wz: pk.wz, zBias: 0, order: seq++, data: pk });
    }

    if (stashChest && stashChest.wx !== undefined && !renderedRefs.has(stashChest)) {
      renderedRefs.add(stashChest);
      const pos = camera.worldToScreen(stashChest.wx, stashChest.wz, stashChest.wy || 0);
      if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) {
        drawList.push({ type: 'stash', wz: stashChest.sortY ?? stashChest.wz, zBias: 0, order: seq++, data: stashChest });
      }
    }

    if (bossShrine && bossShrine.wx !== undefined && !renderedRefs.has(bossShrine)) {
      renderedRefs.add(bossShrine);
      const pos = camera.worldToScreen(bossShrine.wx, bossShrine.wz, bossShrine.wy || 0);
      if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 90, 90, 120)) {
        drawList.push({ type: 'bossShrine', wz: bossShrine.sortY ?? bossShrine.wz, zBias: 0, order: seq++, data: bossShrine });
      }
    }

    for (let i = 0; i < shrines.length; i++) {
      const sh = shrines[i];
      if (!sh || renderedRefs.has(sh)) continue;
      renderedRefs.add(sh);
      const pos = camera.worldToScreen(sh.wx, sh.wz, sh.wy || 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 90, 90, 120)) continue;
      drawList.push({ type: 'bossShrine', wz: sh.sortY ?? sh.wz, zBias: 0, order: seq++, data: sh });
    }

    if (portal) {
      const pos = camera.worldToScreen(portal.wx, portal.wz, portal.wy || 0);
      if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 120, 120, 140)) {
        drawList.push({ type: 'portal', wz: portal.sortY ?? portal.wz, zBias: 0, order: seq++, data: portal });
      }
    }

    if (activeEvent && !activeEvent.completed && activeEvent.wx !== undefined) {
      const pos = camera.worldToScreen(activeEvent.wx, activeEvent.wz, 0);
      if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 90, 90, 120)) {
        drawList.push({ type: 'eventBeacon', wz: activeEvent.wz, zBias: 0, order: seq++, data: activeEvent });
      }
    }

    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      const pos = camera.worldToScreen(npc.wx, npc.wz, npc.wy || 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 80, 80, 110)) continue;
      drawList.push({ type: 'npc', wz: npc.sortY ?? npc.wz, zBias: 0, order: seq++, data: npc });
    }

    for (let i = 0; i < worldFx.length; i++) {
      const wf = worldFx[i];
      const pos = camera.worldToScreen(wf.wx ?? 0, wf.wz ?? 0, wf.wy ?? 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 180, 180, 180)) continue;
      drawList.push({ type: 'worldFx', wz: wf.wz ?? 0, zBias: 0, order: seq++, data: wf });
    }

    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      const pos = camera.worldToScreen(m.wx, m.wz, m.wy || 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 96, 96, 120)) continue;
      drawList.push({ type: 'monster', wz: m.wz, zBias: 0, order: seq++, data: m });
    }

    if (player) {
      drawList.push({ type: 'player', wz: player.wz, zBias: 0, order: seq++, data: player });
    }

    if (companion && companion.wx !== undefined) {
      const pos = camera.worldToScreen(companion.wx, companion.wz, companion.wy ?? 16);
      if (inFrustum(pos.sx + shakeX, pos.sy + shakeY, 64, 64, 64)) {
        drawList.push({ type: 'companion', wz: companion.wz, zBias: 0, order: seq++, data: companion });
      }
    }

    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      const pos = camera.worldToScreen(pr.wx, pr.wz, pr.wy || 0);
      if (!inFrustum(pos.sx + shakeX, pos.sy + shakeY, 96, 96, 96)) continue;
      drawList.push({ type: 'projectile', wz: pr.wz, zBias: 0, order: seq++, data: pr });
    }

    drawList.sort((a, b) => a.wz - b.wz || a.zBias - b.zBias || a.order - b.order);

    // 4. Render sorted items: fx back -> sprite/body/pillar/target/destructible -> fx front -> HP/Posture bars
    for (let i = 0; i < drawList.length; i++) {
      const item = drawList[i];
      const d = item.data;

      if (item.type === 'prop') {
        drawFxEntry(frame, d, d.wx, d.wz, d.wy || 0, camera, shakeX, shakeY, 'back');
        drawFxEntry(frame, d, d.wx, d.wz, d.wy || 0, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'sceneProp') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const isStash = d.kind === 'stash' || d.id === 'bh_stash';
        const isShrine = d.kind === 'boss_shrine' || d.id === 'sc_boss_rush' || d.id === 'bh_boss_shrine' || d.id === 'boss_shrine';
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        if (d.fxList) drawFxGroup(frame, d.fxList, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        if (isStash) {
          drawSpriteEntity(frame, d, sx, sy, clock, 'dungeon_chest_treasure');
          drawStashOverlay(frame, d, sx, sy, clock);
        } else if (isShrine) {
          if (d.spriteId) drawSpriteEntity(frame, d, sx, sy, clock);
          drawBossRushShrine(frame, d, sx, sy, clock);
        } else if (d.spriteId) {
          drawSpriteEntity(frame, d, sx, sy, clock);
        }
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        if (d.fxList) drawFxGroup(frame, d.fxList, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'pillar') {
        const pos = camera.worldToScreen(d.wx, d.wz, 0);
        if (d.spriteId) {
          drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
        } else {
          drawPillar(frame, d, pos.sx + shakeX, pos.sy + shakeY);
        }
      } else if (item.type === 'door') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock, 'dungeon_door_closed');
        if (d.fx) {
          drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
      } else if (item.type === 'chest' || item.type === 'stash') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const isStash = item.type === 'stash' || d.kind === 'stash' || d.id === 'bh_stash';
        const defId = isStash
          ? 'dungeon_chest_treasure'
          : d.mimic
            ? 'dungeon_chest_mimic'
            : d.empty
              ? 'dungeon_chest_empty'
              : 'dungeon_chest_treasure';
        drawSpriteEntity(frame, d, sx, sy, clock, defId);
        if (isStash) drawStashOverlay(frame, d, sx, sy, clock);
        if (d.fx) {
          drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
      } else if (item.type === 'bossShrine') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        if (d.spriteId) drawSpriteEntity(frame, d, sx, sy, clock);
        drawBossRushShrine(frame, d, sx, sy, clock);
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'lever') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock, 'dungeon_lever');
      } else if (item.type === 'destructible') {
        const pos = camera.worldToScreen(d.wx, d.wz, 0);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        if (d.spriteId) {
          drawSpriteEntity(frame, d, sx, sy, clock);
          if (d.hp > 0 && d.maxHp > 0 && d.hp < d.maxHp) {
            drawTinyBar(frame, sx, sy - 25, d.hp, d.maxHp, HP_FILL, HP_HI);
          }
        } else {
          drawDestructible(frame, d, sx, sy, clock);
        }
      } else if (item.type === 'pickup') {
        const wy = d.wy || 0;
        const bob = (d.spriteId || d.kind === 'gear' || d.kind === 'core') && wy <= 0.5
          ? Math.round(Math.sin(clock * 5 + (d.wx || 0) * 0.2) * 1.5)
          : 0;
        const pos = camera.worldToScreen(d.wx ?? 0, d.wz ?? 0, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY + bob;
        const hasBase = Boolean(d.fx || d.spriteId);
        if (d.fx) drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'back');
        if (d.spriteId) drawSpriteEntity(frame, d, sx, sy, clock);
        if (d.kind === 'gear' || d.kind === 'core') drawSpecialPickup(frame, d, sx, sy, clock, hasBase);
        if (d.fx) drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'portal' || item.type === 'worldFx') {
        const wy = d.wy ?? 0;
        const pos = camera.worldToScreen(d.wx ?? 0, d.wz ?? 0, wy);
        drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'back');
        if (d.spriteId) drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
        drawFxEntry(frame, d, d.wx ?? 0, d.wz ?? 0, wy, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'eventBeacon') {
        const pos = camera.worldToScreen(d.wx, d.wz, 0);
        drawEventBeaconColumn(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
      } else if (item.type === 'companion') {
        const hover = Math.sin(clock * 4.5 + (d.wx || 0) * 0.05) * 2.5;
        const wy = (d.wy ?? 16) + hover;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const fxList = d.fxList || [];
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        }
        drawCompanion(frame, d, player, sx, sy, clock);
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
      } else if (item.type === 'npc') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const role =
          d.role ||
          (d.id?.includes('blacksmith') ? 'blacksmith' : d.id?.includes('alchemist') ? 'alchemist' : 'commander');
        const attach = d.attachment || `npc_${role}`;
        const pal = d.paletteMap || NPC_PALETTES[role] || NPC_PALETTES.commander;
        const npcPose = d.pose || { ...STAND, dy: Math.sin(clock * 2.4 + (d.wx || 0) * 0.05) * 0.6 };

        blitPosed(frame, npcPose, sx, sy, {
          face: d.face ?? 1,
          yaw: d.yaw,
          paletteMap: pal,
          attachment: attach,
          clock,
        });

        const near = state.nearbyInteractable;
        const isNearNpc = Boolean(
          near && (near === d || near.ref === d || (near.npcId && near.npcId === d.id))
        );
        drawNpcBadge(frame, d, sx, sy, clock, isNearNpc);
      } else if (item.type === 'player') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const fxList = d.fxList || [];

        if (d.sprinting) {
          drawSprintTrail(frame, d, camera, shakeX, shakeY, clock);
        }

        drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        }

        if (Array.isArray(d.ghosts) && d.ghosts.length > 0) {
          for (let gIdx = 0; gIdx < d.ghosts.length; gIdx++) {
            const g = d.ghosts[gIdx];
            if (!g?.pose) continue;
            let gsx = sx;
            let gsy = sy;
            if (g.wx !== undefined) {
              const gPos = camera.worldToScreen(g.wx, g.wz ?? d.wz, g.wy ?? wy);
              gsx = gPos.sx + shakeX;
              gsy = gPos.sy + shakeY;
            }
            blitPosed(frame, g.pose, gsx, gsy, {
              heroId: d.id || d.attachment,
              attachment: d.attachment,
              visualStyle: g.visualStyle ?? d.visualStyle,
              animMode: g.animMode ?? d.animMode ?? 'attack',
              weaponStance: g.weaponStance ?? d.weaponStance,
              face: g.face ?? d.face,
              yaw: g.yaw ?? d.yaw,
              ghost: true,
              ghostAlpha: g.alpha ?? 0.45,
              ghostColor: g.tint ?? g.color,
              clock,
            });
          }
        }

        if (d.pose || ORGANIC_HERO_IDS.has(d.id || d.attachment)) {
          blitPosed(frame, d.pose, sx, sy, {
            heroId: d.id || d.attachment,
            visualStyle: d.visualStyle,
            animMode: d.animMode,
            rarity: d.rarity,
            face: d.face,
            yaw: d.yaw,
            paletteMap: d.paletteMap,
            skin: d.skin,
            skinAlpha: d.skinAlpha,
            alpha: d.alpha,
            attachment: d.attachment,
            weaponStance: d.weaponStance,
            defending: d.defending,
            gearVisuals: d.gearVisuals,
            clock,
          });
        } else if (d.spriteId) {
          drawSpriteEntity(frame, d, sx, sy, clock);
        }

        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
        drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
      } else if (item.type === 'monster') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const sx = pos.sx + shakeX;
        const sy = pos.sy + shakeY;
        const fxList = d.fxList || [];

        drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        }

        if (d.targetObj) {
          d.targetObj.draw(frame.color, frame.w, frame.h, sx, sy, (d.face ?? 1) < 0);
        } else if (d.pose) {
          blitPosed(frame, d.pose, sx, sy, {
            face: d.face,
            yaw: d.yaw,
            paletteMap: d.paletteMap,
            skin: d.skin,
            skinAlpha: d.skinAlpha,
            alpha: d.alpha,
            attachment: d.weaponType,
            weaponStance: d.weaponStance,
            defending: d.defending,
            enraged: Boolean(d.enraged),
            clock,
          });
        } else if (d.spriteId) {
          drawSpriteEntity(frame, d, sx, sy, clock);
          if (d.enraged) addGlow(frame, sx, sy - 20, 22, ENRAGE_RIM, 0.35 + 0.15 * Math.sin(clock * 9));
        } else if (d.enraged) {
          addGlow(frame, sx, sy - 22, 24, ENRAGE_RIM, 0.35 + 0.15 * Math.sin(clock * 9));
        }

        if (d.fx) drawFxEntry(frame, d, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
        drawFxGroup(frame, d.auraFx, d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');

        if (d.targetObj) {
          d.targetObj.drawStraw(frame.color, frame.w, frame.h, sx, sy, (d.face ?? 1) < 0);
        }

        if (shouldDrawMonsterBar(d, player)) {
          drawMonsterBars(frame, sx, sy, d, clock);
        }
      } else if (item.type === 'projectile') {
        const wy = d.wy || 0;
        const pos = camera.worldToScreen(d.wx, d.wz, wy);
        const fxList = d.fxList || [];
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'back');
        }
        if (d.spriteId) drawSpriteEntity(frame, d, pos.sx + shakeX, pos.sy + shakeY, clock);
        for (let k = 0; k < fxList.length; k++) {
          drawFxEntry(frame, fxList[k], d.wx, d.wz, wy, camera, shakeX, shakeY, 'front');
        }
      }
    }

    // 4.2. Day/Night atmospheric lighting + Biome weather particles (no opaque sky rects!)
    applyAmbientTint(bgSlice, frame, nightFactor, twilightFactor);
    drawWeatherOverlay(frame, weather, nightFactor, clock);

    // 4.5. Crisp [E] prompt badge above nearby interactable
    if (state.nearbyInteractable && state.nearbyInteractable.wx !== undefined) {
      drawKeyPrompt(frame, state.nearbyInteractable, camera, shakeX, shakeY, clock);
    }

    // 5. Floating combat text on top of everything
    for (let i = 0; i < floatingTexts.length; i++) {
      const ft = floatingTexts[i];
      if (!ft) continue;
      if (ft.text != null) {
        drawCompactFloatingText(frame, ft, camera, shakeX, shakeY);
      } else {
        drawFxEntry(frame, ft, ft.wx ?? 0, ft.wz ?? 0, ft.wy ?? 0, camera, shakeX, shakeY, undefined);
      }
    }

    // 6. Screen-space overlay FX (e.g. level-up / combo banners)
    for (let i = 0; i < overlayFx.length; i++) {
      const ov = overlayFx[i];
      const fx = ov?.fx ?? ov;
      if (!fx || typeof fx.draw !== 'function') continue;
      frame.ox = -Math.round(ov.sx ?? ov.x ?? 0);
      frame.oy = -Math.round(ov.sy ?? ov.y ?? 0);
      fx.draw(frame);
      frame.ox = 0;
      frame.oy = 0;
    }

    // 7. Full-screen PixelFX transition (upscaling 320x180 transitions/* cleanly to curFrameW x FRAME_H)
    if (state.transitionFx) {
      const tFx = state.transitionFx.fx ?? state.transitionFx;
      if (tFx && typeof tFx.draw === 'function') {
        const tw = tFx.meta?.size?.[0];
        const th = tFx.meta?.size?.[1];
        if (tw && th && (tw !== curFrameW || th !== curFrameH)) {
          if (!transFrame || transFrame.w !== tw || transFrame.h !== th) {
            transFrame = createFrame(tw, th, 0, 0);
          } else {
            clearFrame(transFrame);
            transFrame.ox = 0;
            transFrame.oy = 0;
          }
          tFx.draw(transFrame);
          blitTransitionFrame(frame, transFrame);
        } else {
          frame.ox = 0;
          frame.oy = 0;
          tFx.draw(frame);
        }
      }
    }

    const lightK = 0.45 + nightFactor * 0.2;
    compositeOpaque(frame, imageData.data, bgSlice, lightK);
    ctx.putImageData(imageData, 0, 0);

    const mmCanvas = opts?.minimapCanvas ?? state.minimapCanvas ?? null;
    const mmData = opts?.minimapData ?? state.minimapData ?? null;
    if (mmCanvas && mmData) {
      drawMinimap(mmCanvas, mmData, { ...opts, minimapGuide });
    }
  }

  return {
    get frameW() {
      return curFrameW;
    },
    get frameH() {
      return curFrameH;
    },
    resize,
    render,
    drawMinimap(targetCanvas, minimapData, drawOpts = {}) {
      const guide = drawOpts?.minimapGuide !== undefined ? drawOpts.minimapGuide : latestMinimapGuide;
      drawMinimap(targetCanvas, minimapData, { ...drawOpts, minimapGuide: guide });
    },
  };
}
