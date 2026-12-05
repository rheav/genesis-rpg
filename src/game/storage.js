const STORAGE_KEY = 'genesis_rpg_records_v1';
const MOUSE_BINDS_KEY = 'genesis_rpg_mouse_binds_v1';
const GAMEPAD_BINDS_KEY = 'genesis_rpg_gamepad_binds_v1';
const RUN_SAVE_KEY = 'genesis_rpg_run_save_v1';
const RUN_SAVE_BACKUP_KEY = 'genesis_rpg_run_save_v1_prev'; // the run NEW RUN replaced
const STASH_KEY = 'genesis_rpg_stash_v1';
const HERO_VISUAL_STYLES_KEY = 'genesis_rpg_hero_visual_styles_v1';
const MAX_STASH_SIZE = 24;
const VALID_VISUAL_STYLES = new Set(['hd_tactics', 'snes_compact', 'tiny_sturdy']);
const DEFAULT_VISUAL_STYLE = 'hd_tactics';

const DEFAULT_RECORDS = {
  bestWave: 0,
  bestLevel: 1,
  maxCombo: 0,
  totalKills: 0,
  bestTimeSec: 0,
  totalGold: 0,
  runsPlayed: 0,
  dungeonsCleared: 0,
  clearedDungeons: [],
  unlockedTorment: 0,
  tormentLevel: 0,
  bossRushBestSec: null,
};

function clampTorment(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(3, Math.floor(n)));
}

function sanitizePositiveTime(val) {
  if (val == null) return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.max(1, Math.round(n));
}

function mergeBestRushTime(currVal, nextVal) {
  const a = sanitizePositiveTime(currVal);
  const b = sanitizePositiveTime(nextVal);
  if (a == null) return b;
  if (b == null) return a;
  return Math.min(a, b);
}

function sanitizeStringList(val) {
  if (!val) return [];
  const items = val instanceof Set ? Array.from(val) : Array.isArray(val) ? val : [];
  const out = [];
  const seen = new Set();
  for (let i = 0; i < items.length; i++) {
    const s = String(items[i] || '').trim();
    if (s && !seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  return out;
}

export const DEFAULT_MOUSE_BINDS = Object.freeze({
  left: '1',
  right: '2',
  middle: '3',
  back: '4',
  forward: '5',
});

const VALID_BIND_SLOTS = new Set(['1', '2', '3', '4', '5', 'none']);

function sanitizeBindValue(val, fallback) {
  if (val == null) return fallback;
  const s = String(val).trim().toLowerCase();
  return VALID_BIND_SLOTS.has(s) ? s : fallback;
}

function sanitizeMouseBinds(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    left: sanitizeBindValue(src.left, DEFAULT_MOUSE_BINDS.left),
    right: sanitizeBindValue(src.right, DEFAULT_MOUSE_BINDS.right),
    middle: sanitizeBindValue(src.middle, DEFAULT_MOUSE_BINDS.middle),
    back: sanitizeBindValue(src.back, DEFAULT_MOUSE_BINDS.back),
    forward: sanitizeBindValue(src.forward, DEFAULT_MOUSE_BINDS.forward),
  };
}

export const DEFAULT_GAMEPAD_BINDS = Object.freeze({
  attack: 7,
  defend: 6,
  skill3: 5,
  skill4: 4,
  skill5: 3,
  interact: 0,
  toggleStance: 12,
  potionHp: 14,
  potionMp: 15,
  toggleSprint: 13,
  toggleInventory: 8,
  toggleMap: 9,
  back: 1,
});

export const GAMEPAD_BUTTON_LABELS = Object.freeze([
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'View',
  'Menu',
  'L3',
  'R3',
  'D-Pad ↑',
  'D-Pad ↓',
  'D-Pad ←',
  'D-Pad →',
]);

export function formatGamepadButton(btnIndex) {
  if (btnIndex === null || btnIndex === undefined || typeof btnIndex === 'boolean') return '—';
  if (typeof btnIndex === 'string' && btnIndex.trim() === '') return '—';
  const n = Number(btnIndex);
  if (!Number.isInteger(n)) return '—';
  if (n >= 0 && n < GAMEPAD_BUTTON_LABELS.length) {
    return GAMEPAD_BUTTON_LABELS[n];
  }
  return `Btn ${n}`;
}

function sanitizeGamepadBtn(val, fallback) {
  if (val === null || val === undefined || typeof val === 'boolean') return fallback;
  if (typeof val === 'string' && val.trim() === '') return fallback;
  const n = Number(val);
  if (!Number.isInteger(n) || n < 0 || n > 15) return fallback;
  return n;
}

export function sanitizeGamepadBinds(binds = {}) {
  const src = binds && typeof binds === 'object' ? binds : {};
  const out = {};
  for (const [key, defBtn] of Object.entries(DEFAULT_GAMEPAD_BINDS)) {
    out[key] = sanitizeGamepadBtn(src[key], defBtn);
  }
  // A bind an older save lacks (e.g. 'back') takes its default, unless the player already put another action
  // on that button: then it takes the lowest free button, so one press never fires two actions
  const saved = (key) => sanitizeGamepadBtn(src[key], null) !== null;
  for (const key of Object.keys(out)) {
    if (saved(key) || !Object.keys(out).some((k) => k !== key && saved(k) && out[k] === out[key])) continue;
    const taken = new Set(Object.keys(out).filter((k) => k !== key).map((k) => out[k]));
    out[key] = [...Array(16).keys()].find((b) => !taken.has(b)) ?? out[key];
  }
  return out;
}

function sanitizeNonNegInt(val, fallback = 0) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.floor(num);
}

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors in sandboxed/private contexts
  }
  return null;
}

