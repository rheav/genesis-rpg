import { createGamepadController } from './gamepad.js';

const BUTTON_KEY_BY_CODE = {
  0: 'left',
  1: 'middle',
  2: 'right',
  3: 'back',
  4: 'forward',
};

const VALID_SLOTS = new Set(['1', '2', '3', '4', '5', 'none']);

const DEFAULT_BINDS = {
  left: '1',
  right: '2',
  middle: '3',
  back: '4',
  forward: '5',
};

function sanitizeBinds(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const clean = (val, fallback) => {
    const s = val == null ? '' : String(val).trim().toLowerCase();
    return VALID_SLOTS.has(s) ? s : fallback;
  };
  return {
    left: clean(src.left, DEFAULT_BINDS.left),
    right: clean(src.right, DEFAULT_BINDS.right),
    middle: clean(src.middle, DEFAULT_BINDS.middle),
    back: clean(src.back, DEFAULT_BINDS.back),
    forward: clean(src.forward, DEFAULT_BINDS.forward),
  };
}

/**
 * Input controller for 2.5D keyboard (WASD/Arrows + 1-5 + E/M/I/Q/C/V/Shift/F/R/Tab/Esc),
 * live canvas mouse aiming, configurable mouse button bindings, HUD actions, and Xbox Gamepad.
 */
