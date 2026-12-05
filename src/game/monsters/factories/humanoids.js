import { takeMonsterId } from '../ids.js';
import { computeEnemyIdlePose } from '../poses.js';
import { PALETTE_MAPS } from '../../skills.js';
import { getActiveStatusList } from '../statuses.js';

export function makeSkeleton(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((285 + (wave - 1) * 48) * scale);
  return {
    id: opts.id || `skeleton-${takeMonsterId()}`,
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

export function makeCultist(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((230 + (wave - 1) * 39) * scale);
  return {
    id: opts.id || `cultist-${takeMonsterId()}`,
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

export function makeArcher(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((200 + (wave - 1) * 34) * scale);
  return {
    id: opts.id || `archer-${takeMonsterId()}`,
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

export function makeSummoner(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((275 + (wave - 1) * 45) * scale);
  return {
    id: opts.id || `summoner-${takeMonsterId()}`,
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
