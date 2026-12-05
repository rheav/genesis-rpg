import {
  createFx,
  poseAt,
  Target,
  STAND,
  READY,
  PAL,
  clamp,
} from '../../vendor/pixelfx/src/core/index.js';

import * as flyingSkullMod from '../../vendor/pixelfx/src/fx/critters/flying-skull.js';
import * as slimeMod from '../../vendor/pixelfx/src/fx/critters/slime.js';
import * as ghostMod from '../../vendor/pixelfx/src/fx/critters/ghost.js';
import * as acidSplashMod from '../../vendor/pixelfx/src/fx/nature/acid-splash.js';
import * as summonRiseMod from '../../vendor/pixelfx/src/fx/spawn/summon-rise.js';
import * as arrowMod from '../../vendor/pixelfx/src/fx/projectiles/arrow.js';
import * as heavyCleaveMod from '../../vendor/pixelfx/src/fx/melee/heavy-cleave.js';
import * as fireballMod from '../../vendor/pixelfx/src/fx/fire/fireball.js';
import * as smallExplosionMod from '../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import * as darkExplosionMod from '../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import * as poofMod from '../../vendor/pixelfx/src/fx/spawn/poof.js';
import * as hitSparkMod from '../../vendor/pixelfx/src/fx/impacts/hit-spark.js';

import * as heartPickupMod from '../../vendor/pixelfx/src/fx/pickups/heart-pickup.js';
import * as crystalShardMod from '../../vendor/pixelfx/src/fx/pickups/crystal-shard.js';
import * as coinSpinMod from '../../vendor/pixelfx/src/fx/pickups/coin-spin.js';
import * as xpOrbMod from '../../vendor/pixelfx/src/fx/pickups/xp-orb.js';
import * as gemSpinMod from '../../vendor/pixelfx/src/fx/pickups/gem-spin.js';
import * as powerStarMod from '../../vendor/pixelfx/src/fx/pickups/power-star.js';
import * as collectBurstMod from '../../vendor/pixelfx/src/fx/pickups/collect-burst.js';
import * as chestOpenMod from '../../vendor/pixelfx/src/fx/pickups/chest-open.js';
import * as barrelExplosionMod from '../../vendor/pixelfx/src/fx/explosions/barrel-explosion.js';
import * as portalMod from '../../vendor/pixelfx/src/fx/arcane/portal.js';
import * as meteorMod from '../../vendor/pixelfx/src/fx/fire/meteor.js';
import * as flamePillarMod from '../../vendor/pixelfx/src/fx/fire/flame-pillar.js';
import * as lightningStrikeMod from '../../vendor/pixelfx/src/fx/lightning/lightning-strike.js';
import * as cursedMod from '../../vendor/pixelfx/src/fx/status/cursed.js';
import * as rageMod from '../../vendor/pixelfx/src/fx/status/rage.js';
import * as statusFrozenMod from '../../vendor/pixelfx/src/fx/status/frozen.js';
import * as burningMod from '../../vendor/pixelfx/src/fx/status/burning.js';
import * as hasteMod from '../../vendor/pixelfx/src/fx/status/haste.js';
import * as poisonedMod from '../../vendor/pixelfx/src/fx/status/poisoned.js';
import * as poisonCloudMod from '../../vendor/pixelfx/src/fx/nature/poison-cloud.js';
import * as divineShieldMod from '../../vendor/pixelfx/src/fx/holy/divine-shield.js';

import {
  PALETTE_MAPS,
  HURT_POSE_TRACK,
  VOID_PAL,
  buildActorFromPose,
  buildBoxActor,
  createPaletteMap,
  applyDamageToMonster,
  clampPosSafe,
  emitSfx,
  getWorldBounds,
  getZScale,
  normalizeYaw,
  resolveIncomingProjectileOnPlayer,
  snapYaw,
  spawnFloatingText,
  spawnWorldFx,
  turnTowardYaw,
} from './skills.js';
import { grantPlayerXp } from './upgrades.js';
import {
  FARM_MATERIALS,
  RARITY_META,
  addFarmMaterial,
  advanceQuests,
  giveItemToPlayer,
  rollLootItem,
} from './inventory.js';
import { Z_SCALE } from '../engine/camera.js';
import { BIOMES } from '../engine/arena.js';

const BIOME_CYCLE = ['courtyard', 'crypt', 'sanctum'];
const YAW_STEP = (Math.PI * 2) / 24;

function steerMonsterYawToAngle(m, targetYaw, dt, rate = 12) {
  const fallback = Number.isFinite(m.yaw) ? m.yaw : m.face < 0 ? Math.PI : 0;
  const curRaw =
    Number.isFinite(m._rawYaw) && Math.abs(normalizeYaw(m._rawYaw - fallback)) <= YAW_STEP * 1.25
      ? m._rawYaw
      : fallback;
  const nextRaw = turnTowardYaw(curRaw, targetYaw, rate * dt);
  m._rawYaw = nextRaw;
  m.yaw = snapYaw(nextRaw);
  m.face = Math.cos(m.yaw) >= -0.05 ? 1 : -1;
  return m.yaw;
}

function steerMonsterYaw(m, aimDx, aimDz, dt, zScale = Z_SCALE, rate = 12) {
  if (Math.hypot(aimDx, aimDz) <= 1e-3) {
    const y = snapYaw(Number.isFinite(m.yaw) ? m.yaw : m.face < 0 ? Math.PI : 0);
    m._rawYaw = y;
    m.yaw = y;
    m.face = Math.cos(y) >= -0.05 ? 1 : -1;
    return y;
  }
  return steerMonsterYawToAngle(m, Math.atan2(aimDz * zScale, aimDx), dt, rate);
}

export function getBiomeForWave(wave = 1) {
  const idx = Math.floor((Math.max(1, Math.floor(wave)) - 1) / 3) % BIOME_CYCLE.length;
  return BIOME_CYCLE[idx];
}

const BOSS_PALETTES = {
  warden: createPaletteMap(
    {
      k: '#09080f',
      A: '#4d465e',
      B: '#332d42',
      C: '#221d2c',
      D: '#15121d',
      E: '#ffb838',
      F: '#c46418',
      G: '#6b280e',
      J: '#1c1824',
      m: '#ff6a28',
    },
    {
      hi: '#ffd878',
      a: '#9486a8',
      b: '#5c4c6e',
      d: '#2c2238',
      gold: '#ffb838',
      goldD: '#9c4e12',
    }
  ),
  lich: createPaletteMap(
    {
      k: '#070c18',
      A: '#d6f2ff',
      B: '#89c4e8',
      C: '#346894',
      D: '#1b355c',
      E: '#66ecff',
      F: '#2f92c8',
      G: '#144168',
      J: '#13203d',
      m: '#a8f8ff',
    },
    {
      hi: '#d8fbff',
      a: '#7cd0f2',
      b: '#3574a8',
      d: '#19365c',
      gold: '#66ecff',
      goldD: '#246694',
    }
  ),
  overlord: createPaletteMap(
    {
      k: '#090614',
      A: '#8670f0',
      B: '#543ec2',
      C: '#31207a',
      D: '#1c104a',
      E: '#ffd84a',
      F: '#e08e24',
      G: '#783c10',
      J: '#171036',
      m: '#66ecff',
    },
    {
      hi: '#ffe985',
      a: '#b6a8ff',
      b: '#6952c7',
      d: '#332375',
      gold: '#ffd84a',
      goldD: '#b5741c',
    }
  ),
  mimic: createPaletteMap(
    {
      k: '#140908',
      A: '#d99636',
      B: '#9c5a22',
      C: '#6b3614',
      D: '#3d1c0c',
      E: '#e0364a',
      F: '#991b2b',
      G: '#4d0e16',
      J: '#29120b',
      m: '#ffd84a',
    },
    {
      hi: '#ffe885',
      a: '#ffd84a',
      b: '#9c5a22',
      d: '#4d260c',
      gold: '#ffd84a',
      goldD: '#9c6218',
    }
  ),
};

let nextMonsterId = 1;
let nextDestructibleId = 1;
let nextPickupId = 1;
let nextFxSeed = 300;
const mSeed = () => (nextFxSeed = (nextFxSeed + 13) % 99991);

function computeEnemyIdlePose(kind, t, face) {
  const b = Math.sin(t * 2.4);
  if (kind === 'skeleton' || kind === 'warden' || kind === 'overlord' || kind === 'mimic') {
    return {
      ...READY,
      face,
      crouch: 3 + b * 0.8,
      lean: 2 + b * 0.5,
      fx: 10,
      fy: -20 + b * 1.0,
      bx: 9,
      by: -22 + b * 0.8,
      ffx: 6,
      ffy: -4,
      fbx: -6,
      fby: -4,
      sa: -0.92 + b * 0.05,
    };
  }
  return {
    ...STAND,
    face,
    crouch: 2 + b * 0.7,
    lean: -0.5 + b * 0.4,
    fx: 8,
    fy: -22 + b * 1.1,
    bx: -3,
    by: -18 - b * 0.8,
    ffx: 4,
    ffy: -4,
    fbx: -4,
    fby: -4,
    sa: -1.3 + b * 0.05,
  };
}

function computeEnemyWalkPose(kind, t, face) {
  const w = t * 7.8;
  const s = Math.sin(w);
  const c = Math.cos(w);
  const heavy = kind === 'skeleton' || kind === 'warden' || kind === 'overlord' || kind === 'mimic';
  return {
    ...READY,
    face,
    crouch: 3 + Math.abs(s) * 1.6,
    lean: (heavy ? 5 : 3) + Math.abs(c),
    fx: (heavy ? 10 : 8) - s * 3.5,
    fy: -20 + Math.abs(c) * 1.4,
    bx: (heavy ? 7 : -2) + s * 4.5,
    by: -20 + Math.abs(s) * 1.4,
    ffx: s * 5.8,
    ffy: -4 - Math.max(0, c) * 3.2,
    fbx: -s * 5.8,
    fby: -4 - Math.max(0, -c) * 3.2,
    sa: (heavy ? -0.82 : -1.24) + s * 0.14,
  };
}

function getActiveStatusList(m) {
  if (!m.statusesMap) return [];
  const tags = [];
  if (m.isElite) {
    if (Array.isArray(m.affixes) && m.affixes.length > 0) {
      for (const a of m.affixes) tags.push(a.toUpperCase());
    } else if (m.affix) {
      tags.push(m.affix.toUpperCase());
    }
  }
  if (m.enraged) tags.push('ENRAGED');
  if (m.staggeredTimer > 0) tags.push('STAGGERED');
  if (m.statusesMap.burning) tags.push('BURNING');
  if (m.statusesMap.frozen) tags.push('FROZEN');
  if (m.statusesMap.stunned) tags.push('STUNNED');
  if (m.statusesMap.bleeding) tags.push('BLEEDING');
  if (m.statusesMap.poisoned) tags.push('POISONED');
  if (m.statusesMap.blighted) tags.push('BLIGHTED');
  if (m.statusesMap.cursed) tags.push('CURSED');
  if (m.statusesMap.searing) tags.push('SEARING');
  return tags;
}

function makeDummy(wx, wz, id = null) {
  return {
    id: id || `dummy-${nextMonsterId++}`,
    kind: 'dummy',
    name: 'Training Dummy',
    wx,
    wz,
    wy: 0,
    vx: 0,
    vz: 0,
    face: 1,
    radius: 12,
    hp: 360,
    maxHp: 360,
    posture: 0,
    maxPosture: 0,
    staggeredTimer: 0,
    pose: null,
    targetObj: new Target(0, 17),
    paletteMap: null,
    skin: null,
    skinAlpha: 0,
    alpha: 1,
    weaponType: null,
    telegraph: null,
    showHpBar: false,
    fxList: [],
    statusesMap: {},
    outOfCombatTimer: 0,
    hurtTimer: 0,
    flashTimer: 0,
    skinTimer: 0,
    lastHitAge: 99,
    get statuses() {
      return getActiveStatusList(this);
    },
  };
}

function makeSkull(wx, wz, wave, opts = {}) {
  const fx = createFx(flyingSkullMod, {
    x: 0,
    y: 0,
    hover: 36,
    floor: true,
    seed: mSeed(),
  });
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((165 + (wave - 1) * 31) * scale);
  return {
    id: opts.id || `skull-${nextMonsterId++}`,
    kind: 'skull',
    isUndead: true,
    name: opts.name || 'Shadow Skull',
    wx,
    wz,
    wy: 0,
    vx: 0,
    vz: 0,
    face: -1,
    radius: 10,
    speed: 57 + Math.min(20, (wave - 1) * 2.5 + (scale - 1) * 12),
    damageMult: scale,
    hp: maxHp,
    maxHp,
    posture: 0,
    maxPosture: 0,
    staggeredTimer: 0,
    pose: null,
    targetObj: null,
    paletteMap: null,
    skin: null,
    skinAlpha: 0,
    alpha: 1,
    weaponType: null,
    telegraph: null,
    showHpBar: false,
    bodyFx: fx,
    fxList: [{ fx, tag: 'skull-body' }],
    statusesMap: {},
    aiCooldown: 1.3 + Math.random() * 0.6,
    attackState: null,
    animClock: Math.random() * 4,
    hurtTimer: 0,
    flashTimer: 0,
    skinTimer: 0,
    lastHitAge: 99,
    get statuses() {
      return getActiveStatusList(this);
    },
  };
}

function makeSkeleton(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((285 + (wave - 1) * 48) * scale);
  return {
    id: opts.id || `skeleton-${nextMonsterId++}`,
    kind: 'skeleton',
    isUndead: true,
    name: opts.name || 'Skeletal Vanguard',
    wx,
    wz,
    wy: 0,
    vx: 0,
    vz: 0,
    face: -1,
    yaw: Math.PI,
    _rawYaw: Math.PI,
    radius: 11,
    speed: 44 + Math.min(16, (wave - 1) * 2 + (scale - 1) * 10),
    damageMult: scale,
    hp: maxHp,
    maxHp,
    posture: 0,
    maxPosture: Math.round(96 * (0.9 + scale * 0.15)),
    postureDecayDelay: 0,
    staggeredTimer: 0,
    get staggered() {
      return this.staggeredTimer > 0;
    },
    pose: { ...computeEnemyIdlePose('skeleton', 0, 1), face: 1, yaw: Math.PI },
    targetObj: null,
    paletteMap: PALETTE_MAPS.skeleton,
    skin: null,
    skinAlpha: 0,
    alpha: 1,
    weaponType: 'axe',
    telegraph: null,
    showHpBar: false,
    fxList: [],
    statusesMap: {},
    aiCooldown: 1.2 + Math.random() * 0.6,
    attackState: null,
    animClock: Math.random() * 4,
    walkClock: 0,
    hurtTimer: 0,
    flashTimer: 0,
    skinTimer: 0,
    lastHitAge: 99,
    get statuses() {
      return getActiveStatusList(this);
    },
  };
}

function makeCultist(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((230 + (wave - 1) * 39) * scale);
  return {
    id: opts.id || `cultist-${nextMonsterId++}`,
    kind: 'cultist',
    name: opts.name || 'Ember Cultist',
    wx,
    wz,
    wy: 0,
    vx: 0,
    vz: 0,
    face: -1,
    yaw: Math.PI,
    _rawYaw: Math.PI,
    radius: 10,
    speed: 41 + Math.min(13, (wave - 1) * 1.8 + (scale - 1) * 8),
    damageMult: scale,
    hp: maxHp,
    maxHp,
    posture: 0,
    maxPosture: Math.round(68 * (0.9 + scale * 0.15)),
    postureDecayDelay: 0,
    staggeredTimer: 0,
    get staggered() {
      return this.staggeredTimer > 0;
    },
    pose: { ...computeEnemyIdlePose('cultist', 0, 1), face: 1, yaw: Math.PI },
    targetObj: null,
    paletteMap: PALETTE_MAPS.cultist,
    skin: null,
    skinAlpha: 0,
    alpha: 1,
    weaponType: 'staff',
    telegraph: null,
    showHpBar: false,
    fxList: [],
    statusesMap: {},
    aiCooldown: 1.45 + Math.random() * 0.7,
    castToggle: 0,
    attackState: null,
    animClock: Math.random() * 4,
    walkClock: 0,
    hurtTimer: 0,
    flashTimer: 0,
    skinTimer: 0,
    lastHitAge: 99,
    get statuses() {
      return getActiveStatusList(this);
    },
  };
}

function makeArcher(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((200 + (wave - 1) * 34) * scale);
  return {
    id: opts.id || `archer-${nextMonsterId++}`,
    kind: 'archer',
    isUndead: true,
    name: opts.name || 'Briar Archer',
    wx,
    wz,
    wy: 0,
    vx: 0,
    vz: 0,
    face: -1,
    yaw: Math.PI,
    _rawYaw: Math.PI,
    radius: 10,
    speed: 51 + Math.min(15, (wave - 1) * 1.8 + (scale - 1) * 10),
    damageMult: scale,
    hp: maxHp,
    maxHp,
    posture: 0,
    maxPosture: Math.round(68 * (0.9 + scale * 0.15)),
    postureDecayDelay: 0,
    staggeredTimer: 0,
    get staggered() {
      return this.staggeredTimer > 0;
    },
    pose: { ...computeEnemyIdlePose('archer', 0, 1), face: 1, yaw: Math.PI },
    targetObj: null,
    paletteMap: PALETTE_MAPS.archer,
    skin: null,
    skinAlpha: 0,
    alpha: 1,
    weaponType: 'ranger',
    telegraph: null,
    showHpBar: false,
    fxList: [],
    statusesMap: {},
    aiCooldown: 1.3 + Math.random() * 0.6,
    attackState: null,
    animClock: Math.random() * 4,
    walkClock: 0,
    hurtTimer: 0,
    flashTimer: 0,
    skinTimer: 0,
    lastHitAge: 99,
    get statuses() {
      return getActiveStatusList(this);
    },
  };
}

function makeSummoner(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((275 + (wave - 1) * 45) * scale);
  return {
    id: opts.id || `summoner-${nextMonsterId++}`,
    kind: 'summoner',
    isUndead: true,
    name: opts.name || 'Void Summoner',
    wx,
    wz,
    wy: 0,
    vx: 0,
    vz: 0,
    face: -1,
    yaw: Math.PI,
    _rawYaw: Math.PI,
    radius: 11,
    speed: 38 + Math.min(11, (wave - 1) * 1.6 + (scale - 1) * 7),
    damageMult: scale,
    hp: maxHp,
    maxHp,
    posture: 0,
    maxPosture: Math.round(84 * (0.9 + scale * 0.15)),
    postureDecayDelay: 0,
    staggeredTimer: 0,
    get staggered() {
      return this.staggeredTimer > 0;
    },
    pose: { ...computeEnemyIdlePose('summoner', 0, 1), face: 1, yaw: Math.PI },
    targetObj: null,
    paletteMap: PALETTE_MAPS.summoner,
    skin: null,
    skinAlpha: 0,
    alpha: 1,
    weaponType: 'staff',
    telegraph: null,
    showHpBar: false,
    fxList: [],
    statusesMap: {},
    aiCooldown: 1.5 + Math.random() * 0.7,
    castToggle: 0,
    attackState: null,
    animClock: Math.random() * 4,
    walkClock: 0,
    hurtTimer: 0,
    flashTimer: 0,
    skinTimer: 0,
    lastHitAge: 99,
    get statuses() {
      return getActiveStatusList(this);
    },
  };
}

