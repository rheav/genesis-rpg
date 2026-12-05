import { createFx, PAL } from '../../../../vendor/pixelfx/src/core/index.js';
import * as brazierMod from '../../../../vendor/pixelfx/src/fx/fire/brazier.js';
import * as iceCrystalMod from '../../../../vendor/pixelfx/src/fx/ice/ice-crystal.js';
import * as teslaCoilMod from '../../../../vendor/pixelfx/src/fx/lightning/tesla-coil.js';
import * as portalMod from '../../../../vendor/pixelfx/src/fx/arcane/portal.js';
import * as poisonCloudMod from '../../../../vendor/pixelfx/src/fx/nature/poison-cloud.js';

export function addStashAndShrine(props, colliders) {
  // --- BASTION SHARED ACCOUNT STASH & STORM BOSS RUSH SHRINE ---
  const stashChest = {
    id: 'bh_stash',
    kind: 'stash',
    name: 'Account Stash',
    spriteId: 'dungeon_chest_treasure',
    wx: 472,
    wz: 1452,
    wy: 0,
    scale: 2.0,
    anchor: 'bottomCenter',
    frameIdx: 0,
    opened: false,
    radius: 15,
    shadowRx: 15,
    shadowRy: 5,
  };
  props.push(stashChest);
  colliders.push({ type: 'circle', id: 'col_bh_stash', tag: 'stash', wx: stashChest.wx, wz: stashChest.wz, radius: 14 });

  const bossShrine = {
    id: 'sc_boss_rush',
    kind: 'boss_shrine',
    name: 'Boss Rush Shrine',
    spriteId: 'dungeon_pillar_pedestal',
    wx: 1592,
    wz: 448,
    wy: 0,
    scale: 2.0,
    anchor: 'bottomCenter',
    frameIdx: 0,
    radius: 26,
    shadowRx: 17,
    shadowRy: 6,
    fx: createFx(portalMod, { x: 0, y: 0, palette: PAL.fire, width: 17, height: 29, seed: 888 }),
  };
  props.push(bossShrine);
  colliders.push({ type: 'circle', id: 'col_sc_boss_rush', tag: 'boss_shrine', wx: bossShrine.wx, wz: bossShrine.wz, radius: 13 });

  return { stashChest, bossShrine };
}

export function makePoisonPools() {
  // --- TOXIC MIRE POISON POOLS ---
  const poisonPools = [
    { id: 'mire_pool_1', regionId: 'toxic_mire', wx: 3152, wz: 1792, radius: 56, damage: 7, interval: 1.0, phase: 0, fx: createFx(poisonCloudMod, { x: 0, y: 0, seed: 301 }) },
    { id: 'mire_pool_2', regionId: 'toxic_mire', wx: 3536, wz: 1760, radius: 56, damage: 7, interval: 1.0, phase: 0.7, fx: createFx(poisonCloudMod, { x: 0, y: 0, seed: 307 }) },
    { id: 'mire_pool_3', regionId: 'toxic_mire', wx: 3200, wz: 2064, radius: 56, damage: 8, interval: 1.0, phase: 1.4, fx: createFx(poisonCloudMod, { x: 0, y: 0, seed: 313 }) },
    { id: 'mire_pool_4', regionId: 'toxic_mire', wx: 3488, wz: 2240, radius: 56, damage: 8, interval: 1.0, phase: 2.1, fx: createFx(poisonCloudMod, { x: 0, y: 0, seed: 319 }) },
  ];
  return poisonPools;
}

