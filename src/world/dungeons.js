import { createFx, PAL, hex, mix, rand, clamp } from '../../vendor/pixelfx/src/core/index.js';
import * as brazierMod from '../../vendor/pixelfx/src/fx/fire/brazier.js';
import * as torchMod from '../../vendor/pixelfx/src/fx/fire/torch.js';
import * as iceCrystalMod from '../../vendor/pixelfx/src/fx/ice/ice-crystal.js';
import * as teslaCoilMod from '../../vendor/pixelfx/src/fx/lightning/tesla-coil.js';
import * as portalMod from '../../vendor/pixelfx/src/fx/arcane/portal.js';
import * as blessingMod from '../../vendor/pixelfx/src/fx/holy/blessing.js';
import { getTile, getSprite, blitBuffer, isAssetsLoaded } from '../engine/assets.js';

export const DUNGEON_COLS = 45;
export const DUNGEON_ROWS = 28;
export const DUNGEON_TILE_SIZE = 32;
export const DUNGEON_WIDTH = DUNGEON_COLS * DUNGEON_TILE_SIZE; // 1440
export const DUNGEON_HEIGHT = DUNGEON_ROWS * DUNGEON_TILE_SIZE; // 896

const SOLID_NONE = 0;
const SOLID_WALL = 2;
const SOLID_PIT = 3;
const SOLID_DOOR = 4;

