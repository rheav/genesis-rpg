import { createFx, PAL, STAND, hex, mix, rand, clamp } from '../../vendor/pixelfx/src/core/index.js';
import * as campfireMod from '../../vendor/pixelfx/src/fx/fire/campfire.js';
import * as brazierMod from '../../vendor/pixelfx/src/fx/fire/brazier.js';
import * as iceCrystalMod from '../../vendor/pixelfx/src/fx/ice/ice-crystal.js';
import * as teslaCoilMod from '../../vendor/pixelfx/src/fx/lightning/tesla-coil.js';
import * as portalMod from '../../vendor/pixelfx/src/fx/arcane/portal.js';
import * as poisonCloudMod from '../../vendor/pixelfx/src/fx/nature/poison-cloud.js';
import { getTile, getSprite, blitBuffer, isAssetsLoaded } from '../engine/assets.js';

export const OVERWORLD_COLS = 120;
export const OVERWORLD_ROWS = 80;
export const TILE_SIZE = 32;
export const OVERWORLD_WIDTH = OVERWORLD_COLS * TILE_SIZE; // 3840
export const OVERWORLD_HEIGHT = OVERWORLD_ROWS * TILE_SIZE; // 2560

// Tile terrain types
const T_WATER = 0;
const T_GRASS = 1;
const T_SAND = 2;
const T_CLIFF_TOP = 3;
const T_CLIFF_WALL = 4;

// Solid grid codes (0 walkable, 1 water, 2 cliff/building wall, 3 pit, 4 closed door)
const SOLID_NONE = 0;
const SOLID_WATER = 1;
const SOLID_WALL = 2;

export const OVERWORLD_REGIONS = [
  {
    id: 'bastion_haven',
    name: 'Bastion Haven',
    subtitle: 'Allied Stronghold',
    x0: 0,
    z0: 1120,
    x1: 1472,
    z1: 2560,
    color: '#4da6ff',
    weather: 'clear',
  },
  {
    id: 'emerald_crossing',
    name: 'Emerald Crossing',
    subtitle: 'Forest & Riverlands',
    x0: 1472,
    z0: 1120,
    x1: 2944,
    z1: 2560,
    color: '#4cd964',
    weather: 'fireflies_night',
  },
  {
    id: 'ashen_outpost',
    name: 'Ashen Outpost',
    subtitle: 'Scorched Plateau',
    x0: 0,
    z0: 0,
    x1: 1184,
    z1: 1120,
    color: '#ff7a3d',
    weather: 'heat_shimmer',
  },
  {
    id: 'storm_citadel',
    name: 'Storm Citadel',
    subtitle: 'Thunder Bastion',
    x0: 1184,
    z0: 0,
    x1: 1920,
    z1: 1120,
    color: '#b57aff',
    weather: 'rain_storm',
  },
  {
    id: 'frostwatch_ridge',
    name: 'Frostwatch Ridge',
    subtitle: 'Frozen Ruins',
    x0: 1920,
    z0: 0,
    x1: 2944,
    z1: 1120,
    color: '#5ce1ff',
    weather: 'blizzard',
  },
  {
    id: 'scorched_dunes',
    name: 'Scorched Dunes',
    subtitle: 'Deserto Escaldante',
    x0: 2944,
    z0: 0,
    x1: 3840,
    z1: 1344,
    color: '#f5b84c',
    weather: 'heat_shimmer',
  },
  {
    id: 'toxic_mire',
    name: 'Toxic Mire',
    subtitle: 'Pântano Tóxico',
    x0: 2944,
    z0: 1344,
    x1: 3840,
    z1: 2560,
    color: '#7ed957',
    weather: 'poison_fog',
  },
];

function u32Color(hexStr) {
  return hex(hexStr) >>> 0;
}

const FALLBACK_COLORS = {
  waterDeep: u32Color('#246a7d'),
  waterMid: u32Color('#2e8296'),
  waterFoam: u32Color('#9ee8ef'),
  grassMain: u32Color('#589444'),
  grassAlt: u32Color('#4e853d'),
  grassAsh: u32Color('#625b49'),
  grassFrost: u32Color('#7ba7b5'),
  grassStorm: u32Color('#474263'),
  grassMire: u32Color('#365231'),
  sandMain: u32Color('#d9c273'),
  sandAsh: u32Color('#9e8867'),
  sandFrost: u32Color('#b9cdd6'),
  sandStorm: u32Color('#786b8a'),
  sandDesert: u32Color('#e3b862'),
  sandMire: u32Color('#6b6e49'),
  cliffTop: u32Color('#758d91'),
  cliffWall: u32Color('#495c63'),
  bridge: u32Color('#9c6938'),
};

const MINIMAP_PAL = {
  water: u32Color('#1b4f78'),
  waterShallow: u32Color('#246694'),
  grassHaven: u32Color('#478743'),
  grassEmerald: u32Color('#36753d'),
  grassAsh: u32Color('#5e5344'),
  grassFrost: u32Color('#6f9fb3'),
  grassStorm: u32Color('#473b66'),
  grassMire: u32Color('#304c2e'),
  sand: u32Color('#c9b06b'),
  sandDesert: u32Color('#deb45e'),
  sandMire: u32Color('#636644'),
  cliffTop: u32Color('#6a7b82'),
  cliffWall: u32Color('#2f3940'),
  bridge: u32Color('#9e6834'),
};

function pickAutoTileName(n, e, s, w) {
  if (!n && !s && !w && !e) return 'single';
  if (!n && !s) {
    if (!w && e) return 'h_left';
    if (w && e) return 'h_mid';
    if (w && !e) return 'h_right';
  }
  if (!w && !e) {
    if (!n && s) return 'v_top';
    if (n && s) return 'v_mid';
    if (n && !s) return 'v_bottom';
  }
  if (!n && !w) return 'top_left';
  if (!n && !e) return 'top_right';
  if (!s && !w) return 'bottom_left';
  if (!s && !e) return 'bottom_right';
  if (!n) return 'top';
  if (!s) return 'bottom';
  if (!w) return 'left';
  if (!e) return 'right';
  return 'center';
}

function resolveRegionIdAt(wx, wz) {
  for (let i = 0; i < OVERWORLD_REGIONS.length; i++) {
    const r = OVERWORLD_REGIONS[i];
    if (wx >= r.x0 && wx < r.x1 && wz >= r.z0 && wz < r.z1) {
      return r.id;
    }
  }
  return 'bastion_haven';
}

