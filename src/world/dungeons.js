import { createFx, clamp } from '../../vendor/pixelfx/src/core/index.js';
import * as portalMod from '../../vendor/pixelfx/src/fx/arcane/portal.js';
import * as blessingMod from '../../vendor/pixelfx/src/fx/holy/blessing.js';
import { isAssetsLoaded } from '../engine/assets.js';
import { DUNGEON_COLS, DUNGEON_ROWS, DUNGEON_TILE_SIZE, DUNGEON_WIDTH, DUNGEON_HEIGHT, SOLID_NONE, SOLID_WALL, SOLID_DOOR } from './dungeons/constants.js';
import { DUNGEON_DEFS } from './dungeons/defs.js';
import { bakeDungeonBuffer, u32 } from './dungeons/background.js';
import { resolveCirclePush, resolveRectPush } from './shared/gridCollision.js';
import { parseDungeonGrid, populateDungeonTiles } from './dungeons/layout.js';
import { buildDungeonDoors } from './dungeons/doors.js';
import { addBossRoomFx } from './dungeons/ambientFx.js';
export { DUNGEON_COLS, DUNGEON_ROWS, DUNGEON_TILE_SIZE, DUNGEON_WIDTH, DUNGEON_HEIGHT, DUNGEON_DEFS };

const SPIKE_CYCLE = 3.2; // 0..1.6 holes, 1.6..2.05 tips, 2.05..2.2 mid, 2.2..3.05 full (active), 3.05..3.2 mid

function computeSpikeFrame(t) {
  const ph = ((t % SPIKE_CYCLE) + SPIKE_CYCLE) % SPIKE_CYCLE;
  if (ph < 1.6) return { frameIdx: 0, active: false, warning: false };
  if (ph < 2.05) return { frameIdx: 1, active: false, warning: true };
  if (ph < 2.2) return { frameIdx: 2, active: false, warning: true };
  if (ph < 3.05) return { frameIdx: 3, active: true, warning: true };
  return { frameIdx: 2, active: false, warning: true };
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
