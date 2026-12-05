import { rand } from '../../../vendor/pixelfx/src/core/index.js';
import { DUNGEON_TILE_SIZE, SOLID_NONE, SOLID_WALL, SOLID_PIT, SOLID_DOOR } from './constants.js';
import {
  buildWallDecor, buildButton, buildSecretChest, buildSpike, buildEntryStairs, buildExitStairs, buildPillar, buildLever,
  buildChest, buildMimic, buildBarrel, buildCrate, buildVanguard, buildBossSpawn, buildFloorSkull,
} from './tileEntities.js';

// Reads the ASCII layout into the tile grid and the door/secret-gate cells.
export function parseDungeonGrid(def, cols, rows) {
  const total = cols * rows;
  const grid = new Array(total);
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
  return { grid, doorCells, doorCoordList, secretCoordList };
}

// Walks every tile: fills solidGrid and the minimap, pushes props/colliders/entities into st's arrays.
// The entity objects come from tileEntities.js; every push, counter ++ and mutation stays here, in this order.
export function populateDungeonTiles(st) {
  const { def, cols, rows, grid, solidGrid, minimapColors, props, groundOverlays, spikes, buttons, chests, levers,
    destructibles, colliders, pillarColliders, vanguardSpawns, exitPortal } = st;
  const { wall: miniWall, floor: miniFloor, pit: miniPit, spike: miniSpike, door: miniDoor } = st.mini;
  let bossSpawn = null;
  let spawnPoint = { wx: 208, wz: 752 };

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
          const decor = buildWallDecor(def, c, r, wx, wallDecorSlot);
          if (decor) props.push(decor);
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
        buttons.push(buildButton(def, ch, wx, wz, buttons.length + 1));
      } else if (ch === 'U') {
        chests.push(buildSecretChest(def, wx, wz));
      } else if (ch === '^') {
        minimapColors[i] = miniSpike;
        const spike = buildSpike(def, c, r, wx, wz);
        spikes.push(spike);
        groundOverlays.push(spike);
      } else if (ch === 'S') {
        spawnPoint = { wx, wz };
        groundOverlays.push(buildEntryStairs(c, r));
      } else if (ch === 'X') {
        exitPortal.wx = wx;
        exitPortal.wz = wz;
        groundOverlays.push(buildExitStairs(c, r));
      } else if (ch === 'P') {
        const pil = buildPillar(def, wx, wz, pillarCounter++);
        props.push(pil);
        const pCol = { type: 'circle', id: `col_${pil.id}`, tag: 'pillar', wx: pil.wx, wz: pil.wz - 4, radius: 15 };
        colliders.push(pCol);
        pillarColliders.push(pCol);
      } else if (ch === 'L') {
        levers.push(buildLever(wx, wz));
      } else if (ch === 'C') {
        chests.push(buildChest(def, wx, wz, chestCounter++));
      } else if (ch === 'M') {
        chests.push(buildMimic(def, wx, wz, chestCounter++));
      } else if (ch === 'B') {
        destructibles.push(buildBarrel(def, wx, wz, destCounter++));
      } else if (ch === 'K') {
        destructibles.push(buildCrate(def, wx, wz, destCounter++));
      } else if (ch === '1' || ch === '2' || ch === '3') {
        vanguardSpawns.push(buildVanguard(def, ch, wx, wz, monsterCounter++));
      } else if (ch === 'Z') {
        bossSpawn = buildBossSpawn(def, wx, wz);
      }

      // Subtle floor skull ornaments in non-corridor corners
      if (ch === '.' && !isWallAt(c, r - 1) && rand(c, r, 73) > 0.96) {
        groundOverlays.push(buildFloorSkull(c, r, wx, wz));
      }
    }
  }
  return { spawnPoint, bossSpawn };
}