function buildTerrainLayout() {
  const total = OVERWORLD_COLS * OVERWORLD_ROWS;
  const terrain = new Uint8Array(total);
  const bridgeMask = new Uint8Array(total);
  const rampMask = new Uint8Array(total);
  const solidGrid = new Uint8Array(total);
  solidGrid.fill(SOLID_WATER);

  const idx = (c, r) => r * OVERWORLD_COLS + c;
  const inBounds = (c, r) => c >= 0 && r >= 0 && c < OVERWORLD_COLS && r < OVERWORLD_ROWS;

  const paintRect = (c0, r0, c1, r1, type) => {
    for (let r = Math.max(0, r0); r <= Math.min(OVERWORLD_ROWS - 1, r1); r++) {
      for (let c = Math.max(0, c0); c <= Math.min(OVERWORLD_COLS - 1, c1); c++) {
        terrain[idx(c, r)] = type;
      }
    }
  };

  // 1. Bastion Haven main land (SW)
  paintRect(5, 36, 41, 65, T_GRASS);
  paintRect(7, 65, 39, 67, T_GRASS);
  paintRect(4, 40, 5, 61, T_GRASS);
  // Carve rounded coastal coves
  paintRect(4, 63, 7, 67, T_WATER);
  paintRect(38, 63, 41, 67, T_WATER);
  paintRect(19, 64, 24, 67, T_WATER);

  // 2. Ashen Outpost land (NW) + connection from Bastion Haven
  paintRect(5, 5, 33, 35, T_GRASS);
  paintRect(10, 32, 27, 37, T_GRASS);
  // Carve NW bay corner
  paintRect(4, 4, 6, 7, T_WATER);

  // 3. Storm Citadel land (North-Center) + West/East passes
  paintRect(39, 5, 57, 25, T_GRASS);
  paintRect(33, 15, 39, 20, T_GRASS); // Ashen -> Storm pass
  paintRect(57, 15, 63, 20, T_GRASS); // Storm -> Frostwatch pass

  // 4. Frostwatch Ridge land (NE)
  paintRect(62, 5, 90, 31, T_GRASS);
  paintRect(89, 4, 92, 7, T_WATER);

  // 5. Emerald Crossing mainland (Central/East) + South connection from Frostwatch + central headland
  paintRect(46, 31, 90, 49, T_GRASS);
  paintRect(68, 28, 84, 32, T_GRASS); // Frostwatch -> Emerald corridor
  paintRect(46, 30, 54, 34, T_GRASS); // North bridge southern landing
  paintRect(89, 31, 91, 46, T_GRASS);
  // Forest pond in east Emerald Crossing
  paintRect(80, 38, 85, 41, T_WATER);

  // 6. Emerald Grove Island (SE)
  paintRect(53, 54, 88, 65, T_GRASS);
  paintRect(56, 65, 84, 66, T_GRASS);
  paintRect(53, 64, 55, 66, T_WATER);
  paintRect(85, 64, 88, 66, T_WATER);

  // 6b. Scorched Dunes (East-North desert expanse, cols 95..116, rows 5..39)
  paintRect(89, 15, 95, 20, T_GRASS); // Frostwatch -> Scorched Dunes pass
  paintRect(95, 5, 116, 39, T_SAND);
  paintRect(114, 5, 116, 8, T_WATER);
  paintRect(114, 36, 116, 39, T_WATER);
  paintRect(86, 34, 90, 38, T_GRASS); // Emerald Crossing east peninsula

  // 6c. Toxic Mire (South-East marshland, cols 93..116, rows 44..75)
  paintRect(93, 44, 116, 75, T_GRASS);
  paintRect(114, 44, 116, 46, T_WATER);
  paintRect(114, 73, 116, 75, T_WATER);
  paintRect(99, 50, 102, 53, T_WATER); // Mire west pool
  paintRect(109, 63, 112, 66, T_WATER); // Mire east pool
  paintRect(95, 69, 98, 72, T_WATER); // Mire south pool

  // 7. Elevated Stone Plateaus (Ashen Outpost, Storm Citadel, Frostwatch Ridge, Scorched Mesa)
  // Ashen Plateau
  paintRect(7, 6, 31, 25, T_CLIFF_TOP);
  paintRect(7, 26, 31, 26, T_CLIFF_WALL);
  // South stair ramp opening into Ashen Plateau (cols 16..19)
  paintRect(16, 25, 19, 26, T_SAND);
  for (let r = 25; r <= 27; r++) {
    for (let c = 16; c <= 19; c++) rampMask[idx(c, r)] = 1;
  }

  // Storm Citadel Plateau
  paintRect(40, 6, 56, 20, T_CLIFF_TOP);
  paintRect(40, 21, 56, 21, T_CLIFF_WALL);
  // South stair ramp opening into Storm Citadel (cols 46..49)
  paintRect(46, 20, 49, 21, T_SAND);
  for (let r = 20; r <= 22; r++) {
    for (let c = 46; c <= 49; c++) rampMask[idx(c, r)] = 1;
  }

  // Frostwatch Ridge Plateau
  paintRect(64, 6, 88, 23, T_CLIFF_TOP);
  paintRect(64, 24, 88, 24, T_CLIFF_WALL);
  // South stair ramp opening into Frostwatch Ridge (cols 74..77)
  paintRect(74, 23, 77, 24, T_SAND);
  for (let r = 23; r <= 25; r++) {
    for (let c = 74; c <= 77; c++) rampMask[idx(c, r)] = 1;
  }

  // Scorched Dunes Elevated Mesa (cols 99..113, rows 7..15)
  paintRect(99, 7, 113, 15, T_CLIFF_TOP);
  paintRect(99, 16, 113, 16, T_CLIFF_WALL);
  // South stair ramp opening into Scorched Mesa (cols 104..107)
  paintRect(104, 15, 107, 16, T_SAND);
  for (let r = 15; r <= 17; r++) {
    for (let c = 104; c <= 107; c++) rampMask[idx(c, r)] = 1;
  }

  // 8. Sand Plazas & Roads connecting every region & dungeon
  // Bastion Haven Plaza (spawn 560,1560 -> col 17.5, row 48.75)
  paintRect(13, 44, 22, 52, T_SAND);
  paintRect(11, 41, 15, 44, T_SAND); // Courtyard up to Bastion Keep gates (wx 416)
  // Bastion -> East Bridge road
  paintRect(22, 46, 41, 47, T_SAND);
  // Bastion -> Ashen North road (clear avenue east of Bastion Keep!)
  paintRect(17, 27, 18, 44, T_SAND);
  // Ashen Plateau interior roads (to Crypt entrance, Mine, and East Pass)
  paintRect(16, 17, 19, 25, T_SAND);
  paintRect(12, 13, 25, 18, T_SAND); // Crypt courtyard & mine plaza
  paintRect(25, 16, 39, 18, T_SAND); // Ashen -> Storm Citadel Pass
  // Storm Citadel interior roads
  paintRect(40, 16, 56, 18, T_SAND); // Cross-citadel avenue
  paintRect(46, 11, 49, 24, T_SAND); // Storm Citadel plaza to South Bridge
  paintRect(56, 16, 63, 18, T_SAND); // Storm -> Frostwatch Pass
  // Frostwatch interior roads
  paintRect(64, 16, 82, 18, T_SAND);
  paintRect(78, 12, 82, 17, T_SAND); // Approach to Frozen Catacombs
  paintRect(74, 17, 77, 23, T_SAND);
  // Frostwatch -> Scorched Dunes pass (rows 17..19 keeps clear below Scorched Mesa wall at row 16!)
  paintRect(82, 17, 98, 19, T_SAND);
  // Frostwatch -> Emerald Crossing road
  paintRect(74, 25, 76, 47, T_SAND);
  // Emerald Crossing main East-West road + North bridge path + Peninsula + Island path
  paintRect(46, 46, 76, 47, T_SAND);
  paintRect(47, 30, 48, 46, T_SAND); // North toward Storm Citadel bridge
  paintRect(75, 35, 90, 36, T_SAND); // Road to Bridge 4 (Scorched Dunes)
  paintRect(66, 47, 67, 49, T_SAND); // Approach to Island bridge
  paintRect(66, 54, 67, 61, T_SAND); // Island trail
  paintRect(67, 59, 88, 60, T_SAND); // Island ruins & east coast -> Bridge 6 (Toxic Mire)
  // Scorched Dunes & Toxic Mire roads
  paintRect(103, 17, 106, 39, T_SAND); // N-S Desert avenue to Bridge 5
  paintRect(103, 44, 106, 71, T_SAND); // Toxic Mire N-S causeway
  paintRect(93, 59, 112, 60, T_SAND); // Toxic Mire W-E road from Bridge 6

  // 9. Mark Bridges spanning water channels
  const markBridge = (c0, r0, c1, r1, kind) => {
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (!inBounds(c, r)) continue;
        bridgeMask[idx(c, r)] = kind; // 1 = horiz, 2 = vert
      }
    }
  };
  // Bridge 1: Bastion Haven <-> Emerald Crossing (cols 42..45, rows 46..47)
  markBridge(42, 46, 45, 47, 1);
  // Bridge 2: Emerald North Headland <-> Storm Citadel Causeway (cols 47..48, rows 26..29)
  markBridge(47, 26, 48, 29, 2);
  // Bridge 3: Emerald Mainland <-> Emerald Grove Island (cols 66..67, rows 50..53)
  markBridge(66, 50, 67, 53, 2);
  // Bridge 4: Emerald Crossing <-> Scorched Dunes (cols 91..94, rows 35..36)
  markBridge(91, 35, 94, 36, 1);
  // Bridge 5: Scorched Dunes <-> Toxic Mire (cols 103..104, rows 40..43)
  markBridge(103, 40, 104, 43, 2);
  // Bridge 6: Emerald Grove Island <-> Toxic Mire (cols 89..92, rows 59..60)
  markBridge(89, 59, 92, 60, 1);

  // 10. Compute Solid Grid from terrain + bridges + plateau cliff borders
  for (let r = 0; r < OVERWORLD_ROWS; r++) {
    for (let c = 0; c < OVERWORLD_COLS; c++) {
      const i = idx(c, r);
      const t = terrain[i];
      if (bridgeMask[i] > 0) {
        solidGrid[i] = SOLID_NONE;
      } else if (t === T_WATER) {
        solidGrid[i] = SOLID_WATER;
      } else if (t === T_CLIFF_WALL) {
        solidGrid[i] = SOLID_WALL;
      } else {
        solidGrid[i] = SOLID_NONE;
      }
    }
  }

  // Block outer stone edges of elevated plateaus (except passes & ramps) so player can't walk off cliff rims
  const blockPlateauBorder = (c0, r0, c1, r1, allowSidePass = true) => {
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = idx(c, r);
        if (terrain[i] !== T_CLIFF_TOP) continue;
        const onRim = r === r0 || c === c0 || c === c1;
        if (!onRim) continue;
        // Leave East/West passes open at rows 16..18
        if (allowSidePass && (c === c0 || c === c1) && r >= 16 && r <= 18) continue;
        solidGrid[i] = SOLID_WALL;
      }
    }
  };
  blockPlateauBorder(7, 6, 31, 25);
  blockPlateauBorder(40, 6, 56, 20);
  blockPlateauBorder(64, 6, 88, 23);
  blockPlateauBorder(99, 7, 113, 15, false);

  return { terrain, bridgeMask, rampMask, solidGrid };
}