function makeSlime(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((205 + (wave - 1) * 36) * scale);
  const fx = createFx(slimeMod, { x: 0, y: 0, hop: 24, seed: mSeed() });
  return {
    id: opts.id || `slime-${nextMonsterId++}`,
    kind: 'slime',
    name: opts.name || 'Emerald Slime',
    wx,
    wz,
    wy: 0,
    vx: 0,
    vz: 0,
    face: -1,
    radius: 11,
    speed: 46 + Math.min(13, (wave - 1) * 1.8 + (scale - 1) * 8),
    damageMult: scale,
    hp: maxHp,
    maxHp,
    posture: 0,
    maxPosture: Math.round(64 * (0.9 + scale * 0.15)),
    postureDecayDelay: 0,
    staggeredTimer: 0,
    get staggered() {
      return this.staggeredTimer > 0;
    },
    pose: null,
    targetObj: null,
    paletteMap: null,
    skin: null,
    skinAlpha: 0,
    alpha: 1,
    weaponType: null,
    telegraph: null,
    showHpBar: false,
    bodyFx: fx,
    fxList: [{ fx, tag: 'slime-body' }],
    statusesMap: {},
    aiCooldown: 1.3 + Math.random() * 0.6,
    attackState: null,
    animClock: Math.random() * 4,
    hurtTimer: 0,
    flashTimer: 0,
    skinTimer: 0,
    lastHitAge: 99,
    get statuses() {
      return getActiveStatusList(this);
    },
  };
}

function makeGhost(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((195 + (wave - 1) * 34) * scale);
  const fx = createFx(ghostMod, { x: 0, y: 0, hover: 14, seed: mSeed() });
  return {
    id: opts.id || `ghost-${nextMonsterId++}`,
    kind: 'ghost',
    isUndead: true,
    name: opts.name || 'Mist Phantom',
    wx,
    wz,
    wy: 0,
    vx: 0,
    vz: 0,
    face: -1,
    radius: 10,
    speed: 64 + Math.min(18, (wave - 1) * 2.5 + (scale - 1) * 11),
    damageMult: scale,
    hp: maxHp,
    maxHp,
    posture: 0,
    maxPosture: Math.round(60 * (0.9 + scale * 0.15)),
    postureDecayDelay: 0,
    staggeredTimer: 0,
    get staggered() {
      return this.staggeredTimer > 0;
    },
    pose: null,
    targetObj: null,
    paletteMap: PALETTE_MAPS.ghost,
    skin: null,
    skinAlpha: 0,
    alpha: 1,
    weaponType: null,
    telegraph: null,
    showHpBar: false,
    bodyFx: fx,
    fxList: [{ fx, tag: 'ghost-body' }],
    statusesMap: {},
    aiCooldown: 1.25 + Math.random() * 0.6,
    attackState: null,
    animClock: Math.random() * 4,
    hurtTimer: 0,
    flashTimer: 0,
    skinTimer: 0,
    lastHitAge: 99,
    get statuses() {
      return getActiveStatusList(this);
    },
  };
}

export const ELITE_AFFIXES = ['vampiric', 'frostbound', 'volatile', 'arcane_shield', 'swift'];

// Primary affix or a secondary one added by attachSingleEliteAffix
const monsterHasAffix = (m, key) => m.affix === key || (Array.isArray(m.affixes) && m.affixes.includes(key));

const ELITE_TITLES = {
  vampiric: 'Bloodthirsty',
  frostbound: 'Frostbound',
  volatile: 'Volatile',
  arcane_shield: 'Shielded',
  swift: 'Swift',
};

function getEnemyActorDesc(m) {
  if (m.pose) return buildActorFromPose(m.pose, m.paletteMap);
  if (m.kind === 'slime') return buildBoxActor(26, 22, -13, -22, '#47c752');
  if (m.kind === 'ghost') return buildBoxActor(22, 34, -11, -44, '#a3b8e2');
  if (m.kind === 'skull') return buildBoxActor(22, 22, -11, -48, '#efe2bf');
  return buildBoxActor(20, 38, -10, -38, '#b8a078');
}

function attachSingleEliteAffix(m, affix) {
  if (!m || !affix) return;
  if (!Array.isArray(m.affixes)) m.affixes = [];
  if (m.affixes.includes(affix)) return;
  m.affixes.push(affix);

  const actor = getEnemyActorDesc(m);
  if (affix === 'vampiric') {
    const fx = createFx(rageMod, { x: 0, y: 0, actor, seed: mSeed() });
    m.fxList.push({ fx, tag: 'elite-aura' });
  } else if (affix === 'frostbound') {
    const fx = createFx(statusFrozenMod, { x: 0, y: 0, actor, seed: mSeed() });
    m.fxList.push({ fx, tag: 'elite-aura' });
  } else if (affix === 'volatile') {
    const fx = createFx(burningMod, { x: 0, y: 0, actor, seed: mSeed() });
    m.fxList.push({ fx, tag: 'elite-aura' });
  } else if (affix === 'arcane_shield') {
    m.eliteShield = (m.eliteShield || 0) + Math.round(m.maxHp * 0.32);
    if (!m.fxList.some((e) => e.tag === 'elite-shield')) {
      const fx = createFx(divineShieldMod, {
        x: 0,
        y: 0,
        radius: 26,
        light: 0.72,
        palette: PAL.arcane,
        seed: mSeed(),
      });
      m.fxList.push({ fx, tag: 'elite-shield' });
    }
  } else if (affix === 'swift') {
    m.speed = Math.round((m.speed || 60) * 1.38);
    const fx = createFx(hasteMod, { x: 0, y: 0, actor, seed: mSeed() });
    m.fxList.push({ fx, tag: 'elite-aura' });
  }
}

export function applyEliteAffix(m, affixHint = null, torment = 0) {
  if (!m || m.kind === 'dummy') return m;
  const affix =
    affixHint && ELITE_AFFIXES.includes(affixHint)
      ? affixHint
      : ELITE_AFFIXES[Math.floor(Math.random() * ELITE_AFFIXES.length)];
  m.isElite = true;
  m.affix = affix;
  m.affixes = [];
  m.showHpBar = true;
  m.maxHp = Math.round((m.maxHp || 80) * 1.72);
  m.hp = m.maxHp;
  if (m.maxPosture > 0) {
    m.maxPosture = Math.round(m.maxPosture * 1.45);
  }
  m.damageMult = Number(((m.damageMult || 1) * 1.22).toFixed(2));
  const prefix = ELITE_TITLES[affix] || 'Elite';
  if (!String(m.name || '').startsWith(prefix)) {
    m.name = `${prefix} ${m.name || 'Champion'}`;
  }

  attachSingleEliteAffix(m, affix);
  if (torment >= 1) {
    const others = ELITE_AFFIXES.filter((a) => a !== affix);
    const second = others[Math.floor(Math.random() * others.length)];
    attachSingleEliteAffix(m, second);
  }
  return m;
}

export function applyTormentScaling(m, torment = 0) {
  const t = Math.max(0, Math.min(3, Math.floor(torment || 0)));
  if (!m || m.kind === 'dummy' || t <= 0) return m;
  m.torment = t;
  m.maxHp = Math.round((m.maxHp || 80) * (1 + 0.45 * t));
  m.hp = m.maxHp;
  m.damageMult = Number(((m.damageMult || 1) * (1 + 0.3 * t)).toFixed(2));
  if (m.maxPosture > 0) {
    m.maxPosture = Math.round(m.maxPosture * (1 + 0.25 * t));
  }
  if (m.isElite && (!Array.isArray(m.affixes) || m.affixes.length < 2)) {
    const existing = m.affix || m.affixes?.[0];
    const others = ELITE_AFFIXES.filter((a) => a !== existing);
    const second = others[Math.floor(Math.random() * others.length)];
    attachSingleEliteAffix(m, second);
  }
  return m;
}

function dealMonsterDamage(m, baseDmg, fromWx, fromWz, ctx, player) {
  if (!player || player.hp <= 0) return false;
  const dmg = Math.max(1, Math.round(baseDmg));
  const hit = player.takeDamage(dmg, fromWx, fromWz, ctx, m);
  if (hit && m && m.isElite && m.hp > 0) {
    const hasAffix = (key) => monsterHasAffix(m, key);
    if (hasAffix('vampiric')) {
      const heal = Math.max(8, Math.round(dmg * 0.65));
      m.hp = Math.min(m.maxHp, m.hp + heal);
      spawnFloatingText(ctx, m.wx, m.wz, 28, `+${heal}`, false, PAL.blood);
    }
    if (hasAffix('frostbound')) {
      player.vx = (player.vx || 0) * 0.35;
      player.vz = (player.vz || 0) * 0.35;
      spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz, 10, { palette: PAL.ice });
    }
    if (hasAffix('volatile')) {
      spawnWorldFx(ctx, smallExplosionMod, player.wx, player.wz, 0, {
        size: 0.42,
        palette: PAL.fire,
      });
    }
  }
  return hit;
}

function makeMimic(chest, player = null) {
  const maxHp = Math.round((chest.maxHp || 95) * 4.6);
  const face = player && player.wx < chest.wx ? -1 : 1;
  const initYaw = face < 0 ? Math.PI : 0;
  return {
    id: `mimic-${nextMonsterId++}`,
    kind: 'mimic',
    isMimic: true,
    name: 'Cursed Mimic',
    loot: chest.loot || { coins: 85, xp: 95, heart: true, mana: true },
    wx: chest.wx,
    wz: chest.wz + 8,
    wy: 0,
    vx: 0,
    vz: 0,
    face,
    yaw: initYaw,
    _rawYaw: initYaw,
    radius: 12,
    speed: 64,
    damageMult: 1.15,
    hp: maxHp,
    maxHp,
    posture: 0,
    maxPosture: 88,
    postureDecayDelay: 0,
    staggeredTimer: 0,
    get staggered() {
      return this.staggeredTimer > 0;
    },
    aggroRadius: 340,
    leashRadius: 0,
    aggroed: true,
    returningHome: false,
    pose: { ...computeEnemyIdlePose('mimic', 0, 1), face: 1, yaw: initYaw },
    targetObj: null,
    paletteMap: BOSS_PALETTES.mimic,
    skin: null,
    skinAlpha: 0,
    alpha: 1,
    weaponType: 'axe',
    telegraph: null,
    showHpBar: true,
    fxList: [],
    statusesMap: {},
    aiCooldown: 0.7,
    attackState: null,
    animClock: 0,
    walkClock: 0,
    hurtTimer: 0,
    flashTimer: 0,
    skinTimer: 0,
    lastHitAge: 0,
    get statuses() {
      return getActiveStatusList(this);
    },
  };
}

function makeBoss(bossArchetype, wx, wz, wave, levelScale = 1.0) {
  const cycle = Math.floor((Math.max(3, wave) - 3) / 3);
  const scaleBonus = Math.max(0, cycle);
  const specs = {
    warden: {
      kind: 'warden',
      name: 'Obsidian Warden',
      title: 'Iron Sentinel of the Courtyard',
      maxHp: Math.round((840 + scaleBonus * 150) * Math.max(1, levelScale * 0.85)),
      maxPosture: 190,
      speed: 48,
      weaponType: 'axe',
      paletteMap: BOSS_PALETTES.warden,
    },
    lich: {
      kind: 'lich',
      name: 'Glacial Arch-Lich',
      title: 'Sovereign of Frozen Vaults',
      maxHp: Math.round((990 + scaleBonus * 170) * Math.max(1, levelScale * 0.88)),
      maxPosture: 210,
      speed: 44,
      weaponType: 'staff',
      paletteMap: BOSS_PALETTES.lich,
    },
    overlord: {
      kind: 'overlord',
      name: 'Tempest Overlord',
      title: 'Avatar of the Storm Sanctum',
      maxHp: Math.round((1170 + scaleBonus * 200) * Math.max(1, levelScale * 0.9)),
      maxPosture: 240,
      speed: 54,
      weaponType: 'knight',
      paletteMap: BOSS_PALETTES.overlord,
    },
  };

  const spec = specs[bossArchetype] || specs.warden;
  return {
    id: `boss-${spec.kind}-${nextMonsterId++}`,
    kind: spec.kind,
    bossType: spec.kind,
    isBoss: true,
    isUndead: spec.kind === 'lich',
    name: spec.name,
    title: spec.title,
    wx,
    wz,
    wy: 0,
    vx: 0,
    vz: 0,
    face: -1,
    yaw: Math.PI,
    _rawYaw: Math.PI,
    radius: 13,
    speed: spec.speed,
    damageMult: Math.max(1, levelScale * 0.9),
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    posture: 0,
    maxPosture: spec.maxPosture,
    postureDecayDelay: 0,
    staggeredTimer: 0,
    get staggered() {
      return this.staggeredTimer > 0;
    },
    enraged: false,
    aggroRadius: 360,
    leashRadius: 0,
    aggroed: false,
    returningHome: false,
    pose: { ...computeEnemyIdlePose(spec.kind, 0, 1), face: 1, yaw: Math.PI },
    targetObj: null,
    paletteMap: spec.paletteMap,
    skin: null,
    skinAlpha: 0,
    alpha: 1,
    weaponType: spec.weaponType,
    telegraph: null,
    showHpBar: true,
    fxList: [],
    statusesMap: {},
    aiCooldown: 0.9,
    castToggle: 0,
    attackState: null,
    animClock: 0,
    walkClock: 0,
    hurtTimer: 0,
    flashTimer: 0,
    skinTimer: 0,
    lastHitAge: 99,
    get statuses() {
      return getActiveStatusList(this);
    },
  };
}

function makeAnglePair(vx, vz, zScale = Z_SCALE) {
  const flip = vx < 0;
  const svy = vz * zScale;
  const angle = flip ? -Math.atan2(svy, Math.max(1e-3, -vx)) : Math.atan2(svy, Math.max(1e-3, vx));
  return { flip, angle };
}

function chooseClearSpawn(baseWx, baseWz, radius, player, ctx) {
  let pos = clampPosSafe(baseWx, baseWz, radius, ctx);
  if (player) {
    const dx = pos.wx - player.wx;
    const dz = pos.wz - player.wz;
    if (Math.hypot(dx, dz) < 90) {
      const pushDir = pos.wx >= 720 ? -1 : 1;
      pos = clampPosSafe(pos.wx + pushDir * 110, pos.wz, radius, ctx);
    }
  }
  return pos;
}

function getMaterialPalette(materialId) {
  if (materialId === 'slime_gel') return PAL.poison;
  if (materialId === 'frost_essence') return PAL.ice;
  if (materialId === 'ember_dust') return PAL.fire;
  return PAL.gold;
}

function resolveMonsterMaterialDrop(m, ctx, manager) {
  const scene = ctx?.sceneManager?.activeScene || manager?.activeScene;
  const region =
    ctx?.sceneManager?.getRegionAt?.(m.wx, m.wz) ||
    scene?.getRegionAt?.(m.wx, m.wz) ||
    null;
  if (region?.materialId && FARM_MATERIALS[region.materialId]) {
    return region.materialId;
  }
  const sid = String(m.spawnId || '').toLowerCase();
  const cid = String(m.campId || '').toLowerCase();
  if (sid.startsWith('ec_') || cid.startsWith('ec_')) return 'slime_gel';
  if (sid.startsWith('ao_') || cid.startsWith('ao_')) return 'bone_shard';
  if (sid.startsWith('fr_') || cid.startsWith('fr_')) return 'frost_essence';
  if (
    sid.startsWith('sd_') ||
    sid.startsWith('tm_') ||
    sid.startsWith('sc_') ||
    cid.startsWith('sd_') ||
    cid.startsWith('tm_') ||
    cid.startsWith('sc_')
  ) {
    return 'ember_dust';
  }
  const sceneId = String(scene?.id || manager?.biome || '').toLowerCase();
  if (sceneId === 'crypt_courtyard' || sceneId === 'crypt') return 'bone_shard';
  if (sceneId === 'frozen_catacombs') return 'frost_essence';
  if (sceneId === 'storm_sanctum' || sceneId === 'sanctum') return 'ember_dust';
  if (m.kind === 'slime') return 'slime_gel';
  if (m.kind === 'ghost') return 'frost_essence';
  if (m.kind === 'skeleton' || m.kind === 'cultist' || m.kind === 'skull' || m.kind === 'archer' || m.kind === 'summoner') {
    return 'bone_shard';
  }
  return 'slime_gel';
}

function createPickupEntry(kind, wx, wz, value) {
  let fx;
  let extra = {};
  if (kind === 'heart') {
    fx = createFx(heartPickupMod, { x: 0, y: 0, light: 0.36, seed: mSeed() });
  } else if (kind === 'mana') {
    fx = createFx(crystalShardMod, { x: 0, y: 0, palette: PAL.ice, light: 0.36, seed: mSeed() });
  } else if (kind === 'coin') {
    fx = createFx(coinSpinMod, { x: 0, y: 0, light: 0.36, seed: mSeed() });
  } else if (kind === 'core') {
    fx = createFx(crystalShardMod, { x: 0, y: 0, palette: PAL.arcane, light: 0.38, seed: mSeed() });
  } else if (kind === 'material') {
    const rawId =
      typeof value === 'object' && value
        ? value.materialId
        : typeof value === 'string'
          ? value
          : 'slime_gel';
    const materialId = FARM_MATERIALS[rawId] ? rawId : 'slime_gel';
    const amount =
      typeof value === 'object' && value
        ? Math.max(1, Math.floor(value.amount || 1))
        : 1;
    fx = createFx(gemSpinMod, {
      x: 0,
      y: 0,
      palette: getMaterialPalette(materialId),
      light: 0.36,
      seed: mSeed(),
    });
    extra = { materialId, amount, value: amount };
  } else if (kind === 'gear') {
    const item = typeof value === 'object' && value ? value : rollLootItem();
    const isHigh = item.rarity === 'epic' || item.rarity === 'legendary';
    fx = createFx(isHigh ? powerStarMod : gemSpinMod, { x: 0, y: 0, light: 0.38, seed: mSeed() });
    extra = { item, rarity: item.rarity, value: item };
  } else {
    fx = createFx(xpOrbMod, { x: 0, y: 0, light: 0.35, seed: mSeed() });
  }

  const ang = Math.random() * Math.PI * 2;
  const spd = 48 + Math.random() * 55;
  return {
    id: `pk-${nextPickupId++}`,
    kind,
    wx,
    wz,
    wy: 8,
    vx: Math.cos(ang) * spd,
    vz: Math.sin(ang) * spd * 0.65,
    value,
    age: 0,
    fx,
    ...extra,
  };
}

