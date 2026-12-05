import { createFx, PAL } from '../../../vendor/pixelfx/src/core/index.js';
import * as blessingMod from '../../../vendor/pixelfx/src/fx/holy/blessing.js';
import * as collectBurstMod from '../../../vendor/pixelfx/src/fx/pickups/collect-burst.js';
import { GEAR_SLOTS, RARITY_ORDER, ENCHANT_GOLD_COST, ENCHANT_CORE_COST, FUSE_GOLD_COST, RARITY_META } from '../../data/items.js';
import { normalizeBonuses, normalizeVisuals } from './gearNormalize.js';
import { ENCHANT_ELEMENTS } from '../../data/enchantElements.js';
import { nextSeed, rollLootItem } from './gearItems.js';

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
