import { getBlacksmithOffers, getAlchemistOffers, getQuestSnapshot, MAX_STASH_SIZE } from '../game/inventory.js';

export function buildInventoryModalState(player) {
  const snap = player.getHudSnapshot();
  return snap.inventory || {
    equipped: snap.equipment,
    equipment: snap.equipment,
    backpack: snap.backpack,
    capacity: 16,
    gold: player.gold || 0,
    crystalCores: player.crystalCores || 0,
    stats: snap.stats,
  };
}

export function buildNpcModalState(player, npc, activeNpc, sceneManager) {
  const npcObj =
    npc ||
    activeNpc || {
      id: 'npc_commander',
      role: 'commander',
      name: 'Comandante Vane',
      title: 'Bastion Guard',
    };
  const role = String(npcObj.role || 'commander').toLowerCase();
  const base = {
    npc: npcObj,
    role,
    gold: Math.round(player.gold || 0),
    crystalCores: Math.round(player.crystalCores || 0),
    materials: { ...(player.materials || {}) },
  };

  if (role === 'blacksmith') {
    base.ranks = { ...(player.blacksmithRanks || {}) };
    base.equipped = player.equipment || {};
    base.backpack = Array.isArray(player.backpack) ? player.backpack.slice() : [];
    base.inventory = buildInventoryModalState(player);
    base.offers = getBlacksmithOffers(player);
  } else if (role === 'alchemist') {
    base.offers = getAlchemistOffers(player);
  } else {
    const qSnap = getQuestSnapshot(player.quests, sceneManager.clearedDungeons, player.level);
    const activeQ = qSnap?.active || player.quests?.active || null;
    const done = Boolean(
      activeQ &&
        (activeQ.status === 'ready' ||
          activeQ.completed ||
          (activeQ.progress || 0) >= (activeQ.target || 1))
    );
    base.allComplete = Boolean(qSnap?.allCompleted ?? player.quests?.allCompleted);
    base.quest = activeQ
      ? {
          ...activeQ,
          active: activeQ.status === 'active' || activeQ.status === 'ready',
          readyToTurnIn: done,
          completed: done,
        }
      : null;
  }
  return base;
}

export function buildStashModalState(player, accountStash) {
  return {
    backpack: Array.isArray(player.backpack) ? player.backpack.slice() : [],
    stash: accountStash.slice(),
    bagCapacity: 16,
    stashCapacity: MAX_STASH_SIZE,
    gold: Math.round(player.gold || 0),
    crystalCores: Math.round(player.crystalCores || 0),
  };
}
