export function makeCampSpawns() {
  // --- MONSTER CAMPS & TRAINING DUMMY ---
  const campSpawns = [
    // Bastion Haven Training Dummy (safe sparring!)
    {
      id: 'bh_dummy',
      campId: 'bastion_training',
      kind: 'dummy',
      name: 'Training Dummy',
      wx: 680,
      wz: 1560,
      aggroRadius: 0,
      leashRadius: 0,
      campRespawnSec: 0,
      levelScale: 1.0,
    },
    // Emerald Crossing Camps (Nv. 1-4, 3 well-spaced groups = 6 mobs)
    { id: 'ec_1a', campId: 'ec_west_glade', kind: 'slime', name: 'Emerald Slime', wx: 1740, wz: 1420, aggroRadius: 150, leashRadius: 310, campRespawnSec: 36, levelScale: 1.0 },
    { id: 'ec_1b', campId: 'ec_west_glade', kind: 'archer', name: 'Briar Archer', wx: 1815, wz: 1485, aggroRadius: 150, leashRadius: 310, campRespawnSec: 36, levelScale: 1.0 },

    { id: 'ec_2a', campId: 'ec_forest_cross', kind: 'skeleton', name: 'Skeletal Vanguard', wx: 2210, wz: 1310, aggroRadius: 150, leashRadius: 310, campRespawnSec: 38, levelScale: 1.1 },
    { id: 'ec_2c', campId: 'ec_forest_cross', kind: 'slime', name: 'Acid Ooze', wx: 2265, wz: 1255, aggroRadius: 150, leashRadius: 310, campRespawnSec: 38, levelScale: 1.1 },

    { id: 'ec_4a', campId: 'ec_island_ruins', kind: 'ghost', name: 'Mist Phantom', wx: 2285, wz: 1920, aggroRadius: 150, leashRadius: 310, campRespawnSec: 40, levelScale: 1.25 },
    { id: 'ec_4c', campId: 'ec_island_ruins', kind: 'cultist', name: 'Grove Warlock', wx: 2385, wz: 1900, aggroRadius: 150, leashRadius: 310, campRespawnSec: 40, levelScale: 1.25, elite: true },

    // Ashen Outpost Camps (Nv. 5-8, 2 well-spaced groups = 5 mobs)
    { id: 'ao_1a', campId: 'ao_south_camp', kind: 'skeleton', name: 'Ashen Skeleton', wx: 445, wz: 705, aggroRadius: 150, leashRadius: 310, campRespawnSec: 38, levelScale: 1.25, elite: true },
    { id: 'ao_1b', campId: 'ao_south_camp', kind: 'archer', name: 'Cinder Bowman', wx: 525, wz: 740, aggroRadius: 150, leashRadius: 310, campRespawnSec: 38, levelScale: 1.25 },

    { id: 'ao_2a', campId: 'ao_mine_camp', kind: 'summoner', name: 'Ashen Summoner', wx: 765, wz: 550, aggroRadius: 150, leashRadius: 310, campRespawnSec: 42, levelScale: 1.4, elite: true },
    { id: 'ao_2b', campId: 'ao_mine_camp', kind: 'archer', name: 'Mine Sniper', wx: 850, wz: 590, aggroRadius: 150, leashRadius: 310, campRespawnSec: 42, levelScale: 1.35 },
    { id: 'ao_2c', campId: 'ao_mine_camp', kind: 'skull', name: 'Cinder Skull', wx: 820, wz: 495, aggroRadius: 150, leashRadius: 310, campRespawnSec: 42, levelScale: 1.35 },

    // Frostwatch Ridge Camps (Nv. 9-12, 2 well-spaced groups = 5 mobs)
    { id: 'fr_1a', campId: 'fr_ridge_entry', kind: 'ghost', name: 'Frost Wraith', wx: 2330, wz: 660, aggroRadius: 150, leashRadius: 310, campRespawnSec: 40, levelScale: 1.45 },
    { id: 'fr_1b', campId: 'fr_ridge_entry', kind: 'archer', name: 'Rime Marksman', wx: 2410, wz: 690, aggroRadius: 150, leashRadius: 310, campRespawnSec: 40, levelScale: 1.45 },

    { id: 'fr_2a', campId: 'fr_ruin_village', kind: 'summoner', name: 'Glacial Summoner', wx: 2660, wz: 580, aggroRadius: 150, leashRadius: 310, campRespawnSec: 42, levelScale: 1.6, elite: true },
    { id: 'fr_2b', campId: 'fr_ruin_village', kind: 'slime', name: 'Rime Ooze', wx: 2725, wz: 635, aggroRadius: 150, leashRadius: 310, campRespawnSec: 42, levelScale: 1.55 },
    { id: 'fr_2c', campId: 'fr_ruin_village', kind: 'skeleton', name: 'Rime Guard', wx: 2610, wz: 645, aggroRadius: 150, leashRadius: 310, campRespawnSec: 42, levelScale: 1.55 },

    // Storm Citadel Camps (Nv. 13-16, 2 well-spaced groups = 4 mobs)
    { id: 'sc_1a', campId: 'sc_causeway', kind: 'skeleton', name: 'Storm Guard', wx: 1515, wz: 600, aggroRadius: 150, leashRadius: 310, campRespawnSec: 44, levelScale: 1.8, elite: true },
    { id: 'sc_1b', campId: 'sc_causeway', kind: 'archer', name: 'Storm Sniper', wx: 1565, wz: 615, aggroRadius: 150, leashRadius: 310, campRespawnSec: 44, levelScale: 1.75 },

    { id: 'sc_2a', campId: 'sc_west_guard', kind: 'ghost', name: 'Storm Phantom', wx: 1350, wz: 485, aggroRadius: 150, leashRadius: 310, campRespawnSec: 44, levelScale: 1.9, elite: true },
    { id: 'sc_2b', campId: 'sc_west_guard', kind: 'summoner', name: 'Arcane Herald', wx: 1380, wz: 525, aggroRadius: 150, leashRadius: 310, campRespawnSec: 44, levelScale: 1.9, elite: true },

    // Scorched Dunes Camps (Nv. 12-15, 2 well-spaced groups = 4 mobs)
    { id: 'sd_1a', campId: 'sd_west_dunes', kind: 'archer', name: 'Dune Marksman', wx: 3200, wz: 925, aggroRadius: 150, leashRadius: 310, campRespawnSec: 40, levelScale: 1.6 },
    { id: 'sd_1b', campId: 'sd_west_dunes', kind: 'skeleton', name: 'Sunbleached Raider', wx: 3265, wz: 965, aggroRadius: 150, leashRadius: 310, campRespawnSec: 40, levelScale: 1.6 },

    { id: 'sd_3a', campId: 'sd_mesa_summit', kind: 'ghost', name: 'Mirage Wraith', wx: 3320, wz: 380, aggroRadius: 150, leashRadius: 310, campRespawnSec: 44, levelScale: 1.85, elite: true },
    { id: 'sd_3b', campId: 'sd_mesa_summit', kind: 'summoner', name: 'Solar Warlock', wx: 3480, wz: 380, aggroRadius: 150, leashRadius: 310, campRespawnSec: 44, levelScale: 1.8, elite: true },

    // Toxic Mire Camps (Nv. 15-18, 2 well-spaced groups = 4 mobs)
    { id: 'tm_1a', campId: 'tm_west_bog', kind: 'slime', name: 'Blight Ooze', wx: 3120, wz: 1765, aggroRadius: 150, leashRadius: 310, campRespawnSec: 42, levelScale: 1.7 },
    { id: 'tm_1c', campId: 'tm_west_bog', kind: 'slime', name: 'Plague Glob', wx: 3130, wz: 1840, aggroRadius: 150, leashRadius: 310, campRespawnSec: 42, levelScale: 1.75, elite: true },

    { id: 'tm_3a', campId: 'tm_south_bog', kind: 'ghost', name: 'Mire Specter', wx: 3310, wz: 2170, aggroRadius: 150, leashRadius: 310, campRespawnSec: 44, levelScale: 1.9, elite: true },
    { id: 'tm_3b', campId: 'tm_south_bog', kind: 'summoner', name: 'Rot Conjurer', wx: 3410, wz: 2200, aggroRadius: 150, leashRadius: 310, campRespawnSec: 44, levelScale: 1.9, elite: true },
  ];
  return campSpawns;
}