export function addRegionFxProps(props, colliders) {
  // Regional PixelFX props (braziers, ice-crystals, tesla-coils)
  const fxProps = [
    { id: 'bh_braz_1', kind: 'brazier', mod: brazierMod, wx: 348, wz: 1360, seed: 11, radius: 12 },
    { id: 'bh_braz_2', kind: 'brazier', mod: brazierMod, wx: 484, wz: 1360, seed: 23, radius: 12 },
    { id: 'ao_braz_1', kind: 'brazier', mod: brazierMod, wx: 376, wz: 440, seed: 37, radius: 12 },
    { id: 'ao_braz_2', kind: 'brazier', mod: brazierMod, wx: 464, wz: 440, seed: 49, radius: 12 },
    { id: 'sd_braz_1', kind: 'brazier', mod: brazierMod, wx: 3304, wz: 716, seed: 61, radius: 12 },
    { id: 'sd_braz_2', kind: 'brazier', mod: brazierMod, wx: 3416, wz: 716, seed: 73, radius: 12 },
    { id: 'fr_ice_1', kind: 'ice-crystal', mod: iceCrystalMod, wx: 2524, wz: 416, seed: 21, radius: 12 },
    { id: 'fr_ice_2', kind: 'ice-crystal', mod: iceCrystalMod, wx: 2636, wz: 416, seed: 33, radius: 12 },
    { id: 'fr_ice_3', kind: 'ice-crystal', mod: iceCrystalMod, wx: 2235, wz: 628, seed: 45, radius: 12 },
    { id: 'fr_ice_4', kind: 'ice-crystal', mod: iceCrystalMod, wx: 2770, wz: 380, seed: 57, radius: 12 },
    { id: 'sc_coil_1', kind: 'tesla-coil', mod: teslaCoilMod, wx: 1434, wz: 525, seed: 4, radius: 13, opts: { palette: PAL.arcane, sparks: PAL.electric } },
    { id: 'sc_coil_2', kind: 'tesla-coil', mod: teslaCoilMod, wx: 1638, wz: 525, seed: 16, radius: 13, opts: { palette: PAL.arcane, sparks: PAL.electric } },
    { id: 'sc_coil_3', kind: 'tesla-coil', mod: teslaCoilMod, wx: 1444, wz: 392, seed: 28, radius: 13, opts: { palette: PAL.arcane, sparks: PAL.electric } },
    { id: 'sc_coil_4', kind: 'tesla-coil', mod: teslaCoilMod, wx: 1628, wz: 392, seed: 42, radius: 13, opts: { palette: PAL.arcane, sparks: PAL.electric } },
  ];

  for (const fp of fxProps) {
    const fx = createFx(fp.mod, { x: 0, y: 0, seed: fp.seed, ...(fp.opts || {}) });
    props.push({
      id: fp.id,
      kind: fp.kind,
      wx: fp.wx,
      wz: fp.wz,
      wy: 0,
      radius: fp.radius,
      shadowRx: 14,
      shadowRy: 5,
      fx,
    });
    colliders.push({ type: 'circle', id: `col_${fp.id}`, tag: fp.kind, wx: fp.wx, wz: fp.wz, radius: fp.radius });
  }
}

export function makeDungeonEntrances() {
  // --- DUNGEON ENTRANCES (3) ---
  const dungeonEntrances = [
    {
      id: 'ent_crypt_courtyard',
      dungeonId: 'crypt_courtyard',
      name: 'Cripta do Pátio',
      biomeLabel: 'Ashen Outpost',
      bossName: 'Obsidian Warden',
      wx: 420,
      wz: 440,
      radius: 34,
      palette: PAL.fire,
      fx: createFx(portalMod, { x: 0, y: 0, palette: PAL.fire, width: 17, height: 29, seed: 101 }),
    },
    {
      id: 'ent_frozen_catacombs',
      dungeonId: 'frozen_catacombs',
      name: 'Catacumbas Congeladas',
      biomeLabel: 'Frostwatch Ridge',
      bossName: 'Glacial Arch-Lich',
      wx: 2580,
      wz: 400,
      radius: 34,
      palette: PAL.ice,
      fx: createFx(portalMod, { x: 0, y: 0, palette: PAL.ice, width: 17, height: 29, seed: 202 }),
    },
    {
      id: 'ent_storm_sanctum',
      dungeonId: 'storm_sanctum',
      name: 'Santuário da Tempestade',
      biomeLabel: 'Storm Citadel',
      bossName: 'Tempest Overlord',
      wx: 1536,
      wz: 385,
      radius: 34,
      palette: PAL.arcane,
      fx: createFx(portalMod, { x: 0, y: 0, palette: PAL.arcane, width: 17, height: 29, seed: 303 }),
    },
  ];
  return dungeonEntrances;
}

// Reuses each entrance's own fx (no new createFx).
export function addDungeonPortalProps(props, dungeonEntrances) {
  for (const ent of dungeonEntrances) {
    props.push({
      id: `prop_${ent.id}`,
      kind: 'dungeon_portal',
      wx: ent.wx,
      wz: ent.wz,
      wy: 0,
      radius: 0,
      shadowRx: 20,
      shadowRy: 6,
      fx: ent.fx,
    });
  }
}
