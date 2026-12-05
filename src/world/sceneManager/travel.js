import { DUNGEON_DEFS, createDungeonScene } from '../dungeons.js';
import { syncSceneChests } from './chestActions.js';

export function applyPendingDungeonState(W, dungeonId, scene) {
  if (!scene) return;
  syncSceneChests(W, scene);
  const saved = W.pendingDungeonStates.get(dungeonId);
  if (saved) {
    if (saved.gateUnlocked && !scene.gateUnlocked) {
      scene.openGate?.(null);
    }
    if (saved.puzzleSolved && !scene.puzzleSolved) {
      scene.solvePuzzle?.(null);
    } else if (Array.isArray(saved.pressedButtons) && Array.isArray(scene.buttons)) {
      const pressedSet = new Set(saved.pressedButtons);
      for (const btn of scene.buttons) {
        if (pressedSet.has(btn.id)) btn.pressed = true;
      }
    }
    if (saved.exitActive && !scene.exitPortal?.active) {
      scene.activateExitPortal?.(null);
    }
    W.pendingDungeonStates.delete(dungeonId);
  }
  if (W.clearedDungeons.has(dungeonId) && !scene.exitPortal?.active) {
    scene.activateExitPortal?.(null);
  }
}

export function getOrCreateDungeon(W, dungeonId) {
  if (!DUNGEON_DEFS[dungeonId]) {
    throw new Error(`Unknown dungeonId: "${dungeonId}"`);
  }
  let scene = W.dungeons.get(dungeonId);
  if (!scene) {
    scene = createDungeonScene(dungeonId);
    W.dungeons.set(dungeonId, scene);
    applyPendingDungeonState(W, dungeonId, scene);
  }
  return scene;
}

export function findEntranceForDungeon(W, dungeonId) {
  if (dungeonId === 'boss_rush' && W.overworld.bossShrine) {
    return W.overworld.bossShrine;
  }
  return (
    W.overworld.dungeonEntrances.find((e) => e.dungeonId === dungeonId) ||
    W.overworld.dungeonEntrances[0] || { wx: W.overworld.spawnPoint.wx, wz: W.overworld.spawnPoint.wz }
  );
}

export function enterBossRush(W, player, ctx = null) {
  const scene = createDungeonScene('boss_rush');
  W.dungeons.set('boss_rush', scene);
  scene.ensureBgBuffer();

  W.activeId = 'boss_rush';
  W.activeScene = scene;

  ctx?.camera?.setWorldSize?.(scene.worldWidth, scene.worldHeight, scene.zScale ?? 1.0, 0);

  if (player) {
    const safe = scene.clampPos(scene.spawnPoint.wx, scene.spawnPoint.wz, player.radius || 10);
    W.lastKnownPlayerPos = { wx: safe.wx, wz: safe.wz };
    player.wx = safe.wx;
    player.wz = safe.wz;
    player.vx = 0;
    player.vz = 0;
    player.wy = 0;
    player.action = null;
  } else {
    W.lastKnownPlayerPos = { wx: scene.spawnPoint.wx, wz: scene.spawnPoint.wz };
  }

  ctx?.monsterManager?.syncWithScene?.(scene, ctx, player);
  ctx?.camera?.follow?.(player?.wx ?? scene.spawnPoint.wx, player?.wz ?? scene.spawnPoint.wz);
  ctx?.showBanner?.('STORM COLISEUM — BOSS RUSH!', 2000);

  return { scene, dungeonId: 'boss_rush', isBossRush: true };
}

