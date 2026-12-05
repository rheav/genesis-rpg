import { hex, mix, rand } from '../../../vendor/pixelfx/src/core/index.js';
import { getTile, blitBuffer, isAssetsLoaded } from '../../engine/assets.js';
import { DUNGEON_TILE_SIZE } from './constants.js';

function tintRect(bgBuffer, width, x0, y0, w, h, tintCol, weight) {
  for (let y = y0; y < y0 + h; y++) {
    const rowOff = y * width + x0;
    for (let x = 0; x < w; x++) {
      bgBuffer[rowOff + x] = mix(bgBuffer[rowOff + x], tintCol, weight) >>> 0;
    }
  }
}

export function bakeDungeonBuffer(bgBuffer, def, grid, doorCells, cols, rows, width, height) {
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

export function u32(hexStr) {
  return hex(hexStr) >>> 0;
}
