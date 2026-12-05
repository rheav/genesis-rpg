import { createFx, PAL } from '../../../vendor/pixelfx/src/core/index.js';
import * as torchMod from '../../../vendor/pixelfx/src/fx/fire/torch.js';
import { DUNGEON_TILE_SIZE } from './constants.js';

// One builder per layout character. Builders only build and return objects: populateDungeonTiles (layout.js) does
// every push, counter ++, minimap write, spawnPoint/exitPortal mutation, in the original order.

// '#' south-facing north wall: spout, banner or torch by column, or null. n = wallDecorSlot, already incremented.
export function buildWallDecor(def, c, r, wx, n) {
  const wallBottomZ = (r + 1) * DUNGEON_TILE_SIZE;
  if (c % 8 === 0) {
    return {
      id: `d_spout_${c}_${r}`,
      kind: 'dungeon_spout',
      spriteId: def.spoutSprite,
      wx,
      wz: wallBottomZ,
      wy: 0,
      scale: 2.0,
      anchor: 'bottomCenter',
      frameIdx: n % 3,
      frameCount: def.spoutFps > 0 ? 3 : 1,
      fps: def.spoutFps,
      phase: c * 0.25,
      shadowRx: 0,
      shadowRy: 0,
    };
  } else if (c % 5 === 0) {
    return {
      id: `d_banner_${c}_${r}`,
      kind: 'dungeon_banner',
      spriteId: def.bannerSprite,
      wx: c * DUNGEON_TILE_SIZE,
      wz: r * DUNGEON_TILE_SIZE,
      wy: 0,
      scale: 2.0,
      anchor: 'topLeft',
      frameIdx: 0,
      frameCount: 1,
      fps: 0,
      shadowRx: 0,
      shadowRy: 0,
    };
  } else if (c % 7 === 3) {
    const torchOpts = { x: 0, y: 0, seed: 12 + n * 7 };
    if (def.id === 'frozen_catacombs') torchOpts.palette = PAL.ice;
    else if (def.id === 'storm_sanctum') torchOpts.palette = PAL.arcane;
    const torchFx = createFx(torchMod, torchOpts);
    return {
      id: `d_torch_${c}_${r}`,
      kind: 'torch',
      wx,
      wz: wallBottomZ - 2,
      wy: 14,
      radius: 0,
      shadowRx: 0,
      shadowRy: 0,
      fx: torchFx,
    };
  }
  return null;
}

// 'r' / 'b' puzzle button. n = buttons.length + 1.
export function buildButton(def, ch, wx, wz, n) {
  const color = ch === 'r' ? 'red' : 'blue';
  return {
    id: `${def.id}_btn_${color}_${n}`,
    color,
    spriteId: color === 'red' ? 'dungeon_button_red' : 'dungeon_button_blue',
    wx,
    wz,
    wy: 0,
    scale: 2.0,
    anchor: 'bottomCenter',
    radius: 18,
    pressed: false,
    active: false,
    frameIdx: 0,
  };
}

// 'U' secret epic chest.
export function buildSecretChest(def, wx, wz) {
  return {
    id: `${def.id}_secret_chest`,
    kind: 'treasure',
    secret: true,
    rarityHint: 'epic',
    spriteId: 'dungeon_chest_treasure',
    wx,
    wz: wz + 6,
    wy: 0,
    scale: 2.0,
    anchor: 'bottomCenter',
    frameIdx: 0,
    radius: 14,
    shadowRx: 14,
    shadowRy: 5,
    opened: false,
    triggered: false,
    loot: {
      coins: Math.round(135 * def.levelScale),
      xp: Math.round(150 * def.levelScale),
      heart: true,
      mana: true,
      gearRarity: 'epic',
    },
  };
}

// '^' spike trap (pushed to both spikes and groundOverlays).
export function buildSpike(def, c, r, wx, wz) {
  return {
    id: `spike_${c}_${r}`,
    kind: 'spikes',
    spriteId: 'dungeon_spikes',
    wx: c * DUNGEON_TILE_SIZE,
    wz: r * DUNGEON_TILE_SIZE,
    centerWx: wx,
    centerWz: wz,
    wy: 0,
    scale: 2.0,
    anchor: 'topLeft',
    frameIdx: 0,
    active: false,
    disabled: false,
    warn: false,
    warning: false,
    phase: ((c + r) % 2) * 0.4,
    damage: Math.round(12 * def.levelScale),
  };
}

// 'S' entry stairs overlay.
export function buildEntryStairs(c, r) {
  return {
    id: `d_entry_stairs`,
    kind: 'stairs_down',
    spriteId: 'dungeon_stairs_down',
    wx: c * DUNGEON_TILE_SIZE,
    wz: r * DUNGEON_TILE_SIZE,
    wy: 0,
    scale: 2.0,
    anchor: 'topLeft',
    frameIdx: 0,
  };
}

// 'X' exit stairs overlay.
export function buildExitStairs(c, r) {
  return {
    id: `d_exit_stairs`,
    kind: 'stairs_down',
    spriteId: 'dungeon_stairs_down',
    wx: c * DUNGEON_TILE_SIZE,
    wz: r * DUNGEON_TILE_SIZE,
    wy: 0,
    scale: 2.0,
    anchor: 'topLeft',
    frameIdx: 0,
  };
}

