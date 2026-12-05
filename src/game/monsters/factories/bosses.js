import { takeMonsterId } from '../ids.js';
import { computeEnemyIdlePose } from '../poses.js';
import { BOSS_PALETTES } from '../bossPalettes.js';
import { getActiveStatusList } from '../statuses.js';

export function makeMimic(chest, player = null) {
  const maxHp = Math.round((chest.maxHp || 95) * 4.6);
  const face = player && player.wx < chest.wx ? -1 : 1;
  const initYaw = face < 0 ? Math.PI : 0;
  return {
    id: `mimic-${takeMonsterId()}`,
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

export function makeBoss(bossArchetype, wx, wz, wave, levelScale = 1.0) {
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
    id: `boss-${spec.kind}-${takeMonsterId()}`,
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
