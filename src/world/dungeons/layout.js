import { createFx, PAL, rand } from '../../../vendor/pixelfx/src/core/index.js';
import * as torchMod from '../../../vendor/pixelfx/src/fx/fire/torch.js';
import { DUNGEON_TILE_SIZE, SOLID_NONE, SOLID_WALL, SOLID_PIT, SOLID_DOOR } from './constants.js';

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
  return { spawnPoint, bossSpawn };
}
