import { createOverworld } from '../overworld.js';
import { DUNGEON_DEFS } from '../dungeons.js';
import { TOTAL_DUNGEONS, DYNAMIC_EVENT_INTERVAL } from './sceneShared.js';
import { setUnlockedTorment } from './worldState.js';
import { syncSceneChests } from './chestActions.js';
import { getOrCreateDungeon } from './travel.js';
import { unlockCampfire } from './interactions.js';

export function exportWorldState(W, player = null) {
  syncSceneChests(W, W.overworld);
  const dungeonStates = {};
  for (const [dId, dScene] of W.dungeons.entries()) {
    if (DUNGEON_DEFS[dId]?.isBossRush) continue;
    syncSceneChests(W, dScene);
    dungeonStates[dId] = {
      gateUnlocked: Boolean(dScene.gateUnlocked),
      puzzleSolved: Boolean(dScene.puzzleSolved),
      spikesDisabled: Boolean(dScene.spikesDisabled),
      pressedButtons: (dScene.buttons || []).filter((b) => b.pressed).map((b) => b.id),
      exitActive: Boolean(dScene.exitPortal?.active),
    };
  }
  for (const [dId, saved] of W.pendingDungeonStates.entries()) {
    if (!dungeonStates[dId]) {
      dungeonStates[dId] = { ...saved };
    }
  }

  const px = player && Number.isFinite(player.wx) ? player.wx : W.lastKnownPlayerPos.wx;
  const pz = player && Number.isFinite(player.wz) ? player.wz : W.lastKnownPlayerPos.wz;

  return {
    activeId: W.activeId,
    clearedDungeons: Array.from(W.clearedDungeons),
    unlockedCampfires: Array.from(W.unlockedCampfires),
    openedChests: Array.from(W.openedChests),
    dungeonStates,
    tormentLevel: W.tormentLevel,
    unlockedTorment: W.unlockedTorment,
    bossRushCleared: W.bossRushCleared,
    lastCampfire: { ...W.lastCampfire },
    playerPos: { wx: px, wz: pz },
  };
}

export function restoreWorldState(W, saved, ctx = null, player = null) {
  if (!saved || typeof saved !== 'object') return false;

  W.overworld = createOverworld();
  W.dungeons.clear();
  W.clearedDungeons.clear();
  W.unlockedCampfires.clear();
  W.unlockedCampfires.add('cf_bastion');
  W.openedChests.clear();
  W.pendingDungeonStates.clear();
  W.activeEvent = null;
  W.overworld.activeEvent = null;
  W.eventCooldown = DYNAMIC_EVENT_INTERVAL;
  W.tormentLevel = 0;
  W.unlockedTorment = 0;
  W.bossRushCleared = Boolean(saved.bossRushCleared);

  if (Array.isArray(saved.clearedDungeons)) {
    for (const dId of saved.clearedDungeons) {
      if (DUNGEON_DEFS[dId] && !DUNGEON_DEFS[dId].isBossRush) W.clearedDungeons.add(dId);
    }
  }

  if (Number.isFinite(saved.unlockedTorment)) {
    setUnlockedTorment(W, saved.unlockedTorment);
  }
  if (W.clearedDungeons.size >= TOTAL_DUNGEONS) {
    W.unlockedTorment = 3;
  }
  if (Number.isFinite(saved.tormentLevel)) {
    W.tormentLevel = Math.max(0, Math.min(W.unlockedTorment, Math.floor(saved.tormentLevel)));
  }

  if (Array.isArray(saved.unlockedCampfires)) {
    for (const cfId of saved.unlockedCampfires) {
      unlockCampfire(W, cfId);
    }
  }

  const cfFallback = W.overworld.campfires[0];
  if (saved.lastCampfire && Number.isFinite(saved.lastCampfire.wx) && Number.isFinite(saved.lastCampfire.wz)) {
    const safeCf = W.overworld.clampPos(saved.lastCampfire.wx, saved.lastCampfire.wz, 10);
    W.lastCampfire = {
      id: saved.lastCampfire.id || cfFallback.id,
      name: saved.lastCampfire.name || cfFallback.name,
      wx: safeCf.wx,
      wz: safeCf.wz,
    };
  } else {
    W.lastCampfire = {
      id: cfFallback.id,
      name: cfFallback.name,
      wx: cfFallback.wx,
      wz: cfFallback.wz + 42,
    };
  }

  if (Array.isArray(saved.openedChests)) {
    for (const cId of saved.openedChests) {
      if (typeof cId === 'string' && cId) W.openedChests.add(cId);
    }
  }
  syncSceneChests(W, W.overworld);

  if (saved.dungeonStates && typeof saved.dungeonStates === 'object') {
    for (const [dId, st] of Object.entries(saved.dungeonStates)) {
      if (DUNGEON_DEFS[dId] && !DUNGEON_DEFS[dId].isBossRush && st && typeof st === 'object') {
        W.pendingDungeonStates.set(dId, { ...st });
      }
    }
  }

  const targetId =
    saved.activeId && saved.activeId !== 'overworld' && DUNGEON_DEFS[saved.activeId] && !DUNGEON_DEFS[saved.activeId].isBossRush
      ? saved.activeId
      : 'overworld';

  if (targetId === 'overworld') {
    W.activeScene = W.overworld;
    W.activeId = 'overworld';
  } else {
    W.activeScene = getOrCreateDungeon(W, targetId);
    W.activeId = targetId;
  }
  W.activeScene.ensureBgBuffer?.();

  ctx?.camera?.setWorldSize?.(W.activeScene.worldWidth, W.activeScene.worldHeight, W.activeScene.zScale ?? 1.0, 0);

  const fallbackPos =
    saved.activeId === 'boss_rush' && W.overworld.bossShrine
      ? { wx: W.overworld.bossShrine.wx, wz: W.overworld.bossShrine.wz + 48 }
      : W.activeId === 'overworld'
        ? W.lastCampfire
        : W.activeScene.spawnPoint;
  const targetPos =
    saved.activeId !== 'boss_rush' && saved.playerPos && Number.isFinite(saved.playerPos.wx) && Number.isFinite(saved.playerPos.wz)
      ? saved.playerPos
      : fallbackPos;
  const safePos = W.activeScene.clampPos(targetPos.wx, targetPos.wz, player?.radius || 10);
  W.lastKnownPlayerPos = { wx: safePos.wx, wz: safePos.wz };

  if (player) {
    player.wx = safePos.wx;
    player.wz = safePos.wz;
    player.vx = 0;
    player.vz = 0;
    player.wy = 0;
    player.action = null;
  }

  ctx?.monsterManager?.syncWithScene?.(W.activeScene, ctx, player);
  ctx?.camera?.snap?.(safePos.wx, safePos.wz);
  return true;
}

