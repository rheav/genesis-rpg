import { Target, createFx } from '../../../../vendor/pixelfx/src/core/index.js';
import * as flyingSkullMod from '../../../../vendor/pixelfx/src/fx/critters/flying-skull.js';
import * as slimeMod from '../../../../vendor/pixelfx/src/fx/critters/slime.js';
import * as ghostMod from '../../../../vendor/pixelfx/src/fx/critters/ghost.js';
import { mSeed, takeMonsterId } from '../ids.js';
import { getActiveStatusList } from '../statuses.js';
import { PALETTE_MAPS } from '../../skills.js';

export function makeDummy(wx, wz, id = null) {
  return {
    id: id || `dummy-${takeMonsterId()}`,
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

export function makeSkull(wx, wz, wave, opts = {}) {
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
    id: opts.id || `skull-${takeMonsterId()}`,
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

export function makeSlime(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((205 + (wave - 1) * 36) * scale);
  const fx = createFx(slimeMod, { x: 0, y: 0, hop: 24, seed: mSeed() });
  return {
    id: opts.id || `slime-${takeMonsterId()}`,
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

export function makeGhost(wx, wz, wave, opts = {}) {
  const scale = opts.levelScale || 1;
  const maxHp = Math.round((195 + (wave - 1) * 34) * scale);
  const fx = createFx(ghostMod, { x: 0, y: 0, hover: 14, seed: mSeed() });
  return {
    id: opts.id || `ghost-${takeMonsterId()}`,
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