export function loadRecords() {
  const storage = getStorage();
  if (!storage) return { ...DEFAULT_RECORDS, clearedDungeons: [] };

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECORDS, clearedDungeons: [] };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_RECORDS, clearedDungeons: [] };

    const clearedList = sanitizeStringList(
      Array.isArray(parsed.clearedDungeons)
        ? parsed.clearedDungeons
        : Array.isArray(parsed.dungeonsCleared)
          ? parsed.dungeonsCleared
          : []
    );
    const clearedCount = Math.max(
      clearedList.length,
      sanitizeNonNegInt(Array.isArray(parsed.dungeonsCleared) ? parsed.dungeonsCleared.length : parsed.dungeonsCleared, 0)
    );
    const unlockedTorment = Math.max(
      clearedCount >= 3 ? 3 : 0,
      clampTorment(parsed.unlockedTorment, 0)
    );
    const tormentLevel = Math.min(unlockedTorment, clampTorment(parsed.tormentLevel, 0));

    return {
      bestWave: sanitizeNonNegInt(parsed.bestWave, 0),
      bestLevel: Math.max(1, sanitizeNonNegInt(parsed.bestLevel, 1)),
      maxCombo: sanitizeNonNegInt(parsed.maxCombo, 0),
      totalKills: sanitizeNonNegInt(parsed.totalKills, 0),
      bestTimeSec: sanitizeNonNegInt(parsed.bestTimeSec, 0),
      totalGold: sanitizeNonNegInt(parsed.totalGold, 0),
      runsPlayed: sanitizeNonNegInt(parsed.runsPlayed, 0),
      dungeonsCleared: clearedCount,
      clearedDungeons: clearedList,
      unlockedTorment,
      tormentLevel,
      bossRushBestSec: sanitizePositiveTime(parsed.bossRushBestSec),
    };
  } catch {
    return { ...DEFAULT_RECORDS, clearedDungeons: [] };
  }
}

