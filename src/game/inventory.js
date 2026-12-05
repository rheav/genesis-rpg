import { createFx, PAL } from '../../vendor/pixelfx/src/core/index.js';
import * as healMod from '../../vendor/pixelfx/src/fx/holy/heal.js';
import * as manaBurstMod from '../../vendor/pixelfx/src/fx/arcane/mana-burst.js';
import * as blessingMod from '../../vendor/pixelfx/src/fx/holy/blessing.js';
import * as collectBurstMod from '../../vendor/pixelfx/src/fx/pickups/collect-burst.js';
import { grantPlayerXp } from './upgrades.js';
import { GEAR_SLOTS, RARITY_ORDER, MAX_BACKPACK_SIZE, MAX_STASH_SIZE, ENCHANT_GOLD_COST, ENCHANT_CORE_COST, FUSE_GOLD_COST, VALID_FARM_MATERIAL_IDS, FARM_MATERIALS, RARITY_META } from '../data/items.js';
import { normalizeBonuses, normalizeVisuals } from './inventory/gearNormalize.js';
import { GEAR_POOL, TEMPLATE_BY_ID } from '../data/gearPool.js';
import { BLACKSMITH_OFFERS, ALCHEMIST_OFFERS } from '../data/shopOffers.js';
import { VANE_COORDS, QUEST_CHAIN } from '../data/questChain.js';
import { ENCHANT_ELEMENTS } from '../data/enchantElements.js';
export { GEAR_SLOTS, RARITY_ORDER, MAX_BACKPACK_SIZE, MAX_STASH_SIZE, ENCHANT_GOLD_COST, ENCHANT_CORE_COST, FUSE_GOLD_COST, VALID_FARM_MATERIAL_IDS, FARM_MATERIALS, RARITY_META, GEAR_POOL, BLACKSMITH_OFFERS, ALCHEMIST_OFFERS, QUEST_CHAIN, ENCHANT_ELEMENTS };

export function createDefaultMaterials() {
  return {
    slime_gel: 0,
    bone_shard: 0,
    frost_essence: 0,
    ember_dust: 0,
  };
}

export function normalizeMaterials(raw = {}) {
  const out = createDefaultMaterials();
  if (!raw || typeof raw !== 'object') return out;
  for (const id of VALID_FARM_MATERIAL_IDS) {
    const n = Number(raw[id]);
    out[id] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  return out;
}

export function addFarmMaterial(player, materialId, count = 1, ctx = null) {
  if (!player) return 0;
  const id = String(materialId || '').trim().toLowerCase();
  const mat = FARM_MATERIALS[id];
  if (!mat) return 0;
  const add = Math.max(1, Math.floor(Number(count) || 1));
  if (!player.materials || typeof player.materials !== 'object') {
    player.materials = createDefaultMaterials();
  }
  player.materials[id] = Math.max(0, Math.floor(player.materials[id] || 0)) + add;
  if (ctx) {
    ctx?.playSfx?.('coin', { wx: player.wx });
    ctx?.showBanner?.(`+${add} ${mat.name}`, 1400);
  }
  return player.materials[id];
}

let invSeed = 3100;
let itemUidSeq = 1;
const nextSeed = () => (invSeed = (invSeed + 29) % 99991);

export function cloneGearItem(item) {
  if (!item || typeof item !== 'object') return null;
  const rarity = RARITY_META[item.rarity] ? item.rarity : 'common';
  return {
    id: item.id || `gear_${item.templateId || 'item'}_${itemUidSeq++}`,
    templateId: item.templateId || item.id || 'unknown',
    name: item.name || 'Relic',
    slot: GEAR_SLOTS.includes(item.slot) ? item.slot : 'ring',
    rarity,
    hero: item.hero || 'all',
    desc: item.desc || '',
    sellGold: Number.isFinite(item.sellGold) ? item.sellGold : RARITY_META[rarity].sellGold,
    enchanted: item.enchanted || null,
    // Items saved before maxResource was kept get it back from their template
    bonuses: normalizeBonuses({ maxResource: TEMPLATE_BY_ID[item.templateId]?.bonuses?.maxResource, ...item.bonuses }),
    gearVisuals: normalizeVisuals(item.gearVisuals),
  };
}

export function createItemFromTemplate(templateId) {
  const tpl = TEMPLATE_BY_ID[templateId] || GEAR_POOL[0];
  return cloneGearItem({
    ...tpl,
    id: `gear_${tpl.templateId}_${itemUidSeq++}`,
  });
}

function pickWeightedRarity(rarityHint, tormentLevel = 0) {
  const t = Math.max(0, Math.min(3, Math.floor(tormentLevel || 0)));
  if (rarityHint && RARITY_META[rarityHint]) return rarityHint;
  if (rarityHint === 'rare+') {
    const legWeight = 5 + t * 8;
    const epicWeight = 16 + t * 6;
    const roll = Math.random() * (30 + epicWeight + legWeight);
    if (roll < 30) return 'rare';
    if (roll < 30 + epicWeight) return 'epic';
    return 'legendary';
  }
  if (rarityHint === 'epic+') {
    return Math.random() < Math.max(0.42, 0.78 - t * 0.1) ? 'epic' : 'legendary';
  }
  const weights = RARITY_ORDER.map((key) =>
    // Torment adds weight only (legendary about 4% / 9% / 13% / 16% of plain drops at T0-T3)
    key === 'legendary' ? RARITY_META[key].weight + t * 6 : key === 'epic' ? RARITY_META[key].weight + t * 6 : RARITY_META[key].weight
  );
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < RARITY_ORDER.length; i++) {
    r -= weights[i];
    if (r <= 0) return RARITY_ORDER[i];
  }
  return 'common';
}

