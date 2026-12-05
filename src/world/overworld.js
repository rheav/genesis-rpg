import { clamp } from '../../vendor/pixelfx/src/core/index.js';
import { isAssetsLoaded } from '../engine/assets.js';
import { OVERWORLD_COLS, OVERWORLD_ROWS, TILE_SIZE, OVERWORLD_WIDTH, OVERWORLD_HEIGHT, SOLID_NONE, SOLID_WALL, DEFAULT_CAMP_AGGRO_RADIUS, DEFAULT_CAMP_LEASH_RADIUS, DEFAULT_CAMP_RESPAWN_SEC } from './overworld/constants.js';
import { OVERWORLD_REGIONS, resolveRegionIdAt } from './overworld/regions.js';
import { FALLBACK_COLORS } from './overworld/palette.js';
import { buildTerrainLayout } from './overworld/terrain.js';
import { buildWaterAndBridgeOverlays } from './overworld/waterOverlays.js';
import { buildTileGridAndMinimap } from './overworld/tileGrid.js';
import { bakeOverworldBuffer, drawShorelineFoamToSlice } from './overworld/background.js';
import { buildOverworldContent } from './overworld/content/index.js';
export { OVERWORLD_COLS, OVERWORLD_ROWS, TILE_SIZE, OVERWORLD_WIDTH, OVERWORLD_HEIGHT, OVERWORLD_REGIONS, DEFAULT_CAMP_AGGRO_RADIUS, DEFAULT_CAMP_LEASH_RADIUS, DEFAULT_CAMP_RESPAWN_SEC };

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
    campAggroRadius: DEFAULT_CAMP_AGGRO_RADIUS,
    campLeashRadius: DEFAULT_CAMP_LEASH_RADIUS,
    campRespawnSec: DEFAULT_CAMP_RESPAWN_SEC,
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