export function saveRunProgress(stats = {}) {
  const current = loadRecords();
  const incomingList = sanitizeStringList(
    stats.clearedDungeons ?? (Array.isArray(stats.dungeonsCleared) || stats.dungeonsCleared instanceof Set ? stats.dungeonsCleared : null)
  );
  const mergedList = sanitizeStringList([...(current.clearedDungeons || []), ...incomingList]);
  const incomingCount = Array.isArray(stats.dungeonsCleared) || stats.dungeonsCleared instanceof Set
    ? incomingList.length
    : sanitizeNonNegInt(stats.dungeonsCleared, 0);
  const nextClearedCount = Math.max(
    current.dungeonsCleared || 0,
    mergedList.length,
    incomingCount
  );
  const nextUnlockedTorment = Math.max(
    current.unlockedTorment || 0,
    nextClearedCount >= 3 ? 3 : 0,
    clampTorment(stats.unlockedTorment, 0)
  );
  const nextTormentLevel =
    stats.tormentLevel != null
      ? Math.min(nextUnlockedTorment, clampTorment(stats.tormentLevel, current.tormentLevel || 0))
      : Math.min(nextUnlockedTorment, current.tormentLevel || 0);

  const next = {
    bestWave: Math.max(
      current.bestWave,
      sanitizeNonNegInt(stats.bestWave ?? stats.wave, 0)
    ),
    bestLevel: Math.max(
      current.bestLevel || 1,
      sanitizeNonNegInt(stats.bestLevel ?? stats.level, 1)
    ),
    maxCombo: Math.max(
      current.maxCombo,
      sanitizeNonNegInt(stats.maxCombo ?? stats.combo, 0)
    ),
    totalKills:
      stats.killsDelta != null
        ? current.totalKills + sanitizeNonNegInt(stats.killsDelta, 0)
        : Number.isFinite(Number(stats.totalKills))
          ? Math.max(current.totalKills, sanitizeNonNegInt(stats.totalKills, 0))
          : current.totalKills,
    bestTimeSec: Math.max(
      current.bestTimeSec,
      sanitizeNonNegInt(stats.bestTimeSec ?? stats.runTimeSec, 0)
    ),
    totalGold:
      stats.goldDelta != null
        ? current.totalGold + sanitizeNonNegInt(stats.goldDelta, 0)
        : Number.isFinite(Number(stats.totalGold))
          ? Math.max(current.totalGold, sanitizeNonNegInt(stats.totalGold, 0))
          : current.totalGold,
    runsPlayed:
      stats.runIncrement != null
        ? current.runsPlayed + sanitizeNonNegInt(stats.runIncrement, 0)
        : Number.isFinite(Number(stats.runsPlayed))
          ? Math.max(current.runsPlayed, sanitizeNonNegInt(stats.runsPlayed, 0))
          : current.runsPlayed,
    dungeonsCleared: nextClearedCount,
    clearedDungeons: mergedList,
    unlockedTorment: nextUnlockedTorment,
    tormentLevel: nextTormentLevel,
    bossRushBestSec: mergeBestRushTime(current.bossRushBestSec, stats.bossRushBestSec ?? stats.bossRushTimeSec),
  };

  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / security errors
    }
  }

  return next;
}

export function loadMouseBinds() {
  const storage = getStorage();
  if (!storage) return { ...DEFAULT_MOUSE_BINDS };

  try {
    const raw = storage.getItem(MOUSE_BINDS_KEY);
    if (!raw) return { ...DEFAULT_MOUSE_BINDS };
    const parsed = JSON.parse(raw);
    return sanitizeMouseBinds(parsed);
  } catch {
    return { ...DEFAULT_MOUSE_BINDS };
  }
}

export function saveMouseBinds(binds = {}) {
  const next = sanitizeMouseBinds(binds);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(MOUSE_BINDS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / security errors
    }
  }
  return next;
}