export function resetWorld(W, ctx, player, opts = {}) {
  W.overworld = createOverworld();
  W.dungeons.clear();
  W.clearedDungeons.clear();
  W.unlockedCampfires.clear();
  W.unlockedCampfires.add('cf_bastion');
  W.openedChests.clear();
  W.pendingDungeonStates.clear();
  W.activeEvent = null;
  W.overworld.activeEvent = null;
  W.eventCooldown = DYNAMIC_EVENT_INTERVAL;
  if (Number.isFinite(opts?.unlockedTorment)) {
    W.unlockedTorment = Math.max(0, Math.min(3, Math.floor(opts.unlockedTorment)));
  }
  if (Number.isFinite(opts?.tormentLevel)) {
    W.tormentLevel = Math.max(0, Math.min(W.unlockedTorment, Math.floor(opts.tormentLevel)));
  } else {
    W.tormentLevel = Math.min(W.tormentLevel, W.unlockedTorment);
  }
  W.bossRushCleared = false;
  const cf0 = W.overworld.campfires[0];
  W.lastCampfire = {
    id: cf0.id,
    name: cf0.name,
    wx: cf0.wx,
    wz: cf0.wz + 42,
  };
  W.activeScene = W.overworld;
  W.activeId = 'overworld';

  ctx?.camera?.setWorldSize?.(W.overworld.worldWidth, W.overworld.worldHeight, W.overworld.zScale ?? 1.0, 0);
  if (player) {
    const safe = W.overworld.clampPos(W.overworld.spawnPoint.wx, W.overworld.spawnPoint.wz, player.radius || 10);
    W.lastKnownPlayerPos = { wx: safe.wx, wz: safe.wz };
    player.wx = safe.wx;
    player.wz = safe.wz;
    player.vx = 0;
    player.vz = 0;
    player.wy = 0;
    player.action = null;
  } else {
    W.lastKnownPlayerPos = { wx: W.overworld.spawnPoint.wx, wz: W.overworld.spawnPoint.wz };
  }
  ctx?.monsterManager?.syncWithScene?.(W.overworld, ctx, player);
  return W.overworld;
}
