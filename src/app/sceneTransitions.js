import { createFx, PAL } from '../../vendor/pixelfx/src/core/index.js';
import * as diamondWipeMod from '../../vendor/pixelfx/src/fx/transitions/diamond-wipe.js';
import * as burnAwayMod from '../../vendor/pixelfx/src/fx/transitions/burn-away.js';
import { isPlayerInCombat } from './combat-state.js';

// Scene transitions (dungeon entry/exit, Boss Rush, campfire fast travel) and the camp reset, moved from boot().
// S fields, app.hud, app.combatCtx and app.onFocusLost are read when a function runs (boot sets them later).
export function createSceneTransitions(app) {
  const { S, sceneManager, camera, audio, input, monsterManager, persistRunStats, syncAudioState, toggleWorldMap } = app;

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

  // Menu > Reiniciar Acampamentos: puts the living overworld camps back home. Never in a dungeon or in combat
  // (it would heal a boss or a half-dead elite), and killed camps keep their respawn timers (no instant refill).
  function respawnCurrentZone() {
    if (S.mode !== 'playing' || S.transitionState) return;
    audio.unlock();
    if (!sceneManager.isOverworld) {
      app.hud.showBanner('CAMP RESET WORKS ONLY IN THE OVERWORLD', 1400);
      return;
    }
    if (S.player.hp <= 0 || isPlayerInCombat(S.player, monsterManager.monsters)) {
      app.hud.showBanner("CAN'T RESET CAMPS IN COMBAT", 1300);
      return;
    }
    // syncWithScene rebuilds the camps only; unpicked drops and live event mobs are carried over
    const pickups = monsterManager.pickups.slice();
    const eventMobs = monsterManager.monsters.filter((m) => m.eventId && m.hp > 0);
    monsterManager.syncWithScene(sceneManager.activeScene, app.combatCtx, S.player);
    monsterManager.pickups.push(...pickups);
    monsterManager.monsters.push(...eventMobs);
    audio.play('wave', { wx: S.player.wx });
    app.hud.showBanner('LIVING CAMPS RESET', 1500);
  }

  // the body of the createHUD callback onFastTravel(campfire)
  function beginFastTravel(campfire) {
    audio.unlock();
    if (!campfire) return;
    // Travel refills HP and resource at the campfire, so it must not be a mid-fight escape and heal
    if (S.player.hp <= 0 || S.reviveTimer > 0 || isPlayerInCombat(S.player, monsterManager.monsters)) {
      toggleWorldMap(false);
      app.hud.showBanner("CAN'T FAST TRAVEL IN COMBAT", 1300);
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
  }

  // the S.transitionState branch of updateFrame(dt)
  function stepTransition(dt) {
    S.transitionState.fx.update(dt);
    sceneManager.update(dt, null, app.combatCtx);
    camera.update(dt);

    if (!S.transitionState.swapped && S.transitionState.fx.t >= S.transitionState.swapAt) {
      S.transitionState.swapped = true;
      if (S.transitionState.kind === 'enterDungeon') {
        sceneManager.enterDungeon(S.transitionState.targetId, S.player, app.combatCtx);
        audio.play('doorOpen', { wx: S.player.wx });
      } else if (S.transitionState.kind === 'enterBossRush') {
        sceneManager.enterBossRush(S.player, app.combatCtx);
        audio.play('bossIntro', { wx: S.player.wx });
      } else if (S.transitionState.kind === 'exitDungeon') {
        sceneManager.exitDungeon(S.player, app.combatCtx);
      } else if (S.transitionState.kind === 'fastTravel') {
        sceneManager.fastTravel(S.transitionState.campfire, S.player, app.combatCtx);
      }
      camera.snap(S.player.wx, S.player.wz);
    }

    if (S.transitionState.fx.done?.()) {
      S.transitionState = null;
      syncAudioState();
      persistRunStats({ force: true });
      if (S.focusLostPending) {
        S.focusLostPending = false;
        app.onFocusLost();
      }
    }
  }

  return { startSceneTransition, respawnCurrentZone, beginFastTravel, stepTransition };
}