export function createInput(canvas, camera, initialMouseBinds = null, options = {}) {
  const heldCodes = new Set();
  const heldMouseButtons = new Set();
  const actionQueue = [];
  const gamepad = options?.gamepad ?? createGamepadController();
  let mouseBinds = sanitizeBinds(initialMouseBinds);
  let uiDefHoldUntil = 0;
  let pointerInside = false;
  let pointerNorm = null;
  let lastAimSource = 'mouse';
  let lastPollTarget = null;
  let lastPadSnapshot = null;
  let destroyed = false;

  const ac = new AbortController();
  const { signal } = ac;

  function syncGamepad(player = lastPollTarget) {
    if (destroyed) return null;
    if (player !== undefined && player !== null) {
      lastPollTarget = player;
    }
    const pad = gamepad.poll(lastPollTarget, camera);
    lastPadSnapshot = pad;
    if (pad?.actions?.length) {
      for (let i = 0; i < pad.actions.length; i++) {
        actionQueue.push(pad.actions[i]);
      }
    }
    if (pad?.aimActive) {
      lastAimSource = 'pad';
    }
    return pad;
  }

  function normalizeActionKey(key) {
    if (key == null) return null;
    const raw = String(key).trim();
    const lower = raw.toLowerCase();
    if (lower === '1' || lower === 'atk' || lower === 'attack') {
      return '1';
    }
    if (lower === '2' || lower === 'def' || lower === 'defend') {
      return '2';
    }
    if (lower === '3' || lower === '4' || lower === '5') {
      return lower;
    }
    if (lower === 'r' || lower === 'respawn') {
      return 'respawn';
    }
    if (lower === 'e' || lower === 'interact') {
      return 'interact';
    }
    if (lower === 'm' || lower === 'map' || lower === 'togglemap') {
      return 'toggleMap';
    }
    if (lower === 'i' || lower === 'inv' || lower === 'inventory' || lower === 'toggleinventory') {
      return 'toggleInventory';
    }
    if (lower === 'q' || lower === 'hppotion' || lower === 'potionhp') {
      return 'potionHp';
    }
    if (lower === 'c' || lower === 'mppotion' || lower === 'potionmp' || lower === 'elixir') {
      return 'potionMp';
    }
    if (lower === 'v' || lower === 'sprint' || lower === 'togglesprint' || lower === 'shift') {
      return 'toggleSprint';
    }
    if (lower === 'x' || lower === 'stance' || lower === 'togglestance' || lower === 'weaponstance') {
      return 'toggleStance';
    }
    if (lower === 'f' || lower === 'fullscreen') {
      return 'fullscreen';
    }
    if (lower === 'tab' || lower === 'escape' || lower === 'esc' || lower === 'select' || lower === 'toggleselect') {
      return 'toggleSelect';
    }
    return null;
  }

  function isTextInputTarget(target) {
    if (!target || typeof target.tagName !== 'string') return false;
    const tag = target.tagName.toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
  }

  const CODE_BY_KEY = {
    w: 'KeyW',
    a: 'KeyA',
    s: 'KeyS',
    d: 'KeyD',
    c: 'KeyC',
    e: 'KeyE',
    f: 'KeyF',
    i: 'KeyI',
    m: 'KeyM',
    q: 'KeyQ',
    r: 'KeyR',
    v: 'KeyV',
    x: 'KeyX',
    shift: 'ShiftLeft',
    arrowup: 'ArrowUp',
    arrowdown: 'ArrowDown',
    arrowleft: 'ArrowLeft',
    arrowright: 'ArrowRight',
    tab: 'Tab',
    escape: 'Escape',
    esc: 'Escape',
    '1': 'Digit1',
    '2': 'Digit2',
    '3': 'Digit3',
    '4': 'Digit4',
    '5': 'Digit5',
  };

  const MOVE_CODES = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ]);

  const DEFEND_CODES = new Set(['Digit2']);

  function canonicalCode(code, key) {
    if (code && code !== 'Unidentified') {
      if (code === 'Numpad1') return 'Digit1';
      if (code === 'Numpad2') return 'Digit2';
      if (code === 'Numpad3') return 'Digit3';
      if (code === 'Numpad4') return 'Digit4';
      if (code === 'Numpad5') return 'Digit5';
      return code;
    }
    const lower = String(key || '').toLowerCase();
    return CODE_BY_KEY[lower] || key || '';
  }

  function isGameplayPointerTarget(target) {
    if (!canvas) return false;
    if (target === canvas) return true;
    if (target && typeof target.closest === 'function') {
      if (target.closest('[aria-modal="true"]')) return false;
      if (target.closest('#hud-overlay')) return true;
    }
    return false;
  }

  function updatePointerFromEvent(e) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width > 0 ? rect.width : canvas.width || 1;
    const h = rect.height > 0 ? rect.height : canvas.height || 1;
    const nx = (e.clientX - rect.left) / w;
    const ny = (e.clientY - rect.top) / h;
    if (Number.isFinite(nx) && Number.isFinite(ny)) {
      pointerInside = true;
      lastAimSource = 'mouse';
      pointerNorm = {
        nx: Math.max(0, Math.min(1, nx)),
        ny: Math.max(0, Math.min(1, ny)),
      };
    }
  }

  function clearPointer() {
    pointerInside = false;
    pointerNorm = null;
  }

  function onKeyDown(e) {
    if (destroyed || isTextInputTarget(e.target)) return;

    const canon = canonicalCode(e.code || '', e.key || '');
    if (!canon) return;

    if (MOVE_CODES.has(canon) || canon === 'Tab') {
      e.preventDefault();
    }

    if (MOVE_CODES.has(canon)) {
      heldCodes.add(canon);
      return;
    }

    if (DEFEND_CODES.has(canon)) {
      heldCodes.add(canon);
      if (!e.repeat) {
        uiDefHoldUntil = 0;
        actionQueue.push('2');
      }
      return;
    }

    if (e.repeat) return;

    if (canon === 'Digit1') {
      uiDefHoldUntil = 0;
      actionQueue.push('1');
    } else if (canon === 'Digit3') {
      uiDefHoldUntil = 0;
      actionQueue.push('3');
    } else if (canon === 'Digit4') {
      uiDefHoldUntil = 0;
      actionQueue.push('4');
    } else if (canon === 'Digit5') {
      uiDefHoldUntil = 0;
      actionQueue.push('5');
    } else if (canon === 'KeyE') {
      actionQueue.push('interact');
    } else if (canon === 'KeyM') {
      actionQueue.push('toggleMap');
    } else if (canon === 'KeyI') {
      actionQueue.push('toggleInventory');
    } else if (canon === 'KeyQ') {
      actionQueue.push('potionHp');
    } else if (canon === 'KeyC') {
      actionQueue.push('potionMp');
    } else if (canon === 'KeyV' || canon === 'ShiftLeft' || canon === 'ShiftRight') {
      actionQueue.push('toggleSprint');
    } else if (canon === 'KeyX') {
      actionQueue.push('toggleStance');
    } else if (canon === 'KeyF') {
      actionQueue.push('fullscreen');
    } else if (canon === 'Tab' || canon === 'Escape') {
      actionQueue.push('toggleSelect');
    }
  }

  function onKeyUp(e) {
    const canon = canonicalCode(e.code || '', e.key || '');
    if (canon) {
      heldCodes.delete(canon);
    }
  }

  function onCanvasPointerMove(e) {
    if (destroyed) return;
    updatePointerFromEvent(e);
  }

  function onWindowPointerMove(e) {
    if (destroyed || !canvas) return;
    if (isGameplayPointerTarget(e.target)) {
      updatePointerFromEvent(e);
    } else if (pointerInside) {
      clearPointer();
    }
  }

  function onCanvasPointerLeave(e) {
    if (destroyed) return;
    if (e?.relatedTarget && isGameplayPointerTarget(e.relatedTarget)) {
      return;
    }
    clearPointer();
  }

  function onCanvasMouseDown(e) {
    if (destroyed || (canvas && e.target !== canvas)) return;

    if (e.button === 1 || e.button === 2 || e.button === 3 || e.button === 4) {
      e.preventDefault();
    }

    updatePointerFromEvent(e);

    const btnName = BUTTON_KEY_BY_CODE[e.button];
    const slot = btnName ? mouseBinds[btnName] : 'none';
    const wasHeld = heldMouseButtons.has(e.button);
    heldMouseButtons.add(e.button);

    if (!slot || slot === 'none') return;
    if (slot === '2' && wasHeld) return;

    uiDefHoldUntil = 0;
    actionQueue.push(slot);
  }

  function onCanvasAuxPrevent(e) {
    if (canvas && e.target === canvas) {
      e.preventDefault();
    }
  }

  function onWindowMouseUp(e) {
    heldMouseButtons.delete(e.button);
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  function clearHeld() {
    heldCodes.clear();
    heldMouseButtons.clear();
    uiDefHoldUntil = 0;
    clearPointer();
  }

  window.addEventListener('keydown', onKeyDown, { signal });
  window.addEventListener('keyup', onKeyUp, { signal });
  window.addEventListener('pointermove', onWindowPointerMove, { signal });
  window.addEventListener('mousemove', onWindowPointerMove, { signal });
  window.addEventListener('mouseup', onWindowMouseUp, { signal });
  window.addEventListener('blur', clearHeld, { signal });
  document.documentElement?.addEventListener?.('mouseleave', clearPointer, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) clearHeld();
    },
    { signal }
  );

  if (canvas) {
    canvas.addEventListener('pointermove', onCanvasPointerMove, { signal });
    canvas.addEventListener('mousemove', onCanvasPointerMove, { signal });
    canvas.addEventListener('pointerleave', onCanvasPointerLeave, { signal });
    canvas.addEventListener('mouseleave', onCanvasPointerLeave, { signal });
    canvas.addEventListener('mousedown', onCanvasMouseDown, { signal });
    canvas.addEventListener('auxclick', onCanvasAuxPrevent, { signal });
    canvas.addEventListener('contextmenu', onContextMenu, { signal });
  }

  function getMoveVector() {
    syncGamepad();
    let moveX = 0;
    let moveZ = 0;

    if (heldCodes.has('KeyA') || heldCodes.has('ArrowLeft')) moveX -= 1;
    if (heldCodes.has('KeyD') || heldCodes.has('ArrowRight')) moveX += 1;
    if (heldCodes.has('KeyW') || heldCodes.has('ArrowUp')) moveZ -= 1;
    if (heldCodes.has('KeyS') || heldCodes.has('ArrowDown')) moveZ += 1;

    if (lastPadSnapshot && (lastPadSnapshot.moveX !== 0 || lastPadSnapshot.moveZ !== 0)) {
      moveX += lastPadSnapshot.moveX;
      moveZ += lastPadSnapshot.moveZ;
    }

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    return { moveX, moveZ };
  }

  function consumeActions() {
    syncGamepad();
    if (actionQueue.length === 0) return [];
    return actionQueue.splice(0, actionQueue.length);
  }

  function isDefendHeld() {
    syncGamepad();
    if (lastPadSnapshot?.defendHeld) {
      return true;
    }
    if (heldCodes.has('Digit2') || uiDefHoldUntil > performance.now()) {
      return true;
    }
    for (const btn of heldMouseButtons) {
      const btnName = BUTTON_KEY_BY_CODE[btn];
      if (btnName && mouseBinds[btnName] === '2') {
        return true;
      }
    }
    return false;
  }

  function isAimActive() {
    syncGamepad();
    // A pad player who lets go of the right stick aims by facing, never at a parked mouse cursor
    if (lastAimSource === 'pad') return Boolean(lastPadSnapshot?.aimActive);
    return Boolean((pointerInside && pointerNorm) || lastPadSnapshot?.aimActive);
  }

  function getAimWorld() {
    syncGamepad();
    if (lastAimSource === 'pad') {
      return lastPadSnapshot?.aimWorld ? { ...lastPadSnapshot.aimWorld } : null;
    }
    if (pointerInside && pointerNorm && canvas && camera && typeof camera.screenToWorld === 'function') {
      const sx = pointerNorm.nx * canvas.width;
      const sy = pointerNorm.ny * canvas.height;
      const world = camera.screenToWorld(sx, sy);
      if (world && Number.isFinite(world.wx) && Number.isFinite(world.wz)) {
        return { wx: world.wx, wz: world.wz };
      }
    }
    if (lastPadSnapshot?.aimWorld) {
      return { ...lastPadSnapshot.aimWorld };
    }
    return null;
  }

  function pushUiAction(key) {
    const mapped = normalizeActionKey(key);
    if (!mapped) return;
    if (mapped === '2') {
      uiDefHoldUntil = performance.now() + 340;
    } else if (mapped === '1' || mapped === '3' || mapped === '4' || mapped === '5') {
      uiDefHoldUntil = 0;
    }
    actionQueue.push(mapped);
  }

  function setMouseBinds(nextBinds) {
    mouseBinds = sanitizeBinds(nextBinds);
    heldMouseButtons.clear();
  }

  function getMouseBinds() {
    return { ...mouseBinds };
  }

  function pollGamepad(player = null) {
    return syncGamepad(player);
  }

  function isGamepadConnected() {
    return gamepad.isConnected();
  }

  function getGamepadName() {
    return gamepad.getName();
  }

  function rumble(strong = 0.5, weak = 0.3, durationMs = 110) {
    gamepad.rumble(strong, weak, durationMs);
  }

  function destroy() {
    destroyed = true;
    clearHeld();
    actionQueue.length = 0;
    gamepad.destroy?.();
    ac.abort();
  }

  return {
    getMoveVector,
    consumeActions,
    isDefendHeld,
    isAimActive,
    getAimWorld,
    pushUiAction,
    setMouseBinds,
    getMouseBinds,
    pollGamepad,
    isGamepadConnected,
    getGamepadName,
    rumble,
    destroy,
  };
}