export function loadGamepadBinds() {
  const storage = getStorage();
  if (!storage) return { ...DEFAULT_GAMEPAD_BINDS };

  try {
    const raw = storage.getItem(GAMEPAD_BINDS_KEY);
    if (!raw) return { ...DEFAULT_GAMEPAD_BINDS };
    const parsed = JSON.parse(raw);
    return sanitizeGamepadBinds(parsed);
  } catch {
    return { ...DEFAULT_GAMEPAD_BINDS };
  }
}

export function saveGamepadBinds(binds = {}) {
  const next = sanitizeGamepadBinds(binds);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(GAMEPAD_BINDS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / security errors
    }
  }
  return next;
}

const VALID_HERO_IDS = new Set(['knight', 'mage', 'ranger', 'paladin', 'necromancer', 'cleric']);

function sanitizeVisualStyle(val, fallback = DEFAULT_VISUAL_STYLE) {
  if (val == null) return fallback;
  const s = String(val).trim().toLowerCase();
  return VALID_VISUAL_STYLES.has(s) ? s : fallback;
}

const STANCE_CONFIG_BY_HERO = {
  paladin: { valid: new Set(['hammer', 'sword_shield']), defaultStance: 'hammer' },
  necromancer: { valid: new Set(['scythe', 'staff']), defaultStance: 'scythe' },
  cleric: { valid: new Set(['holy_bow', 'censer']), defaultStance: 'holy_bow' },
};

function clonePlain(val, fallback = null) {
  if (val == null) return fallback;
  try {
    return JSON.parse(JSON.stringify(val));
  } catch {
    return fallback;
  }
}

const VALID_MATERIAL_IDS = ['slime_gel', 'bone_shard', 'frost_essence', 'ember_dust'];

function sanitizeMaterials(raw) {
  const out = {
    slime_gel: 0,
    bone_shard: 0,
    frost_essence: 0,
    ember_dust: 0,
  };
  if (!raw || typeof raw !== 'object') return out;
  for (const id of VALID_MATERIAL_IDS) {
    out[id] = sanitizeNonNegInt(raw[id], 0);
  }
  return out;
}

