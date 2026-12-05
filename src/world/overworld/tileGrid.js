import { OVERWORLD_COLS, OVERWORLD_ROWS, TILE_SIZE, T_WATER, T_GRASS, T_SAND, T_CLIFF_TOP, T_CLIFF_WALL } from './constants.js';
import { resolveRegionIdAt } from './regions.js';
import { MINIMAP_PAL } from './palette.js';

export function pickAutoTileName(n, e, s, w) {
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

export function buildTileGridAndMinimap(terrain, bridgeMask, solidGrid) {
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
