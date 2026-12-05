import { createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as healMod from '../../../vendor/pixelfx/src/fx/holy/heal.js';
import * as manaBurstMod from '../../../vendor/pixelfx/src/fx/arcane/mana-burst.js';
import * as collectBurstMod from '../../../vendor/pixelfx/src/fx/pickups/collect-burst.js';
import { buildActorFromPose, spawnFloatingText } from '../skills.js';
import { GEAR_SLOTS, MAX_BACKPACK_SIZE, RARITY_META, cloneGearItem } from '../inventory.js';

export function usePlayerPotion(player, meta, kind = 'hp', ctx = {}) {
  if (player.hp <= 0) return { ok: false, reason: 'dead' };
  const k = String(kind || 'hp').toLowerCase();
  const isHp = k === 'hp' || k === 'health' || k === 'hp_potion';
  if (isHp) {
    if ((player.hpPotions || 0) <= 0) {
      return { ok: false, reason: 'empty', kind: 'hp' };
    }
    player.hpPotions -= 1;
    const prev = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + 65);
    const healed = Math.max(0, Math.round(player.hp - prev));
    const healActor = buildActorFromPose(player.pose, player.paletteMap);
    player.fxList.push({
      fx: createFx(healMod, { x: 0, y: 0, actor: healActor, light: 0.36 }),
      ox: 0,
      oz: 0,
      oy: 0,
    });
    spawnFloatingText(ctx, player.wx, player.wz, 10, `+${healed || 65} HP`, false);
    ctx?.playSfx?.('potion', { wx: player.wx });
    return { ok: true, kind: 'hp', healed, remaining: player.hpPotions };
  }

  if ((player.mpPotions || 0) <= 0) {
    return { ok: false, reason: 'empty', kind: 'mp' };
  }
  player.mpPotions -= 1;
  const prevRes = player.resource;
  player.resource = Math.min(player.maxResource, player.resource + 65);
  const gained = Math.max(0, Math.round(player.resource - prevRes));
  player.fxList.push({
    fx: createFx(manaBurstMod, { x: 0, y: 0, light: 0.36 }),
    ox: 0,
    oz: 0,
    oy: 0,
  });
  spawnFloatingText(
    ctx,
    player.wx,
    player.wz,
    10,
    `+${gained || 65} ${meta.resourceLabel}`,
    false
  );
  ctx?.playSfx?.('potion', { wx: player.wx });
  return { ok: true, kind: 'mp', gained, remaining: player.mpPotions };
}

export function equipPlayerItem(player, itemIdOrIdx, ctx = {}) {
  if (!Array.isArray(player.backpack)) player.backpack = [];
  let idx = -1;
  let item = null;
  if (typeof itemIdOrIdx === 'number') {
    idx = itemIdOrIdx;
    item = player.backpack[idx] || null;
  } else if (typeof itemIdOrIdx === 'string') {
    idx = player.backpack.findIndex((it) => it && it.id === itemIdOrIdx);
    item = idx >= 0 ? player.backpack[idx] : null;
  } else if (itemIdOrIdx && typeof itemIdOrIdx === 'object') {
    idx = player.backpack.findIndex((it) => it && it.id === itemIdOrIdx.id);
    item = idx >= 0 ? player.backpack[idx] : cloneGearItem(itemIdOrIdx);
  }
  if (!item) return { ok: false, reason: 'not_found' };
  if (item.hero && item.hero !== 'all' && item.hero !== player.id) {
    ctx?.showBanner?.(`Restricted to ${item.hero.toUpperCase()}`, 1400);
    return { ok: false, reason: 'wrong_hero', requiredHero: item.hero };
  }

  const slot = GEAR_SLOTS.includes(item.slot) ? item.slot : 'ring';
  if (idx >= 0) player.backpack.splice(idx, 1);

  const prev = player.equipment[slot] || null;
  if (prev) {
    if (idx >= 0 && idx <= player.backpack.length) {
      player.backpack.splice(idx, 0, prev);
    } else if (player.backpack.length < MAX_BACKPACK_SIZE) {
      player.backpack.push(prev);
    }
  }
  player.equipment[slot] = item;
  player.recomputeStats();

  player.fxList.push({
    fx: createFx(collectBurstMod, { x: 0, y: 0, light: 0.36 }),
    ox: 0,
    oz: 0,
    oy: 0,
  });
  ctx?.playSfx?.('equip', { wx: player.wx });
  return { ok: true, slot, item, replaced: prev };
}

export function unequipPlayerSlot(player, slot, ctx = {}) {
  if (!GEAR_SLOTS.includes(slot) || !player.equipment?.[slot]) {
    return { ok: false, reason: 'empty_slot' };
  }
  if (player.backpack.length >= MAX_BACKPACK_SIZE) {
    return { ok: false, reason: 'backpack_full' };
  }
  const item = player.equipment[slot];
  player.equipment[slot] = null;
  player.backpack.push(item);
  player.recomputeStats();
  ctx?.playSfx?.('ui', { wx: player.wx });
  return { ok: true, slot, item };
}

export function salvagePlayerItem(player, itemIdOrIdx, ctx = {}) {
  if (!Array.isArray(player.backpack)) return { ok: false, reason: 'empty' };
  let idx = -1;
  if (typeof itemIdOrIdx === 'number') {
    idx = itemIdOrIdx;
  } else if (typeof itemIdOrIdx === 'string') {
    idx = player.backpack.findIndex((it) => it && it.id === itemIdOrIdx);
  } else if (itemIdOrIdx && typeof itemIdOrIdx === 'object') {
    idx = player.backpack.findIndex((it) => it && it.id === itemIdOrIdx.id);
  }
  if (idx < 0 || idx >= player.backpack.length) {
    return { ok: false, reason: 'not_found' };
  }
  const [removed] = player.backpack.splice(idx, 1);
  const goldGain =
    removed?.sellGold ?? RARITY_META[removed?.rarity]?.sellGold ?? 18;
  player.gold = (player.gold || 0) + goldGain;
  ctx?.playSfx?.('coin', { wx: player.wx });
  return { ok: true, item: removed, gold: goldGain, totalGold: player.gold };
}