export function rollLootItem(rarityHint = null, heroId = null, tormentLevel = 0) {
  const rarity = pickWeightedRarity(rarityHint, tormentLevel);
  let candidates = GEAR_POOL.filter((item) => item.rarity === rarity);
  if (heroId) {
    const heroMatches = candidates.filter((item) => item.hero === 'all' || item.hero === heroId);
    if (heroMatches.length > 0) candidates = heroMatches;
  }
  if (candidates.length === 0) {
    candidates = GEAR_POOL;
  }
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  return createItemFromTemplate(picked.templateId);
}

export function computeGearStats(equipment = {}, blacksmithRanks = {}) {
  const stats = {
    dmgMult: 1,
    maxHp: 0,
    speed: 0,
    critBonus: 0,
    cooldownMult: 1,
    armorMitigation: 0,
    lifesteal: 0,
    maxResource: 0,
    gearVisuals: {
      weaponTint: null,
      helmTint: null,
      capeTint: null,
      auraElement: null,
    },
  };

  for (const slot of GEAR_SLOTS) {
    const item = equipment?.[slot];
    if (!item || typeof item !== 'object') continue;
    const b = item.bonuses || {};
    const rawDmg = Number(b.dmgMult ?? 1);
    if (Number.isFinite(rawDmg)) {
      const factor = rawDmg >= 1 ? rawDmg : rawDmg > 0 ? 1 + rawDmg : 1;
      stats.dmgMult *= factor;
    }
    stats.maxHp += Math.round(Number(b.maxHp || 0));
    stats.speed += Math.round(Number(b.speed || 0));
    stats.critBonus += Number(b.critBonus || 0);

    const rawCd = Number(b.cooldownMult ?? 1);
    if (Number.isFinite(rawCd) && rawCd > 0) {
      const cdFactor = rawCd < 0.5 ? Math.max(0.55, 1 - rawCd) : rawCd;
      stats.cooldownMult *= cdFactor;
    }

    stats.armorMitigation += Number(b.armorMitigation || 0);
    stats.lifesteal += Number(b.lifesteal || 0);
    stats.maxResource += Math.round(Number(b.maxResource || 0));
  }

  // Visuals priority across slots
  stats.gearVisuals.weaponTint =
    equipment?.weapon?.gearVisuals?.weaponTint ||
    equipment?.rune?.gearVisuals?.weaponTint ||
    null;
  stats.gearVisuals.helmTint =
    equipment?.helm?.gearVisuals?.helmTint || null;
  stats.gearVisuals.capeTint =
    equipment?.helm?.gearVisuals?.capeTint ||
    equipment?.rune?.gearVisuals?.capeTint ||
    equipment?.ring?.gearVisuals?.capeTint ||
    null;
  stats.gearVisuals.auraElement =
    equipment?.rune?.gearVisuals?.auraElement ||
    equipment?.weapon?.gearVisuals?.auraElement ||
    equipment?.ring?.gearVisuals?.auraElement ||
    null;

  // Blacksmith rank scaling
  const temper = Math.max(0, Math.floor(blacksmithRanks?.temper || 0));
  const fortify = Math.max(0, Math.floor(blacksmithRanks?.fortify || 0));
  const celerity = Math.max(0, Math.floor(blacksmithRanks?.celerity || 0));

  if (temper > 0) stats.dmgMult *= 1 + temper * 0.12;
  if (fortify > 0) {
    stats.maxHp += fortify * 20;
    stats.armorMitigation += fortify * 0.04;
  }
  if (celerity > 0) {
    stats.cooldownMult *= Math.pow(0.94, celerity);
  }

  stats.dmgMult = Number(stats.dmgMult.toFixed(3));
  stats.critBonus = Number(Math.min(0.6, stats.critBonus).toFixed(3));
  stats.cooldownMult = Number(Math.max(0.45, stats.cooldownMult).toFixed(3));
  stats.armorMitigation = Number(Math.min(0.65, Math.max(0, stats.armorMitigation)).toFixed(3));
  stats.lifesteal = Number(Math.min(0.3, Math.max(0, stats.lifesteal)).toFixed(3));

  return stats;
}

