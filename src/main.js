import { createHUD } from './ui/hud.js';
import { isConfirmDialogOpen } from './ui/confirm-dialog.js';
import { padNavigate } from './ui/pad-nav.js';
import { loadAllAssets } from './engine/assets.js';
import { createCamera } from './engine/camera.js';
import { createRenderer } from './engine/renderer.js';
import { HEROES, createPlayer, getHeroVisualStyle } from './game/heroes.js';
import { createMonsterManager } from './game/monsters.js';
import { createInput } from './game/input.js';
import { createGamepadController } from './game/gamepad.js';
import { createAudio } from './game/audio.js';
import { recomputePlayerMods, ownsMasteryTier } from './game/upgrades.js';
import {
  loadRecords,
  saveRunProgress,
  loadMouseBinds,
  saveMouseBinds,
  loadGamepadBinds,
  saveGamepadBinds,
  saveCampaignRun,
  loadCampaignRun,
  clearCampaignRun,
  loadAccountStash,
  saveAccountStash,
  loadHeroVisualStyles,
  saveHeroVisualStyle,
} from './game/storage.js';
import {
  getBlacksmithOffers,
  getAlchemistOffers,
  getQuestSnapshot,
  applyBlacksmithUpgrade,
  buyAlchemistOffer,
  acceptQuest,
  claimQuest,
  giveItemToPlayer,
  enchantItem,
  fuseBackpackItems,
  stashStoreItem,
  stashTakeItem,
  MAX_STASH_SIZE,
  MAX_BACKPACK_SIZE,
} from './game/inventory.js';
import { createSceneManager } from './world/sceneManager.js';
import { reportError, runPhase } from './app/frame-guard.js';
import { isPlayerInCombat } from './app/combat-state.js';
import { createFx, PAL } from '../vendor/pixelfx/src/core/index.js';
import * as diamondWipeMod from '../vendor/pixelfx/src/fx/transitions/diamond-wipe.js';
import * as burnAwayMod from '../vendor/pixelfx/src/fx/transitions/burn-away.js';

const IDLE_INPUT = {
  getMoveVector: () => ({ moveX: 0, moveZ: 0 }),
  consumeActions: () => [],
  isDefendHeld: () => false,
  isAimActive: () => false,
  getAimWorld: () => null,
};