function buildWaterAndBridgeOverlays(terrain, bridgeMask) {
  const waterDecor = [];
  const groundOverlays = [];
  const foamTiles = [];
  const idx = (c, r) => r * OVERWORLD_COLS + c;
  const isLand = (c, r) => {
    if (c < 0 || r < 0 || c >= OVERWORLD_COLS || r >= OVERWORLD_ROWS) return false;
    return terrain[idx(c, r)] !== T_WATER;
  };

  // Track shoreline water tiles for masked animated water foam in fillBackground
  for (let r = 1; r < OVERWORLD_ROWS - 1; r++) {
    for (let c = 1; c < OVERWORLD_COLS - 1; c++) {
      const i = idx(c, r);
      if (terrain[i] !== T_WATER || bridgeMask[i] > 0) continue;
      const n = isLand(c, r - 1);
      const s = isLand(c, r + 1);
      const w = isLand(c - 1, r);
      const e = isLand(c + 1, r);
      const nw = isLand(c - 1, r - 1);
      const ne = isLand(c + 1, r - 1);
      const sw = isLand(c - 1, r + 1);
      const se = isLand(c + 1, r + 1);
      if (n || s || w || e || nw || ne || sw || se) {
        foamTiles.push({
          col: c,
          row: r,
          n,
          s,
          w,
          e,
          nw,
          ne,
          sw,
          se,
          phase: ((c * 7 + r * 13) % 8),
        });
      }
    }
  }

  // Animated water rocks in open water / coastlines (ts_water_rock_1..4)
  const rockSpots = [
    [12, 67, 2], [22, 66, 3], [32, 68, 1], [3, 52, 4], [3, 38, 2],
    [43, 58, 1], [44, 52, 3], [43, 41, 2], [44, 34, 4], [37, 29, 3],
    [36, 9, 2], [59, 9, 4], [59, 26, 2], [82, 39, 1], [84, 40, 3],
    [52, 51, 2], [60, 52, 4], [74, 51, 3], [83, 52, 1], [89, 58, 2],
    [70, 67, 4], [91, 22, 3], [3, 18, 2], [18, 2, 1], [76, 2, 3],
    [92, 30, 2], [97, 41, 3], [110, 41, 1], [117, 24, 4], [117, 57, 2],
    [100, 51, 3], [110, 64, 1], [96, 70, 4], [105, 77, 2],
  ];
  for (let i = 0; i < rockSpots.length; i++) {
    const [c, r, variant] = rockSpots[i];
    if (terrain[idx(c, r)] !== T_WATER || bridgeMask[idx(c, r)] > 0) continue;
    waterDecor.push({
      id: `wrock_${i}`,
      kind: 'water_rock',
      spriteId: `ts_water_rock_${variant}`,
      wx: c * TILE_SIZE + 16,
      wz: r * TILE_SIZE + 16,
      wy: 0,
      scale: 0.5,
      anchor: 'center',
      frameIdx: i % 8,
      frameCount: 8,
      fps: 7,
      phase: i * 0.43,
    });
  }

  // Bridges (drawn on ground layer after waterDecor, before actors!)
  // Bridge 1: Bastion Haven <-> Emerald Crossing (cols 42..45, rows 46..47)
  for (let c = 42; c <= 45; c++) {
    groundOverlays.push({
      id: `bshad_w_${c}`,
      kind: 'bridge_shadow',
      spriteId: 'ts_bridge_shadow_tile',
      wx: c * TILE_SIZE,
      wz: 48 * TILE_SIZE - 4,
      wy: 0,
      scale: 0.5,
      anchor: 'topLeft',
      frameIdx: 0,
    });
  }
  for (const bz of [46 * TILE_SIZE + 16, 47 * TILE_SIZE + 16]) {
    groundOverlays.push(
      {
        id: `bridge_w_a_${bz}`,
        kind: 'bridge_h',
        spriteId: 'ts_bridge_h',
        wx: 42 * TILE_SIZE + 30,
        wz: bz,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      },
      {
        id: `bridge_w_b_${bz}`,
        kind: 'bridge_h',
        spriteId: 'ts_bridge_h',
        wx: 45 * TILE_SIZE + 2,
        wz: bz,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      }
    );
  }

  // Bridge 2: Storm Citadel Causeway (cols 47..48, rows 26..29)
  for (const bx of [47 * TILE_SIZE + 16, 48 * TILE_SIZE + 16]) {
    groundOverlays.push(
      {
        id: `bridge_n_a_${bx}`,
        kind: 'bridge_v',
        spriteId: 'ts_bridge_v',
        wx: bx,
        wz: 26 * TILE_SIZE + 34,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      },
      {
        id: `bridge_n_b_${bx}`,
        kind: 'bridge_v',
        spriteId: 'ts_bridge_v',
        wx: bx,
        wz: 29 * TILE_SIZE - 4,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      }
    );
  }

  // Bridge 3: Emerald Grove Island (cols 66..67, rows 50..53)
  for (const bx of [66 * TILE_SIZE + 16, 67 * TILE_SIZE + 16]) {
    groundOverlays.push(
      {
        id: `bridge_i_a_${bx}`,
        kind: 'bridge_v',
        spriteId: 'ts_bridge_v',
        wx: bx,
        wz: 50 * TILE_SIZE + 34,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      },
      {
        id: `bridge_i_b_${bx}`,
        kind: 'bridge_v',
        spriteId: 'ts_bridge_v',
        wx: bx,
        wz: 53 * TILE_SIZE - 4,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      }
    );
  }

  // Bridge 4: Emerald Crossing East <-> Scorched Dunes (cols 91..94, rows 35..36)
  for (let c = 91; c <= 94; c++) {
    groundOverlays.push({
      id: `bshad_sd_${c}`,
      kind: 'bridge_shadow',
      spriteId: 'ts_bridge_shadow_tile',
      wx: c * TILE_SIZE,
      wz: 37 * TILE_SIZE - 4,
      wy: 0,
      scale: 0.5,
      anchor: 'topLeft',
      frameIdx: 0,
    });
  }
  for (const bz of [35 * TILE_SIZE + 16, 36 * TILE_SIZE + 16]) {
    groundOverlays.push(
      {
        id: `bridge_sd_a_${bz}`,
        kind: 'bridge_h',
        spriteId: 'ts_bridge_h',
        wx: 91 * TILE_SIZE + 30,
        wz: bz,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      },
      {
        id: `bridge_sd_b_${bz}`,
        kind: 'bridge_h',
        spriteId: 'ts_bridge_h',
        wx: 94 * TILE_SIZE + 2,
        wz: bz,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      }
    );
  }

  // Bridge 5: Scorched Dunes <-> Toxic Mire (cols 103..104, rows 40..43)
  for (const bx of [103 * TILE_SIZE + 16, 104 * TILE_SIZE + 16]) {
    groundOverlays.push(
      {
        id: `bridge_tm_v_a_${bx}`,
        kind: 'bridge_v',
        spriteId: 'ts_bridge_v',
        wx: bx,
        wz: 40 * TILE_SIZE + 34,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      },
      {
        id: `bridge_tm_v_b_${bx}`,
        kind: 'bridge_v',
        spriteId: 'ts_bridge_v',
        wx: bx,
        wz: 43 * TILE_SIZE - 4,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      }
    );
  }

  // Bridge 6: Emerald Grove Island <-> Toxic Mire (cols 89..92, rows 59..60)
  for (let c = 89; c <= 92; c++) {
    groundOverlays.push({
      id: `bshad_tm_${c}`,
      kind: 'bridge_shadow',
      spriteId: 'ts_bridge_shadow_tile',
      wx: c * TILE_SIZE,
      wz: 61 * TILE_SIZE - 4,
      wy: 0,
      scale: 0.5,
      anchor: 'topLeft',
      frameIdx: 0,
    });
  }
  for (const bz of [59 * TILE_SIZE + 16, 60 * TILE_SIZE + 16]) {
    groundOverlays.push(
      {
        id: `bridge_tm_h_a_${bz}`,
        kind: 'bridge_h',
        spriteId: 'ts_bridge_h',
        wx: 89 * TILE_SIZE + 30,
        wz: bz,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      },
      {
        id: `bridge_tm_h_b_${bz}`,
        kind: 'bridge_h',
        spriteId: 'ts_bridge_h',
        wx: 92 * TILE_SIZE + 2,
        wz: bz,
        wy: 0,
        scale: 0.5,
        anchor: 'center',
        frameIdx: 0,
      }
    );
  }

  return { waterDecor, groundOverlays, foamTiles };
}

function createPropSpec(id, spriteId, wx, wz, opts = {}) {
  return {
    id,
    kind: opts.kind || 'sprite',
    spriteId,
    wx,
    wz,
    wy: 0,
    scale: opts.scale,
    anchor: opts.anchor || 'bottomCenter',
    flipX: Boolean(opts.flipX),
    frameIdx: opts.frameIdx || 0,
    frameCount: opts.frameCount || 1,
    fps: opts.fps || 0,
    phase: opts.phase || 0,
    radius: opts.radius || 0,
    shadowRx: opts.shadowRx ?? 14,
    shadowRy: opts.shadowRy ?? 5,
    homeWx: wx,
    homeWz: wz,
    wanderTimer: opts.wanderTimer || 0,
  };
}