// True when giveItemToPlayer could only auto-salvage the item: no free compatible slot and a full backpack.
// Paid and quest rewards check this first and refuse, so they are never turned into gold behind the player's back.
function wouldAutoSalvage(player, gear) {
  const slotEmpty = !player.equipment?.[gear.slot];
  const heroOk = !gear.hero || gear.hero === 'all' || gear.hero === player.id;
  return !(slotEmpty && heroOk) && (player.backpack?.length || 0) >= MAX_BACKPACK_SIZE;
}

export function giveItemToPlayer(player, item, ctx = {}) {
  if (!player || !item) return { added: false, equipped: false, salvaged: false, item: null };
  const gear = cloneGearItem(item);
  if (!player.equipment || typeof player.equipment !== 'object') {
    player.equipment = { weapon: null, helm: null, ring: null, rune: null };
  }
  if (!Array.isArray(player.backpack)) {
    player.backpack = [];
  }

  // Auto-equip if that slot is currently empty and compatible with hero
  const slotEmpty = !player.equipment[gear.slot];
  const heroOk = !gear.hero || gear.hero === 'all' || gear.hero === player.id;
  if (slotEmpty && heroOk) {
    player.equipment[gear.slot] = gear;
    player.recomputeStats?.();
    if (Array.isArray(player.fxList)) {
      player.fxList.push({
        fx: createFx(collectBurstMod, { x: 0, y: 0, palette: PAL.holy, seed: nextSeed() }),
        ox: 0,
        oz: 0,
        oy: 0,
      });
    }
    ctx?.playSfx?.('equip', { wx: player.wx });
    return { added: true, equipped: true, salvaged: false, item: gear };
  }

  if (player.backpack.length < MAX_BACKPACK_SIZE) {
    player.backpack.push(gear);
    ctx?.playSfx?.('pickup', { wx: player.wx });
    return { added: true, equipped: false, salvaged: false, item: gear };
  }

  // Backpack full -> auto-salvage into Gold
  const goldVal = gear.sellGold || RARITY_META[gear.rarity]?.sellGold || 18;
  player.gold = (player.gold || 0) + goldVal;
  ctx?.playSfx?.('coin', { wx: player.wx });
  ctx?.showBanner?.(`Pack Full! Auto-Salvaged ${gear.name} (+${goldVal}g)`, 1700);
  return { added: false, equipped: false, salvaged: true, gold: goldVal, item: gear };
}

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

// ================= QUEST CHAIN (Comandante Vane) =================