function sanitizeCampaignRun(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rawHero = String(raw.heroId || '').trim().toLowerCase();
  if (!VALID_HERO_IDS.has(rawHero)) return null;

  const clearedDungeons = sanitizeStringList(raw.clearedDungeons ?? raw.worldState?.clearedDungeons);
  const unlockedCampfires = sanitizeStringList(raw.unlockedCampfires ?? raw.worldState?.unlockedCampfires);
  const openedChests = sanitizeStringList(raw.openedChests ?? raw.worldState?.openedChests);

  const rawPos = raw.playerPos || raw.worldState?.playerPos || null;
  const playerPos =
    rawPos && Number.isFinite(Number(rawPos.wx)) && Number.isFinite(Number(rawPos.wz))
      ? { wx: Math.round(Number(rawPos.wx)), wz: Math.round(Number(rawPos.wz)) }
      : null;

  const activeScene = String(raw.activeScene || raw.activeId || raw.worldState?.activeId || 'overworld').trim() || 'overworld';
  const regionName = String(raw.regionName || raw.zoneName || activeScene).trim() || 'Bastion Haven';

  const rawPotions = raw.potions && typeof raw.potions === 'object' ? raw.potions : {};
  const rawRanks = raw.blacksmithRanks && typeof raw.blacksmithRanks === 'object' ? raw.blacksmithRanks : {};
  const rawEquip = raw.equipment && typeof raw.equipment === 'object' ? raw.equipment : {};

  const equipment = {
    weapon: rawEquip.weapon && typeof rawEquip.weapon === 'object' ? clonePlain(rawEquip.weapon, null) : null,
    helm: rawEquip.helm && typeof rawEquip.helm === 'object' ? clonePlain(rawEquip.helm, null) : null,
    ring: rawEquip.ring && typeof rawEquip.ring === 'object' ? clonePlain(rawEquip.ring, null) : null,
    rune: rawEquip.rune && typeof rawEquip.rune === 'object' ? clonePlain(rawEquip.rune, null) : null,
  };

  const backpack = Array.isArray(raw.backpack)
    ? raw.backpack
        .filter((it) => it && typeof it === 'object' && it.id)
        .slice(0, 16)
        .map((it) => clonePlain(it, null))
        .filter(Boolean)
    : [];

  const upgrades = Array.isArray(raw.upgrades)
    ? raw.upgrades.map((u) => clonePlain(u, null)).filter(Boolean)
    : [];

  const maxHp = Math.max(1, sanitizeNonNegInt(raw.maxHp, 120));
  const maxResource = Math.max(1, sanitizeNonNegInt(raw.maxResource, 100));

  const unlockedTorment = Math.max(
    clearedDungeons.length >= 3 ? 3 : 0,
    clampTorment(raw.unlockedTorment ?? raw.worldState?.unlockedTorment ?? 0)
  );
  const tormentLevel = Math.min(
    unlockedTorment,
    clampTorment(raw.tormentLevel ?? raw.worldState?.tormentLevel ?? 0)
  );
  const masteries =
    raw.masteries && typeof raw.masteries === 'object' && !Array.isArray(raw.masteries)
      ? clonePlain(raw.masteries, {})
      : {};

  const rawStance = String(raw.weaponStance || '').trim().toLowerCase();
  const stanceCfg = STANCE_CONFIG_BY_HERO[rawHero];
  const weaponStance = stanceCfg
    ? stanceCfg.valid.has(rawStance)
      ? rawStance
      : stanceCfg.defaultStance
    : null;
  const visualStyle =
    raw.visualStyle != null ? sanitizeVisualStyle(raw.visualStyle, DEFAULT_VISUAL_STYLE) : null;
  const materials = sanitizeMaterials(raw.materials);

  const worldState = {
    activeId: activeScene,
    clearedDungeons,
    unlockedCampfires,
    openedChests,
    lastCampfire: raw.lastCampfire ?? raw.worldState?.lastCampfire ?? null,
    playerPos,
    unlockedTorment,
    tormentLevel,
  };

  return {
    version: 1,
    savedAt: Number.isFinite(Number(raw.savedAt)) ? Number(raw.savedAt) : Date.now(),
    heroId: rawHero,
    level: Math.max(1, sanitizeNonNegInt(raw.level, 1)),
    xp: sanitizeNonNegInt(raw.xp, 0),
    xpToNext: Math.max(1, sanitizeNonNegInt(raw.xpToNext, 80)),
    hp: Math.min(maxHp, Math.max(1, sanitizeNonNegInt(raw.hp, maxHp))),
    maxHp,
    resource: Math.min(maxResource, sanitizeNonNegInt(raw.resource, maxResource)),
    maxResource,
    gold: sanitizeNonNegInt(raw.gold, 0),
    crystalCores: sanitizeNonNegInt(raw.crystalCores, 0),
    kills: sanitizeNonNegInt(raw.kills, 0),
    maxCombo: sanitizeNonNegInt(raw.maxCombo, 0),
    potions: {
      hp: sanitizeNonNegInt(rawPotions.hp, 2),
      mp: sanitizeNonNegInt(rawPotions.mp, 2),
    },
    blacksmithRanks: {
      temper: sanitizeNonNegInt(rawRanks.temper, 0),
      fortify: sanitizeNonNegInt(rawRanks.fortify, 0),
      celerity: sanitizeNonNegInt(rawRanks.celerity, 0),
    },
    materials,
    equipment,
    backpack,
    upgrades,
    masteries,
    weaponStance,
    visualStyle,
    unlockedTorment,
    tormentLevel,
    quests: raw.quests && typeof raw.quests === 'object' ? clonePlain(raw.quests, null) : null,
    activeScene,
    zoneName: regionName,
    regionName,
    playerPos,
    clearedDungeons,
    dungeonsCleared: clearedDungeons.length,
    unlockedCampfires,
    openedChests,
    lastCampfire: worldState.lastCampfire,
    worldState,
    runTimeSec: Number.isFinite(Number(raw.runTimeSec)) && Number(raw.runTimeSec) >= 0 ? Number(raw.runTimeSec) : 0,
    pendingDrafts: sanitizePendingDrafts(raw.pendingDrafts),
  };
}

