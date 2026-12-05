import { createFx, PAL } from '../../../vendor/pixelfx/src/core/index.js';
import * as healMod from '../../../vendor/pixelfx/src/fx/holy/heal.js';
import * as manaBurstMod from '../../../vendor/pixelfx/src/fx/arcane/mana-burst.js';
import * as blessingMod from '../../../vendor/pixelfx/src/fx/holy/blessing.js';
import { MAX_BACKPACK_SIZE, FARM_MATERIALS, RARITY_META } from '../../data/items.js';
import { BLACKSMITH_OFFERS, ALCHEMIST_OFFERS } from '../../data/shopOffers.js';
import { createDefaultMaterials } from './materials.js';
import { nextSeed, rollLootItem, giveItemToPlayer } from './gearItems.js';

// ================= SHOPS: BLACKSMITH & ALCHEMIST =================

export function getBlacksmithCost(offerId, currentRank = 0) {
  const offer = BLACKSMITH_OFFERS[offerId];
  if (!offer) return 9999;
  const r = Math.max(0, Math.floor(currentRank || 0));
  return offer.baseCost + r * offer.stepCost;
}

export function getBlacksmithMaterialCost(offerId, currentRank = 0) {
  const r = Math.max(0, Math.floor(currentRank || 0));
  if (r < 2) return null;
  let materialId = 'slime_gel';
  if (offerId === 'temper') {
    materialId = r >= 7 ? 'ember_dust' : r >= 5 ? 'frost_essence' : 'bone_shard';
  } else if (offerId === 'fortify') {
    materialId = r >= 5 ? 'frost_essence' : 'slime_gel';
  } else if (offerId === 'celerity') {
    materialId = r >= 5 ? 'bone_shard' : 'slime_gel';
  }
  const count = r >= 5 ? 3 : 2;
  const meta = FARM_MATERIALS[materialId];
  return {
    materialId,
    count,
    name: meta?.name || materialId,
    shortName: meta?.shortName || materialId,
  };
}

export function getBlacksmithOffers(player = null) {
  return Object.values(BLACKSMITH_OFFERS).map((offer) => {
    const rank = Math.max(0, Math.floor(player?.blacksmithRanks?.[offer.id] || 0));
    const cost = getBlacksmithCost(offer.id, rank);
    const materialCost = getBlacksmithMaterialCost(offer.id, rank);
    const ownedMaterial = materialCost ? Math.max(0, Math.floor(player?.materials?.[materialCost.materialId] || 0)) : 0;
    const maxed = rank >= (offer.maxRank || 10);
    const canAffordGold = (player?.gold || 0) >= cost;
    const canAffordMat = !materialCost || ownedMaterial >= materialCost.count;
    return {
      ...offer,
      rank,
      cost,
      materialCost,
      materialName: materialCost?.name || null,
      ownedMaterial,
      maxed,
      canAfford: !maxed && canAffordGold && canAffordMat,
    };
  });
}

export function applyBlacksmithUpgrade(player, offerId, ctx = {}) {
  if (!player) return { ok: false, reason: 'no_player' };
  const offer = BLACKSMITH_OFFERS[offerId];
  if (!offer) return { ok: false, reason: 'invalid_offer' };

  if (!player.blacksmithRanks || typeof player.blacksmithRanks !== 'object') {
    player.blacksmithRanks = { temper: 0, fortify: 0, celerity: 0 };
  }
  if (!player.materials || typeof player.materials !== 'object') {
    player.materials = createDefaultMaterials();
  }
  const rank = Math.max(0, Math.floor(player.blacksmithRanks[offerId] || 0));
  if (rank >= offer.maxRank) {
    return { ok: false, reason: 'max_rank', rank };
  }
  const cost = getBlacksmithCost(offerId, rank);
  if ((player.gold || 0) < cost) {
    return { ok: false, reason: 'insufficient_gold', cost, gold: player.gold || 0 };
  }
  const matCost = getBlacksmithMaterialCost(offerId, rank);
  if (matCost) {
    const owned = Math.max(0, Math.floor(player.materials[matCost.materialId] || 0));
    if (owned < matCost.count) {
      ctx?.showBanner?.(`Falta: ${matCost.count}x ${matCost.name}`, 1600);
      return {
        ok: false,
        reason: 'insufficient_materials',
        materialId: matCost.materialId,
        materialName: matCost.name,
        required: matCost.count,
        owned,
      };
    }
    player.materials[matCost.materialId] = owned - matCost.count;
  }

  player.gold -= cost;
  player.blacksmithRanks[offerId] = rank + 1;
  const prevMaxHp = player.maxHp;
  player.recomputeStats?.();
  if (player.maxHp > prevMaxHp) {
    player.hp = Math.min(player.maxHp, player.hp + (player.maxHp - prevMaxHp));
  }

  if (Array.isArray(player.fxList)) {
    player.fxList.push({
      fx: createFx(blessingMod, { x: 0, y: 0, palette: PAL.holy, light: 0.36, seed: nextSeed() }),
      ox: 0,
      oz: 0,
      oy: 0,
    });
  }
  ctx?.playSfx?.('equip', { wx: player.wx });
  ctx?.showBanner?.(`${offer.name} (Rank ${rank + 1})!`, 1500);
  return {
    ok: true,
    offerId,
    rank: rank + 1,
    cost,
    materialCost: matCost,
    nextCost: getBlacksmithCost(offerId, rank + 1),
    nextMaterialCost: getBlacksmithMaterialCost(offerId, rank + 1),
    gold: player.gold,
    materials: { ...player.materials },
  };
}

