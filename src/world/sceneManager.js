import { createFx, PAL } from '../../vendor/pixelfx/src/core/index.js';
import * as chestOpenMod from '../../vendor/pixelfx/src/fx/pickups/chest-open.js';
import * as darkExplosionMod from '../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import * as healAoeMod from '../../vendor/pixelfx/src/fx/holy/heal-aoe.js';
import * as portalMod from '../../vendor/pixelfx/src/fx/arcane/portal.js';
import { createOverworld } from './overworld.js';
import { DUNGEON_DEFS, createDungeonScene } from './dungeons.js';

const MAIN_DUNGEON_IDS = Object.keys(DUNGEON_DEFS).filter((id) => !DUNGEON_DEFS[id]?.isBossRush);
const TOTAL_DUNGEONS = MAIN_DUNGEON_IDS.length;
const DYNAMIC_EVENT_INTERVAL = 36;
const DYNAMIC_EVENT_DURATION = 75;
const DYNAMIC_EVENT_SPOTS = [
  {
    id: 'evt_emerald_rift',
    kind: 'unstable_rift',
    title: 'Unstable Arcane Rift',
    desc: 'Seal the arcane breach in Emerald Crossing!',
    regionId: 'emerald_crossing',
    wx: 1856,
    wz: 1504,
  },
  {
    id: 'evt_emerald_caravan',
    kind: 'caravan_ambush',
    title: 'Supply Caravan Ambush',
    desc: 'Rescue the trapped convoy east of the river!',
    regionId: 'emerald_crossing',
    wx: 2304,
    wz: 1472,
  },
  {
    id: 'evt_ashen_rift',
    kind: 'unstable_rift',
    title: 'Ashen Shadow Rift',
    desc: 'Close the shadow fissure tearing open Ashen Outpost!',
    regionId: 'ashen_outpost',
    wx: 608,
    wz: 864,
  },
  {
    id: 'evt_frost_caravan',
    kind: 'caravan_ambush',
    title: 'Frostwatch Caravan Ambush',
    desc: 'Shatter the ambush along Frostwatch Ridge!',
    regionId: 'frostwatch_ridge',
    wx: 2336,
    wz: 768,
  },
  {
    id: 'evt_dunes_caravan',
    kind: 'caravan_ambush',
    title: 'Scorched Dunes Caravan Ambush',
    desc: 'Defend the desert spice convoy near the oasis!',
    regionId: 'scorched_dunes',
    wx: 3360,
    wz: 896,
  },
  {
    id: 'evt_mire_rift',
    kind: 'unstable_rift',
    title: 'Toxic Mire Breach',
    desc: 'Purge the festering rift swelling in Toxic Mire!',
    regionId: 'toxic_mire',
    wx: 3360,
    wz: 1888,
  },
];
let fxSeed = 900;
const nextFxSeed = () => (fxSeed = (fxSeed + 17) % 99991);

function pushWorldFx(ctx, mod, wx, wz, wy = 0, opts = {}, maxDuration = 0) {
  const list = ctx?.monsterManager?.worldFx || ctx?.worldFx;
  if (!Array.isArray(list)) return null;
  const fx = createFx(mod, { x: 0, y: 0, seed: nextFxSeed(), ...opts });
  if (maxDuration > 0 && fx) {
    let elapsed = 0;
    const origUpdate = typeof fx.update === 'function' ? fx.update.bind(fx) : null;
    fx.update = (dt) => {
      elapsed += dt;
      origUpdate?.(dt);
    };
    fx.done = () => elapsed >= maxDuration;
  }
  list.push({ wx, wz, wy, fx });
  return fx;
}

function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

const YAW_STEP = (Math.PI * 2) / 24;

function snapYaw(rad) {
  if (!Number.isFinite(rad)) return 0;
  let a = rad % (Math.PI * 2);
  if (a <= -Math.PI) a += Math.PI * 2;
  else if (a > Math.PI) a -= Math.PI * 2;
  let snapped = Math.round(a / YAW_STEP) * YAW_STEP;
  if (snapped <= -Math.PI + 1e-6) snapped = Math.PI;
  else if (snapped > Math.PI) snapped -= Math.PI * 2;
  return snapped;
}

function shortestAngleDiff(target, cur) {
  let d = (target - cur) % (Math.PI * 2);
  if (d <= -Math.PI) d += Math.PI * 2;
  else if (d > Math.PI) d -= Math.PI * 2;
  return d;
}

/**
 * Create the Open World + 3 Instanced Dungeons scene manager.
 */
