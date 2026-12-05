import { OVERWORLD_COLS, OVERWORLD_ROWS, T_WATER, T_GRASS, T_SAND, T_CLIFF_TOP, T_CLIFF_WALL, SOLID_NONE, SOLID_WATER, SOLID_WALL } from './constants.js';

export function buildTerrainLayout() {
  const total = OVERWORLD_COLS * OVERWORLD_ROWS;
  const terrain = new Uint8Array(total);
  const bridgeMask = new Uint8Array(total);
  const rampMask = new Uint8Array(total);
  const solidGrid = new Uint8Array(total);
  solidGrid.fill(SOLID_WATER);

  const idx = (c, r) => r * OVERWORLD_COLS + c;
  const inBounds = (c, r) => c >= 0 && r >= 0 && c < OVERWORLD_COLS && r < OVERWORLD_ROWS;

  const paintRect = (c0, r0, c1, r1, type) => {
    for (let r = Math.max(0, r0); r <= Math.min(OVERWORLD_ROWS - 1, r1); r++) {
      for (let c = Math.max(0, c0); c <= Math.min(OVERWORLD_COLS - 1, c1); c++) {
        terrain[idx(c, r)] = type;
      }
    }
  };

  // 1. Bastion Haven main land (SW)
  paintRect(5, 36, 41, 65, T_GRASS);
  paintRect(7, 65, 39, 67, T_GRASS);
  paintRect(4, 40, 5, 61, T_GRASS);
  // Carve rounded coastal coves
  paintRect(4, 63, 7, 67, T_WATER);
  paintRect(38, 63, 41, 67, T_WATER);
  paintRect(19, 64, 24, 67, T_WATER);

  // 2. Ashen Outpost land (NW) + connection from Bastion Haven
  paintRect(5, 5, 33, 35, T_GRASS);
  paintRect(10, 32, 27, 37, T_GRASS);
  // Carve NW bay corner
  paintRect(4, 4, 6, 7, T_WATER);

  // 3. Storm Citadel land (North-Center) + West/East passes
  paintRect(39, 5, 57, 25, T_GRASS);
  paintRect(33, 15, 39, 20, T_GRASS); // Ashen -> Storm pass
  paintRect(57, 15, 63, 20, T_GRASS); // Storm -> Frostwatch pass

  // 4. Frostwatch Ridge land (NE)
  paintRect(62, 5, 90, 31, T_GRASS);
  paintRect(89, 4, 92, 7, T_WATER);

  // 5. Emerald Crossing mainland (Central/East) + South connection from Frostwatch + central headland
  paintRect(46, 31, 90, 49, T_GRASS);
  paintRect(68, 28, 84, 32, T_GRASS); // Frostwatch -> Emerald corridor
  paintRect(46, 30, 54, 34, T_GRASS); // North bridge southern landing
  paintRect(89, 31, 91, 46, T_GRASS);
  // Forest pond in east Emerald Crossing
  paintRect(80, 38, 85, 41, T_WATER);

  // 6. Emerald Grove Island (SE)
  paintRect(53, 54, 88, 65, T_GRASS);
  paintRect(56, 65, 84, 66, T_GRASS);
  paintRect(53, 64, 55, 66, T_WATER);
  paintRect(85, 64, 88, 66, T_WATER);

  // 6b. Scorched Dunes (East-North desert expanse, cols 95..116, rows 5..39)
  paintRect(89, 15, 95, 20, T_GRASS); // Frostwatch -> Scorched Dunes pass
  paintRect(95, 5, 116, 39, T_SAND);
  paintRect(114, 5, 116, 8, T_WATER);
  paintRect(114, 36, 116, 39, T_WATER);
  paintRect(86, 34, 90, 38, T_GRASS); // Emerald Crossing east peninsula

  // 6c. Toxic Mire (South-East marshland, cols 93..116, rows 44..75)
  paintRect(93, 44, 116, 75, T_GRASS);
  paintRect(114, 44, 116, 46, T_WATER);
  paintRect(114, 73, 116, 75, T_WATER);
  paintRect(99, 50, 102, 53, T_WATER); // Mire west pool
  paintRect(109, 63, 112, 66, T_WATER); // Mire east pool
  paintRect(95, 69, 98, 72, T_WATER); // Mire south pool

  // 7. Elevated Stone Plateaus (Ashen Outpost, Storm Citadel, Frostwatch Ridge, Scorched Mesa)
  // Ashen Plateau
  paintRect(7, 6, 31, 25, T_CLIFF_TOP);
  paintRect(7, 26, 31, 26, T_CLIFF_WALL);
  // South stair ramp opening into Ashen Plateau (cols 16..19)
  paintRect(16, 25, 19, 26, T_SAND);
  for (let r = 25; r <= 27; r++) {
    for (let c = 16; c <= 19; c++) rampMask[idx(c, r)] = 1;
  }

  // Storm Citadel Plateau
  paintRect(40, 6, 56, 20, T_CLIFF_TOP);
  paintRect(40, 21, 56, 21, T_CLIFF_WALL);
  // South stair ramp opening into Storm Citadel (cols 46..49)
  paintRect(46, 20, 49, 21, T_SAND);
  for (let r = 20; r <= 22; r++) {
    for (let c = 46; c <= 49; c++) rampMask[idx(c, r)] = 1;
  }

  // Frostwatch Ridge Plateau
  paintRect(64, 6, 88, 23, T_CLIFF_TOP);
  paintRect(64, 24, 88, 24, T_CLIFF_WALL);
  // South stair ramp opening into Frostwatch Ridge (cols 74..77)
  paintRect(74, 23, 77, 24, T_SAND);
  for (let r = 23; r <= 25; r++) {
    for (let c = 74; c <= 77; c++) rampMask[idx(c, r)] = 1;
  }

  // Scorched Dunes Elevated Mesa (cols 99..113, rows 7..15)
  paintRect(99, 7, 113, 15, T_CLIFF_TOP);
  paintRect(99, 16, 113, 16, T_CLIFF_WALL);
  // South stair ramp opening into Scorched Mesa (cols 104..107)
  paintRect(104, 15, 107, 16, T_SAND);
  for (let r = 15; r <= 17; r++) {
    for (let c = 104; c <= 107; c++) rampMask[idx(c, r)] = 1;
  }

  // 8. Sand Plazas & Roads connecting every region & dungeon
  // Bastion Haven Plaza (spawn 560,1560 -> col 17.5, row 48.75)
  paintRect(13, 44, 22, 52, T_SAND);
  paintRect(11, 41, 15, 44, T_SAND); // Courtyard up to Bastion Keep gates (wx 416)
  // Bastion -> East Bridge road
  paintRect(22, 46, 41, 47, T_SAND);
  // Bastion -> Ashen North road (clear avenue east of Bastion Keep!)
  paintRect(17, 27, 18, 44, T_SAND);
  // Ashen Plateau interior roads (to Crypt entrance, Mine, and East Pass)
  paintRect(16, 17, 19, 25, T_SAND);
  paintRect(12, 13, 25, 18, T_SAND); // Crypt courtyard & mine plaza
  paintRect(25, 16, 39, 18, T_SAND); // Ashen -> Storm Citadel Pass
  // Storm Citadel interior roads
  paintRect(40, 16, 56, 18, T_SAND); // Cross-citadel avenue
  paintRect(46, 11, 49, 24, T_SAND); // Storm Citadel plaza to South Bridge
  paintRect(56, 16, 63, 18, T_SAND); // Storm -> Frostwatch Pass
  // Frostwatch interior roads
  paintRect(64, 16, 82, 18, T_SAND);
  paintRect(78, 12, 82, 17, T_SAND); // Approach to Frozen Catacombs
  paintRect(74, 17, 77, 23, T_SAND);
  // Frostwatch -> Scorched Dunes pass (rows 17..19 keeps clear below Scorched Mesa wall at row 16!)
  paintRect(82, 17, 98, 19, T_SAND);
  // Frostwatch -> Emerald Crossing road
  paintRect(74, 25, 76, 47, T_SAND);
  // Emerald Crossing main East-West road + North bridge path + Peninsula + Island path
  paintRect(46, 46, 76, 47, T_SAND);
  paintRect(47, 30, 48, 46, T_SAND); // North toward Storm Citadel bridge
  paintRect(75, 35, 90, 36, T_SAND); // Road to Bridge 4 (Scorched Dunes)
  paintRect(66, 47, 67, 49, T_SAND); // Approach to Island bridge
  paintRect(66, 54, 67, 61, T_SAND); // Island trail
  paintRect(67, 59, 88, 60, T_SAND); // Island ruins & east coast -> Bridge 6 (Toxic Mire)
  // Scorched Dunes & Toxic Mire roads
  paintRect(103, 17, 106, 39, T_SAND); // N-S Desert avenue to Bridge 5
  paintRect(103, 44, 106, 71, T_SAND); // Toxic Mire N-S causeway
  paintRect(93, 59, 112, 60, T_SAND); // Toxic Mire W-E road from Bridge 6

  // 9. Mark Bridges spanning water channels
  const markBridge = (c0, r0, c1, r1, kind) => {
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (!inBounds(c, r)) continue;
        bridgeMask[idx(c, r)] = kind; // 1 = horiz, 2 = vert
      }
    }
  };
  // Bridge 1: Bastion Haven <-> Emerald Crossing (cols 42..45, rows 46..47)
  markBridge(42, 46, 45, 47, 1);
  // Bridge 2: Emerald North Headland <-> Storm Citadel Causeway (cols 47..48, rows 26..29)
  markBridge(47, 26, 48, 29, 2);
  // Bridge 3: Emerald Mainland <-> Emerald Grove Island (cols 66..67, rows 50..53)
  markBridge(66, 50, 67, 53, 2);
  // Bridge 4: Emerald Crossing <-> Scorched Dunes (cols 91..94, rows 35..36)
  markBridge(91, 35, 94, 36, 1);
  // Bridge 5: Scorched Dunes <-> Toxic Mire (cols 103..104, rows 40..43)
  markBridge(103, 40, 104, 43, 2);
  // Bridge 6: Emerald Grove Island <-> Toxic Mire (cols 89..92, rows 59..60)
  markBridge(89, 59, 92, 60, 1);

  // 10. Compute Solid Grid from terrain + bridges + plateau cliff borders
  for (let r = 0; r < OVERWORLD_ROWS; r++) {
    for (let c = 0; c < OVERWORLD_COLS; c++) {
      const i = idx(c, r);
      const t = terrain[i];
      if (bridgeMask[i] > 0) {
        solidGrid[i] = SOLID_NONE;
      } else if (t === T_WATER) {
        solidGrid[i] = SOLID_WATER;
      } else if (t === T_CLIFF_WALL) {
        solidGrid[i] = SOLID_WALL;
      } else {
        solidGrid[i] = SOLID_NONE;
      }
    }
  }

  // Block outer stone edges of elevated plateaus (except passes & ramps) so player can't walk off cliff rims
  const blockPlateauBorder = (c0, r0, c1, r1, allowSidePass = true) => {
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = idx(c, r);
        if (terrain[i] !== T_CLIFF_TOP) continue;
        const onRim = r === r0 || c === c0 || c === c1;
        if (!onRim) continue;
        // Leave East/West passes open at rows 16..18
        if (allowSidePass && (c === c0 || c === c1) && r >= 16 && r <= 18) continue;
        solidGrid[i] = SOLID_WALL;
      }
    }
  };
  blockPlateauBorder(7, 6, 31, 25);
  blockPlateauBorder(40, 6, 56, 20);
  blockPlateauBorder(64, 6, 88, 23);
  blockPlateauBorder(99, 7, 113, 15, false);

  return { terrain, bridgeMask, rampMask, solidGrid };
}