function resolveQuestGuideFields(def, status, clearedDungeons = null, level = null) {
  if (!def) {
    return {
      guideWx: VANE_COORDS.wx,
      guideWz: VANE_COORDS.wz,
      zoneHint: 'Bastion Haven',
      actionHint: 'Explore o mundo',
    };
  }
  if (status === 'ready') {
    return {
      guideWx: VANE_COORDS.wx,
      guideWz: VANE_COORDS.wz,
      zoneHint: 'Bastion Haven · Cidade Segura',
      actionHint: 'Retorne ao Comandante Vane [E] para resgatar!',
    };
  }
  // Under-level heroes are sent to train in the previous quest's zone first
  const prevDef = QUEST_CHAIN[QUEST_CHAIN.indexOf(def) - 1];
  if (def.minLevel && Number.isFinite(level) && level < def.minLevel && prevDef) {
    return {
      guideWx: prevDef.guideWx,
      guideWz: prevDef.guideWz,
      zoneHint: prevDef.zoneHint,
      actionHint: `Treine em ${prevDef.zoneHint.split(' · ')[0]} até o Nv. ${def.minLevel} (você: Nv. ${level})`,
    };
  }
  if (def.id === 'conqueror' && Array.isArray(clearedDungeons)) {
    if (!clearedDungeons.includes('crypt_courtyard')) {
      return {
        guideWx: 420,
        guideWz: 440,
        zoneHint: 'Ashen Outpost → Cripta',
        actionHint: 'Entre no Portal da Cripta (Noroeste)',
      };
    }
    if (!clearedDungeons.includes('frozen_catacombs')) {
      return {
        guideWx: 2580,
        guideWz: 400,
        zoneHint: 'Frostwatch Ridge · Nv. 9–12',
        actionHint: 'Siga para Catacumbas Congeladas (Nordeste)',
      };
    }
    if (!clearedDungeons.includes('storm_sanctum')) {
      return {
        guideWx: 1536,
        guideWz: 385,
        zoneHint: 'Storm Citadel · Nv. 13–16',
        actionHint: 'Entre no Santuário da Tempestade (Norte-Centro)',
      };
    }
  }
  return {
    guideWx: def.guideWx ?? VANE_COORDS.wx,
    guideWz: def.guideWz ?? VANE_COORDS.wz,
    zoneHint: def.zoneHint || 'Bastion Haven',
    actionHint: def.actionHint || def.desc,
  };
}

function makeActiveQuestFromDef(def, status = 'active', progress = 0, clearedDungeons = null) {
  if (!def) return null;
  const clampedProg = Math.min(def.target, Math.max(0, Math.floor(progress || 0)));
  const resolvedStatus = clampedProg >= def.target ? 'ready' : status;
  const guide = resolveQuestGuideFields(def, resolvedStatus, clearedDungeons);
  return {
    id: def.id,
    title: def.title,
    desc: def.desc,
    target: def.target,
    progress: clampedProg,
    status: resolvedStatus,
    completed: resolvedStatus === 'ready',
    rewardGold: def.rewardGold,
    rewardXp: def.rewardXp,
    rewardTemplateId: def.rewardTemplateId,
    rewardHint: def.rewardHint,
    ...guide,
  };
}

export function createQuestState() {
  return {
    index: 0,
    completedIds: [],
    allCompleted: false,
    active: makeActiveQuestFromDef(QUEST_CHAIN[0], 'active', 0),
  };
}

export function normalizeQuestState(raw) {
  if (!raw || typeof raw !== 'object') return createQuestState();
  const completedIds = Array.isArray(raw.completedIds) ? [...raw.completedIds] : [];
  let idx = Number.isFinite(raw.index) ? Math.max(0, Math.floor(raw.index)) : completedIds.length;
  if (idx >= QUEST_CHAIN.length || raw.allCompleted) {
    return {
      index: QUEST_CHAIN.length,
      completedIds,
      allCompleted: true,
      active: null,
    };
  }
  const def = QUEST_CHAIN[idx];
  const rawActive = raw.active && raw.active.id === def.id ? raw.active : null;
  const status = rawActive?.status === 'available' ? 'available' : 'active';
  const progress = rawActive?.progress ?? 0;
  return {
    index: idx,
    completedIds,
    allCompleted: false,
    active: makeActiveQuestFromDef(def, status, progress),
  };
}

export function getQuestSnapshot(quests, clearedDungeons = null, level = null) {
  const source = quests?.quests && typeof quests.quests === 'object' ? quests.quests : quests;
  const qState = source?.active !== undefined ? source : createQuestState();
  const def = qState.active
    ? QUEST_CHAIN.find((d) => d.id === qState.active.id) || QUEST_CHAIN[qState.index]
    : null;
  const guide = qState.active
    ? resolveQuestGuideFields(def, qState.active.status, clearedDungeons, level)
    : {
        guideWx: 1592,
        guideWz: 448,
        zoneHint: 'Storm Citadel',
        actionHint: 'Explore novos biomas ou desafie o Boss Rush!',
      };
  const enrichedActive = qState.active
    ? { ...qState.active, ...guide }
    : null;
  return {
    index: qState.index,
    totalQuests: QUEST_CHAIN.length,
    completedIds: [...(qState.completedIds || [])],
    allCompleted: Boolean(qState.allCompleted),
    active: enrichedActive,
    ...guide,
  };
}