// Unpicked level-up / mastery / dungeon card picks, so a reload or CONTINUE re-opens them
function sanitizePendingDrafts(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((d) => d && typeof d === 'object' && typeof d.reason === 'string')
    .slice(0, 8)
    .map((d) => ({
      reason: d.reason.slice(0, 24),
      level: Math.max(1, sanitizeNonNegInt(d.level, 1)),
      isMastery: Boolean(d.isMastery),
      dungeonId: typeof d.dungeonId === 'string' ? d.dungeonId.slice(0, 40) : null,
      cards: Array.isArray(d.cards) ? clonePlain(d.cards.filter((c) => c && typeof c.id === 'string').slice(0, 4), null) : null,
    }));
}

function sanitizeStashList(items) {
  if (!Array.isArray(items)) return [];
  return items
    .filter((it) => it && typeof it === 'object' && (it.id || it.templateId || it.name))
    .slice(0, MAX_STASH_SIZE)
    .map((it) => clonePlain(it, null))
    .filter(Boolean);
}

export function loadAccountStash() {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(STASH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return sanitizeStashList(parsed);
  } catch {
    return [];
  }
}

export function saveAccountStash(items = []) {
  const sanitized = sanitizeStashList(items);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(STASH_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore quota / security errors
    }
  }
  return sanitized;
}

// Returns null when the save could not be written (quota / security error), so the game can say so
export function saveCampaignRun(snapshot) {
  const sanitized = sanitizeCampaignRun({ ...snapshot, savedAt: Date.now() });
  if (!sanitized) return null;
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(RUN_SAVE_KEY, JSON.stringify(sanitized));
    } catch {
      return null;
    }
  }
  return sanitized;
}

function readCampaignRun(storage, key) {
  try {
    const raw = storage.getItem(key);
    return raw ? sanitizeCampaignRun(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

// The run save, or the backup clearCampaignRun kept when the save is missing or unreadable
export function loadCampaignRun() {
  const storage = getStorage();
  if (!storage) return null;
  return readCampaignRun(storage, RUN_SAVE_KEY) ?? readCampaignRun(storage, RUN_SAVE_BACKUP_KEY);
}

export function clearCampaignRun() {
  const storage = getStorage();
  if (storage) {
    try {
      const prev = storage.getItem(RUN_SAVE_KEY);
      if (prev) storage.setItem(RUN_SAVE_BACKUP_KEY, prev);
      storage.removeItem(RUN_SAVE_KEY);
    } catch {
      // Ignore security errors
    }
  }
}

export function loadHeroVisualStyles() {
  const defaults = {};
  for (const id of VALID_HERO_IDS) {
    defaults[id] = DEFAULT_VISUAL_STYLE;
  }
  const storage = getStorage();
  if (!storage) return defaults;
  try {
    const raw = storage.getItem(HERO_VISUAL_STYLES_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaults;
    for (const id of VALID_HERO_IDS) {
      if (parsed[id] != null) {
        defaults[id] = sanitizeVisualStyle(parsed[id], DEFAULT_VISUAL_STYLE);
      }
    }
    return defaults;
  } catch {
    return defaults;
  }
}

export function saveHeroVisualStyle(heroId, styleId) {
  const next = loadHeroVisualStyles();
  const heroKey = String(heroId || '').trim().toLowerCase();
  if (!VALID_HERO_IDS.has(heroKey)) return next;
  next[heroKey] = sanitizeVisualStyle(styleId, DEFAULT_VISUAL_STYLE);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(HERO_VISUAL_STYLES_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / security errors
    }
  }
  return next;
}
