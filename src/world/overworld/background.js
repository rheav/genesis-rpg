import { hex, mix, rand } from '../../../vendor/pixelfx/src/core/index.js';
import { getTile, getSprite, blitBuffer, isAssetsLoaded } from '../../engine/assets.js';
import { OVERWORLD_COLS, OVERWORLD_ROWS, TILE_SIZE, OVERWORLD_WIDTH, OVERWORLD_HEIGHT, T_WATER } from './constants.js';
import { FALLBACK_COLORS } from './palette.js';

export function applyRegionTintToRect(bgBuffer, x0, y0, w, h, tintCol, weight) {
  for (let y = y0; y < y0 + h; y++) {
    const rowOff = y * OVERWORLD_WIDTH + x0;
    for (let x = 0; x < w; x++) {
      bgBuffer[rowOff + x] = mix(bgBuffer[rowOff + x], tintCol, weight) >>> 0;
    }
  }
}

export function bakeOverworldBuffer(bgBuffer, tileGrid, terrain) {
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

export function drawShorelineFoamToSlice(bgSlice, viewX, viewY, frameW, frameH, terrain, foamTiles, frameIdx) {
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
