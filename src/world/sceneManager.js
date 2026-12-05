import { createOverworld } from './overworld.js';
import { DUNGEON_DEFS } from './dungeons.js';
import {
  TOTAL_DUNGEONS,
  DYNAMIC_EVENT_INTERVAL,
  updateNpcFacing,
} from './sceneManager/sceneShared.js';
import {
  findNearbyInteractable,
  unlockCampfire as unlockCampfireOf,
  getActiveCampfireAt as getActiveCampfireAtOf,
  interact as interactOf,
  updateCampfireProximity,
} from './sceneManager/interactions.js';
import {
  getOrCreateDungeon as getOrCreateDungeonOf,
  enterBossRush as enterBossRushOf,
  enterDungeon as enterDungeonOf,
  exitDungeon as exitDungeonOf,
  fastTravel as fastTravelOf,
} from './sceneManager/travel.js';
import {
  createWorldState,
  setUnlockedTorment as setUnlockedTormentOf,
  setTormentLevel as setTormentLevelOf,
  markDungeonCleared as markDungeonClearedOf,
} from './sceneManager/worldState.js';
import {
  syncSceneChests as syncSceneChestsOf,
  triggerMimicChest as triggerMimicChestOf,
  openTreasureChest as openTreasureChestOf,
} from './sceneManager/chestActions.js';
import {
  spawnDynamicEvent as spawnDynamicEventOf,
  completeDynamicEvent as completeDynamicEventOf,
  updateDynamicEvent,
} from './sceneManager/dynamicEvents.js';
import {
  getRegionAt as getRegionAtOf,
  getMinimapData as getMinimapDataOf,
  getWorldMapData as getWorldMapDataOf,
} from './sceneManager/mapData.js';

/**
 * Create the Open World + 3 Instanced Dungeons scene manager.
 */
export function createSceneManager() {
  const W = createWorldState();
  const setUnlockedTorment = (...a) => setUnlockedTormentOf(W, ...a);
  const setTormentLevel = (...a) => setTormentLevelOf(W, ...a);
  const markDungeonCleared = (...a) => markDungeonClearedOf(W, ...a);
  const syncSceneChests = (...a) => syncSceneChestsOf(W, ...a);
  const triggerMimicChest = (...a) => triggerMimicChestOf(W, ...a);
  const openTreasureChest = (...a) => openTreasureChestOf(W, ...a);
  const getOrCreateDungeon = (...a) => getOrCreateDungeonOf(W, ...a);
  const enterBossRush = (...a) => enterBossRushOf(W, ...a);
  const enterDungeon = (...a) => enterDungeonOf(W, ...a);
  const exitDungeon = (...a) => exitDungeonOf(W, ...a);
  const fastTravel = (...a) => fastTravelOf(W, ...a);
  const unlockCampfire = (...a) => unlockCampfireOf(W, ...a);
  const getActiveCampfireAt = (...a) => getActiveCampfireAtOf(W, ...a);
  const interact = (...a) => interactOf(W, ...a);
  const spawnDynamicEvent = (...a) => spawnDynamicEventOf(W, ...a);
  const completeDynamicEvent = (...a) => completeDynamicEventOf(W, ...a);
  const getRegionAt = (...a) => getRegionAtOf(W, ...a);
  const getMinimapData = (...a) => getMinimapDataOf(W, ...a);
  const getWorldMapData = (...a) => getWorldMapDataOf(W, ...a);

  function getNearbyInteractable(wx, wz) {
    return findNearbyInteractable(W.activeScene, wx, wz);
  }

  function update(dt, player, ctx) {
    W.activeScene.ensureBgBuffer?.();
    W.activeScene.update?.(dt);

    updateNpcFacing(W.activeScene, player, dt);

    if (player && Number.isFinite(player.wx) && Number.isFinite(player.wz)) {
      W.lastKnownPlayerPos = { wx: player.wx, wz: player.wz };
    }

    if (W.activeId !== 'overworld' && player && player.hp > 0) {
      W.activeScene.checkPuzzleButtons?.(player, ctx);
    }

    if (W.activeId === 'overworld') {
      updateCampfireProximity(W, player, ctx);

      updateDynamicEvent(W, dt, player, ctx);
    }
  }

  function exportWorldState(player = null) {
    syncSceneChests(W.overworld);
    const dungeonStates = {};
    for (const [dId, dScene] of W.dungeons.entries()) {
      if (DUNGEON_DEFS[dId]?.isBossRush) continue;
      syncSceneChests(dScene);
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

  function restoreWorldState(saved, ctx = null, player = null) {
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
      setUnlockedTorment(saved.unlockedTorment);
    }
    if (W.clearedDungeons.size >= TOTAL_DUNGEONS) {
      W.unlockedTorment = 3;
    }
    if (Number.isFinite(saved.tormentLevel)) {
      W.tormentLevel = Math.max(0, Math.min(W.unlockedTorment, Math.floor(saved.tormentLevel)));
    }

    if (Array.isArray(saved.unlockedCampfires)) {
      for (const cfId of saved.unlockedCampfires) {
        unlockCampfire(cfId);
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
    syncSceneChests(W.overworld);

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
      W.activeScene = getOrCreateDungeon(targetId);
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

  function reset(ctx, player, opts = {}) {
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

  return {
    get overworld() {
      return W.overworld;
    },
    get activeScene() {
      return W.activeScene;
    },
    get activeId() {
      return W.activeId;
    },
    get isOverworld() {
      return W.activeId === 'overworld';
    },
    get isBossRush() {
      return W.activeId === 'boss_rush' || Boolean(W.activeScene?.isBossRush);
    },
    get clearedDungeons() {
      return W.clearedDungeons;
    },
    get unlockedCampfires() {
      return W.unlockedCampfires;
    },
    get lastCampfire() {
      return W.lastCampfire;
    },
    get activeEvent() {
      return W.activeEvent;
    },
    get tormentLevel() {
      return W.tormentLevel;
    },
    set tormentLevel(v) {
      setTormentLevel(v);
    },
    get unlockedTorment() {
      return W.unlockedTorment;
    },
    get bossRushCleared() {
      return W.bossRushCleared;
    },
    setTormentLevel,
    setUnlockedTorment,
    getActiveScene() {
      W.activeScene.ensureBgBuffer?.();
      return W.activeScene;
    },
    renderTerrainToSlice(bgSlice, camX, camY, frameW, frameH) {
      W.activeScene.fillBackground(bgSlice, camX, camY, frameW, frameH);
    },
    clampPos(wx, wz, radius = 10) {
      return W.activeScene.clampPos(wx, wz, radius);
    },
    isWallBlocked(wx, wz, radius = 4) {
      return W.activeScene.isWallBlocked(wx, wz, radius);
    },
    isWalkBlocked(wx, wz, radius = 4) {
      return W.activeScene.isWalkBlocked(wx, wz, radius);
    },
    getRegionAt,
    getZoneName(wx, wz) {
      return W.activeId === 'overworld' ? getRegionAt(wx, wz).name : W.activeScene.name;
    },
    getActiveCampfireAt,
    getNearbyInteractable,
    triggerMimicChest,
    openTreasureChest,
    interact,
    enterDungeon,
    enterBossRush,
    exitDungeon,
    markDungeonCleared,
    unlockCampfire,
    fastTravel,
    spawnDynamicEvent,
    completeDynamicEvent,
    update,
    getMinimapData,
    getWorldMapData,
    exportWorldState,
    restoreWorldState,
    reset,
  };
}