export const DUNGEON_DEFS = {
  crypt_courtyard: {
    id: 'crypt_courtyard',
    name: 'Cripta do Pátio',
    subtitle: 'Ashen Courtyard Vaults',
    levelRange: 'Nv. 6–9',
    recommendedLevel: 7,
    materialId: 'bone_shard',
    encounterMaxActive: 2,
    waveSpawnIntervalSec: 4.5,
    vanguardAggroRadius: 175,
    biomeId: 'courtyard',
    bossType: 'warden',
    bossName: 'Obsidian Warden',
    levelScale: 1.3,
    bannerSprite: 'dungeon_banner_red',
    bannerTile: 'banner_red',
    spoutSprite: 'dungeon_spout_lava_compact',
    spoutFps: 4,
    pillarSprite: 'dungeon_pillar',
    floorTint: '#362620',
    floorTintWeight: 0.16,
    wallTint: '#3d2c28',
    wallTintWeight: 0.18,
    minimapFloor: '#362a29',
    minimapWall: '#171216',
    portalPalette: PAL.fire,
    // 45 columns x 28 rows
    layout: [
      '#############################################',
      '#############################################',
      '##.....##................................####',
      '##..U..##....P..........X............P...####',
      '##.....##................................####',
      '##.B.K.##.....C.........Z...........B....####',
      '##.....##................................####',
      '##.....##.......P.............P..........####',
      '##.....##................................####',
      '##.....##...B.......................K....####',
      '##.....##.........P.........P............####',
      '##.....##................................####',
      '####E################DDD#####################',
      '####E################DDD#####################',
      '###.............###.......###.............###',
      '###..C.......B..###.......###..B.......b..###',
      '###.............###.......###.........P...###',
      '###....1........###...^...###....3........###',
      '###..r..........^...........^..........L..###',
      '###.......P.....^.....1.....^.....2.......###',
      '###.............###.......###.............###',
      '###..K..........###.......###.............###',
      '###.............###..K.B..###.........M...###',
      '###....S........###.......###.............###',
      '###.............###.......###.............###',
      '###.......................................###',
      '#############################################',
      '#############################################',
    ],
  },
  frozen_catacombs: {
    id: 'frozen_catacombs',
    name: 'Catacumbas Congeladas',
    subtitle: 'Glacial Bone Vaults',
    levelRange: 'Nv. 10–13',
    recommendedLevel: 11,
    materialId: 'frost_essence',
    encounterMaxActive: 2,
    waveSpawnIntervalSec: 5.0,
    vanguardAggroRadius: 180,
    biomeId: 'crypt',
    bossType: 'lich',
    bossName: 'Glacial Arch-Lich',
    levelScale: 1.55,
    bannerSprite: 'dungeon_banner_blue',
    bannerTile: 'banner_blue',
    spoutSprite: 'dungeon_spout_water',
    spoutFps: 5,
    pillarSprite: 'dungeon_pillar_clean',
    floorTint: '#1f4978',
    floorTintWeight: 0.34,
    wallTint: '#254a73',
    wallTintWeight: 0.32,
    minimapFloor: '#243c5c',
    minimapWall: '#101829',
    portalPalette: PAL.ice,
    layout: [
      '#############################################',
      '#############################################',
      '####...............................##.....###',
      '####..P............X............P..##..U..###',
      '####...............................##.....###',
      '####......~~~......Z.....~~~....C..##.K.B.###',
      '####......~~~............~~~.......##.....###',
      '####..........P........P...........##.....###',
      '####...............................##.....###',
      '####..B.......................K....##.....###',
      '####...........P......P............##.....###',
      '####...............................##.....###',
      '#####################DDD###############E#####',
      '#####################DDD###############E#####',
      '###.............###.......###.............###',
      '###.............###.......###.............###',
      '###..L..........^.....1.....^.....2.......###',
      '###.............^...........^.............###',
      '###......P......###.......###.....P.......###',
      '###.............###..~~~..###..........3..###',
      '###....r...2....###..~~~..###.............###',
      '###.............###.......###....K........###',
      '###..M..........###.......###..........C..###',
      '###.............###...S...###..b..........###',
      '###........B..........^...........B.......###',
      '###.......................................###',
      '#############################################',
      '#############################################',
    ],
  },
  storm_sanctum: {
    id: 'storm_sanctum',
    name: 'Santuário da Tempestade',
    subtitle: 'Thunder Sanctum',
    levelRange: 'Nv. 14–17',
    recommendedLevel: 15,
    materialId: 'ember_dust',
    encounterMaxActive: 3,
    waveSpawnIntervalSec: 5.2,
    vanguardAggroRadius: 185,
    biomeId: 'sanctum',
    bossType: 'overlord',
    bossName: 'Tempest Overlord',
    levelScale: 1.85,
    bannerSprite: 'dungeon_banner_gold',
    bannerTile: 'banner_gold',
    spoutSprite: 'dungeon_spout_slime',
    spoutFps: 0,
    pillarSprite: 'dungeon_pillar_pedestal',
    floorTint: '#36225c',
    floorTintWeight: 0.3,
    wallTint: '#382459',
    wallTintWeight: 0.3,
    minimapFloor: '#2c1e4a',
    minimapWall: '#120b21',
    portalPalette: PAL.arcane,
    layout: [
      '#############################################',
      '#############################################',
      '##......##.................................##',
      '##..U...##..P............X..............P..##',
      '##......##.................................##',
      '##.B..K.##...C...........Z...........B.....##',
      '##......##.................................##',
      '##......##.......P...............P.........##',
      '##......##.................................##',
      '##......##..K.........................K....##',
      '##......##...........P.......P.............##',
      '##......##.................................##',
      '####E##########################DDD###########',
      '####E##########################DDD###########',
      '###..............###.......................##',
      '###..L.....3.....###....M.....2............##',
      '###..............###...............P.......##',
      '###......P.......^....^^^..............3...##',
      '###..............^..................b......##',
      '###..............###........P......^.......##',
      '###..............###...............^.......##',
      '###.........1....###.......................##',
      '###..............###...........2.......C...##',
      '###.....S........###.......................##',
      '###...........r....................B.......##',
      '###........................................##',
      '#############################################',
      '#############################################',
    ],
  },
  boss_rush: {
    id: 'boss_rush',
    name: 'Storm Coliseum — Boss Rush',
    subtitle: '3-Boss Gauntlet',
    biomeId: 'sanctum',
    isBossRush: true,
    weather: 'rain_storm',
    cols: 35,
    rows: 24,
    levelRange: 'Nv. 15–18',
    recommendedLevel: 16,
    materialId: 'ember_dust',
    encounterMaxActive: 1,
    waveSpawnIntervalSec: 5.5,
    vanguardAggroRadius: 240,
    bossType: 'warden',
    bossName: 'Obsidian Warden',
    levelScale: 1.5,
    bannerSprite: 'dungeon_banner_gold',
    bannerTile: 'banner_gold',
    spoutSprite: 'dungeon_spout_lava_compact',
    spoutFps: 4,
    pillarSprite: 'dungeon_pillar_pedestal',
    floorTint: '#2b1e48',
    floorTintWeight: 0.28,
    wallTint: '#342352',
    wallTintWeight: 0.28,
    minimapFloor: '#2a1d44',
    minimapWall: '#100a1d',
    portalPalette: PAL.gold,
    // 35 columns x 24 rows (1120 x 768)
    layout: [
      '###################################',
      '###################################',
      '##...............................##',
      '##...............X...............##',
      '##...............................##',
      '##..B.........................K..##',
      '##...............................##',
      '##........P.............P........##',
      '##...............Z...............##',
      '##...............................##',
      '##...............................##',
      '##...............................##',
      '##...............................##',
      '##...............................##',
      '##...............................##',
      '##........P.............P........##',
      '##...............................##',
      '##..K.........................B..##',
      '##...............S...............##',
      '##...............................##',
      '##...............................##',
      '##...............................##',
      '###################################',
      '###################################',
    ],
  },
};

const SPIKE_CYCLE = 3.2; // 0..1.6 holes, 1.6..2.05 tips, 2.05..2.2 mid, 2.2..3.05 full (active), 3.05..3.2 mid