export function createMonsterManager() {
  const manager = {
    monsters: [],
    projectiles: [],
    destructibles: [],
    pickups: [],
    worldFx: [],
    floatingTexts: [],
    timedEvents: [],
    portal: null,
    activeScene: null,
    mode: 'arena',
    biome: 'courtyard',
    wave: 1,
    kills: 0,
    lastTargetId: null,
    lastTargetTimer: 0,
    waveClearTimer: 0,
    waveClearedNotified: false,
    poisonPoolTimer: 0.3,
    bossRushWave: 0,
    bossRushElapsed: 0,
    bossRushDone: false,

    getTorment(ctx = null) {
      return Math.max(
        0,
        Math.min(3, Math.floor(ctx?.sceneManager?.tormentLevel ?? ctx?.tormentLevel ?? 0))
      );
    },

    markTarget(m) {
      if (!m) return;
      manager.lastTargetId = m.id;
      manager.lastTargetTimer = 5.0;
    },

    spawnPickup(kind, wx, wz, value = 0, ctx = null) {
      const safe = clampPosSafe(wx, wz, 8, ctx);
      const entry = createPickupEntry(kind, safe.wx, safe.wz, value);
      manager.pickups.push(entry);
      return entry;
    },

    spawnGearDrop(wx, wz, rarityHint = null, ctx = null, heroId = null) {
      const torment = manager.getTorment(ctx);
      const item = rollLootItem(rarityHint, heroId, torment);
      return manager.spawnPickup('gear', wx, wz, item, ctx);
    },

    spawnCoreDrop(wx, wz, count = 1, ctx = null) {
      return manager.spawnPickup('core', wx, wz, count, ctx);
    },

    spawnMaterialDrop(wx, wz, materialId = 'slime_gel', amount = 1, ctx = null) {
      return manager.spawnPickup('material', wx, wz, { materialId, amount }, ctx);
    },

    spawnFromCampSpec(s, ctx = null, player = null, spawnPoof = false) {
      const torment = manager.getTorment(ctx);
      const pos = clampPosSafe(s.wx, s.wz, 12, ctx);
      const approxWave = Math.max(1, Math.round(((s.levelScale || 1) - 1) * 4) + 1);
      const opts = {
        id: s.id,
        name: s.name,
        levelScale: s.levelScale || 1,
      };
      let m;
      if (s.kind === 'skull') m = makeSkull(pos.wx, pos.wz, approxWave, opts);
      else if (s.kind === 'skeleton') m = makeSkeleton(pos.wx, pos.wz, approxWave, opts);
      else if (s.kind === 'archer') m = makeArcher(pos.wx, pos.wz, approxWave, opts);
      else if (s.kind === 'summoner') m = makeSummoner(pos.wx, pos.wz, approxWave, opts);
      else if (s.kind === 'slime') m = makeSlime(pos.wx, pos.wz, approxWave, opts);
      else if (s.kind === 'ghost') m = makeGhost(pos.wx, pos.wz, approxWave, opts);
      else m = makeCultist(pos.wx, pos.wz, approxWave, opts);

      m.spawnId = s.id;
      m.spawnSpec = s;
      m.campId = s.campId || null;
      m.homeWx = pos.wx;
      m.homeWz = pos.wz;
      m.aggroRadius = s.aggroRadius ?? 155;
      m.leashRadius = s.leashRadius ?? 310;
      m.aggroed = Boolean(s.aggroed);
      m.returningHome = false;
      m.isVanguard = Boolean(s.isVanguard);
      if (s.eventId) m.eventId = s.eventId;
      m.patrolTarget = null;
      m.patrolWait = 0.5 + Math.random() * 1.4;
      if (player) m.face = player.wx >= m.wx ? 1 : -1;

      if (s.elite || s.isElite) {
        applyEliteAffix(m, s.affix || null, torment);
      }
      applyTormentScaling(m, torment);

      manager.monsters.push(m);

      if (spawnPoof) {
        const spawnFx = createFx(poofMod, {
          x: 0,
          y: 0,
          palette: s.kind === 'cultist' || s.kind === 'summoner' ? PAL.arcane : PAL.shadow,
          seed: mSeed(),
        });
        manager.worldFx.push({ wx: m.wx, wz: m.wz + 1, wy: 0, fx: spawnFx });
      }
      return m;
    },

    spawnDynamicEventEncounters(event, ctx = null, player = null) {
      if (!event || event.spawned || event.completed) return [];
      event.spawned = true;
      const isRift = event.kind === 'unstable_rift';
      const specs = isRift
        ? [
            { kind: 'summoner', dx: 0, dz: -24, elite: true, name: 'Rift Weaver' },
            { kind: 'ghost', dx: -44, dz: 14, name: 'Rift Phantom' },
            { kind: 'slime', dx: 44, dz: 14, name: 'Void Ooze' },
          ]
        : [
            { kind: 'skeleton', dx: 0, dz: -20, elite: true, name: 'Raider Captain' },
            { kind: 'archer', dx: -46, dz: 12, name: 'Ambush Deadeye' },
            { kind: 'archer', dx: 46, dz: 12, name: 'RaiderMarksman' },
          ];

      if (isRift) {
        const pfx = spawnWorldFx(ctx, portalMod, event.wx, event.wz - 10, 0, {
          palette: PAL.arcane,
          width: 17,
          height: 29,
        });
        // the portal loops forever: fade it out once the rift is cleared or expires
        const upd = pfx.update;
        pfx.update = (dt) => {
          if (event.completed) pfx.stop();
          return upd(dt);
        };
      }
      spawnWorldFx(ctx, darkExplosionMod, event.wx, event.wz, 0, {});

      const spawned = [];
      for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        const m = manager.spawnFromCampSpec(
          {
            id: `${event.id}_mob_${i}`,
            kind: sp.kind,
            name: sp.name,
            wx: event.wx + sp.dx,
            wz: event.wz + sp.dz,
            aggroRadius: 420,
            leashRadius: 0,
            levelScale: 1.3,
            elite: sp.elite,
            aggroed: true,
            eventId: event.id,
          },
          ctx,
          player,
          true
        );
        spawned.push(m);
      }
      emitSfx(ctx, 'event', event.wx, 0);
      ctx?.showBanner?.(`EVENT: ${(event.title || 'WORLD ENCOUNTER').toUpperCase()}!`, 2200);
      return spawned;
    },

    spawnMimicAmbush(chest, ctx = null, player = null) {
      if (!chest) return null;
      const mimic = makeMimic(chest, player);
      const safe = clampPosSafe(mimic.wx, mimic.wz, mimic.radius, ctx);
      mimic.wx = safe.wx;
      mimic.wz = safe.wz;
      mimic.homeWx = safe.wx;
      mimic.homeWz = safe.wz;
      manager.monsters.push(mimic);
      manager.markTarget(mimic);
      return mimic;
    },

    syncWithScene(scene, ctx = null, player = null) {
      if (!scene) return;
      manager.activeScene = scene;
      manager.waveClearTimer = 0;
      manager.waveClearedNotified = false;

      // Clear transient scene combat state in place to keep array identities stable
      manager.monsters.length = 0;
      manager.projectiles.length = 0;
      manager.destructibles.length = 0;
      manager.pickups.length = 0;
      manager.worldFx.length = 0;
      manager.floatingTexts.length = 0;
      manager.timedEvents.length = 0;
      manager.lastTargetId = null;
      manager.lastTargetTimer = 0;

      // Mirror surviving destructibles directly so broken barrels/crates stay broken persistently
      if (Array.isArray(scene.destructibles)) {
        for (let i = 0; i < scene.destructibles.length; i++) {
          const d = scene.destructibles[i];
          if (d && d.hp > 0) {
            if (d.flashTimer === undefined) d.flashTimer = 0;
            manager.destructibles.push(d);
          }
        }
      }

      if (scene.id === 'overworld' || Array.isArray(scene.campSpawns)) {
        manager.mode = 'overworld';
        manager.biome = 'courtyard';
        manager.portal = null;
        manager.bossRushWave = 0;
        manager.bossRushDone = false;

        if (!(scene._campCooldowns instanceof Map)) {
          scene._campCooldowns = new Map();
        }

        const spawns = scene.campSpawns || [];
        for (let i = 0; i < spawns.length; i++) {
          const s = spawns[i];
          if (s.kind === 'dummy') {
            manager.monsters.push(makeDummy(s.wx, s.wz, s.id));
            continue;
          }
          const cd = scene._campCooldowns.get(s.id) || 0;
          if (cd > 0) continue;
          manager.spawnFromCampSpec(s, ctx, player, false);
        }
        return;
      }

      // Boss Rush Arena mode
      if (scene.isBossRush || scene.id === 'boss_rush') {
        manager.startBossRushWave(1, ctx, player);
        return;
      }

      // Dungeon mode
      manager.mode = 'dungeon';
      manager.biome = scene.id || 'dungeon';
      manager.bossRushWave = 0;
      manager.bossRushDone = false;
      manager.portal = scene.exitPortal?.active ? scene.exitPortal : null;
      if (!(scene._killedVanguardIds instanceof Set)) {
        scene._killedVanguardIds = new Set();
      }

      if (!scene.vanguardCleared && Array.isArray(scene.vanguardSpawns)) {
        for (let i = 0; i < scene.vanguardSpawns.length; i++) {
          const s = scene.vanguardSpawns[i];
          if (scene._killedVanguardIds.has(s.id)) continue;
          const vanguardSpec = {
            ...s,
            aggroRadius: s.aggroRadius ?? 180,
            leashRadius: s.leashRadius ?? 0,
            isVanguard: true,
          };
          if (s.spawnDelaySec > 0) {
            manager.timedEvents.push({
              timer: s.spawnDelaySec,
              isVanguardWave: true,
              fn(evCtx) {
                const activeScene = evCtx?.sceneManager?.activeScene || manager.activeScene;
                if (activeScene !== scene || scene.vanguardCleared || scene._killedVanguardIds?.has?.(s.id)) {
                  return;
                }
                const delayed = manager.spawnFromCampSpec(
                  vanguardSpec,
                  evCtx || ctx,
                  evCtx?.player || player,
                  true
                );
                delayed.isVanguard = true;
              },
            });
          } else {
            const m = manager.spawnFromCampSpec(vanguardSpec, ctx, player, false);
            m.isVanguard = true;
          }
        }
      }

      if (!scene.bossDefeated && scene.bossSpawn) {
        const bs = scene.bossSpawn;
        const bossWave = bs.kind === 'warden' ? 3 : bs.kind === 'lich' ? 6 : 9;
        const boss = makeBoss(bs.kind, bs.wx, bs.wz, bossWave, bs.levelScale || 1);
        applyTormentScaling(boss, manager.getTorment(ctx));
        boss.homeWx = bs.wx;
        boss.homeWz = bs.wz;
        boss.aggroRadius = 350;
        boss.aggroed = Boolean(scene.gateUnlocked);
        if (player) boss.face = player.wx >= boss.wx ? 1 : -1;
        manager.monsters.push(boss);
      }
    },

    startBossRushWave(waveNum = 1, ctx = null, player = null) {
      const sc = ctx?.sceneManager?.activeScene || manager.activeScene;
      manager.mode = 'boss_rush';
      manager.biome = 'boss_rush';
      manager.bossRushWave = waveNum;
      if (waveNum <= 1) {
        manager.bossRushElapsed = 0;
        manager.bossRushDone = false;
      }
      manager.portal = null;
      manager.waveClearTimer = 0;
      manager.waveClearedNotified = false;

      const bossOrder = ['warden', 'lich', 'overlord'];
      const idx = Math.max(0, Math.min(2, waveNum - 1));
      const bossKind = bossOrder[idx];
      const spawnWx = sc?.bossSpawn?.wx ?? 560;
      const spawnWz = sc?.bossSpawn?.wz ?? 300;
      const pos = chooseClearSpawn(spawnWx, spawnWz, 14, player, ctx);
      const bossWave = idx === 0 ? 3 : idx === 1 ? 6 : 9;
      const boss = makeBoss(bossKind, pos.wx, pos.wz, bossWave, 1.15 + idx * 0.15);
      applyTormentScaling(boss, manager.getTorment(ctx));
      boss.homeWx = pos.wx;
      boss.homeWz = pos.wz;
      boss.aggroRadius = 600;
      boss.aggroed = true;
      if (player) boss.face = player.wx >= boss.wx ? 1 : -1;
      manager.monsters.push(boss);
      manager.markTarget(boss);

      spawnWorldFx(ctx, darkExplosionMod, boss.wx, boss.wz, 0, {});
      emitSfx(ctx, 'bossIntro', boss.wx, 0);
      ctx?.showBanner?.(`BOSS RUSH ${waveNum}/3: ${boss.name.toUpperCase()}`, 2200);
      return boss;
    },

    damageDestructible(d, damage, ctx = null, opts = {}) {
      if (!d || d.hp <= 0) return false;
      d.hp = Math.max(0, d.hp - Math.max(1, Math.round(damage)));
      d.flashTimer = 0.14;
      spawnWorldFx(ctx, hitSparkMod, d.wx, d.wz + 1, 10, {
        palette: d.kind === 'barrel' ? PAL.fire : PAL.gold,
      });

      if (d.hp > 0) {
        emitSfx(ctx, 'hit', d.wx, 0);
        return true;
      }

      const idx = manager.destructibles.indexOf(d);
      if (idx !== -1) manager.destructibles.splice(idx, 1);
      const scDest = manager.activeScene?.destructibles;
      if (Array.isArray(scDest)) {
        const sIdx = scDest.indexOf(d);
        if (sIdx !== -1) scDest.splice(sIdx, 1);
      }

      if (d.kind === 'barrel') {
        const bFx = spawnWorldFx(ctx, barrelExplosionMod, d.wx, d.wz, 0, {});
        bFx.update(0.76);
        emitSfx(ctx, 'barrel', d.wx, 0);
        ctx?.addHitstop?.(0.09);
        ctx?.addShake?.(5.0, 0.36);

        const blastRadX = 96;
        const blastRadZ = 62;
        for (let mi = manager.monsters.length - 1; mi >= 0; mi--) {
          const m = manager.monsters[mi];
          if (!m || m.hp <= 0) continue;
          if (Math.abs(m.wx - d.wx) <= blastRadX + (m.radius || 10) && Math.abs(m.wz - d.wz) <= blastRadZ) {
            applyDamageToMonster(
              m,
              54,
              {
                player: ctx?.player || opts?.player || null,
                fromWx: d.wx,
                fromWz: d.wz,
                forceCrit: true,
                knockback: 210,
                status: 'burning',
                statusDuration: 3.4,
                skin: 'char',
                palette: PAL.fire,
                element: 'fire',
                isAoe: true,
                postureDmg: 36,
              },
              ctx
            );
          }
        }

        // Chain detonation of nearby barrels & crates
        for (let di = manager.destructibles.length - 1; di >= 0; di--) {
          const other = manager.destructibles[di];
          if (!other || other.hp <= 0) continue;
          if (Math.abs(other.wx - d.wx) <= blastRadX && Math.abs(other.wz - d.wz) <= blastRadZ) {
            manager.damageDestructible(other, 40, ctx, opts);
          }
        }
      } else {
        spawnWorldFx(ctx, poofMod, d.wx, d.wz, 0, { palette: PAL.gold });
        emitSfx(ctx, 'crateBreak', d.wx, 0);
        ctx?.addShake?.(1.8, 0.14);

        manager.spawnPickup('coin', d.wx - 8, d.wz, 14, ctx);
        const bonusRoll = Math.random();
        if (bonusRoll < 0.38) {
          manager.spawnPickup('heart', d.wx + 10, d.wz + 4, 24, ctx);
        } else if (bonusRoll < 0.72) {
          manager.spawnPickup('mana', d.wx + 10, d.wz + 4, 24, ctx);
        } else {
          manager.spawnPickup('xp', d.wx + 10, d.wz + 4, 15, ctx);
        }
      }

      return true;
    },

    getBossEnemy() {
      const boss = manager.monsters.find((m) => m.isBoss && m.hp > 0) || null;
      if (!boss) return null;
      if (manager.mode === 'dungeon' && manager.activeScene && !manager.activeScene.gateUnlocked) {
        if (!boss.aggroed && boss.lastHitAge > 10) return null;
      }
      return boss;
    },

    getBossSnapshot() {
      const b = manager.getBossEnemy();
      if (!b) return null;
      return {
        id: b.id,
        name: b.name,
        title: b.title,
        hp: Math.max(0, Math.round(b.hp)),
        maxHp: b.maxHp,
        posture: Math.round(b.posture || 0),
        maxPosture: b.maxPosture || 0,
        enraged: Boolean(b.enraged),
        staggered: (b.staggeredTimer || 0) > 0,
        statuses: b.statuses,
      };
    },

    getTargetEnemy(player = null) {
      if (manager.lastTargetId && manager.lastTargetTimer > 0) {
        const t = manager.monsters.find((m) => m.id === manager.lastTargetId && m.hp > 0);
        if (t) return t;
      }
      const boss = manager.getBossEnemy();
      if (boss) return boss;
      // overworld: idle full-HP monsters are scenery, not targets (keeps the target frame off while exploring)
      const engaged = (m) => manager.mode !== 'overworld' || m.aggroed || m.hp < m.maxHp;
      if (player) {
        let nearest = null;
        let bestD = 360;
        for (const m of manager.monsters) {
          if (!m || m.hp <= 0 || m.kind === 'dummy' || !engaged(m)) continue;
          const d = Math.hypot(m.wx - player.wx, m.wz - player.wz);
          if (d < bestD) {
            bestD = d;
            nearest = m;
          }
        }
        if (nearest) return nearest;
      }
      const hostile = manager.monsters.find((m) => m.kind !== 'dummy' && m.hp > 0 && engaged(m));
      if (manager.mode === 'overworld') {
        const dummy = manager.monsters.find((m) => m.kind === 'dummy');
        if (dummy && player && Math.hypot(dummy.wx - player.wx, dummy.wz - player.wz) <= 240) {
          return dummy;
        }
        return hostile && Math.hypot(hostile.wx - (player?.wx ?? hostile.wx), hostile.wz - (player?.wz ?? hostile.wz)) <= 420
          ? hostile
          : null;
      }
      return hostile || manager.monsters[0] || null;
    },

    spawnWave(n = 1, ctx = null, player = null) {
      manager.mode = 'arena';
      manager.activeScene = null;
      manager.wave = Math.max(1, Math.round(n));
      manager.biome = getBiomeForWave(manager.wave);
      manager.waveClearTimer = 0;
      manager.waveClearedNotified = false;
      manager.portal = null;

      for (let i = manager.monsters.length - 1; i >= 0; i--) {
        if (manager.monsters[i].kind !== 'dummy') manager.monsters.splice(i, 1);
      }
      for (let i = manager.projectiles.length - 1; i >= 0; i--) {
        if (manager.projectiles[i].owner !== 'player') manager.projectiles.splice(i, 1);
      }
      manager.destructibles.length = 0;

      let dummy = manager.monsters.find((m) => m.kind === 'dummy');
      if (!dummy) {
        dummy = makeDummy(420, 215);
        manager.monsters.push(dummy);
      }

      const destSpots = [
        [340, 128],
        [560, 326],
        [820, 128],
        [880, 326],
        [1060, 175],
        [680, 108],
        [740, 348],
      ];
      const destCount = 4;
      const startIdx = (manager.wave * 2) % destSpots.length;
      for (let di = 0; di < destCount; di++) {
        const spot = destSpots[(startIdx + di) % destSpots.length];
        const kind = di % 2 === 0 ? 'barrel' : 'crate';
        const pos = chooseClearSpawn(spot[0], spot[1], 14, player, ctx);
        manager.destructibles.push({
          id: `dest-${nextDestructibleId++}`,
          kind,
          wx: pos.wx,
          wz: pos.wz,
          radius: 14,
          hp: kind === 'barrel' ? 24 : 20,
          maxHp: kind === 'barrel' ? 24 : 20,
          flashTimer: 0,
        });
      }

      const w = manager.wave;
      const isBossWave = w % 3 === 0;
      const spawns = [];

      if (isBossWave) {
        const cycleBoss = Math.floor((w - 3) / 3) % 3;
        const bossKind = cycleBoss === 0 ? 'warden' : cycleBoss === 1 ? 'lich' : 'overlord';
        const bossPos = chooseClearSpawn(1020, 220, 14, player, ctx);
        const boss = makeBoss(bossKind, bossPos.wx, bossPos.wz, w);
        boss.aggroed = true;
        if (player) boss.face = player.wx >= boss.wx ? 1 : -1;
        manager.monsters.push(boss);
        manager.markTarget(boss);

        spawnWorldFx(ctx, darkExplosionMod, boss.wx, boss.wz, 0, {});
        emitSfx(ctx, 'bossIntro', boss.wx, 0);
        ctx?.showBanner?.(`BOSS: ${boss.name.toUpperCase()}`, 2200);

        spawns.push(
          { kind: 'skull', wx: 860, wz: 135 },
          { kind: 'skeleton', wx: 910, wz: 310 }
        );
        if (w >= 6) {
          spawns.push({ kind: 'cultist', wx: 1120, wz: 150 });
        }
      } else if (w === 1) {
        spawns.push(
          { kind: 'skull', wx: 820, wz: 155 },
          { kind: 'skull', wx: 870, wz: 300 },
          { kind: 'skeleton', wx: 930, wz: 220 }
        );
      } else if (w === 2) {
        spawns.push(
          { kind: 'skull', wx: 320, wz: 175 },
          { kind: 'skull', wx: 960, wz: 160 },
          { kind: 'skeleton', wx: 910, wz: 255 },
          { kind: 'skeleton', wx: 455, wz: 325 },
          { kind: 'cultist', wx: 1050, wz: 225 }
        );
      } else {
        const numSkulls = Math.min(4, 1 + Math.floor(w / 2));
        const numSkeletons = Math.min(4, 1 + Math.floor((w + 1) / 2));
        const numCultists = Math.min(3, Math.floor(w / 2));
        const spots = [
          [240, 145],
          [1120, 145],
          [260, 325],
          [1100, 325],
          [860, 175],
          [440, 315],
          [940, 260],
          [740, 108],
        ];
        let sIdx = 0;
        const nextSpot = () => spots[sIdx++ % spots.length];
        for (let i = 0; i < numSkulls; i++) {
          const [wx, wz] = nextSpot();
          spawns.push({ kind: 'skull', wx, wz });
        }
        for (let i = 0; i < numSkeletons; i++) {
          const [wx, wz] = nextSpot();
          spawns.push({ kind: 'skeleton', wx, wz });
        }
        for (let i = 0; i < numCultists; i++) {
          const [wx, wz] = nextSpot();
          spawns.push({ kind: 'cultist', wx, wz });
        }
      }

      for (const s of spawns) {
        const pos = chooseClearSpawn(s.wx, s.wz, 12, player, ctx);
        let monster;
        if (s.kind === 'skull') monster = makeSkull(pos.wx, pos.wz, w);
        else if (s.kind === 'skeleton') monster = makeSkeleton(pos.wx, pos.wz, w);
        else if (s.kind === 'archer') monster = makeArcher(pos.wx, pos.wz, w);
        else if (s.kind === 'summoner') monster = makeSummoner(pos.wx, pos.wz, w);
        else if (s.kind === 'slime') monster = makeSlime(pos.wx, pos.wz, w);
        else if (s.kind === 'ghost') monster = makeGhost(pos.wx, pos.wz, w);
        else monster = makeCultist(pos.wx, pos.wz, w);

        monster.aggroed = true;
        if (s.elite) applyEliteAffix(monster, s.affix || null);
        if (player) monster.face = player.wx >= monster.wx ? 1 : -1;
        manager.monsters.push(monster);

        const spawnFx = createFx(poofMod, {
          x: 0,
          y: 0,
          palette: s.kind === 'cultist' || s.kind === 'summoner' ? PAL.arcane : PAL.shadow,
          seed: mSeed(),
        });
        manager.worldFx.push({ wx: monster.wx, wz: monster.wz + 1, wy: 0, fx: spawnFx });
      }
    },

    resetArena(ctx = null, player = null) {
      manager.monsters.length = 0;
      manager.projectiles.length = 0;
      manager.destructibles.length = 0;
      manager.pickups.length = 0;
      manager.worldFx.length = 0;
      manager.floatingTexts.length = 0;
      manager.timedEvents.length = 0;
      manager.portal = null;
      manager.kills = 0;
      manager.lastTargetId = null;
      manager.lastTargetTimer = 0;
      manager.waveClearTimer = 0;
      manager.waveClearedNotified = false;
      ctx?.arena?.setBiome?.('courtyard');
      manager.spawnWave(1, ctx, player);
    },

    update(dt, player, ctx) {
      if (!dt || dt <= 0) return;

      const zScale = getZScale(ctx);
      const scene = ctx?.sceneManager?.activeScene || manager.activeScene;
      if (scene && manager.mode !== 'arena') {
        manager.activeScene = scene;
      }

      if (manager.lastTargetTimer > 0) {
        manager.lastTargetTimer = Math.max(0, manager.lastTargetTimer - dt);
      }

      // Overworld Camp Respawn Timers
      if (manager.mode === 'overworld' && scene?._campCooldowns instanceof Map) {
        for (const [spawnId, rem] of scene._campCooldowns.entries()) {
          const nextRem = rem - dt;
          if (nextRem <= 0) {
            const spec = scene.campSpawns?.find((s) => s.id === spawnId);
            if (spec) {
              // wait until the player is out of aggro range, so a camp never refills on top of them
              const playerClose =
                player && Math.hypot(player.wx - spec.wx, player.wz - spec.wz) < (spec.aggroRadius ?? 155) + 60;
              if (playerClose) {
                scene._campCooldowns.set(spawnId, 2.0);
              } else {
                scene._campCooldowns.delete(spawnId);
                manager.spawnFromCampSpec(spec, ctx, player, true);
              }
            } else {
              scene._campCooldowns.delete(spawnId);
            }
          } else {
            scene._campCooldowns.set(spawnId, nextRem);
          }
        }
      }

      // Dungeon Timed Floor Spikes Hazard
      if (
        manager.mode === 'dungeon' &&
        scene?.getActiveSpikeAt &&
        player &&
        player.hp > 0 &&
        (player.wy || 0) < 16 &&
        player.invulnTimer <= 0
      ) {
        const sp = scene.getActiveSpikeAt(player.wx, player.wz, player.radius || 10);
        if (sp) {
          const hit = player.takeDamage(sp.damage || 12, sp.centerWx, sp.centerWz, ctx, null);
          if (hit) {
            ctx?.playSfx?.('spikes', { wx: player.wx, combo: 0 });
          }
        }
      }

      // Overworld Toxic Mire Poison Pools Hazard
      if (
        manager.mode === 'overworld' &&
        Array.isArray(scene?.poisonPools) &&
        player &&
        player.hp > 0 &&
        (player.wy || 0) < 16
      ) {
        let inPool = null;
        for (let i = 0; i < scene.poisonPools.length; i++) {
          const pl = scene.poisonPools[i];
          if (!pl) continue;
          const d = Math.hypot(player.wx - pl.wx, (player.wz - pl.wz) / zScale);
          if (d <= (pl.radius || 46)) {
            inPool = pl;
            break;
          }
        }
        if (inPool) {
          manager.poisonPoolTimer -= dt;
          if (manager.poisonPoolTimer <= 0) {
            manager.poisonPoolTimer = 1.05;
            const torment = manager.getTorment(ctx);
            const poolDmg = Math.round((inPool.damage || 9) * (1 + 0.25 * torment));
            const hit = player.takeDamage(poolDmg, inPool.wx, inPool.wz, ctx, null);
            if (hit) {
              spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz, 10, { palette: PAL.poison });
              ctx?.playSfx?.('slime', { wx: player.wx, combo: 0 });
            }
          }
        } else {
          manager.poisonPoolTimer = Math.min(manager.poisonPoolTimer, 0.25);
        }
      }

      // Advance timed world events
      for (let i = manager.timedEvents.length - 1; i >= 0; i--) {
        const ev = manager.timedEvents[i];
        ev.timer -= dt;
        if (ev.timer <= 0) {
          manager.timedEvents.splice(i, 1);
          ev.fn(ctx);
        }
      }

      // Advance destructibles hit flash
      for (let i = manager.destructibles.length - 1; i >= 0; i--) {
        const d = manager.destructibles[i];
        if (d.flashTimer > 0) d.flashTimer = Math.max(0, d.flashTimer - dt);
      }

      // Advance pickups (bounce, magnetism, collection)
      for (let i = manager.pickups.length - 1; i >= 0; i--) {
        const pk = manager.pickups[i];
        pk.age += dt;
        pk.fx?.update?.(dt);

        if (Math.abs(pk.vx) > 0.5 || Math.abs(pk.vz) > 0.5) {
          pk.wx += pk.vx * dt;
          pk.wz += pk.vz * dt;
          const damp = Math.exp(-7 * dt);
          pk.vx *= damp;
          pk.vz *= damp;
        }
        pk.wy = Math.abs(Math.sin(pk.age * 7.5)) * Math.max(0, 1 - pk.age / 0.5) * 14;

        const safe = clampPosSafe(pk.wx, pk.wz, 6, ctx);
        pk.wx = safe.wx;
        pk.wz = safe.wz;

        if (player && player.hp > 0 && pk.age >= 0.14) {
          const dx = player.wx - pk.wx;
          const dz = player.wz - pk.wz;
          const dist = Math.hypot(dx, dz / zScale);
          if (dist <= 72 && dist > 1) {
            const pull = (230 + (72 - dist) * 3.4) * dt;
            pk.wx += (dx / dist) * pull;
            pk.wz += ((dz / zScale) / dist) * pull * zScale;
          }
          const postDist = Math.hypot(player.wx - pk.wx, (player.wz - pk.wz) / zScale);
          if (pk.age >= 0.16 && postDist <= 22) {
            if (pk.kind === 'coin') {
              const gain = pk.value || 10;
              player.gold = (player.gold || 0) + gain;
              spawnFloatingText(ctx, player.wx, player.wz, 20, `+${gain}G`, false, PAL.gold);
              emitSfx(ctx, 'coin', player.wx, 0);
            } else if (pk.kind === 'xp') {
              const gain = pk.value || 20;
              if (player.gainXp) {
                player.gainXp(gain, ctx);
              } else {
                grantPlayerXp(player, gain, ctx);
              }
              spawnFloatingText(ctx, player.wx, player.wz, 18, `+${gain} XP`, false, PAL.arcane);
              emitSfx(ctx, 'xp', player.wx, 0);
            } else if (pk.kind === 'heart') {
              const heal = pk.value || 22;
              player.hp = Math.min(player.maxHp, player.hp + heal);
              spawnFloatingText(ctx, player.wx, player.wz, 20, `+${heal} HP`, false, PAL.poison);
              emitSfx(ctx, 'heal', player.wx, 0);
            } else if (pk.kind === 'mana') {
              const resGain = pk.value || 22;
              player.resource = Math.min(player.maxResource, player.resource + resGain);
              const unit = player.id === 'mage' ? 'MP' : player.id === 'ranger' ? 'FOC' : 'STA';
              spawnFloatingText(ctx, player.wx, player.wz, 20, `+${resGain} ${unit}`, false, PAL.ice);
              emitSfx(ctx, 'powerup', player.wx, 0);
            } else if (pk.kind === 'core') {
              const amt = Number.isFinite(pk.value) ? pk.value : 1;
              player.crystalCores = (player.crystalCores || 0) + amt;
              advanceQuests(player, 'core_pickup', { amount: amt }, ctx);
              spawnFloatingText(ctx, player.wx, player.wz, 22, `+${amt} CORE`, true, PAL.arcane);
              emitSfx(ctx, 'crystal', player.wx, 0);
            } else if (pk.kind === 'material') {
              const matId = pk.materialId || 'slime_gel';
              const amt = pk.amount || pk.value || 1;
              addFarmMaterial(player, matId, amt, null);
              const matMeta = FARM_MATERIALS[matId];
              const label = matMeta ? `+${amt} ${matMeta.name}` : `+${amt} Material`;
              spawnFloatingText(ctx, player.wx, player.wz, 22, label, true, matMeta?.color || PAL.gold);
              emitSfx(ctx, 'crystal', player.wx, 0);
            } else if (pk.kind === 'gear') {
              const item = pk.item || pk.value;
              if (item) {
                const gearRes = giveItemToPlayer(player, item, ctx);
                const rLbl = RARITY_META[item.rarity]?.label || 'Gear';
                spawnFloatingText(
                  ctx,
                  player.wx,
                  player.wz,
                  24,
                  gearRes.salvaged ? `+${gearRes.gold}G` : `+${item.name}`,
                  item.rarity === 'epic' || item.rarity === 'legendary',
                  PAL.gold
                );
                if (!gearRes.salvaged) {
                  ctx?.showBanner?.(`LOOT: ${item.name} (${rLbl})`, 1800);
                }
              }
            }
            spawnWorldFx(ctx, collectBurstMod, pk.wx, pk.wz, 6, {
              palette:
                pk.kind === 'coin' || pk.kind === 'gear'
                  ? PAL.gold
                  : pk.kind === 'mana'
                    ? PAL.ice
                    : PAL.arcane,
            });
            manager.pickups.splice(i, 1);
          }
        }
      }

      // Advance worldFx & floatingTexts
      for (let i = manager.worldFx.length - 1; i >= 0; i--) {
        const item = manager.worldFx[i];
        item.fx.update(dt);
        if (item.fx.done?.()) manager.worldFx.splice(i, 1);
      }
      for (let i = manager.floatingTexts.length - 1; i >= 0; i--) {
        const item = manager.floatingTexts[i];
        item.fx.update(dt);
        if (item.fx.done?.()) manager.floatingTexts.splice(i, 1);
      }

      // Advance projectiles
      const bounds = getWorldBounds(ctx);
      const isWallBlocked = ctx?.sceneManager?.isWallBlocked || scene?.isWallBlocked;
      const pillars = scene?.pillarColliders || ctx?.arena?.pillars || [];

      for (let i = manager.projectiles.length - 1; i >= 0; i--) {
        const p = manager.projectiles[i];
        let customStatus = null;
        if (typeof p.customUpdate === 'function') {
          customStatus = p.customUpdate(dt, ctx);
        } else {
          const stepX = (p.vx || 0) * dt;
          const stepZ = (p.vz || 0) * dt;
          p.wx += stepX;
          p.wz += stepZ;
          p.traveled = (p.traveled || 0) + Math.hypot(stepX, stepZ);
        }

        if (p.hitCooldowns instanceof Map) {
          for (const [eid, rem] of p.hitCooldowns) {
            const nextRem = rem - dt;
            if (nextRem <= 0) p.hitCooldowns.delete(eid);
            else p.hitCooldowns.set(eid, nextRem);
          }
        }

        for (let k = p.fxList.length - 1; k >= 0; k--) {
          p.fxList[k].fx.update(dt);
          if (p.fxList[k].fx.done?.()) p.fxList.splice(k, 1);
        }

        if (customStatus === 'expire') {
          p.onExpire?.(ctx);
          manager.projectiles.splice(i, 1);
          continue;
        }

        let hitHandled = false;

        // Bounds, wall collision, or max distance
        const outOfMaxDist = typeof p.customUpdate !== 'function' && p.traveled >= (p.maxDist || 320);
        const outOfArena =
          !p.ignoreBounds &&
          (p.wx < bounds.minX - 10 ||
            p.wx > bounds.maxX + 10 ||
            p.wz < bounds.minZ - 8 ||
            p.wz > bounds.maxZ + 8);
        const blockedByWall =
          !p.ignoreWalls && typeof isWallBlocked === 'function' && isWallBlocked(p.wx, p.wz, 4);

        if (outOfMaxDist || outOfArena || blockedByWall) {
          p.onHit?.(null, ctx);
          manager.projectiles.splice(i, 1);
          continue;
        }

        // Pillar collisions
        if (!p.ignoreWalls) {
          for (let pi = 0; pi < pillars.length; pi++) {
            const pil = pillars[pi];
            if (Math.hypot(p.wx - pil.wx, p.wz - pil.wz) <= pil.radius + (p.radius || 6) * 0.45) {
              p.onHit?.(null, ctx);
              manager.projectiles.splice(i, 1);
              hitHandled = true;
              break;
            }
          }
        }
        if (hitHandled) continue;

        // Entity, destructible & Mimic chest collisions
        if (p.owner === 'player') {
          if (p.pierce && !p.hitIds) p.hitIds = new Set();
          for (let mi = 0; mi < manager.monsters.length; mi++) {
            const m = manager.monsters[mi];
            if (!m || m.hp <= 0) continue;
            if (p.hitCooldowns instanceof Map) {
              if (p.hitCooldowns.has(m.id)) continue;
            } else if (p.hitIds && p.hitIds.has(m.id)) {
              continue;
            }
            if (
              Math.abs(m.wx - p.wx) <= (m.radius || 10) + (p.radius || 8) &&
              Math.abs(m.wz - p.wz) <= 18
            ) {
              if (p.hitCooldowns instanceof Map) {
                p.hitCooldowns.set(m.id, p.hitInterval || 0.55);
              } else if (p.hitIds) {
                p.hitIds.add(m.id);
              }
              p.onHit?.(m, ctx);
              if (!p.pierce) {
                manager.projectiles.splice(i, 1);
                hitHandled = true;
                break;
              }
            }
          }
          if (!hitHandled) {
            for (let di = 0; di < manager.destructibles.length; di++) {
              const d = manager.destructibles[di];
              if (!d || d.hp <= 0) continue;
              const did = d.id || `dest_${di}`;
              if (p.hitCooldowns instanceof Map && p.hitCooldowns.has(did)) continue;
              if (p.hitIds && p.hitIds.has(did)) continue;
              if (
                Math.abs(d.wx - p.wx) <= (d.radius || 14) + (p.radius || 8) &&
                Math.abs(d.wz - p.wz) <= 16
              ) {
                if (p.hitCooldowns instanceof Map) p.hitCooldowns.set(did, p.hitInterval || 0.55);
                else if (p.hitIds) p.hitIds.add(did);
                p.onHit?.(d, ctx);
                if (!p.pierce) {
                  manager.projectiles.splice(i, 1);
                  hitHandled = true;
                  break;
                }
              }
            }
          }
          if (!hitHandled && Array.isArray(scene?.chests)) {
            for (let ci = 0; ci < scene.chests.length; ci++) {
              const ch = scene.chests[ci];
              if (!ch || ch.opened || ch.kind !== 'mimic') continue;
              const chId = ch.id || `chest_${ci}`;
              if (p.hitCooldowns instanceof Map && p.hitCooldowns.has(chId)) continue;
              if (p.hitIds && p.hitIds.has(chId)) continue;
              if (
                Math.abs(ch.wx - p.wx) <= (ch.radius || 14) + (p.radius || 8) &&
                Math.abs(ch.wz - p.wz) <= 16
              ) {
                if (p.hitCooldowns instanceof Map) p.hitCooldowns.set(chId, p.hitInterval || 0.55);
                else if (p.hitIds) p.hitIds.add(chId);
                p.onHit?.(ch, ctx);
                if (!p.pierce) {
                  manager.projectiles.splice(i, 1);
                  hitHandled = true;
                  break;
                }
              }
            }
          }
        } else if (p.owner === 'enemy' && player && player.hp > 0) {
          if (
            Math.abs(player.wx - p.wx) <= (player.radius || 10) + (p.radius || 8) + (player.defending ? 10 : 0) &&
            Math.abs(player.wz - p.wz) <= 18 &&
            (player.wy || 0) < 24
          ) {
            if (player.invulnTimer > 0 && !player.defending) {
              continue;
            }
            const res = resolveIncomingProjectileOnPlayer(p, player, ctx);
            if (res.reflected) {
              continue;
            }
            spawnWorldFx(ctx, smallExplosionMod, p.wx, p.wz, 0, {
              size: 0.45,
              palette: p.palette || PAL.fire,
            });
            manager.projectiles.splice(i, 1);
          }
        }
      }

      // Advance each monster
      for (let i = manager.monsters.length - 1; i >= 0; i--) {
        const m = manager.monsters[i];
        m.animClock = (m.animClock || 0) + dt;
        if (m.lastHitAge !== undefined) m.lastHitAge += dt;
        if (m.hurtTimer > 0) m.hurtTimer = Math.max(0, m.hurtTimer - dt);
        if (m.flashTimer > 0) m.flashTimer = Math.max(0, m.flashTimer - dt);
        if (m.skinTimer > 0) m.skinTimer = Math.max(0, m.skinTimer - dt);
        if (m.aiCooldown > 0) m.aiCooldown = Math.max(0, m.aiCooldown - dt);

        // Posture stagger & recovery
        if (m.staggeredTimer > 0) {
          m.staggeredTimer = Math.max(0, m.staggeredTimer - dt);
          m.telegraph = null;
          m.attackState = null;
          if (m.staggeredTimer === 0) {
            m.posture = 0;
          }
        } else if (m.maxPosture > 0 && m.posture > 0) {
          m.postureDecayDelay = Math.max(0, (m.postureDecayDelay || 0) - dt);
          if (m.postureDecayDelay <= 0) {
            m.posture = Math.max(0, m.posture - 8 * dt);
          }
        }

        // Boss Phase 2 Enrage at < 50% HP
        if (m.isBoss && !m.enraged && m.hp > 0 && m.hp <= m.maxHp * 0.5) {
          m.enraged = true;
          m.speed = Math.round(m.speed * 1.24);
          m.aiCooldown = Math.min(m.aiCooldown, 0.3);
          spawnWorldFx(ctx, smallExplosionMod, m.wx, m.wz, 0, {
            size: 0.9,
            palette: PAL.blood,
          });
          if (!m.fxList.some((e) => e.tag === 'boss-enraged-cursed')) {
            const bossActor = buildActorFromPose(m.pose || computeEnemyIdlePose(m.kind, 0, m.face), m.paletteMap);
            const curseFx = createFx(cursedMod, {
              x: 0,
              y: 0,
              actor: bossActor,
              palette: ['#12050a', '#2b0914', '#4d1120', '#7a192c', '#b82538', '#ef4646', '#ff9888', '#ffffff'],
              seed: mSeed(),
            });
            m.fxList.push({ fx: curseFx, tag: 'boss-enraged-cursed' });
          }
          spawnFloatingText(ctx, m.wx, m.wz, 36, 'ENRAGED!', true, PAL.blood);
          emitSfx(ctx, 'bossIntro', m.wx, 0);
          ctx?.addShake?.(4.2, 0.3);
          ctx?.showBanner?.(`${m.name.toUpperCase()} ENRAGED!`, 1400);
        }

        if ((m.graspingSlowTimer || 0) > 0) {
          m.graspingSlowTimer = Math.max(0, m.graspingSlowTimer - dt);
        }

        // Update statuses
        updateMonsterStatuses(m, dt, player && ctx?.player !== player ? { ...ctx, player } : ctx);

        // Update attached FX
        for (let k = m.fxList.length - 1; k >= 0; k--) {
          const entry = m.fxList[k];
          entry.fx.update(dt);
          if (entry.fx.done?.()) m.fxList.splice(k, 1);
        }

        // Death handling + Pickup Loot Drops + World/Dungeon Progression
        if (m.kind !== 'dummy' && m.hp <= 0) {
          manager.kills += 1;
          if (player) player.kills = (player.kills || 0) + 1;

          // Necromancer Curse Contagion on death
          if (m.statusesMap?.cursed) {
            const cRadius = 88;
            const spreadBlight = Math.max(1, Math.ceil((m.statusesMap.blighted?.stacks || 1) * 0.5));
            const spreadPoison = m.statusesMap.poisoned ? Math.max(1, Math.ceil((m.statusesMap.poisoned.stacks || 1) * 0.5)) : 0;
            spawnWorldFx(ctx, darkExplosionMod, m.wx, m.wz, 0, {
              budget: true,
              size: 0.78,
              palette: ['#090412', '#26104a', '#522296', '#8d48e6', '#b678ff', '#6ae696', '#e8ffef'],
            });
            spawnFloatingText(ctx, m.wx, m.wz, 32, 'CONTAGION!', true, '#b678ff');
            const spreadCtx = player ? { ...ctx, player } : ctx;
            for (const other of manager.monsters) {
              if (!other || other.id === m.id || other.hp <= 0) continue;
              const dSpread = Math.hypot(other.wx - m.wx, (other.wz - m.wz) / zScale);
              if (dSpread <= cRadius + (other.radius || 10)) {
                applyDamageToMonster(
                  other,
                  14,
                  {
                    player,
                    fromWx: m.wx,
                    fromWz: m.wz,
                    knockback: 45,
                    critChance: 0.1,
                    isAoe: true,
                    isSpell: true,
                    noProc: true,
                    palette: VOID_PAL,
                  },
                  spreadCtx
                );
                if (other.hp > 0) {
                  if (!other.statusesMap) other.statusesMap = {};
                  other.statusesMap.cursed = other.statusesMap.cursed || { timer: 4.0, fx: null };
                  other.statusesMap.cursed.timer = Math.max(other.statusesMap.cursed.timer, 4.0);
                  other.statusesMap.blighted = other.statusesMap.blighted || { timer: 3.5, tickTimer: 0.45, stacks: spreadBlight, fx: null };
                  other.statusesMap.blighted.stacks = Math.min(4, Math.max(other.statusesMap.blighted.stacks || 1, spreadBlight));
                  other.statusesMap.blighted.timer = Math.max(other.statusesMap.blighted.timer, 3.5);
                  if (spreadPoison > 0) {
                    other.statusesMap.poisoned = other.statusesMap.poisoned || { timer: 3.5, tickTimer: 0.5, stacks: spreadPoison, fx: null };
                    other.statusesMap.poisoned.stacks = Math.min(3, Math.max(other.statusesMap.poisoned.stacks || 1, spreadPoison));
                    other.statusesMap.poisoned.timer = Math.max(other.statusesMap.poisoned.timer, 3.5);
                  }
                }
              }
            }
          }

          // Volatile Elite death explosion
          if (
            m.isElite &&
            (m.affix === 'volatile' || (Array.isArray(m.affixes) && m.affixes.includes('volatile')))
          ) {
            spawnWorldFx(ctx, smallExplosionMod, m.wx, m.wz, 0, { size: 1.05, palette: PAL.fire });
            emitSfx(ctx, 'explosion', m.wx, 0);
            ctx?.addShake?.(3.2, 0.22);
            if (player && player.hp > 0) {
              const dExp = Math.hypot(player.wx - m.wx, (player.wz - m.wz) / zScale);
              if (dExp <= 68 && (player.wy || 0) < 28) {
                player.takeDamage(Math.round(22 * (m.damageMult || 1)), m.wx, m.wz, ctx, m);
              }
            }
          }

          if (m.isBoss) {
            spawnWorldFx(ctx, chestOpenMod, m.wx, m.wz, 0, { palette: PAL.gold });
            spawnWorldFx(ctx, darkExplosionMod, m.wx, m.wz, 0, {});
            for (let k = 0; k < 3; k++) {
              manager.spawnPickup('xp', m.wx + (k - 1) * 16, m.wz - 6, 26, ctx);
              manager.spawnPickup('coin', m.wx + (k - 1) * 18, m.wz + 8, 28, ctx);
            }
            manager.spawnPickup('heart', m.wx - 12, m.wz, 36, ctx);
            manager.spawnPickup('mana', m.wx + 12, m.wz, 36, ctx);
            manager.spawnGearDrop(
              m.wx - 14,
              m.wz + 4,
              m.bossType === 'overlord' ? 'legendary' : 'epic+',
              ctx,
              player?.id
            );
            manager.spawnCoreDrop(m.wx + 14, m.wz + 4, 1, ctx);
            manager.spawnMaterialDrop(
              m.wx,
              m.wz + 12,
              resolveMonsterMaterialDrop(m, ctx, manager),
              m.bossType === 'overlord' ? 3 : 2,
              ctx
            );
            emitSfx(ctx, 'victory', m.wx, 0);
            ctx?.addHitstop?.(0.14, { major: true });
            ctx?.addShake?.(4.8, 0.36);

            advanceQuests(
              player,
              'kill',
              {
                kind: m.kind,
                name: m.name,
                bossType: m.bossType,
                isBoss: true,
                isOverworld: manager.mode === 'overworld',
                sceneId: scene?.id || manager.mode,
              },
              ctx
            );

            if (manager.mode === 'dungeon' && scene) {
              scene.bossDefeated = true;
              ctx?.sceneManager?.markDungeonCleared?.(scene.id, ctx);
              manager.portal = scene.exitPortal?.active ? scene.exitPortal : null;
              advanceQuests(
                player,
                'dungeon_clear',
                {
                  dungeonId: scene.id,
                  clearedDungeons: ctx?.sceneManager?.clearedDungeons,
                },
                ctx
              );
              ctx?.onDungeonCleared?.(scene.id, m);
            }
          } else if (m.isMimic) {
            spawnWorldFx(ctx, chestOpenMod, m.wx, m.wz, 0, { palette: PAL.gold });
            const loot = m.loot || { coins: 85, xp: 95, heart: true, mana: true };
            manager.spawnPickup('coin', m.wx - 10, m.wz, Math.round((loot.coins || 85) * 0.5), ctx);
            manager.spawnPickup('coin', m.wx + 10, m.wz, Math.round((loot.coins || 85) * 0.5), ctx);
            manager.spawnPickup('xp', m.wx, m.wz - 6, Math.round((loot.xp || 95) * 0.55), ctx);
            if (loot.heart) manager.spawnPickup('heart', m.wx - 12, m.wz + 8, 28, ctx);
            if (loot.mana) manager.spawnPickup('mana', m.wx + 12, m.wz + 8, 28, ctx);
            manager.spawnGearDrop(m.wx, m.wz + 10, 'rare+', ctx, player?.id);
            emitSfx(ctx, 'chestOpen', m.wx, 0);
          } else {
            if (m.kind === 'cultist' || m.kind === 'summoner') {
              spawnWorldFx(ctx, darkExplosionMod, m.wx, m.wz, 0, { budget: true });
            } else if (m.kind === 'slime') {
              spawnWorldFx(ctx, acidSplashMod, m.wx, m.wz, 0, {});
            } else {
              spawnWorldFx(ctx, poofMod, m.wx, m.wz, 0, {
                palette: PAL.shadow,
                stars: PAL.ember,
              });
            }
            const scale = m.damageMult || 1;
            const eliteBonus = m.isElite ? 1.85 : 1;
            // Summoned minions are endless, so they pay a sliver and never drop hearts or mana
            const summonedMult = m.isSummoned ? 0.15 : 1;
            // XP grows with the zone level (levelScale) on top of the monster's power, so higher bands pay more per clear
            const zoneXp = m.spawnSpec?.levelScale || 1;
            const xpVal = Math.round(
              (m.kind === 'skeleton' || m.kind === 'summoner' ? 18 : m.kind === 'cultist' ? 17 : 12) *
                scale *
                zoneXp *
                eliteBonus *
                summonedMult
            );
            const coinVal = Math.round(
              (m.kind === 'skeleton' || m.kind === 'summoner' ? 14 : 10) * scale * eliteBonus * summonedMult
            );
            manager.spawnPickup('xp', m.wx - 4, m.wz, xpVal, ctx);
            manager.spawnPickup('coin', m.wx + 4, m.wz + 2, coinVal, ctx);
            const dropRoll = m.isSummoned ? 1 : Math.random();
            if (dropRoll < 0.22) {
              manager.spawnPickup('heart', m.wx, m.wz - 4, 22, ctx);
            } else if (dropRoll < 0.44) {
              manager.spawnPickup('mana', m.wx, m.wz - 4, 22, ctx);
            }

            if (m.isElite) {
              manager.spawnGearDrop(m.wx - 8, m.wz + 4, 'rare+', ctx, player?.id);
              manager.spawnCoreDrop(m.wx + 8, m.wz + 4, 1, ctx);
              manager.spawnMaterialDrop(
                m.wx,
                m.wz - 6,
                resolveMonsterMaterialDrop(m, ctx, manager),
                Math.random() < 0.5 ? 2 : 1,
                ctx
              );
            } else if (!m.isSummoned) {
              if (Math.random() < 0.35) {
                manager.spawnMaterialDrop(
                  m.wx - 5,
                  m.wz + 6,
                  resolveMonsterMaterialDrop(m, ctx, manager),
                  1,
                  ctx
                );
              }
              if (Math.random() < 0.18 + manager.getTorment(ctx) * 0.06) {
                manager.spawnGearDrop(m.wx, m.wz + 5, null, ctx, player?.id);
              }
            }

            advanceQuests(
              player,
              'kill',
              {
                kind: m.kind,
                name: m.name,
                isBoss: false,
                isOverworld: manager.mode === 'overworld',
                sceneId: scene?.id || manager.mode,
              },
              ctx
            );

            if (manager.mode === 'overworld' && !m.isSummoned && !m.eventId && m.spawnId && scene?._campCooldowns instanceof Map) {
              const respawnSec = m.spawnSpec?.campRespawnSec > 0 ? m.spawnSpec.campRespawnSec : 38.0;
              scene._campCooldowns.set(m.spawnId, respawnSec);
            }
            if (manager.mode === 'dungeon' && m.isVanguard && scene) {
              scene._killedVanguardIds?.add?.(m.spawnId || m.id);
            }
          }
          manager.monsters.splice(i, 1);
          continue;
        }

        // Training Dummy update
        if (m.kind === 'dummy') {
          m.targetObj?.step(dt);
          m.outOfCombatTimer += dt;
          if (m.outOfCombatTimer >= 4.0 && m.hp < m.maxHp) {
            m.hp = Math.min(m.maxHp, m.hp + 45 * dt);
            if (m.hp >= m.maxHp) {
              m.showHpBar = false;
            }
          }
          const activeSkin = m.statusesMap?.frozen
            ? 'ice'
            : m.statusesMap?.burning
              ? 'char'
              : m.skinTimer > 0 && m.skin
                ? m.skin
                : null;
          m.skin = activeSkin;
          m.skinAlpha = activeSkin ? 0.65 : 0;
          if (m.targetObj) {
            m.targetObj.skin = activeSkin;
          }
          continue;
        }

        // Status control check
        const frozenSolid = Boolean(m.statusesMap?.frozen && m.statusesMap.frozen.solidTimer > 0);
        const chilledSlow = Boolean(m.statusesMap?.frozen && m.statusesMap.frozen.solidTimer <= 0);
        const stunned = Boolean(m.statusesMap?.stunned) || m.staggeredTimer > 0;

        if (frozenSolid || stunned) {
          m.telegraph = null;
          m.attackState = null;
        }

        // Knockback velocity integration
        if (Math.abs(m.vx) > 0.5 || Math.abs(m.vz) > 0.5) {
          m.wx += m.vx * dt;
          m.wz += m.vz * dt;
          const decay = Math.exp(-9 * dt);
          m.vx *= decay;
          m.vz *= decay;
        } else {
          m.vx = 0;
          m.vz = 0;
        }

        // AI & movement when not CC'd or hurt
        if (!frozenSolid && !stunned && m.hurtTimer <= 0) {
          let speedScale = chilledSlow ? 0.45 : 1.0;
          if (m.statusesMap?.cursed) speedScale *= 0.7;
          if ((m.graspingSlowTimer || 0) > 0) speedScale *= 0.6;
          updateMonsterAI(m, dt, speedScale, player, ctx, manager, zScale);
        }

        // Clamp inside active scene/arena
        const clamped = clampPosSafe(m.wx, m.wz, m.radius, ctx);
        m.wx = clamped.wx;
        m.wz = clamped.wz;

        // Visual skin / alpha
        if (frozenSolid) {
          m.alpha = m.statusesMap.frozen.solidTimer > 0.25 ? 0 : 1;
          m.skin = 'ice';
          m.skinAlpha = 0.7;
        } else {
          m.alpha = 1;
          if (m.flashTimer > 0) {
            m.skin = 'flash';
            m.skinAlpha = 0.85;
          } else if (m.staggeredTimer > 0) {
            m.skin = Math.floor(m.animClock * 12) % 2 === 0 ? 'ice' : null;
            m.skinAlpha = 0.55;
          } else if (chilledSlow) {
            m.skin = 'ice';
            m.skinAlpha = 0.45;
          } else if (m.skinTimer > 0 && m.skin) {
            m.skinAlpha = 0.55;
          } else {
            m.skin = null;
            m.skinAlpha = 0;
          }
        }

        // Update humanoid poses & critter sprites
        if (
          m.kind === 'skeleton' ||
          m.kind === 'cultist' ||
          m.kind === 'archer' ||
          m.kind === 'summoner' ||
          m.kind === 'mimic' ||
          m.isBoss
        ) {
          const mYaw = snapYaw(Number.isFinite(m.yaw) ? m.yaw : m.face < 0 ? Math.PI : 0);
          m.yaw = mYaw;
          if (frozenSolid) {
            m.pose = { ...computeEnemyIdlePose(m.kind, 0, 1), crouch: 2, face: 1, yaw: mYaw };
          } else if (stunned) {
            const daze = Math.sin(m.animClock * 5) * 3;
            m.pose = { ...STAND, face: 1, yaw: mYaw, lean: daze, hx: daze * 0.4, crouch: 4, sa: -1.1 };
          } else if (m.hurtTimer > 0) {
            const hp = poseAt(HURT_POSE_TRACK, Math.min(0.35, 0.24 - m.hurtTimer));
            m.pose = { ...hp, weapon: undefined, x: 0, y: 0, face: 1, yaw: mYaw };
          } else if (m.attackState?.pose) {
            m.pose = { ...m.attackState.pose, face: 1, yaw: mYaw };
          } else if (m.moving) {
            m.walkClock = (m.walkClock || 0) + dt * (chilledSlow ? 0.5 : 1);
            m.pose = { ...computeEnemyWalkPose(m.kind, m.walkClock, 1), face: 1, yaw: mYaw };
          } else {
            m.pose = { ...computeEnemyIdlePose(m.kind, m.animClock, 1), face: 1, yaw: mYaw };
          }
        } else if (m.kind === 'skull' && m.bodyFx) {
          m.bodyFx.options.flip = m.face < 0;
        } else if (m.kind === 'ghost' && m.ghostPhasing) {
          m.alpha = 0.42;
        }
      }

      // Soft monster-monster separation
      for (let i = 0; i < manager.monsters.length; i++) {
        const a = manager.monsters[i];
        if (a.kind === 'dummy') continue;
        for (let j = i + 1; j < manager.monsters.length; j++) {
          const b = manager.monsters[j];
          if (b.kind === 'dummy') continue;
          const dx = b.wx - a.wx;
          const dz = (b.wz - a.wz) * (zScale >= 0.9 ? 1.0 : 1.4);
          const minDist = (a.radius || 10) + (b.radius || 10) + 4;
          const d2 = dx * dx + dz * dz;
          if (d2 > 0 && d2 < minDist * minDist) {
            const d = Math.sqrt(d2);
            const push = (minDist - d) * 0.5;
            const nx = dx / d;
            const nz = (b.wz - a.wz) / d;
            a.wx -= nx * push;
            a.wz -= nz * push * 0.5;
            b.wx += nx * push;
            b.wz += nz * push * 0.5;
          }
        }
      }

      // Dungeon Vanguard clear -> unlock Boss Gate (respecting pending delayed vanguard waves)
      if (manager.mode === 'dungeon' && scene && !scene.vanguardCleared) {
        const remainingVanguard = manager.monsters.some((m) => m.isVanguard && m.hp > 0);
        const pendingVanguardWave = manager.timedEvents.some((ev) => ev.isVanguardWave);
        if (!remainingVanguard && !pendingVanguardWave) {
          scene.vanguardCleared = true;
          if (!scene.gateUnlocked) {
            scene.openGate?.(ctx);
          }
        }
      }

      // Portal animation & entry check (Arena Boss Wave mode only; Dungeon uses [E]/sceneManager)
      if (manager.mode === 'arena' && manager.portal && manager.portal.active) {
        manager.portal.fx?.update?.(dt);
        if (player && player.hp > 0) {
          const pd = Math.hypot(player.wx - manager.portal.wx, (player.wz - manager.portal.wz) / zScale);
          if (pd <= 36) {
            const nextBiomeId = manager.portal.nextBiomeId;
            const nextWave = manager.portal.nextWave;
            manager.portal = null;
            emitSfx(ctx, 'portal', player.wx, 0);
            if (ctx?.onEnterPortal) {
              ctx.onEnterPortal(nextBiomeId, nextWave);
            } else {
              ctx?.arena?.setBiome?.(nextBiomeId);
              manager.spawnWave(nextWave, ctx, player);
            }
            return;
          }
        }
      }

      // Boss Rush Gauntlet Progression (1 Warden -> 2 Arch-Lich -> 3 Tempest Overlord)
      if (manager.mode === 'boss_rush') {
        if (!manager.bossRushDone) {
          manager.bossRushElapsed += dt;
        }
        const aliveBosses = manager.monsters.filter((m) => m.kind !== 'dummy' && m.hp > 0).length;
        if (aliveBosses === 0 && !manager.bossRushDone) {
          if (manager.waveClearTimer <= 0 && !manager.waveClearedNotified) {
            manager.waveClearTimer = 1.45;
            manager.waveClearedNotified = true;
            if (manager.bossRushWave < 3) {
              ctx?.showBanner?.(`GAUNTLET STAGE ${manager.bossRushWave}/3 CLEARED!`, 1400);
            } else {
              manager.bossRushDone = true;
              if (scene) {
                scene.bossDefeated = true;
                if (scene.exitPortal) {
                  scene.exitPortal.active = true;
                  manager.portal = scene.exitPortal;
                }
              }
              if (player) {
                manager.spawnGearDrop(player.wx - 16, player.wz + 10, 'legendary', ctx, player.id);
                manager.spawnCoreDrop(player.wx + 16, player.wz + 10, 2, ctx);
              }
              emitSfx(ctx, 'victory', player?.wx ?? 560, 0);
              ctx?.showBanner?.(
                `BOSS RUSH CONQUERED IN ${manager.bossRushElapsed.toFixed(1)}S!`,
                2800
              );
              ctx?.onBossRushCleared?.(manager.bossRushElapsed);
            }
          } else if (manager.bossRushWave < 3) {
            manager.waveClearTimer -= dt;
            if (manager.waveClearTimer <= 0) {
              if (player && player.hp > 0) {
                player.hp = Math.min(player.maxHp, Math.round(player.hp + player.maxHp * 0.35));
                player.resource = Math.min(
                  player.maxResource,
                  Math.round(player.resource + player.maxResource * 0.5)
                );
              }
              manager.startBossRushWave(manager.bossRushWave + 1, ctx, player);
            }
          }
        }
        return;
      }

      // Wave clear / Portal / Draft callback handling (Arena mode only)
      if (manager.mode === 'arena') {
        const aliveHostiles = manager.monsters.filter((m) => m.kind !== 'dummy' && m.hp > 0).length;
        if (aliveHostiles === 0) {
          const wasBossWave = manager.wave % 3 === 0;
          if (manager.waveClearTimer <= 0 && !manager.waveClearedNotified) {
            manager.waveClearTimer = 1.65;
            ctx?.showBanner?.(`WAVE ${manager.wave} CLEARED!`, 1400);
          } else if (manager.waveClearTimer > 0) {
            manager.waveClearTimer -= dt;
            if (!manager.waveClearedNotified && manager.waveClearTimer <= 0.9) {
              manager.waveClearedNotified = true;
              if (wasBossWave && !manager.portal) {
                const nextWave = manager.wave + 1;
                const nextBiomeId = getBiomeForWave(nextWave);
                manager.portal = {
                  active: true,
                  wx: 1260,
                  wz: 220,
                  nextBiomeId,
                  nextWave,
                  fx: createFx(portalMod, {
                    x: 0,
                    y: 0,
                    palette: PAL.arcane,
                    width: 17,
                    height: 29,
                    seed: mSeed(),
                  }),
                };
                emitSfx(ctx, 'portal', 1260, 0);
                ctx?.showBanner?.(
                  `PORTAL TO ${(BIOMES[nextBiomeId]?.name || nextBiomeId).toUpperCase()}`,
                  2200
                );
              }
              ctx?.onWaveCleared?.(manager.wave, wasBossWave);
            }
            if (!wasBossWave && manager.waveClearTimer <= 0) {
              manager.spawnWave(manager.wave + 1, ctx, player);
              emitSfx(ctx, 'wave', player?.wx ?? 640, 0);
              ctx?.showBanner?.(`WAVE ${manager.wave}`, 1600);
            }
          }
        }
      }
    },
  };

  return manager;
}

