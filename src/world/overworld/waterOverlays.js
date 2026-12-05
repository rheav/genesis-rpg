import { OVERWORLD_COLS, OVERWORLD_ROWS, TILE_SIZE, T_WATER } from './constants.js';

export function buildWaterAndBridgeOverlays(terrain, bridgeMask) {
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
