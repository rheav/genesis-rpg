import { PAL, createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as heartPickupMod from '../../../vendor/pixelfx/src/fx/pickups/heart-pickup.js';
import * as crystalShardMod from '../../../vendor/pixelfx/src/fx/pickups/crystal-shard.js';
import * as coinSpinMod from '../../../vendor/pixelfx/src/fx/pickups/coin-spin.js';
import * as gemSpinMod from '../../../vendor/pixelfx/src/fx/pickups/gem-spin.js';
import * as powerStarMod from '../../../vendor/pixelfx/src/fx/pickups/power-star.js';
import * as xpOrbMod from '../../../vendor/pixelfx/src/fx/pickups/xp-orb.js';
import { FARM_MATERIALS, rollLootItem } from '../inventory.js';
import { mSeed, takePickupId } from './ids.js';

export function getMaterialPalette(materialId) {
  if (materialId === 'slime_gel') return PAL.poison;
  if (materialId === 'frost_essence') return PAL.ice;
  if (materialId === 'ember_dust') return PAL.fire;
  return PAL.gold;
}

export function resolveMonsterMaterialDrop(m, ctx, manager) {
  const scene = ctx?.sceneManager?.activeScene || manager?.activeScene;
  const region =
    ctx?.sceneManager?.getRegionAt?.(m.wx, m.wz) ||
    scene?.getRegionAt?.(m.wx, m.wz) ||
    null;
  if (region?.materialId && FARM_MATERIALS[region.materialId]) {
    return region.materialId;
  }
  const sid = String(m.spawnId || '').toLowerCase();
  const cid = String(m.campId || '').toLowerCase();
  if (sid.startsWith('ec_') || cid.startsWith('ec_')) return 'slime_gel';
  if (sid.startsWith('ao_') || cid.startsWith('ao_')) return 'bone_shard';
  if (sid.startsWith('fr_') || cid.startsWith('fr_')) return 'frost_essence';
  if (
    sid.startsWith('sd_') ||
    sid.startsWith('tm_') ||
    sid.startsWith('sc_') ||
    cid.startsWith('sd_') ||
    cid.startsWith('tm_') ||
    cid.startsWith('sc_')
  ) {
    return 'ember_dust';
  }
  const sceneId = String(scene?.id || manager?.biome || '').toLowerCase();
  if (sceneId === 'crypt_courtyard' || sceneId === 'crypt') return 'bone_shard';
  if (sceneId === 'frozen_catacombs') return 'frost_essence';
  if (sceneId === 'storm_sanctum' || sceneId === 'sanctum') return 'ember_dust';
  if (m.kind === 'slime') return 'slime_gel';
  if (m.kind === 'ghost') return 'frost_essence';
  if (m.kind === 'skeleton' || m.kind === 'cultist' || m.kind === 'skull' || m.kind === 'archer' || m.kind === 'summoner') {
    return 'bone_shard';
  }
  return 'slime_gel';
}

export function createPickupEntry(kind, wx, wz, value) {
  let fx;
  let extra = {};
  if (kind === 'heart') {
    fx = createFx(heartPickupMod, { x: 0, y: 0, light: 0.36, seed: mSeed() });
  } else if (kind === 'mana') {
    fx = createFx(crystalShardMod, { x: 0, y: 0, palette: PAL.ice, light: 0.36, seed: mSeed() });
  } else if (kind === 'coin') {
    fx = createFx(coinSpinMod, { x: 0, y: 0, light: 0.36, seed: mSeed() });
  } else if (kind === 'core') {
    fx = createFx(crystalShardMod, { x: 0, y: 0, palette: PAL.arcane, light: 0.38, seed: mSeed() });
  } else if (kind === 'material') {
    const rawId =
      typeof value === 'object' && value
        ? value.materialId
        : typeof value === 'string'
          ? value
          : 'slime_gel';
    const materialId = FARM_MATERIALS[rawId] ? rawId : 'slime_gel';
    const amount =
      typeof value === 'object' && value
        ? Math.max(1, Math.floor(value.amount || 1))
        : 1;
    fx = createFx(gemSpinMod, {
      x: 0,
      y: 0,
      palette: getMaterialPalette(materialId),
      light: 0.36,
      seed: mSeed(),
    });
    extra = { materialId, amount, value: amount };
  } else if (kind === 'gear') {
    const item = typeof value === 'object' && value ? value : rollLootItem();
    const isHigh = item.rarity === 'epic' || item.rarity === 'legendary';
    fx = createFx(isHigh ? powerStarMod : gemSpinMod, { x: 0, y: 0, light: 0.38, seed: mSeed() });
    extra = { item, rarity: item.rarity, value: item };
  } else {
    fx = createFx(xpOrbMod, { x: 0, y: 0, light: 0.35, seed: mSeed() });
  }

  const ang = Math.random() * Math.PI * 2;
  const spd = 48 + Math.random() * 55;
  return {
    id: `pk-${takePickupId()}`,
    kind,
    wx,
    wz,
    wy: 8,
    vx: Math.cos(ang) * spd,
    vz: Math.sin(ang) * spd * 0.65,
    value,
    age: 0,
    fx,
    ...extra,
  };
}