export function acceptQuest(player, ctx = {}) {
  if (!player) return { ok: false, reason: 'no_player' };
  if (!player.quests) player.quests = createQuestState();
  const q = player.quests.active;
  if (!q) return { ok: false, reason: 'all_completed' };
  if (q.status === 'available') {
    q.status = q.progress >= q.target ? 'ready' : 'active';
  }
  ctx?.playSfx?.('ui', { wx: player.wx });
  return { ok: true, quest: { ...q } };
}

/**
 * Advance the player's active quest on world/combat events.
 * Accepts both `(event, payload, ctx)` and `(player, event, payload, ctx)`.
 */
export function advanceQuests(arg1, arg2, arg3, arg4) {
  let player = null;
  let event = arg1;
  let payload = arg2;
  let ctx = arg3;
  if (arg1 && typeof arg1 === 'object' && typeof arg2 === 'string') {
    player = arg1;
    event = arg2;
    payload = arg3 || {};
    ctx = arg4 || {};
  } else {
    payload = arg2 || {};
    ctx = arg3 || {};
    player = payload.player || ctx.player || null;
  }

  if (!player) return null;
  if (!player.quests) player.quests = createQuestState();
  const q = player.quests.active;
  if (!q || q.status === 'ready' || player.quests.allCompleted) return q || null;

  let nextProgress = q.progress;
  const ev = String(event || '').toLowerCase();

  if (q.id === 'outskirts' && (ev === 'kill' || ev === 'kill_overworld')) {
    const isDummy = Boolean(payload.isDummy || payload.kind === 'dummy');
    const isOverworld =
      payload.isOverworld === true ||
      payload.sceneId === 'overworld' ||
      (!payload.sceneId && !payload.isDungeon);
    if (!isDummy && isOverworld) {
      nextProgress = Math.min(q.target, q.progress + (payload.amount || 1));
    }
  } else if (q.id === 'crystal_cores' && (ev === 'core_pickup' || ev === 'crystal_core' || ev === 'pickup_core')) {
    nextProgress = Math.min(q.target, q.progress + (payload.amount || 1));
  } else if (q.id === 'warden' && (ev === 'kill' || ev === 'boss_kill' || ev === 'kill_warden' || ev === 'dungeon_clear')) {
    const isWarden =
      payload.bossId === 'warden' ||
      payload.bossType === 'warden' ||
      payload.dungeonId === 'crypt_courtyard' ||
      /warden/i.test(String(payload.name || ''));
    if (isWarden || ev === 'kill_warden') {
      nextProgress = q.target;
    }
  } else if (q.id === 'conqueror' && (ev === 'dungeon_clear' || ev === 'clear_dungeons' || ev === 'scene_sync')) {
    const clearedList = Array.isArray(payload.clearedDungeons)
      ? payload.clearedDungeons
      : Array.isArray(ctx?.clearedDungeons)
      ? ctx.clearedDungeons
      : null;
    if (clearedList) {
      nextProgress = Math.min(q.target, clearedList.length);
    } else if (ev === 'dungeon_clear' || ev === 'clear_dungeons') {
      nextProgress = Math.min(q.target, q.progress + 1);
    }
  }

  if (nextProgress !== q.progress) {
    q.progress = nextProgress;
    const def = QUEST_CHAIN[player.quests.index] || QUEST_CHAIN.find((d) => d.id === q.id);
    if (q.progress >= q.target) {
      q.status = 'ready';
      q.completed = true;
      Object.assign(q, resolveQuestGuideFields(def, 'ready', payload.clearedDungeons || ctx?.clearedDungeons));
      ctx?.playSfx?.('quest', { wx: player.wx });
      ctx?.showBanner?.(`Missão Concluída: ${q.title}! Volte ao Comandante Vane`, 2200);
    } else if (def?.id === 'conqueror') {
      Object.assign(q, resolveQuestGuideFields(def, q.status, payload.clearedDungeons || ctx?.clearedDungeons));
    }
  }
  return { ...q };
}

