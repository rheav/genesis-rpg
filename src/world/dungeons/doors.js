import { DUNGEON_TILE_SIZE } from './constants.js';

export function buildDungeonDoors(st) {
  const { cols, rows, doorCoordList, secretCoordList, colliders, doors } = st;
  // Create Boss Gate Door spanning the DDD tiles
  if (doorCoordList.length > 0) {
    let minC = cols;
    let maxC = -1;
    let minR = rows;
    let maxR = -1;
    for (const dc of doorCoordList) {
      if (dc.c < minC) minC = dc.c;
      if (dc.c > maxC) maxC = dc.c;
      if (dc.r < minR) minR = dc.r;
      if (dc.r > maxR) maxR = dc.r;
    }
    const doorCenterWx = ((minC + maxC + 1) * 0.5) * DUNGEON_TILE_SIZE;
    const doorBottomWz = (maxR + 1) * DUNGEON_TILE_SIZE;
    const doorCollider = {
      type: 'rect',
      id: 'col_boss_door',
      tag: 'door',
      x0: minC * DUNGEON_TILE_SIZE,
      z0: minR * DUNGEON_TILE_SIZE,
      x1: (maxC + 1) * DUNGEON_TILE_SIZE,
      z1: (maxR + 1) * DUNGEON_TILE_SIZE,
      disabled: false,
    };
    colliders.push(doorCollider);
    doors.push({
      id: 'boss_door',
      kind: 'door',
      spriteId: 'dungeon_door_closed',
      closedSpriteId: 'dungeon_door_closed',
      openSpriteId: 'dungeon_door_open',
      wx: doorCenterWx,
      wz: doorBottomWz,
      wy: 0,
      scale: 2.0,
      anchor: 'bottomCenter',
      width: 96,
      height: 70,
      frameIdx: 0,
      open: false,
      shadowRx: 0,
      shadowRy: 0,
      colliderRect: doorCollider,
      cells: doorCoordList,
    });
  }

  // Create Secret Vault Arch Door spanning the E tiles (doors[1])
  if (secretCoordList.length > 0) {
    let minC = cols;
    let maxC = -1;
    let minR = rows;
    let maxR = -1;
    for (const sc of secretCoordList) {
      if (sc.c < minC) minC = sc.c;
      if (sc.c > maxC) maxC = sc.c;
      if (sc.r < minR) minR = sc.r;
      if (sc.r > maxR) maxR = sc.r;
    }
    const secretCenterWx = ((minC + maxC + 1) * 0.5) * DUNGEON_TILE_SIZE;
    const secretBottomWz = (maxR + 1) * DUNGEON_TILE_SIZE;
    const secretCollider = {
      type: 'rect',
      id: 'col_secret_gate',
      tag: 'door',
      x0: minC * DUNGEON_TILE_SIZE,
      z0: minR * DUNGEON_TILE_SIZE,
      x1: (maxC + 1) * DUNGEON_TILE_SIZE,
      z1: (maxR + 1) * DUNGEON_TILE_SIZE,
      disabled: false,
    };
    colliders.push(secretCollider);
    doors.push({
      id: 'secret_gate',
      kind: 'door',
      arched: true,
      secret: true,
      spriteId: 'dungeon_door_arch_closed',
      closedSpriteId: 'dungeon_door_arch_closed',
      openSpriteId: 'dungeon_door_arch_open',
      wx: secretCenterWx,
      wz: secretBottomWz,
      wy: 0,
      scale: 2.0,
      anchor: 'bottomCenter',
      width: 52,
      height: 70,
      frameIdx: 0,
      open: false,
      shadowRx: 0,
      shadowRy: 0,
      colliderRect: secretCollider,
      cells: secretCoordList,
    });
  }
}
