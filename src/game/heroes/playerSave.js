import { xpRequiredForLevel } from '../upgrades.js';
import { MAX_BACKPACK_SIZE, cloneGearItem, getQuestSnapshot, normalizeMaterials, normalizeQuestState } from '../inventory.js';
import { VALID_VISUAL_MODEL_IDS } from '../../data/visualModels.js';

export function exportPlayerRunData(player) {
  return {
    heroId: player.id,
    level: player.level,
    xp: Math.round(player.xp),
    xpToNext: player.xpToNext,
    hp: Math.max(1, Math.round(player.hp)),
    maxHp: player.maxHp,
    resource: Math.round(player.resource),
    maxResource: player.maxResource,
    gold: Math.round(player.gold || 0),
    crystalCores: Math.max(0, Math.round(player.crystalCores || 0)),
    materials: normalizeMaterials(player.materials),
    kills: Math.max(0, Math.round(player.kills || 0)),
    maxCombo: Math.max(0, Math.round(player.maxCombo || 0)),
    potions: {
      hp: Math.max(0, Math.round(player.hpPotions || 0)),
      mp: Math.max(0, Math.round(player.mpPotions || 0)),
    },
    blacksmithRanks: {
      temper: player.blacksmithRanks?.temper || 0,
      fortify: player.blacksmithRanks?.fortify || 0,
      celerity: player.blacksmithRanks?.celerity || 0,
    },
    equipment: {
      weapon: cloneGearItem(player.equipment?.weapon),
      helm: cloneGearItem(player.equipment?.helm),
      ring: cloneGearItem(player.equipment?.ring),
      rune: cloneGearItem(player.equipment?.rune),
    },
    backpack: Array.isArray(player.backpack)
      ? player.backpack.slice(0, MAX_BACKPACK_SIZE).map(cloneGearItem).filter(Boolean)
      : [],
    upgrades: Array.isArray(player.upgrades)
      ? player.upgrades.map((u) => (typeof u === 'string' ? u : { ...u }))
      : [],
    masteries: player.masteries && typeof player.masteries === 'object' ? { ...player.masteries } : {},
    weaponStance: player.weaponStance || null,
    visualStyle: player.visualStyle || 'hd_tactics',
    quests: getQuestSnapshot(player.quests),
    wx: Math.round(player.wx),
    wz: Math.round(player.wz),
  };
}

export function restorePlayerRunData(player, data) {
  if (!data || typeof data !== 'object') return false;
  player.level = Math.max(1, Math.floor(data.level || 1));
  player.xp = Math.max(0, Math.floor(data.xp || 0));
  // Always the current curve: saves from before a curve change keep their stale (cheaper) xpToNext otherwise
  player.xpToNext = xpRequiredForLevel(player.level);
  player.gold = Math.max(0, Math.floor(data.gold || 0));
  player.crystalCores = Math.max(0, Math.floor(data.crystalCores || 0));
  player.materials = normalizeMaterials(data.materials);
  player.kills = Math.max(0, Math.floor(data.kills || 0));
  player.maxCombo = Math.max(0, Math.floor(data.maxCombo || 0));

  const rawPot = data.potions && typeof data.potions === 'object' ? data.potions : {};
  player.hpPotions = Math.max(0, Math.floor(rawPot.hp ?? data.hpPotions ?? 2));
  player.mpPotions = Math.max(0, Math.floor(rawPot.mp ?? data.mpPotions ?? 2));

  const rawRanks =
    data.blacksmithRanks && typeof data.blacksmithRanks === 'object'
      ? data.blacksmithRanks
      : {};
  player.blacksmithRanks = {
    temper: Math.max(0, Math.floor(rawRanks.temper || 0)),
    fortify: Math.max(0, Math.floor(rawRanks.fortify || 0)),
    celerity: Math.max(0, Math.floor(rawRanks.celerity || 0)),
  };

  const rawEquip = data.equipment && typeof data.equipment === 'object' ? data.equipment : {};
  player.equipment = {
    weapon: cloneGearItem(rawEquip.weapon),
    helm: cloneGearItem(rawEquip.helm),
    ring: cloneGearItem(rawEquip.ring),
    rune: cloneGearItem(rawEquip.rune),
  };

  player.backpack = Array.isArray(data.backpack)
    ? data.backpack.slice(0, MAX_BACKPACK_SIZE).map(cloneGearItem).filter(Boolean)
    : [];
  player.upgrades = Array.isArray(data.upgrades)
    ? data.upgrades.map((u) => (typeof u === 'string' ? u : { ...u }))
    : [];
  player.masteries =
    data.masteries && typeof data.masteries === 'object' ? { ...data.masteries } : {};
  if (player.id === 'paladin') {
    player.weaponStance = data.weaponStance === 'sword_shield' ? 'sword_shield' : 'hammer';
  } else if (player.id === 'necromancer') {
    player.weaponStance = data.weaponStance === 'staff' ? 'staff' : 'scythe';
  } else if (player.id === 'cleric') {
    player.weaponStance = data.weaponStance === 'censer' ? 'censer' : 'holy_bow';
  }
  if (typeof data.visualStyle === 'string') {
    const savedStyle = data.visualStyle.trim().toLowerCase();
    if (VALID_VISUAL_MODEL_IDS.has(savedStyle)) {
      player.visualStyle = savedStyle;
    }
  }
  player.quests = normalizeQuestState(data.quests);

  player.recomputeStats();

  if (Number.isFinite(data.hp)) {
    player.hp = Math.min(player.maxHp, Math.max(1, Math.round(data.hp)));
  }
  if (Number.isFinite(data.resource)) {
    player.resource = Math.min(player.maxResource, Math.max(0, Math.round(data.resource)));
  }
  if (Number.isFinite(data.wx) && Number.isFinite(data.wz)) {
    player.wx = data.wx;
    player.wz = data.wz;
  } else if (data.playerPos && Number.isFinite(data.playerPos.wx) && Number.isFinite(data.playerPos.wz)) {
    player.wx = data.playerPos.wx;
    player.wz = data.playerPos.wz;
  }
  if (player.companion) {
    player.companion.wx = player.wx - 20;
    player.companion.wz = player.wz - 12;
  }
  return true;
}
