import { createFx, clamp } from '../../vendor/pixelfx/src/core/index.js';
import * as portalMod from '../../vendor/pixelfx/src/fx/arcane/portal.js';
import { isAssetsLoaded } from '../engine/assets.js';
import { DUNGEON_COLS, DUNGEON_ROWS, DUNGEON_TILE_SIZE, DUNGEON_WIDTH, DUNGEON_HEIGHT, SOLID_NONE, SOLID_WALL, SOLID_DOOR } from './dungeons/constants.js';
import { DUNGEON_DEFS } from './dungeons/defs.js';
import { bakeDungeonBuffer, u32 } from './dungeons/background.js';
import { resolveCirclePush, resolveRectPush } from './shared/gridCollision.js';
import { parseDungeonGrid, populateDungeonTiles } from './dungeons/layout.js';
import { buildDungeonDoors } from './dungeons/doors.js';
import { addBossRoomFx } from './dungeons/ambientFx.js';
import { createDungeonUpdate, createDungeonActions } from './dungeons/runtime.js';
export { DUNGEON_COLS, DUNGEON_ROWS, DUNGEON_TILE_SIZE, DUNGEON_WIDTH, DUNGEON_HEIGHT, DUNGEON_DEFS };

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
  let exitPortal = {
    id: `exit_${def.id}`,
    dungeonId: def.id,
    active: false,
    wx: Math.round(width * 0.5),
    wz: 144,
    radius: 34,
    fx: createFx(portalMod, { x: 0, y: 0, palette: def.portalPalette, width: 17, height: 29, seed: 777 }),
  };

  const { grid, doorCells, doorCoordList, secretCoordList } = parseDungeonGrid(def, cols, rows);

  const miniWall = u32(def.minimapWall);
  const miniFloor = u32(def.minimapFloor);
  const miniPit = u32('#08070d');
  const miniSpike = u32('#6b414c');
  const miniDoor = u32('#b57c3b');

  const st = {
    def, cols, rows, width, height, grid, solidGrid, minimapColors, doorCells, doorCoordList, secretCoordList,
    mini: { wall: miniWall, floor: miniFloor, pit: miniPit, spike: miniSpike, door: miniDoor },
    props, groundOverlays, spikes, buttons, chests, levers, doors, destructibles, colliders, pillarColliders,
    vanguardSpawns, exitPortal,
  };
  const { spawnPoint, bossSpawn } = populateDungeonTiles(st);
  buildDungeonDoors(st);
  addBossRoomFx(st, bossSpawn);

  props.sort((a, b) => a.wz - b.wz);

  let bgBuffer = null;
  let bgBakedWithAssets = false;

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

  const getScene = () => scene;
  st.spawnPoint = spawnPoint;
  const update = createDungeonUpdate(st, getScene);
  const actions = createDungeonActions(st, getScene);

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

    openGate: actions.openGate,
    solvePuzzle: actions.solvePuzzle,
    checkPuzzleButtons: actions.checkPuzzleButtons,
    activateExitPortal: actions.activateExitPortal,
    getActiveSpikeAt: actions.getActiveSpikeAt,
  };

  return scene;
}