export function claimQuest(player, ctx = {}) {
  if (!player) return { ok: false, reason: 'no_player' };
  if (!player.quests) player.quests = createQuestState();
  const q = player.quests.active;
  if (!q) return { ok: false, reason: 'all_completed' };
  if (q.status !== 'ready' && q.progress < q.target) {
    return { ok: false, reason: 'incomplete', quest: { ...q } };
  }

  const def = QUEST_CHAIN[player.quests.index] || QUEST_CHAIN.find((d) => d.id === q.id);
  const gold = q.rewardGold ?? def?.rewardGold ?? 100;
  const xp = q.rewardXp ?? def?.rewardXp ?? 120;
  const tplId = q.rewardTemplateId ?? def?.rewardTemplateId ?? 'wardens_edge';

  const rewardItem = createItemFromTemplate(tplId);
  if (wouldAutoSalvage(player, rewardItem)) {
    ctx?.showBanner?.('Mochila cheia: libere 1 espaço para receber a recompensa', 1800);
    return { ok: false, reason: 'backpack_full', quest: { ...q } };
  }
  player.gold = (player.gold || 0) + gold;
  const itemRes = giveItemToPlayer(player, rewardItem, ctx);

  if (typeof player.gainXp === 'function') {
    player.gainXp(xp, ctx);
  } else {
    grantPlayerXp(player, xp, ctx);
  }

  player.quests.completedIds.push(q.id);
  player.quests.index += 1;

  if (player.quests.index >= QUEST_CHAIN.length) {
    player.quests.active = null;
    player.quests.allCompleted = true;
  } else {
    const nextDef = QUEST_CHAIN[player.quests.index];
    player.quests.active = makeActiveQuestFromDef(nextDef, 'active', 0);
    // Retroactively check if player already cleared Crypt or multiple Dungeons!
    const clearedList = ctx?.clearedDungeons || ctx?.sceneManager?.clearedDungeons;
    if (Array.isArray(clearedList)) {
      if (nextDef.id === 'warden' && clearedList.includes('crypt_courtyard')) {
        advanceQuests(player, 'kill_warden', { bossId: 'warden' }, ctx);
      } else if (nextDef.id === 'conqueror' && clearedList.length > 0) {
        advanceQuests(player, 'clear_dungeons', { clearedDungeons: clearedList }, ctx);
      }
    }
  }

  ctx?.playSfx?.('quest', { wx: player.wx });
  ctx?.showBanner?.(`Quest Claimed: +${gold}g, +${xp} XP & ${rewardItem.name}!`, 2200);

  return {
    ok: true,
    claimedId: q.id,
    goldReward: gold,
    xpReward: xp,
    rewardItem: itemRes.item,
    equipped: itemRes.equipped,
    nextQuest: player.quests.active ? { ...player.quests.active } : null,
    allCompleted: player.quests.allCompleted,
  };
}

// ================= BLACKSMITH ENCHANT, 3-FOR-1 FUSE & ACCOUNT STASH =================

function resolveEnchantTarget(player, targetRef) {
  if (!player) return null;
  if (typeof targetRef === 'string') {
    if (GEAR_SLOTS.includes(targetRef) && player.equipment?.[targetRef]) {
      return player.equipment[targetRef];
    }
    for (const slot of GEAR_SLOTS) {
      if (player.equipment?.[slot]?.id === targetRef) return player.equipment[slot];
    }
    if (Array.isArray(player.backpack)) {
      return player.backpack.find((it) => it && it.id === targetRef) || null;
    }
    return null;
  }
  if (typeof targetRef === 'number') {
    return Array.isArray(player.backpack) ? player.backpack[targetRef] || null : null;
  }
  if (targetRef && typeof targetRef === 'object') {
    if (targetRef.source === 'equipped' && targetRef.slot) {
      return player.equipment?.[targetRef.slot] || null;
    }
    if (targetRef.source === 'backpack' && Number.isFinite(targetRef.index)) {
      return player.backpack?.[targetRef.index] || null;
    }
    if (targetRef.slot && !targetRef.id && player.equipment?.[targetRef.slot]) {
      return player.equipment[targetRef.slot];
    }
    if (targetRef.id) {
      for (const slot of GEAR_SLOTS) {
        if (player.equipment?.[slot]?.id === targetRef.id) return player.equipment[slot];
      }
      if (Array.isArray(player.backpack)) {
        const hit = player.backpack.find((it) => it && it.id === targetRef.id);
        if (hit) return hit;
      }
    }
  }
  return null;
}

