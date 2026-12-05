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
  applyBlacksmithUpgrade,
  buyAlchemistOffer,
  acceptQuest,
  claimQuest,
  giveItemToPlayer,
  enchantItem,
  fuseBackpackItems,
  stashStoreItem,
  stashTakeItem,
  MAX_BACKPACK_SIZE,
} from './game/inventory.js';
import { createSceneManager } from './world/sceneManager.js';
import { reportError, runPhase } from './app/frame-guard.js';
import { isPlayerInCombat } from './app/combat-state.js';
import {
  buildInventoryModalState as buildInventoryModalStateOf,
  buildNpcModalState as buildNpcModalStateOf,
  buildStashModalState as buildStashModalStateOf,
} from './app/modalState.js';
import { separatePlayerFromWorld as separatePlayerFromWorldOf } from './app/gameLoop.js';
import {
  resolveDayPhase,
  buildQuestGuideState as buildQuestGuideStateOf,
  buildZoneInfo as buildZoneInfoOf,
} from './app/presenter.js';
import { resolveHeroStance } from './app/heroSession.js';
import { buildDraftHeaderOpts as buildDraftHeaderOptsOf } from './app/drafts.js';
import { resolveBootTorment } from './app/persistence.js';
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

  const mouseBinds = loadMouseBinds();
  const gamepadBinds = loadGamepadBinds();
  const gamepad = createGamepadController(gamepadBinds);
  const input = createInput(canvas, camera, mouseBinds, { gamepad });
  const monsterManager = createMonsterManager();

  const heroVisualStyles = loadHeroVisualStyles();
  const player = createPlayer('knight', {
    wx: initialScene.spawnPoint.wx,
    wz: initialScene.spawnPoint.wz,
    visualStyle: heroVisualStyles.knight || getHeroVisualStyle('knight'),
  });

  const S = {
    mouseBinds,
    gamepadBinds,
    heroVisualStyles,
    player,
    mode: 'title', // 'title' | 'select' | 'playing' | 'menu' | 'mouse' | 'map' | 'inventory' | 'npc' | 'stash'
    modeBeforeMenu: 'playing',
    modeBeforeMouse: 'playing',
    modeBeforeMap: 'playing',
    modeBeforeInventory: 'playing',
    modeBeforeNpc: 'playing',
    modeBeforeStash: 'playing',
    activeNpc: null,
    hasEnteredArena: false,
    dayTime: 0.25,
    hitstopTimer: 0,
    reviveTimer: 0,
    rafId: 0,
    lastTime: performance.now(),
    records: loadRecords(),
    accountStash: loadAccountStash(),
    runTimeSec: 0,
    maxRunCombo: 0,
    persistedRunKills: 0,
    persistedRunGold: 0,
    lastPersistedLevel: 1,
    timePersistAcc: 0,
    activeDraft: null,
    pendingDrafts: [],
    transitionState: null,
    overlayFx: [],
    pendingCombatActions: [],
    saveFailureShown: false,
    focusLostPending: false,
    wasGamepadCapturing: false,
    menuFrameNo: 0,
  };

  function syncViewportSize() {
    const rect = stageEl.getBoundingClientRect();
    const vw = Math.max(1, Math.round(rect.width || window.innerWidth || 1280));
    const vh = Math.max(1, Math.round(rect.height || window.innerHeight || 720));
    const { frameW, frameH } = renderer.resize(vw, vh);
    camera.setFrameSize(frameW, frameH);
    camera.snap(S.player.wx, S.player.wz);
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

  function buildCampaignSnapshot() {
    if (!S.hasEnteredArena || !S.player) return null;
    const runData = S.player.exportRunData();
    const worldState = sceneManager.exportWorldState(S.player);
    const zoneName = sceneManager.getZoneName(S.player.wx, S.player.wz);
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
      runTimeSec: Math.floor(S.runTimeSec),
      pendingDrafts: [S.activeDraft, ...S.pendingDrafts].filter(Boolean).map((d) => ({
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
      if (S.player.level >= tier && !ownsMasteryTier(S.player, tier) && !drafts.some((d) => d.isMastery && d.level === tier)) {
        drafts.push({ reason: 'mastery', isMastery: true, level: tier });
      }
    }
    for (const d of drafts) openUpgradeDraft(d);
  }

  function saveCurrentCampaign() {
    const snap = buildCampaignSnapshot();
    if (!snap) return null;
    const saved = saveCampaignRun(snap);
    if (!saved && !S.saveFailureShown) {
      S.saveFailureShown = true; // once per session: the autosave retries every 3 s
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
    const isGameplay = S.hasEnteredArena && S.mode === 'playing' && !S.transitionState;
    audio.setAmbienceActive(isGameplay);
    audio.setMusicTheme(resolveDesiredMusicTheme());
    audio.setMusicActive(isGameplay);
  }

  function persistRunStats({ force = false, runIncrement = 0 } = {}) {
    const kills = monsterManager.kills || 0;
    const gold = S.player?.gold || 0;
    const level = S.player?.level || 1;
    const clearedList = Array.from(sceneManager.clearedDungeons);
    S.maxRunCombo = Math.max(S.maxRunCombo, S.player?.combo || 0);

    const killsDelta = Math.max(0, kills - S.persistedRunKills);
    const goldDelta = Math.max(0, gold - S.persistedRunGold);
    const changed =
      force ||
      runIncrement > 0 ||
      killsDelta > 0 ||
      goldDelta > 0 ||
      level > S.lastPersistedLevel ||
      S.maxRunCombo > S.records.maxCombo ||
      clearedList.length > (S.records.dungeonsCleared || 0);

    if (!changed) return false;

    S.persistedRunKills += killsDelta;
    S.persistedRunGold += goldDelta;
    S.lastPersistedLevel = Math.max(S.lastPersistedLevel, level);

    S.records = saveRunProgress({
      bestWave: Math.max(S.records.bestWave || 0, clearedList.length + 1),
      bestLevel: level,
      maxCombo: S.maxRunCombo,
      killsDelta,
      goldDelta,
      bestTimeSec: Math.floor(S.runTimeSec),
      dungeonsCleared: clearedList,
      clearedDungeons: clearedList,
      unlockedTorment: Math.max(S.records.unlockedTorment || 0, sceneManager.unlockedTorment || 0),
      tormentLevel: sceneManager.tormentLevel || 0,
      runIncrement,
    });

    if (S.hasEnteredArena) {
      saveCurrentCampaign();
    }
    return true;
  }

  function startSceneTransition({ kind, targetId = null, campfire = null, useBurn = false, palette = PAL.arcane }) {
    if (S.transitionState) return;
    S.pendingCombatActions.length = 0;
    input.consumeActions();

    const mod = useBurn ? burnAwayMod : diamondWipeMod;
    S.transitionState = {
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
    return buildDraftHeaderOptsOf(draftInfo, S.player);
  }

  function openUpgradeDraft(draftInfo) {
    if (S.activeDraft) {
      S.pendingDrafts.push(draftInfo);
      hud.showUpgrades(S.activeDraft.cards, {
        ...S.activeDraft.headerOpts,
        queuedCount: S.pendingDrafts.length,
      });
      return;
    }
    const isMastery = Boolean(draftInfo?.isMastery || draftInfo?.reason === 'mastery');
    const cards = Array.isArray(draftInfo?.cards) && draftInfo.cards.length > 0
      ? draftInfo.cards
      : isMastery
        ? S.player.rollMasteries(draftInfo.level || S.player.level)
        : S.player.rollUpgrades(3);
    const headerOpts = buildDraftHeaderOpts(draftInfo);
    S.activeDraft = {
      reason: draftInfo?.reason || (isMastery ? 'mastery' : 'levelup'),
      isMastery,
      level: draftInfo?.level ?? S.player.level,
      dungeonId: draftInfo?.dungeonId || null,
      cards,
      headerOpts,
    };
    audio.play(isMastery ? 'quest' : 'cardDeal');
    hud.showUpgrades(cards, {
      ...headerOpts,
      queuedCount: S.pendingDrafts.length,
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
    player: S.player,
    monsters: monsterManager.monsters,
    projectiles: monsterManager.projectiles,
    destructibles: monsterManager.destructibles,
    pickups: monsterManager.pickups,
    worldFx: monsterManager.worldFx,
    floatingTexts: monsterManager.floatingTexts,
    addHitstop(dur, opts) {
      if (!dur || dur <= 0) return;
      // Boss kill, stagger and parry ({ major: true }) may freeze longer than ordinary hits
      S.hitstopTimer = Math.max(S.hitstopTimer, Math.min(opts?.major ? 0.14 : 0.065, dur));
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
      audio.play('portal', { wx: S.player.wx });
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
      audio.play('portal', { wx: S.player.wx });
      startSceneTransition({
        kind: 'enterBossRush',
        useBurn: false,
        palette: PAL.lightning,
      });
    },
    requestExitDungeon() {
      audio.play('portal', { wx: S.player.wx });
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
      openUpgradeDraft({ reason: 'dungeon', dungeonId, level: S.player.level });
    },
    onBossRushCleared(elapsedSec) {
      const firstClear = S.records.bossRushBestSec == null;
      const sec = Math.max(1, Math.round(Number(elapsedSec) || 1));
      S.records = saveRunProgress({
        bossRushBestSec: sec,
        unlockedTorment: Math.max(3, sceneManager.unlockedTorment || 0),
        tormentLevel: sceneManager.tormentLevel || 0,
      });
      input.rumble(0.9, 0.75, 280);
      persistRunStats({ force: true });
      // The blessing pick is a one-time reward; repeat clears keep the legendary and cores drop
      if (firstClear) openUpgradeDraft({ reason: 'dungeon', dungeonId: 'boss_rush', level: S.player.level });
    },
    onWaveCleared(wave, wasBossWave) {
      persistRunStats({ force: true });
      openUpgradeDraft({ reason: 'wave', wave, wasBossWave, level: S.player.level });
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
      (S.records.unlockedTorment || 0) >= 3
    );
  }

  function respawnCurrentZone() {
    if (S.mode !== 'playing' || S.transitionState) return;
    audio.unlock();
    if (!sceneManager.isOverworld) {
      hud.showBanner('CAMP RESET WORKS ONLY IN THE OVERWORLD', 1400);
      return;
    }
    if (S.player.hp <= 0 || isPlayerInCombat(S.player, monsterManager.monsters)) {
      hud.showBanner("CAN'T RESET CAMPS IN COMBAT", 1300);
      return;
    }
    // syncWithScene rebuilds the camps only; unpicked drops and live event mobs are carried over
    const pickups = monsterManager.pickups.slice();
    const eventMobs = monsterManager.monsters.filter((m) => m.eventId && m.hp > 0);
    monsterManager.syncWithScene(sceneManager.activeScene, combatCtx, S.player);
    monsterManager.pickups.push(...pickups);
    monsterManager.monsters.push(...eventMobs);
    audio.play('wave', { wx: S.player.wx });
    hud.showBanner('LIVING CAMPS RESET', 1500);
  }

  function toggleMenu(forceState) {
    if (
      !S.hasEnteredArena ||
      S.mode === 'mouse' ||
      S.mode === 'map' ||
      S.mode === 'inventory' ||
      S.mode === 'npc' ||
      S.mode === 'stash' ||
      S.mode === 'title' ||
      S.mode === 'select' ||
      S.transitionState
    ) {
      return;
    }
    const shouldOpen = typeof forceState === 'boolean' ? forceState : S.mode !== 'menu';
    if (shouldOpen) {
      if (S.mode !== 'menu') S.modeBeforeMenu = S.mode;
      S.mode = 'menu';
      S.pendingCombatActions.length = 0;
      input.consumeActions();
      audio.unlock();
      audio.play('select', { volume: 0.72 });
      hud.openMenu?.(false);
      syncAudioState();
    } else {
      hud.closeMenu?.(false);
      S.pendingCombatActions.length = 0;
      input.consumeActions();
      S.mode =
        S.hasEnteredArena && S.modeBeforeMenu === 'playing'
          ? 'playing'
          : S.hasEnteredArena
            ? S.modeBeforeMenu
            : 'title';
      syncAudioState();
    }
  }

  function openHeroSelect() {
    // Switching rebuilds the hero, so it must not work as a free revive or a mid-fight escape
    if (S.hasEnteredArena && (S.player.hp <= 0 || S.reviveTimer > 0 || isPlayerInCombat(S.player, monsterManager.monsters))) {
      hud.showBanner(S.player.hp <= 0 || S.reviveTimer > 0 ? "CAN'T SWITCH HERO WHILE FALLEN" : "CAN'T SWITCH HERO IN COMBAT", 1300);
      return;
    }
    // The swap rebuilds the hero, and an open card pick (level-up, L5/L10 mastery) would be thrown away
    if (S.hasEnteredArena && (S.activeDraft || S.pendingDrafts.length > 0)) {
      hud.showBanner('PICK YOUR BLESSING BEFORE SWITCHING HERO', 1500);
      return;
    }
    S.mode = 'select';
    S.pendingCombatActions.length = 0;
    input.consumeActions();
    syncAudioState();
    S.heroVisualStyles = loadHeroVisualStyles();
    hud.showSelect(HEROES, {
      ...(S.hasEnteredArena
        ? { heroId: S.player.id, visualStyle: S.player.visualStyle }
        : {}),
      visualStyles: S.heroVisualStyles,
    });
  }

  function closeHeroSelect() {
    if (!S.hasEnteredArena) {
      S.mode = 'title';
      hud.hideSelect();
      hud.showTitle(loadRecords(), HEROES, loadCampaignRun());
      syncAudioState();
      return;
    }
    S.mode = 'playing';
    S.pendingCombatActions.length = 0;
    input.consumeActions();
    hud.hideSelect();
    hud.setHeroMeta({ ...HEROES[S.player.id], visualStyle: S.player.visualStyle });
    hud.setSelectedVisualStyle?.(S.player.visualStyle, S.player.id);
    syncAudioState();
    updateHud();
  }

  function toggleWorldMap(forceState) {
    if (
      S.mode === 'menu' ||
      S.mode === 'mouse' ||
      S.mode === 'inventory' ||
      S.mode === 'npc' ||
      S.mode === 'stash' ||
      S.mode === 'title' ||
      (S.mode === 'select' && !S.hasEnteredArena) ||
      S.transitionState
    ) {
      return;
    }
    const shouldOpen = typeof forceState === 'boolean' ? forceState : S.mode !== 'map';
    // Fallen: the map (and its fast travel, which refills HP) waits for the revive at the hearth
    if (shouldOpen && S.hasEnteredArena && (S.player.hp <= 0 || S.reviveTimer > 0)) return;
    if (shouldOpen) {
      if (S.mode !== 'map') S.modeBeforeMap = S.mode;
      S.mode = 'map';
      S.pendingCombatActions.length = 0;
      input.consumeActions();
      audio.unlock();
      audio.play('mapOpen');
      syncAudioState();
      const mapState = sceneManager.getMinimapData(S.player, monsterManager.monsters);
      hud.openWorldMap(mapState);
    } else {
      hud.closeWorldMap(false);
      S.pendingCombatActions.length = 0;
      input.consumeActions();
      S.mode =
        S.hasEnteredArena && S.modeBeforeMap === 'playing'
          ? 'playing'
          : S.hasEnteredArena
            ? S.modeBeforeMap
            : 'title';
      syncAudioState();
    }
  }

  function buildInventoryModalState() {
    return buildInventoryModalStateOf(S.player);
  }

  function buildNpcModalState(npc) {
    return buildNpcModalStateOf(S.player, npc, S.activeNpc, sceneManager);
  }

  function toggleInventory(forceState) {
    if (
      !S.hasEnteredArena ||
      S.mode === 'menu' ||
      S.mode === 'mouse' ||
      S.mode === 'map' ||
      S.mode === 'npc' ||
      S.mode === 'stash' ||
      S.mode === 'title' ||
      S.mode === 'select' ||
      S.transitionState
    ) {
      return;
    }
    const shouldOpen = typeof forceState === 'boolean' ? forceState : S.mode !== 'inventory';
    if (shouldOpen) {
      if (S.mode !== 'inventory') S.modeBeforeInventory = S.mode;
      S.mode = 'inventory';
      S.pendingCombatActions.length = 0;
      input.consumeActions();
      audio.unlock();
      audio.play('mapOpen');
      syncAudioState();
      hud.openInventory(buildInventoryModalState());
    } else {
      hud.closeInventory(false);
      S.pendingCombatActions.length = 0;
      input.consumeActions();
      S.mode =
        S.hasEnteredArena && S.modeBeforeInventory === 'playing'
          ? 'playing'
          : S.hasEnteredArena
            ? S.modeBeforeInventory
            : 'title';
      syncAudioState();
    }
  }

  function openNpcDialog(npc) {
    if (!npc || !S.hasEnteredArena || S.transitionState || S.player.hp <= 0) return;
    persistRunStats(); // bank gold picked up since the last 3 s save before any of it is spent
    S.activeNpc = npc;
    if (S.mode !== 'npc') S.modeBeforeNpc = S.mode;
    S.mode = 'npc';
    S.pendingCombatActions.length = 0;
    input.consumeActions();
    audio.unlock();
    audio.play('select');
    syncAudioState();
    hud.openNpcModal(buildNpcModalState(npc));
  }

  function closeNpcDialog() {
    S.activeNpc = null;
    hud.closeNpcModal(false);
    S.pendingCombatActions.length = 0;
    input.consumeActions();
    S.mode =
      S.hasEnteredArena && S.modeBeforeNpc === 'playing'
        ? 'playing'
        : S.hasEnteredArena
          ? S.modeBeforeNpc
          : 'title';
    syncAudioState();
  }

  function buildStashModalState() {
    return buildStashModalStateOf(S.player, S.accountStash);
  }

  function openStashDialog() {
    if (!S.hasEnteredArena || S.transitionState || S.player.hp <= 0) return;
    persistRunStats(); // same as openNpcDialog: count fresh gold before it can be spent
    if (S.mode !== 'stash') S.modeBeforeStash = S.mode;
    S.mode = 'stash';
    S.pendingCombatActions.length = 0;
    input.consumeActions();
    audio.unlock();
    audio.play('chestOpen', { wx: S.player.wx });
    syncAudioState();
    hud.openStashModal(buildStashModalState());
  }

  function closeStashDialog() {
    hud.closeStashModal(false);
    S.pendingCombatActions.length = 0;
    input.consumeActions();
    S.mode =
      S.hasEnteredArena && S.modeBeforeStash === 'playing'
        ? 'playing'
        : S.hasEnteredArena
          ? S.modeBeforeStash
          : 'title';
    syncAudioState();
  }

  function toggleSprint() {
    if (S.mode !== 'playing' || S.transitionState || S.activeDraft || S.player.hp <= 0) return;
    audio.unlock();
    S.player.toggleSprint(null, combatCtx);
    audio.play('select', { volume: 0.7 });
    updateHud();
  }

  function toggleWeaponStance() {
    if (S.mode !== 'playing' || S.transitionState || S.activeDraft || S.player.hp <= 0) return;
    audio.unlock();
    const nextStance = S.player.toggleWeaponStance?.(combatCtx);
    if (nextStance) {
      input.rumble(0.32, 0.24, 90);
      persistRunStats({ force: true });
      updateHud();
    }
  }

  function triggerQuickPotion(kind) {
    if (S.mode !== 'playing' || S.transitionState || S.activeDraft || S.player.hp <= 0) return;
    audio.unlock();
    const res = S.player.usePotion(kind, combatCtx);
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

  function enterWithHero(heroId, requestedStyle = null) {
    audio.unlock();
    audio.play('select');

    const id = HEROES[heroId] ? heroId : 'knight';
    const isFirstEntry = !S.hasEnteredArena;
    const prevPlayer = S.player;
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
        : S.heroVisualStyles[id] || getHeroVisualStyle(id);
    S.heroVisualStyles = saveHeroVisualStyle(id, chosenStyle);
    const finalStyle = S.heroVisualStyles[id] || chosenStyle;

    S.player = createPlayer(id, {
      wx: clamped.wx,
      wz: clamped.wz,
      visualStyle: finalStyle,
    });
    S.player.weaponStance = resolveHeroStance(id, S.player.weaponStance);
    combatCtx.player = S.player;
    S.reviveTimer = 0;
    S.hitstopTimer = 0;
    S.activeNpc = null;
    S.activeDraft = null;
    S.pendingDrafts.length = 0;
    hud.hideUpgrades();
    hud.closeMenu?.(false);
    hud.closeInventory(false);
    hud.closeNpcModal(false);
    hud.closeStashModal(false);
    S.pendingCombatActions.length = 0;
    input.consumeActions();

    if (isFirstEntry) {
      S.runTimeSec = 0;
      S.maxRunCombo = 0;
      S.persistedRunKills = 0;
      S.persistedRunGold = 0;
      S.lastPersistedLevel = 1;
      clearCampaignRun();
      sceneManager.reset(combatCtx, S.player, {
        unlockedTorment: S.records.unlockedTorment || 0,
        tormentLevel: sceneManager.tormentLevel ?? S.records.tormentLevel ?? 0,
      });
      S.hasEnteredArena = true;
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
      S.player.restoreRunData(prevRun);
      S.player.setVisualStyle?.(finalStyle, false);
      S.player.weaponStance = resolveHeroStance(id, S.player.weaponStance);
      for (const slot of ['weapon', 'helm', 'ring', 'rune']) {
        const eq = S.player.equipment?.[slot];
        if (eq && eq.hero && eq.hero !== 'all' && eq.hero !== id) {
          S.player.equipment[slot] = null;
          giveItemToPlayer(S.player, eq, combatCtx);
        }
      }
      S.player.recomputeStats();
      // Same HP/resource share and the same cooldowns as before the switch: switching is not a free heal
      S.player.hp = Math.max(1, Math.round(S.player.maxHp * (prevPlayer.hp / Math.max(1, prevPlayer.maxHp))));
      S.player.resource = Math.round(S.player.maxResource * (prevPlayer.resource / Math.max(1, prevPlayer.maxResource)));
      for (const s of S.player.skills) {
        const prevSkill = prevPlayer.skills?.find((p) => p.key === s.key);
        if (prevSkill) s.cooldown = Math.min(s.maxCooldown, prevSkill.cooldown);
      }
      S.player.blinkCooldown = prevPlayer.blinkCooldown || 0;
      persistRunStats({ force: true });
    }

    S.mode = 'playing';
    hud.setHeroMeta({ ...HEROES[id], visualStyle: S.player.visualStyle });
    hud.setSelectedVisualStyle?.(S.player.visualStyle, id);
    hud.hideSelect();
    camera.snap(S.player.wx, S.player.wz);
    syncAudioState();
    updateHud();
    if (!isFirstEntry) reopenDrafts();

    if (isFirstEntry) {
      audio.play('wave', { wx: S.player.wx });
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
    const styleForRun = save.visualStyle || S.heroVisualStyles[heroId] || getHeroVisualStyle(heroId);
    S.heroVisualStyles = saveHeroVisualStyle(heroId, styleForRun);
    const resolvedRunStyle = S.heroVisualStyles[heroId] || styleForRun;

    S.player = createPlayer(heroId, {
      wx,
      wz,
      visualStyle: resolvedRunStyle,
    });
    combatCtx.player = S.player;
    S.player.restoreRunData({ ...save, visualStyle: resolvedRunStyle });
    S.player.setVisualStyle?.(resolvedRunStyle, false);
    S.player.weaponStance = resolveHeroStance(heroId, save.weaponStance ?? S.player.weaponStance);
    S.player.recomputeStats?.();
    sceneManager.restoreWorldState(save.worldState || save, combatCtx, S.player);

    S.runTimeSec = Number.isFinite(save.runTimeSec) ? save.runTimeSec : 0;
    S.maxRunCombo = Math.max(0, save.maxCombo || 0);
    S.persistedRunKills = save.kills || 0;
    S.persistedRunGold = save.gold || 0;
    S.lastPersistedLevel = S.player.level || 1;
    monsterManager.kills = Math.max(monsterManager.kills || 0, S.persistedRunKills);

    S.reviveTimer = 0;
    S.hitstopTimer = 0;
    S.activeNpc = null;
    S.activeDraft = null;
    S.pendingDrafts.length = 0;
    hud.hideUpgrades();
    hud.closeMenu?.(false);
    hud.closeInventory(false);
    hud.closeNpcModal(false);
    hud.closeStashModal(false);
    hud.closeWorldMap(false);
    hud.closeMouseConfig();
    S.pendingCombatActions.length = 0;
    input.consumeActions();

    S.hasEnteredArena = true;
    S.mode = 'playing';
    hud.hideTitle();
    hud.hideSelect();
    hud.setHeroMeta({ ...HEROES[heroId], visualStyle: S.player.visualStyle });
    hud.setSelectedVisualStyle?.(S.player.visualStyle, heroId);
    syncViewportSize();
    camera.snap(S.player.wx, S.player.wz);
    syncAudioState();
    updateHud();

    reopenDrafts(save.pendingDrafts);

    const zone = sceneManager.getZoneName(S.player.wx, S.player.wz);
    hud.showBanner(`RESUMED AT ${zone.toUpperCase()} — LVL ${S.player.level}`, 1900);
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
      const targetId = HEROES[heroId] ? heroId : hud.getSelectedHeroId?.() || S.player.id;
      S.heroVisualStyles = saveHeroVisualStyle(targetId, styleId);
      if (S.player && S.player.id === targetId && typeof S.player.setVisualStyle === 'function') {
        S.player.setVisualStyle(S.heroVisualStyles[targetId] || styleId, false);
        updateHud();
        if (S.hasEnteredArena) {
          saveCurrentCampaign();
        }
      }
    },
    onSelectHero(heroId, visualStyle) {
      enterWithHero(heroId, visualStyle ?? hud.getSelectedVisualStyle?.());
    },
    onPickUpgrade(card) {
      audio.unlock();
      const draft = S.activeDraft;
      S.activeDraft = null;
      const isMastery = Boolean(draft?.isMastery || draft?.reason === 'mastery');
      if (card) {
        if (isMastery) {
          S.player.applyMastery(card, combatCtx);
          input.rumble(0.55, 0.4, 150);
        } else {
          S.player.applyUpgrade(card, combatCtx);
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

      if (S.pendingDrafts.length > 0) {
        const nextDraft = S.pendingDrafts.shift();
        openUpgradeDraft(nextDraft);
        return;
      }

      hud.hideUpgrades();
    },
    onInteract() {
      audio.unlock();
      if (S.mode !== 'playing' || S.transitionState || S.activeDraft || S.player.hp <= 0) return;
      sceneManager.interact(S.player, combatCtx);
    },
    onToggleMap(forceState) {
      toggleWorldMap(forceState);
    },
    onFastTravel(campfire) {
      audio.unlock();
      if (!campfire) return;
      // Travel refills HP and resource at the campfire, so it must not be a mid-fight escape and heal
      if (S.player.hp <= 0 || S.reviveTimer > 0 || isPlayerInCombat(S.player, monsterManager.monsters)) {
        toggleWorldMap(false);
        hud.showBanner("CAN'T FAST TRAVEL IN COMBAT", 1300);
        return;
      }
      S.mode = 'playing';
      S.pendingCombatActions.length = 0;
      input.consumeActions();
      audio.play('blink', { wx: S.player.wx });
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
      const res = S.player.equipItem(Number.isInteger(bagIndex) ? bagIndex : item, combatCtx);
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
      const res = S.player.salvageItem(Number.isInteger(bagIndex) ? bagIndex : item, combatCtx);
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
      const res = applyBlacksmithUpgrade(S.player, offerId, combatCtx);
      if (!res?.ok && res?.reason === 'insufficient_gold') {
        audio.play('error');
        hud.showBanner('NOT ENOUGH GOLD', 1100);
      } else if (!res?.ok && res?.reason === 'insufficient_materials') {
        audio.play('error');
      } else if (res?.ok) {
        persistRunStats({ force: true });
        updateHud();
      }
      return buildNpcModalState(S.activeNpc);
    },
    onBlacksmithEnchant(targetRef, element) {
      audio.unlock();
      const res = enchantItem(S.player, targetRef, element, combatCtx);
      if (!res?.ok) {
        audio.play('error');
        if (res?.reason === 'insufficient_gold') hud.showBanner('NEED 80 GOLD TO ENCHANT', 1200);
        else if (res?.reason === 'insufficient_cores') hud.showBanner('NEED 1 CRYSTAL CORE TO ENCHANT', 1400);
      } else {
        input.rumble(0.45, 0.35, 110);
        persistRunStats({ force: true });
        updateHud();
      }
      return buildNpcModalState(S.activeNpc);
    },
    onBlacksmithFuse(indices) {
      audio.unlock();
      const res = fuseBackpackItems(S.player, indices, combatCtx);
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
      return buildNpcModalState(S.activeNpc);
    },
    onStashStore(bagIdx, item) {
      audio.unlock();
      const res = stashStoreItem(S.player, Number.isInteger(bagIdx) ? bagIdx : item, S.accountStash, combatCtx);
      if (res?.ok) {
        S.accountStash = saveAccountStash(S.accountStash);
        persistRunStats({ force: true });
        updateHud();
      } else if (res?.reason === 'stash_full') {
        audio.play('error');
      }
      return buildStashModalState();
    },
    onStashTake(stashIdx, item) {
      audio.unlock();
      const res = stashTakeItem(S.player, Number.isInteger(stashIdx) ? stashIdx : item, S.accountStash, combatCtx);
      if (res?.ok) {
        S.accountStash = saveAccountStash(S.accountStash);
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
      S.records = saveRunProgress({
        unlockedTorment: Math.max(S.records.unlockedTorment || 0, sceneManager.unlockedTorment || 0),
        tormentLevel: next,
      });
      if (S.hasEnteredArena) {
        saveCurrentCampaign();
      }
      const tierNames = ['NORMAL', 'TORMENT I', 'TORMENT II', 'TORMENT III'];
      hud.showBanner(`DIFFICULTY: ${tierNames[next] || 'NORMAL'}`, 1400);
      updateHud();
    },
    onStartBossRush() {
      audio.unlock();
      if (!S.hasEnteredArena) {
        const existing = loadCampaignRun();
        if (existing) {
          continueSavedRun(existing);
        } else {
          enterWithHero('knight');
        }
      } else {
        S.mode = 'playing';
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
      const res = buyAlchemistOffer(S.player, offerId, combatCtx);
      if (!res?.ok && res?.reason === 'insufficient_gold') {
        audio.play('error');
        hud.showBanner('NOT ENOUGH GOLD', 1100);
      } else if (!res?.ok && res?.reason === 'insufficient_materials') {
        audio.play('error');
      } else if (res?.ok) {
        persistRunStats({ force: true });
        updateHud();
      }
      return buildNpcModalState(S.activeNpc);
    },
    onQuestAction(action) {
      audio.unlock();
      if (action === 'claim') {
        const res = claimQuest(S.player, combatCtx);
        if (res?.ok) {
          persistRunStats({ force: true });
          updateHud();
        }
      } else if (action === 'accept') {
        const res = acceptQuest(S.player, combatCtx);
        if (res?.ok) {
          audio.play('select');
          persistRunStats({ force: true });
          updateHud();
        }
      }
      return buildNpcModalState(S.activeNpc);
    },
    onTriggerAction(actionKey) {
      audio.unlock();
      if (S.mode !== 'playing' || S.transitionState) return;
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
      S.mouseBinds = saveMouseBinds(nextBinds);
      input.setMouseBinds(S.mouseBinds);
      hud.setMouseBinds(S.mouseBinds);
    },
    onChangeGamepadBinds(nextBinds) {
      audio.unlock();
      audio.play('select');
      S.gamepadBinds = saveGamepadBinds(nextBinds);
      gamepad.setBinds(S.gamepadBinds);
      hud.setGamepadBinds(S.gamepadBinds);
    },
    onOpenMenu(isOpen) {
      toggleMenu(Boolean(isOpen));
    },
    onOpenMouseConfig(isOpen) {
      audio.unlock();
      audio.play('select');
      S.pendingCombatActions.length = 0;
      input.consumeActions();
      if (isOpen) {
        if (S.mode !== 'mouse') S.modeBeforeMouse = S.mode;
        S.mode = 'mouse';
        hud.setGamepadBinds(gamepad.getBinds());
        hud.setGamepadStatus(gamepad.getStatus());
        syncAudioState();
      } else {
        hud.closeMenu?.(false);
        S.mode =
          S.hasEnteredArena && (S.modeBeforeMouse === 'playing' || S.modeBeforeMouse === 'menu')
            ? 'playing'
            : S.hasEnteredArena
              ? S.modeBeforeMouse
              : 'title';
        syncAudioState();
      }
    },
  });

  const onEscapeCapture = (e) => {
    if (e.key !== 'Escape' || e.repeat || S.transitionState) return;
    if (S.mode === 'select') {
      e.preventDefault();
      e.stopImmediatePropagation?.();
      audio.unlock();
      audio.play('select');
      closeHeroSelect();
    } else if (S.mode === 'playing') {
      e.preventDefault();
      e.stopImmediatePropagation?.();
      toggleMenu(true);
    } else if (S.mode === 'title' && !isConfirmDialogOpen()) {
      e.preventDefault();
      e.stopImmediatePropagation?.();
    }
  };
  window.addEventListener('keydown', onEscapeCapture, { capture: true });

  // Alt+Tab or a hidden tab pauses into the menu (toggleMenu also turns music and ambience off)
  // A loss during a scene transition is held until the transition ends (flag, not hasFocus(): headless has no focus)
  const onFocusLost = () => {
    if (S.mode !== 'playing') return;
    if (S.transitionState) S.focusLostPending = true;
    else toggleMenu(true);
  };
  const onFocusGained = () => {
    S.focusLostPending = false;
  };
  const onVisibilityChange = () => {
    if (document.hidden) onFocusLost();
    else S.focusLostPending = false;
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
  const { bootUnlockedTorment, bootTormentLevel } = resolveBootTorment(S.records, initialSave);
  sceneManager.reset(combatCtx, S.player, {
    unlockedTorment: bootUnlockedTorment,
    tormentLevel: bootTormentLevel,
  });
  camera.snap(S.player.wx, S.player.wz);
  hud.setHeroMeta({ ...HEROES.knight, visualStyle: S.player.visualStyle });
  hud.setSelectedVisualStyle?.(S.player.visualStyle, 'knight');
  hud.setMouseBinds(S.mouseBinds);
  hud.setGamepadBinds(S.gamepadBinds);
  hud.setGamepadStatus(gamepad.getStatus());
  hud.setFullscreenState(Boolean(document.fullscreenElement));
  hud.showTitle(
    {
      ...S.records,
      unlockedTorment: bootUnlockedTorment,
      tormentLevel: bootTormentLevel,
      bossRushUnlocked: bootUnlockedTorment >= 3 || (S.records.dungeonsCleared || 0) >= 3,
    },
    HEROES,
    initialSave
  );

  function separatePlayerFromWorld() {
    separatePlayerFromWorldOf(S.player, camera, monsterManager, sceneManager);
  }

  function processSystemAndQueueActions() {
    const rawActions = input.consumeActions();
    for (let i = 0; i < rawActions.length; i++) {
      const act = rawActions[i];
      if (act.startsWith('nav')) {
        // Pad menu navigation, only while an overlay or the card pick is up (in combat the D-pad and A keep their binds)
        if (!S.transitionState && (S.mode !== 'playing' || S.activeDraft)) {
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
          S.mode === 'menu' ||
          S.mode === 'mouse' ||
          S.mode === 'map' ||
          S.mode === 'inventory' ||
          S.mode === 'npc' ||
          S.mode === 'stash' ||
          S.transitionState
        ) {
          continue;
        }
        audio.unlock();
        audio.play('select');
        if (S.mode === 'select') {
          closeHeroSelect();
        } else if (S.mode === 'playing') {
          openHeroSelect();
        }
        return;
      }
      // An open level-up/mastery pick pauses the game: only the system actions above go through
      if (S.mode !== 'playing' || S.transitionState || S.activeDraft) continue;
      if (act === 'interact') {
        if (S.player.hp > 0) {
          sceneManager.interact(S.player, combatCtx);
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
      S.pendingCombatActions.push(act);
    }
  }

  function flushCombatActions() {
    if (S.mode !== 'playing' || S.transitionState || S.pendingCombatActions.length === 0) return;
    while (S.pendingCombatActions.length > 0) {
      const act = S.pendingCombatActions.shift();
      if (S.player.hp > 0) {
        S.player.triggerAction(act, combatCtx, input);
      }
    }
  }

  function buildQuestGuideState() {
    return buildQuestGuideStateOf(S.player, sceneManager);
  }

  function buildZoneInfo(aliveEnemies = 0) {
    return buildZoneInfoOf(aliveEnemies, S.player, sceneManager, monsterManager);
  }

  function updateHud() {
    const minimapData = sceneManager.getMinimapData(S.player, monsterManager.monsters);
    const nearby =
      S.mode === 'playing' && !S.transitionState
        ? sceneManager.getNearbyInteractable(S.player.wx, S.player.wz)
        : null;
    const rawTarget = monsterManager.getTargetEnemy(S.player);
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
      ...S.player.getHudSnapshot(),
      quests: questSnap,
      quest: activeQuest,
      questGuide,
      minimapGuide,
      playerPos: { wx: S.player.wx, wz: S.player.wz },
      materials: { ...(S.player.materials || {}) },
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
      runTimeSec: S.runTimeSec,
      dayTime: S.dayTime,
      dayPhase: resolveDayPhase(S.dayTime),
      tormentLevel: sceneManager.tormentLevel,
      unlockedTorment: sceneManager.unlockedTorment,
      bossRushUnlocked: isBossRushUnlocked(),
      bossRushActive: isBossRush,
      bossRushTimeSec: isBossRush ? Math.max(0, monsterManager.bossRushElapsed || 0) : null,
      bossRushWave: isBossRush ? monsterManager.bossRushWave || 1 : null,
      gamepadConnected: input.isGamepadConnected(),
      stashModal: S.mode === 'stash' ? buildStashModalState() : null,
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
      ? sceneManager.getRegionAt?.(S.player.wx, S.player.wz)
      : null;
    const weather = sceneManager.isOverworld
      ? region?.weather ?? activeScene?.weather ?? 'clear'
      : activeScene?.weather ?? 'clear';
    const nearby =
      S.mode === 'playing' && !S.transitionState && S.player.hp > 0
        ? sceneManager.getNearbyInteractable(S.player.wx, S.player.wz)
        : null;
    const { minimapGuide } = buildQuestGuideState();

    renderer.render(
      {
        scene: activeScene,
        player: S.player,
        companion: S.player?.companion || null,
        monsters: monsterManager.monsters,
        destructibles: monsterManager.destructibles,
        pickups: monsterManager.pickups,
        npcs: activeScene?.npcs || [],
        buttons: activeScene?.buttons || [],
        activeEvent: sceneManager.activeEvent || activeScene?.activeEvent || null,
        stash: activeScene?.stash || activeScene?.stashChest || null,
        bossShrine: activeScene?.bossShrine || null,
        poisonPools: sceneManager.isOverworld ? activeScene?.poisonPools || [] : [],
        dayTime: S.dayTime,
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
        aimCursor: S.mode === 'playing' && !S.transitionState ? S.player.aimCursor : null,
        overlayFx: S.overlayFx,
        transitionFx: S.transitionState ? S.transitionState.fx : null,
      },
      camera,
      activeScene
    );
  }

  const MENU_MODES = new Set(['menu', 'inventory', 'map', 'npc', 'stash', 'mouse']);

  // Each phase is guarded (src/app/frame-guard.js): one bad frame logs and shows an error box, and the
  // loop keeps running instead of freezing the canvas for good.
  function tick(now) {
    try {
      const rawDt = (now - S.lastTime) / 1000;
      S.lastTime = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));
      runPhase('input', readFrameInput);
      runPhase('update', updateFrame, dt);
      // behind the 86-94% opaque menu overlays the world is redrawn at ~15 Hz instead of every frame
      const behindMenu = MENU_MODES.has(S.mode) && !S.transitionState;
      if (!behindMenu || (S.menuFrameNo++ & 3) === 0) runPhase('render', renderCurrentFrame);
      runPhase('hud', updateHud);
    } finally {
      S.rafId = requestAnimationFrame(tick);
    }
  }

  function readFrameInput() {
    const capturingGamepad = Boolean(S.mode === 'mouse' && hud.isGamepadCapturing?.());
    if (capturingGamepad) {
      S.wasGamepadCapturing = true;
      const pressed = gamepad.readCapturePress();
      if (pressed !== null) {
        audio.unlock();
        audio.play('select', { volume: 0.78 });
        hud.applyCapturedGamepadButton(pressed);
      }
      S.pendingCombatActions.length = 0;
    } else if (S.wasGamepadCapturing) {
      S.wasGamepadCapturing = false;
      input.consumeActions();
      S.pendingCombatActions.length = 0;
    } else {
      input.pollGamepad(S.player);
      processSystemAndQueueActions();
    }
    hud.setGamepadStatus(gamepad.getStatus());
  }

  function updateFrame(dt) {
    // Screen-space overlay FX
    for (let i = S.overlayFx.length - 1; i >= 0; i--) {
      const ov = S.overlayFx[i];
      ov.fx?.update?.(dt);
      if (ov.fx?.done?.()) S.overlayFx.splice(i, 1);
    }

    // Active diamond-wipe / burn-away transition (Dungeon entry/exit, Boss Rush, Campfire fast travel)
    if (S.transitionState) {
      S.transitionState.fx.update(dt);
      sceneManager.update(dt, null, combatCtx);
      camera.update(dt);

      if (!S.transitionState.swapped && S.transitionState.fx.t >= S.transitionState.swapAt) {
        S.transitionState.swapped = true;
        if (S.transitionState.kind === 'enterDungeon') {
          sceneManager.enterDungeon(S.transitionState.targetId, S.player, combatCtx);
          audio.play('doorOpen', { wx: S.player.wx });
        } else if (S.transitionState.kind === 'enterBossRush') {
          sceneManager.enterBossRush(S.player, combatCtx);
          audio.play('bossIntro', { wx: S.player.wx });
        } else if (S.transitionState.kind === 'exitDungeon') {
          sceneManager.exitDungeon(S.player, combatCtx);
        } else if (S.transitionState.kind === 'fastTravel') {
          sceneManager.fastTravel(S.transitionState.campfire, S.player, combatCtx);
        }
        camera.snap(S.player.wx, S.player.wz);
      }

      if (S.transitionState.fx.done?.()) {
        S.transitionState = null;
        syncAudioState();
        persistRunStats({ force: true });
        if (S.focusLostPending) {
          S.focusLostPending = false;
          onFocusLost();
        }
      }
    } else if (S.mode === 'title' || (S.mode === 'select' && !S.hasEnteredArena)) {
      // Live animated Bastion Haven behind Title / initial Champion Select
      sceneManager.update(dt, null, combatCtx);
      S.player.update(dt, IDLE_INPUT, combatCtx);
      monsterManager.update(dt, null, combatCtx);
      camera.follow(S.player.wx, S.player.wz, dt);
      camera.update(dt);
    } else if (S.mode !== 'playing' || S.activeDraft) {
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
    } else if (S.hitstopTimer > 0) {
      // Dramatic impact freeze: pause actors/combat while keeping screenshake & slow ambient fire
      S.hitstopTimer = Math.max(0, S.hitstopTimer - dt);
      sceneManager.update(dt * 0.25, null, combatCtx);
      camera.update(dt);
    } else {
      S.runTimeSec += dt;
      S.timePersistAcc += dt;
      S.dayTime = (S.dayTime + dt / 150) % 1;

      flushCombatActions();
      sceneManager.update(dt, S.player, combatCtx);

      if (S.player.hp <= 0) {
        if (S.reviveTimer <= 0) {
          S.reviveTimer = 1.8;
          input.rumble(0.85, 0.7, 260);
          audio.play('gameOver', { wx: S.player.wx });
          persistRunStats({ force: true });
          hud.showBanner(
            sceneManager.isOverworld
              ? 'FALLEN — REVIVING AT HEARTH'
              : 'FALLEN — RETURNING TO HEARTH',
            1750
          );
        } else {
          S.reviveTimer -= dt;
          if (S.reviveTimer <= 0) {
            S.reviveTimer = 0;
            S.player.revive();
            if (!sceneManager.isOverworld) {
              sceneManager.exitDungeon(S.player, combatCtx);
            }
            const cf = sceneManager.lastCampfire;
            if (cf) {
              const safe = sceneManager.clampPos(cf.wx, cf.wz, S.player.radius || 10);
              S.player.wx = safe.wx;
              S.player.wz = safe.wz;
            }
            camera.snap(S.player.wx, S.player.wz);
            audio.play('campfire', { wx: S.player.wx });
            hud.showBanner(
              `REVIVED AT ${(cf?.name || 'BASTION HAVEN').toUpperCase()}`,
              1500
            );
          }
        }
        S.player.update(dt, IDLE_INPUT, combatCtx);
      } else {
        S.player.update(dt, input, combatCtx);
      }

      monsterManager.update(dt, S.player, combatCtx);
      separatePlayerFromWorld();

      if (S.timePersistAcc >= 3.0) {
        S.timePersistAcc = 0;
        // kills and gold are flushed here too; persistRunStats already saves the campaign when it writes
        if (!persistRunStats({ force: Math.floor(S.runTimeSec) > S.records.bestTimeSec })) saveCurrentCampaign();
      } else {
        S.maxRunCombo = Math.max(S.maxRunCombo, S.player?.combo || 0); // a combo peak can fade before the next flush
      }

      audio.setMusicTheme(resolveDesiredMusicTheme());
      camera.follow(S.player.wx, S.player.wz, dt);
      camera.update(dt);
    }
  }

  // Initial sync & render before first rAF tick
  updateHud();
  renderCurrentFrame();
  S.rafId = requestAnimationFrame(tick);

  window.addEventListener(
    'beforeunload',
    () => {
      persistRunStats({ force: true });
      cancelAnimationFrame(S.rafId);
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
