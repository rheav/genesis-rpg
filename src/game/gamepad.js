// Native Web Gamepad API controller supporting remappable Xbox ("standard" mapping) + dual-rumble.
import { DEFAULT_GAMEPAD_BINDS, sanitizeGamepadBinds } from './storage.js';

const LEFT_DEADZONE = 0.16;
const RIGHT_DEADZONE = 0.18;
const GAMEPAD_BUTTON_COUNT = 16;

function applyRadialDeadzone(x, y, deadzone) {
  const nx = Number.isFinite(x) ? x : 0;
  const ny = Number.isFinite(y) ? y : 0;
  const mag = Math.hypot(nx, ny);
  if (!Number.isFinite(mag) || mag <= deadzone) {
    return { x: 0, y: 0, mag: 0 };
  }
  const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
  return {
    x: (nx / mag) * scaled,
    y: (ny / mag) * scaled,
    mag: scaled,
  };
}

function thresholdForButton(btnIndex) {
  return btnIndex === 6 || btnIndex === 7 ? 0.35 : 0.5;
}

function isBtnDown(btn, threshold = 0.5) {
  if (btn == null) return false;
  if (typeof btn === 'number') return btn > threshold;
  const val = Number.isFinite(btn.value) ? btn.value : btn.pressed ? 1 : 0;
  return Boolean(btn.pressed && threshold >= 0.5) || val > threshold;
}

const ACTION_BIND_ENTRIES = [
  ['attack', '1'],
  ['defend', '2'],
  ['skill3', '3'],
  ['skill4', '4'],
  ['skill5', '5'],
  ['interact', 'interact'],
  ['toggleStance', 'toggleStance'],
  ['potionHp', 'potionHp'],
  ['potionMp', 'potionMp'],
  ['toggleSprint', 'toggleSprint'],
  ['toggleInventory', 'toggleInventory'],
  ['toggleMap', 'toggleMap'],
  ['back', 'back'],
];

// Menus use the fixed Xbox layout (src/ui/pad-nav.js), whatever the combat binds are
const NAV_BUTTONS = [
  [12, 'navUp'],
  [13, 'navDown'],
  [14, 'navLeft'],
  [15, 'navRight'],
  [0, 'navConfirm'],
];

/**
 * Create a zero-dependency Web Gamepad controller with remappable Xbox button binds.
 */