export function makeOverworldDestructibles() {
  // --- DESTRUCTIBLES (Barrels & Crates) ---
  const destructibles = [
    { id: 'ow_dest_1', kind: 'crate', wx: 730, wz: 1545, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_2', kind: 'crate', wx: 755, wz: 1565, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_3', kind: 'barrel', wx: 1755, wz: 1400, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_4', kind: 'crate', wx: 1935, wz: 1410, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_5', kind: 'barrel', wx: 2245, wz: 1340, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_6', kind: 'crate', wx: 2300, wz: 1955, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_7', kind: 'barrel', wx: 455, wz: 685, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_8', kind: 'barrel', wx: 790, wz: 525, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_9', kind: 'crate', wx: 830, wz: 565, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_10', kind: 'barrel', wx: 2385, wz: 645, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_11', kind: 'crate', wx: 2685, wz: 605, radius: 14, hp: 20, maxHp: 20 },
    { id: 'ow_dest_12', kind: 'barrel', wx: 1500, wz: 540, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_13', kind: 'barrel', wx: 1575, wz: 540, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_14', kind: 'crate', wx: 3290, wz: 920, radius: 14, hp: 22, maxHp: 22 },
    { id: 'ow_dest_15', kind: 'barrel', wx: 3440, wz: 790, radius: 14, hp: 24, maxHp: 24 },
    { id: 'ow_dest_16', kind: 'crate', wx: 3320, wz: 1680, radius: 14, hp: 22, maxHp: 22 },
    { id: 'ow_dest_17', kind: 'barrel', wx: 3460, wz: 2150, radius: 14, hp: 24, maxHp: 24 },
  ];
  return destructibles;
}
