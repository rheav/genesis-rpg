import { PAL } from '../../vendor/pixelfx/src/core/index.js';
import * as chestOpenMod from '../../vendor/pixelfx/src/fx/pickups/chest-open.js';
import * as darkExplosionMod from '../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import * as healAoeMod from '../../vendor/pixelfx/src/fx/holy/heal-aoe.js';
import * as portalMod from '../../vendor/pixelfx/src/fx/arcane/portal.js';
import { createOverworld } from './overworld.js';
import { DUNGEON_DEFS, createDungeonScene } from './dungeons.js';
import {
  TOTAL_DUNGEONS,
  DYNAMIC_EVENT_INTERVAL,
  DYNAMIC_EVENT_DURATION,
  DYNAMIC_EVENT_SPOTS,
  pushWorldFx,
  dist2D,
  updateNpcFacing,
} from './sceneManager/sceneShared.js';
import { findNearbyInteractable } from './sceneManager/interactions.js';

/**
 * Create the Open World + 3 Instanced Dungeons scene manager.
 */
export function createSceneManager() {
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

  function setUnlockedTorment(lvl) {
    const clamped = Math.max(0, Math.min(3, Math.floor(lvl || 0)));
    W.unlockedTorment = Math.max(W.unlockedTorment, clamped);
    if (W.tormentLevel > W.unlockedTorment) W.tormentLevel = W.unlockedTorment;
    return W.unlockedTorment;
  }

  function updateTormentUnlock(ctx = null) {
    if (W.clearedDungeons.size >= TOTAL_DUNGEONS && W.unlockedTorment < 3) {
      W.unlockedTorment = 3;
      ctx?.onTormentUnlocked?.(W.unlockedTorment);
      ctx?.showBanner?.('TORMENT TIERS I-III & BOSS RUSH UNLOCKED!', 2400);
    }
    return W.unlockedTorment;
  }

  function setTormentLevel(lvl, ctx = null, force = false) {
    const raw = Math.floor(Number(lvl) || 0);
    const maxTier = force ? 3 : W.unlockedTorment;
    const next = Math.max(0, Math.min(maxTier, raw));
    W.tormentLevel = next;
    ctx?.onTormentChanged?.(W.tormentLevel, W.unlockedTorment);
    return W.tormentLevel;
  }

  function syncSceneChests(scene) {
    if (!scene || !Array.isArray(scene.chests)) return;
    for (const ch of scene.chests) {
      if (!ch) continue;
      if (ch.opened) {
        W.openedChests.add(ch.id);
      } else if (W.openedChests.has(ch.id)) {
        ch.opened = true;
        ch.frameIdx = 2;
        if (ch.kind === 'mimic') {
          ch.triggered = true;
          ch.spriteId = 'dungeon_chest_empty';
        }
      }
    }
  }

  function applyPendingDungeonState(dungeonId, scene) {
    if (!scene) return;
    syncSceneChests(scene);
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

  function getOrCreateDungeon(dungeonId) {
    if (!DUNGEON_DEFS[dungeonId]) {
      throw new Error(`Unknown dungeonId: "${dungeonId}"`);
    }
    let scene = W.dungeons.get(dungeonId);
    if (!scene) {
      scene = createDungeonScene(dungeonId);
      W.dungeons.set(dungeonId, scene);
      applyPendingDungeonState(dungeonId, scene);
    }
    return scene;
  }

  function findEntranceForDungeon(dungeonId) {
    if (dungeonId === 'boss_rush' && W.overworld.bossShrine) {
      return W.overworld.bossShrine;
    }
    return (
      W.overworld.dungeonEntrances.find((e) => e.dungeonId === dungeonId) ||
      W.overworld.dungeonEntrances[0] || { wx: W.overworld.spawnPoint.wx, wz: W.overworld.spawnPoint.wz }
    );
  }

  function unlockCampfire(campfireId) {
    const cf = W.overworld.campfires.find((c) => c.id === campfireId);
    if (!cf) return null;
    const wasNew = !W.unlockedCampfires.has(cf.id);
    W.unlockedCampfires.add(cf.id);
    cf.unlocked = true;
    return { campfire: cf, wasNew };
  }

  function getActiveCampfireAt(wx, wz) {
    if (W.activeId !== 'overworld') return null;
    for (let i = 0; i < W.overworld.campfires.length; i++) {
      const cf = W.overworld.campfires[i];
      if (dist2D(wx, wz, cf.wx, cf.wz) <= (cf.healRadius || 80)) {
        return cf;
      }
    }
    return null;
  }

  function getRegionAt(wx, wz) {
    if (W.activeId !== 'overworld') {
      return {
        id: W.activeScene.id,
        name: W.activeScene.name,
        subtitle: W.activeScene.subtitle,
        x0: 0,
        z0: 0,
        x1: W.activeScene.worldWidth,
        z1: W.activeScene.worldHeight,
        color: W.activeScene.isBossRush ? '#ff9f40' : '#b57aff',
        isDungeon: true,
        isBossRush: Boolean(W.activeScene.isBossRush),
        weather: W.activeScene.weather || 'clear',
        materialId: W.activeScene.materialId || null,
        poisonPools: [],
      };
    }
    const reg = W.overworld.getRegionAt(wx, wz);
    return {
      ...reg,
      poisonPools: reg?.id === 'toxic_mire' ? W.overworld.poisonPools : [],
    };
  }

  function getNearbyInteractable(wx, wz) {
    return findNearbyInteractable(W.activeScene, wx, wz);
  }

  function triggerMimicChest(chest, player, ctx) {
    if (!chest || chest.opened) return false;
    chest.opened = true;
    chest.triggered = true;
    chest.frameIdx = 2;
    W.openedChests.add(chest.id);

    pushWorldFx(ctx, darkExplosionMod, chest.wx, chest.wz, 0, {});
    ctx?.playSfx?.('bossIntro', { wx: chest.wx });
    ctx?.addShake?.(3.2, 0.24);
    ctx?.showBanner?.('IT IS A MIMIC!', 1600);

    if (ctx?.monsterManager?.spawnMimicAmbush) {
      ctx.monsterManager.spawnMimicAmbush(chest, ctx, player);
      chest.spriteId = 'dungeon_chest_empty';
    } else if (ctx?.onMimicAmbush) {
      ctx.onMimicAmbush(chest, player);
      chest.spriteId = 'dungeon_chest_empty';
    }
    return true;
  }

  function openTreasureChest(chest, player, ctx) {
    if (!chest || chest.opened) return false;
    if (chest.kind === 'mimic') {
      return triggerMimicChest(chest, player, ctx);
    }

    chest.opened = true;
    chest.frameIdx = 2;
    W.openedChests.add(chest.id);
    const loot = chest.loot || { coins: 50, xp: 60, heart: true, mana: false };

    pushWorldFx(ctx, chestOpenMod, chest.wx, chest.wz, 0, { palette: PAL.gold });
    ctx?.playSfx?.('chestOpen', { wx: chest.wx });
    ctx?.playSfx?.('coin', { wx: chest.wx });

    const mgr = ctx?.monsterManager;
    if (mgr?.spawnPickup) {
      const halfCoins = Math.max(10, Math.round((loot.coins || 50) * 0.5));
      mgr.spawnPickup('coin', chest.wx - 10, chest.wz + 4, halfCoins, ctx);
      mgr.spawnPickup('coin', chest.wx + 10, chest.wz + 4, halfCoins, ctx);
      mgr.spawnPickup('xp', chest.wx, chest.wz + 8, loot.xp || 60, ctx);
      if (loot.heart) mgr.spawnPickup('heart', chest.wx - 14, chest.wz + 10, 28, ctx);
      if (loot.mana) mgr.spawnPickup('mana', chest.wx + 14, chest.wz + 10, 28, ctx);
      if ((chest.secret || loot.gearRarity || chest.rarityHint) && typeof mgr.spawnGearDrop === 'function') {
        mgr.spawnGearDrop(chest.wx, chest.wz + 14, chest.rarityHint || loot.gearRarity || 'epic', ctx, player?.id);
      }
    } else if (player) {
      player.gold = (player.gold || 0) + (loot.coins || 50);
      if (typeof player.gainXp === 'function') {
        player.gainXp(loot.xp || 60, ctx);
      } else {
        player.xp = (player.xp || 0) + (loot.xp || 60);
      }
      if (loot.heart) {
        player.hp = Math.min(player.maxHp, player.hp + 28);
      }
      if (loot.mana) {
        player.resource = Math.min(player.maxResource, player.resource + 28);
      }
    }

    ctx?.onChestOpened?.(chest, loot, player);
    const bannerPrefix = chest.secret ? 'SECRET VAULT TREASURE FOUND' : 'TREASURE FOUND';
    ctx?.showBanner?.(`${bannerPrefix} (+${loot.coins || 50}G)!`, chest.secret ? 1900 : 1500);
    return true;
  }

  function enterBossRush(player, ctx = null) {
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

  function enterDungeon(dungeonId, player, ctx) {
    if (dungeonId === 'boss_rush') {
      return enterBossRush(player, ctx);
    }
    const scene = getOrCreateDungeon(dungeonId);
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

  function exitDungeon(player, ctx) {
    const prevDungeonId = W.activeId;
    W.overworld.ensureBgBuffer();

    W.activeId = 'overworld';
    W.activeScene = W.overworld;

    ctx?.camera?.setWorldSize?.(W.overworld.worldWidth, W.overworld.worldHeight, W.overworld.zScale ?? 1.0, 0);

    const ent = findEntranceForDungeon(prevDungeonId);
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

  function fastTravel(campfireOrId, player, ctx) {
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

  function interact(player, ctx) {
    if (!player) return { handled: false };
    const hit = getNearbyInteractable(player.wx, player.wz);
    if (!hit) return { handled: false };

    if (hit.kind === 'dungeon') {
      if (typeof ctx?.requestEnterDungeon === 'function') {
        ctx.requestEnterDungeon(hit.ref.dungeonId, hit.ref);
        return { handled: true, kind: 'dungeon', deferred: true, dungeonId: hit.ref.dungeonId };
      }
      const res = enterDungeon(hit.ref.dungeonId, player, ctx);
      ctx?.onEnterDungeon?.(hit.ref.dungeonId, res.scene);
      return { handled: true, kind: 'dungeon', ...res };
    }

    if (hit.kind === 'exit') {
      if (typeof ctx?.requestExitDungeon === 'function') {
        ctx.requestExitDungeon(W.activeId, hit.ref);
        return { handled: true, kind: 'exit', deferred: true, dungeonId: W.activeId };
      }
      const res = exitDungeon(player, ctx);
      ctx?.onExitDungeon?.(res.exitedDungeonId, res.scene);
      return { handled: true, kind: 'exit', ...res };
    }

    if (hit.kind === 'boss_shrine') {
      if (typeof ctx?.requestEnterBossRush === 'function') {
        ctx.requestEnterBossRush(hit.ref);
        return { handled: true, kind: 'boss_shrine', deferred: true, shrine: hit.ref };
      }
      const res = enterBossRush(player, ctx);
      ctx?.onEnterBossRush?.(res.scene);
      return { handled: true, kind: 'boss_shrine', ...res };
    }

    if (hit.kind === 'stash') {
      const stash = hit.ref;
      if (typeof ctx?.openStashModal === 'function') {
        ctx.openStashModal(stash, player);
      } else {
        ctx?.onOpenStash?.(stash, player);
      }
      ctx?.playSfx?.('chestOpen', { wx: stash.wx });
      return { handled: true, kind: 'stash', stashId: stash.id, stash };
    }

    if (hit.kind === 'npc') {
      const npc = hit.ref;
      if (typeof ctx?.onTalkNpc === 'function') {
        ctx.onTalkNpc(npc, player);
      } else {
        ctx?.openNpcModal?.(npc);
      }
      ctx?.playSfx?.('event', { wx: npc.wx });
      return { handled: true, kind: 'npc', npcId: npc.id, role: npc.role, npc };
    }

    if (hit.kind === 'lever') {
      const opened = Boolean(W.activeScene.openGate?.(ctx));
      return { handled: opened, kind: 'lever', lever: hit.ref };
    }

    if (hit.kind === 'chest') {
      const isMimic = hit.ref.kind === 'mimic';
      const ok = openTreasureChest(hit.ref, player, ctx);
      return { handled: ok, kind: 'chest', chest: hit.ref, isMimic };
    }

    if (hit.kind === 'campfire') {
      const cf = hit.ref;
      unlockCampfire(cf.id);
      const safe = W.overworld.clampPos(cf.wx, cf.wz + 42, player.radius || 10);
      W.lastCampfire = { id: cf.id, name: cf.name, wx: safe.wx, wz: safe.wz };
      player.hp = player.maxHp;
      player.resource = player.maxResource;
      pushWorldFx(ctx, healAoeMod, cf.wx, cf.wz, 0, { reach: 64 });
      ctx?.playSfx?.('campfire', { wx: cf.wx });
      ctx?.playSfx?.('heal', { wx: cf.wx });
      ctx?.showBanner?.(`RESTED AT ${cf.name.toUpperCase()}`, 1500);
      return { handled: true, kind: 'campfire', campfire: cf };
    }

    return { handled: false };
  }

  function markDungeonCleared(dungeonId, ctx) {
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
    updateTormentUnlock(ctx);
    return true;
  }

  W.lastKnownPlayerPos = {
    wx: W.overworld.spawnPoint.wx,
    wz: W.overworld.spawnPoint.wz,
  };

  function spawnDynamicEvent(ctx = null, forcedSpot = null) {
    const force = Boolean(forcedSpot?.force);
    if (W.activeEvent && !W.activeEvent.completed && !force) {
      return W.activeEvent;
    }

    let spot = null;
    if (forcedSpot?.spot) {
      spot = forcedSpot.spot;
    } else if (forcedSpot && Number.isFinite(forcedSpot.wx) && Number.isFinite(forcedSpot.wz)) {
      spot = forcedSpot;
    } else {
      spot = DYNAMIC_EVENT_SPOTS[W.eventSpotIdx % DYNAMIC_EVENT_SPOTS.length];
      W.eventSpotIdx = (W.eventSpotIdx + 1) % DYNAMIC_EVENT_SPOTS.length;
    }

    const safe = W.overworld.clampPos(spot.wx, spot.wz, 18);
    W.eventSeq += 1;
    const title = spot.title || 'World Anomaly';
    W.activeEvent = {
      id: `${spot.id || 'evt'}_${W.eventSeq}`,
      spotId: spot.id || 'evt_custom',
      kind: spot.kind || 'unstable_rift',
      title,
      desc: spot.desc || 'Investigate the sudden disturbance!',
      regionId: spot.regionId || W.overworld.getRegionAt(safe.wx, safe.wz)?.id || 'emerald_crossing',
      wx: safe.wx,
      wz: safe.wz,
      radius: 44,
      triggerRadius: 195,
      timeLeft: spot.duration || DYNAMIC_EVENT_DURATION,
      maxTime: spot.duration || DYNAMIC_EVENT_DURATION,
      spawned: false,
      completed: false,
      chestId: spot.chestId || null,
      _sawMonsters: false,
    };
    W.overworld.activeEvent = W.activeEvent;
    W.eventCooldown = DYNAMIC_EVENT_INTERVAL;

    if (W.activeId === 'overworld') {
      pushWorldFx(ctx, portalMod, safe.wx, safe.wz, 0, {}, 2.2);
      ctx?.playSfx?.('event', { wx: safe.wx });
      ctx?.showBanner?.(`WORLD EVENT: ${W.activeEvent.title.toUpperCase()}`, 2200);
    }
    ctx?.onDynamicEventSpawned?.(W.activeEvent);
    return W.activeEvent;
  }

  function completeDynamicEvent(ctx = null, player = null) {
    if (!W.activeEvent || W.activeEvent.completed) return false;
    W.activeEvent.completed = true;
    const finished = { ...W.activeEvent };
    W.overworld.activeEvent = null;
    W.activeEvent = null;
    W.eventCooldown = DYNAMIC_EVENT_INTERVAL;

    if (W.activeId === 'overworld') {
      pushWorldFx(ctx, healAoeMod, finished.wx, finished.wz, 0, { reach: 64 });
      ctx?.playSfx?.('quest', { wx: finished.wx });
      ctx?.showBanner?.(`${finished.title.toUpperCase()} CLEARED!`, 2000);
    }
    ctx?.onDynamicEventCompleted?.(finished, player);
    return finished;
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
      if (player && player.hp > 0) {
        for (let i = 0; i < W.overworld.campfires.length; i++) {
          const cf = W.overworld.campfires[i];
          if (dist2D(player.wx, player.wz, cf.wx, cf.wz) <= 98) {
            const res = unlockCampfire(cf.id);
            const safe = W.overworld.clampPos(cf.wx, cf.wz + 42, player.radius || 10);
            W.lastCampfire = { id: cf.id, name: cf.name, wx: safe.wx, wz: safe.wz };
            if (res?.wasNew) {
              ctx?.playSfx?.('powerup', { wx: cf.wx });
              ctx?.showBanner?.(`CHECKPOINT UNLOCKED: ${cf.name.toUpperCase()}`, 1700);
            }
          }
        }
      }

      // No player means a paused frame (menu, map, transition, title): event timers wait
      if (player && !W.activeEvent) {
        W.eventCooldown -= dt;
        if (W.eventCooldown <= 0) {
          spawnDynamicEvent(ctx);
        }
      } else if (player && !W.activeEvent.completed) {
        W.activeEvent.timeLeft = Math.max(0, W.activeEvent.timeLeft - dt);

        if (
          player &&
          player.hp > 0 &&
          !W.activeEvent.spawned &&
          dist2D(player.wx, player.wz, W.activeEvent.wx, W.activeEvent.wz) <= (W.activeEvent.triggerRadius || 195)
        ) {
          // the spawner skips events already marked spawned, so it must run first
          ctx?.monsterManager?.spawnDynamicEventEncounters?.(W.activeEvent, ctx, player);
          W.activeEvent.spawned = true;
          ctx?.playSfx?.('bossIntro', { wx: W.activeEvent.wx });
          ctx?.showBanner?.(`${W.activeEvent.title.toUpperCase()} ENGAGED!`, 1800);
        }

        if (W.activeEvent.spawned && Array.isArray(ctx?.monsterManager?.monsters)) {
          let saw = false;
          let alive = 0;
          for (let i = 0; i < ctx.monsterManager.monsters.length; i++) {
            const m = ctx.monsterManager.monsters[i];
            if (!m) continue;
            if (m.eventId === W.activeEvent.id || m.dynamicEventId === W.activeEvent.id) {
              saw = true;
              if (m.hp > 0) alive += 1;
            }
          }
          if (saw) W.activeEvent._sawMonsters = true;
          if (W.activeEvent._sawMonsters && alive === 0) {
            completeDynamicEvent(ctx, player);
          }
        }

        if (W.activeEvent && !W.activeEvent.completed && W.activeEvent.timeLeft <= 0) {
          W.activeEvent.completed = true;
          W.overworld.activeEvent = null;
          W.activeEvent = null;
          W.eventCooldown = DYNAMIC_EVENT_INTERVAL;
        }
      }
    }
  }

  function getMinimapData(player, monsters = []) {
    const region = player ? getRegionAt(player.wx, player.wz) : getRegionAt(W.activeScene.spawnPoint.wx, W.activeScene.spawnPoint.wz);
    const liveMonsters = [];
    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (!m || m.hp <= 0 || m.kind === 'dummy') continue;
      liveMonsters.push({
        wx: m.wx,
        wz: m.wz,
        isBoss: Boolean(m.isBoss),
        kind: m.kind,
      });
    }

    const dungeonList = W.overworld.dungeonEntrances.map((ent) => ({
      id: ent.dungeonId,
      dungeonId: ent.dungeonId,
      name: ent.name,
      biomeLabel: ent.biomeLabel,
      bossName: ent.bossName,
      wx: ent.wx,
      wz: ent.wz,
      cleared: W.clearedDungeons.has(ent.dungeonId),
    }));

    return {
      sceneId: W.activeId,
      isOverworld: W.activeId === 'overworld',
      inDungeon: W.activeId !== 'overworld',
      zoneName: W.activeId === 'overworld' ? (region?.name || 'Bastion Haven') : W.activeScene.name,
      regionId: region?.id || W.activeId,
      worldWidth: W.activeScene.worldWidth,
      worldHeight: W.activeScene.worldHeight,
      cols: W.activeScene.cols,
      rows: W.activeScene.rows,
      colors: W.activeScene.minimapColors,
      minimapColors: W.activeScene.minimapColors,
      player: player
        ? {
            wx: player.wx,
            wz: player.wz,
            hp: player.hp,
            maxHp: player.maxHp,
          }
        : null,
      monsters: liveMonsters,
      campfires: W.overworld.campfires.map((cf) => ({
        id: cf.id,
        name: cf.name,
        regionId: cf.regionId,
        wx: cf.wx,
        wz: cf.wz,
        unlocked: W.unlockedCampfires.has(cf.id),
      })),
      dungeons: dungeonList,
      dungeonEntrances: dungeonList,
      npcs: (W.activeScene.npcs || []).map((n) => ({
        id: n.id,
        role: n.role,
        name: n.name,
        title: n.title,
        wx: n.wx,
        wz: n.wz,
        yaw: n.yaw ?? n.defaultYaw ?? Math.PI * 0.35,
        face: n.face,
        questIcon: n.questIcon,
      })),
      events:
        W.activeId === 'overworld' && W.activeEvent && !W.activeEvent.completed
          ? [
              {
                id: W.activeEvent.id,
                kind: W.activeEvent.kind,
                title: W.activeEvent.title,
                desc: W.activeEvent.desc,
                regionId: W.activeEvent.regionId,
                wx: W.activeEvent.wx,
                wz: W.activeEvent.wz,
                radius: W.activeEvent.radius,
                timeLeft: W.activeEvent.timeLeft,
                maxTime: W.activeEvent.maxTime,
                spawned: W.activeEvent.spawned,
                completed: false,
              },
            ]
          : [],
      activeEvent:
        W.activeId === 'overworld' && W.activeEvent && !W.activeEvent.completed ? { ...W.activeEvent } : null,
      buttons: (W.activeScene.buttons || []).map((b) => ({
        id: b.id,
        color: b.color,
        wx: b.wx,
        wz: b.wz,
        pressed: Boolean(b.pressed),
      })),
      secretUnlocked: Boolean(W.activeScene.puzzleSolved),
      spikesDisabled: Boolean(W.activeScene.spikesDisabled),
      chests: (W.activeScene.chests || [])
        .filter((c) => !c.opened)
        .map((c) => ({ id: c.id, kind: c.kind, secret: Boolean(c.secret), wx: c.wx, wz: c.wz })),
      levers: (W.activeScene.levers || []).map((l) => ({
        id: l.id,
        wx: l.wx,
        wz: l.wz,
        pulled: Boolean(l.pulled),
      })),
      portal: W.activeScene.exitPortal?.active
        ? { wx: W.activeScene.exitPortal.wx, wz: W.activeScene.exitPortal.wz, active: true }
        : null,
      exitPortal: W.activeScene.exitPortal?.active
        ? { wx: W.activeScene.exitPortal.wx, wz: W.activeScene.exitPortal.wz }
        : null,
      regions: W.overworld.regions,
      weather: region?.weather || (W.activeId === 'overworld' ? 'clear' : W.activeScene.weather || 'clear'),
      poisonPools:
        W.activeId === 'overworld' && region?.id === 'toxic_mire'
          ? W.overworld.poisonPools.map((p) => ({ id: p.id, wx: p.wx, wz: p.wz, radius: p.radius, damage: p.damage }))
          : [],
      stash:
        W.activeId === 'overworld' && W.overworld.stashChest
          ? { id: W.overworld.stashChest.id, wx: W.overworld.stashChest.wx, wz: W.overworld.stashChest.wz }
          : null,
      bossShrine:
        W.activeId === 'overworld' && W.overworld.bossShrine
          ? { id: W.overworld.bossShrine.id, wx: W.overworld.bossShrine.wx, wz: W.overworld.bossShrine.wz }
          : null,
      stashes: (W.activeScene.stashes || (W.activeScene.stashChest ? [W.activeScene.stashChest] : [])).map((s) => ({
        id: s.id,
        wx: s.wx,
        wz: s.wz,
      })),
      bossShrines: (W.activeScene.bossShrines || (W.activeScene.bossShrine ? [W.activeScene.bossShrine] : [])).map((s) => ({
        id: s.id,
        wx: s.wx,
        wz: s.wz,
      })),
      tormentLevel: W.tormentLevel,
      unlockedTorment: W.unlockedTorment,
      isBossRush: Boolean(W.activeScene.isBossRush),
      bossRushCleared: W.bossRushCleared,
      dungeonsCleared: Array.from(W.clearedDungeons),
      clearedDungeons: Array.from(W.clearedDungeons),
      clearedCount: W.clearedDungeons.size,
      totalDungeons: TOTAL_DUNGEONS,
      lastCampfire: { ...W.lastCampfire },
    };
  }

  function getWorldMapData(player, monsters = []) {
    const data = getMinimapData(player, monsters);
    return {
      ...data,
      overworldNpcs: W.overworld.npcs.map((n) => ({
        id: n.id,
        role: n.role,
        name: n.name,
        wx: n.wx,
        wz: n.wz,
        yaw: n.yaw ?? n.defaultYaw ?? Math.PI * 0.35,
        face: n.face,
        questIcon: n.questIcon,
      })),
      overworldEvents:
        W.activeEvent && !W.activeEvent.completed
          ? [{ id: W.activeEvent.id, kind: W.activeEvent.kind, title: W.activeEvent.title, wx: W.activeEvent.wx, wz: W.activeEvent.wz, timeLeft: W.activeEvent.timeLeft }]
          : [],
    };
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
