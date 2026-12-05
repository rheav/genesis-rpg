import { isConfirmDialogOpen } from '../ui/confirm-dialog.js';
import { HEROES } from '../game/heroes.js';
import { loadRecords, loadCampaignRun, loadHeroVisualStyles } from '../game/storage.js';
import { isPlayerInCombat } from './combat-state.js';

// The mode machine (menu, hero select, map, inventory, NPC, stash, mouse config, Esc), moved from boot().
// S fields and app.hud are read when a function runs. onEscapeCapture is one stable reference: boot adds and
// removes it as the capture-phase keydown listener.
export function createModes(app) {
  const {
    S, sceneManager, monsterManager, audio, input, gamepad,
    persistRunStats, updateHud, buildInventoryModalState, buildNpcModalState, buildStashModalState,
  } = app;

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
      app.hud.openMenu?.(false);
      syncAudioState();
    } else {
      app.hud.closeMenu?.(false);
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
      app.hud.showBanner(S.player.hp <= 0 || S.reviveTimer > 0 ? "CAN'T SWITCH HERO WHILE FALLEN" : "CAN'T SWITCH HERO IN COMBAT", 1300);
      return;
    }
    // The swap rebuilds the hero, and an open card pick (level-up, L5/L10 mastery) would be thrown away
    if (S.hasEnteredArena && (S.activeDraft || S.pendingDrafts.length > 0)) {
      app.hud.showBanner('PICK YOUR BLESSING BEFORE SWITCHING HERO', 1500);
      return;
    }
    S.mode = 'select';
    S.pendingCombatActions.length = 0;
    input.consumeActions();
    syncAudioState();
    S.heroVisualStyles = loadHeroVisualStyles();
    app.hud.showSelect(HEROES, {
      ...(S.hasEnteredArena
        ? { heroId: S.player.id, visualStyle: S.player.visualStyle }
        : {}),
      visualStyles: S.heroVisualStyles,
    });
  }

  function closeHeroSelect() {
    if (!S.hasEnteredArena) {
      S.mode = 'title';
      app.hud.hideSelect();
      app.hud.showTitle(loadRecords(), HEROES, loadCampaignRun());
      syncAudioState();
      return;
    }
    S.mode = 'playing';
    S.pendingCombatActions.length = 0;
    input.consumeActions();
    app.hud.hideSelect();
    app.hud.setHeroMeta({ ...HEROES[S.player.id], visualStyle: S.player.visualStyle });
    app.hud.setSelectedVisualStyle?.(S.player.visualStyle, S.player.id);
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
      app.hud.openWorldMap(mapState);
    } else {
      app.hud.closeWorldMap(false);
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
      app.hud.openInventory(buildInventoryModalState());
    } else {
      app.hud.closeInventory(false);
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
    app.hud.openNpcModal(buildNpcModalState(npc));
  }

  function closeNpcDialog() {
    S.activeNpc = null;
    app.hud.closeNpcModal(false);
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
    app.hud.openStashModal(buildStashModalState());
  }

  function closeStashDialog() {
    app.hud.closeStashModal(false);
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

  function setMouseConfigOpen(isOpen) {
    audio.unlock();
    audio.play('select');
    S.pendingCombatActions.length = 0;
    input.consumeActions();
    if (isOpen) {
      if (S.mode !== 'mouse') S.modeBeforeMouse = S.mode;
      S.mode = 'mouse';
      app.hud.setGamepadBinds(gamepad.getBinds());
      app.hud.setGamepadStatus(gamepad.getStatus());
      syncAudioState();
    } else {
      app.hud.closeMenu?.(false);
      S.mode =
        S.hasEnteredArena && (S.modeBeforeMouse === 'playing' || S.modeBeforeMouse === 'menu')
          ? 'playing'
          : S.hasEnteredArena
            ? S.modeBeforeMouse
            : 'title';
      syncAudioState();
    }
  }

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

  return {
    resolveDesiredMusicTheme,
    syncAudioState,
    toggleMenu,
    openHeroSelect,
    closeHeroSelect,
    toggleWorldMap,
    toggleInventory,
    openNpcDialog,
    closeNpcDialog,
    openStashDialog,
    closeStashDialog,
    setMouseConfigOpen,
    onEscapeCapture,
  };
}
