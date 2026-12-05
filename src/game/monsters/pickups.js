import { PAL, createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as heartPickupMod from '../../../vendor/pixelfx/src/fx/pickups/heart-pickup.js';
import * as crystalShardMod from '../../../vendor/pixelfx/src/fx/pickups/crystal-shard.js';
import * as coinSpinMod from '../../../vendor/pixelfx/src/fx/pickups/coin-spin.js';
import * as gemSpinMod from '../../../vendor/pixelfx/src/fx/pickups/gem-spin.js';
import * as powerStarMod from '../../../vendor/pixelfx/src/fx/pickups/power-star.js';
import * as xpOrbMod from '../../../vendor/pixelfx/src/fx/pickups/xp-orb.js';
import * as collectBurstMod from '../../../vendor/pixelfx/src/fx/pickups/collect-burst.js';
import { FARM_MATERIALS, RARITY_META, addFarmMaterial, advanceQuests, giveItemToPlayer, rollLootItem } from '../inventory.js';
import { clampPosSafe, emitSfx, spawnFloatingText, spawnWorldFx } from '../skills.js';
import { grantPlayerXp } from '../upgrades.js';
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

export function pickupMethods(manager) {
  return {
    spawnPickup(kind, wx, wz, value = 0, ctx = null) {
      const safe = clampPosSafe(wx, wz, 8, ctx);
      const entry = createPickupEntry(kind, safe.wx, safe.wz, value);
      manager.pickups.push(entry);
      return entry;
    },

    spawnGearDrop(wx, wz, rarityHint = null, ctx = null, heroId = null) {
      const torment = manager.getTorment(ctx);
      const item = rollLootItem(rarityHint, heroId, torment);
      return manager.spawnPickup('gear', wx, wz, item, ctx);
    },

    spawnCoreDrop(wx, wz, count = 1, ctx = null) {
      return manager.spawnPickup('core', wx, wz, count, ctx);
    },

    spawnMaterialDrop(wx, wz, materialId = 'slime_gel', amount = 1, ctx = null) {
      return manager.spawnPickup('material', wx, wz, { materialId, amount }, ctx);
    },
  };
}

export function updatePickups(manager, dt, player, ctx, zScale) {
  // Advance pickups (bounce, magnetism, collection)
  for (let i = manager.pickups.length - 1; i >= 0; i--) {
    const pk = manager.pickups[i];
    pk.age += dt;
    pk.fx?.update?.(dt);

    if (Math.abs(pk.vx) > 0.5 || Math.abs(pk.vz) > 0.5) {
      pk.wx += pk.vx * dt;
      pk.wz += pk.vz * dt;
      const damp = Math.exp(-7 * dt);
      pk.vx *= damp;
      pk.vz *= damp;
    }
    pk.wy = Math.abs(Math.sin(pk.age * 7.5)) * Math.max(0, 1 - pk.age / 0.5) * 14;

    const safe = clampPosSafe(pk.wx, pk.wz, 6, ctx);
    pk.wx = safe.wx;
    pk.wz = safe.wz;

    if (player && player.hp > 0 && pk.age >= 0.14) {
      const dx = player.wx - pk.wx;
      const dz = player.wz - pk.wz;
      const dist = Math.hypot(dx, dz / zScale);
      if (dist <= 72 && dist > 1) {
        const pull = (230 + (72 - dist) * 3.4) * dt;
        pk.wx += (dx / dist) * pull;
        pk.wz += ((dz / zScale) / dist) * pull * zScale;
      }
      const postDist = Math.hypot(player.wx - pk.wx, (player.wz - pk.wz) / zScale);
      if (pk.age >= 0.16 && postDist <= 22) {
        if (pk.kind === 'coin') {
          const gain = pk.value || 10;
          player.gold = (player.gold || 0) + gain;
          spawnFloatingText(ctx, player.wx, player.wz, 20, `+${gain}G`, false, PAL.gold);
          emitSfx(ctx, 'coin', player.wx, 0);
        } else if (pk.kind === 'xp') {
          const gain = pk.value || 20;
          if (player.gainXp) {
            player.gainXp(gain, ctx);
          } else {
            grantPlayerXp(player, gain, ctx);
          }
          spawnFloatingText(ctx, player.wx, player.wz, 18, `+${gain} XP`, false, PAL.arcane);
          emitSfx(ctx, 'xp', player.wx, 0);
        } else if (pk.kind === 'heart') {
          const heal = pk.value || 22;
          player.hp = Math.min(player.maxHp, player.hp + heal);
          spawnFloatingText(ctx, player.wx, player.wz, 20, `+${heal} HP`, false, PAL.poison);
          emitSfx(ctx, 'heal', player.wx, 0);
        } else if (pk.kind === 'mana') {
          const resGain = pk.value || 22;
          player.resource = Math.min(player.maxResource, player.resource + resGain);
          const unit = player.id === 'mage' ? 'MP' : player.id === 'ranger' ? 'FOC' : 'STA';
          spawnFloatingText(ctx, player.wx, player.wz, 20, `+${resGain} ${unit}`, false, PAL.ice);
          emitSfx(ctx, 'powerup', player.wx, 0);
        } else if (pk.kind === 'core') {
          const amt = Number.isFinite(pk.value) ? pk.value : 1;
          player.crystalCores = (player.crystalCores || 0) + amt;
          advanceQuests(player, 'core_pickup', { amount: amt }, ctx);
          spawnFloatingText(ctx, player.wx, player.wz, 22, `+${amt} CORE`, true, PAL.arcane);
          emitSfx(ctx, 'crystal', player.wx, 0);
        } else if (pk.kind === 'material') {
          const matId = pk.materialId || 'slime_gel';
          const amt = pk.amount || pk.value || 1;
          addFarmMaterial(player, matId, amt, null);
          const matMeta = FARM_MATERIALS[matId];
          const label = matMeta ? `+${amt} ${matMeta.name}` : `+${amt} Material`;
          spawnFloatingText(ctx, player.wx, player.wz, 22, label, true, matMeta?.color || PAL.gold);
          emitSfx(ctx, 'crystal', player.wx, 0);
        } else if (pk.kind === 'gear') {
          const item = pk.item || pk.value;
          if (item) {
            const gearRes = giveItemToPlayer(player, item, ctx);
            const rLbl = RARITY_META[item.rarity]?.label || 'Gear';
            spawnFloatingText(
              ctx,
              player.wx,
              player.wz,
              24,
              gearRes.salvaged ? `+${gearRes.gold}G` : `+${item.name}`,
              item.rarity === 'epic' || item.rarity === 'legendary',
              PAL.gold
            );
            if (!gearRes.salvaged) {
              ctx?.showBanner?.(`LOOT: ${item.name} (${rLbl})`, 1800);
            }
          }
        }
        spawnWorldFx(ctx, collectBurstMod, pk.wx, pk.wz, 6, {
          palette:
            pk.kind === 'coin' || pk.kind === 'gear'
              ? PAL.gold
              : pk.kind === 'mana'
                ? PAL.ice
                : PAL.arcane,
        });
        manager.pickups.splice(i, 1);
      }
    }
  }
}