// 'P' pillar prop. n = pillarCounter, read before ++.
export function buildPillar(def, wx, wz, n) {
  return {
    id: `d_pil_${n}`,
    kind: 'pillar',
    spriteId: def.pillarSprite,
    wx,
    wz: wz + 6,
    wy: 0,
    scale: 2.0,
    anchor: 'bottomCenter',
    frameIdx: 0,
    frameCount: 1,
    fps: 0,
    radius: 15,
    shadowRx: 16,
    shadowRy: 6,
  };
}

// 'L' boss-gate lever.
export function buildLever(wx, wz) {
  return {
    id: 'boss_lever',
    kind: 'lever',
    spriteId: 'dungeon_lever',
    wx,
    wz: wz + 6,
    wy: 0,
    scale: 2.0,
    anchor: 'bottomCenter',
    frameIdx: 0,
    radius: 14,
    shadowRx: 12,
    shadowRy: 4,
    pulled: false,
    targetDoorId: 'boss_door',
  };
}

// 'C' treasure chest. n = chestCounter (shared with 'M'), read before ++.
export function buildChest(def, wx, wz, n) {
  return {
    id: `${def.id}_chest_${n}`,
    kind: 'treasure',
    spriteId: 'dungeon_chest_treasure',
    wx,
    wz: wz + 6,
    wy: 0,
    scale: 2.0,
    anchor: 'bottomCenter',
    frameIdx: 0,
    radius: 14,
    shadowRx: 14,
    shadowRy: 5,
    opened: false,
    triggered: false,
    loot: {
      coins: Math.round(65 * def.levelScale),
      xp: Math.round(75 * def.levelScale),
      heart: true,
      mana: true,
    },
  };
}

// 'M' mimic chest. n = chestCounter (shared with 'C'), read before ++.
export function buildMimic(def, wx, wz, n) {
  return {
    id: `${def.id}_mimic_${n}`,
    kind: 'mimic',
    spriteId: 'dungeon_chest_mimic',
    wx,
    wz: wz + 6,
    wy: 0,
    scale: 2.0,
    anchor: 'bottomCenter',
    frameIdx: 0,
    radius: 14,
    shadowRx: 14,
    shadowRy: 5,
    opened: false,
    triggered: false,
    hp: Math.round(80 * def.levelScale),
    maxHp: Math.round(80 * def.levelScale),
    flashTimer: 0,
    loot: {
      coins: Math.round(95 * def.levelScale),
      xp: Math.round(110 * def.levelScale),
      heart: true,
      mana: true,
    },
  };
}

// 'B' barrel. n = destCounter (shared with 'K'), read before ++.
export function buildBarrel(def, wx, wz, n) {
  return {
    id: `${def.id}_dest_${n}`,
    kind: 'barrel',
    wx,
    wz,
    radius: 14,
    hp: 24,
    maxHp: 24,
  };
}

// 'K' crate. n = destCounter (shared with 'B'), read before ++.
export function buildCrate(def, wx, wz, n) {
  return {
    id: `${def.id}_dest_${n}`,
    kind: 'crate',
    wx,
    wz,
    radius: 14,
    hp: 20,
    maxHp: 20,
  };
}

// '1' / '2' / '3' vanguard spawn. n = monsterCounter, read before ++.
export function buildVanguard(def, ch, wx, wz, n) {
  const kind = ch === '1' ? 'skull' : ch === '2' ? 'skeleton' : 'cultist';
  const name = kind === 'skull' ? 'Crypt Skull' : kind === 'skeleton' ? 'Vault Guard' : 'Sanctum Acolyte';
  const idxInVg = n - 1;
  const maxActive = def.encounterMaxActive || 2;
  const waveInterval = def.waveSpawnIntervalSec || 4.5;
  const waveIndex = Math.floor(idxInVg / maxActive) + 1;
  return {
    id: `${def.id}_vg_${n}`,
    kind,
    name,
    wx,
    wz,
    aggroRadius: def.vanguardAggroRadius || 180,
    leashRadius: 0,
    waveIndex,
    spawnDelaySec: (waveIndex - 1) * waveInterval,
    levelScale: def.levelScale,
    isBoss: false,
    isVanguard: true,
  };
}

// 'Z' boss spawn.
export function buildBossSpawn(def, wx, wz) {
  return {
    id: `${def.id}_boss`,
    kind: def.bossType,
    name: def.bossName,
    wx,
    wz,
    levelScale: def.levelScale,
    isBoss: true,
    isVanguard: false,
  };
}

// '.' floor skull ornament.
export function buildFloorSkull(c, r, wx, wz) {
  return {
    id: `d_skull_${c}_${r}`,
    kind: 'skull_floor',
    spriteId: 'dungeon_skull_floor',
    wx,
    wz: wz + 8,
    wy: 0,
    scale: 1.5,
    anchor: 'bottomCenter',
    frameIdx: 0,
  };
}
