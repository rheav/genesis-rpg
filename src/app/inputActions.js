import { padNavigate } from '../ui/pad-nav.js';

// Input actions moved from boot(): system and quick actions, the combat action queue and the per-frame input read
// (gamepad button capture for the mouse/pad config). S fields, app.hud and app.combatCtx are read when a function runs.
export function createInputActions(app) {
  const {
    S, sceneManager, audio, input, gamepad,
    persistRunStats, updateHud, toggleFullscreen, toggleWorldMap, toggleInventory, openHeroSelect, closeHeroSelect,
    respawnCurrentZone,
  } = app;

  function toggleSprint() {
    if (S.mode !== 'playing' || S.transitionState || S.activeDraft || S.player.hp <= 0) return;
    audio.unlock();
    S.player.toggleSprint(null, app.combatCtx);
    audio.play('select', { volume: 0.7 });
    updateHud();
  }

  function toggleWeaponStance() {
    if (S.mode !== 'playing' || S.transitionState || S.activeDraft || S.player.hp <= 0) return;
    audio.unlock();
    const nextStance = S.player.toggleWeaponStance?.(app.combatCtx);
    if (nextStance) {
      input.rumble(0.32, 0.24, 90);
      persistRunStats({ force: true });
      updateHud();
    }
  }

  function triggerQuickPotion(kind) {
    if (S.mode !== 'playing' || S.transitionState || S.activeDraft || S.player.hp <= 0) return;
    audio.unlock();
    const res = S.player.usePotion(kind, app.combatCtx);
    if (!res?.ok) {
      if (res?.reason === 'empty') {
        audio.play('error');
        app.hud.showBanner(
          kind === 'mp' ? 'NO ELIXIRS LEFT!' : 'NO HP POTIONS LEFT!',
          1100
        );
      }
      return;
    }
    persistRunStats({ force: true });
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
          sceneManager.interact(S.player, app.combatCtx);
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
        S.player.triggerAction(act, app.combatCtx, input);
      }
    }
  }

  function readFrameInput() {
    const capturingGamepad = Boolean(S.mode === 'mouse' && app.hud.isGamepadCapturing?.());
    if (capturingGamepad) {
      S.wasGamepadCapturing = true;
      const pressed = gamepad.readCapturePress();
      if (pressed !== null) {
        audio.unlock();
        audio.play('select', { volume: 0.78 });
        app.hud.applyCapturedGamepadButton(pressed);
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
    app.hud.setGamepadStatus(gamepad.getStatus());
  }

  return {
    toggleSprint, toggleWeaponStance, triggerQuickPotion, processSystemAndQueueActions, flushCombatActions, readFrameInput,
  };
}
