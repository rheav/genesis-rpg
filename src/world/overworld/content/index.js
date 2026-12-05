import { createFx, PAL } from '../../../../vendor/pixelfx/src/core/index.js';
import * as campfireMod from '../../../../vendor/pixelfx/src/fx/fire/campfire.js';
import * as brazierMod from '../../../../vendor/pixelfx/src/fx/fire/brazier.js';
import * as iceCrystalMod from '../../../../vendor/pixelfx/src/fx/ice/ice-crystal.js';
import * as teslaCoilMod from '../../../../vendor/pixelfx/src/fx/lightning/tesla-coil.js';
import * as portalMod from '../../../../vendor/pixelfx/src/fx/arcane/portal.js';
import * as poisonCloudMod from '../../../../vendor/pixelfx/src/fx/nature/poison-cloud.js';
import { createPropSpec } from './propSpec.js';
import { makeOverworldChests } from './chests.js';
import { makeNpcIdlePose, makeNpcs } from './npcs.js';
import { makeCampSpawns, makeOverworldDestructibles } from './encounters.js';

export function buildOverworldContent() {
  const props = [];
  const colliders = [];

  const addBuilding = (id, spriteId, wx, wz, rectW, rectD, opts = {}) => {
    const p = createPropSpec(id, spriteId, wx, wz, {
      kind: 'building',
      frameCount: opts.frameCount || 1,
      fps: opts.fps || 0,
      shadowRx: Math.round(rectW * 0.54),
      shadowRy: Math.round(rectD * 0.35),
    });
    props.push(p);
    colliders.push({
      type: 'rect',
      id: `col_${id}`,
      tag: spriteId,
      x0: wx - rectW * 0.5,
      z0: wz - rectD,
      x1: wx + rectW * 0.5,
      z1: wz - 2,
    });
    return p;
  };

  const addTree = (id, wx, wz, idx = 0) => {
    const p = createPropSpec(id, 'ts_pine_tree', wx, wz, {
      kind: 'tree',
      frameCount: 4,
      fps: 5,
      frameIdx: idx % 4,
      phase: idx * 0.37,
      radius: 13,
      shadowRx: 24,
      shadowRy: 8,
    });
    props.push(p);
    colliders.push({ type: 'circle', id: `col_${id}`, tag: 'tree', wx, wz: wz - 2, radius: 13 });
    return p;
  };

  const addSolidDecor = (id, spriteId, wx, wz, radius, shadowRx = 14) => {
    const p = createPropSpec(id, spriteId, wx, wz, {
      kind: 'decor',
      radius,
      shadowRx,
      shadowRy: Math.max(4, Math.round(shadowRx * 0.35)),
    });
    props.push(p);
    if (radius > 0) {
      colliders.push({ type: 'circle', id: `col_${id}`, tag: spriteId, wx, wz, radius });
    }
    return p;
  };

  const addSoftDecor = (id, spriteId, wx, wz, shadowRx = 10) => {
    const p = createPropSpec(id, spriteId, wx, wz, {
      kind: 'foliage',
      radius: 0,
      shadowRx,
      shadowRy: Math.max(3, Math.round(shadowRx * 0.35)),
    });
    props.push(p);
    return p;
  };

  // --- 1. BASTION HAVEN (SW-Center around 560, 1500) ---
  addBuilding('bh_castle', 'ts_castle_blue', 416, 1340, 186, 52);
  addBuilding('bh_house_w', 'ts_house_blue', 330, 1465, 68, 34);
  addBuilding('bh_house_e', 'ts_house_blue', 790, 1470, 68, 34);
  addBuilding('bh_watch_sw', 'ts_watchtower_blue', 290, 1710, 74, 34, { frameCount: 4, fps: 7 });
  addBuilding('bh_watch_se', 'ts_watchtower_blue', 860, 1710, 74, 34, { frameCount: 4, fps: 7 });
  addBuilding('bh_tower_ne', 'ts_tower_blue', 1020, 1380, 66, 36);

  addSolidDecor('bh_sign_east', 'ts_sign_arrow', 740, 1475, 8, 9);
  addSolidDecor('bh_sign_north', 'ts_sign_arrow', 628, 1340, 8, 9);
  addSolidDecor('bh_scarecrow', 'ts_scarecrow', 860, 1590, 10, 12);
  addSoftDecor('bh_pump_1', 'ts_pumpkin_tall', 902, 1600, 9);
  addSoftDecor('bh_pump_2', 'ts_pumpkin_wide', 828, 1622, 10);
  addSoftDecor('bh_pump_3', 'ts_pumpkin_wide', 926, 1630, 10);

  // Grazing sheep in Bastion Haven meadow
  const sheepCoords = [
    [360, 1600],
    [418, 1646],
    [340, 1678],
    [720, 1665],
    [774, 1720],
  ];
  for (let i = 0; i < sheepCoords.length; i++) {
    const [sx, sz] = sheepCoords[i];
    props.push(
      createPropSpec(`bh_sheep_${i}`, 'ts_sheep', sx, sz, {
        kind: 'sheep',
        frameCount: 8,
        fps: 7,
        frameIdx: i % 8,
        phase: i * 0.6,
        flipX: i % 2 === 1,
        shadowRx: 10,
        shadowRy: 4,
        wanderTimer: 1.5 + i * 0.7,
      })
    );
  }

  // Bastion perimeter trees & bushes (outside town paths!)
  const havenTrees = [
    [210, 1290], [260, 1370], [210, 1550], [210, 1820], [380, 1920],
    [560, 1940], [920, 1920], [1120, 1830], [1180, 1650], [1180, 1360],
    [940, 1240], [270, 1230], [1080, 1260], [720, 1210],
  ];
  havenTrees.forEach(([tx, tz], i) => addTree(`bh_tree_${i}`, tx, tz, i));

  addSoftDecor('bh_bush_1', 'ts_bush_l', 292, 1345, 13);
  addSoftDecor('bh_bush_2', 'ts_bush_m', 524, 1345, 11);
  addSoftDecor('bh_bush_3', 'ts_fern_m', 430, 1785, 9);
  addSoftDecor('bh_bush_4', 'ts_bush_m', 660, 1810, 11);
  addSoftDecor('bh_mush_1', 'ts_mushroom_m', 280, 1830, 7);
  addSoftDecor('bh_mush_2', 'ts_mushroom_s', 1110, 1720, 6);

  // --- 2. EMERALD CROSSING (Central/East Forest & River Island) ---
  addBuilding('ec_watch_ruins', 'ts_watchtower_ruins', 1960, 1340, 72, 32);
  addBuilding('ec_house_ruins', 'ts_house_ruins', 2240, 1990, 66, 30);
  addSolidDecor('ec_sign_1', 'ts_sign_arrow', 1640, 1455, 8, 9);
  addSolidDecor('ec_sign_2', 'ts_sign_arrow', 2060, 1465, 8, 9);
  addSolidDecor('ec_rock_1', 'ts_rock_l', 1690, 1260, 16, 16);
  addSolidDecor('ec_rock_2', 'ts_rock_m', 2580, 1360, 13, 13);
  addSolidDecor('ec_rock_3', 'ts_rock_l', 2050, 1890, 16, 16);
  addSoftDecor('ec_rubble_1', 'ts_wood_rubble', 2140, 1980, 14);
  addSoftDecor('ec_pump_1', 'ts_pumpkin_tall', 1660, 1560, 9);
  addSoftDecor('ec_pump_2', 'ts_pumpkin_wide', 2460, 1470, 10);

  const emeraldTrees = [
    [1560, 1210], [1660, 1170], [1780, 1190], [1920, 1200], [2120, 1190],
    [2240, 1210], [2620, 1220], [2760, 1310], [2820, 1450], [2780, 1570],
    [2560, 1550], [1620, 1580], [1760, 1570], [1890, 1580], [2020, 1570],
    [1860, 1360], [2100, 1320], [2340, 1400], [2500, 1320], [2660, 1140],
    // Emerald Grove Island trees
    [1760, 1820], [1860, 1920], [1940, 2030], [2120, 2040], [2560, 1840],
    [2680, 1950], [2640, 2060], [2360, 2070], [2510, 2030],
  ];
  emeraldTrees.forEach(([tx, tz], i) => addTree(`ec_tree_${i}`, tx, tz, i + 1));

  const emeraldFoliage = [
    ['ts_bush_l', 1650, 1380], ['ts_fern_m', 1730, 1320], ['ts_mushroom_l', 1820, 1390],
    ['ts_bush_m', 2160, 1440], ['ts_fern_s', 2280, 1440], ['ts_mushroom_m', 2390, 1260],
    ['ts_bush_l', 2520, 1440], ['ts_fern_m', 2680, 1420], ['ts_mushroom_s', 2740, 1260],
    ['ts_bush_m', 1980, 1860], ['ts_fern_m', 2290, 1820], ['ts_mushroom_l', 2480, 1900],
  ];
  emeraldFoliage.forEach(([sid, fx, fz], i) => addSoftDecor(`ec_fol_${i}`, sid, fx, fz, 10));

  // --- 3. ASHEN OUTPOST (North-West Plateau) ---
  addBuilding('ao_mine', 'ts_mine_active', 820, 390, 118, 42);
  addBuilding('ao_tower_red', 'ts_tower_red', 290, 480, 66, 36);
  addBuilding('ao_watch_red', 'ts_watchtower_red', 910, 720, 74, 34, { frameCount: 4, fps: 7 });
  addBuilding('ao_tent_1', 'ts_goblin_tent', 340, 710, 64, 34);
  addBuilding('ao_tent_2', 'ts_goblin_tent', 770, 680, 64, 34);
  addBuilding('ao_tent_3', 'ts_goblin_tent', 920, 520, 64, 34);
  // Dungeon 1 archway visual behind entrance portal (420, 440)
  addBuilding('ao_crypt_arch', 'dungeon_arch_tall', 420, 412, 56, 22);

  addSolidDecor('ao_sign_1', 'ts_sign_skull', 505, 505, 8, 9);
  addSolidDecor('ao_sign_2', 'ts_sign_skull', 640, 895, 8, 9);
  addSolidDecor('ao_rock_1', 'ts_rock_l', 340, 340, 16, 16);
  addSolidDecor('ao_rock_2', 'ts_rock_m', 680, 350, 13, 13);
  addSolidDecor('ao_rock_3', 'ts_rock_l', 940, 360, 16, 16);
  addSoftDecor('ao_bone_1', 'ts_bone_diag', 460, 620, 8);
  addSoftDecor('ao_bone_2', 'ts_bone_upright', 720, 620, 8);
  addSoftDecor('ao_rubble_1', 'ts_wood_rubble', 640, 710, 14);

  // --- 4. FROSTWATCH RIDGE (North-East) ---
  addBuilding('fr_mine_ruins', 'ts_mine_ruins', 2580, 360, 114, 40);
  addBuilding('fr_house_red_1', 'ts_house_red', 2260, 440, 68, 34);
  addBuilding('fr_house_red_2', 'ts_house_red', 2740, 560, 68, 34);
  addBuilding('fr_tower_ruins', 'ts_tower_ruins', 2160, 640, 64, 34);

  addSolidDecor('fr_sign_1', 'ts_sign_skull', 2505, 465, 8, 9);
  addSolidDecor('fr_rock_1', 'ts_rock_l', 2160, 330, 16, 16);
  addSolidDecor('fr_rock_2', 'ts_rock_l', 2740, 390, 16, 16);
  addSolidDecor('fr_rock_3', 'ts_rock_m', 2320, 820, 13, 13);
  addSoftDecor('fr_bone_1', 'ts_bone_upright', 2650, 630, 8);
  addSoftDecor('fr_rubble_1', 'ts_wood_rubble', 2340, 520, 14);

  // Pine trees along Frostwatch lower border
  [[2100, 860], [2200, 920], [2620, 910], [2740, 860]].forEach(([tx, tz], i) =>
    addTree(`fr_tree_${i}`, tx, tz, i)
  );

  // --- 5. STORM CITADEL (Far North-Center) ---
  addBuilding('sc_castle_red', 'ts_castle_red', 1536, 330, 186, 52);
  addBuilding('sc_tower_w', 'ts_tower_red', 1350, 430, 66, 36);
  addBuilding('sc_tower_e', 'ts_tower_red', 1722, 430, 66, 36);
  addBuilding('sc_watch_w', 'ts_watchtower_red', 1355, 646, 74, 34, { frameCount: 4, fps: 7 });
  addBuilding('sc_watch_e', 'ts_watchtower_red', 1715, 646, 74, 34, { frameCount: 4, fps: 7 });

  addSolidDecor('sc_sign_1', 'ts_sign_skull', 1476, 630, 8, 9);
  addSolidDecor('sc_sign_2', 'ts_sign_skull', 1596, 630, 8, 9);
  addSoftDecor('sc_rubble_1', 'ts_wood_rubble', 1400, 330, 14);
  addSoftDecor('sc_rubble_2', 'ts_wood_rubble', 1672, 330, 14);

  // --- 6. SCORCHED DUNES (Far North-East Desert) ---
  addBuilding('sd_watch_ruins', 'ts_watchtower_ruins', 3160, 710, 72, 32);
  addBuilding('sd_house_ruins', 'ts_house_ruins', 3560, 710, 66, 30);
  addBuilding('sd_tower_mesa', 'ts_tower_ruins', 3250, 330, 64, 34);

  addSolidDecor('sd_sign_1', 'ts_sign_skull', 3110, 640, 8, 9);
  addSolidDecor('sd_sign_2', 'ts_sign_skull', 3308, 1170, 8, 9);
  addSolidDecor('sd_rock_1', 'ts_rock_l', 3160, 990, 16, 16);
  addSolidDecor('sd_rock_2', 'ts_rock_m', 3580, 910, 13, 13);
  addSolidDecor('sd_rock_3', 'ts_rock_l', 3540, 340, 16, 16);
  addSoftDecor('sd_bone_1', 'ts_bone_diag', 3240, 830, 8);
  addSoftDecor('sd_bone_2', 'ts_bone_upright', 3490, 830, 8);
  addSoftDecor('sd_bone_3', 'ts_bone_diag', 3290, 1080, 8);
  addSoftDecor('sd_bone_4', 'ts_bone_upright', 3520, 440, 8);
  addSoftDecor('sd_rubble_1', 'ts_wood_rubble', 3460, 680, 14);

  // --- 7. TOXIC MIRE (Far South-East Marsh) ---
  addBuilding('tm_house_ruins', 'ts_house_ruins', 3460, 1520, 66, 30);
  addBuilding('tm_watch_ruins', 'ts_watchtower_ruins', 3210, 1520, 72, 32);
  addSolidDecor('tm_sign_1', 'ts_sign_skull', 3030, 1955, 8, 9);
  addSolidDecor('tm_rock_1', 'ts_rock_m', 3120, 2140, 13, 13);
  addSolidDecor('tm_rock_2', 'ts_rock_l', 3590, 1950, 16, 16);
  addSoftDecor('tm_rubble_1', 'ts_wood_rubble', 3250, 2000, 14);

  const mireTrees = [
    [3040, 1480], [3160, 1470], [3580, 1480], [3650, 1610],
    [3640, 1850], [3580, 2320], [3260, 2310], [3060, 2120],
  ];
  mireTrees.forEach(([tx, tz], i) => addTree(`tm_tree_${i}`, tx, tz, i));

  const mireFoliage = [
    ['ts_mushroom_l', 3100, 1850], ['ts_mushroom_m', 3260, 1830], ['ts_fern_m', 3450, 1790],
    ['ts_mushroom_s', 3590, 1730], ['ts_bush_l', 3140, 1970], ['ts_fern_s', 3440, 2020],
    ['ts_mushroom_l', 3560, 2140], ['ts_bush_m', 3280, 2180], ['ts_mushroom_m', 3460, 2290],
  ];
  mireFoliage.forEach(([sid, fx, fz], i) => addSoftDecor(`tm_fol_${i}`, sid, fx, fz, 10));

  // --- CAMPFIRES (7 Regional Checkpoints) ---
  const campfires = [
    {
      id: 'cf_bastion',
      regionId: 'bastion_haven',
      name: 'Bastion Haven Hearth',
      wx: 470,
      wz: 1530,
      radius: 46,
      healRadius: 82,
      unlocked: true,
    },
    {
      id: 'cf_emerald',
      regionId: 'emerald_crossing',
      name: 'Emerald Crossroads Camp',
      wx: 1980,
      wz: 1445,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
    {
      id: 'cf_ashen',
      regionId: 'ashen_outpost',
      name: 'Ashen Plateau Camp',
      wx: 652,
      wz: 955,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
    {
      id: 'cf_frostwatch',
      regionId: 'frostwatch_ridge',
      name: 'Frostwatch Watchfire',
      wx: 2505,
      wz: 880,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
    {
      id: 'cf_storm',
      regionId: 'storm_citadel',
      name: 'Citadel Gate Hearth',
      wx: 1440,
      wz: 750,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
    {
      id: 'cf_desert',
      regionId: 'scorched_dunes',
      name: 'Dune Oasis Hearth',
      wx: 3360,
      wz: 768,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
    {
      id: 'cf_bog',
      regionId: 'toxic_mire',
      name: 'Mire Sanctuary Hearth',
      wx: 3360,
      wz: 1632,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
  ];

  for (let i = 0; i < campfires.length; i++) {
    const cf = campfires[i];
    const fx = createFx(campfireMod, { x: 0, y: 0, seed: 3 + i * 17 });
    props.push({
      id: `prop_${cf.id}`,
      kind: 'campfire',
      campfireId: cf.id,
      wx: cf.wx,
      wz: cf.wz,
      wy: 0,
      radius: 13,
      shadowRx: 15,
      shadowRy: 5,
      fx,
    });
    colliders.push({ type: 'circle', id: `col_${cf.id}`, tag: 'campfire', wx: cf.wx, wz: cf.wz, radius: 13 });
  }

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

  // --- TOXIC MIRE POISON POOLS ---
  const poisonPools = [
    { id: 'mire_pool_1', regionId: 'toxic_mire', wx: 3152, wz: 1792, radius: 56, damage: 7, interval: 1.0, phase: 0, fx: createFx(poisonCloudMod, { x: 0, y: 0, seed: 301 }) },
    { id: 'mire_pool_2', regionId: 'toxic_mire', wx: 3536, wz: 1760, radius: 56, damage: 7, interval: 1.0, phase: 0.7, fx: createFx(poisonCloudMod, { x: 0, y: 0, seed: 307 }) },
    { id: 'mire_pool_3', regionId: 'toxic_mire', wx: 3200, wz: 2064, radius: 56, damage: 8, interval: 1.0, phase: 1.4, fx: createFx(poisonCloudMod, { x: 0, y: 0, seed: 313 }) },
    { id: 'mire_pool_4', regionId: 'toxic_mire', wx: 3488, wz: 2240, radius: 56, damage: 8, interval: 1.0, phase: 2.1, fx: createFx(poisonCloudMod, { x: 0, y: 0, seed: 319 }) },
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

  const chests = makeOverworldChests();

  const npcs = makeNpcs();

  const campSpawns = makeCampSpawns();

  const destructibles = makeOverworldDestructibles();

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

  // Sort props ascending by wz for clean painter order
  props.sort((a, b) => a.wz - b.wz);

  return {
    props,
    colliders,
    campfires,
    npcs,
    makeNpcIdlePose,
    stashChest,
    bossShrine,
    poisonPools,
    dungeonEntrances,
    chests,
    campSpawns,
    destructibles,
  };
}