export function createGamepadController(initialBinds = DEFAULT_GAMEPAD_BINDS) {
  let currentBinds = sanitizeGamepadBinds(initialBinds);
  const prevState = new Map();
  const prevCaptureDown = new Array(GAMEPAD_BUTTON_COUNT).fill(false);
  const suppressedUntilRelease = new Set();
  let capturing = false;
  let connected = false;
  let activeIndex = -1;
  let padName = '';
  let lastMove = { moveX: 0, moveZ: 0 };
  let lastAimWorld = null;
  let lastAimActive = false;
  let lastDefendHeld = false;
  let destroyed = false;

  function findActiveGamepad() {
    if (destroyed || typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    try {
      const pads = navigator.getGamepads() || [];
      let fallback = null;
      for (let i = 0; i < pads.length; i++) {
        const gp = pads[i];
        if (!gp || !gp.connected) continue;
        if (gp.mapping === 'standard') return gp;
        if (!fallback) fallback = gp;
      }
      return fallback;
    } catch {
      return null;
    }
  }

  function syncConnection(gp) {
    if (!gp) {
      if (connected) {
        prevState.clear();
        prevCaptureDown.fill(false);
        suppressedUntilRelease.clear();
      }
      connected = false;
      activeIndex = -1;
      padName = '';
      return false;
    }
    connected = true;
    activeIndex = gp.index ?? 0;
    padName = String(gp.id || 'Xbox Controller');
    return true;
  }

  function setBinds(binds = {}) {
    currentBinds = sanitizeGamepadBinds(binds);
    prevState.clear();
    return getBinds();
  }

  function getBinds() {
    return { ...currentBinds };
  }

  function getStatus() {
    const gp = findActiveGamepad();
    syncConnection(gp);
    return {
      connected,
      name: padName,
      index: activeIndex,
    };
  }

  function readCapturePress() {
    capturing = true;
    const gp = findActiveGamepad();
    if (!syncConnection(gp)) {
      return null;
    }
    const buttons = gp.buttons || [];
    let pressed = null;
    for (let idx = 0; idx < GAMEPAD_BUTTON_COUNT; idx++) {
      const down = isBtnDown(buttons[idx], thresholdForButton(idx));
      const wasDown = prevCaptureDown[idx];
      prevCaptureDown[idx] = down;
      if (down) {
        suppressedUntilRelease.add(idx);
      } else {
        suppressedUntilRelease.delete(idx);
      }
      if (pressed === null && down && !wasDown) {
        pressed = idx;
      }
    }
    if (pressed !== null) {
      prevState.clear();
    }
    return pressed;
  }

  function edgeTrigger(key, btnIdx, down, queue, action) {
    const wasDown = Boolean(prevState.get(key));
    prevState.set(key, down);
    if (down && !wasDown && !suppressedUntilRelease.has(btnIdx)) {
      queue.push(action);
    }
  }

  function poll(player = null, _camera = null) {
    const gp = findActiveGamepad();
    if (capturing) {
      capturing = false;
      prevState.clear();
      prevCaptureDown.fill(false);
    }
    if (!syncConnection(gp)) {
      lastMove = { moveX: 0, moveZ: 0 };
      lastAimWorld = null;
      lastAimActive = false;
      lastDefendHeld = false;
      return {
        connected: false,
        name: '',
        moveX: 0,
        moveZ: 0,
        defendHeld: false,
        actions: [],
        aimWorld: null,
        aimActive: false,
      };
    }

    const axes = gp.axes || [];
    const buttons = gp.buttons || [];
    const actions = [];

    for (const btnIdx of Array.from(suppressedUntilRelease)) {
      if (!isBtnDown(buttons[btnIdx], thresholdForButton(btnIdx))) {
        suppressedUntilRelease.delete(btnIdx);
      }
    }

    const left = applyRadialDeadzone(axes[0], axes[1], LEFT_DEADZONE);
    lastMove = { moveX: left.x, moveZ: left.y };

    const right = applyRadialDeadzone(axes[2], axes[3], RIGHT_DEADZONE);
    lastAimActive = right.mag > 0;
    if (lastAimActive && player && Number.isFinite(player.wx) && Number.isFinite(player.wz)) {
      lastAimWorld = {
        wx: player.wx + right.x * 165,
        wz: player.wz + right.y * 165,
      };
    } else if (!lastAimActive) {
      lastAimWorld = null;
    }

    // A button still held when a remap capture starts (the A that opened it) is not taken as the new bind
    for (let i = 0; i < GAMEPAD_BUTTON_COUNT; i++) {
      prevCaptureDown[i] = isBtnDown(buttons[i], thresholdForButton(i));
    }

    // Nav first: the A that opens an NPC must not also press a button in the dialog it opened
    for (const [btnIdx, navAction] of NAV_BUTTONS) {
      edgeTrigger(`nav${btnIdx}`, btnIdx, isBtnDown(buttons[btnIdx]), actions, navAction);
    }

    const defIdx = currentBinds.defend;
    const defDown = isBtnDown(buttons[defIdx], thresholdForButton(defIdx));
    lastDefendHeld = defDown && !suppressedUntilRelease.has(defIdx);

    for (let i = 0; i < ACTION_BIND_ENTRIES.length; i++) {
      const [bindKey, actionName] = ACTION_BIND_ENTRIES[i];
      const btnIdx = currentBinds[bindKey];
      const down = isBtnDown(buttons[btnIdx], thresholdForButton(btnIdx));
      edgeTrigger(bindKey, btnIdx, down, actions, actionName);
    }

    return {
      connected: true,
      name: padName,
      moveX: lastMove.moveX,
      moveZ: lastMove.moveZ,
      defendHeld: lastDefendHeld,
      actions,
      aimWorld: lastAimWorld ? { ...lastAimWorld } : null,
      aimActive: lastAimActive,
    };
  }

  function rumble(strong = 0.5, weak = 0.3, durationMs = 110) {
    if (destroyed) return;
    const gp = findActiveGamepad();
    const actuator = gp?.vibrationActuator;
    if (!actuator || typeof actuator.playEffect !== 'function') return;

    const strongMag = Math.max(0, Math.min(1, Number.isFinite(strong) ? strong : 0.5));
    const weakMag = Math.max(0, Math.min(1, Number.isFinite(weak) ? weak : 0.3));
    const dur = Math.max(20, Math.min(1500, Math.round(Number.isFinite(durationMs) ? durationMs : 110)));

    try {
      actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: dur,
          weakMagnitude: weakMag,
          strongMagnitude: strongMag,
        })
        ?.catch?.(() => {});
    } catch {
      // Safe fallback on unsupported browsers/devices
    }
  }

  function destroy() {
    destroyed = true;
    capturing = false;
    prevState.clear();
    prevCaptureDown.fill(false);
    suppressedUntilRelease.clear();
    connected = false;
    activeIndex = -1;
    padName = '';
  }

  return {
    poll,
    setBinds,
    getBinds,
    getStatus,
    readCapturePress,
    isConnected: () => connected,
    getName: () => padName,
    getActiveIndex: () => activeIndex,
    rumble,
    destroy,
  };
}
