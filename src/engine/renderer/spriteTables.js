export const NPC_BADGE_GLYPHS = {
  '!': ['010', '010', '010', '000', '010'],
  '?': ['111', '001', '010', '000', '010'],
};

export const AUTO_ANIM_FPS = {
  ts_water_foam: 7,
  ts_water_rock_1: 6,
  ts_water_rock_2: 6,
  ts_water_rock_3: 6,
  ts_water_rock_4: 6,
  ts_pine_tree: 4.5,
  ts_sheep: 6,
  ts_watchtower_blue: 7,
  ts_watchtower_red: 7,
  dungeon_spout_lava: 8,
  dungeon_spout_lava_compact: 8,
  dungeon_spout_water: 8,
  dungeon_coin: 8,
  dungeon_heart: 6,
  dungeon_bomb: 8,
};

export const FLAT_GROUND_SPRITES = new Set([
  'ts_water_foam',
  'ts_water_rock_1',
  'ts_water_rock_2',
  'ts_water_rock_3',
  'ts_water_rock_4',
  'ts_bridge_h',
  'ts_bridge_v',
  'ts_bridge_shadow_tile',
  'ts_bridge_plank_broken',
  'ts_bridge_plank_broken_2',
  'ts_bridge_rubble_corner',
  'ts_tile_shadow',
  'dungeon_spikes',
  'dungeon_stairs_down',
  'dungeon_pit',
  'dungeon_ladder_pit',
  'dungeon_skull_floor',
  'dungeon_button_red',
  'dungeon_button_blue',
]);

export const NO_SHADOW_SPRITES = new Set([
  'ts_grass_tufts',
  'ts_sand_tufts',
  'ts_bone_diag',
  'ts_bone_upright',
  'dungeon_banner_red',
  'dungeon_banner_blue',
  'dungeon_banner_green',
  'dungeon_banner_gold',
  'dungeon_wall_top_cap',
  'dungeon_wall_edge_left',
  'dungeon_wall_pillar',
  'dungeon_spout_lava',
  'dungeon_spout_lava_compact',
  'dungeon_spout_water',
  'dungeon_spout_slime',
  'dungeon_arch_tall',
  'dungeon_gate_corridor_full',
  'dungeon_gate_tall_shadow',
  'dungeon_door_closed',
  'dungeon_door_open',
  'dungeon_door_arch_closed',
  'dungeon_door_arch_open',
]);

export const KEY_GLYPHS = {
  E: ['11111', '10000', '11110', '10000', '11111'],
  F: ['11111', '10000', '11110', '10000', '10000'],
  Q: ['01110', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '11110', '10100', '10010'],
  X: ['10001', '01010', '00100', '01010', '10001'],
  ' ': ['00000', '01110', '11111', '01110', '00000'],
};

export const TEXT_OUTLINE_OFFSETS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [1, 1],
];
