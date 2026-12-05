import { createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as blessingMod from '../../../vendor/pixelfx/src/fx/holy/blessing.js';
import { SOLID_NONE } from './constants.js';

const SPIKE_CYCLE = 3.2; // 0..1.6 holes, 1.6..2.05 tips, 2.05..2.2 mid, 2.2..3.05 full (active), 3.05..3.2 mid

function computeSpikeFrame(t) {
  const ph = ((t % SPIKE_CYCLE) + SPIKE_CYCLE) % SPIKE_CYCLE;
  if (ph < 1.6) return { frameIdx: 0, active: false, warning: false };
  if (ph < 2.05) return { frameIdx: 1, active: false, warning: true };
  if (ph < 2.2) return { frameIdx: 2, active: false, warning: true };
  if (ph < 3.05) return { frameIdx: 3, active: true, warning: true };
  return { frameIdx: 2, active: false, warning: true };
}

// Owns the clock. getScene() is only called at runtime (TDZ of the scene const in createDungeonScene).
export function createDungeonUpdate(st, getScene) {
  const { spikes, props, chests, exitPortal } = st;
  let clock = 0;

  function update(dt) {
    if (!dt || dt <= 0) return;
    clock += dt;

    for (let i = 0; i < spikes.length; i++) {
      const sp = spikes[i];
      if (getScene().spikesDisabled) {
        sp.frameIdx = 0;
        sp.active = false;
        sp.warn = false;
        sp.warning = false;
      } else {
        const st = computeSpikeFrame(clock + (sp.phase || 0));
        sp.frameIdx = st.frameIdx;
        sp.active = st.active;
        sp.warn = st.warning;
        sp.warning = st.warning;
      }
    }

    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      if (p.fx?.update) {
        p.fx.update(dt);
      } else if (p.frameCount > 1 && p.fps > 0) {
        p.frameIdx = Math.floor((clock + (p.phase || 0)) * p.fps) % p.frameCount;
      }
    }

    for (let i = 0; i < chests.length; i++) {
      const c = chests[i];
      if (c.flashTimer > 0) c.flashTimer = Math.max(0, c.flashTimer - dt);
    }

    if (exitPortal.active) {
      exitPortal.fx?.update?.(dt);
    }
  }

  return update;
}

// Puzzle/gate/portal actions; scene flags are read and written through getScene() on every call.
export function createDungeonActions(st, getScene) {
  const { def, cols, width, solidGrid, minimapColors, levers, doors, buttons, spikes, exitPortal, spawnPoint } = st;
  const miniFloor = st.mini.floor;

  return {
    openGate(ctx) {
      if (getScene().gateUnlocked) return false;
      getScene().gateUnlocked = true;

      for (let i = 0; i < levers.length; i++) {
        levers[i].pulled = true;
        levers[i].frameIdx = 1;
      }
      for (let i = 0; i < doors.length; i++) {
        const door = doors[i];
        if (door.id !== 'boss_door') continue;
        door.open = true;
        door.spriteId = door.openSpriteId;
        if (door.colliderRect) door.colliderRect.disabled = true;
        for (const cell of door.cells) {
          solidGrid[cell.r * cols + cell.c] = SOLID_NONE;
          minimapColors[cell.r * cols + cell.c] = miniFloor;
        }
      }

      ctx?.playSfx?.('lever', { wx: doors[0]?.wx ?? Math.round(width * 0.5) });
      ctx?.playSfx?.('doorOpen', { wx: doors[0]?.wx ?? Math.round(width * 0.5) });
      ctx?.showBanner?.('BOSS GATE UNLOCKED!', 1800);
      return true;
    },

    solvePuzzle(ctx) {
      if (getScene().puzzleSolved) return false;
      getScene().puzzleSolved = true;
      getScene().spikesDisabled = true;

      for (let i = 0; i < buttons.length; i++) {
        buttons[i].pressed = true;
        buttons[i].active = true;
        buttons[i].frameIdx = 1;
      }
      for (let i = 0; i < spikes.length; i++) {
        const sp = spikes[i];
        sp.frameIdx = 0;
        sp.active = false;
        sp.disabled = true;
        sp.warn = false;
        sp.warning = false;
      }
      for (let i = 0; i < doors.length; i++) {
        const door = doors[i];
        if (door.id !== 'secret_gate') continue;
        door.open = true;
        door.spriteId = door.openSpriteId;
        if (door.colliderRect) door.colliderRect.disabled = true;
        for (const cell of door.cells) {
          solidGrid[cell.r * cols + cell.c] = SOLID_NONE;
          minimapColors[cell.r * cols + cell.c] = miniFloor;
        }
      }

      const worldFx = ctx?.monsterManager?.worldFx || ctx?.worldFx;
      if (Array.isArray(worldFx)) {
        const secretDoor = doors.find((d) => d.id === 'secret_gate');
        const fxWx = secretDoor?.wx ?? ctx?.player?.wx ?? spawnPoint.wx;
        const fxWz = secretDoor?.wz ?? ctx?.player?.wz ?? spawnPoint.wz;
        const bFx = createFx(blessingMod, { x: 0, y: 0, seed: 505 });
        const origUpdate = bFx.update.bind(bFx);
        let elapsed = 0;
        bFx.update = (dt) => {
          elapsed += dt;
          origUpdate(dt);
        };
        bFx.done = () => elapsed >= 2.2;
        worldFx.push({ wx: fxWx, wz: fxWz, wy: 0, fx: bFx });
      }

      const secretDoor = doors.find((d) => d.id === 'secret_gate');
      ctx?.playSfx?.('puzzle', { wx: secretDoor?.wx ?? 200 });
      ctx?.playSfx?.('doorOpen', { wx: secretDoor?.wx ?? 200 });
      ctx?.showBanner?.('SECRET VAULT UNLOCKED & TRAPS DISABLED!', 2000);
      return true;
    },

    checkPuzzleButtons(player, ctx) {
      if (!player || player.hp <= 0 || getScene().puzzleSolved || buttons.length === 0) return false;
      let anyPressed = false;
      for (let i = 0; i < buttons.length; i++) {
        const btn = buttons[i];
        if (btn.pressed) continue;
        const reach = (btn.radius || 18) + (player.radius || 10);
        if (Math.hypot(player.wx - btn.wx, player.wz - btn.wz) <= reach) {
          btn.pressed = true;
          btn.active = true;
          btn.frameIdx = 1;
          anyPressed = true;
          ctx?.playSfx?.('select', { wx: btn.wx });
        }
      }
      if (anyPressed) {
        const remaining = buttons.filter((b) => !b.pressed).length;
        if (remaining === 0) {
          getScene().solvePuzzle(ctx);
          return true;
        }
        ctx?.showBanner?.(`PRESSURE PLATE ACTIVATED (${buttons.length - remaining}/${buttons.length})`, 1200);
      }
      return false;
    },

    activateExitPortal(ctx) {
      getScene().bossDefeated = true;
      exitPortal.active = true;
      ctx?.playSfx?.('portal', { wx: exitPortal.wx });
      ctx?.showBanner?.(`${def.name.toUpperCase()} CLEARED — EXIT OPEN!`, 2400);
      return exitPortal;
    },

    getActiveSpikeAt(wx, wz, radius = 8) {
      for (let i = 0; i < spikes.length; i++) {
        const sp = spikes[i];
        if (!sp.active) continue;
        if (Math.abs(wx - sp.centerWx) <= 13 + radius * 0.5 && Math.abs(wz - sp.centerWz) <= 13 + radius * 0.5) {
          return sp;
        }
      }
      return null;
    },
  };
}