export function enterDungeon(W, dungeonId, player, ctx) {
  if (dungeonId === 'boss_rush') {
    return enterBossRush(W, player, ctx);
  }
  const scene = getOrCreateDungeon(W, dungeonId);
  scene.ensureBgBuffer();

  W.activeId = scene.id;
  W.activeScene = scene;

  ctx?.camera?.setWorldSize?.(scene.worldWidth, scene.worldHeight, scene.zScale ?? 1.0, 0);

  if (player) {
    const safe = scene.clampPos(scene.spawnPoint.wx, scene.spawnPoint.wz, player.radius || 10);
    W.lastKnownPlayerPos = { wx: safe.wx, wz: safe.wz };
    player.wx = safe.wx;
    player.wz = safe.wz;
    player.vx = 0;
    player.vz = 0;
    player.wy = 0;
    player.action = null;
  } else {
    W.lastKnownPlayerPos = { wx: scene.spawnPoint.wx, wz: scene.spawnPoint.wz };
  }

  ctx?.monsterManager?.syncWithScene?.(scene, ctx, player);
  ctx?.camera?.follow?.(player?.wx ?? scene.spawnPoint.wx, player?.wz ?? scene.spawnPoint.wz);
  ctx?.showBanner?.(scene.name.toUpperCase(), 1800);

  return { scene, dungeonId: scene.id };
}

export function exitDungeon(W, player, ctx) {
  const prevDungeonId = W.activeId;
  W.overworld.ensureBgBuffer();

  W.activeId = 'overworld';
  W.activeScene = W.overworld;

  ctx?.camera?.setWorldSize?.(W.overworld.worldWidth, W.overworld.worldHeight, W.overworld.zScale ?? 1.0, 0);

  const ent = findEntranceForDungeon(W, prevDungeonId);
  const safeOut = W.overworld.clampPos(ent.wx, ent.wz + 48, player?.radius || 10);
  W.lastKnownPlayerPos = { wx: safeOut.wx, wz: safeOut.wz };

  if (player) {
    player.wx = safeOut.wx;
    player.wz = safeOut.wz;
    player.vx = 0;
    player.vz = 0;
    player.wy = 0;
    player.action = null;
  }

  ctx?.monsterManager?.syncWithScene?.(W.overworld, ctx, player);
  ctx?.camera?.follow?.(player?.wx ?? W.overworld.spawnPoint.wx, player?.wz ?? W.overworld.spawnPoint.wz);

  const region = player ? W.overworld.getRegionAt(player.wx, player.wz) : W.overworld.regions[0];
  ctx?.showBanner?.((region?.name || 'OVERWORLD').toUpperCase(), 1500);

  return { scene: W.overworld, exitedDungeonId: prevDungeonId };
}

export function fastTravel(W, campfireOrId, player, ctx) {
  const campfireId = typeof campfireOrId === 'string' ? campfireOrId : campfireOrId?.id;
  if (!campfireId || !W.unlockedCampfires.has(campfireId)) return false;
  const cf = W.overworld.campfires.find((c) => c.id === campfireId);
  if (!cf) return false;

  const switchedScene = W.activeId !== 'overworld';
  if (switchedScene) {
    W.overworld.ensureBgBuffer();
    W.activeId = 'overworld';
    W.activeScene = W.overworld;
    ctx?.camera?.setWorldSize?.(W.overworld.worldWidth, W.overworld.worldHeight, W.overworld.zScale ?? 1.0, 0);
  }

  const safe = W.overworld.clampPos(cf.wx, cf.wz + 42, player?.radius || 10);
  W.lastCampfire = { id: cf.id, name: cf.name, wx: safe.wx, wz: safe.wz };
  W.lastKnownPlayerPos = { wx: safe.wx, wz: safe.wz };

  if (player) {
    player.wx = safe.wx;
    player.wz = safe.wz;
    player.vx = 0;
    player.vz = 0;
    player.wy = 0;
    player.action = null;
    player.hp = player.maxHp;
    player.resource = player.maxResource;
  }

  if (switchedScene) {
    ctx?.monsterManager?.syncWithScene?.(W.overworld, ctx, player);
  }

  ctx?.camera?.follow?.(safe.wx, safe.wz);
  ctx?.playSfx?.('blink', { wx: safe.wx });
  ctx?.showBanner?.(`FAST TRAVEL: ${cf.name.toUpperCase()}`, 1600);
  return true;
}