function updateMonsterStatuses(m, dt, ctx) {
  const map = m.statusesMap;
  if (!map) return;
  const curseMult = map.cursed ? 1.35 : 1.0;

  if (map.burning) {
    const b = map.burning;
    b.timer -= dt;
    b.tickTimer -= dt;
    if (b.tickTimer <= 0 && m.hp > 0) {
      b.tickTimer = 0.6;
      applyDamageToMonster(
        m,
        Math.round(6 * curseMult),
        {
          knockback: 0,
          isDot: true,
          skin: 'char',
          palette: PAL.fire,
          silent: true,
          isSpell: true,
        },
        ctx
      );
    }
    if (b.timer <= 0) {
      b.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-burning');
      delete map.burning;
    }
  }

  if (map.frozen) {
    const f = map.frozen;
    f.timer -= dt;
    if (f.solidTimer > 0) {
      f.solidTimer = Math.max(0, f.solidTimer - dt);
    }
    if (f.timer <= 0) {
      f.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-frozen');
      delete map.frozen;
    }
  }

  if (map.stunned) {
    const s = map.stunned;
    s.timer -= dt;
    if (s.timer <= 0) {
      s.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-stunned');
      delete map.stunned;
    }
  }

  if (map.bleeding) {
    const bl = map.bleeding;
    bl.timer -= dt;
    bl.tickTimer -= dt;
    if (bl.tickTimer <= 0 && m.hp > 0) {
      bl.tickTimer = 0.5;
      const tickDmg = Math.max(4, Math.round(4 * (bl.stacks || 1) * curseMult));
      applyDamageToMonster(
        m,
        tickDmg,
        {
          knockback: 0,
          isDot: true,
          skin: 'flash',
          palette: PAL.blood,
          silent: true,
        },
        ctx
      );
    }
    if (bl.timer <= 0) {
      bl.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-bleeding');
      delete map.bleeding;
    }
  }

  if (map.poisoned) {
    const ps = map.poisoned;
    ps.timer -= dt;
    ps.tickTimer -= dt;
    if (ps.tickTimer <= 0 && m.hp > 0) {
      ps.tickTimer = 0.55;
      const tickDmg = Math.max(5, Math.round(5 * (ps.stacks || 1) * curseMult));
      applyDamageToMonster(
        m,
        tickDmg,
        {
          knockback: 0,
          isDot: true,
          skin: 'poison',
          palette: PAL.poison,
          silent: true,
          isSpell: true,
        },
        ctx
      );
    }
    if (ps.timer <= 0) {
      ps.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-poisoned');
      delete map.poisoned;
    }
  }

  if (map.blighted) {
    const blg = map.blighted;
    blg.timer -= dt;
    blg.tickTimer -= dt;
    if (blg.tickTimer <= 0 && m.hp > 0) {
      blg.tickTimer = 0.5;
      const tickDmg = Math.max(5, Math.round(5 * (blg.stacks || 1) * curseMult));
      applyDamageToMonster(
        m,
        tickDmg,
        {
          knockback: 0,
          isDot: true,
          skin: 'char',
          palette: VOID_PAL,
          silent: true,
          isSpell: true,
        },
        ctx
      );
    }
    if (blg.timer <= 0) {
      blg.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-blighted');
      delete map.blighted;
    }
  }

  if (map.cursed) {
    const cu = map.cursed;
    cu.timer -= dt;
    if (cu.timer <= 0) {
      cu.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-cursed');
      delete map.cursed;
    }
  }

  if (map.searing) {
    const se = map.searing;
    se.timer -= dt;
    if (se.timer <= 0) {
      se.fx?.stop?.();
      m.fxList = m.fxList.filter((e) => e.tag !== 'status-searing');
      delete map.searing;
    }
  }
}

