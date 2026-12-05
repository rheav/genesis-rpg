import { runPhase } from './frame-guard.js';

const IDLE_INPUT = {
  getMoveVector: () => ({ moveX: 0, moveZ: 0 }),
  consumeActions: () => [],
  isDefendHeld: () => false,
  isAimActive: () => false,
  getAimWorld: () => null,
};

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

export function separatePlayerFromWorld(player, camera, monsterManager, sceneManager) {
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

// The frame loop moved from boot(): tick (input, update, render and HUD phases), the per-mode world update, the
// paused world, death and revive, and start(). S fields, app.hud and app.combatCtx are read when a function runs.
export function createGameLoop(app) {
  const {
    S, sceneManager, camera, audio, input, monsterManager,
    readFrameInput, stepTransition, flushCombatActions, persistRunStats, saveCurrentCampaign, resolveDesiredMusicTheme,
    updateHud, renderCurrentFrame,
  } = app;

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
      sceneManager.update(dt, null, app.combatCtx);
      S.player.update(dt, IDLE_INPUT, app.combatCtx);
      monsterManager.update(dt, null, app.combatCtx);
      camera.follow(S.player.wx, S.player.wz, dt);
      camera.update(dt);
    } else if (S.mode !== 'playing' || S.activeDraft) {
      // Combat paused during Inventory, NPC Shop/Quest, Stash, World Map, Mouse Config, mid-run Hero Select,
      // or an open level-up/mastery card pick
      updatePausedWorld(dt);
    } else if (S.hitstopTimer > 0) {
      // Dramatic impact freeze: pause actors/combat while keeping screenshake & slow ambient fire
      S.hitstopTimer = Math.max(0, S.hitstopTimer - dt);
      sceneManager.update(dt * 0.25, null, app.combatCtx);
      camera.update(dt);
    } else {
      S.runTimeSec += dt;
      S.timePersistAcc += dt;
      S.dayTime = (S.dayTime + dt / 150) % 1;

      flushCombatActions();
      sceneManager.update(dt, S.player, app.combatCtx);

      if (S.player.hp <= 0) {
        stepDeathAndRevive(dt);
        S.player.update(dt, IDLE_INPUT, app.combatCtx);
      } else {
        S.player.update(dt, input, app.combatCtx);
      }

      monsterManager.update(dt, S.player, app.combatCtx);
      separatePlayerFromWorld(S.player, camera, monsterManager, sceneManager);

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

  function updatePausedWorld(dt) {
    sceneManager.update(dt, null, app.combatCtx);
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
  }

  function stepDeathAndRevive(dt) {
    if (S.reviveTimer <= 0) {
      S.reviveTimer = 1.8;
      input.rumble(0.85, 0.7, 260);
      audio.play('gameOver', { wx: S.player.wx });
      persistRunStats({ force: true });
      app.hud.showBanner(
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
          sceneManager.exitDungeon(S.player, app.combatCtx);
        }
        const cf = sceneManager.lastCampfire;
        if (cf) {
          const safe = sceneManager.clampPos(cf.wx, cf.wz, S.player.radius || 10);
          S.player.wx = safe.wx;
          S.player.wz = safe.wz;
        }
        camera.snap(S.player.wx, S.player.wz);
        audio.play('campfire', { wx: S.player.wx });
        app.hud.showBanner(
          `REVIVED AT ${(cf?.name || 'BASTION HAVEN').toUpperCase()}`,
          1500
        );
      }
    }
  }

  function start() {
    // Initial sync & render before first rAF tick
    updateHud();
    renderCurrentFrame();
    S.rafId = requestAnimationFrame(tick);
  }

  return { start };
}