function buildOverworldContent() {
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

  // --- CHESTS (Overworld) ---
  const chests = [
    {
      id: 'chest_ec_grove',
      kind: 'treasure',
      spriteId: 'dungeon_chest_treasure',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 1860,
      wz: 1245,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      frameIdx: 0,
      loot: { coins: 40, xp: 45, heart: true, mana: false },
    },
    {
      id: 'chest_ec_island',
      kind: 'treasure',
      spriteId: 'dungeon_chest_treasure',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 2420,
      wz: 1960,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      frameIdx: 0,
      loot: { coins: 65, xp: 75, heart: true, mana: true },
    },
    {
      id: 'chest_ao_mine',
      kind: 'treasure',
      spriteId: 'dungeon_chest_treasure',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 880,
      wz: 440,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      frameIdx: 0,
      loot: { coins: 70, xp: 80, heart: false, mana: true },
    },
    {
      id: 'chest_ao_mimic',
      kind: 'mimic',
      spriteId: 'dungeon_chest_mimic',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 320,
      wz: 320,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      hp: 85,
      maxHp: 85,
      flashTimer: 0,
      frameIdx: 0,
      loot: { coins: 85, xp: 95, heart: true, mana: true },
    },
    {
      id: 'chest_fr_vault',
      kind: 'treasure',
      spriteId: 'dungeon_chest_treasure',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 2770,
      wz: 330,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      frameIdx: 0,
      loot: { coins: 90, xp: 110, heart: true, mana: true },
    },
    {
      id: 'chest_fr_mimic',
      kind: 'mimic',
      spriteId: 'dungeon_chest_mimic',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 2150,
      wz: 480,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      hp: 105,
      maxHp: 105,
      flashTimer: 0,
      frameIdx: 0,
      loot: { coins: 105, xp: 120, heart: true, mana: true },
    },
    {
      id: 'chest_sc_west',
      kind: 'treasure',
      spriteId: 'dungeon_chest_treasure',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 1345,
      wz: 295,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      frameIdx: 0,
      loot: { coins: 110, xp: 130, heart: true, mana: true },
    },
    {
      id: 'chest_sc_east',
      kind: 'treasure',
      spriteId: 'dungeon_chest_treasure',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 1725,
      wz: 295,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      frameIdx: 0,
      loot: { coins: 110, xp: 130, heart: true, mana: true },
    },
    {
      id: 'chest_sd_mesa',
      kind: 'treasure',
      spriteId: 'dungeon_chest_treasure',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 3408,
      wz: 320,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      frameIdx: 0,
      rarityHint: 'rare',
      loot: { coins: 120, xp: 140, heart: true, mana: true, gearRarity: 'rare' },
    },
    {
      id: 'chest_sd_east',
      kind: 'treasure',
      spriteId: 'dungeon_chest_treasure',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 3616,
      wz: 1024,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      frameIdx: 0,
      loot: { coins: 105, xp: 125, heart: false, mana: true },
    },
    {
      id: 'chest_tm_bog',
      kind: 'treasure',
      spriteId: 'dungeon_chest_treasure',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 3584,
      wz: 2224,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      frameIdx: 0,
      rarityHint: 'rare',
      loot: { coins: 130, xp: 150, heart: true, mana: true, gearRarity: 'rare' },
    },
    {
      id: 'chest_tm_mimic',
      kind: 'mimic',
      spriteId: 'dungeon_chest_mimic',
      scale: 2.0,
      anchor: 'bottomCenter',
      wx: 3104,
      wz: 1520,
      radius: 14,
      shadowRx: 14,
      shadowRy: 5,
      opened: false,
      triggered: false,
      hp: 130,
      maxHp: 130,
      flashTimer: 0,
      frameIdx: 0,
      loot: { coins: 140, xp: 160, heart: true, mana: true },
    },
  ];

  // --- BASTION HAVEN VILLAGE NPCS (3) ---
  const YAW_STEP = (Math.PI * 2) / 24;
  const snapNpcYaw = (rad) => {
    if (!Number.isFinite(rad)) return Math.PI / 3;
    let a = rad % (Math.PI * 2);
    if (a <= -Math.PI) a += Math.PI * 2;
    else if (a > Math.PI) a -= Math.PI * 2;
    let snapped = Math.round(a / YAW_STEP) * YAW_STEP;
    if (snapped <= -Math.PI + 1e-6) snapped = Math.PI;
    else if (snapped > Math.PI) snapped -= Math.PI * 2;
    return snapped;
  };

  const makeNpcIdlePose = (t, face, yaw = undefined) => {
    const b = Math.sin(t * 2.2);
    const hasYaw = typeof yaw === 'number' && Number.isFinite(yaw);
    return {
      ...STAND,
      face: hasYaw ? 1 : face,
      ...(hasYaw ? { yaw } : {}),
      crouch: 1.5 + b * 0.6,
      lean: 0.5 + b * 0.3,
      fx: 9,
      fy: -21 + b * 0.9,
      bx: 4,
      by: -19 - b * 0.6,
      ffx: 5,
      ffy: -4,
      fbx: -5,
      fby: -4,
      sa: -1.1 + b * 0.04,
    };
  };

  const garinYaw = snapNpcYaw(Math.PI * 0.35);
  const lyraYaw = snapNpcYaw(Math.PI * 0.65);
  const vaneYaw = snapNpcYaw(Math.PI * 0.35);

  const npcs = [
    {
      id: 'npc_blacksmith',
      role: 'blacksmith',
      name: 'Ferreiro Garin',
      title: 'Master Forger',
      wx: 416,
      wz: 1418,
      wy: 0,
      face: 1,
      yaw: garinYaw,
      defaultYaw: garinYaw,
      radius: 10,
      interactRadius: 48,
      questIcon: 'anvil',
      pose: makeNpcIdlePose(0, 1, garinYaw),
    },
    {
      id: 'npc_alchemist',
      role: 'alchemist',
      name: 'Alquimista Lyra',
      title: 'Potion Brewer',
      wx: 724,
      wz: 1418,
      wy: 0,
      face: -1,
      yaw: lyraYaw,
      defaultYaw: lyraYaw,
      radius: 10,
      interactRadius: 48,
      questIcon: 'potion',
      pose: makeNpcIdlePose(1.1, 1, lyraYaw),
    },
    {
      id: 'npc_commander',
      role: 'commander',
      name: 'Comandante Vane',
      title: 'Bastion Guard',
      wx: 576,
      wz: 1456,
      wy: 0,
      face: 1,
      yaw: vaneYaw,
      defaultYaw: vaneYaw,
      radius: 10,
      interactRadius: 48,
      questIcon: 'quest',
      pose: makeNpcIdlePose(2.3, 1, vaneYaw),
    },
  ];

  // --- MONSTER CAMPS & TRAINING DUMMY ---
  const campSpawns = [
    // Bastion Haven Training Dummy (safe sparring!)
    {
      id: 'bh_dummy',
      campId: 'bastion_training',
      kind: 'dummy',
      name: 'Training Dummy',
      wx: 680,
      wz: 1560,
      aggroRadius: 0,
      leashRadius: 0,
      levelScale: 1.0,
    },
    // Emerald Crossing Camps (Slimes, Archers, Ghosts, Skulls, Skeletons)
    { id: 'ec_1a', campId: 'ec_west_glade', kind: 'slime', name: 'Emerald Slime', wx: 1740, wz: 1420, aggroRadius: 270, leashRadius: 460, levelScale: 1.0 },
    { id: 'ec_1b', campId: 'ec_west_glade', kind: 'archer', name: 'Briar Archer', wx: 1805, wz: 1480, aggroRadius: 270, leashRadius: 460, levelScale: 1.0 },
    { id: 'ec_1c', campId: 'ec_west_glade', kind: 'skeleton', name: 'Skeletal Vanguard', wx: 1780, wz: 1350, aggroRadius: 270, leashRadius: 460, levelScale: 1.0 },

    { id: 'ec_2a', campId: 'ec_forest_cross', kind: 'skeleton', name: 'Skeletal Vanguard', wx: 2210, wz: 1310, aggroRadius: 270, leashRadius: 460, levelScale: 1.1 },
    { id: 'ec_2b', campId: 'ec_forest_cross', kind: 'archer', name: 'Forest Marksman', wx: 2280, wz: 1370, aggroRadius: 270, leashRadius: 460, levelScale: 1.1 },
    { id: 'ec_2c', campId: 'ec_forest_cross', kind: 'slime', name: 'Acid Ooze', wx: 2240, wz: 1250, aggroRadius: 270, leashRadius: 460, levelScale: 1.1 },

    { id: 'ec_3a', campId: 'ec_north_trail', kind: 'ghost', name: 'Mist Phantom', wx: 2390, wz: 1170, aggroRadius: 270, leashRadius: 460, levelScale: 1.2 },
    { id: 'ec_3b', campId: 'ec_north_trail', kind: 'archer', name: 'Glade Stalker', wx: 2470, wz: 1190, aggroRadius: 270, leashRadius: 460, levelScale: 1.2 },

    { id: 'ec_4a', campId: 'ec_island_ruins', kind: 'slime', name: 'Venom Slime', wx: 2270, wz: 1910, aggroRadius: 270, leashRadius: 460, levelScale: 1.25 },
    { id: 'ec_4b', campId: 'ec_island_ruins', kind: 'archer', name: 'Island Deadeye', wx: 2345, wz: 1970, aggroRadius: 270, leashRadius: 460, levelScale: 1.25 },
    { id: 'ec_4c', campId: 'ec_island_ruins', kind: 'cultist', name: 'Grove Warlock', wx: 2390, wz: 1890, aggroRadius: 270, leashRadius: 460, levelScale: 1.25, elite: true },

    // Ashen Outpost Camps (Elites, Summoners, Archers, Slimes, Ghosts)
    { id: 'ao_1a', campId: 'ao_south_camp', kind: 'skeleton', name: 'Ashen Skeleton', wx: 440, wz: 700, aggroRadius: 270, leashRadius: 460, levelScale: 1.25 },
    { id: 'ao_1b', campId: 'ao_south_camp', kind: 'archer', name: 'Cinder Bowman', wx: 510, wz: 740, aggroRadius: 270, leashRadius: 460, levelScale: 1.25 },
    { id: 'ao_1c', campId: 'ao_south_camp', kind: 'slime', name: 'Cinder Slime', wx: 460, wz: 640, aggroRadius: 270, leashRadius: 460, levelScale: 1.25 },

    { id: 'ao_2a', campId: 'ao_mine_camp', kind: 'summoner', name: 'Ashen Summoner', wx: 770, wz: 550, aggroRadius: 270, leashRadius: 460, levelScale: 1.4, elite: true },
    { id: 'ao_2b', campId: 'ao_mine_camp', kind: 'archer', name: 'Mine Sniper', wx: 850, wz: 590, aggroRadius: 270, leashRadius: 460, levelScale: 1.35 },
    { id: 'ao_2c', campId: 'ao_mine_camp', kind: 'skull', name: 'Cinder Skull', wx: 810, wz: 490, aggroRadius: 270, leashRadius: 460, levelScale: 1.35 },

    { id: 'ao_3a', campId: 'ao_crypt_guard', kind: 'skeleton', name: 'Crypt Sentinel', wx: 490, wz: 520, aggroRadius: 270, leashRadius: 460, levelScale: 1.45, elite: true },
    { id: 'ao_3b', campId: 'ao_crypt_guard', kind: 'ghost', name: 'Crypt Wraith', wx: 360, wz: 520, aggroRadius: 270, leashRadius: 460, levelScale: 1.4 },

    // Frostwatch Ridge Camps
    { id: 'fr_1a', campId: 'fr_ridge_entry', kind: 'ghost', name: 'Frost Wraith', wx: 2330, wz: 660, aggroRadius: 270, leashRadius: 460, levelScale: 1.45 },
    { id: 'fr_1b', campId: 'fr_ridge_entry', kind: 'archer', name: 'Rime Marksman', wx: 2410, wz: 690, aggroRadius: 270, leashRadius: 460, levelScale: 1.45 },
    { id: 'fr_1c', campId: 'fr_ridge_entry', kind: 'cultist', name: 'Glacial Cultist', wx: 2370, wz: 600, aggroRadius: 270, leashRadius: 460, levelScale: 1.45 },

    { id: 'fr_2a', campId: 'fr_ruin_village', kind: 'summoner', name: 'Glacial Summoner', wx: 2660, wz: 580, aggroRadius: 270, leashRadius: 460, levelScale: 1.6, elite: true },
    { id: 'fr_2b', campId: 'fr_ruin_village', kind: 'slime', name: 'Rime Ooze', wx: 2720, wz: 630, aggroRadius: 270, leashRadius: 460, levelScale: 1.55 },
    { id: 'fr_2c', campId: 'fr_ruin_village', kind: 'skeleton', name: 'Rime Guard', wx: 2620, wz: 640, aggroRadius: 270, leashRadius: 460, levelScale: 1.55 },

    { id: 'fr_3a', campId: 'fr_catacomb_guard', kind: 'ghost', name: 'Glacial Phantom', wx: 2450, wz: 460, aggroRadius: 270, leashRadius: 460, levelScale: 1.65, elite: true },
    { id: 'fr_3b', campId: 'fr_catacomb_guard', kind: 'archer', name: 'Frost Ranger', wx: 2650, wz: 470, aggroRadius: 270, leashRadius: 460, levelScale: 1.6 },

    // Storm Citadel Camps
    { id: 'sc_1a', campId: 'sc_causeway', kind: 'skeleton', name: 'Storm Guard', wx: 1495, wz: 565, aggroRadius: 270, leashRadius: 460, levelScale: 1.8, elite: true },
    { id: 'sc_1b', campId: 'sc_causeway', kind: 'archer', name: 'Storm Sniper', wx: 1580, wz: 565, aggroRadius: 270, leashRadius: 460, levelScale: 1.75 },
    { id: 'sc_1c', campId: 'sc_causeway', kind: 'summoner', name: 'Tempest Summoner', wx: 1536, wz: 500, aggroRadius: 270, leashRadius: 460, levelScale: 1.8 },

    { id: 'sc_2a', campId: 'sc_west_guard', kind: 'ghost', name: 'Storm Phantom', wx: 1380, wz: 485, aggroRadius: 270, leashRadius: 460, levelScale: 1.9, elite: true },
    { id: 'sc_2b', campId: 'sc_west_guard', kind: 'skull', name: 'Tempest Skull', wx: 1340, wz: 530, aggroRadius: 270, leashRadius: 460, levelScale: 1.85 },

    { id: 'sc_3a', campId: 'sc_east_guard', kind: 'summoner', name: 'Arcane Herald', wx: 1690, wz: 485, aggroRadius: 270, leashRadius: 460, levelScale: 1.9, elite: true },
    { id: 'sc_3b', campId: 'sc_east_guard', kind: 'skeleton', name: 'Citadel Champion', wx: 1730, wz: 530, aggroRadius: 270, leashRadius: 460, levelScale: 1.85 },

    // Scorched Dunes Camps
    { id: 'sd_1a', campId: 'sd_west_dunes', kind: 'archer', name: 'Dune Marksman', wx: 3200, wz: 920, aggroRadius: 270, leashRadius: 460, levelScale: 1.6 },
    { id: 'sd_1b', campId: 'sd_west_dunes', kind: 'skeleton', name: 'Sunbleached Raider', wx: 3260, wz: 960, aggroRadius: 270, leashRadius: 460, levelScale: 1.6 },
    { id: 'sd_1c', campId: 'sd_west_dunes', kind: 'slime', name: 'Scorch Ooze', wx: 3230, wz: 880, aggroRadius: 270, leashRadius: 460, levelScale: 1.6 },

    { id: 'sd_2a', campId: 'sd_east_oasis', kind: 'summoner', name: 'Solar Warlock', wx: 3520, wz: 860, aggroRadius: 270, leashRadius: 460, levelScale: 1.75, elite: true },
    { id: 'sd_2b', campId: 'sd_east_oasis', kind: 'archer', name: 'Oasis Deadeye', wx: 3570, wz: 955, aggroRadius: 270, leashRadius: 460, levelScale: 1.7 },

    { id: 'sd_3a', campId: 'sd_mesa_summit', kind: 'ghost', name: 'Mirage Wraith', wx: 3320, wz: 380, aggroRadius: 270, leashRadius: 460, levelScale: 1.85, elite: true },
    { id: 'sd_3b', campId: 'sd_mesa_summit', kind: 'skeleton', name: 'Sandstone Warden', wx: 3480, wz: 380, aggroRadius: 270, leashRadius: 460, levelScale: 1.8, elite: true },

    // Toxic Mire Camps
    { id: 'tm_1a', campId: 'tm_west_bog', kind: 'slime', name: 'Blight Ooze', wx: 3120, wz: 1760, aggroRadius: 270, leashRadius: 460, levelScale: 1.7 },
    { id: 'tm_1b', campId: 'tm_west_bog', kind: 'archer', name: 'Mire Stalker', wx: 3190, wz: 1810, aggroRadius: 270, leashRadius: 460, levelScale: 1.7 },
    { id: 'tm_1c', campId: 'tm_west_bog', kind: 'slime', name: 'Plague Glob', wx: 3110, wz: 1840, aggroRadius: 270, leashRadius: 460, levelScale: 1.75, elite: true },

    { id: 'tm_2a', campId: 'tm_east_bog', kind: 'summoner', name: 'Bog Necromancer', wx: 3500, wz: 1580, aggroRadius: 270, leashRadius: 460, levelScale: 1.85, elite: true },
    { id: 'tm_2b', campId: 'tm_east_bog', kind: 'slime', name: 'Venom Slime', wx: 3560, wz: 1640, aggroRadius: 270, leashRadius: 460, levelScale: 1.8 },

    { id: 'tm_3a', campId: 'tm_south_bog', kind: 'ghost', name: 'Mire Specter', wx: 3310, wz: 2170, aggroRadius: 270, leashRadius: 460, levelScale: 1.9, elite: true },
    { id: 'tm_3b', campId: 'tm_south_bog', kind: 'summoner', name: 'Rot Conjurer', wx: 3410, wz: 2200, aggroRadius: 270, leashRadius: 460, levelScale: 1.9, elite: true },
  ];

  // --- DESTRUCTIBLES (Barrels & Crates) ---
  const destructibles = [
    { id: 'ow_dest_1', kind: 'crate', wx: 730, wz: 1545, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_2', kind: 'crate', wx: 755, wz: 1565, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_3', kind: 'barrel', wx: 1755, wz: 1400, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_4', kind: 'crate', wx: 1935, wz: 1410, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_5', kind: 'barrel', wx: 2245, wz: 1340, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_6', kind: 'crate', wx: 2300, wz: 1955, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_7', kind: 'barrel', wx: 455, wz: 685, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_8', kind: 'barrel', wx: 790, wz: 525, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_9', kind: 'crate', wx: 830, wz: 565, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_10', kind: 'barrel', wx: 2385, wz: 645, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_11', kind: 'crate', wx: 2685, wz: 605, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_12', kind: 'barrel', wx: 1500, wz: 540, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_13', kind: 'barrel', wx: 1575, wz: 540, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_14', kind: 'crate', wx: 3290, wz: 920, radius: 14, hp: 22, maxHp: 22 },
    { id: 'ow_dest_15', kind: 'barrel', wx: 3440, wz: 790, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_16', kind: 'crate', wx: 3320, wz: 1680, radius: 14, hp: 22, maxHp: 22 },
    { id: 'ow_dest_17', kind: 'barrel', wx: 3460, wz: 2150, radius: 14, hp: 24, maxHp: 24 },
  ];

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

function buildTileGridAndMinimap(terrain, bridgeMask, solidGrid) {
  const total = OVERWORLD_COLS * OVERWORLD_ROWS;
  const tileGrid = new Array(total);
  const minimapColors = new Uint32Array(total);

  const idx = (c, r) => r * OVERWORLD_COLS + c;
  const getT = (c, r) => (c >= 0 && r >= 0 && c < OVERWORLD_COLS && r < OVERWORLD_ROWS ? terrain[idx(c, r)] : T_WATER);
  const isLandOrPlateau = (c, r) => getT(c, r) !== T_WATER;
  const isSand = (c, r) => getT(c, r) === T_SAND;
  const isPlateau = (c, r) => {
    const t = getT(c, r);
    return t === T_CLIFF_TOP || t === T_CLIFF_WALL;
  };

  for (let r = 0; r < OVERWORLD_ROWS; r++) {
    for (let c = 0; c < OVERWORLD_COLS; c++) {
      const i = idx(c, r);
      const t = terrain[i];
      const bridge = bridgeMask[i];
      const solid = solidGrid[i] > 0;
      const wx = c * TILE_SIZE + 16;
      const wz = r * TILE_SIZE + 16;
      const regionId = resolveRegionIdAt(wx, wz);

      let kind = 'water';
      let setId = 'ts_water';
      let tileName = 'center';

      if (t === T_WATER) {
        kind = bridge > 0 ? (bridge === 1 ? 'bridge_h' : 'bridge_v') : 'water';
        setId = 'ts_water';
        tileName = 'center';
      } else if (t === T_GRASS) {
        kind = 'grass';
        setId = 'ts_grass';
        tileName = pickAutoTileName(
          isLandOrPlateau(c, r - 1),
          isLandOrPlateau(c + 1, r),
          isLandOrPlateau(c, r + 1),
          isLandOrPlateau(c - 1, r)
        );
      } else if (t === T_SAND) {
        kind = 'sand';
        setId = 'ts_sand';
        tileName = pickAutoTileName(
          isSand(c, r - 1),
          isSand(c + 1, r),
          isSand(c, r + 1),
          isSand(c - 1, r)
        );
      } else if (t === T_CLIFF_TOP) {
        kind = 'cliff_top';
        setId = 'ts_cliffs_high';
        tileName = pickAutoTileName(
          isPlateau(c, r - 1),
          isPlateau(c + 1, r),
          getT(c, r + 1) === T_CLIFF_TOP || getT(c, r + 1) === T_CLIFF_WALL || isSand(c, r + 1),
          isPlateau(c - 1, r)
        );
      } else if (t === T_CLIFF_WALL) {
        kind = 'cliff_wall';
        setId = 'ts_cliffs_high';
        const leftWall = getT(c - 1, r) === T_CLIFF_WALL;
        const rightWall = getT(c + 1, r) === T_CLIFF_WALL;
        if (!leftWall && !rightWall) tileName = 'cliff_single';
        else if (!leftWall) tileName = 'cliff_left';
        else if (!rightWall) tileName = 'cliff_right';
        else tileName = 'cliff_mid';
      }

      tileGrid[i] = { col: c, row: r, kind, setId, tileName, bridge, solid, regionId };

      // Minimap color
      if (bridge > 0) {
        minimapColors[i] = MINIMAP_PAL.bridge;
      } else if (t === T_WATER) {
        const nearShore = isLandOrPlateau(c - 1, r) || isLandOrPlateau(c + 1, r) || isLandOrPlateau(c, r - 1) || isLandOrPlateau(c, r + 1);
        minimapColors[i] = nearShore ? MINIMAP_PAL.waterShallow : MINIMAP_PAL.water;
      } else if (t === T_SAND) {
        minimapColors[i] =
          regionId === 'scorched_dunes'
            ? MINIMAP_PAL.sandDesert
            : regionId === 'toxic_mire'
              ? MINIMAP_PAL.sandMire
              : MINIMAP_PAL.sand;
      } else if (t === T_CLIFF_WALL) {
        minimapColors[i] = MINIMAP_PAL.cliffWall;
      } else if (t === T_CLIFF_TOP) {
        minimapColors[i] = MINIMAP_PAL.cliffTop;
      } else if (regionId === 'ashen_outpost') {
        minimapColors[i] = MINIMAP_PAL.grassAsh;
      } else if (regionId === 'frostwatch_ridge') {
        minimapColors[i] = MINIMAP_PAL.grassFrost;
      } else if (regionId === 'storm_citadel') {
        minimapColors[i] = MINIMAP_PAL.grassStorm;
      } else if (regionId === 'toxic_mire') {
        minimapColors[i] = MINIMAP_PAL.grassMire;
      } else if (regionId === 'scorched_dunes') {
        minimapColors[i] = MINIMAP_PAL.sandDesert;
      } else if (regionId === 'emerald_crossing') {
        minimapColors[i] = MINIMAP_PAL.grassEmerald;
      } else {
        minimapColors[i] = MINIMAP_PAL.grassHaven;
      }
    }
  }

  return { tileGrid, minimapColors };
}

function applyRegionTintToRect(bgBuffer, x0, y0, w, h, tintCol, weight) {
  for (let y = y0; y < y0 + h; y++) {
    const rowOff = y * OVERWORLD_WIDTH + x0;
    for (let x = 0; x < w; x++) {
      bgBuffer[rowOff + x] = mix(bgBuffer[rowOff + x], tintCol, weight) >>> 0;
    }
  }
}

function bakeOverworldBuffer(bgBuffer, tileGrid, terrain) {
  const assetsOk = isAssetsLoaded();
  const bgFrame = { w: OVERWORLD_WIDTH, h: OVERWORLD_HEIGHT, color: bgBuffer, light: null };
  const waterBuf = assetsOk ? getTile('ts_water', 'center', 0, 0.5) : null;
  const grassCenterBuf = assetsOk ? getTile('ts_grass', 'center', 0, 0.5) : null;
  const grassTufts = assetsOk ? getSprite('ts_grass_tufts', 0, 0.5) : null;
  const sandTufts = assetsOk ? getSprite('ts_sand_tufts', 0, 0.5) : null;
  const tileShadow = assetsOk ? getSprite('ts_tile_shadow', 0, 0.5) : null;

  const tintAsh = hex('#59493f') >>> 0;
  const tintFrost = hex('#d0ecfa') >>> 0;
  const tintStorm = hex('#3d2f5e') >>> 0;
  const tintEmerald = hex('#2f7842') >>> 0;
  const tintDesert = hex('#e8a346') >>> 0;
  const tintMire = hex('#283b27') >>> 0;

  for (let r = 0; r < OVERWORLD_ROWS; r++) {
    for (let c = 0; c < OVERWORLD_COLS; c++) {
      const i = r * OVERWORLD_COLS + c;
      const spec = tileGrid[i];
      const dx = c * TILE_SIZE;
      const dy = r * TILE_SIZE;

      if (assetsOk && waterBuf) {
        // Always fill water underneath coastlines and bridges
        blitBuffer(bgFrame, waterBuf, dx, dy, { anchor: 'topLeft', clearLight: false });

        if (spec.kind === 'grass') {
          const buf = getTile('ts_grass', spec.tileName, 0, 0.5);
          if (buf) blitBuffer(bgFrame, buf, dx, dy, { anchor: 'topLeft', clearLight: false });
          if (grassTufts && spec.tileName === 'center' && rand(c, r, 11) > 0.88) {
            blitBuffer(bgFrame, grassTufts, dx + 16, dy + 22, { anchor: 'bottomCenter', clearLight: false });
          }
        } else if (spec.kind === 'sand') {
          const idxAt = (cc, rr) =>
            cc >= 0 && rr >= 0 && cc < OVERWORLD_COLS && rr < OVERWORLD_ROWS ? terrain[rr * OVERWORLD_COLS + cc] : T_WATER;
          const touchesWater =
            idxAt(c - 1, r) === T_WATER ||
            idxAt(c + 1, r) === T_WATER ||
            idxAt(c, r - 1) === T_WATER ||
            idxAt(c, r + 1) === T_WATER;
          if (grassCenterBuf && !touchesWater) {
            blitBuffer(bgFrame, grassCenterBuf, dx, dy, { anchor: 'topLeft', clearLight: false });
          }
          const buf = getTile('ts_sand', spec.tileName, 0, 0.5);
          if (buf) blitBuffer(bgFrame, buf, dx, dy, { anchor: 'topLeft', clearLight: false });
          if (sandTufts && spec.tileName === 'center' && rand(c, r, 23) > 0.9) {
            blitBuffer(bgFrame, sandTufts, dx + 16, dy + 20, { anchor: 'bottomCenter', clearLight: false });
          }
        } else if (spec.kind === 'cliff_top' || spec.kind === 'cliff_wall') {
          if (grassCenterBuf) {
            blitBuffer(bgFrame, grassCenterBuf, dx, dy, { anchor: 'topLeft', clearLight: false });
          }
          if (spec.kind === 'cliff_wall' && tileShadow) {
            blitBuffer(bgFrame, tileShadow, dx + 16, dy + 20, { anchor: 'center', clearLight: false });
          }
          const buf = getTile('ts_cliffs_high', spec.tileName, 0, 0.5);
          if (buf) blitBuffer(bgFrame, buf, dx, dy, { anchor: 'topLeft', clearLight: false });
        }

        // Subtle regional palette grade on land tiles
        if (terrain[i] !== T_WATER) {
          if (spec.regionId === 'ashen_outpost') {
            applyRegionTintToRect(bgBuffer, dx, dy, TILE_SIZE, TILE_SIZE, tintAsh, spec.kind === 'sand' ? 0.16 : 0.24);
          } else if (spec.regionId === 'frostwatch_ridge') {
            applyRegionTintToRect(bgBuffer, dx, dy, TILE_SIZE, TILE_SIZE, tintFrost, spec.kind === 'sand' ? 0.18 : 0.28);
          } else if (spec.regionId === 'storm_citadel') {
            applyRegionTintToRect(bgBuffer, dx, dy, TILE_SIZE, TILE_SIZE, tintStorm, spec.kind === 'sand' ? 0.18 : 0.26);
          } else if (spec.regionId === 'scorched_dunes') {
            applyRegionTintToRect(bgBuffer, dx, dy, TILE_SIZE, TILE_SIZE, tintDesert, 0.2);
          } else if (spec.regionId === 'toxic_mire') {
            applyRegionTintToRect(bgBuffer, dx, dy, TILE_SIZE, TILE_SIZE, tintMire, spec.kind === 'sand' ? 0.28 : 0.38);
          } else if (spec.regionId === 'emerald_crossing' && spec.kind === 'grass') {
            applyRegionTintToRect(bgBuffer, dx, dy, TILE_SIZE, TILE_SIZE, tintEmerald, 0.08);
          }
        }
      } else {
        // Fast procedural fallback colors when assets aren't loaded (e.g. Node unit tests)
        let col = FALLBACK_COLORS.waterMid;
        if (spec.bridge > 0) {
          col = FALLBACK_COLORS.bridge;
        } else if (spec.kind === 'water') {
          col = (c + r) & 1 ? FALLBACK_COLORS.waterMid : FALLBACK_COLORS.waterDeep;
        } else if (spec.kind === 'cliff_wall') {
          col = FALLBACK_COLORS.cliffWall;
        } else if (spec.kind === 'cliff_top') {
          col = FALLBACK_COLORS.cliffTop;
        } else if (spec.kind === 'sand') {
          col = spec.regionId === 'ashen_outpost'
            ? FALLBACK_COLORS.sandAsh
            : spec.regionId === 'frostwatch_ridge'
              ? FALLBACK_COLORS.sandFrost
              : spec.regionId === 'storm_citadel'
                ? FALLBACK_COLORS.sandStorm
                : spec.regionId === 'scorched_dunes'
                  ? FALLBACK_COLORS.sandDesert
                  : spec.regionId === 'toxic_mire'
                    ? FALLBACK_COLORS.sandMire
                    : FALLBACK_COLORS.sandMain;
        } else {
          col = spec.regionId === 'ashen_outpost'
            ? FALLBACK_COLORS.grassAsh
            : spec.regionId === 'frostwatch_ridge'
              ? FALLBACK_COLORS.grassFrost
              : spec.regionId === 'storm_citadel'
                ? FALLBACK_COLORS.grassStorm
                : spec.regionId === 'toxic_mire'
                  ? FALLBACK_COLORS.grassMire
                  : ((c + r) & 1 ? FALLBACK_COLORS.grassMain : FALLBACK_COLORS.grassAlt);
        }
        for (let py = 0; py < TILE_SIZE; py++) {
          bgBuffer.fill(col, (dy + py) * OVERWORLD_WIDTH + dx, (dy + py) * OVERWORLD_WIDTH + dx + TILE_SIZE);
        }
      }
    }
  }

  return assetsOk;
}

function drawShorelineFoamToSlice(bgSlice, viewX, viewY, frameW, frameH, terrain, foamTiles, frameIdx) {
  if (!isAssetsLoaded() || foamTiles.length === 0) return;
  const foamBuf = getSprite('ts_water_foam', frameIdx, 0.5);
  if (!foamBuf || !foamBuf.pixels) return;

  const fw = foamBuf.w;
  const fh = foamBuf.h;
  const fax = foamBuf.ax;
  const fay = foamBuf.ay;
  const fPx = foamBuf.pixels;

  const minCol = Math.max(0, Math.floor(viewX / TILE_SIZE) - 1);
  const maxCol = Math.min(OVERWORLD_COLS - 1, Math.floor((viewX + frameW) / TILE_SIZE) + 1);
  const minRow = Math.max(0, Math.floor(viewY / TILE_SIZE) - 1);
  const maxRow = Math.min(OVERWORLD_ROWS - 1, Math.floor((viewY + frameH) / TILE_SIZE) + 1);

  for (let i = 0; i < foamTiles.length; i++) {
    const ft = foamTiles[i];
    if (ft.col < minCol || ft.col > maxCol || ft.row < minRow || ft.row > maxRow) continue;

    // Sample the outer foam ring from an adjacent land center into this water tile only
    const tileX0 = ft.col * TILE_SIZE;
    const tileY0 = ft.row * TILE_SIZE;
    const sx0 = Math.max(0, tileX0 - viewX);
    const sx1 = Math.min(frameW, tileX0 + TILE_SIZE - viewX);
    const sy0 = Math.max(0, tileY0 - viewY);
    const sy1 = Math.min(frameH, tileY0 + TILE_SIZE - viewY);
    if (sx0 >= sx1 || sy0 >= sy1) continue;

    // Center the foam ring on the nearest cardinal/diagonal land neighbor
    const offX = ft.w ? -1 : ft.e ? 1 : ft.nw || ft.sw ? -1 : ft.ne || ft.se ? 1 : 0;
    const offY = ft.n ? -1 : ft.s ? 1 : ft.nw || ft.ne ? -1 : ft.sw || ft.se ? 1 : 0;
    const landCx = (ft.col + offX) * TILE_SIZE + 16;
    const landCy = (ft.row + offY) * TILE_SIZE + 16;

    for (let sy = sy0; sy < sy1; sy++) {
      const wy = viewY + sy;
      const fy = wy - landCy + fay;
      if (fy < 0 || fy >= fh) continue;
      const fRow = fy * fw;
      const dRow = sy * frameW;
      for (let sx = sx0; sx < sx1; sx++) {
        const wx = viewX + sx;
        const fx = wx - landCx + fax;
        if (fx < 0 || fx >= fw) continue;
        const c = fPx[fRow + fx];
        if ((c >>> 24) > 128) {
          bgSlice[dRow + sx] = c;
        }
      }
    }
  }
}

function resolveCirclePush(x, z, cx, cz, minDist) {
  const dx = x - cx;
  const dz = z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= minDist * minDist) return null;
  if (d2 < 1e-6) return { x: cx + minDist, z };
  const d = Math.sqrt(d2);
  const k = minDist / d;
  return { x: cx + dx * k, z: cz + dz * k };
}

function resolveRectPush(x, z, radius, x0, z0, x1, z1) {
  const nearestX = clamp(x, x0, x1);
  const nearestZ = clamp(z, z0, z1);
  const dx = x - nearestX;
  const dz = z - nearestZ;
  const d2 = dx * dx + dz * dz;
  if (d2 >= radius * radius) return null;

  if (d2 > 1e-6) {
    const d = Math.sqrt(d2);
    const k = radius / d;
    return { x: nearestX + dx * k, z: nearestZ + dz * k };
  }

  // Center is inside rect: push out along shallowest axis
  const left = x - x0;
  const right = x1 - x;
  const top = z - z0;
  const bot = z1 - z;
  const m = Math.min(left, right, top, bot);
  if (m === left) return { x: x0 - radius, z };
  if (m === right) return { x: x1 + radius, z };
  if (m === top) return { x, z: z0 - radius };
  return { x, z: z1 + radius };
}

/**
 * Create the persistent 3072x2304 Open World scene with 5 named regions,
 * bridges, camps, campfires, chests, destructibles, and 3 dungeon entrances.
 */
export function createOverworld() {
  const { terrain, bridgeMask, rampMask, solidGrid } = buildTerrainLayout();
  const { waterDecor, groundOverlays, foamTiles } = buildWaterAndBridgeOverlays(terrain, bridgeMask);
  const content = buildOverworldContent();
  const { tileGrid, minimapColors } = buildTileGridAndMinimap(terrain, bridgeMask, solidGrid);

  let bgBuffer = null;
  let bgBakedWithAssets = false;
  let clock = 0;

  function ensureBgBuffer() {
    const assetsNow = isAssetsLoaded();
    if (!bgBuffer) {
      bgBuffer = new Uint32Array(OVERWORLD_WIDTH * OVERWORLD_HEIGHT);
      bgBakedWithAssets = bakeOverworldBuffer(bgBuffer, tileGrid, terrain);
    } else if (!bgBakedWithAssets && assetsNow) {
      bgBakedWithAssets = bakeOverworldBuffer(bgBuffer, tileGrid, terrain);
    }
    return bgBuffer;
  }

  function clampPos(wx, wz, radius = 10) {
    const r = Math.max(2, radius || 10);
    const minBoundX = r + 4;
    const maxBoundX = OVERWORLD_WIDTH - r - 4;
    const minBoundZ = r + 4;
    const maxBoundZ = OVERWORLD_HEIGHT - r - 4;

    let x = clamp(wx, minBoundX, maxBoundX);
    let z = clamp(wz, minBoundZ, maxBoundZ);

    for (let pass = 0; pass < 3; pass++) {
      // 1. Solid tile grid check around entity
      const c0 = Math.max(0, Math.floor((x - r) / TILE_SIZE));
      const c1 = Math.min(OVERWORLD_COLS - 1, Math.floor((x + r) / TILE_SIZE));
      const r0 = Math.max(0, Math.floor((z - r) / TILE_SIZE));
      const r1 = Math.min(OVERWORLD_ROWS - 1, Math.floor((z + r) / TILE_SIZE));

      for (let tr = r0; tr <= r1; tr++) {
        for (let tc = c0; tc <= c1; tc++) {
          if (solidGrid[tr * OVERWORLD_COLS + tc] === SOLID_NONE) continue;
          const pushed = resolveRectPush(
            x,
            z,
            r,
            tc * TILE_SIZE,
            tr * TILE_SIZE,
            (tc + 1) * TILE_SIZE,
            (tr + 1) * TILE_SIZE
          );
          if (pushed) {
            x = pushed.x;
            z = pushed.z;
          }
        }
      }

      // 2. Building & prop colliders
      for (let i = 0; i < content.colliders.length; i++) {
        const c = content.colliders[i];
        if (c.disabled) continue;
        if (c.type === 'circle') {
          const minDist = (c.radius || 0) + r;
          if (Math.abs(x - c.wx) > minDist || Math.abs(z - c.wz) > minDist) continue;
          const pushed = resolveCirclePush(x, z, c.wx, c.wz, minDist);
          if (pushed) {
            x = pushed.x;
            z = pushed.z;
          }
        } else if (c.type === 'rect') {
          if (x + r < c.x0 || x - r > c.x1 || z + r < c.z0 || z - r > c.z1) continue;
          const pushed = resolveRectPush(x, z, r, c.x0, c.z0, c.x1, c.z1);
          if (pushed) {
            x = pushed.x;
            z = pushed.z;
          }
        }
      }

      x = clamp(x, minBoundX, maxBoundX);
      z = clamp(z, minBoundZ, maxBoundZ);
    }

    return { wx: x, wz: z };
  }

  function isWalkBlocked(wx, wz, radius = 4) {
    if (wx < radius || wz < radius || wx > OVERWORLD_WIDTH - radius || wz > OVERWORLD_HEIGHT - radius) {
      return true;
    }
    const c0 = Math.max(0, Math.floor((wx - radius) / TILE_SIZE));
    const c1 = Math.min(OVERWORLD_COLS - 1, Math.floor((wx + radius) / TILE_SIZE));
    const r0 = Math.max(0, Math.floor((wz - radius) / TILE_SIZE));
    const r1 = Math.min(OVERWORLD_ROWS - 1, Math.floor((wz + radius) / TILE_SIZE));
    for (let tr = r0; tr <= r1; tr++) {
      for (let tc = c0; tc <= c1; tc++) {
        if (solidGrid[tr * OVERWORLD_COLS + tc] !== SOLID_NONE) return true;
      }
    }
    for (let i = 0; i < content.colliders.length; i++) {
      const c = content.colliders[i];
      if (c.disabled) continue;
      if (c.type === 'circle') {
        const d2 = (wx - c.wx) ** 2 + (wz - c.wz) ** 2;
        if (d2 < ((c.radius || 0) + radius) ** 2) return true;
      } else if (c.type === 'rect') {
        if (wx + radius > c.x0 && wx - radius < c.x1 && wz + radius > c.z0 && wz - radius < c.z1) return true;
      }
    }
    return false;
  }

  function isWallBlocked(wx, wz, radius = 4) {
    if (wx < radius || wz < radius || wx > OVERWORLD_WIDTH - radius || wz > OVERWORLD_HEIGHT - radius) {
      return true;
    }
    const c0 = Math.max(0, Math.floor((wx - radius) / TILE_SIZE));
    const c1 = Math.min(OVERWORLD_COLS - 1, Math.floor((wx + radius) / TILE_SIZE));
    const r0 = Math.max(0, Math.floor((wz - radius) / TILE_SIZE));
    const r1 = Math.min(OVERWORLD_ROWS - 1, Math.floor((wz + radius) / TILE_SIZE));
    for (let tr = r0; tr <= r1; tr++) {
      for (let tc = c0; tc <= c1; tc++) {
        // Projectiles fly freely over water (SOLID_WATER), blocked only by walls/cliffs
        if (solidGrid[tr * OVERWORLD_COLS + tc] === SOLID_WALL) return true;
      }
    }
    for (let i = 0; i < content.colliders.length; i++) {
      const c = content.colliders[i];
      if (c.disabled || c.tag === 'campfire') continue;
      if (c.type === 'circle') {
        const d2 = (wx - c.wx) ** 2 + (wz - c.wz) ** 2;
        if (d2 < ((c.radius || 0) + radius) ** 2) return true;
      } else if (c.type === 'rect') {
        if (wx + radius > c.x0 && wx - radius < c.x1 && wz + radius > c.z0 && wz - radius < c.z1) return true;
      }
    }
    return false;
  }

  function fillBackground(bgSlice, viewX, viewY, frameW, frameH) {
    const src = ensureBgBuffer();
    const vx = Math.round(viewX || 0);
    const vy = Math.round(viewY || 0);
    const fillEdge = FALLBACK_COLORS.waterDeep;

    for (let y = 0; y < frameH; y++) {
      const sy = vy + y;
      const dRow = y * frameW;
      if (sy < 0 || sy >= OVERWORLD_HEIGHT) {
        bgSlice.fill(fillEdge, dRow, dRow + frameW);
        continue;
      }
      const sRow = sy * OVERWORLD_WIDTH;
      if (vx >= 0 && vx + frameW <= OVERWORLD_WIDTH) {
        bgSlice.set(src.subarray(sRow + vx, sRow + vx + frameW), dRow);
      } else {
        for (let x = 0; x < frameW; x++) {
          const sx = vx + x;
          bgSlice[dRow + x] = sx >= 0 && sx < OVERWORLD_WIDTH ? src[sRow + sx] : fillEdge;
        }
      }
    }

    const foamFrame = Math.floor(clock * 6) % 8;
    drawShorelineFoamToSlice(bgSlice, vx, vy, frameW, frameH, terrain, foamTiles, foamFrame);
  }

  function update(dt) {
    if (!dt || dt <= 0) return;
    clock += dt;

    for (let i = 0; i < waterDecor.length; i++) {
      const wd = waterDecor[i];
      if (wd.frameCount > 1 && wd.fps > 0) {
        wd.frameIdx = Math.floor((clock + (wd.phase || 0)) * wd.fps) % wd.frameCount;
      }
    }

    for (let i = 0; i < content.props.length; i++) {
      const p = content.props[i];
      if (p.fx?.update) {
        p.fx.update(dt);
      } else if (p.frameCount > 1 && p.fps > 0) {
        p.frameIdx = Math.floor((clock + (p.phase || 0)) * p.fps) % p.frameCount;
      }

      if (p.kind === 'sheep') {
        p.wanderTimer -= dt;
        if (p.wanderTimer <= 0) {
          p.wanderTimer = 2.2 + ((i * 0.83 + clock) % 2.4);
          const ang = (clock * 1.9 + i * 2.1) % (Math.PI * 2);
          const nextX = p.homeWx + Math.cos(ang) * 24;
          const nextZ = p.homeWz + Math.sin(ang) * 14;
          p.flipX = nextX < p.wx;
          p.wx = nextX;
          p.wz = nextZ;
        }
      }
    }

    for (let i = 0; i < content.dungeonEntrances.length; i++) {
      content.dungeonEntrances[i].fx?.update?.(dt);
    }
    for (let i = 0; i < content.poisonPools.length; i++) {
      content.poisonPools[i].fx?.update?.(dt);
    }
    for (let i = 0; i < content.chests.length; i++) {
      const c = content.chests[i];
      if (c.flashTimer > 0) c.flashTimer = Math.max(0, c.flashTimer - dt);
    }
    for (let i = 0; i < content.npcs.length; i++) {
      const npc = content.npcs[i];
      npc.pose = content.makeNpcIdlePose(clock + i * 0.9, npc.face, npc.yaw);
    }
  }

  function getRegionAt(wx, wz) {
    const id = resolveRegionIdAt(wx, wz);
    return OVERWORLD_REGIONS.find((r) => r.id === id) || OVERWORLD_REGIONS[0];
  }

  return {
    id: 'overworld',
    name: 'Kingdom of Genesis',
    isOverworld: true,
    worldWidth: OVERWORLD_WIDTH,
    worldHeight: OVERWORLD_HEIGHT,
    width: OVERWORLD_WIDTH,
    height: OVERWORLD_HEIGHT,
    cols: OVERWORLD_COLS,
    rows: OVERWORLD_ROWS,
    tileSize: TILE_SIZE,
    zScale: 1.0,
    spawnPoint: { wx: 560, wz: 1560 },
    regions: OVERWORLD_REGIONS,
    terrain,
    bridgeMask,
    rampMask,
    solidGrid,
    tileGrid,
    waterDecor,
    groundOverlays,
    terrainOverlays: groundOverlays,
    foamTiles,
    props: content.props,
    pillars: [],
    colliders: content.colliders,
    campSpawns: content.campSpawns,
    chests: content.chests,
    campfires: content.campfires,
    npcs: content.npcs,
    stash: content.stashChest,
    stashChest: content.stashChest,
    bossShrine: content.bossShrine,
    shrines: content.bossShrine ? [content.bossShrine] : [],
    stashes: content.stashChest ? [content.stashChest] : [],
    bossShrines: content.bossShrine ? [content.bossShrine] : [],
    poisonPools: content.poisonPools,
    destructibles: content.destructibles,
    dungeonEntrances: content.dungeonEntrances,
    levers: [],
    doors: [],
    spikes: [],
    buttons: [],
    activeEvent: null,
    minimapColors,
    get bgBuffer() {
      return ensureBgBuffer();
    },
    ensureBgBuffer,
    fillBackground,
    update,
    clampPos,
    isWalkBlocked,
    isWallBlocked,
    getRegionAt,
  };
}