function findChaseTarget(m, player, manager, fallbackWx, fallbackWz) {
  if (manager.mode === 'dungeon' && manager.activeScene?.gateUnlocked) {
    const door = manager.activeScene.doors?.[0];
    if (door && door.open) {
      const gateTop = door.colliderRect ? door.colliderRect.z0 : door.wz - 64;
      const gateBot = door.colliderRect ? door.colliderRect.z1 : door.wz;
      const gateMidZ = (gateTop + gateBot) * 0.5;
      const bossSide = m.wz < gateMidZ ? -1 : 1;
      const playerSide = player.wz < gateMidZ ? -1 : 1;
      if (bossSide !== playerSide) {
        const alignThresh = 22;
        if (Math.abs(m.wx - door.wx) > alignThresh) {
          const safeSideZ =
            bossSide > 0
              ? Math.max(m.wz, gateBot + (m.radius || 13) + 6)
              : Math.min(m.wz, gateTop - (m.radius || 13) - 6);
          return { wx: door.wx, wz: safeSideZ, throughDoor: true };
        }
        const throughZ = playerSide > 0 ? gateBot + 28 : gateTop - 28;
        return { wx: door.wx, wz: throughZ, throughDoor: true };
      }
    }
  }
  return { wx: fallbackWx, wz: fallbackWz, throughDoor: false };
}

