import {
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
import {
  exportWorldState as exportWorldStateOf,
  restoreWorldState as restoreWorldStateOf,
  resetWorld,
} from './sceneManager/worldPersistence.js';

/**
 * Create the Open World + 3 Instanced Dungeons scene manager.
 */
export function createSceneManager() {
  const W = createWorldState();
  const setUnlockedTorment = (...a) => setUnlockedTormentOf(W, ...a);
  const setTormentLevel = (...a) => setTormentLevelOf(W, ...a);
  const markDungeonCleared = (...a) => markDungeonClearedOf(W, ...a);
  const triggerMimicChest = (...a) => triggerMimicChestOf(W, ...a);
  const openTreasureChest = (...a) => openTreasureChestOf(W, ...a);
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
  const exportWorldState = (...a) => exportWorldStateOf(W, ...a);
  const restoreWorldState = (...a) => restoreWorldStateOf(W, ...a);
  const reset = (...a) => resetWorld(W, ...a);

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
