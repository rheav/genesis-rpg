import { createFx, PAL } from '../../../vendor/pixelfx/src/core/index.js';
import * as brazierMod from '../../../vendor/pixelfx/src/fx/fire/brazier.js';
import * as iceCrystalMod from '../../../vendor/pixelfx/src/fx/ice/ice-crystal.js';
import * as teslaCoilMod from '../../../vendor/pixelfx/src/fx/lightning/tesla-coil.js';

export function addBossRoomFx(st, bossSpawn) {
  const { def, width, props, colliders } = st;
  // Add Boss Room atmospheric PixelFX props (braziers, ice crystals, or tesla coils)
  const sanctumCenterWx = bossSpawn ? bossSpawn.wx : Math.round(width * 0.5);
  const ambientSpots = def.isBossRush
    ? [
        [224, 160],
        [896, 160],
        [224, 608],
        [896, 608],
      ]
    : [
        [sanctumCenterWx - 180, 128],
        [sanctumCenterWx + 180, 128],
        [sanctumCenterWx - 220, 320],
        [sanctumCenterWx + 220, 320],
      ];
  for (let idx = 0; idx < ambientSpots.length; idx++) {
    const [ax, az] = ambientSpots[idx];
    const mod = def.isBossRush
      ? (idx < 2 ? teslaCoilMod : brazierMod)
      : def.id === 'frozen_catacombs'
        ? iceCrystalMod
        : def.id === 'storm_sanctum'
          ? teslaCoilMod
          : brazierMod;
    const fxOpts = { x: 0, y: 0, seed: 18 + idx * 19 };
    if (def.id === 'storm_sanctum' || (def.isBossRush && idx < 2)) {
      fxOpts.palette = PAL.arcane;
      fxOpts.sparks = PAL.electric;
    }
    const fx = createFx(mod, fxOpts);
    props.push({
      id: `d_fx_${idx}`,
      kind: mod === iceCrystalMod ? 'ice-crystal' : mod === teslaCoilMod ? 'tesla-coil' : 'brazier',
      wx: ax,
      wz: az,
      wy: 0,
      radius: 12,
      shadowRx: 13,
      shadowRy: 4,
      fx,
    });
    colliders.push({ type: 'circle', id: `col_d_fx_${idx}`, tag: 'fxprop', wx: ax, wz: az, radius: 12 });
  }
}