function stepChaseWithSlide(m, targetWx, targetWz, speedX, speedZ, dt, ctx) {
  const startX = m.wx;
  const startZ = m.wz;
  const dx = targetWx - startX;
  const dz = targetWz - startZ;
  const dist = Math.hypot(dx, dz);
  if (dist <= 6) return false;

  const rad = m.radius || 11;
  const vx = (dx / dist) * speedX * dt;
  const vz = (dz / dist) * speedZ * dt;
  const want = Math.hypot(vx, vz);

  const direct = clampPosSafe(startX + vx, startZ + vz, rad, ctx);
  const directMove = Math.hypot(direct.wx - startX, direct.wz - startZ);

  if (directMove >= want * 0.55) {
    m.wx = direct.wx;
    m.wz = direct.wz;
    m._slideDirX = 0;
    m._slideDirZ = 0;
    return true;
  }

  const sideX = m._slideDirX || (dx >= 0 ? 1 : -1);
  const sideZ = m._slideDirZ || (dz >= 0 ? 1 : -1);
  const candidates = [
    { wx: startX + Math.sign(dx || sideX) * speedX * dt, wz: startZ },
    { wx: startX, wz: startZ + Math.sign(dz || sideZ) * speedZ * dt },
    { wx: startX + sideX * speedX * dt, wz: startZ },
    { wx: startX - sideX * speedX * dt, wz: startZ },
    { wx: startX, wz: startZ + sideZ * speedZ * dt },
    { wx: startX, wz: startZ - sideZ * speedZ * dt },
  ];

  let best = direct;
  let bestScore =
    Math.hypot(direct.wx - targetWx, direct.wz - targetWz) + (directMove < want * 0.25 ? 250 : 0);

  for (const cand of candidates) {
    const res = clampPosSafe(cand.wx, cand.wz, rad, ctx);
    const mv = Math.hypot(res.wx - startX, res.wz - startZ);
    if (mv < want * 0.35) continue;
    const rem = Math.hypot(res.wx - targetWx, res.wz - targetWz);
    if (rem < bestScore) {
      bestScore = rem;
      best = res;
      if (Math.abs(res.wx - startX) > Math.abs(res.wz - startZ)) {
        m._slideDirX = res.wx >= startX ? 1 : -1;
      } else {
        m._slideDirZ = res.wz >= startZ ? 1 : -1;
      }
    }
  }

  m.wx = best.wx;
  m.wz = best.wz;
  return Math.hypot(best.wx - startX, best.wz - startZ) > 0.05;
}

