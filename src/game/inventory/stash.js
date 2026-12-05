import { MAX_BACKPACK_SIZE, MAX_STASH_SIZE } from '../../data/items.js';
import { cloneGearItem } from './gearItems.js';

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
