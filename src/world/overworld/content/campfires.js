import { createFx } from '../../../../vendor/pixelfx/src/core/index.js';
import * as campfireMod from '../../../../vendor/pixelfx/src/fx/fire/campfire.js';

export function buildCampfires(props, colliders) {
  // --- CAMPFIRES (7 Regional Checkpoints) ---
  const campfires = [
    {
      id: 'cf_bastion',
      regionId: 'bastion_haven',
      name: 'Bastion Haven Hearth',
      wx: 470,
      wz: 1530,
      radius: 46,
      healRadius: 82,
      unlocked: true,
    },
    {
      id: 'cf_emerald',
      regionId: 'emerald_crossing',
      name: 'Emerald Crossroads Camp',
      wx: 1980,
      wz: 1445,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
    {
      id: 'cf_ashen',
      regionId: 'ashen_outpost',
      name: 'Ashen Plateau Camp',
      wx: 652,
      wz: 955,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
    {
      id: 'cf_frostwatch',
      regionId: 'frostwatch_ridge',
      name: 'Frostwatch Watchfire',
      wx: 2505,
      wz: 880,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
    {
      id: 'cf_storm',
      regionId: 'storm_citadel',
      name: 'Citadel Gate Hearth',
      wx: 1440,
      wz: 750,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
    {
      id: 'cf_desert',
      regionId: 'scorched_dunes',
      name: 'Dune Oasis Hearth',
      wx: 3360,
      wz: 768,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
    {
      id: 'cf_bog',
      regionId: 'toxic_mire',
      name: 'Mire Sanctuary Hearth',
      wx: 3360,
      wz: 1632,
      radius: 46,
      healRadius: 82,
      unlocked: false,
    },
  ];

  for (let i = 0; i < campfires.length; i++) {
    const cf = campfires[i];
    const fx = createFx(campfireMod, { x: 0, y: 0, seed: 3 + i * 17 });
    props.push({
      id: `prop_${cf.id}`,
      kind: 'campfire',
      campfireId: cf.id,
      wx: cf.wx,
      wz: cf.wz,
      wy: 0,
      radius: 13,
      shadowRx: 15,
      shadowRy: 5,
      fx,
    });
    colliders.push({ type: 'circle', id: `col_${cf.id}`, tag: 'campfire', wx: cf.wx, wz: cf.wz, radius: 13 });
  }

  return campfires;
}