function updateMonsterAI(m, dt, speedScale, player, ctx, manager, zScale = Z_SCALE) {
  const zMoveRatio = zScale >= 0.9 ? 1.0 : 0.78;

  // Handle Overworld Return-Home Leashing & Healing
  if (m.returningHome && m.homeWx !== undefined) {
    m.telegraph = null;
    m.attackState = null;
    m.moving = false;
    const hdx = m.homeWx - m.wx;
    const hdz = m.homeWz - m.wz;
    const distHome = Math.hypot(hdx, hdz / zScale);
    // a wall can still block the slide: after 2 s without getting closer it blinks home instead of
    // healing there forever (returnTimer counts the time since the last real progress)
    if (distHome < (m.returnBest ?? Infinity) - 1) {
      m.returnBest = distHome;
      m.returnTimer = 0;
    } else {
      m.returnTimer = (m.returnTimer || 0) + dt;
    }
    if (distHome > 20 && m.returnTimer > 2) {
      m.wx = m.homeWx;
      m.wz = m.homeWz;
      manager.worldFx.push({ wx: m.wx, wz: m.wz + 1, wy: 0, fx: createFx(poofMod, { x: 0, y: 0, palette: PAL.shadow, seed: mSeed() }) });
    } else if (distHome > 20) {
      steerMonsterYaw(m, hdx, hdz, dt, zScale, 12);
      const homeSpeed = m.speed * 1.35 * speedScale;
      m.moving = stepChaseWithSlide(m, m.homeWx, m.homeWz, homeSpeed, homeSpeed * zMoveRatio, dt, ctx);
      // no regen while the player is still hitting it
      if ((m.lastHitAge ?? 99) > 2) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.14 * dt);
      return;
    }
    m.returningHome = false;
    m.returnTimer = 0;
    m.returnBest = undefined;
    m.aggroed = false;
    m.hp = m.maxHp;
    m.posture = 0;
    m.lastHitAge = 99;
    return;
  }

  // Handle Aggro & Camp Patrol in Overworld/Dungeon
  if (manager.mode !== 'arena') {
    const scene = manager.activeScene;
    const homeDist =
      m.homeWx !== undefined ? Math.hypot(m.wx - m.homeWx, (m.wz - m.homeWz) / zScale) : 0;

    if (m.isBoss && manager.mode === 'dungeon' && scene && !scene.gateUnlocked && m.lastHitAge > 5) {
      m.moving = false;
      return;
    }

    const distToPlayer =
      player && player.hp > 0 ? Math.hypot(player.wx - m.wx, (player.wz - m.wz) / zScale) : Infinity;

    // Aggro activation
    if (!m.aggroed) {
      const triggeredByHit = m.lastHitAge < 3.0;
      const triggeredByProximity =
        player && player.hp > 0 && distToPlayer <= (m.aggroRadius || 155);
      if (triggeredByHit || triggeredByProximity) {
        m.aggroed = true;
        if (m.isBoss && !m._bossAnnounced) {
          m._bossAnnounced = true;
          manager.markTarget(m);
          emitSfx(ctx, 'bossIntro', m.wx, 0);
          ctx?.showBanner?.(`BOSS: ${m.name.toUpperCase()}`, 2000);
        }
        // Alert camp allies nearby
        if (m.campId) {
          for (const ally of manager.monsters) {
            if (!ally || ally.id === m.id || ally.aggroed || ally.returningHome) continue;
            if (ally.campId === m.campId && Math.hypot(ally.wx - m.wx, ally.wz - m.wz) <= 135) {
              ally.aggroed = true;
            }
          }
        }
      } else if (m.homeWx !== undefined && !m.isBoss) {
        // Gentle camp patrol around (homeWx, homeWz)
        m.moving = false;
        if (!m.patrolTarget) {
          m.patrolWait = (m.patrolWait || 0) - dt;
          if (m.patrolWait <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 18 + Math.random() * 24;
            m.patrolTarget = clampPosSafe(
              m.homeWx + Math.cos(ang) * rad,
              m.homeWz + Math.sin(ang) * rad * 0.85,
              m.radius || 10,
              ctx
            );
            m.patrolWait = 1.4 + Math.random() * 1.8;
          }
        } else {
          const pdx = m.patrolTarget.wx - m.wx;
          const pdz = m.patrolTarget.wz - m.wz;
          const pd = Math.hypot(pdx, pdz);
          if (pd <= 6) {
            m.patrolTarget = null;
          } else {
            steerMonsterYaw(m, pdx, pdz, dt, zScale, 10);
            m.wx += (pdx / pd) * m.speed * 0.42 * speedScale * dt;
            m.wz += (pdz / pd) * m.speed * 0.42 * speedScale * dt;
            m.moving = true;
          }
        }
        return;
      } else {
        m.moving = false;
        return;
      }
    }

    // Overworld Leash Disengage
    if (manager.mode === 'overworld' && m.leashRadius > 0 && homeDist > m.leashRadius) {
      m.aggroed = false;
      m.returningHome = true;
      m.telegraph = null;
      m.attackState = null;
      return;
    }

    if (!player || player.hp <= 0) {
      if (m.homeWx !== undefined && !m.isBoss) {
        m.aggroed = false;
        m.returningHome = true;
        m.telegraph = null;
        m.attackState = null;
      }
      return;
    }
  } else if (!player || player.hp <= 0) {
    return;
  }

  const dx = player.wx - m.wx;
  const dz = player.wz - m.wz;
  m.moving = false;

  if (m.attackState) {
    const st = m.attackState;
    st.elapsed += dt;

    if (st.phase === 'telegraph') {
      const progress = clamp(st.elapsed / st.duration, 0, 1);
      if (m.telegraph) m.telegraph.progress = progress;
      if (Number.isFinite(st.yawAngle)) {
        steerMonsterYawToAngle(m, st.yawAngle, dt, 14);
      } else {
        steerMonsterYaw(m, dx, dz, dt, zScale, 9);
      }

      if (m.kind === 'skeleton' || m.kind === 'warden' || m.kind === 'overlord' || m.kind === 'mimic') {
        const raise = Math.min(1, progress * 1.4);
        m.attackState.pose = {
          ...READY,
          face: 1,
          yaw: m.yaw,
          crouch: 2 + raise * 2,
          lean: -3 * raise,
          fx: 10 - raise * 9,
          fy: -21 - raise * 20,
          bx: 9 - raise * 3,
          by: -22 - raise * 8,
          ffx: 8,
          ffy: -4,
          fbx: -8,
          fby: -4,
          sa: -0.8 - raise * 1.65,
        };
      } else if (m.kind === 'cultist' || m.kind === 'summoner' || m.kind === 'lich') {
        const up = Math.sin(progress * Math.PI * 0.5);
        m.attackState.pose = {
          ...READY,
          face: 1,
          yaw: m.yaw,
          crouch: 3,
          lean: -2 * up,
          fx: 9 - up * 3,
          fy: -22 - up * 17,
          bx: 5,
          by: -20 - up * 8,
          sa: -1.35 - up * 0.4,
        };
      } else if (m.kind === 'archer') {
        m.attackState.pose = {
          ...READY,
          face: 1,
          yaw: m.yaw,
          crouch: 3,
          lean: -1.5,
          fx: 12,
          fy: -23,
          bx: 3 - progress * 6,
          by: -23,
          sa: -1.1,
        };
      }

      if (st.elapsed >= st.duration) {
        m.telegraph = null;
        if (m.kind === 'skull' || m.kind === 'ghost') {
          st.phase = 'dash';
          st.elapsed = 0;
          st.duration = m.kind === 'ghost' ? 0.32 : 0.28;
          st.hitPlayer = false;
          if (m.kind === 'ghost') {
            m.ghostPhasing = true;
            emitSfx(ctx, 'ghost', m.wx, 0);
          }
        } else if (m.kind === 'skeleton' || m.kind === 'mimic') {
          executeSkeletonCleave(m, st, player, ctx);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = m.kind === 'mimic' ? 0.52 : 0.62;
        } else if (m.kind === 'cultist') {
          executeCultistSpell(m, st, player, ctx, manager, zScale);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = 0.66;
        } else if (m.kind === 'archer') {
          executeArcherShot(m, st, player, ctx, manager, zScale);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = 0.58;
        } else if (m.kind === 'summoner') {
          executeSummonerSpell(m, st, player, ctx, manager, zScale);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = 0.76;
        } else if (m.kind === 'slime') {
          executeSlimeSplat(m, st, player, ctx, zScale);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = 0.62;
        } else if (m.isBoss) {
          executeBossPattern(m, st, player, ctx, manager, zScale);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = m.enraged ? 0.55 : 0.74;
        }
      }
      return;
    }

    if (st.phase === 'dash') {
      const lungeSpeed = (m.kind === 'ghost' ? 225 : 200) * speedScale;
      if (m.kind === 'ghost' && Number.isFinite(st.dirX) && Number.isFinite(st.dirZ)) {
        m.wx += st.dirX * lungeSpeed * dt;
        m.wz += st.dirZ * lungeSpeed * 0.72 * dt;
      } else {
        m.wx += st.dir * lungeSpeed * dt;
      }
      if (!st.hitPlayer && player.hp > 0) {
        if (
          Math.abs(player.wx - m.wx) <= 22 &&
          Math.abs(player.wz - m.wz) <= 18 &&
          (player.wy || 0) < 28
        ) {
          st.hitPlayer = true;
          const dmg = Math.round((m.kind === 'ghost' ? 16 : 14) * (m.damageMult || 1));
          dealMonsterDamage(m, dmg, m.wx, m.wz, ctx, player);
        }
      }
      if (st.elapsed >= st.duration) {
        m.ghostPhasing = false;
        m.attackState = null;
        m.aiCooldown = monsterHasAffix(m, 'swift') ? 1.1 : 1.55;
      }
      return;
    }

    if (st.phase === 'recover') {
      if (m.kind === 'skeleton' || m.kind === 'warden' || m.kind === 'overlord' || m.kind === 'mimic') {
        m.attackState.pose = {
          ...READY,
          face: 1,
          yaw: m.yaw,
          crouch: 6,
          lean: 5,
          fx: 17,
          fy: -19,
          bx: -6,
          by: -22,
          ffx: 10,
          ffy: -4,
          fbx: -9,
          fby: -4,
          sa: 0.65,
        };
      } else {
        m.attackState.pose = {
          ...READY,
          face: 1,
          yaw: m.yaw,
          crouch: 4,
          lean: 4,
          fx: 17,
          fy: -22,
          bx: -4,
          by: -20,
          sa: -0.45,
        };
      }
      if (st.elapsed >= st.duration) {
        m.attackState = null;
        const swiftFactor = monsterHasAffix(m, 'swift') ? 0.75 : 1;
        if (m.isBoss) {
          m.aiCooldown = m.enraged ? 1.05 : 1.55;
        } else {
          const baseCd =
            m.kind === 'cultist' || m.kind === 'summoner'
              ? 2.0
              : m.kind === 'archer'
                ? 1.75
                : m.kind === 'mimic'
                  ? 1.2
                  : 1.48;
          m.aiCooldown = Number((baseCd * swiftFactor).toFixed(2));
        }
      }
      return;
    }
  }

  steerMonsterYaw(m, dx, dz, dt, zScale, 12);

  if (m.kind === 'skull') {
    const chase = findChaseTarget(m, player, manager, player.wx - m.face * 56, player.wz);
    if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 8) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }
    if (!chase.throughDoor && m.aiCooldown <= 0 && Math.abs(dx) <= 86 && Math.abs(dz) <= 22) {
      const dir = dx >= 0 ? 1 : -1;
      m.face = dir;
      m.attackState = { phase: 'telegraph', elapsed: 0, duration: 0.82, dir };
      m.telegraph = {
        kind: 'line',
        wx: m.wx,
        wz: m.wz,
        length: 76,
        width: 22,
        dir,
        progress: 0,
      };
    }
    return;
  }

  if (m.kind === 'ghost') {
    const chase = findChaseTarget(m, player, manager, player.wx - m.face * 64, player.wz);
    if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 10) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }
    const dist = Math.hypot(dx, dz / zScale);
    if (!chase.throughDoor && m.aiCooldown <= 0 && dist <= 102) {
      const len = Math.hypot(dx, dz) || 1;
      m.attackState = {
        phase: 'telegraph',
        elapsed: 0,
        duration: 0.78,
        dir: dx >= 0 ? 1 : -1,
        dirX: dx / len,
        dirZ: dz / len,
      };
      m.telegraph = {
        kind: 'line',
        wx: m.wx,
        wz: m.wz,
        toWx: player.wx,
        toWz: player.wz,
        width: 18,
        progress: 0,
        color: '#a3b8e2',
      };
    }
    return;
  }

  if (m.kind === 'slime') {
    const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
    if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 14) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }
    if (!chase.throughDoor && m.aiCooldown <= 0 && Math.abs(dx) <= 62 && Math.abs(dz) <= 30) {
      const spot = clampPosSafe(player.wx, player.wz, 10, ctx);
      m.attackState = {
        phase: 'telegraph',
        elapsed: 0,
        duration: 0.84,
        targetWx: spot.wx,
        targetWz: spot.wz,
        radius: 42,
      };
      m.telegraph = {
        kind: 'circle',
        wx: spot.wx,
        wz: spot.wz,
        radius: 42,
        progress: 0,
        color: '#6aae1c',
      };
    }
    return;
  }

  if (m.kind === 'skeleton' || m.kind === 'mimic') {
    const chase = findChaseTarget(m, player, manager, player.wx - m.face * 36, player.wz);
    if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 7) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }
    if (!chase.throughDoor && m.aiCooldown <= 0 && Math.abs(dx) <= 52 && Math.abs(dz) <= 24) {
      const dir = dx >= 0 ? 1 : -1;
      const yawAngle = steerMonsterYaw(m, dx, dz, 1, zScale, 99);
      const coneAngle = Math.atan2(dz, dx);
      m.attackState = {
        phase: 'telegraph',
        elapsed: 0,
        duration: m.kind === 'mimic' ? 0.78 : 0.92,
        dir,
        angle: coneAngle,
        yawAngle,
      };
      m.telegraph = {
        kind: 'cone',
        wx: m.wx,
        wz: m.wz,
        radius: 56,
        halfAngle: 0.68,
        angle: coneAngle,
        progress: 0,
      };
    }
    return;
  }

  if (m.kind === 'archer') {
    const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
    if (chase.throughDoor) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
      return;
    }

    const absDx = Math.abs(dx);
    const desiredDist = 178;
    let moveX = 0;
    let moveZ = 0;
    if (absDx < 88) moveX = -m.face;
    else if (absDx > 235) moveX = m.face;
    else if (Math.abs(absDx - desiredDist) > 20) moveX = absDx < desiredDist ? -m.face * 0.5 : m.face * 0.55;
    if (Math.abs(dz) > 26) moveZ = Math.sign(dz) * 0.75;
    const mag = Math.hypot(moveX, moveZ);
    if (mag > 0.1) {
      m.moving = stepChaseWithSlide(
        m,
        m.wx + (moveX / mag) * 42,
        m.wz + (moveZ / mag) * 42,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }

    if (m.aiCooldown <= 0 && absDx <= 300 && Math.abs(dz) <= 125) {
      m.attackState = {
        phase: 'telegraph',
        elapsed: 0,
        duration: 0.82,
        targetWx: player.wx,
        targetWz: player.wz,
      };
      m.telegraph = {
        kind: 'line',
        wx: m.wx,
        wz: m.wz,
        toWx: player.wx,
        toWz: player.wz,
        width: 10,
        progress: 0,
        color: '#a3e635',
      };
    }
    return;
  }

  if (m.kind === 'summoner') {
    const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
    if (chase.throughDoor) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
      return;
    }

    const absDx = Math.abs(dx);
    const desiredDist = 165;
    let moveX = 0;
    let moveZ = 0;
    if (absDx < 85) moveX = -m.face;
    else if (absDx > 220) moveX = m.face;
    if (Math.abs(dz) > 26) moveZ = Math.sign(dz) * 0.7;
    const mag = Math.hypot(moveX, moveZ);
    if (mag > 0.1) {
      m.moving = stepChaseWithSlide(
        m,
        m.wx + (moveX / mag) * 38,
        m.wz + (moveZ / mag) * 38,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }

    if (m.aiCooldown <= 0 && absDx <= 290 && Math.abs(dz) <= 115) {
      const aliveMinions = manager.monsters.filter((x) => x && x.hp > 0 && x.summonOwnerId === m.id).length;
      // At most 6 summons per summoner life, so it cannot feed an endless minion farm
      if (aliveMinions < 2 && (m.summonsLeft ?? 6) > 0) {
        const spot = clampPosSafe(m.wx + m.face * 44, m.wz + (Math.random() < 0.5 ? -18 : 18), 12, ctx);
        m.attackState = {
          phase: 'telegraph',
          spell: 'summon',
          elapsed: 0,
          duration: 0.96,
          targetWx: spot.wx,
          targetWz: spot.wz,
        };
        m.telegraph = {
          kind: 'circle',
          wx: spot.wx,
          wz: spot.wz,
          radius: 32,
          progress: 0,
          color: '#c084fc',
        };
      } else {
        m.attackState = {
          phase: 'telegraph',
          spell: 'void-bolt',
          elapsed: 0,
          duration: 0.82,
          targetWx: player.wx,
          targetWz: player.wz,
        };
        m.telegraph = {
          kind: 'line',
          wx: m.wx,
          wz: m.wz,
          toWx: player.wx,
          toWz: player.wz,
          width: 14,
          progress: 0,
          color: '#e879f9',
        };
      }
    }
    return;
  }

  if (m.kind === 'cultist') {
    const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
    if (chase.throughDoor) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
      return;
    }

    const absDx = Math.abs(dx);
    const desiredDist = 148;
    let moveX = 0;
    let moveZ = 0;
    if (absDx < 80) moveX = -m.face;
    else if (absDx > 195) moveX = m.face;
    else if (Math.abs(absDx - desiredDist) > 18) moveX = absDx < desiredDist ? -m.face * 0.45 : m.face * 0.6;
    if (Math.abs(dz) > 22) moveZ = Math.sign(dz) * 0.8;
    const mag = Math.hypot(moveX, moveZ);
    if (mag > 0.1) {
      m.moving = stepChaseWithSlide(
        m,
        m.wx + (moveX / mag) * 40,
        m.wz + (moveZ / mag) * 40,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }

    if (m.aiCooldown <= 0 && absDx <= 265 && Math.abs(dz) <= 85) {
      m.castToggle = (m.castToggle + 1) % 2;
      if (m.castToggle === 0) {
        const target = clampPosSafe(player.wx, player.wz, 8, ctx);
        m.attackState = {
          phase: 'telegraph',
          spell: 'void-circle',
          elapsed: 0,
          duration: 0.92,
          targetWx: target.wx,
          targetWz: target.wz,
        };
        m.telegraph = {
          kind: 'circle',
          wx: target.wx,
          wz: target.wz,
          radius: 38,
          progress: 0,
        };
      } else {
        m.attackState = {
          phase: 'telegraph',
          spell: 'fire-bolt',
          elapsed: 0,
          duration: 0.8,
          targetWx: player.wx,
          targetWz: player.wz,
        };
        m.telegraph = {
          kind: 'line',
          wx: m.wx,
          wz: m.wz,
          toWx: player.wx,
          toWz: player.wz,
          width: 14,
          progress: 0,
        };
      }
    }
    return;
  }

  // ---- Boss AI (Obsidian Warden, Glacial Arch-Lich, Tempest Overlord)
  if (m.isBoss) {
    const prefDist = m.bossType === 'lich' ? 140 : 48;
    const chase = findChaseTarget(m, player, manager, player.wx - m.face * prefDist, player.wz);
    if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 10) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }

    const totalDist = Math.hypot(dx, dz / zScale);
    if (!chase.throughDoor && m.aiCooldown <= 0 && totalDist <= 310) {
      m.castToggle = (m.castToggle + 1) % 3;
      const haste = m.enraged ? 0.76 : 1.0;

      if (m.bossType !== 'lich' && m.castToggle === 0 && totalDist <= 105) {
        const angle = Math.atan2(dz, dx);
        const yawAngle = steerMonsterYaw(m, dx, dz, 1, zScale, 99);
        m.attackState = {
          phase: 'telegraph',
          pattern: 'sweeping-cone',
          elapsed: 0,
          duration: 0.92 * haste,
          angle,
          yawAngle,
          radius: 90,
        };
        m.telegraph = {
          kind: 'cone',
          wx: m.wx,
          wz: m.wz,
          radius: 90,
          halfAngle: 0.92,
          angle,
          progress: 0,
          color: m.enraged ? '#ff3a48' : undefined,
        };
      } else if (m.castToggle === 1 && totalDist <= 135) {
        const ringRad = m.bossType === 'overlord' ? 116 : 108;
        m.attackState = {
          phase: 'telegraph',
          pattern: 'expanding-ring',
          elapsed: 0,
          duration: 1.05 * haste,
          radius: ringRad,
        };
        m.telegraph = {
          kind: 'circle',
          wx: m.wx,
          wz: m.wz,
          radius: ringRad,
          progress: 0,
          color: m.bossType === 'lich' ? '#4ad4ff' : m.bossType === 'overlord' ? '#a67cff' : '#ff6830',
        };
      } else if (m.bossType === 'lich' && m.castToggle === 0) {
        const angle = Math.atan2(dz, dx);
        m.attackState = {
          phase: 'telegraph',
          pattern: 'frost-volley',
          elapsed: 0,
          duration: 0.9 * haste,
          angle,
          targetWx: player.wx,
          targetWz: player.wz,
        };
        m.telegraph = {
          kind: 'cone',
          wx: m.wx,
          wz: m.wz,
          radius: 170,
          halfAngle: 0.55,
          angle,
          progress: 0,
          color: '#5ae0ff',
        };
      } else {
        const target = clampPosSafe(player.wx, player.wz, 14, ctx);
        const pattern =
          m.bossType === 'overlord'
            ? 'storm-barrage'
            : m.bossType === 'lich'
              ? 'pillar-barrage'
              : 'meteor-barrage';
        m.attackState = {
          phase: 'telegraph',
          pattern,
          elapsed: 0,
          duration: 0.86 * haste,
          targetWx: target.wx,
          targetWz: target.wz,
        };
        m.telegraph = {
          kind: 'circle',
          wx: target.wx,
          wz: target.wz,
          radius: 56,
          progress: 0,
          color: m.bossType === 'lich' ? '#5ae0ff' : m.bossType === 'overlord' ? '#ffe052' : '#ff6428',
        };
      }
    }
  }
}

