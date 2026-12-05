import { createOverworld } from '../overworld.js';
import { DUNGEON_DEFS } from '../dungeons.js';
import { TOTAL_DUNGEONS, DYNAMIC_EVENT_INTERVAL } from './sceneShared.js';

export function createWorldState() {
  const W = {};
  W.overworld = createOverworld();
  W.dungeons = new Map();
  W.activeScene = W.overworld;
  W.activeId = 'overworld';

  W.clearedDungeons = new Set();
  W.unlockedCampfires = new Set(['cf_bastion']);
  W.openedChests = new Set();
  W.pendingDungeonStates = new Map();
  const firstCf = W.overworld.campfires[0] || { id: 'cf_bastion', name: 'Bastion Haven Hearth', wx: 470, wz: 1530 };
  W.lastCampfire = {
    id: firstCf.id,
    name: firstCf.name,
    wx: firstCf.wx,
    wz: firstCf.wz + 42,
  };

  W.activeEvent = null;
  W.eventCooldown = DYNAMIC_EVENT_INTERVAL;
  W.eventSeq = 0;
  W.eventSpotIdx = 0;
  W.tormentLevel = 0;
  W.unlockedTorment = 0;
  W.bossRushCleared = false;

  W.lastKnownPlayerPos = {
    wx: W.overworld.spawnPoint.wx,
    wz: W.overworld.spawnPoint.wz,
  };
  return W;
}

export function setUnlockedTorment(W, lvl) {
  const clamped = Math.max(0, Math.min(3, Math.floor(lvl || 0)));
  W.unlockedTorment = Math.max(W.unlockedTorment, clamped);
  if (W.tormentLevel > W.unlockedTorment) W.tormentLevel = W.unlockedTorment;
  return W.unlockedTorment;
}

export function updateTormentUnlock(W, ctx = null) {
  if (W.clearedDungeons.size >= TOTAL_DUNGEONS && W.unlockedTorment < 3) {
    W.unlockedTorment = 3;
    ctx?.onTormentUnlocked?.(W.unlockedTorment);
    ctx?.showBanner?.('TORMENT TIERS I-III & BOSS RUSH UNLOCKED!', 2400);
  }
  return W.unlockedTorment;
}

export function setTormentLevel(W, lvl, ctx = null, force = false) {
  const raw = Math.floor(Number(lvl) || 0);
  const maxTier = force ? 3 : W.unlockedTorment;
  const next = Math.max(0, Math.min(maxTier, raw));
  W.tormentLevel = next;
  ctx?.onTormentChanged?.(W.tormentLevel, W.unlockedTorment);
  return W.tormentLevel;
}

export function markDungeonCleared(W, dungeonId, ctx) {
  const id = dungeonId || W.activeId;
  const def = DUNGEON_DEFS[id];
  if (!def) return false;
  const scene = W.dungeons.get(id);
  if (def.isBossRush) {
    W.bossRushCleared = true;
    if (scene) {
      scene.activateExitPortal(ctx);
    }
    return true;
  }
  W.clearedDungeons.add(id);
  if (scene) {
    scene.activateExitPortal(ctx);
  }
  updateTormentUnlock(W, ctx);
  return true;
}