export const upgradeBlacksmithRank = applyBlacksmithUpgrade;

export function getAlchemistOffers(player = null) {
  return Object.values(ALCHEMIST_OFFERS).map((offer) => {
    const mc = offer.materialCost || null;
    const ownedMaterial = mc ? Math.max(0, Math.floor(player?.materials?.[mc.materialId] || 0)) : 0;
    const owned =
      offer.id === 'hp_potion' || offer.id === 'brew_hp_pack'
        ? player?.hpPotions || 0
        : offer.id === 'mp_potion' || offer.id === 'brew_mp_pack'
          ? player?.mpPotions || 0
          : undefined;
    return {
      ...offer,
      owned,
      materialName: mc?.name || null,
      ownedMaterial,
      canAfford:
        (player?.gold || 0) >= offer.cost &&
        (!mc || ownedMaterial >= mc.count),
    };
  });
}

export function buyAlchemistOffer(player, offerId, ctx = {}) {
  if (!player) return { ok: false, reason: 'no_player' };
  const offer = ALCHEMIST_OFFERS[offerId];
  if (!offer) return { ok: false, reason: 'invalid_offer' };
  if (!player.materials || typeof player.materials !== 'object') {
    player.materials = createDefaultMaterials();
  }
  if ((player.gold || 0) < offer.cost) {
    return { ok: false, reason: 'insufficient_gold', cost: offer.cost, gold: player.gold || 0 };
  }
  // shortcut: the relic is rolled after paying, so any full backpack refuses; fine while 1 free slot is enough
  if (offerId === 'mystery_gear' && (player.backpack?.length || 0) >= MAX_BACKPACK_SIZE) {
    ctx?.showBanner?.('Mochila cheia: libere 1 espaço para a relíquia', 1800);
    return { ok: false, reason: 'backpack_full' };
  }
  const mc = offer.materialCost || null;
  if (mc) {
    const ownedMat = Math.max(0, Math.floor(player.materials[mc.materialId] || 0));
    if (ownedMat < mc.count) {
      ctx?.showBanner?.(`Falta: ${mc.count}x ${mc.name}`, 1600);
      return {
        ok: false,
        reason: 'insufficient_materials',
        materialId: mc.materialId,
        materialName: mc.name,
        required: mc.count,
        owned: ownedMat,
      };
    }
    player.materials[mc.materialId] = ownedMat - mc.count;
  }

  player.gold -= offer.cost;

  if (offerId === 'hp_potion' || offerId === 'brew_hp_pack') {
    player.hpPotions = (player.hpPotions || 0) + 1;
    if (Array.isArray(player.fxList)) {
      player.fxList.push({
        fx: createFx(healMod, { x: 0, y: 0, palette: PAL.holy, light: 0.36, seed: nextSeed() }),
        ox: 0,
        oz: 0,
        oy: 0,
      });
    }
    ctx?.playSfx?.('buy', { wx: player.wx });
    return {
      ok: true,
      offerId,
      cost: offer.cost,
      materialCost: mc,
      hpPotions: player.hpPotions,
      gold: player.gold,
      materials: { ...player.materials },
    };
  }

  if (offerId === 'mp_potion' || offerId === 'brew_mp_pack') {
    player.mpPotions = (player.mpPotions || 0) + 1;
    if (Array.isArray(player.fxList)) {
      player.fxList.push({
        fx: createFx(manaBurstMod, { x: 0, y: 0, palette: PAL.arcane, light: 0.36, seed: nextSeed() }),
        ox: 0,
        oz: 0,
        oy: 0,
      });
    }
    ctx?.playSfx?.('buy', { wx: player.wx });
    return {
      ok: true,
      offerId,
      cost: offer.cost,
      materialCost: mc,
      mpPotions: player.mpPotions,
      gold: player.gold,
      materials: { ...player.materials },
    };
  }

  // mystery_gear
  const rolled = rollLootItem('rare+', player.id);
  const res = giveItemToPlayer(player, rolled, ctx);
  ctx?.playSfx?.('buy', { wx: player.wx });
  ctx?.showBanner?.(`Alchemist Mystery Relic: ${rolled.name} (${RARITY_META[rolled.rarity].label})!`, 1900);
  return {
    ok: true,
    offerId,
    cost: offer.cost,
    item: res.item,
    equipped: res.equipped,
    gold: player.gold,
  };
}