async function boot() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;
  const stageEl = document.getElementById('viewport-stage') || canvas.parentElement || document.body;

  try {
    await loadAllAssets();
  } catch (err) {
    console.warn('Asset preload warning:', err);
  }

  const sceneManager = createSceneManager();
  const initialScene = sceneManager.overworld;
  initialScene.ensureBgBuffer?.();

  const camera = createCamera(
    initialScene.worldWidth,
    800,
    initialScene.worldHeight,
    450
  );
  const renderer = createRenderer(canvas);
  const audio = createAudio({
    getPanCenter: () => camera.x + camera.frameW * 0.5,
    halfSpan: () => camera.frameW * 0.5,
  });

  let mouseBinds = loadMouseBinds();
  let gamepadBinds = loadGamepadBinds();
  const gamepad = createGamepadController(gamepadBinds);
  const input = createInput(canvas, camera, mouseBinds, { gamepad });
  const monsterManager = createMonsterManager();

  let heroVisualStyles = loadHeroVisualStyles();
  let player = createPlayer('knight', {
    wx: initialScene.spawnPoint.wx,
    wz: initialScene.spawnPoint.wz,
    visualStyle: heroVisualStyles.knight || getHeroVisualStyle('knight'),
  });

  let mode = 'title'; // 'title' | 'select' | 'playing' | 'menu' | 'mouse' | 'map' | 'inventory' | 'npc' | 'stash'
  let modeBeforeMenu = 'playing';
  let modeBeforeMouse = 'playing';
  let modeBeforeMap = 'playing';
  let modeBeforeInventory = 'playing';
  let modeBeforeNpc = 'playing';
  let modeBeforeStash = 'playing';
  let activeNpc = null;
  let hasEnteredArena = false;
  let dayTime = 0.25;
  let hitstopTimer = 0;
  let reviveTimer = 0;
  let rafId = 0;
  let lastTime = performance.now();

  let records = loadRecords();
  let accountStash = loadAccountStash();
  let runTimeSec = 0;
  let maxRunCombo = 0;
  let persistedRunKills = 0;
  let persistedRunGold = 0;
  let lastPersistedLevel = 1;
  let timePersistAcc = 0;

  let activeDraft = null;
  const pendingDrafts = [];
  let transitionState = null;
  const overlayFx = [];
  const pendingCombatActions = [];

  function syncViewportSize() {
    const rect = stageEl.getBoundingClientRect();
    const vw = Math.max(1, Math.round(rect.width || window.innerWidth || 1280));
    const vh = Math.max(1, Math.round(rect.height || window.innerHeight || 720));
    const { frameW, frameH } = renderer.resize(vw, vh);
    camera.setFrameSize(frameW, frameH);
    camera.snap(player.wx, player.wz);
  }

  function toggleFullscreen() {
    audio.unlock();
    try {
      if (!document.fullscreenElement) {
        const target = stageEl.requestFullscreen ? stageEl : document.documentElement;
        target.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // Ignore fullscreen rejection in headless/unsupported contexts
    }
  }

  function resolveDayPhase(t) {
    const wrapped = ((Number(t) || 0) % 1 + 1) % 1;
    if (wrapped >= 0.92 || wrapped < 0.12) return 'DAWN';
    if (wrapped >= 0.12 && wrapped < 0.44) return 'DAY';
    if (wrapped >= 0.44 && wrapped < 0.60) return 'DUSK';
    return 'NIGHT';
  }

  function buildCampaignSnapshot() {
    if (!hasEnteredArena || !player) return null;
    const runData = player.exportRunData();
    const worldState = sceneManager.exportWorldState(player);
    const zoneName = sceneManager.getZoneName(player.wx, player.wz);
    return {
      ...runData,
      zoneName,
      regionName: zoneName,
      activeScene: worldState.activeId,
      playerPos: worldState.playerPos,
      clearedDungeons: worldState.clearedDungeons,
      unlockedCampfires: worldState.unlockedCampfires,
      openedChests: worldState.openedChests,
      lastCampfire: worldState.lastCampfire,
      unlockedTorment: worldState.unlockedTorment ?? sceneManager.unlockedTorment,
      tormentLevel: worldState.tormentLevel ?? sceneManager.tormentLevel,
      worldState,
      runTimeSec: Math.floor(runTimeSec),
      pendingDrafts: [activeDraft, ...pendingDrafts].filter(Boolean).map((d) => ({
        reason: d.reason,
        level: d.level,
        isMastery: Boolean(d.isMastery || d.reason === 'mastery'),
        dungeonId: d.dungeonId || null,
        cards: Array.isArray(d.cards) ? d.cards : null,
      })),
    };
  }

  // Re-opens saved card picks, plus a mastery pick for each tier (5, 10) the hero reached without owning one
  // of its own class: the level-up offer fires only once, when the level is crossed.
  function reopenDrafts(saved = []) {
    const drafts = Array.isArray(saved) ? [...saved] : [];
    for (const tier of [5, 10]) {
      if (player.level >= tier && !ownsMasteryTier(player, tier) && !drafts.some((d) => d.isMastery && d.level === tier)) {
        drafts.push({ reason: 'mastery', isMastery: true, level: tier });
      }
    }
    for (const d of drafts) openUpgradeDraft(d);
  }

  let saveFailureShown = false;
  function saveCurrentCampaign() {
    const snap = buildCampaignSnapshot();
    if (!snap) return null;
    const saved = saveCampaignRun(snap);
    if (!saved && !saveFailureShown) {
      saveFailureShown = true; // once per session: the autosave retries every 3 s
      hud.showBanner('SAVE FAILED — BROWSER STORAGE IS FULL OR BLOCKED', 3200);
    }
    return saved;
  }

  function resolveDesiredMusicTheme() {
    if (!sceneManager.isOverworld) {
      const boss = monsterManager.getBossSnapshot?.();
      if (boss && boss.hp > 0) return 'boss';
      return 'dungeon';
    }
    return 'overworld';
  }

  function syncAudioState() {
    const isGameplay = hasEnteredArena && mode === 'playing' && !transitionState;
    audio.setAmbienceActive(isGameplay);
    audio.setMusicTheme(resolveDesiredMusicTheme());
    audio.setMusicActive(isGameplay);
  }

  function persistRunStats({ force = false, runIncrement = 0 } = {}) {
    const kills = monsterManager.kills || 0;
    const gold = player?.gold || 0;
    const level = player?.level || 1;
    const clearedList = Array.from(sceneManager.clearedDungeons);
    maxRunCombo = Math.max(maxRunCombo, player?.combo || 0);

    const killsDelta = Math.max(0, kills - persistedRunKills);
    const goldDelta = Math.max(0, gold - persistedRunGold);
    const changed =
      force ||
      runIncrement > 0 ||
      killsDelta > 0 ||
      goldDelta > 0 ||
      level > lastPersistedLevel ||
      maxRunCombo > records.maxCombo ||
      clearedList.length > (records.dungeonsCleared || 0);

    if (!changed) return false;

    persistedRunKills += killsDelta;
    persistedRunGold += goldDelta;
    lastPersistedLevel = Math.max(lastPersistedLevel, level);

    records = saveRunProgress({
      bestWave: Math.max(records.bestWave || 0, clearedList.length + 1),
      bestLevel: level,
      maxCombo: maxRunCombo,
      killsDelta,
      goldDelta,
      bestTimeSec: Math.floor(runTimeSec),
      dungeonsCleared: clearedList,
      clearedDungeons: clearedList,
      unlockedTorment: Math.max(records.unlockedTorment || 0, sceneManager.unlockedTorment || 0),
      tormentLevel: sceneManager.tormentLevel || 0,
      runIncrement,
    });

    if (hasEnteredArena) {
      saveCurrentCampaign();
    }
    return true;
  }

  function startSceneTransition({ kind, targetId = null, campfire = null, useBurn = false, palette = PAL.arcane }) {
    if (transitionState) return;
    pendingCombatActions.length = 0;
    input.consumeActions();

    const mod = useBurn ? burnAwayMod : diamondWipeMod;
    transitionState = {
      kind,
      targetId,
      campfire,
      fx: createFx(mod, {
        x: 0,
        y: 0,
        palette,
        seed: Math.floor(Math.random() * 9999) + 1,
      }),
      swapAt: useBurn ? 1.4 : 0.96,
      swapped: false,
    };
  }

  function buildDraftHeaderOpts(draftInfo) {
    if (draftInfo?.isMastery || draftInfo?.reason === 'mastery') {
      const lvl = Math.max(1, Math.round(Number(draftInfo.level ?? player.level) || 5));
      return {
        eyebrow: `SKILL MASTERY · LVL ${lvl}!`,
        level: lvl,
        isMastery: true,
      };
    }
    if (draftInfo?.reason === 'dungeon') {
      return { eyebrow: 'DUNGEON BLESSING' };
    }
    if (draftInfo?.reason === 'levelup') {
      return { level: Math.max(1, Math.round(Number(draftInfo.level ?? player.level) || 1)) };
    }
    return { eyebrow: 'BLESSING OF THE ARENA' };
  }

  function openUpgradeDraft(draftInfo) {
    if (activeDraft) {
      pendingDrafts.push(draftInfo);
      hud.showUpgrades(activeDraft.cards, {
        ...activeDraft.headerOpts,
        queuedCount: pendingDrafts.length,
      });
      return;
    }
    const isMastery = Boolean(draftInfo?.isMastery || draftInfo?.reason === 'mastery');
    const cards = Array.isArray(draftInfo?.cards) && draftInfo.cards.length > 0
      ? draftInfo.cards
      : isMastery
        ? player.rollMasteries(draftInfo.level || player.level)
        : player.rollUpgrades(3);
    const headerOpts = buildDraftHeaderOpts(draftInfo);
    activeDraft = {
      reason: draftInfo?.reason || (isMastery ? 'mastery' : 'levelup'),
      isMastery,
      level: draftInfo?.level ?? player.level,
      dungeonId: draftInfo?.dungeonId || null,
      cards,
      headerOpts,
    };
    audio.play(isMastery ? 'quest' : 'cardDeal');
    hud.showUpgrades(cards, {
      ...headerOpts,
      queuedCount: pendingDrafts.length,
    });
  }

  const combatCtx = {
    sceneManager,
    get scene() {
      return sceneManager.activeScene;
    },
    get arena() {
      return sceneManager.activeScene;
    },
    camera,
    monsterManager,
    mgr: monsterManager,
    player,
    monsters: monsterManager.monsters,
    projectiles: monsterManager.projectiles,
    destructibles: monsterManager.destructibles,
    pickups: monsterManager.pickups,
    worldFx: monsterManager.worldFx,
    floatingTexts: monsterManager.floatingTexts,
    addHitstop(dur, opts) {
      if (!dur || dur <= 0) return;
      // Boss kill, stagger and parry ({ major: true }) may freeze longer than ordinary hits
      hitstopTimer = Math.max(hitstopTimer, Math.min(opts?.major ? 0.14 : 0.065, dur));
      if (dur >= 0.06) {
        input.rumble(
          Math.min(0.85, 0.28 + dur * 3.8),
          Math.min(0.65, 0.18 + dur * 2.8),
          Math.round(70 + dur * 650)
        );
      }
    },
    addShake(amp, dur) {
      camera.addShake(amp, dur);
    },
    rumble(strong = 0.5, weak = 0.3, durationMs = 110) {
      input.rumble(strong, weak, durationMs);
    },
    playSfx(name, opts) {
      const resolved =
        name === 'step' && sceneManager.isOverworld
          ? 'stepGrass'
          : name === 'crystal'
            ? 'xp'
            : name;
      audio.play(resolved, opts);
    },
    showBanner(text, durationMs = 1500) {
      hud.showBanner(text, durationMs);
    },
    requestEnterDungeon(dungeonId) {
      if (dungeonId === 'boss_rush') {
        combatCtx.requestEnterBossRush();
        return;
      }
      const palette =
        dungeonId === 'frozen_catacombs'
          ? PAL.ice
          : dungeonId === 'crypt_courtyard'
            ? PAL.fire
            : PAL.arcane;
      audio.play('portal', { wx: player.wx });
      startSceneTransition({
        kind: 'enterDungeon',
        targetId: dungeonId,
        useBurn: false,
        palette,
      });
    },
    requestEnterBossRush() {
      // Same rule as the title and map buttons: the shrine and the menus must not open it early
      if (!isBossRushUnlocked()) {
        hud.showBanner('CLEAR ALL 3 DUNGEONS TO UNLOCK BOSS RUSH', 1700);
        return;
      }
      audio.play('portal', { wx: player.wx });
      startSceneTransition({
        kind: 'enterBossRush',
        useBurn: false,
        palette: PAL.lightning,
      });
    },
    requestExitDungeon() {
      audio.play('portal', { wx: player.wx });
      startSceneTransition({
        kind: 'exitDungeon',
        useBurn: false,
        palette: PAL.holy,
      });
    },
    onMasteryDraft(level, choices) {
      persistRunStats({ force: true });
      input.rumble(0.55, 0.45, 160);
      openUpgradeDraft({ reason: 'mastery', isMastery: true, level, cards: choices });
    },
    onLevelUpDraft(level) {
      persistRunStats({ force: true });
      openUpgradeDraft({ reason: 'levelup', level });
    },
    onDungeonCleared(dungeonId) {
      persistRunStats({ force: true });
      input.rumble(0.75, 0.6, 200);
      const clearedCount = sceneManager.clearedDungeons.size;
      if (clearedCount >= 3) {
        hud.showBanner('ALL 3 DUNGEONS CONQUERED! TORMENT & BOSS RUSH UNLOCKED!', 2400);
      }
      openUpgradeDraft({ reason: 'dungeon', dungeonId, level: player.level });
    },
    onBossRushCleared(elapsedSec) {
      const firstClear = records.bossRushBestSec == null;
      const sec = Math.max(1, Math.round(Number(elapsedSec) || 1));
      records = saveRunProgress({
        bossRushBestSec: sec,
        unlockedTorment: Math.max(3, sceneManager.unlockedTorment || 0),
        tormentLevel: sceneManager.tormentLevel || 0,
      });
      input.rumble(0.9, 0.75, 280);
      persistRunStats({ force: true });
      // The blessing pick is a one-time reward; repeat clears keep the legendary and cores drop
      if (firstClear) openUpgradeDraft({ reason: 'dungeon', dungeonId: 'boss_rush', level: player.level });
    },
    onWaveCleared(wave, wasBossWave) {
      persistRunStats({ force: true });
      openUpgradeDraft({ reason: 'wave', wave, wasBossWave, level: player.level });
    },
    onChestOpened() {
      persistRunStats({ force: true });
    },
    onDynamicEventCompleted() {
      persistRunStats({ force: true });
    },
    onTormentUnlocked() {
      persistRunStats({ force: true });
    },
    onTalkNpc(npc) {
      openNpcDialog(npc);
    },
    openNpcModal(npc) {
      openNpcDialog(npc);
    },
    openStashModal() {
      openStashDialog();
    },
    onOpenStash() {
      openStashDialog();
    },
  };

  // Menu > Reiniciar Acampamentos: puts the living overworld camps back home. Never in a dungeon or in combat
  // (it would heal a boss or a half-dead elite), and killed camps keep their respawn timers (no instant refill).
  function isBossRushUnlocked() {
    return (
      sceneManager.unlockedTorment >= 3 ||
      sceneManager.clearedDungeons.size >= 3 ||
      (records.unlockedTorment || 0) >= 3
    );
  }

  function respawnCurrentZone() {
    if (mode !== 'playing' || transitionState) return;
    audio.unlock();
    if (!sceneManager.isOverworld) {
      hud.showBanner('CAMP RESET WORKS ONLY IN THE OVERWORLD', 1400);
      return;
    }
    if (player.hp <= 0 || isPlayerInCombat(player, monsterManager.monsters)) {
      hud.showBanner("CAN'T RESET CAMPS IN COMBAT", 1300);
      return;
    }
    // syncWithScene rebuilds the camps only; unpicked drops and live event mobs are carried over
    const pickups = monsterManager.pickups.slice();
    const eventMobs = monsterManager.monsters.filter((m) => m.eventId && m.hp > 0);
    monsterManager.syncWithScene(sceneManager.activeScene, combatCtx, player);
    monsterManager.pickups.push(...pickups);
    monsterManager.monsters.push(...eventMobs);
    audio.play('wave', { wx: player.wx });
    hud.showBanner('LIVING CAMPS RESET', 1500);
  }

  function toggleMenu(forceState) {
    if (
      !hasEnteredArena ||
      mode === 'mouse' ||
      mode === 'map' ||
      mode === 'inventory' ||
      mode === 'npc' ||
      mode === 'stash' ||
      mode === 'title' ||
      mode === 'select' ||
      transitionState
    ) {
      return;
    }
    const shouldOpen = typeof forceState === 'boolean' ? forceState : mode !== 'menu';
    if (shouldOpen) {
      if (mode !== 'menu') modeBeforeMenu = mode;
      mode = 'menu';
      pendingCombatActions.length = 0;
      input.consumeActions();
      audio.unlock();
      audio.play('select', { volume: 0.72 });
      hud.openMenu?.(false);
      syncAudioState();
    } else {
      hud.closeMenu?.(false);
      pendingCombatActions.length = 0;
      input.consumeActions();
      mode =
        hasEnteredArena && modeBeforeMenu === 'playing'
          ? 'playing'
          : hasEnteredArena
            ? modeBeforeMenu
            : 'title';
      syncAudioState();
    }
  }

  function openHeroSelect() {
    // Switching rebuilds the hero, so it must not work as a free revive or a mid-fight escape
    if (hasEnteredArena && (player.hp <= 0 || reviveTimer > 0 || isPlayerInCombat(player, monsterManager.monsters))) {
      hud.showBanner(player.hp <= 0 || reviveTimer > 0 ? "CAN'T SWITCH HERO WHILE FALLEN" : "CAN'T SWITCH HERO IN COMBAT", 1300);
      return;
    }
    // The swap rebuilds the hero, and an open card pick (level-up, L5/L10 mastery) would be thrown away
    if (hasEnteredArena && (activeDraft || pendingDrafts.length > 0)) {
      hud.showBanner('PICK YOUR BLESSING BEFORE SWITCHING HERO', 1500);
      return;
    }
    mode = 'select';
    pendingCombatActions.length = 0;
    input.consumeActions();
    syncAudioState();
    heroVisualStyles = loadHeroVisualStyles();
    hud.showSelect(HEROES, {
      ...(hasEnteredArena
        ? { heroId: player.id, visualStyle: player.visualStyle }
        : {}),
      visualStyles: heroVisualStyles,
    });
  }

  function closeHeroSelect() {
    if (!hasEnteredArena) {
      mode = 'title';
      hud.hideSelect();
      hud.showTitle(loadRecords(), HEROES, loadCampaignRun());
      syncAudioState();
      return;
    }
    mode = 'playing';
    pendingCombatActions.length = 0;
    input.consumeActions();
    hud.hideSelect();
    hud.setHeroMeta({ ...HEROES[player.id], visualStyle: player.visualStyle });
    hud.setSelectedVisualStyle?.(player.visualStyle, player.id);
    syncAudioState();
    updateHud();
  }

  function toggleWorldMap(forceState) {
    if (
      mode === 'menu' ||
      mode === 'mouse' ||
      mode === 'inventory' ||
      mode === 'npc' ||
      mode === 'stash' ||
      mode === 'title' ||
      (mode === 'select' && !hasEnteredArena) ||
      transitionState
    ) {
      return;
    }
    const shouldOpen = typeof forceState === 'boolean' ? forceState : mode !== 'map';
    // Fallen: the map (and its fast travel, which refills HP) waits for the revive at the hearth
    if (shouldOpen && hasEnteredArena && (player.hp <= 0 || reviveTimer > 0)) return;
    if (shouldOpen) {
      if (mode !== 'map') modeBeforeMap = mode;
      mode = 'map';
      pendingCombatActions.length = 0;
      input.consumeActions();
      audio.unlock();
      audio.play('mapOpen');
      syncAudioState();
      const mapState = sceneManager.getMinimapData(player, monsterManager.monsters);
      hud.openWorldMap(mapState);
    } else {
      hud.closeWorldMap(false);
      pendingCombatActions.length = 0;
      input.consumeActions();
      mode =
        hasEnteredArena && modeBeforeMap === 'playing'
          ? 'playing'
          : hasEnteredArena
            ? modeBeforeMap
            : 'title';
      syncAudioState();
    }
  }

  function buildInventoryModalState() {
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

  function buildNpcModalState(npc) {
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
      base.inventory = buildInventoryModalState();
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

  function toggleInventory(forceState) {
    if (
      !hasEnteredArena ||
      mode === 'menu' ||
      mode === 'mouse' ||
      mode === 'map' ||
      mode === 'npc' ||
      mode === 'stash' ||
      mode === 'title' ||
      mode === 'select' ||
      transitionState
    ) {
      return;
    }
    const shouldOpen = typeof forceState === 'boolean' ? forceState : mode !== 'inventory';
    if (shouldOpen) {
      if (mode !== 'inventory') modeBeforeInventory = mode;
      mode = 'inventory';
      pendingCombatActions.length = 0;
      input.consumeActions();
      audio.unlock();
      audio.play('mapOpen');
      syncAudioState();
      hud.openInventory(buildInventoryModalState());
    } else {
      hud.closeInventory(false);
      pendingCombatActions.length = 0;
      input.consumeActions();
      mode =
        hasEnteredArena && modeBeforeInventory === 'playing'
          ? 'playing'
          : hasEnteredArena
            ? modeBeforeInventory
            : 'title';
      syncAudioState();
    }
  }

  function openNpcDialog(npc) {
    if (!npc || !hasEnteredArena || transitionState || player.hp <= 0) return;
    activeNpc = npc;
    if (mode !== 'npc') modeBeforeNpc = mode;
    mode = 'npc';
    pendingCombatActions.length = 0;
    input.consumeActions();
    audio.unlock();
    audio.play('select');
    syncAudioState();
    hud.openNpcModal(buildNpcModalState(npc));
  }

  function closeNpcDialog() {
    activeNpc = null;
    hud.closeNpcModal(false);
    pendingCombatActions.length = 0;
    input.consumeActions();
    mode =
      hasEnteredArena && modeBeforeNpc === 'playing'
        ? 'playing'
        : hasEnteredArena
          ? modeBeforeNpc
          : 'title';
    syncAudioState();
  }

  function buildStashModalState() {
    return {
      backpack: Array.isArray(player.backpack) ? player.backpack.slice() : [],
      stash: accountStash.slice(),
      bagCapacity: 16,
      stashCapacity: MAX_STASH_SIZE,
      gold: Math.round(player.gold || 0),
      crystalCores: Math.round(player.crystalCores || 0),
    };
  }

  function openStashDialog() {
    if (!hasEnteredArena || transitionState || player.hp <= 0) return;
    if (mode !== 'stash') modeBeforeStash = mode;
    mode = 'stash';
    pendingCombatActions.length = 0;
    input.consumeActions();
    audio.unlock();
    audio.play('chestOpen', { wx: player.wx });
    syncAudioState();
    hud.openStashModal(buildStashModalState());
  }

  function closeStashDialog() {
    hud.closeStashModal(false);
    pendingCombatActions.length = 0;
    input.consumeActions();
    mode =
      hasEnteredArena && modeBeforeStash === 'playing'
        ? 'playing'
        : hasEnteredArena
          ? modeBeforeStash
          : 'title';
    syncAudioState();
  }

  function toggleSprint() {
    if (mode !== 'playing' || transitionState || activeDraft || player.hp <= 0) return;
    audio.unlock();
    player.toggleSprint(null, combatCtx);
    audio.play('select', { volume: 0.7 });
    updateHud();
  }

  function toggleWeaponStance() {
    if (mode !== 'playing' || transitionState || activeDraft || player.hp <= 0) return;
    audio.unlock();
    const nextStance = player.toggleWeaponStance?.(combatCtx);
    if (nextStance) {
      input.rumble(0.32, 0.24, 90);
      persistRunStats({ force: true });
      updateHud();
    }
  }

  function triggerQuickPotion(kind) {
    if (mode !== 'playing' || transitionState || activeDraft || player.hp <= 0) return;
    audio.unlock();
    const res = player.usePotion(kind, combatCtx);
    if (!res?.ok) {
      if (res?.reason === 'empty') {
        audio.play('error');
        hud.showBanner(
          kind === 'mp' ? 'NO ELIXIRS LEFT!' : 'NO HP POTIONS LEFT!',
          1100
        );
      }
      return;
    }
    persistRunStats({ force: true });
  }

  const STANCE_CONFIG_BY_HERO = {
    paladin: { valid: new Set(['hammer', 'sword_shield']), defaultStance: 'hammer' },
    necromancer: { valid: new Set(['scythe', 'staff']), defaultStance: 'scythe' },
    cleric: { valid: new Set(['holy_bow', 'censer']), defaultStance: 'holy_bow' },
  };

  function resolveHeroStance(heroId, candidateStance) {
    const cfg = STANCE_CONFIG_BY_HERO[heroId];
    if (!cfg) return null;
    const normalized = String(candidateStance || '').trim().toLowerCase();
    return cfg.valid.has(normalized) ? normalized : cfg.defaultStance;
  }

  function enterWithHero(heroId, requestedStyle = null) {
    audio.unlock();
    audio.play('select');

    const id = HEROES[heroId] ? heroId : 'knight';
    const isFirstEntry = !hasEnteredArena;
    const prevPlayer = player;
    if (!isFirstEntry && prevPlayer && prevPlayer.id !== id) {
      // Off-class gear goes to the backpack; a full pack would auto-salvage it into gold, so refuse instead
      const offClass = ['weapon', 'helm', 'ring', 'rune'].filter((slot) => {
        const eq = prevPlayer.equipment?.[slot];
        return eq && eq.hero && eq.hero !== 'all' && eq.hero !== id;
      }).length;
      const missing = offClass - (MAX_BACKPACK_SIZE - (prevPlayer.backpack?.length || 0));
      if (missing > 0) {
        closeHeroSelect();
        hud.showBanner(`FREE ${missing} BACKPACK SLOT${missing > 1 ? 'S' : ''} TO SWITCH HERO`, 2000);
        return;
      }
    }
    const spawnX = isFirstEntry ? sceneManager.overworld.spawnPoint.wx : prevPlayer.wx;
    const spawnZ = isFirstEntry ? sceneManager.overworld.spawnPoint.wz : prevPlayer.wz;
    const clamped = sceneManager.clampPos(spawnX, spawnZ, 10);

    const chosenStyle =
      typeof requestedStyle === 'string' && requestedStyle.trim()
        ? requestedStyle.trim().toLowerCase()
        : heroVisualStyles[id] || getHeroVisualStyle(id);
    heroVisualStyles = saveHeroVisualStyle(id, chosenStyle);
    const finalStyle = heroVisualStyles[id] || chosenStyle;

    player = createPlayer(id, {
      wx: clamped.wx,
      wz: clamped.wz,
      visualStyle: finalStyle,
    });
    player.weaponStance = resolveHeroStance(id, player.weaponStance);
    combatCtx.player = player;
    reviveTimer = 0;
    hitstopTimer = 0;
    activeNpc = null;
    activeDraft = null;
    pendingDrafts.length = 0;
    hud.hideUpgrades();
    hud.closeMenu?.(false);
    hud.closeInventory(false);
    hud.closeNpcModal(false);
    hud.closeStashModal(false);
    pendingCombatActions.length = 0;
    input.consumeActions();

    if (isFirstEntry) {
      runTimeSec = 0;
      maxRunCombo = 0;
      persistedRunKills = 0;
      persistedRunGold = 0;
      lastPersistedLevel = 1;
      clearCampaignRun();
      sceneManager.reset(combatCtx, player, {
        unlockedTorment: records.unlockedTorment || 0,
        tormentLevel: sceneManager.tormentLevel ?? records.tormentLevel ?? 0,
      });
      hasEnteredArena = true;
      persistRunStats({ force: true, runIncrement: 1 });
    } else if (prevPlayer) {
      // Preserve full Phase 6-13 run progression when switching champions or visual models mid-adventure
      const prevRun = prevPlayer.exportRunData();
      delete prevRun.wx;
      delete prevRun.wz;
      if (prevPlayer.id !== id) {
        delete prevRun.weaponStance;
      }
      prevRun.visualStyle = finalStyle;
      player.restoreRunData(prevRun);
      player.setVisualStyle?.(finalStyle, false);
      player.weaponStance = resolveHeroStance(id, player.weaponStance);
      for (const slot of ['weapon', 'helm', 'ring', 'rune']) {
        const eq = player.equipment?.[slot];
        if (eq && eq.hero && eq.hero !== 'all' && eq.hero !== id) {
          player.equipment[slot] = null;
          giveItemToPlayer(player, eq, combatCtx);
        }
      }
      player.recomputeStats();
      // Same HP/resource share and the same cooldowns as before the switch: switching is not a free heal
      player.hp = Math.max(1, Math.round(player.maxHp * (prevPlayer.hp / Math.max(1, prevPlayer.maxHp))));
      player.resource = Math.round(player.maxResource * (prevPlayer.resource / Math.max(1, prevPlayer.maxResource)));
      for (const s of player.skills) {
        const prevSkill = prevPlayer.skills?.find((p) => p.key === s.key);
        if (prevSkill) s.cooldown = Math.min(s.maxCooldown, prevSkill.cooldown);
      }
      player.blinkCooldown = prevPlayer.blinkCooldown || 0;
      persistRunStats({ force: true });
    }

    mode = 'playing';
    hud.setHeroMeta({ ...HEROES[id], visualStyle: player.visualStyle });
    hud.setSelectedVisualStyle?.(player.visualStyle, id);
    hud.hideSelect();
    camera.snap(player.wx, player.wz);
    syncAudioState();
    updateHud();
    if (!isFirstEntry) reopenDrafts();

    if (isFirstEntry) {
      audio.play('wave', { wx: player.wx });
      hud.showBanner(`BASTION HAVEN — ${HEROES[id].name.toUpperCase()}`, 1900);
    } else {
      hud.showBanner(`${HEROES[id].name.toUpperCase()} READY`, 1400);
    }
  }

  function continueSavedRun(runData = null) {
    const save = runData && typeof runData === 'object' ? runData : loadCampaignRun();
    if (!save) {
      openHeroSelect();
      return;
    }
    audio.unlock();
    audio.play('select');

    const heroId = HEROES[save.heroId] ? save.heroId : 'knight';
    const fallbackSpawn = sceneManager.overworld.spawnPoint;
    const wx = save.playerPos?.wx ?? save.worldState?.playerPos?.wx ?? fallbackSpawn.wx;
    const wz = save.playerPos?.wz ?? save.worldState?.playerPos?.wz ?? fallbackSpawn.wz;
    const styleForRun = save.visualStyle || heroVisualStyles[heroId] || getHeroVisualStyle(heroId);
    heroVisualStyles = saveHeroVisualStyle(heroId, styleForRun);
    const resolvedRunStyle = heroVisualStyles[heroId] || styleForRun;

    player = createPlayer(heroId, {
      wx,
      wz,
      visualStyle: resolvedRunStyle,
    });
    combatCtx.player = player;
    player.restoreRunData({ ...save, visualStyle: resolvedRunStyle });
    player.setVisualStyle?.(resolvedRunStyle, false);
    player.weaponStance = resolveHeroStance(heroId, save.weaponStance ?? player.weaponStance);
    player.recomputeStats?.();
    sceneManager.restoreWorldState(save.worldState || save, combatCtx, player);

    runTimeSec = Number.isFinite(save.runTimeSec) ? save.runTimeSec : 0;
    maxRunCombo = Math.max(0, save.maxCombo || 0);
    persistedRunKills = save.kills || 0;
    persistedRunGold = save.gold || 0;
    lastPersistedLevel = player.level || 1;
    monsterManager.kills = Math.max(monsterManager.kills || 0, persistedRunKills);

    reviveTimer = 0;
    hitstopTimer = 0;
    activeNpc = null;
    activeDraft = null;
    pendingDrafts.length = 0;
    hud.hideUpgrades();
    hud.closeMenu?.(false);
    hud.closeInventory(false);
    hud.closeNpcModal(false);
    hud.closeStashModal(false);
    hud.closeWorldMap(false);
    hud.closeMouseConfig();
    pendingCombatActions.length = 0;
    input.consumeActions();

    hasEnteredArena = true;
    mode = 'playing';
    hud.hideTitle();
    hud.hideSelect();
    hud.setHeroMeta({ ...HEROES[heroId], visualStyle: player.visualStyle });
    hud.setSelectedVisualStyle?.(player.visualStyle, heroId);
    syncViewportSize();
    camera.snap(player.wx, player.wz);
    syncAudioState();
    updateHud();

    reopenDrafts(save.pendingDrafts);

    const zone = sceneManager.getZoneName(player.wx, player.wz);
    hud.showBanner(`RESUMED AT ${zone.toUpperCase()} — LVL ${player.level}`, 1900);
  }

  const hud = createHUD({
    onStartGame() {
      audio.unlock();
      audio.play('select');
      openHeroSelect();
    },
    onContinueRun(savedRun) {
      continueSavedRun(savedRun);
    },
    onSelectVisualStyle(styleId, heroId) {
      audio.unlock();
      audio.play('select', { volume: 0.72 });
      const targetId = HEROES[heroId] ? heroId : hud.getSelectedHeroId?.() || player.id;
      heroVisualStyles = saveHeroVisualStyle(targetId, styleId);
      if (player && player.id === targetId && typeof player.setVisualStyle === 'function') {
        player.setVisualStyle(heroVisualStyles[targetId] || styleId, false);
        updateHud();
        if (hasEnteredArena) {
          saveCurrentCampaign();
        }
      }
    },
    onSelectHero(heroId, visualStyle) {
      enterWithHero(heroId, visualStyle ?? hud.getSelectedVisualStyle?.());
    },
    onPickUpgrade(card) {
      audio.unlock();
      const draft = activeDraft;
      activeDraft = null;
      const isMastery = Boolean(draft?.isMastery || draft?.reason === 'mastery');
      if (card) {
        if (isMastery) {
          player.applyMastery(card, combatCtx);
          input.rumble(0.55, 0.4, 150);
        } else {
          player.applyUpgrade(card, combatCtx);
        }
      }
      persistRunStats({ force: true });

      if (draft?.reason === 'dungeon') {
        hud.showBanner('EXIT PORTAL OPEN — PRESS [E] TO RETURN', 2200);
      } else if (isMastery && card) {
        hud.showBanner(`${card.name.toUpperCase()} MASTERED!`, 1800);
      } else if (card) {
        hud.showBanner(`${card.name.toUpperCase()} ACQUIRED`, 1300);
      }

      if (pendingDrafts.length > 0) {
        const nextDraft = pendingDrafts.shift();
        openUpgradeDraft(nextDraft);
        return;
      }

      hud.hideUpgrades();
    },
    onInteract() {
      audio.unlock();
      if (mode !== 'playing' || transitionState || activeDraft || player.hp <= 0) return;
      sceneManager.interact(player, combatCtx);
    },
    onToggleMap(forceState) {
      toggleWorldMap(forceState);
    },
    onFastTravel(campfire) {
      audio.unlock();
      if (!campfire) return;
      // Travel refills HP and resource at the campfire, so it must not be a mid-fight escape and heal
      if (player.hp <= 0 || reviveTimer > 0 || isPlayerInCombat(player, monsterManager.monsters)) {
        toggleWorldMap(false);
        hud.showBanner("CAN'T FAST TRAVEL IN COMBAT", 1300);
        return;
      }
      mode = 'playing';
      pendingCombatActions.length = 0;
      input.consumeActions();
      audio.play('blink', { wx: player.wx });
      startSceneTransition({
        kind: 'fastTravel',
        campfire,
        useBurn: false,
        palette: PAL.fire,
      });
      syncAudioState();
    },
    onUsePotion(kind) {
      triggerQuickPotion(kind);
    },
    onToggleInventory(forceState) {
      toggleInventory(forceState);
    },
    onEquipItem(item, bagIndex) {
      audio.unlock();
      const res = player.equipItem(Number.isInteger(bagIndex) ? bagIndex : item, combatCtx);
      if (!res?.ok && res?.reason === 'wrong_hero') {
        audio.play('error');
      } else if (res?.ok) {
        persistRunStats({ force: true });
        updateHud();
      }
      return buildInventoryModalState();
    },
    onSalvageItem(item, bagIndex) {
      audio.unlock();
      const res = player.salvageItem(Number.isInteger(bagIndex) ? bagIndex : item, combatCtx);
      if (res?.ok) {
        hud.showBanner(`SALVAGED +${res.gold}G`, 1100);
        persistRunStats({ force: true });
        updateHud();
      }
      return buildInventoryModalState();
    },
    onCloseNpc() {
      closeNpcDialog();
    },
    onBlacksmithUpgrade(offerId) {
      audio.unlock();
      const res = applyBlacksmithUpgrade(player, offerId, combatCtx);
      if (!res?.ok && res?.reason === 'insufficient_gold') {
        audio.play('error');
        hud.showBanner('NOT ENOUGH GOLD', 1100);
      } else if (!res?.ok && res?.reason === 'insufficient_materials') {
        audio.play('error');
      } else if (res?.ok) {
        persistRunStats({ force: true });
        updateHud();
      }
      return buildNpcModalState(activeNpc);
    },
    onBlacksmithEnchant(targetRef, element) {
      audio.unlock();
      const res = enchantItem(player, targetRef, element, combatCtx);
      if (!res?.ok) {
        audio.play('error');
        if (res?.reason === 'insufficient_gold') hud.showBanner('NEED 80 GOLD TO ENCHANT', 1200);
        else if (res?.reason === 'insufficient_cores') hud.showBanner('NEED 1 CRYSTAL CORE TO ENCHANT', 1400);
      } else {
        input.rumble(0.45, 0.35, 110);
        persistRunStats({ force: true });
        updateHud();
      }
      return buildNpcModalState(activeNpc);
    },
    onBlacksmithFuse(indices) {
      audio.unlock();
      const res = fuseBackpackItems(player, indices, combatCtx);
      if (!res?.ok) {
        audio.play('error');
        if (res?.reason === 'insufficient_gold') hud.showBanner('NEED 60 GOLD TO FUSE', 1200);
        else if (res?.reason === 'rarity_mismatch') hud.showBanner('SELECT 3 ITEMS OF SAME RARITY', 1300);
        else if (res?.reason === 'max_rarity') hud.showBanner('CANNOT FUSE LEGENDARY ITEMS', 1300);
      } else {
        input.rumble(0.6, 0.45, 150);
        persistRunStats({ force: true });
        updateHud();
      }
      return buildNpcModalState(activeNpc);
    },
    onStashStore(bagIdx, item) {
      audio.unlock();
      const res = stashStoreItem(player, Number.isInteger(bagIdx) ? bagIdx : item, accountStash, combatCtx);
      if (res?.ok) {
        accountStash = saveAccountStash(accountStash);
        persistRunStats({ force: true });
        updateHud();
      } else if (res?.reason === 'stash_full') {
        audio.play('error');
      }
      return buildStashModalState();
    },
    onStashTake(stashIdx, item) {
      audio.unlock();
      const res = stashTakeItem(player, Number.isInteger(stashIdx) ? stashIdx : item, accountStash, combatCtx);
      if (res?.ok) {
        accountStash = saveAccountStash(accountStash);
        persistRunStats({ force: true });
        updateHud();
      } else if (res?.reason === 'backpack_full') {
        audio.play('error');
      }
      return buildStashModalState();
    },
    onCloseStash() {
      closeStashDialog();
    },
    onSetTorment(tier) {
      audio.unlock();
      audio.play('select');
      const next = sceneManager.setTormentLevel(tier, combatCtx);
      records = saveRunProgress({
        unlockedTorment: Math.max(records.unlockedTorment || 0, sceneManager.unlockedTorment || 0),
        tormentLevel: next,
      });
      if (hasEnteredArena) {
        saveCurrentCampaign();
      }
      const tierNames = ['NORMAL', 'TORMENT I', 'TORMENT II', 'TORMENT III'];
      hud.showBanner(`DIFFICULTY: ${tierNames[next] || 'NORMAL'}`, 1400);
      updateHud();
    },
    onStartBossRush() {
      audio.unlock();
      if (!hasEnteredArena) {
        const existing = loadCampaignRun();
        if (existing) {
          continueSavedRun(existing);
        } else {
          enterWithHero('knight');
        }
      } else {
        mode = 'playing';
        hud.closeMenu?.(false);
        hud.closeWorldMap(false);
        hud.closeInventory(false);
        hud.closeNpcModal(false);
        hud.closeStashModal(false);
        syncAudioState();
      }
      combatCtx.requestEnterBossRush();
    },
    onToggleSprint() {
      toggleSprint();
    },
    onToggleStance() {
      toggleWeaponStance();
    },
    onAlchemistBuy(offerId) {
      audio.unlock();
      const res = buyAlchemistOffer(player, offerId, combatCtx);
      if (!res?.ok && res?.reason === 'insufficient_gold') {
        audio.play('error');
        hud.showBanner('NOT ENOUGH GOLD', 1100);
      } else if (!res?.ok && res?.reason === 'insufficient_materials') {
        audio.play('error');
      } else if (res?.ok) {
        persistRunStats({ force: true });
        updateHud();
      }
      return buildNpcModalState(activeNpc);
    },
    onQuestAction(action) {
      audio.unlock();
      if (action === 'claim') {
        const res = claimQuest(player, combatCtx);
        if (res?.ok) {
          persistRunStats({ force: true });
          updateHud();
        }
      } else if (action === 'accept') {
        const res = acceptQuest(player, combatCtx);
        if (res?.ok) {
          audio.play('select');
          persistRunStats({ force: true });
          updateHud();
        }
      }
      return buildNpcModalState(activeNpc);
    },
    onTriggerAction(actionKey) {
      audio.unlock();
      if (mode !== 'playing' || transitionState) return;
      input.pushUiAction(actionKey);
    },
    onRespawnWave() {
      respawnCurrentZone();
    },
    onToggleMute() {
      audio.unlock();
      audio.setMuted(!audio.isMuted());
      if (!audio.isMuted()) {
        audio.play('select');
      }
    },
    onToggleFullscreen() {
      toggleFullscreen();
    },
    onOpenSelect() {
      audio.unlock();
      audio.play('select');
      openHeroSelect();
    },
    onUpdateMouseBinds(nextBinds) {
      audio.unlock();
      audio.play('select');
      mouseBinds = saveMouseBinds(nextBinds);
      input.setMouseBinds(mouseBinds);
      hud.setMouseBinds(mouseBinds);
    },
    onChangeGamepadBinds(nextBinds) {
      audio.unlock();
      audio.play('select');
      gamepadBinds = saveGamepadBinds(nextBinds);
      gamepad.setBinds(gamepadBinds);
      hud.setGamepadBinds(gamepadBinds);
    },
    onOpenMenu(isOpen) {
      toggleMenu(Boolean(isOpen));
    },
    onOpenMouseConfig(isOpen) {
      audio.unlock();
      audio.play('select');
      pendingCombatActions.length = 0;
      input.consumeActions();
      if (isOpen) {
        if (mode !== 'mouse') modeBeforeMouse = mode;
        mode = 'mouse';
        hud.setGamepadBinds(gamepad.getBinds());
        hud.setGamepadStatus(gamepad.getStatus());
        syncAudioState();
      } else {
        hud.closeMenu?.(false);
        mode =
          hasEnteredArena && (modeBeforeMouse === 'playing' || modeBeforeMouse === 'menu')
            ? 'playing'
            : hasEnteredArena
              ? modeBeforeMouse
              : 'title';
        syncAudioState();
      }
    },
  });

  const onEscapeCapture = (e) => {
    if (e.key !== 'Escape' || e.repeat || transitionState) return;
    if (mode === 'select') {
      e.preventDefault();
      e.stopImmediatePropagation?.();
      audio.unlock();
      audio.play('select');
      closeHeroSelect();
    } else if (mode === 'playing') {
      e.preventDefault();
      e.stopImmediatePropagation?.();
      toggleMenu(true);
    } else if (mode === 'title' && !isConfirmDialogOpen()) {
      e.preventDefault();
      e.stopImmediatePropagation?.();
    }
  };
  window.addEventListener('keydown', onEscapeCapture, { capture: true });

  // Alt+Tab or a hidden tab pauses into the menu (toggleMenu also turns music and ambience off)
  // A loss during a scene transition is held until the transition ends (flag, not hasFocus(): headless has no focus)
  let focusLostPending = false;
  const onFocusLost = () => {
    if (mode !== 'playing') return;
    if (transitionState) focusLostPending = true;
    else toggleMenu(true);
  };
  const onFocusGained = () => {
    focusLostPending = false;
  };
  const onVisibilityChange = () => {
    if (document.hidden) onFocusLost();
    else focusLostPending = false;
  };
  window.addEventListener('blur', onFocusLost);
  window.addEventListener('focus', onFocusGained);
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Responsive viewport resize & fullscreen listeners
  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => syncViewportSize());
    resizeObserver.observe(stageEl);
  }
  const onResize = () => syncViewportSize();
  const onFullscreenChange = () => {
    syncViewportSize();
    hud.setFullscreenState(Boolean(document.fullscreenElement));
  };
  const onGamepadChange = () => {
    hud.setGamepadStatus(gamepad.getStatus());
  };
  window.addEventListener('resize', onResize);
  document.addEventListener('fullscreenchange', onFullscreenChange);
  window.addEventListener('gamepadconnected', onGamepadChange);
  window.addEventListener('gamepaddisconnected', onGamepadChange);

  // Unlock WebAudio on the first user gesture anywhere in the viewport
  const unlockOnce = () => audio.unlock();
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });

  // Initial viewport calibration, Overworld camp sync, and Title Screen
  syncViewportSize();
  const initialSave = loadCampaignRun();
  const bootUnlockedTorment = Math.max(
    records.unlockedTorment || 0,
    initialSave?.unlockedTorment || 0,
    (records.dungeonsCleared || 0) >= 3 ? 3 : 0
  );
  const bootTormentLevel = Math.min(
    bootUnlockedTorment,
    records.tormentLevel ?? initialSave?.tormentLevel ?? 0
  );
  sceneManager.reset(combatCtx, player, {
    unlockedTorment: bootUnlockedTorment,
    tormentLevel: bootTormentLevel,
  });
  camera.snap(player.wx, player.wz);
  hud.setHeroMeta({ ...HEROES.knight, visualStyle: player.visualStyle });
  hud.setSelectedVisualStyle?.(player.visualStyle, 'knight');
  hud.setMouseBinds(mouseBinds);
  hud.setGamepadBinds(gamepadBinds);
  hud.setGamepadStatus(gamepad.getStatus());
  hud.setFullscreenState(Boolean(document.fullscreenElement));
  hud.showTitle(
    {
      ...records,
      unlockedTorment: bootUnlockedTorment,
      tormentLevel: bootTormentLevel,
      bossRushUnlocked: bootUnlockedTorment >= 3 || (records.dungeonsCleared || 0) >= 3,
    },
    HEROES,
    initialSave
  );

  function separateCircle(entityA, entityB, shareA, shareB, radA, radB, zScale) {
    const zWeight = zScale < 0.9 ? 1.4 : 1.0;
    const dx = entityA.wx - entityB.wx;
    const rawDz = entityA.wz - entityB.wz;
    const scaledDz = rawDz * zWeight;
    const minDist = radA + radB + 1;
    const d2 = dx * dx + scaledDz * scaledDz;
    if (d2 >= minDist * minDist) return false;

    let nx;
    let nz;
    let dist;
    if (d2 < 1e-4) {
      nx = entityA.wx >= entityB.wx ? 1 : -1;
      nz = 0;
      dist = 0;
    } else {
      dist = Math.sqrt(d2);
      nx = dx / dist;
      nz = scaledDz / dist;
    }

    const overlap = minDist - dist;
    if (shareA > 0) {
      entityA.wx += nx * overlap * shareA;
      entityA.wz += (nz * overlap * shareA) / zWeight;
    }
    if (shareB > 0) {
      entityB.wx -= nx * overlap * shareB;
      entityB.wz -= (nz * overlap * shareB) / zWeight;
    }
    return true;
  }

  function separatePlayerFromWorld() {
    if (!player || player.hp <= 0) return;
    if ((player.wy || 0) > 16 || player.blinkHideTimer > 0) return;
    if (player.action?.id === 'dash-strike') return;

    const zScale = camera.zScale || 1.0;
    const pRadius = player.radius || 10;
    const monsters = monsterManager.monsters;

    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (!m || m.hp <= 0) continue;
      const dummyPinned = m.kind === 'dummy';
      const moved = separateCircle(
        player,
        m,
        dummyPinned ? 1.0 : 0.6,
        dummyPinned ? 0.0 : 0.4,
        pRadius,
        m.radius || 10,
        zScale
      );
      if (moved) {
        if (!dummyPinned) {
          const mc = sceneManager.clampPos(m.wx, m.wz, m.radius || 10);
          m.wx = mc.wx;
          m.wz = mc.wz;
        }
        const pc = sceneManager.clampPos(player.wx, player.wz, pRadius);
        player.wx = pc.wx;
        player.wz = pc.wz;
      }
    }

    const destructibles = monsterManager.destructibles || [];
    for (let i = 0; i < destructibles.length; i++) {
      const d = destructibles[i];
      if (!d || d.hp <= 0) continue;
      if (separateCircle(player, d, 1.0, 0.0, pRadius, d.radius || 11, zScale)) {
        const pc = sceneManager.clampPos(player.wx, player.wz, pRadius);
        player.wx = pc.wx;
        player.wz = pc.wz;
      }
    }
  }

  function processSystemAndQueueActions() {
    const rawActions = input.consumeActions();
    for (let i = 0; i < rawActions.length; i++) {
      const act = rawActions[i];
      if (act.startsWith('nav')) {
        // Pad menu navigation, only while an overlay or the card pick is up (in combat the D-pad and A keep their binds)
        if (!transitionState && (mode !== 'playing' || activeDraft)) {
          padNavigate(act);
          // The A that picks a card must not also reach interact once the pick has closed the cards
          if (act === 'navConfirm') return;
        }
        continue;
      }
      if (act === 'back') {
        // The pad's back button is Escape: the same handlers close every overlay, cancel a confirm and pause
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
        continue;
      }
      if (act === 'fullscreen') {
        toggleFullscreen();
        continue;
      }
      if (act === 'toggleMap') {
        toggleWorldMap();
        continue;
      }
      if (act === 'toggleInventory') {
        toggleInventory();
        continue;
      }
      if (act === 'toggleSelect') {
        if (
          mode === 'menu' ||
          mode === 'mouse' ||
          mode === 'map' ||
          mode === 'inventory' ||
          mode === 'npc' ||
          mode === 'stash' ||
          transitionState
        ) {
          continue;
        }
        audio.unlock();
        audio.play('select');
        if (mode === 'select') {
          closeHeroSelect();
        } else if (mode === 'playing') {
          openHeroSelect();
        }
        return;
      }
      // An open level-up/mastery pick pauses the game: only the system actions above go through
      if (mode !== 'playing' || transitionState || activeDraft) continue;
      if (act === 'interact') {
        if (player.hp > 0) {
          sceneManager.interact(player, combatCtx);
        }
        continue;
      }
      if (act === 'potionHp') {
        triggerQuickPotion('hp');
        continue;
      }
      if (act === 'potionMp') {
        triggerQuickPotion('mp');
        continue;
      }
      if (act === 'toggleSprint') {
        toggleSprint();
        continue;
      }
      if (act === 'toggleStance') {
        toggleWeaponStance();
        continue;
      }
      if (act === 'respawn') {
        respawnCurrentZone();
        continue;
      }
      pendingCombatActions.push(act);
    }
  }

  function flushCombatActions() {
    if (mode !== 'playing' || transitionState || pendingCombatActions.length === 0) return;
    while (pendingCombatActions.length > 0) {
      const act = pendingCombatActions.shift();
      if (player.hp > 0) {
        player.triggerAction(act, combatCtx, input);
      }
    }
  }

  function buildQuestGuideState() {
    const questSnap = getQuestSnapshot(player.quests, sceneManager.clearedDungeons, player.level);
    const activeQuest = questSnap?.active || null;
    const hasCoords = Number.isFinite(questSnap?.guideWx) && Number.isFinite(questSnap?.guideWz);
    const questGuide = hasCoords
      ? {
          wx: questSnap.guideWx,
          wz: questSnap.guideWz,
          guideWx: questSnap.guideWx,
          guideWz: questSnap.guideWz,
          zoneHint: questSnap.zoneHint || '',
          actionHint: questSnap.actionHint || '',
          label: questSnap.zoneHint || activeQuest?.title || 'Objetivo',
        }
      : null;

    const activeScene = sceneManager.activeScene;
    let minimapGuide = null;
    if (sceneManager.isOverworld && !sceneManager.isBossRush) {
      minimapGuide = questGuide;
    } else if (activeScene?.exitPortal?.active && Number.isFinite(activeScene.exitPortal.wx)) {
      minimapGuide = {
        wx: activeScene.exitPortal.wx,
        wz: activeScene.exitPortal.wz,
        label: 'Portal de Saída',
      };
    }

    return { questSnap, activeQuest, questGuide, minimapGuide };
  }

  function buildZoneInfo(aliveEnemies = 0) {
    const activeScene = sceneManager.activeScene;
    const isBossRush = Boolean(activeScene?.isBossRush || sceneManager.isBossRush);
    if (sceneManager.isOverworld && !isBossRush) {
      const region = sceneManager.getRegionAt?.(player.wx, player.wz);
      return {
        isOverworld: true,
        regionId: region?.id || 'bastion_haven',
        zoneName: region?.name || sceneManager.getZoneName(player.wx, player.wz) || 'Bastion Haven',
        levelRange: region?.levelRange || 'Cidade Segura',
        recommendedLevel: region?.recommendedLevel ?? 1,
        safeZone: Boolean(region?.safeZone),
        materialId: region?.materialId || null,
      };
    }
    const pendingVanguard = Array.isArray(monsterManager.timedEvents)
      ? monsterManager.timedEvents.filter((ev) => ev?.isVanguardWave).length
      : 0;
    const waveLabel = isBossRush
      ? monsterManager.bossRushWave || 1
      : activeScene?.gateUnlocked
        ? 2
        : 1;
    return {
      isOverworld: false,
      zoneName: activeScene?.name || 'Dungeon',
      levelRange: activeScene?.levelRange || 'Dungeon',
      recommendedLevel: activeScene?.recommendedLevel ?? 1,
      safeZone: false,
      materialId: activeScene?.materialId || null,
      waveLabel,
      enemyCount: aliveEnemies + pendingVanguard,
    };
  }

  function updateHud() {
    const minimapData = sceneManager.getMinimapData(player, monsterManager.monsters);
    const nearby =
      mode === 'playing' && !transitionState
        ? sceneManager.getNearbyInteractable(player.wx, player.wz)
        : null;
    const rawTarget = monsterManager.getTargetEnemy(player);
    const target =
      rawTarget &&
      rawTarget.kind === 'dummy' &&
      !(monsterManager.lastTargetId === rawTarget.id && monsterManager.lastTargetTimer > 0)
        ? null
        : rawTarget;
    const boss = monsterManager.getBossSnapshot?.() || null;

    let aliveEnemies = 0;
    const monsters = monsterManager.monsters;
    for (let i = 0; i < monsters.length; i++) {
      if (monsters[i].kind !== 'dummy' && monsters[i].hp > 0) {
        aliveEnemies++;
      }
    }

    const activeScene = sceneManager.activeScene;
    const isBossRush = Boolean(activeScene?.isBossRush);
    const zoneInfo = buildZoneInfo(aliveEnemies);
    const { questSnap, activeQuest, questGuide, minimapGuide } = buildQuestGuideState();
    const hudBiomeId = sceneManager.isOverworld
      ? 'courtyard'
      : activeScene?.id === 'frozen_catacombs'
        ? 'crypt'
        : activeScene?.id === 'storm_sanctum' || isBossRush
          ? 'sanctum'
          : 'courtyard';

    hud.updateState({
      ...player.getHudSnapshot(),
      quests: questSnap,
      quest: activeQuest,
      questGuide,
      minimapGuide,
      playerPos: { wx: player.wx, wz: player.wz },
      materials: { ...(player.materials || {}) },
      zoneInfo,
      wave: isBossRush ? monsterManager.bossRushWave || 1 : monsterManager.wave,
      kills: monsterManager.kills,
      aliveEnemies,
      biomeId: hudBiomeId,
      biomeName: zoneInfo.zoneName || minimapData.zoneName,
      zoneName: zoneInfo.zoneName || minimapData.zoneName,
      dungeonsCleared: minimapData.dungeonsCleared,
      totalDungeons: minimapData.totalDungeons,
      minimapData,
      interactPrompt: nearby ? nearby.label : null,
      runTimeSec,
      dayTime,
      dayPhase: resolveDayPhase(dayTime),
      tormentLevel: sceneManager.tormentLevel,
      unlockedTorment: sceneManager.unlockedTorment,
      bossRushUnlocked: isBossRushUnlocked(),
      bossRushActive: isBossRush,
      bossRushTimeSec: isBossRush ? Math.max(0, monsterManager.bossRushElapsed || 0) : null,
      bossRushWave: isBossRush ? monsterManager.bossRushWave || 1 : null,
      gamepadConnected: input.isGamepadConnected(),
      stashModal: mode === 'stash' ? buildStashModalState() : null,
      boss,
      targetEnemy: target
        ? {
            id: target.id,
            name: target.name,
            kind: target.kind,
            isBoss: Boolean(target.isBoss),
            hp: target.hp,
            maxHp: target.maxHp,
            posture: target.posture || 0,
            maxPosture: target.maxPosture || 0,
            statuses: target.statuses || [],
          }
        : null,
      muted: audio.isMuted(),
      fullscreen: Boolean(document.fullscreenElement),
    });
  }

  function renderCurrentFrame() {
    const activeScene = sceneManager.activeScene;
    const region = sceneManager.isOverworld
      ? sceneManager.getRegionAt?.(player.wx, player.wz)
      : null;
    const weather = sceneManager.isOverworld
      ? region?.weather ?? activeScene?.weather ?? 'clear'
      : activeScene?.weather ?? 'clear';
    const nearby =
      mode === 'playing' && !transitionState && player.hp > 0
        ? sceneManager.getNearbyInteractable(player.wx, player.wz)
        : null;
    const { minimapGuide } = buildQuestGuideState();

    renderer.render(
      {
        scene: activeScene,
        player,
        companion: player?.companion || null,
        monsters: monsterManager.monsters,
        destructibles: monsterManager.destructibles,
        pickups: monsterManager.pickups,
        npcs: activeScene?.npcs || [],
        buttons: activeScene?.buttons || [],
        activeEvent: sceneManager.activeEvent || activeScene?.activeEvent || null,
        stash: activeScene?.stash || activeScene?.stashChest || null,
        bossShrine: activeScene?.bossShrine || null,
        poisonPools: sceneManager.isOverworld ? activeScene?.poisonPools || [] : [],
        dayTime,
        weather,
        chests: activeScene?.chests || [],
        levers: activeScene?.levers || [],
        doors: activeScene?.doors || [],
        traps: activeScene?.traps || activeScene?.spikes || [],
        portal: monsterManager.portal || activeScene?.portal || null,
        nearbyInteractable: nearby,
        minimapGuide,
        projectiles: monsterManager.projectiles,
        worldFx: monsterManager.worldFx,
        floatingTexts: monsterManager.floatingTexts,
        aimCursor: mode === 'playing' && !transitionState ? player.aimCursor : null,
        overlayFx,
        transitionFx: transitionState ? transitionState.fx : null,
      },
      camera,
      activeScene
    );
  }

  let wasGamepadCapturing = false;
  const MENU_MODES = new Set(['menu', 'inventory', 'map', 'npc', 'stash', 'mouse']);
  let menuFrameNo = 0;

  // Each phase is guarded (src/app/frame-guard.js): one bad frame logs and shows an error box, and the
  // loop keeps running instead of freezing the canvas for good.
  function tick(now) {
    try {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));
      runPhase('input', readFrameInput);
      runPhase('update', updateFrame, dt);
      // behind the 86-94% opaque menu overlays the world is redrawn at ~15 Hz instead of every frame
      const behindMenu = MENU_MODES.has(mode) && !transitionState;
      if (!behindMenu || (menuFrameNo++ & 3) === 0) runPhase('render', renderCurrentFrame);
      runPhase('hud', updateHud);
    } finally {
      rafId = requestAnimationFrame(tick);
    }
  }

  function readFrameInput() {
    const capturingGamepad = Boolean(mode === 'mouse' && hud.isGamepadCapturing?.());
    if (capturingGamepad) {
      wasGamepadCapturing = true;
      const pressed = gamepad.readCapturePress();
      if (pressed !== null) {
        audio.unlock();
        audio.play('select', { volume: 0.78 });
        hud.applyCapturedGamepadButton(pressed);
      }
      pendingCombatActions.length = 0;
    } else if (wasGamepadCapturing) {
      wasGamepadCapturing = false;
      input.consumeActions();
      pendingCombatActions.length = 0;
    } else {
      input.pollGamepad(player);
      processSystemAndQueueActions();
    }
    hud.setGamepadStatus(gamepad.getStatus());
  }

  function updateFrame(dt) {
    // Screen-space overlay FX
    for (let i = overlayFx.length - 1; i >= 0; i--) {
      const ov = overlayFx[i];
      ov.fx?.update?.(dt);
      if (ov.fx?.done?.()) overlayFx.splice(i, 1);
    }

    // Active diamond-wipe / burn-away transition (Dungeon entry/exit, Boss Rush, Campfire fast travel)
    if (transitionState) {
      transitionState.fx.update(dt);
      sceneManager.update(dt, null, combatCtx);
      camera.update(dt);

      if (!transitionState.swapped && transitionState.fx.t >= transitionState.swapAt) {
        transitionState.swapped = true;
        if (transitionState.kind === 'enterDungeon') {
          sceneManager.enterDungeon(transitionState.targetId, player, combatCtx);
          audio.play('doorOpen', { wx: player.wx });
        } else if (transitionState.kind === 'enterBossRush') {
          sceneManager.enterBossRush(player, combatCtx);
          audio.play('bossIntro', { wx: player.wx });
        } else if (transitionState.kind === 'exitDungeon') {
          sceneManager.exitDungeon(player, combatCtx);
        } else if (transitionState.kind === 'fastTravel') {
          sceneManager.fastTravel(transitionState.campfire, player, combatCtx);
        }
        camera.snap(player.wx, player.wz);
      }

      if (transitionState.fx.done?.()) {
        transitionState = null;
        syncAudioState();
        persistRunStats({ force: true });
        if (focusLostPending) {
          focusLostPending = false;
          onFocusLost();
        }
      }
    } else if (mode === 'title' || (mode === 'select' && !hasEnteredArena)) {
      // Live animated Bastion Haven behind Title / initial Champion Select
      sceneManager.update(dt, null, combatCtx);
      player.update(dt, IDLE_INPUT, combatCtx);
      monsterManager.update(dt, null, combatCtx);
      camera.follow(player.wx, player.wz, dt);
      camera.update(dt);
    } else if (mode !== 'playing' || activeDraft) {
      // Combat paused during Inventory, NPC Shop/Quest, Stash, World Map, Mouse Config, mid-run Hero Select,
      // or an open level-up/mastery card pick
      sceneManager.update(dt, null, combatCtx);
      monsterManager.portal?.fx?.update?.(dt);
      // worldFx stay frozen: skill zones deal damage and heal inside their fx.update
      for (let i = monsterManager.floatingTexts.length - 1; i >= 0; i--) {
        const ft = monsterManager.floatingTexts[i];
        if (typeof ft.fx?.update === 'function') {
          ft.fx.update(dt);
        } else {
          ft.update?.(dt);
        }
        if (ft.fx?.done?.() || ft.done?.()) monsterManager.floatingTexts.splice(i, 1);
      }
      camera.update(dt);
    } else if (hitstopTimer > 0) {
      // Dramatic impact freeze: pause actors/combat while keeping screenshake & slow ambient fire
      hitstopTimer = Math.max(0, hitstopTimer - dt);
      sceneManager.update(dt * 0.25, null, combatCtx);
      camera.update(dt);
    } else {
      runTimeSec += dt;
      timePersistAcc += dt;
      dayTime = (dayTime + dt / 150) % 1;

      flushCombatActions();
      sceneManager.update(dt, player, combatCtx);

      if (player.hp <= 0) {
        if (reviveTimer <= 0) {
          reviveTimer = 1.8;
          input.rumble(0.85, 0.7, 260);
          audio.play('gameOver', { wx: player.wx });
          persistRunStats({ force: true });
          hud.showBanner(
            sceneManager.isOverworld
              ? 'FALLEN — REVIVING AT HEARTH'
              : 'FALLEN — RETURNING TO HEARTH',
            1750
          );
        } else {
          reviveTimer -= dt;
          if (reviveTimer <= 0) {
            reviveTimer = 0;
            player.revive();
            if (!sceneManager.isOverworld) {
              sceneManager.exitDungeon(player, combatCtx);
            }
            const cf = sceneManager.lastCampfire;
            if (cf) {
              const safe = sceneManager.clampPos(cf.wx, cf.wz, player.radius || 10);
              player.wx = safe.wx;
              player.wz = safe.wz;
            }
            camera.snap(player.wx, player.wz);
            audio.play('campfire', { wx: player.wx });
            // Mild death penalty: 10% of carried gold, so dying is never the cheapest heal
            const goldLost = Math.floor((player.gold || 0) * 0.1);
            player.gold = (player.gold || 0) - goldLost;
            hud.showBanner(
              `REVIVED AT ${(cf?.name || 'BASTION HAVEN').toUpperCase()}${goldLost > 0 ? ` · -${goldLost}G` : ''}`,
              1500
            );
          }
        }
        player.update(dt, IDLE_INPUT, combatCtx);
      } else {
        player.update(dt, input, combatCtx);
      }

      monsterManager.update(dt, player, combatCtx);
      separatePlayerFromWorld();

      if (timePersistAcc >= 3.0) {
        timePersistAcc = 0;
        // kills and gold are flushed here too; persistRunStats already saves the campaign when it writes
        if (!persistRunStats({ force: Math.floor(runTimeSec) > records.bestTimeSec })) saveCurrentCampaign();
      } else {
        maxRunCombo = Math.max(maxRunCombo, player?.combo || 0); // a combo peak can fade before the next flush
      }

      audio.setMusicTheme(resolveDesiredMusicTheme());
      camera.follow(player.wx, player.wz, dt);
      camera.update(dt);
    }
  }

  // Initial sync & render before first rAF tick
  updateHud();
  renderCurrentFrame();
  rafId = requestAnimationFrame(tick);

  window.addEventListener(
    'beforeunload',
    () => {
      persistRunStats({ force: true });
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('gamepadconnected', onGamepadChange);
      window.removeEventListener('gamepaddisconnected', onGamepadChange);
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
      window.removeEventListener('keydown', onEscapeCapture, { capture: true });
      window.removeEventListener('blur', onFocusLost);
      window.removeEventListener('focus', onFocusGained);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      audio.destroy();
      input.destroy();
      hud.destroy();
    },
    { once: true }
  );
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => boot().catch((err) => reportError('boot', err)), { once: true });
} else {
  boot().catch((err) => reportError('boot', err));
}
