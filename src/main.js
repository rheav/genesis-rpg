import { createHUD } from './ui/hud.js';
import { loadAllAssets } from './engine/assets.js';
import { createCamera } from './engine/camera.js';
import { createRenderer } from './engine/renderer.js';
import { HEROES, createPlayer, getHeroVisualStyle } from './game/heroes.js';
import { createMonsterManager } from './game/monsters.js';
import { createInput } from './game/input.js';
import { createGamepadController } from './game/gamepad.js';
import { createAudio } from './game/audio.js';
import { recomputePlayerMods } from './game/upgrades.js';
import {
  loadRecords,
  loadMouseBinds,
  loadGamepadBinds,
  loadCampaignRun,
  loadAccountStash,
  loadHeroVisualStyles,
} from './game/storage.js';
import { createSceneManager } from './world/sceneManager.js';
import { reportError } from './app/frame-guard.js';
import {
  buildInventoryModalState as buildInventoryModalStateOf,
  buildNpcModalState as buildNpcModalStateOf,
  buildStashModalState as buildStashModalStateOf,
} from './app/modalState.js';
import { createGameLoop } from './app/gameLoop.js';
import { createPresenter } from './app/presenter.js';
import { createHeroSession } from './app/heroSession.js';
import { createDrafts } from './app/drafts.js';
import { resolveBootTorment, createPersistence } from './app/persistence.js';
import { createPlatform } from './app/platform.js';
import { createModes } from './app/modes.js';
import { createSceneTransitions } from './app/sceneTransitions.js';
import { createCombatCtx } from './app/combatCtx.js';
import { createInputActions } from './app/inputActions.js';
import { createHudCallbacks } from './app/hudCallbacks.js';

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

  // Shared by the src/app factories; hud and combatCtx are filled in where boot() creates them
  const app = {
    S, stageEl, sceneManager, camera, renderer, audio, gamepad, input, monsterManager, hud: null, combatCtx: null,
  };
  Object.assign(app, createPlatform(app));
  const {
    syncViewportSize, toggleFullscreen, observeStage, onResize, onFullscreenChange, onGamepadChange, unlockOnce, dispose,
  } = app;

  Object.assign(app, { isBossRushUnlocked, buildStashModalState }); // boot() functions the presenter calls
  Object.assign(app, createPersistence(app));
  Object.assign(app, createPresenter(app));
  const { saveCurrentCampaign, persistRunStats, updateHud, renderCurrentFrame } = app;
  Object.assign(app, { buildInventoryModalState, buildNpcModalState }); // boot() functions the mode machine calls
  Object.assign(app, createModes(app));
  const {
    resolveDesiredMusicTheme, syncAudioState, toggleMenu, openHeroSelect, closeHeroSelect, toggleWorldMap, toggleInventory,
    openNpcDialog, closeNpcDialog, openStashDialog, closeStashDialog, setMouseConfigOpen, onEscapeCapture,
  } = app;
  Object.assign(app, createDrafts(app));
  Object.assign(app, createSceneTransitions(app));
  const {
    reopenDrafts, openUpgradeDraft, pickUpgrade, startSceneTransition, respawnCurrentZone, beginFastTravel, stepTransition,
  } = app;
  Object.assign(app, createInputActions(app));
  const { toggleSprint, toggleWeaponStance, triggerQuickPotion, flushCombatActions, readFrameInput } = app;
  Object.assign(app, createHeroSession(app));
  const { enterWithHero, continueSavedRun, selectVisualStyle, startBossRushFromMenu } = app;

  const combatCtx = createCombatCtx(app);
  app.combatCtx = combatCtx;

  function isBossRushUnlocked() {
    return (
      sceneManager.unlockedTorment >= 3 ||
      sceneManager.clearedDungeons.size >= 3 ||
      (S.records.unlockedTorment || 0) >= 3
    );
  }

  function buildInventoryModalState() {
    return buildInventoryModalStateOf(S.player);
  }

  function buildNpcModalState(npc) {
    return buildNpcModalStateOf(S.player, npc, S.activeNpc, sceneManager);
  }

  function buildStashModalState() {
    return buildStashModalStateOf(S.player, S.accountStash);
  }

  const hud = createHUD(createHudCallbacks(app));
  app.hud = hud;

  window.addEventListener('keydown', onEscapeCapture, { capture: true });

  // Alt+Tab or a hidden tab pauses into the menu (toggleMenu also turns music and ambience off)
  // A loss during a scene transition is held until the transition ends (flag, not hasFocus(): headless has no focus)
  const onFocusLost = () => {
    if (S.mode !== 'playing') return;
    if (S.transitionState) S.focusLostPending = true;
    else toggleMenu(true);
  };
  Object.assign(app, { onFocusLost }); // stepTransition replays a focus loss held during a transition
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
  observeStage();
  window.addEventListener('resize', onResize);
  document.addEventListener('fullscreenchange', onFullscreenChange);
  window.addEventListener('gamepadconnected', onGamepadChange);
  window.addEventListener('gamepaddisconnected', onGamepadChange);

  // Unlock WebAudio on the first user gesture anywhere in the viewport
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

  createGameLoop(app).start();

  window.addEventListener(
    'beforeunload',
    () => {
      persistRunStats({ force: true });
      cancelAnimationFrame(S.rafId);
      dispose();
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
