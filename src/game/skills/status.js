import { createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as freezeMod from '../../../vendor/pixelfx/src/fx/ice/freeze.js';
import { getActorDescForMonster } from './actors.js';
import { seed } from './world.js';

const SILENT_STATUS_FX = Object.freeze({
  update() {},
  draw() {},
  stop() {},
  done() {
    return false;
  },
});

function setMonsterStatusSkin(m, skinName, durSec = 1.2) {
  if (!m) return;
  m.skin = skinName;
  m.skinTimer = Math.max(m.skinTimer || 0, Math.min(durSec, 1.4));
  m.skinAlpha = 0.48;
}

/**
 * Apply a status effect (`burning`, `frozen`, `stunned`) to a monster.
 */
export function applyStatusToMonster(m, statusName, duration, ctx, statusOpts = {}) {
  if (!m || m.hp <= 0) return;
  if (!m.statusesMap) m.statusesMap = {};

  if (statusName === 'burning') {
    const existing = m.statusesMap.burning;
    setMonsterStatusSkin(m, 'char', duration);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      return;
    }
    m.statusesMap.burning = { timer: duration, tickTimer: 0.55, fx: SILENT_STATUS_FX };
  } else if (statusName === 'frozen') {
    const existing = m.statusesMap.frozen;
    m.telegraph = null;
    m.attackState = null;
    m.skin = 'ice';
    m.skinAlpha = 0.65;
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      existing.solidTimer = Math.max(existing.solidTimer, Math.max(0, duration - 0.8));
      return;
    }
    const actorDesc = getActorDescForMonster(m);
    const fx = createFx(freezeMod, { x: 0, y: 0, actor: actorDesc, light: 0.35, seed: seed() });
    // Advance past brief ground snap so crystal climb starts immediately
    fx.update(0.14);
    m.statusesMap.frozen = {
      timer: duration,
      solidTimer: Math.max(0.8, duration - 0.8),
      fx,
    };
    m.fxList.push({ fx, tag: 'status-frozen' });
  } else if (statusName === 'stunned' || statusName === 'electrified') {
    const isElectric = Boolean(statusName === 'electrified' || statusOpts?.electrified);
    const existing = m.statusesMap.stunned;
    m.telegraph = null;
    m.attackState = null;
    setMonsterStatusSkin(m, isElectric ? 'shock' : 'holy', duration);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      if (isElectric) existing.electrified = true;
      return;
    }
    m.statusesMap.stunned = { timer: duration, fx: SILENT_STATUS_FX, electrified: isElectric };
  } else if (statusName === 'bleeding') {
    const existing = m.statusesMap.bleeding;
    setMonsterStatusSkin(m, 'red', duration);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      existing.stacks = Math.min(3, (existing.stacks || 1) + 1);
      return;
    }
    m.statusesMap.bleeding = { timer: duration, tickTimer: 0.45, stacks: 1, fx: SILENT_STATUS_FX };
  } else if (statusName === 'poisoned') {
    const existing = m.statusesMap.poisoned;
    setMonsterStatusSkin(m, 'poison', duration);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      existing.stacks = Math.min(3, (existing.stacks || 1) + 1);
      return;
    }
    m.statusesMap.poisoned = { timer: duration, tickTimer: 0.5, stacks: 1, fx: SILENT_STATUS_FX };
  } else if (statusName === 'blighted') {
    const existing = m.statusesMap.blighted;
    setMonsterStatusSkin(m, 'poison', duration);
    if (existing) {
      // A source capped at N stacks (Skull Bolt, Miasma) neither raises nor prolongs a stronger blight
      const cap = Math.min(4, statusOpts?.maxStacks || 4);
      if ((existing.stacks || 1) > cap) return;
      existing.timer = Math.max(existing.timer, duration);
      existing.stacks = Math.min(cap, (existing.stacks || 1) + 1);
      return;
    }
    m.statusesMap.blighted = { timer: duration, tickTimer: 0.5, stacks: 1, fx: SILENT_STATUS_FX };
  } else if (statusName === 'cursed') {
    const existing = m.statusesMap.cursed;
    setMonsterStatusSkin(m, 'shadow', duration);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      return;
    }
    m.statusesMap.cursed = { timer: duration, stacks: 1, fx: SILENT_STATUS_FX };
  } else if (statusName === 'searing') {
    const existing = m.statusesMap.searing;
    setMonsterStatusSkin(m, 'holy', 0.85);
    if (existing) {
      existing.timer = Math.max(existing.timer, duration);
      existing.stacks = Math.min(3, (existing.stacks || 1) + 1);
      return;
    }
    m.statusesMap.searing = { timer: duration, stacks: 1, fx: null };
  }
  void ctx;
}

export function clearMonsterStatus(m, statusName) {
  if (!m?.statusesMap?.[statusName]) return false;
  delete m.statusesMap[statusName];
  const tag = `status-${statusName}`;
  if (Array.isArray(m.fxList)) {
    for (const e of m.fxList) {
      if (e.tag === tag) e.fx?.stop?.();
    }
    m.fxList = m.fxList.filter((e) => e.tag !== tag);
  }
  if (statusName === 'frozen') {
    m.skin = null;
    m.skinAlpha = 0;
    m.skinTimer = 0;
    m.targetObj?.hit?.({ skin: undefined });
  }
  return true;
}