export function enchantItem(player, targetRef, element = 'fire', ctx = {}) {
  if (!player) return { ok: false, reason: 'no_player' };
  const elKey = String(element || '').toLowerCase();
  const el = ENCHANT_ELEMENTS[elKey];
  if (!el) return { ok: false, reason: 'invalid_element' };

  const item = resolveEnchantTarget(player, targetRef);
  if (!item) return { ok: false, reason: 'target_not_found' };
  if ((player.gold || 0) < ENCHANT_GOLD_COST) {
    return { ok: false, reason: 'insufficient_gold', cost: ENCHANT_GOLD_COST, gold: player.gold || 0 };
  }
  if ((player.crystalCores || 0) < ENCHANT_CORE_COST) {
    return { ok: false, reason: 'insufficient_cores', cost: ENCHANT_CORE_COST, crystalCores: player.crystalCores || 0 };
  }

  player.gold -= ENCHANT_GOLD_COST;
  player.crystalCores -= ENCHANT_CORE_COST;

  if (!item.bonuses || typeof item.bonuses !== 'object') {
    item.bonuses = normalizeBonuses({});
  }
  if (!item.gearVisuals || typeof item.gearVisuals !== 'object') {
    item.gearVisuals = normalizeVisuals({});
  }

  // Revert previous enchant stat delta cleanly if re-enchanting the same item
  if (item.enchanted && ENCHANT_ELEMENTS[item.enchanted]) {
    const prev = ENCHANT_ELEMENTS[item.enchanted];
    item.bonuses.dmgMult = Number(Math.max(1, (item.bonuses.dmgMult || 1) - prev.dmgMultAdd).toFixed(3));
    item.bonuses.critBonus = Number(Math.max(0, (item.bonuses.critBonus || 0) - prev.critBonus).toFixed(3));
    item.bonuses.lifesteal = Number(Math.max(0, (item.bonuses.lifesteal || 0) - prev.lifesteal).toFixed(3));
    item.bonuses.cooldownMult = Number(((item.bonuses.cooldownMult || 1) / (prev.cooldownMult || 1)).toFixed(3));
    for (const oldPrefix of Object.values(ENCHANT_ELEMENTS).map((e) => e.prefix)) {
      if (item.name.startsWith(`${oldPrefix} `)) {
        item.name = item.name.slice(oldPrefix.length + 1);
      }
    }
  } else {
    item.sellGold = (item.sellGold || RARITY_META[item.rarity]?.sellGold || 18) + 25;
  }

  item.enchanted = el.id;
  item.bonuses.dmgMult = Number(((item.bonuses.dmgMult || 1) + el.dmgMultAdd).toFixed(3));
  item.bonuses.critBonus = Number(((item.bonuses.critBonus || 0) + el.critBonus).toFixed(3));
  item.bonuses.lifesteal = Number(((item.bonuses.lifesteal || 0) + el.lifesteal).toFixed(3));
  item.bonuses.cooldownMult = Number(((item.bonuses.cooldownMult || 1) * el.cooldownMult).toFixed(3));

  item.gearVisuals.auraElement = el.id;
  if (item.slot === 'weapon' || item.slot === 'rune') {
    item.gearVisuals.weaponTint = el.tint;
  } else if (item.slot === 'helm') {
    item.gearVisuals.helmTint = el.tint;
  }

  if (!item.name.startsWith(`${el.prefix} `)) {
    item.name = `${el.prefix} ${item.name}`;
  }
  const baseDesc = String(item.desc || '').replace(/\s*\[Enchanted:[^\]]*\]$/, '');
  item.desc = `${baseDesc}${baseDesc ? ' ' : ''}[Enchanted: ${el.summary}]`;

  player.recomputeStats?.();

  if (Array.isArray(player.fxList)) {
    player.fxList.push({
      fx: createFx(blessingMod, { x: 0, y: 0, palette: PAL.holy, seed: nextSeed() }),
      ox: 0,
      oz: 0,
      oy: 0,
    });
  }
  ctx?.playSfx?.('equip', { wx: player.wx });
  ctx?.showBanner?.(`Enchanted ${item.name}!`, 1700);
  return {
    ok: true,
    item,
    element: el.id,
    gold: player.gold,
    crystalCores: player.crystalCores,
  };
}