export function createSceneManager() {
  let overworld = createOverworld();
  const dungeons = new Map();
  let activeScene = overworld;
  let activeId = 'overworld';

  const clearedDungeons = new Set();
  const unlockedCampfires = new Set(['cf_bastion']);
  const openedChests = new Set();
  const pendingDungeonStates = new Map();
  const firstCf = overworld.campfires[0] || { id: 'cf_bastion', name: 'Bastion Haven Hearth', wx: 470, wz: 1530 };
  let lastCampfire = {
    id: firstCf.id,
    name: firstCf.name,
    wx: firstCf.wx,
    wz: firstCf.wz + 42,
  };

  let activeEvent = null;
  let eventCooldown = DYNAMIC_EVENT_INTERVAL;
  let eventSeq = 0;
  let eventSpotIdx = 0;
  let tormentLevel = 0;
  let unlockedTorment = 0;
  let bossRushCleared = false;

  function setUnlockedTorment(lvl) {
    const clamped = Math.max(0, Math.min(3, Math.floor(lvl || 0)));
    unlockedTorment = Math.max(unlockedTorment, clamped);
    if (tormentLevel > unlockedTorment) tormentLevel = unlockedTorment;
    return unlockedTorment;
  }

  function updateTormentUnlock(ctx = null) {
    if (clearedDungeons.size >= TOTAL_DUNGEONS && unlockedTorment < 3) {
      unlockedTorment = 3;
      ctx?.onTormentUnlocked?.(unlockedTorment);
      ctx?.showBanner?.('TORMENT TIERS I-III & BOSS RUSH UNLOCKED!', 2400);
    }
    return unlockedTorment;
  }

  function setTormentLevel(lvl, ctx = null, force = false) {
    const raw = Math.floor(Number(lvl) || 0);
    const maxTier = force ? 3 : unlockedTorment;
    const next = Math.max(0, Math.min(maxTier, raw));
    tormentLevel = next;
    ctx?.onTormentChanged?.(tormentLevel, unlockedTorment);
    return tormentLevel;
  }

  let transition = {
    active: false,
    kind: null,
    targetId: null,
    elapsed: 0,
  };

  function syncSceneChests(scene) {
    if (!scene || !Array.isArray(scene.chests)) return;
    for (const ch of scene.chests) {
      if (!ch) continue;
      if (ch.opened) {
        openedChests.add(ch.id);
      } else if (openedChests.has(ch.id)) {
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
    const saved = pendingDungeonStates.get(dungeonId);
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
      pendingDungeonStates.delete(dungeonId);
    }
    if (clearedDungeons.has(dungeonId) && !scene.exitPortal?.active) {
      scene.activateExitPortal?.(null);
    }
  }

  function getOrCreateDungeon(dungeonId) {
    if (!DUNGEON_DEFS[dungeonId]) {
      throw new Error(`Unknown dungeonId: "${dungeonId}"`);
    }
    let scene = dungeons.get(dungeonId);
    if (!scene) {
      scene = createDungeonScene(dungeonId);
      dungeons.set(dungeonId, scene);
      applyPendingDungeonState(dungeonId, scene);
    }
    return scene;
  }

  function findEntranceForDungeon(dungeonId) {
    if (dungeonId === 'boss_rush' && overworld.bossShrine) {
      return overworld.bossShrine;
    }
    return (
      overworld.dungeonEntrances.find((e) => e.dungeonId === dungeonId) ||
      overworld.dungeonEntrances[0] || { wx: overworld.spawnPoint.wx, wz: overworld.spawnPoint.wz }
    );
  }

  function unlockCampfire(campfireId) {
    const cf = overworld.campfires.find((c) => c.id === campfireId);
    if (!cf) return null;
    const wasNew = !unlockedCampfires.has(cf.id);
    unlockedCampfires.add(cf.id);
    cf.unlocked = true;
    return { campfire: cf, wasNew };
  }

  function getActiveCampfireAt(wx, wz) {
    if (activeId !== 'overworld') return null;
    for (let i = 0; i < overworld.campfires.length; i++) {
      const cf = overworld.campfires[i];
      if (dist2D(wx, wz, cf.wx, cf.wz) <= (cf.healRadius || 80)) {
        return cf;
      }
    }
    return null;
  }

  function getRegionAt(wx, wz) {
    if (activeId !== 'overworld') {
      return {
        id: activeScene.id,
        name: activeScene.name,
        subtitle: activeScene.subtitle,
        x0: 0,
        z0: 0,
        x1: activeScene.worldWidth,
        z1: activeScene.worldHeight,
        color: activeScene.isBossRush ? '#ff9f40' : '#b57aff',
        isDungeon: true,
        isBossRush: Boolean(activeScene.isBossRush),
        weather: activeScene.weather || 'clear',
        materialId: activeScene.materialId || null,
        poisonPools: [],
      };
    }
    const reg = overworld.getRegionAt(wx, wz);
    return {
      ...reg,
      poisonPools: reg?.id === 'toxic_mire' ? overworld.poisonPools : [],
    };
  }

  function getNearbyInteractable(wx, wz) {
    if (!activeScene) return null;

    let best = null;
    let bestScore = Infinity;
    const consider = (kind, label, shortLabel, ix, iz, maxDist, priority, ref, extra = null) => {
      const d = dist2D(wx, wz, ix, iz);
      if (d > maxDist) return;
      const score = priority * 100 + d;
      if (score < bestScore) {
        bestScore = score;
        best = {
          kind,
          label,
          shortLabel,
          promptKey: 'E',
          interactRadius: 24,
          wx: ix,
          wz: iz,
          dist: d,
          ref,
          ...(extra || {}),
        };
      }
    };

    if (activeScene.exitPortal?.active) {
      const ep = activeScene.exitPortal;
      consider('exit', '[E] Return to Overworld', 'Return to Overworld', ep.wx, ep.wz, (ep.radius || 34) + 18, 0, ep);
    }

    if (Array.isArray(activeScene.dungeonEntrances)) {
      for (const ent of activeScene.dungeonEntrances) {
        consider(
          'dungeon',
          `[E] Enter ${ent.name}`,
          `Enter ${ent.name}`,
          ent.wx,
          ent.wz,
          (ent.radius || 34) + 20,
          1,
          ent
        );
      }
    }

    const shrines = Array.isArray(activeScene.bossShrines)
      ? activeScene.bossShrines
      : activeScene.bossShrine
        ? [activeScene.bossShrine]
        : [];
    for (const sh of shrines) {
      consider(
        'boss_shrine',
        '[E] Enter Boss Rush',
        'Enter Boss Rush',
        sh.wx,
        sh.wz,
        (sh.radius || 26) + 22,
        1,
        sh,
        { shrineId: sh.id }
      );
    }

    const stashes = Array.isArray(activeScene.stashes)
      ? activeScene.stashes
      : activeScene.stashChest
        ? [activeScene.stashChest]
        : [];
    for (const st of stashes) {
      consider(
        'stash',
        '[E] Open Account Stash',
        'Open Account Stash',
        st.wx,
        st.wz,
        (st.radius || 15) + 38,
        3, // below NPCs: the stash sits next to the blacksmith and must not steal his prompt
        st,
        { stashId: st.id }
      );
    }

    if (Array.isArray(activeScene.npcs)) {
      for (const npc of activeScene.npcs) {
        consider(
          'npc',
          `[E] Talk to ${npc.name}`,
          `Talk to ${npc.name}`,
          npc.wx,
          npc.wz,
          npc.interactRadius ?? (npc.radius || 32) + 22,
          2,
          npc,
          { npcId: npc.id, role: npc.role }
        );
      }
    }

    if (Array.isArray(activeScene.levers)) {
      for (const lv of activeScene.levers) {
        if (lv.pulled) continue;
        consider('lever', '[E] Pull Gate Lever', 'Pull Gate Lever', lv.wx, lv.wz, 54, 2, lv);
      }
    }

    if (Array.isArray(activeScene.chests)) {
      for (const ch of activeScene.chests) {
        if (ch.opened) continue;
        const text = ch.kind === 'mimic' ? 'Open Treasure Chest' : 'Open Treasure Chest';
        consider('chest', `[E] ${text}`, text, ch.wx, ch.wz, 54, 3, ch);
      }
    }

    if (Array.isArray(activeScene.campfires)) {
      for (const cf of activeScene.campfires) {
        consider(
          'campfire',
          `[E] Rest at ${cf.name}`,
          `Rest at ${cf.name}`,
          cf.wx,
          cf.wz,
          (cf.radius || 46) + 18,
          4,
          cf
        );
      }
    }

    return best;
  }

  function triggerMimicChest(chest, player, ctx) {
    if (!chest || chest.opened) return false;
    chest.opened = true;
    chest.triggered = true;
    chest.frameIdx = 2;
    openedChests.add(chest.id);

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
    openedChests.add(chest.id);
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
    dungeons.set('boss_rush', scene);
    scene.ensureBgBuffer();

    activeId = 'boss_rush';
    activeScene = scene;

    ctx?.camera?.setWorldSize?.(scene.worldWidth, scene.worldHeight, scene.zScale ?? 1.0, 0);

    if (player) {
      const safe = scene.clampPos(scene.spawnPoint.wx, scene.spawnPoint.wz, player.radius || 10);
      lastKnownPlayerPos = { wx: safe.wx, wz: safe.wz };
      player.wx = safe.wx;
      player.wz = safe.wz;
      player.vx = 0;
      player.vz = 0;
      player.wy = 0;
      player.action = null;
    } else {
      lastKnownPlayerPos = { wx: scene.spawnPoint.wx, wz: scene.spawnPoint.wz };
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

    activeId = scene.id;
    activeScene = scene;

    ctx?.camera?.setWorldSize?.(scene.worldWidth, scene.worldHeight, scene.zScale ?? 1.0, 0);

    if (player) {
      const safe = scene.clampPos(scene.spawnPoint.wx, scene.spawnPoint.wz, player.radius || 10);
      lastKnownPlayerPos = { wx: safe.wx, wz: safe.wz };
      player.wx = safe.wx;
      player.wz = safe.wz;
      player.vx = 0;
      player.vz = 0;
      player.wy = 0;
      player.action = null;
    } else {
      lastKnownPlayerPos = { wx: scene.spawnPoint.wx, wz: scene.spawnPoint.wz };
    }

    ctx?.monsterManager?.syncWithScene?.(scene, ctx, player);
    ctx?.camera?.follow?.(player?.wx ?? scene.spawnPoint.wx, player?.wz ?? scene.spawnPoint.wz);
    ctx?.showBanner?.(scene.name.toUpperCase(), 1800);

    return { scene, dungeonId: scene.id };
  }

  function exitDungeon(player, ctx) {
    const prevDungeonId = activeId;
    overworld.ensureBgBuffer();

    activeId = 'overworld';
    activeScene = overworld;

    ctx?.camera?.setWorldSize?.(overworld.worldWidth, overworld.worldHeight, overworld.zScale ?? 1.0, 0);

    const ent = findEntranceForDungeon(prevDungeonId);
    const safeOut = overworld.clampPos(ent.wx, ent.wz + 48, player?.radius || 10);
    lastKnownPlayerPos = { wx: safeOut.wx, wz: safeOut.wz };

    if (player) {
      player.wx = safeOut.wx;
      player.wz = safeOut.wz;
      player.vx = 0;
      player.vz = 0;
      player.wy = 0;
      player.action = null;
    }

    ctx?.monsterManager?.syncWithScene?.(overworld, ctx, player);
    ctx?.camera?.follow?.(player?.wx ?? overworld.spawnPoint.wx, player?.wz ?? overworld.spawnPoint.wz);

    const region = player ? overworld.getRegionAt(player.wx, player.wz) : overworld.regions[0];
    ctx?.showBanner?.((region?.name || 'OVERWORLD').toUpperCase(), 1500);

    return { scene: overworld, exitedDungeonId: prevDungeonId };
  }

  function fastTravel(campfireOrId, player, ctx) {
    const campfireId = typeof campfireOrId === 'string' ? campfireOrId : campfireOrId?.id;
    if (!campfireId || !unlockedCampfires.has(campfireId)) return false;
    const cf = overworld.campfires.find((c) => c.id === campfireId);
    if (!cf) return false;

    const switchedScene = activeId !== 'overworld';
    if (switchedScene) {
      overworld.ensureBgBuffer();
      activeId = 'overworld';
      activeScene = overworld;
      ctx?.camera?.setWorldSize?.(overworld.worldWidth, overworld.worldHeight, overworld.zScale ?? 1.0, 0);
    }

    const safe = overworld.clampPos(cf.wx, cf.wz + 42, player?.radius || 10);
    lastCampfire = { id: cf.id, name: cf.name, wx: safe.wx, wz: safe.wz };
    lastKnownPlayerPos = { wx: safe.wx, wz: safe.wz };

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
      ctx?.monsterManager?.syncWithScene?.(overworld, ctx, player);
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
        ctx.requestExitDungeon(activeId, hit.ref);
        return { handled: true, kind: 'exit', deferred: true, dungeonId: activeId };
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
      const opened = Boolean(activeScene.openGate?.(ctx));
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
      const safe = overworld.clampPos(cf.wx, cf.wz + 42, player.radius || 10);
      lastCampfire = { id: cf.id, name: cf.name, wx: safe.wx, wz: safe.wz };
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
    const id = dungeonId || activeId;
    const def = DUNGEON_DEFS[id];
    if (!def) return false;
    const scene = dungeons.get(id);
    if (def.isBossRush) {
      bossRushCleared = true;
      if (scene) {
        scene.activateExitPortal(ctx);
      }
      return true;
    }
    clearedDungeons.add(id);
    if (scene) {
      scene.activateExitPortal(ctx);
    }
    updateTormentUnlock(ctx);
    return true;
  }

  let lastKnownPlayerPos = {
    wx: overworld.spawnPoint.wx,
    wz: overworld.spawnPoint.wz,
  };

  function spawnDynamicEvent(ctx = null, forcedSpot = null) {
    const force = Boolean(forcedSpot?.force);
    if (activeEvent && !activeEvent.completed && !force) {
      return activeEvent;
    }

    let spot = null;
    if (forcedSpot?.spot) {
      spot = forcedSpot.spot;
    } else if (forcedSpot && Number.isFinite(forcedSpot.wx) && Number.isFinite(forcedSpot.wz)) {
      spot = forcedSpot;
    } else {
      spot = DYNAMIC_EVENT_SPOTS[eventSpotIdx % DYNAMIC_EVENT_SPOTS.length];
      eventSpotIdx = (eventSpotIdx + 1) % DYNAMIC_EVENT_SPOTS.length;
    }

    const safe = overworld.clampPos(spot.wx, spot.wz, 18);
    eventSeq += 1;
    const title = spot.title || 'World Anomaly';
    activeEvent = {
      id: `${spot.id || 'evt'}_${eventSeq}`,
      spotId: spot.id || 'evt_custom',
      kind: spot.kind || 'unstable_rift',
      title,
      desc: spot.desc || 'Investigate the sudden disturbance!',
      regionId: spot.regionId || overworld.getRegionAt(safe.wx, safe.wz)?.id || 'emerald_crossing',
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
    overworld.activeEvent = activeEvent;
    eventCooldown = DYNAMIC_EVENT_INTERVAL;

    if (activeId === 'overworld') {
      pushWorldFx(ctx, portalMod, safe.wx, safe.wz, 0, {}, 2.2);
      ctx?.playSfx?.('event', { wx: safe.wx });
      ctx?.showBanner?.(`WORLD EVENT: ${activeEvent.title.toUpperCase()}`, 2200);
    }
    ctx?.onDynamicEventSpawned?.(activeEvent);
    return activeEvent;
  }

  function completeDynamicEvent(ctx = null, player = null) {
    if (!activeEvent || activeEvent.completed) return false;
    activeEvent.completed = true;
    const finished = { ...activeEvent };
    overworld.activeEvent = null;
    activeEvent = null;
    eventCooldown = DYNAMIC_EVENT_INTERVAL;

    if (activeId === 'overworld') {
      pushWorldFx(ctx, healAoeMod, finished.wx, finished.wz, 0, { reach: 64 });
      ctx?.playSfx?.('quest', { wx: finished.wx });
      ctx?.showBanner?.(`${finished.title.toUpperCase()} CLEARED!`, 2000);
    }
    ctx?.onDynamicEventCompleted?.(finished, player);
    return finished;
  }

  function update(dt, player, ctx) {
    activeScene.ensureBgBuffer?.();
    activeScene.update?.(dt);

    if (Array.isArray(activeScene.npcs) && activeScene.npcs.length > 0) {
      const zScale = activeScene.zScale ?? 1.0;
      const maxTurnStep = Math.max(0.001, (dt || 0.016) * 10);
      for (let i = 0; i < activeScene.npcs.length; i++) {
        const npc = activeScene.npcs[i];
        const restYaw = snapYaw(npc.defaultYaw ?? Math.PI * 0.35);
        if (typeof npc._yawSmooth !== 'number' || !Number.isFinite(npc._yawSmooth)) {
          npc._yawSmooth = snapYaw(npc.yaw ?? restYaw);
        }
        const nearPlayer = player && (player.hp === undefined || player.hp > 0) && dist2D(player.wx, player.wz, npc.wx, npc.wz) <= 125;
        const targetYaw = nearPlayer
          ? Math.atan2((player.wz - npc.wz) * zScale, player.wx - npc.wx)
          : restYaw;
        const diff = shortestAngleDiff(targetYaw, npc._yawSmooth);
        if (Math.abs(diff) <= maxTurnStep) {
          npc._yawSmooth = targetYaw;
        } else {
          npc._yawSmooth += Math.sign(diff) * maxTurnStep;
        }
        npc.yaw = snapYaw(npc._yawSmooth);
        npc.face = Math.cos(npc.yaw) >= -0.05 ? 1 : -1;
        if (npc.pose) {
          npc.pose.yaw = npc.yaw;
          npc.pose.face = 1;
        }
      }
    }

    if (player && Number.isFinite(player.wx) && Number.isFinite(player.wz)) {
      lastKnownPlayerPos = { wx: player.wx, wz: player.wz };
    }

    if (activeId !== 'overworld' && player && player.hp > 0) {
      activeScene.checkPuzzleButtons?.(player, ctx);
    }

    if (activeId === 'overworld') {
      if (player && player.hp > 0) {
        for (let i = 0; i < overworld.campfires.length; i++) {
          const cf = overworld.campfires[i];
          if (dist2D(player.wx, player.wz, cf.wx, cf.wz) <= 98) {
            const res = unlockCampfire(cf.id);
            const safe = overworld.clampPos(cf.wx, cf.wz + 42, player.radius || 10);
            lastCampfire = { id: cf.id, name: cf.name, wx: safe.wx, wz: safe.wz };
            if (res?.wasNew) {
              ctx?.playSfx?.('powerup', { wx: cf.wx });
              ctx?.showBanner?.(`CHECKPOINT UNLOCKED: ${cf.name.toUpperCase()}`, 1700);
            }
          }
        }
      }

      // No player means a paused frame (menu, map, transition, title): event timers wait
      if (player && !activeEvent) {
        eventCooldown -= dt;
        if (eventCooldown <= 0) {
          spawnDynamicEvent(ctx);
        }
      } else if (player && !activeEvent.completed) {
        activeEvent.timeLeft = Math.max(0, activeEvent.timeLeft - dt);

        if (
          player &&
          player.hp > 0 &&
          !activeEvent.spawned &&
          dist2D(player.wx, player.wz, activeEvent.wx, activeEvent.wz) <= (activeEvent.triggerRadius || 195)
        ) {
          // the spawner skips events already marked spawned, so it must run first
          ctx?.monsterManager?.spawnDynamicEventEncounters?.(activeEvent, ctx, player);
          activeEvent.spawned = true;
          ctx?.playSfx?.('bossIntro', { wx: activeEvent.wx });
          ctx?.showBanner?.(`${activeEvent.title.toUpperCase()} ENGAGED!`, 1800);
        }

        if (activeEvent.spawned && Array.isArray(ctx?.monsterManager?.monsters)) {
          let saw = false;
          let alive = 0;
          for (let i = 0; i < ctx.monsterManager.monsters.length; i++) {
            const m = ctx.monsterManager.monsters[i];
            if (!m) continue;
            if (m.eventId === activeEvent.id || m.dynamicEventId === activeEvent.id) {
              saw = true;
              if (m.hp > 0) alive += 1;
            }
          }
          if (saw) activeEvent._sawMonsters = true;
          if (activeEvent._sawMonsters && alive === 0) {
            completeDynamicEvent(ctx, player);
          }
        }

        if (activeEvent && !activeEvent.completed && activeEvent.timeLeft <= 0) {
          activeEvent.completed = true;
          overworld.activeEvent = null;
          activeEvent = null;
          eventCooldown = DYNAMIC_EVENT_INTERVAL;
        }
      }
    }
  }

  function getMinimapData(player, monsters = []) {
    const region = player ? getRegionAt(player.wx, player.wz) : getRegionAt(activeScene.spawnPoint.wx, activeScene.spawnPoint.wz);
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

    const dungeonList = overworld.dungeonEntrances.map((ent) => ({
      id: ent.dungeonId,
      dungeonId: ent.dungeonId,
      name: ent.name,
      biomeLabel: ent.biomeLabel,
      bossName: ent.bossName,
      wx: ent.wx,
      wz: ent.wz,
      cleared: clearedDungeons.has(ent.dungeonId),
    }));

    return {
      sceneId: activeId,
      isOverworld: activeId === 'overworld',
      inDungeon: activeId !== 'overworld',
      zoneName: activeId === 'overworld' ? (region?.name || 'Bastion Haven') : activeScene.name,
      regionId: region?.id || activeId,
      worldWidth: activeScene.worldWidth,
      worldHeight: activeScene.worldHeight,
      cols: activeScene.cols,
      rows: activeScene.rows,
      colors: activeScene.minimapColors,
      minimapColors: activeScene.minimapColors,
      player: player
        ? {
            wx: player.wx,
            wz: player.wz,
            hp: player.hp,
            maxHp: player.maxHp,
          }
        : null,
      monsters: liveMonsters,
      campfires: overworld.campfires.map((cf) => ({
        id: cf.id,
        name: cf.name,
        regionId: cf.regionId,
        wx: cf.wx,
        wz: cf.wz,
        unlocked: unlockedCampfires.has(cf.id),
      })),
      dungeons: dungeonList,
      dungeonEntrances: dungeonList,
      npcs: (activeScene.npcs || []).map((n) => ({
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
        activeId === 'overworld' && activeEvent && !activeEvent.completed
          ? [
              {
                id: activeEvent.id,
                kind: activeEvent.kind,
                title: activeEvent.title,
                desc: activeEvent.desc,
                regionId: activeEvent.regionId,
                wx: activeEvent.wx,
                wz: activeEvent.wz,
                radius: activeEvent.radius,
                timeLeft: activeEvent.timeLeft,
                maxTime: activeEvent.maxTime,
                spawned: activeEvent.spawned,
                completed: false,
              },
            ]
          : [],
      activeEvent:
        activeId === 'overworld' && activeEvent && !activeEvent.completed ? { ...activeEvent } : null,
      buttons: (activeScene.buttons || []).map((b) => ({
        id: b.id,
        color: b.color,
        wx: b.wx,
        wz: b.wz,
        pressed: Boolean(b.pressed),
      })),
      secretUnlocked: Boolean(activeScene.puzzleSolved),
      spikesDisabled: Boolean(activeScene.spikesDisabled),
      chests: (activeScene.chests || [])
        .filter((c) => !c.opened)
        .map((c) => ({ id: c.id, kind: c.kind, secret: Boolean(c.secret), wx: c.wx, wz: c.wz })),
      levers: (activeScene.levers || []).map((l) => ({
        id: l.id,
        wx: l.wx,
        wz: l.wz,
        pulled: Boolean(l.pulled),
      })),
      portal: activeScene.exitPortal?.active
        ? { wx: activeScene.exitPortal.wx, wz: activeScene.exitPortal.wz, active: true }
        : null,
      exitPortal: activeScene.exitPortal?.active
        ? { wx: activeScene.exitPortal.wx, wz: activeScene.exitPortal.wz }
        : null,
      regions: overworld.regions,
      weather: region?.weather || (activeId === 'overworld' ? 'clear' : activeScene.weather || 'clear'),
      poisonPools:
        activeId === 'overworld' && region?.id === 'toxic_mire'
          ? overworld.poisonPools.map((p) => ({ id: p.id, wx: p.wx, wz: p.wz, radius: p.radius, damage: p.damage }))
          : [],
      stash:
        activeId === 'overworld' && overworld.stashChest
          ? { id: overworld.stashChest.id, wx: overworld.stashChest.wx, wz: overworld.stashChest.wz }
          : null,
      bossShrine:
        activeId === 'overworld' && overworld.bossShrine
          ? { id: overworld.bossShrine.id, wx: overworld.bossShrine.wx, wz: overworld.bossShrine.wz }
          : null,
      stashes: (activeScene.stashes || (activeScene.stashChest ? [activeScene.stashChest] : [])).map((s) => ({
        id: s.id,
        wx: s.wx,
        wz: s.wz,
      })),
      bossShrines: (activeScene.bossShrines || (activeScene.bossShrine ? [activeScene.bossShrine] : [])).map((s) => ({
        id: s.id,
        wx: s.wx,
        wz: s.wz,
      })),
      tormentLevel,
      unlockedTorment,
      isBossRush: Boolean(activeScene.isBossRush),
      bossRushCleared,
      dungeonsCleared: Array.from(clearedDungeons),
      clearedDungeons: Array.from(clearedDungeons),
      clearedCount: clearedDungeons.size,
      totalDungeons: TOTAL_DUNGEONS,
      lastCampfire: { ...lastCampfire },
    };
  }

  function getWorldMapData(player, monsters = []) {
    const data = getMinimapData(player, monsters);
    return {
      ...data,
      overworldNpcs: overworld.npcs.map((n) => ({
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
        activeEvent && !activeEvent.completed
          ? [{ id: activeEvent.id, kind: activeEvent.kind, title: activeEvent.title, wx: activeEvent.wx, wz: activeEvent.wz, timeLeft: activeEvent.timeLeft }]
          : [],
    };
  }

  function exportWorldState(player = null) {
    syncSceneChests(overworld);
    const dungeonStates = {};
    for (const [dId, dScene] of dungeons.entries()) {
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
    for (const [dId, saved] of pendingDungeonStates.entries()) {
      if (!dungeonStates[dId]) {
        dungeonStates[dId] = { ...saved };
      }
    }

    const px = player && Number.isFinite(player.wx) ? player.wx : lastKnownPlayerPos.wx;
    const pz = player && Number.isFinite(player.wz) ? player.wz : lastKnownPlayerPos.wz;

    return {
      activeId,
      clearedDungeons: Array.from(clearedDungeons),
      unlockedCampfires: Array.from(unlockedCampfires),
      openedChests: Array.from(openedChests),
      dungeonStates,
      tormentLevel,
      unlockedTorment,
      bossRushCleared,
      lastCampfire: { ...lastCampfire },
      playerPos: { wx: px, wz: pz },
    };
  }

  function restoreWorldState(saved, ctx = null, player = null) {
    if (!saved || typeof saved !== 'object') return false;

    overworld = createOverworld();
    dungeons.clear();
    clearedDungeons.clear();
    unlockedCampfires.clear();
    unlockedCampfires.add('cf_bastion');
    openedChests.clear();
    pendingDungeonStates.clear();
    activeEvent = null;
    overworld.activeEvent = null;
    eventCooldown = DYNAMIC_EVENT_INTERVAL;
    tormentLevel = 0;
    unlockedTorment = 0;
    bossRushCleared = Boolean(saved.bossRushCleared);
    transition = { active: false, kind: null, targetId: null, elapsed: 0 };

    if (Array.isArray(saved.clearedDungeons)) {
      for (const dId of saved.clearedDungeons) {
        if (DUNGEON_DEFS[dId] && !DUNGEON_DEFS[dId].isBossRush) clearedDungeons.add(dId);
      }
    }

    if (Number.isFinite(saved.unlockedTorment)) {
      setUnlockedTorment(saved.unlockedTorment);
    }
    if (clearedDungeons.size >= TOTAL_DUNGEONS) {
      unlockedTorment = 3;
    }
    if (Number.isFinite(saved.tormentLevel)) {
      tormentLevel = Math.max(0, Math.min(unlockedTorment, Math.floor(saved.tormentLevel)));
    }

    if (Array.isArray(saved.unlockedCampfires)) {
      for (const cfId of saved.unlockedCampfires) {
        unlockCampfire(cfId);
      }
    }

    const cfFallback = overworld.campfires[0];
    if (saved.lastCampfire && Number.isFinite(saved.lastCampfire.wx) && Number.isFinite(saved.lastCampfire.wz)) {
      const safeCf = overworld.clampPos(saved.lastCampfire.wx, saved.lastCampfire.wz, 10);
      lastCampfire = {
        id: saved.lastCampfire.id || cfFallback.id,
        name: saved.lastCampfire.name || cfFallback.name,
        wx: safeCf.wx,
        wz: safeCf.wz,
      };
    } else {
      lastCampfire = {
        id: cfFallback.id,
        name: cfFallback.name,
        wx: cfFallback.wx,
        wz: cfFallback.wz + 42,
      };
    }

    if (Array.isArray(saved.openedChests)) {
      for (const cId of saved.openedChests) {
        if (typeof cId === 'string' && cId) openedChests.add(cId);
      }
    }
    syncSceneChests(overworld);

    if (saved.dungeonStates && typeof saved.dungeonStates === 'object') {
      for (const [dId, st] of Object.entries(saved.dungeonStates)) {
        if (DUNGEON_DEFS[dId] && !DUNGEON_DEFS[dId].isBossRush && st && typeof st === 'object') {
          pendingDungeonStates.set(dId, { ...st });
        }
      }
    }

    const targetId =
      saved.activeId && saved.activeId !== 'overworld' && DUNGEON_DEFS[saved.activeId] && !DUNGEON_DEFS[saved.activeId].isBossRush
        ? saved.activeId
        : 'overworld';

    if (targetId === 'overworld') {
      activeScene = overworld;
      activeId = 'overworld';
    } else {
      activeScene = getOrCreateDungeon(targetId);
      activeId = targetId;
    }
    activeScene.ensureBgBuffer?.();

    ctx?.camera?.setWorldSize?.(activeScene.worldWidth, activeScene.worldHeight, activeScene.zScale ?? 1.0, 0);

    const fallbackPos =
      saved.activeId === 'boss_rush' && overworld.bossShrine
        ? { wx: overworld.bossShrine.wx, wz: overworld.bossShrine.wz + 48 }
        : activeId === 'overworld'
          ? lastCampfire
          : activeScene.spawnPoint;
    const targetPos =
      saved.activeId !== 'boss_rush' && saved.playerPos && Number.isFinite(saved.playerPos.wx) && Number.isFinite(saved.playerPos.wz)
        ? saved.playerPos
        : fallbackPos;
    const safePos = activeScene.clampPos(targetPos.wx, targetPos.wz, player?.radius || 10);
    lastKnownPlayerPos = { wx: safePos.wx, wz: safePos.wz };

    if (player) {
      player.wx = safePos.wx;
      player.wz = safePos.wz;
      player.vx = 0;
      player.vz = 0;
      player.wy = 0;
      player.action = null;
    }

    ctx?.monsterManager?.syncWithScene?.(activeScene, ctx, player);
    ctx?.camera?.snap?.(safePos.wx, safePos.wz);
    return true;
  }

  function reset(ctx, player, opts = {}) {
    overworld = createOverworld();
    dungeons.clear();
    clearedDungeons.clear();
    unlockedCampfires.clear();
    unlockedCampfires.add('cf_bastion');
    openedChests.clear();
    pendingDungeonStates.clear();
    activeEvent = null;
    overworld.activeEvent = null;
    eventCooldown = DYNAMIC_EVENT_INTERVAL;
    if (Number.isFinite(opts?.unlockedTorment)) {
      unlockedTorment = Math.max(0, Math.min(3, Math.floor(opts.unlockedTorment)));
    }
    if (Number.isFinite(opts?.tormentLevel)) {
      tormentLevel = Math.max(0, Math.min(unlockedTorment, Math.floor(opts.tormentLevel)));
    } else {
      tormentLevel = Math.min(tormentLevel, unlockedTorment);
    }
    bossRushCleared = false;
    const cf0 = overworld.campfires[0];
    lastCampfire = {
      id: cf0.id,
      name: cf0.name,
      wx: cf0.wx,
      wz: cf0.wz + 42,
    };
    activeScene = overworld;
    activeId = 'overworld';
    transition = { active: false, kind: null, targetId: null, elapsed: 0 };

    ctx?.camera?.setWorldSize?.(overworld.worldWidth, overworld.worldHeight, overworld.zScale ?? 1.0, 0);
    if (player) {
      const safe = overworld.clampPos(overworld.spawnPoint.wx, overworld.spawnPoint.wz, player.radius || 10);
      lastKnownPlayerPos = { wx: safe.wx, wz: safe.wz };
      player.wx = safe.wx;
      player.wz = safe.wz;
      player.vx = 0;
      player.vz = 0;
      player.wy = 0;
      player.action = null;
    } else {
      lastKnownPlayerPos = { wx: overworld.spawnPoint.wx, wz: overworld.spawnPoint.wz };
    }
    ctx?.monsterManager?.syncWithScene?.(overworld, ctx, player);
    return overworld;
  }

  return {
    get overworld() {
      return overworld;
    },
    get activeScene() {
      return activeScene;
    },
    get activeId() {
      return activeId;
    },
    get isOverworld() {
      return activeId === 'overworld';
    },
    get isBossRush() {
      return activeId === 'boss_rush' || Boolean(activeScene?.isBossRush);
    },
    get clearedDungeons() {
      return clearedDungeons;
    },
    get unlockedCampfires() {
      return unlockedCampfires;
    },
    get lastCampfire() {
      return lastCampfire;
    },
    get activeEvent() {
      return activeEvent;
    },
    get tormentLevel() {
      return tormentLevel;
    },
    set tormentLevel(v) {
      setTormentLevel(v);
    },
    get unlockedTorment() {
      return unlockedTorment;
    },
    get bossRushCleared() {
      return bossRushCleared;
    },
    setTormentLevel,
    setUnlockedTorment,
    get transition() {
      return transition;
    },
    set transition(next) {
      transition = next || { active: false, kind: null, targetId: null, elapsed: 0 };
    },
    getActiveScene() {
      activeScene.ensureBgBuffer?.();
      return activeScene;
    },
    renderTerrainToSlice(bgSlice, camX, camY, frameW, frameH) {
      activeScene.fillBackground(bgSlice, camX, camY, frameW, frameH);
    },
    clampPos(wx, wz, radius = 10) {
      return activeScene.clampPos(wx, wz, radius);
    },
    isWallBlocked(wx, wz, radius = 4) {
      return activeScene.isWallBlocked(wx, wz, radius);
    },
    isWalkBlocked(wx, wz, radius = 4) {
      return activeScene.isWalkBlocked(wx, wz, radius);
    },
    getRegionAt,
    getZoneName(wx, wz) {
      return activeId === 'overworld' ? getRegionAt(wx, wz).name : activeScene.name;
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
