import { createFx, PAL } from '../../../vendor/pixelfx/src/core/index.js';
import * as collectBurstMod from '../../../vendor/pixelfx/src/fx/pickups/collect-burst.js';
import { GEAR_SLOTS, RARITY_ORDER, MAX_BACKPACK_SIZE, RARITY_META } from '../../data/items.js';
import { normalizeBonuses, normalizeVisuals } from './gearNormalize.js';
import { GEAR_POOL, TEMPLATE_BY_ID } from '../../data/gearPool.js';

let invSeed = 3100;
let itemUidSeq = 1;
export const nextSeed = () => (invSeed = (invSeed + 29) % 99991);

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
export function wouldAutoSalvage(player, gear) {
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