function computeSpikeFrame(t) {
  const ph = ((t % SPIKE_CYCLE) + SPIKE_CYCLE) % SPIKE_CYCLE;
  if (ph < 1.6) return { frameIdx: 0, active: false, warning: false };
  if (ph < 2.05) return { frameIdx: 1, active: false, warning: true };
  if (ph < 2.2) return { frameIdx: 2, active: false, warning: true };
  if (ph < 3.05) return { frameIdx: 3, active: true, warning: true };
  return { frameIdx: 2, active: false, warning: true };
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

function tintRect(bgBuffer, width, x0, y0, w, h, tintCol, weight) {
  for (let y = y0; y < y0 + h; y++) {
    const rowOff = y * width + x0;
    for (let x = 0; x < w; x++) {
      bgBuffer[rowOff + x] = mix(bgBuffer[rowOff + x], tintCol, weight) >>> 0;
    }
  }
}

function bakeDungeonBuffer(bgBuffer, def, grid, doorCells, cols, rows, width, height) {
  const assetsOk = isAssetsLoaded();
  const bgFrame = { w: width, h: height, color: bgBuffer, light: null };
  const fTint = hex(def.floorTint) >>> 0;
  const wTint = hex(def.wallTint) >>> 0;

  const isWall = (c, r) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return true;
    return grid[r * cols + c] === '#';
  };
  const isDoorCell = (c, r) => doorCells.has(r * cols + c);

  const fallbackFloor = hex(def.minimapFloor) >>> 0;
  const fallbackWall = hex(def.minimapWall) >>> 0;
  const fallbackWallFace = mix(fallbackWall, hex('#4c475e') >>> 0, 0.35) >>> 0;
  const fallbackPit = hex('#08070d') >>> 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = grid[r * cols + c];
      const dx = c * DUNGEON_TILE_SIZE;
      const dy = r * DUNGEON_TILE_SIZE;

      if (assetsOk) {
        if (ch === '#') {
          const floorBelow = !isWall(c, r + 1);
          const wallBelow = isWall(c, r + 1);
          let tileName = 'brick_1';
          if (floorBelow) {
            const rv = rand(c, r, 19);
            tileName = rv > 0.85 ? 'brick_damaged' : rv > 0.68 ? 'brick_cracked' : c % 3 === 0 ? 'brick_2' : c % 2 === 0 ? 'brick_3' : 'brick_1';
          } else if (!wallBelow || r === 0) {
            tileName = 'brick_1';
          } else {
            tileName = (c + r) % 2 === 0 ? 'brick_2' : 'brick_3';
          }
          const buf = getTile('dungeon_walls', tileName, 0, 2.0);
          if (buf) blitBuffer(bgFrame, buf, dx, dy, { anchor: 'topLeft', clearLight: false });
          tintRect(bgBuffer, width, dx, dy, DUNGEON_TILE_SIZE, DUNGEON_TILE_SIZE, wTint, def.wallTintWeight);
          if (r === 0 || !floorBelow) {
            // Subtle darker top parapet backing so foreground wall faces stand out
            tintRect(bgBuffer, width, dx, dy, DUNGEON_TILE_SIZE, DUNGEON_TILE_SIZE, hex('#0a0810') >>> 0, 0.32);
          }
        } else if (ch === '~') {
          const buf = getTile('dungeon_floors', 'dark_pit', 0, 2.0);
          if (buf) blitBuffer(bgFrame, buf, dx, dy, { anchor: 'topLeft', clearLight: false });
        } else {
          // Walkable floor (including behind door cells D)
          const wallAbove = isWall(c, r - 1) && !isDoorCell(c, r - 1);
          let floorName = 'plain';
          if (wallAbove) {
            const si = 1 + (c % 4);
            floorName = `shadow_top_${si}`;
          } else {
            const rv = rand(c, r, 41);
            if (rv > 0.91) floorName = 'rubble_1';
            else if (rv > 0.84) floorName = 'rubble_2';
            else if (rv > 0.72) floorName = 'cracked_1';
            else if (rv > 0.61) floorName = 'cracked_2';
            else if (rv > 0.52) floorName = 'cracked_3';
            else if (def.id === 'frozen_catacombs' && rv < 0.06) floorName = 'crack_hole_1';
          }
          const buf = getTile('dungeon_floors', floorName, 0, 2.0);
          if (buf) blitBuffer(bgFrame, buf, dx, dy, { anchor: 'topLeft', clearLight: false });
          tintRect(bgBuffer, width, dx, dy, DUNGEON_TILE_SIZE, DUNGEON_TILE_SIZE, fTint, def.floorTintWeight);
        }
      } else {
        let col = fallbackFloor;
        if (ch === '#') col = !isWall(c, r + 1) ? fallbackWallFace : fallbackWall;
        else if (ch === '~') col = fallbackPit;
        for (let py = 0; py < DUNGEON_TILE_SIZE; py++) {
          bgBuffer.fill(col, (dy + py) * width + dx, (dy + py) * width + dx + DUNGEON_TILE_SIZE);
        }
      }
    }
  }

  return assetsOk;
}

/**
 * Create an instanced Dungeon scene (`crypt_courtyard`, `frozen_catacombs`, `storm_sanctum`, or `boss_rush`).
 */
