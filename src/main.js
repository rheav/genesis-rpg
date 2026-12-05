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
import { reportError, runPhase } from './app/frame-guard.js';
import {
  buildInventoryModalState as buildInventoryModalStateOf,
  buildNpcModalState as buildNpcModalStateOf,
  buildStashModalState as buildStashModalStateOf,
} from './app/modalState.js';
import { separatePlayerFromWorld as separatePlayerFromWorldOf } from './app/gameLoop.js';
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

  function separatePlayerFromWorld() {
    separatePlayerFromWorldOf(S.player, camera, monsterManager, sceneManager);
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

  function updateFrame(dt) {
    // Screen-space overlay FX
    for (let i = S.overlayFx.length - 1; i >= 0; i--) {
      const ov = S.overlayFx[i];
      ov.fx?.update?.(dt);
      if (ov.fx?.done?.()) S.overlayFx.splice(i, 1);
    }

    // Active diamond-wipe / burn-away transition (Dungeon entry/exit, Boss Rush, Campfire fast travel)
    if (S.transitionState) {
      stepTransition(dt);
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