export function fuseBackpackItems(player, indices, ctx = {}) {
  if (!player || !Array.isArray(player.backpack)) {
    return { ok: false, reason: 'no_player' };
  }
  if (!Array.isArray(indices) || indices.length !== 3) {
    return { ok: false, reason: 'need_three_items' };
  }

  const resolvedIdx = [];
  for (const ref of indices) {
    let idx = -1;
    if (typeof ref === 'number') {
      idx = Math.floor(ref);
    } else if (typeof ref === 'string') {
      idx = player.backpack.findIndex((it) => it && it.id === ref);
    } else if (ref && typeof ref === 'object') {
      idx = player.backpack.findIndex((it) => it && it.id === ref.id);
    }
    if (idx < 0 || idx >= player.backpack.length || resolvedIdx.includes(idx)) {
      return { ok: false, reason: 'invalid_indices' };
    }
    resolvedIdx.push(idx);
  }

  const items = resolvedIdx.map((i) => player.backpack[i]).filter(Boolean);
  if (items.length !== 3) return { ok: false, reason: 'missing_item' };

  const rarity = items[0].rarity;
  if (!items.every((it) => it.rarity === rarity)) {
    return { ok: false, reason: 'rarity_mismatch' };
  }

  const rIdx = RARITY_ORDER.indexOf(rarity);
  if (rIdx < 0 || rIdx >= RARITY_ORDER.length - 1) {
    return { ok: false, reason: 'max_rarity' };
  }
  if ((player.gold || 0) < FUSE_GOLD_COST) {
    return { ok: false, reason: 'insufficient_gold', cost: FUSE_GOLD_COST, gold: player.gold || 0 };
  }

  player.gold -= FUSE_GOLD_COST;
  const sortedDesc = [...resolvedIdx].sort((a, b) => b - a);
  for (const idx of sortedDesc) {
    player.backpack.splice(idx, 1);
  }

  const nextRarity = RARITY_ORDER[rIdx + 1];
  const torment = ctx?.sceneManager?.tormentLevel ?? ctx?.tormentLevel ?? 0;
  const fused = rollLootItem(nextRarity, player.id, torment);
  player.backpack.push(fused);

  if (Array.isArray(player.fxList)) {
    player.fxList.push({
      fx: createFx(collectBurstMod, { x: 0, y: 0, palette: PAL.gold, seed: nextSeed() }),
      ox: 0,
      oz: 0,
      oy: 0,
    });
  }
  ctx?.playSfx?.('equip', { wx: player.wx });
  ctx?.showBanner?.(`FORGE FUSION: ${fused.name} (${RARITY_META[nextRarity].label})!`, 1900);
  return {
    ok: true,
    item: fused,
    rarity: nextRarity,
    gold: player.gold,
  };
}

export function stashStoreItem(player, bagIdxOrId, stashArr, ctx = {}) {
  if (!player || !Array.isArray(player.backpack) || !Array.isArray(stashArr)) {
    return { ok: false, reason: 'invalid_args' };
  }
  if (stashArr.length >= MAX_STASH_SIZE) {
    ctx?.showBanner?.('Account Stash Full (24/24)', 1400);
    return { ok: false, reason: 'stash_full' };
  }
  let idx = -1;
  if (typeof bagIdxOrId === 'number') {
    idx = Math.floor(bagIdxOrId);
  } else if (typeof bagIdxOrId === 'string') {
    idx = player.backpack.findIndex((it) => it && it.id === bagIdxOrId);
  } else if (bagIdxOrId && typeof bagIdxOrId === 'object') {
    idx = player.backpack.findIndex((it) => it && it.id === bagIdxOrId.id);
  }
  if (idx < 0 || idx >= player.backpack.length) {
    return { ok: false, reason: 'not_found' };
  }

  const [item] = player.backpack.splice(idx, 1);
  stashArr.push(cloneGearItem(item));
  ctx?.playSfx?.('equip', { wx: player.wx });
  return {
    ok: true,
    item,
    stashCount: stashArr.length,
    backpackCount: player.backpack.length,
  };
}

export function stashTakeItem(player, stashIdxOrId, stashArr, ctx = {}) {
  if (!player || !Array.isArray(player.backpack) || !Array.isArray(stashArr)) {
    return { ok: false, reason: 'invalid_args' };
  }
  if (player.backpack.length >= MAX_BACKPACK_SIZE) {
    ctx?.showBanner?.('Backpack Full (16/16)', 1400);
    return { ok: false, reason: 'backpack_full' };
  }
  let idx = -1;
  if (typeof stashIdxOrId === 'number') {
    idx = Math.floor(stashIdxOrId);
  } else if (typeof stashIdxOrId === 'string') {
    idx = stashArr.findIndex((it) => it && it.id === stashIdxOrId);
  } else if (stashIdxOrId && typeof stashIdxOrId === 'object') {
    idx = stashArr.findIndex((it) => it && it.id === stashIdxOrId.id);
  }
  if (idx < 0 || idx >= stashArr.length) {
    return { ok: false, reason: 'not_found' };
  }

  const [item] = stashArr.splice(idx, 1);
  const cloned = cloneGearItem(item);
  player.backpack.push(cloned);
  ctx?.playSfx?.('pickup', { wx: player.wx });
  return {
    ok: true,
    item: cloned,
    stashCount: stashArr.length,
    backpackCount: player.backpack.length,
  };
}