export function createDungeonScene(dungeonId = 'crypt_courtyard') {
  const def = DUNGEON_DEFS[dungeonId] || DUNGEON_DEFS.crypt_courtyard;
  const cols = def.cols || DUNGEON_COLS;
  const rows = def.rows || DUNGEON_ROWS;
  const width = cols * DUNGEON_TILE_SIZE;
  const height = rows * DUNGEON_TILE_SIZE;
  const total = cols * rows;
  const grid = new Array(total);
  const solidGrid = new Uint8Array(total);
  const minimapColors = new Uint32Array(total);

  const props = [];
  const groundOverlays = [];
  const spikes = [];
  const buttons = [];
  const chests = [];
  const levers = [];
  const doors = [];
  const destructibles = [];
  const colliders = [];
  const pillarColliders = [];
  const vanguardSpawns = [];
  let bossSpawn = null;
  let spawnPoint = { wx: 208, wz: 752 };
  let exitPortal = {
    id: `exit_${def.id}`,
    dungeonId: def.id,
    active: false,
    wx: Math.round(width * 0.5),
    wz: 144,
    radius: 34,
    fx: createFx(portalMod, { x: 0, y: 0, palette: def.portalPalette, width: 17, height: 29, seed: 777 }),
  };

  const doorCells = new Set();
  const doorCoordList = [];
  const secretCoordList = [];

  for (let r = 0; r < rows; r++) {
    const rowStr = def.layout[r] || '#'.repeat(cols);
    for (let c = 0; c < cols; c++) {
      const ch = rowStr[c] || '#';
      const i = r * cols + c;
      grid[i] = ch;
      if (ch === 'D') {
        doorCells.add(i);
        doorCoordList.push({ c, r });
      } else if (ch === 'E') {
        doorCells.add(i);
        secretCoordList.push({ c, r });
      }
    }
  }

  const miniWall = u32(def.minimapWall);
  const miniFloor = u32(def.minimapFloor);
  const miniPit = u32('#08070d');
  const miniSpike = u32('#6b414c');
  const miniDoor = u32('#b57c3b');

  const isWallAt = (c, r) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return true;
    return grid[r * cols + c] === '#';
  };

  let monsterCounter = 1;
  let chestCounter = 1;
  let destCounter = 1;
  let pillarCounter = 1;
  let wallDecorSlot = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const ch = grid[i];
      const wx = c * DUNGEON_TILE_SIZE + 16;
      const wz = r * DUNGEON_TILE_SIZE + 16;

      if (ch === '#') {
        solidGrid[i] = SOLID_WALL;
        minimapColors[i] = miniWall;

        // Decorate south-facing north walls with banners, spouts, and torches/braziers
        const southWalkable = r + 1 < rows && grid[(r + 1) * cols + c] !== '#' && grid[(r + 1) * cols + c] !== '~';
        if (southWalkable && r > 0 && grid[(r - 1) * cols + c] === '#') {
          wallDecorSlot++;
          const wallBottomZ = (r + 1) * DUNGEON_TILE_SIZE;
          if (c % 8 === 0) {
            props.push({
              id: `d_spout_${c}_${r}`,
              kind: 'dungeon_spout',
              spriteId: def.spoutSprite,
              wx,
              wz: wallBottomZ,
              wy: 0,
              scale: 2.0,
              anchor: 'bottomCenter',
              frameIdx: wallDecorSlot % 3,
              frameCount: def.spoutFps > 0 ? 3 : 1,
              fps: def.spoutFps,
              phase: c * 0.25,
              shadowRx: 0,
              shadowRy: 0,
            });
          } else if (c % 5 === 0) {
            props.push({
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
            });
          } else if (c % 7 === 3) {
            const torchOpts = { x: 0, y: 0, seed: 12 + wallDecorSlot * 7 };
            if (def.id === 'frozen_catacombs') torchOpts.palette = PAL.ice;
            else if (def.id === 'storm_sanctum') torchOpts.palette = PAL.arcane;
            const torchFx = createFx(torchMod, torchOpts);
            props.push({
              id: `d_torch_${c}_${r}`,
              kind: 'torch',
              wx,
              wz: wallBottomZ - 2,
              wy: 14,
              radius: 0,
              shadowRx: 0,
              shadowRy: 0,
              fx: torchFx,
            });
          }
        }
        continue;
      }

      if (ch === '~') {
        solidGrid[i] = SOLID_PIT;
        minimapColors[i] = miniPit;
        continue;
      }

      if (ch === 'D' || ch === 'E') {
        solidGrid[i] = SOLID_DOOR;
        minimapColors[i] = miniDoor;
        continue;
      }

      solidGrid[i] = SOLID_NONE;
      minimapColors[i] = miniFloor;

      if (ch === 'r' || ch === 'b') {
        const color = ch === 'r' ? 'red' : 'blue';
        buttons.push({
          id: `${def.id}_btn_${color}_${buttons.length + 1}`,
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
        });
      } else if (ch === 'U') {
        chests.push({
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
        });
      } else if (ch === '^') {
        minimapColors[i] = miniSpike;
        const spike = {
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
        spikes.push(spike);
        groundOverlays.push(spike);
      } else if (ch === 'S') {
        spawnPoint = { wx, wz };
        groundOverlays.push({
          id: `d_entry_stairs`,
          kind: 'stairs_down',
          spriteId: 'dungeon_stairs_down',
          wx: c * DUNGEON_TILE_SIZE,
          wz: r * DUNGEON_TILE_SIZE,
          wy: 0,
          scale: 2.0,
          anchor: 'topLeft',
          frameIdx: 0,
        });
      } else if (ch === 'X') {
        exitPortal.wx = wx;
        exitPortal.wz = wz;
        groundOverlays.push({
          id: `d_exit_stairs`,
          kind: 'stairs_down',
          spriteId: 'dungeon_stairs_down',
          wx: c * DUNGEON_TILE_SIZE,
          wz: r * DUNGEON_TILE_SIZE,
          wy: 0,
          scale: 2.0,
          anchor: 'topLeft',
          frameIdx: 0,
        });
      } else if (ch === 'P') {
        const pil = {
          id: `d_pil_${pillarCounter++}`,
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
        props.push(pil);
        const pCol = { type: 'circle', id: `col_${pil.id}`, tag: 'pillar', wx: pil.wx, wz: pil.wz - 4, radius: 15 };
        colliders.push(pCol);
        pillarColliders.push(pCol);
      } else if (ch === 'L') {
        levers.push({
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
        });
      } else if (ch === 'C') {
        chests.push({
          id: `${def.id}_chest_${chestCounter++}`,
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
        });
      } else if (ch === 'M') {
        chests.push({
          id: `${def.id}_mimic_${chestCounter++}`,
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
        });
      } else if (ch === 'B') {
        destructibles.push({
          id: `${def.id}_dest_${destCounter++}`,
          kind: 'barrel',
          wx,
          wz,
          radius: 14,
          hp: 24,
          maxHp: 24,
        });
      } else if (ch === 'K') {
        destructibles.push({
          id: `${def.id}_dest_${destCounter++}`,
          kind: 'crate',
          wx,
          wz,
          radius: 14,
          hp: 20,
          maxHp: 20,
        });
      } else if (ch === '1' || ch === '2' || ch === '3') {
        const kind = ch === '1' ? 'skull' : ch === '2' ? 'skeleton' : 'cultist';
        const name = kind === 'skull' ? 'Crypt Skull' : kind === 'skeleton' ? 'Vault Guard' : 'Sanctum Acolyte';
        const idxInVg = monsterCounter - 1;
        const maxActive = def.encounterMaxActive || 2;
        const waveInterval = def.waveSpawnIntervalSec || 4.5;
        const waveIndex = Math.floor(idxInVg / maxActive) + 1;
        vanguardSpawns.push({
          id: `${def.id}_vg_${monsterCounter++}`,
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
        });
      } else if (ch === 'Z') {
        bossSpawn = {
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

      // Subtle floor skull ornaments in non-corridor corners
      if (ch === '.' && !isWallAt(c, r - 1) && rand(c, r, 73) > 0.96) {
        groundOverlays.push({
          id: `d_skull_${c}_${r}`,
          kind: 'skull_floor',
          spriteId: 'dungeon_skull_floor',
          wx,
          wz: wz + 8,
          wy: 0,
          scale: 1.5,
          anchor: 'bottomCenter',
          frameIdx: 0,
        });
      }
    }
  }

  // Create Boss Gate Door spanning the DDD tiles
  if (doorCoordList.length > 0) {
    let minC = cols;
    let maxC = -1;
    let minR = rows;
    let maxR = -1;
    for (const dc of doorCoordList) {
      if (dc.c < minC) minC = dc.c;
      if (dc.c > maxC) maxC = dc.c;
      if (dc.r < minR) minR = dc.r;
      if (dc.r > maxR) maxR = dc.r;
    }
    const doorCenterWx = ((minC + maxC + 1) * 0.5) * DUNGEON_TILE_SIZE;
    const doorBottomWz = (maxR + 1) * DUNGEON_TILE_SIZE;
    const doorCollider = {
      type: 'rect',
      id: 'col_boss_door',
      tag: 'door',
      x0: minC * DUNGEON_TILE_SIZE,
      z0: minR * DUNGEON_TILE_SIZE,
      x1: (maxC + 1) * DUNGEON_TILE_SIZE,
      z1: (maxR + 1) * DUNGEON_TILE_SIZE,
      disabled: false,
    };
    colliders.push(doorCollider);
    doors.push({
      id: 'boss_door',
      kind: 'door',
      spriteId: 'dungeon_door_closed',
      closedSpriteId: 'dungeon_door_closed',
      openSpriteId: 'dungeon_door_open',
      wx: doorCenterWx,
      wz: doorBottomWz,
      wy: 0,
      scale: 2.0,
      anchor: 'bottomCenter',
      width: 96,
      height: 70,
      frameIdx: 0,
      open: false,
      shadowRx: 0,
      shadowRy: 0,
      colliderRect: doorCollider,
      cells: doorCoordList,
    });
  }

  // Create Secret Vault Arch Door spanning the E tiles (doors[1])
  if (secretCoordList.length > 0) {
    let minC = cols;
    let maxC = -1;
    let minR = rows;
    let maxR = -1;
    for (const sc of secretCoordList) {
      if (sc.c < minC) minC = sc.c;
      if (sc.c > maxC) maxC = sc.c;
      if (sc.r < minR) minR = sc.r;
      if (sc.r > maxR) maxR = sc.r;
    }
    const secretCenterWx = ((minC + maxC + 1) * 0.5) * DUNGEON_TILE_SIZE;
    const secretBottomWz = (maxR + 1) * DUNGEON_TILE_SIZE;
    const secretCollider = {
      type: 'rect',
      id: 'col_secret_gate',
      tag: 'door',
      x0: minC * DUNGEON_TILE_SIZE,
      z0: minR * DUNGEON_TILE_SIZE,
      x1: (maxC + 1) * DUNGEON_TILE_SIZE,
      z1: (maxR + 1) * DUNGEON_TILE_SIZE,
      disabled: false,
    };
    colliders.push(secretCollider);
    doors.push({
      id: 'secret_gate',
      kind: 'door',
      arched: true,
      secret: true,
      spriteId: 'dungeon_door_arch_closed',
      closedSpriteId: 'dungeon_door_arch_closed',
      openSpriteId: 'dungeon_door_arch_open',
      wx: secretCenterWx,
      wz: secretBottomWz,
      wy: 0,
      scale: 2.0,
      anchor: 'bottomCenter',
      width: 52,
      height: 70,
      frameIdx: 0,
      open: false,
      shadowRx: 0,
      shadowRy: 0,
      colliderRect: secretCollider,
      cells: secretCoordList,
    });
  }

  // Add Boss Room atmospheric PixelFX props (braziers, ice crystals, or tesla coils)
  const sanctumCenterWx = bossSpawn ? bossSpawn.wx : Math.round(width * 0.5);
  const ambientSpots = def.isBossRush
    ? [
        [224, 160],
        [896, 160],
        [224, 608],
        [896, 608],
      ]
    : [
        [sanctumCenterWx - 180, 128],
        [sanctumCenterWx + 180, 128],
        [sanctumCenterWx - 220, 320],
        [sanctumCenterWx + 220, 320],
      ];
  for (let idx = 0; idx < ambientSpots.length; idx++) {
    const [ax, az] = ambientSpots[idx];
    const mod = def.isBossRush
      ? (idx < 2 ? teslaCoilMod : brazierMod)
      : def.id === 'frozen_catacombs'
        ? iceCrystalMod
        : def.id === 'storm_sanctum'
          ? teslaCoilMod
          : brazierMod;
    const fxOpts = { x: 0, y: 0, seed: 18 + idx * 19 };
    if (def.id === 'storm_sanctum' || (def.isBossRush && idx < 2)) {
      fxOpts.palette = PAL.arcane;
      fxOpts.sparks = PAL.electric;
    }
    const fx = createFx(mod, fxOpts);
    props.push({
      id: `d_fx_${idx}`,
      kind: mod === iceCrystalMod ? 'ice-crystal' : mod === teslaCoilMod ? 'tesla-coil' : 'brazier',
      wx: ax,
      wz: az,
      wy: 0,
      radius: 12,
      shadowRx: 13,
      shadowRy: 4,
      fx,
    });
    colliders.push({ type: 'circle', id: `col_d_fx_${idx}`, tag: 'fxprop', wx: ax, wz: az, radius: 12 });
  }

  props.sort((a, b) => a.wz - b.wz);

  let bgBuffer = null;
  let bgBakedWithAssets = false;
  let clock = 0;

  function ensureBgBuffer() {
    const assetsNow = isAssetsLoaded();
    if (!bgBuffer) {
      bgBuffer = new Uint32Array(width * height);
      bgBakedWithAssets = bakeDungeonBuffer(bgBuffer, def, grid, doorCells, cols, rows, width, height);
    } else if (!bgBakedWithAssets && assetsNow) {
      bgBakedWithAssets = bakeDungeonBuffer(bgBuffer, def, grid, doorCells, cols, rows, width, height);
    }
    return bgBuffer;
  }

  function clampPos(wx, wz, radius = 10) {
    const r = Math.max(2, radius || 10);
    const minBoundX = r + 4;
    const maxBoundX = width - r - 4;
    const minBoundZ = r + 4;
    const maxBoundZ = height - r - 4;

    let x = clamp(wx, minBoundX, maxBoundX);
    let z = clamp(wz, minBoundZ, maxBoundZ);

    for (let pass = 0; pass < 3; pass++) {
      const c0 = Math.max(0, Math.floor((x - r) / DUNGEON_TILE_SIZE));
      const c1 = Math.min(cols - 1, Math.floor((x + r) / DUNGEON_TILE_SIZE));
      const r0 = Math.max(0, Math.floor((z - r) / DUNGEON_TILE_SIZE));
      const r1 = Math.min(rows - 1, Math.floor((z + r) / DUNGEON_TILE_SIZE));

      for (let tr = r0; tr <= r1; tr++) {
        for (let tc = c0; tc <= c1; tc++) {
          if (solidGrid[tr * cols + tc] === SOLID_NONE) continue;
          const pushed = resolveRectPush(
            x,
            z,
            r,
            tc * DUNGEON_TILE_SIZE,
            tr * DUNGEON_TILE_SIZE,
            (tc + 1) * DUNGEON_TILE_SIZE,
            (tr + 1) * DUNGEON_TILE_SIZE
          );
          if (pushed) {
            x = pushed.x;
            z = pushed.z;
          }
        }
      }

      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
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
    if (wx < radius || wz < radius || wx > width - radius || wz > height - radius) {
      return true;
    }
    const c0 = Math.max(0, Math.floor((wx - radius) / DUNGEON_TILE_SIZE));
    const c1 = Math.min(cols - 1, Math.floor((wx + radius) / DUNGEON_TILE_SIZE));
    const r0 = Math.max(0, Math.floor((wz - radius) / DUNGEON_TILE_SIZE));
    const r1 = Math.min(rows - 1, Math.floor((wz + radius) / DUNGEON_TILE_SIZE));
    for (let tr = r0; tr <= r1; tr++) {
      for (let tc = c0; tc <= c1; tc++) {
        if (solidGrid[tr * cols + tc] !== SOLID_NONE) return true;
      }
    }
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.disabled) continue;
      if (c.type === 'circle') {
        if ((wx - c.wx) ** 2 + (wz - c.wz) ** 2 < ((c.radius || 0) + radius) ** 2) return true;
      } else if (c.type === 'rect') {
        if (wx + radius > c.x0 && wx - radius < c.x1 && wz + radius > c.z0 && wz - radius < c.z1) return true;
      }
    }
    return false;
  }

  function isWallBlocked(wx, wz, radius = 4) {
    if (wx < radius || wz < radius || wx > width - radius || wz > height - radius) {
      return true;
    }
    const c0 = Math.max(0, Math.floor((wx - radius) / DUNGEON_TILE_SIZE));
    const c1 = Math.min(cols - 1, Math.floor((wx + radius) / DUNGEON_TILE_SIZE));
    const r0 = Math.max(0, Math.floor((wz - radius) / DUNGEON_TILE_SIZE));
    const r1 = Math.min(rows - 1, Math.floor((wz + radius) / DUNGEON_TILE_SIZE));
    for (let tr = r0; tr <= r1; tr++) {
      for (let tc = c0; tc <= c1; tc++) {
        const s = solidGrid[tr * cols + tc];
        if (s === SOLID_WALL || s === SOLID_DOOR) return true;
      }
    }
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.disabled) continue;
      if (c.type === 'circle') {
        if ((wx - c.wx) ** 2 + (wz - c.wz) ** 2 < ((c.radius || 0) + radius) ** 2) return true;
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
    const fillEdge = u32(def.minimapWall);

    for (let y = 0; y < frameH; y++) {
      const sy = vy + y;
      const dRow = y * frameW;
      if (sy < 0 || sy >= height) {
        bgSlice.fill(fillEdge, dRow, dRow + frameW);
        continue;
      }
      const sRow = sy * width;
      if (vx >= 0 && vx + frameW <= width) {
        bgSlice.set(src.subarray(sRow + vx, sRow + vx + frameW), dRow);
      } else {
        for (let x = 0; x < frameW; x++) {
          const sx = vx + x;
          bgSlice[dRow + x] = sx >= 0 && sx < width ? src[sRow + sx] : fillEdge;
        }
      }
    }
  }

  function update(dt) {
    if (!dt || dt <= 0) return;
    clock += dt;

    for (let i = 0; i < spikes.length; i++) {
      const sp = spikes[i];
      if (scene.spikesDisabled) {
        sp.frameIdx = 0;
        sp.active = false;
        sp.warn = false;
        sp.warning = false;
      } else {
        const st = computeSpikeFrame(clock + (sp.phase || 0));
        sp.frameIdx = st.frameIdx;
        sp.active = st.active;
        sp.warn = st.warning;
        sp.warning = st.warning;
      }
    }

    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.fx?.update) {
        p.fx.update(dt);
      } else if (p.frameCount > 1 && p.fps > 0) {
        p.frameIdx = Math.floor((clock + (p.phase || 0)) * p.fps) % p.frameCount;
      }
    }

    for (let i = 0; i < chests.length; i++) {
      const c = chests[i];
      if (c.flashTimer > 0) c.flashTimer = Math.max(0, c.flashTimer - dt);
    }

    if (exitPortal.active) {
      exitPortal.fx?.update?.(dt);
    }
  }

  const scene = {
    id: def.id,
    dungeonId: def.id,
    name: def.name,
    subtitle: def.subtitle,
    levelRange: def.levelRange || 'Dungeon',
    recommendedLevel: def.recommendedLevel || 8,
    safeZone: false,
    materialId: def.materialId || null,
    biomeId: def.biomeId,
    bossType: def.bossType,
    bossName: def.bossName,
    levelScale: def.levelScale,
    encounterMaxActive: def.encounterMaxActive || 2,
    waveSpawnIntervalSec: def.waveSpawnIntervalSec || 4.5,
    vanguardAggroRadius: def.vanguardAggroRadius || 180,
    encounterPacing: {
      aggroRadius: def.vanguardAggroRadius || 180,
      maxSimultaneous: def.encounterMaxActive || 2,
      waveIntervalSec: def.waveSpawnIntervalSec || 4.5,
    },
    isOverworld: false,
    isDungeon: true,
    isBossRush: Boolean(def.isBossRush),
    weather: def.weather || 'clear',
    bossWaves: def.isBossRush ? ['warden', 'lich', 'overlord'] : [def.bossType],
    worldWidth: width,
    worldHeight: height,
    width,
    height,
    cols,
    rows,
    tileSize: DUNGEON_TILE_SIZE,
    zScale: 1.0,
    spawnPoint,
    solidGrid,
    grid,
    props,
    groundOverlays,
    terrainOverlays: groundOverlays,
    waterDecor: [],
    pillars: [],
    pillarColliders,
    colliders,
    spikes,
    traps: spikes,
    buttons,
    chests,
    levers,
    doors,
    destructibles,
    vanguardSpawns,
    bossSpawn,
    exitPortal,
    get portal() {
      return exitPortal.active ? exitPortal : null;
    },
    vanguardCleared: false,
    bossDefeated: false,
    gateUnlocked: false,
    puzzleSolved: false,
    spikesDisabled: false,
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

    openGate(ctx) {
      if (scene.gateUnlocked) return false;
      scene.gateUnlocked = true;

      for (let i = 0; i < levers.length; i++) {
        levers[i].pulled = true;
        levers[i].frameIdx = 1;
      }
      for (let i = 0; i < doors.length; i++) {
        const door = doors[i];
        if (door.id !== 'boss_door') continue;
        door.open = true;
        door.spriteId = door.openSpriteId;
        if (door.colliderRect) door.colliderRect.disabled = true;
        for (const cell of door.cells) {
          solidGrid[cell.r * cols + cell.c] = SOLID_NONE;
          minimapColors[cell.r * cols + cell.c] = miniFloor;
        }
      }

      ctx?.playSfx?.('lever', { wx: doors[0]?.wx ?? Math.round(width * 0.5) });
      ctx?.playSfx?.('doorOpen', { wx: doors[0]?.wx ?? Math.round(width * 0.5) });
      ctx?.showBanner?.('BOSS GATE UNLOCKED!', 1800);
      return true;
    },

    solvePuzzle(ctx) {
      if (scene.puzzleSolved) return false;
      scene.puzzleSolved = true;
      scene.spikesDisabled = true;

      for (let i = 0; i < buttons.length; i++) {
        buttons[i].pressed = true;
        buttons[i].active = true;
        buttons[i].frameIdx = 1;
      }
      for (let i = 0; i < spikes.length; i++) {
        const sp = spikes[i];
        sp.frameIdx = 0;
        sp.active = false;
        sp.disabled = true;
        sp.warn = false;
        sp.warning = false;
      }
      for (let i = 0; i < doors.length; i++) {
        const door = doors[i];
        if (door.id !== 'secret_gate') continue;
        door.open = true;
        door.spriteId = door.openSpriteId;
        if (door.colliderRect) door.colliderRect.disabled = true;
        for (const cell of door.cells) {
          solidGrid[cell.r * cols + cell.c] = SOLID_NONE;
          minimapColors[cell.r * cols + cell.c] = miniFloor;
        }
      }

      const worldFx = ctx?.monsterManager?.worldFx || ctx?.worldFx;
      if (Array.isArray(worldFx)) {
        const secretDoor = doors.find((d) => d.id === 'secret_gate');
        const fxWx = secretDoor?.wx ?? ctx?.player?.wx ?? spawnPoint.wx;
        const fxWz = secretDoor?.wz ?? ctx?.player?.wz ?? spawnPoint.wz;
        const bFx = createFx(blessingMod, { x: 0, y: 0, seed: 505 });
        const origUpdate = bFx.update.bind(bFx);
        let elapsed = 0;
        bFx.update = (dt) => {
          elapsed += dt;
          origUpdate(dt);
        };
        bFx.done = () => elapsed >= 2.2;
        worldFx.push({ wx: fxWx, wz: fxWz, wy: 0, fx: bFx });
      }

      const secretDoor = doors.find((d) => d.id === 'secret_gate');
      ctx?.playSfx?.('puzzle', { wx: secretDoor?.wx ?? 200 });
      ctx?.playSfx?.('doorOpen', { wx: secretDoor?.wx ?? 200 });
      ctx?.showBanner?.('SECRET VAULT UNLOCKED & TRAPS DISABLED!', 2000);
      return true;
    },

    checkPuzzleButtons(player, ctx) {
      if (!player || player.hp <= 0 || scene.puzzleSolved || buttons.length === 0) return false;
      let anyPressed = false;
      for (let i = 0; i < buttons.length; i++) {
        const btn = buttons[i];
        if (btn.pressed) continue;
        const reach = (btn.radius || 18) + (player.radius || 10);
        if (Math.hypot(player.wx - btn.wx, player.wz - btn.wz) <= reach) {
          btn.pressed = true;
          btn.active = true;
          btn.frameIdx = 1;
          anyPressed = true;
          ctx?.playSfx?.('select', { wx: btn.wx });
        }
      }
      if (anyPressed) {
        const remaining = buttons.filter((b) => !b.pressed).length;
        if (remaining === 0) {
          scene.solvePuzzle(ctx);
          return true;
        }
        ctx?.showBanner?.(`PRESSURE PLATE ACTIVATED (${buttons.length - remaining}/${buttons.length})`, 1200);
      }
      return false;
    },

    activateExitPortal(ctx) {
      scene.bossDefeated = true;
      exitPortal.active = true;
      ctx?.playSfx?.('portal', { wx: exitPortal.wx });
      ctx?.showBanner?.(`${def.name.toUpperCase()} CLEARED — EXIT OPEN!`, 2400);
      return exitPortal;
    },

    getActiveSpikeAt(wx, wz, radius = 8) {
      for (let i = 0; i < spikes.length; i++) {
        const sp = spikes[i];
        if (!sp.active) continue;
        if (Math.abs(wx - sp.centerWx) <= 13 + radius * 0.5 && Math.abs(wz - sp.centerWz) <= 13 + radius * 0.5) {
          return sp;
        }
      }
      return null;
    },
  };

  return scene;
}

function u32(hexStr) {
  return hex(hexStr) >>> 0;
}