function executeSkeletonCleave(m, st, player, ctx) {
  const zScale = getZScale(ctx);
  const cleaveAngle = Number.isFinite(st.yawAngle)
    ? st.yawAngle
    : snapYaw(Number.isFinite(m.yaw) ? m.yaw : st.dir < 0 ? Math.PI : 0);
  spawnWorldFx(ctx, heavyCleaveMod, m.wx, m.wz, 0, {
    flip: false,
    rotate2d: true,
    angle: cleaveAngle,
    pivotY: -18,
    palette: m.isMimic ? PAL.gold : PAL.blood,
  });
  emitSfx(ctx, 'swing', m.wx, 0);

  if (player && player.hp > 0 && (player.wy || 0) < 28) {
    const dx = player.wx - m.wx;
    const dz = player.wz - m.wz;
    const hitAng = Number.isFinite(st.angle) ? st.angle : st.dir < 0 ? Math.PI : 0;
    const fx = Math.cos(hitAng);
    const fz = Math.sin(hitAng);
    const scaledDz = dz / (zScale || Z_SCALE);
    const fwdProj = dx * fx + scaledDz * fz;
    const sidePerp = Math.abs(-dx * fz + scaledDz * fx);
    const legacyHit = dx * st.dir >= -8 && dx * st.dir <= 56 && Math.abs(dz) <= 24;
    if ((fwdProj >= -8 && fwdProj <= 58 && sidePerp <= 28) || (st.angle === undefined && legacyHit)) {
      const dmg = Math.round(22 * (m.damageMult || 1));
      dealMonsterDamage(m, dmg, m.wx, m.wz, ctx, player);
    }
  }
}

function executeArcherShot(m, st, player, ctx, manager, zScale = Z_SCALE) {
  const dmgMult = m.damageMult || 1;
  const startWx = m.wx + m.face * 12;
  const startWz = m.wz;
  const tx = st.targetWx ?? player?.wx ?? m.wx + m.face * 140;
  const tz = st.targetWz ?? player?.wz ?? m.wz;
  const dx = tx - startWx;
  const dz = tz - startWz;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = 215;
  const vx = (dx / dist) * speed;
  const vz = (dz / dist) * speed;
  const { flip, angle } = makeAnglePair(vx, vz, zScale);
  const fx = createFx(arrowMod, {
    x: 0,
    y: 0,
    flip,
    angle,
    seed: mSeed(),
  });

  manager.projectiles.push({
    owner: 'enemy',
    kind: 'enemy-arrow',
    damage: Math.round(15 * dmgMult),
    palette: PAL.poison,
    wx: startWx,
    wz: startWz,
    wy: 22,
    vx,
    vz,
    radius: 7,
    shadowRadius: 5,
    traveled: 0,
    maxDist: 360,
    fxList: [{ fx }],
    onHit(target, c) {
      spawnWorldFx(c, hitSparkMod, this.wx, this.wz, 18, { palette: PAL.poison });
      if (target) {
        dealMonsterDamage(m, this.damage, this.wx, this.wz, c, target);
      }
    },
  });
  emitSfx(ctx, 'arrow', m.wx, 0);
}

function executeSummonerSpell(m, st, player, ctx, manager, zScale = Z_SCALE) {
  const dmgMult = m.damageMult || 1;
  if (st.spell === 'summon') {
    m.summonsLeft = (m.summonsLeft ?? 6) - 1;
    const tx = st.targetWx;
    const tz = st.targetWz;
    const riseFx = spawnWorldFx(ctx, summonRiseMod, tx, tz, 0, {});
    riseFx?.update?.(0.45);
    emitSfx(ctx, 'magic', tx, 0);
    manager.timedEvents.push({
      timer: 0.75,
      fn: (c) => {
        if (!m || m.hp <= 0) return;
        const pos = clampPosSafe(tx, tz, 11, c);
        const waveApprox = Math.max(1, Math.round((dmgMult - 1) * 4) + 1);
        const pickSkeleton = Math.random() < 0.45;
        const minion = pickSkeleton
          ? makeSkeleton(pos.wx, pos.wz, waveApprox, {
              name: 'Risen Guard',
              levelScale: Math.max(0.85, dmgMult * 0.78),
            })
          : makeSkull(pos.wx, pos.wz, waveApprox, {
              name: 'Summoned Skull',
              levelScale: Math.max(0.85, dmgMult * 0.8),
            });
        minion.isSummoned = true;
        minion.summonOwnerId = m.id;
        minion.aggroed = true;
        minion.eventId = m.eventId || undefined;
        if (player) minion.face = player.wx >= minion.wx ? 1 : -1;
        manager.monsters.push(minion);
        spawnWorldFx(c, poofMod, minion.wx, minion.wz, 0, { palette: PAL.arcane });
      },
    });
    return;
  }

  // Dark Void bolt
  const startWx = m.wx + m.face * 14;
  const startWz = m.wz;
  const dx = (st.targetWx ?? player?.wx ?? startWx + m.face * 120) - startWx;
  const dz = (st.targetWz ?? player?.wz ?? startWz) - startWz;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = 165;
  const vx = (dx / dist) * speed;
  const vz = (dz / dist) * speed;
  const { flip, angle } = makeAnglePair(vx, vz, zScale);
  const fx = createFx(fireballMod, {
    x: 0,
    y: 0,
    flip,
    angle,
    palette: PAL.arcane,
    radius: 4.5,
    speed: 130,
    seed: mSeed(),
  });
  manager.projectiles.push({
    owner: 'enemy',
    kind: 'enemy-voidbolt',
    damage: Math.round(17 * dmgMult),
    palette: PAL.arcane,
    wx: startWx,
    wz: startWz,
    wy: 22,
    vx,
    vz,
    radius: 8,
    shadowRadius: 6,
    traveled: 0,
    maxDist: 320,
    fxList: [{ fx }],
    onHit(target, c) {
      spawnWorldFx(c, smallExplosionMod, this.wx, this.wz, 0, { size: 0.45, palette: PAL.arcane });
      if (target) {
        dealMonsterDamage(m, this.damage, this.wx, this.wz, c, target);
      }
    },
  });
  emitSfx(ctx, 'magic', m.wx, 0);
}

function executeSlimeSplat(m, st, player, ctx, zScale = Z_SCALE) {
  const tx = st.targetWx ?? m.wx;
  const tz = st.targetWz ?? m.wz;
  const safe = clampPosSafe(tx, tz, m.radius || 11, ctx);
  m.wx = safe.wx;
  m.wz = safe.wz;
  spawnWorldFx(ctx, acidSplashMod, tx, tz + 1, 0, {});
  emitSfx(ctx, 'slime', tx, 0);
  if (player && player.hp > 0 && (player.wy || 0) < 28) {
    const d = Math.hypot(player.wx - tx, (player.wz - tz) / zScale);
    if (d <= (st.radius || 42) + 8) {
      dealMonsterDamage(m, Math.round(14 * (m.damageMult || 1)), tx, tz, ctx, player);
    }
  }
}

function spawnBossProjectile(m, angle, speed, damage, pal, ctx, manager, zScale = Z_SCALE) {
  const startWx = m.wx + Math.cos(angle) * 16;
  const startWz = m.wz + Math.sin(angle) * 12;
  const vx = Math.cos(angle) * speed;
  const vz = Math.sin(angle) * speed;
  const { flip, angle: visualAngle } = makeAnglePair(vx, vz, zScale);
  const fx = createFx(fireballMod, {
    x: 0,
    y: 0,
    flip,
    angle: visualAngle,
    palette: pal,
    radius: 5,
    speed: 140,
    seed: mSeed(),
  });
  manager.projectiles.push({
    owner: 'enemy',
    kind: 'boss-bolt',
    damage,
    palette: pal,
    wx: startWx,
    wz: startWz,
    wy: 22,
    vx,
    vz,
    radius: 10,
    shadowRadius: 7,
    traveled: 0,
    maxDist: 360,
    fxList: [{ fx }],
    onHit(target, c) {
      spawnWorldFx(c, smallExplosionMod, this.wx, this.wz, 0, { size: 0.52, palette: pal });
      if (target) {
        target.takeDamage(damage, this.wx, this.wz, c, m);
      }
    },
  });
}

function executeBossPattern(m, st, player, ctx, manager, zScale = Z_SCALE) {
  const enragedMult = (m.enraged ? 1.2 : 1.0) * (m.damageMult || 1);

  if (st.pattern === 'sweeping-cone') {
    const cleaveAngle = Number.isFinite(st.yawAngle)
      ? st.yawAngle
      : snapYaw(Math.atan2(Math.sin(st.angle) * zScale, Math.cos(st.angle)));
    spawnWorldFx(ctx, heavyCleaveMod, m.wx, m.wz, 0, {
      flip: false,
      rotate2d: true,
      angle: cleaveAngle,
      pivotY: -18,
      palette: m.bossType === 'overlord' ? PAL.volt : PAL.blood,
    });
    emitSfx(ctx, 'groundPound', m.wx, 0);
    ctx?.addShake?.(3.8, 0.25);

    if (player && player.hp > 0 && (player.wy || 0) < 30) {
      const dx = player.wx - m.wx;
      const dz = (player.wz - m.wz) / zScale;
      const dist = Math.hypot(dx, dz);
      if (dist <= st.radius) {
        const angDiff = Math.abs(
          Math.atan2(
            Math.sin(Math.atan2(dz, dx) - st.angle),
            Math.cos(Math.atan2(dz, dx) - st.angle)
          )
        );
        if (angDiff <= 0.98) {
          player.takeDamage(Math.round(28 * enragedMult), m.wx, m.wz, ctx, m);
        }
      }
    }

    if (m.bossType === 'overlord') {
      spawnBossProjectile(m, st.angle - 0.16, 210, Math.round(18 * enragedMult), PAL.volt, ctx, manager, zScale);
      spawnBossProjectile(m, st.angle + 0.16, 210, Math.round(18 * enragedMult), PAL.volt, ctx, manager, zScale);
    }
    return;
  }

  if (st.pattern === 'expanding-ring') {
    const pal = m.bossType === 'lich' ? PAL.ice : m.bossType === 'overlord' ? PAL.volt : PAL.fire;
    spawnWorldFx(ctx, smallExplosionMod, m.wx, m.wz, 0, { size: 1.05, palette: pal });
    emitSfx(ctx, 'explosion', m.wx, 0);
    ctx?.addShake?.(4.5, 0.34);

    if (player && player.hp > 0 && (player.wy || 0) < 32) {
      const dist = Math.hypot(player.wx - m.wx, (player.wz - m.wz) / zScale);
      if (dist <= st.radius) {
        player.takeDamage(Math.round(30 * enragedMult), m.wx, m.wz, ctx, m);
      }
    }
    return;
  }

  if (st.pattern === 'frost-volley') {
    const count = m.enraged ? 5 : 3;
    const span = m.enraged ? 0.85 : 0.56;
    for (let k = 0; k < count; k++) {
      const offset = count === 1 ? 0 : (k / (count - 1) - 0.5) * span;
      spawnBossProjectile(
        m,
        st.angle + offset,
        m.enraged ? 215 : 185,
        Math.round(18 * enragedMult),
        PAL.ice,
        ctx,
        manager,
        zScale
      );
    }
    emitSfx(ctx, 'frost', m.wx, 0);
    return;
  }

  if (st.pattern === 'meteor-barrage') {
    const count = m.enraged ? 5 : 3;
    for (let k = 0; k < count; k++) {
      const delay = k * 0.28;
      manager.timedEvents.push({
        timer: delay,
        fn: (c) => {
          if (m.hp <= 0) return;
          const base = player && player.hp > 0 ? player : { wx: st.targetWx, wz: st.targetWz };
          const spreadX = k === 0 ? 0 : (Math.random() - 0.5) * 150;
          const spreadZ = k === 0 ? 0 : (Math.random() - 0.5) * 90;
          const spot = clampPosSafe(base.wx + spreadX, base.wz + spreadZ, 12, c);
          spawnWorldFx(c, meteorMod, spot.wx, spot.wz, 0, { palette: PAL.fire });
          emitSfx(c, 'fireball', spot.wx, 0);
          manager.timedEvents.push({
            timer: 0.62,
            fn: (cc) => {
              spawnWorldFx(cc, smallExplosionMod, spot.wx, spot.wz, 0, { size: 0.72, palette: PAL.fire });
              emitSfx(cc, 'explosion', spot.wx, 0);
              cc?.addShake?.(3.2, 0.22);
              if (!player || player.hp <= 0 || (player.wy || 0) >= 32) return;
              const d = Math.hypot(player.wx - spot.wx, (player.wz - spot.wz) / getZScale(cc));
              if (d <= 50) {
                player.takeDamage(Math.round(25 * enragedMult), spot.wx, spot.wz, cc, m);
              }
            },
          });
        },
      });
    }
    return;
  }

  if (st.pattern === 'pillar-barrage') {
    const count = m.enraged ? 4 : 3;
    for (let k = 0; k < count; k++) {
      const delay = k * 0.3;
      manager.timedEvents.push({
        timer: delay,
        fn: (c) => {
          if (m.hp <= 0) return;
          const base = player && player.hp > 0 ? player : { wx: st.targetWx, wz: st.targetWz };
          const ox = k === 0 ? 0 : (Math.random() - 0.5) * 130;
          const oz = k === 0 ? 0 : (Math.random() - 0.5) * 80;
          const spot = clampPosSafe(base.wx + ox, base.wz + oz, 12, c);
          spawnWorldFx(c, flamePillarMod, spot.wx, spot.wz, 0, { palette: PAL.ice });
          emitSfx(c, 'frost', spot.wx, 0);
          manager.timedEvents.push({
            timer: 0.56,
            fn: (cc) => {
              emitSfx(cc, 'shatter', spot.wx, 0);
              cc?.addShake?.(3.0, 0.22);
              if (!player || player.hp <= 0 || (player.wy || 0) >= 34) return;
              const d = Math.hypot(player.wx - spot.wx, (player.wz - spot.wz) / getZScale(cc));
              if (d <= 46) {
                player.takeDamage(Math.round(24 * enragedMult), spot.wx, spot.wz, cc, m);
              }
            },
          });
        },
      });
    }
    return;
  }

  if (st.pattern === 'storm-barrage') {
    const count = m.enraged ? 5 : 3;
    for (let k = 0; k < count; k++) {
      const delay = k * 0.25;
      manager.timedEvents.push({
        timer: delay,
        fn: (c) => {
          if (m.hp <= 0) return;
          const base = player && player.hp > 0 ? player : { wx: st.targetWx, wz: st.targetWz };
          const ox = k === 0 ? 0 : (Math.random() - 0.5) * 145;
          const oz = k === 0 ? 0 : (Math.random() - 0.5) * 85;
          const spot = clampPosSafe(base.wx + ox, base.wz + oz, 12, c);
          spawnWorldFx(c, lightningStrikeMod, spot.wx, spot.wz, 0, { palette: PAL.volt });
          manager.timedEvents.push({
            timer: 0.76,
            fn: (cc) => {
              emitSfx(cc, 'lightning', spot.wx, 0);
              cc?.addShake?.(3.4, 0.22);
              if (!player || player.hp <= 0 || (player.wy || 0) >= 32) return;
              const d = Math.hypot(player.wx - spot.wx, (player.wz - spot.wz) / getZScale(cc));
              if (d <= 46) {
                player.takeDamage(Math.round(26 * enragedMult), spot.wx, spot.wz, cc, m);
              }
            },
          });
        },
      });
    }
  }
}

function executeCultistSpell(m, st, player, ctx, manager, zScale = Z_SCALE) {
  const dmgMult = m.damageMult || 1;
  if (st.spell === 'void-circle') {
    const tx = st.targetWx;
    const tz = st.targetWz;
    spawnWorldFx(ctx, darkExplosionMod, tx, tz, 0, {});
    emitSfx(ctx, 'explosion', tx, 0);
    manager.timedEvents.push({
      timer: 0.52,
      fn: (c) => {
        c?.addShake?.(2.6, 0.22);
        if (!player || player.hp <= 0) return;
        const dx = player.wx - tx;
        const dz = player.wz - tz;
        if (Math.hypot(dx, dz / getZScale(c)) <= 42 && (player.wy || 0) < 30) {
          dealMonsterDamage(m, Math.round(24 * dmgMult), tx, tz, c, player);
        }
      },
    });
    return;
  }

  // Fire bolt projectile (reflectable by Knight Parry / Mirror Aegis)
  const startWx = m.wx + m.face * 14;
  const startWz = m.wz;
  const dx = st.targetWx - startWx;
  const dz = st.targetWz - startWz;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = 158;
  const vx = (dx / dist) * speed;
  const vz = (dz / dist) * speed;
  const { flip, angle } = makeAnglePair(vx, vz, zScale);
  const fx = createFx(fireballMod, {
    x: 0,
    y: 0,
    flip,
    angle,
    radius: 4.5,
    speed: 120,
    seed: mSeed(),
  });

  manager.projectiles.push({
    owner: 'enemy',
    kind: 'enemy-fireball',
    damage: Math.round(16 * dmgMult),
    palette: PAL.fire,
    wx: startWx,
    wz: startWz,
    wy: 22,
    vx,
    vz,
    radius: 8,
    shadowRadius: 6,
    traveled: 0,
    maxDist: 300,
    fxList: [{ fx }],
    onHit(target, c) {
      spawnWorldFx(c, smallExplosionMod, this.wx, this.wz, 0, { size: 0.45 });
      if (target) {
        dealMonsterDamage(m, this.damage, this.wx, this.wz, c, target);
      } else {
        spawnWorldFx(c, hitSparkMod, this.wx, this.wz, 0, { height: 20, palette: PAL.fire });
      }
    },
  });
  emitSfx(ctx, 'fireball', m.wx, 0);
}
