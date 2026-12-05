export const OVERWORLD_COLS = 120;
export const OVERWORLD_ROWS = 80;
export const TILE_SIZE = 32;
export const OVERWORLD_WIDTH = OVERWORLD_COLS * TILE_SIZE; // 3840
export const OVERWORLD_HEIGHT = OVERWORLD_ROWS * TILE_SIZE; // 2560

// Tile terrain types
export const T_WATER = 0;
export const T_GRASS = 1;
export const T_SAND = 2;
export const T_CLIFF_TOP = 3;
export const T_CLIFF_WALL = 4;

// Solid grid codes (0 walkable, 1 water, 2 cliff/building wall, 3 pit, 4 closed door)
export const SOLID_NONE = 0;
export const SOLID_WATER = 1;
export const SOLID_WALL = 2;

export const DEFAULT_CAMP_AGGRO_RADIUS = 150;
export const DEFAULT_CAMP_LEASH_RADIUS = 310;
export const DEFAULT_CAMP_RESPAWN_SEC = 40;
