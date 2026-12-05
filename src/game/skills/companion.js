import { PAL, createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as wispMod from '../../../vendor/pixelfx/src/fx/critters/wisp.js';
import * as birdMod from '../../../vendor/pixelfx/src/fx/critters/bird.js';
import * as batMod from '../../../vendor/pixelfx/src/fx/critters/bat.js';
import { emitSfx, getCombatWorld, getZScale, seed } from './world.js';
import { applyDamageToMonster } from './damage.js';
import { VOID_PAL } from './palettes.js';

export function createPlayerCompanion(heroId = 'knight', wx = 580, wz = 220) {
  let kind = 'squire';
  let name = 'Golden Squire';
  let fx;
  let wy = 14;
  if (heroId === 'mage') {
    kind = 'wisp';
    name = 'Arcane Wisp';
    wy = 22;
    fx = createFx(wispMod, {
      x: 0,
      y: 0,
      palette: ['#180b33', '#301259', '#4f1d8c', '#7c3aed', '#a855f7', '#e9d5ff', '#ffffff'],
      hover: 18,
      light: 0.34,
      seed: seed(),
    });
  } else if (heroId === 'ranger') {
    kind = 'hawk';
    name = 'Shadow Hawk';
    wy = 24;
    fx = createFx(birdMod, {
      x: 0,
      y: 0,
      palette: ['#120e0b', '#362417', '#5c3d24', '#8a5d36', '#b88652', '#e0be8c', '#fff4dc'],
      breast: ['#24120c', '#6e2816', '#b84b24', '#f08a42'],
      light: 0.34,
      seed: seed(),
    });
  } else if (heroId === 'paladin') {
    kind = 'seraph';
    name = 'Celestial Seraph';
    wy = 22;
    fx = createFx(birdMod, {
      x: 0,
      y: 0,
      palette: ['#4b3917', '#8f6c28', '#d4a644', '#f4dc8a', '#fbf7ee', '#ffffff', '#ffffff'],
      breast: ['#85601d', '#d4a644', '#ffe485', '#fff9db'],
      light: 0.34,
      seed: seed(),
    });
  } else if (heroId === 'necromancer') {
    kind = 'raven';
    name = 'Plague Raven';
    wy = 24;
    fx = createFx(batMod, {
      x: 0,
      y: 0,
      palette: ['#090612', '#1b1130', '#3a225c', '#5b3986', '#8a5ec2', '#b678ff', '#e4d4ff'],
      eyes: ['#0d2e22', '#2d855c', '#6ae696', '#e8fff0'],
      light: 0.34,
      seed: seed(),
    });
  } else if (heroId === 'cleric') {
    kind = 'dove';
    name = 'Solar Dove';
    wy = 24;
    fx = createFx(birdMod, {
      x: 0,
      y: 0,
      palette: ['#5c3d16', '#9e7024', '#d4a644', '#f2da88', '#fbf7ee', '#ffffff', '#ffffff'],
      breast: ['#2c68a3', '#4ea8de', '#ffd859', '#fff4cc'],
      light: 0.34,
      seed: seed(),
    });
  } else {
    wy = 16;
    fx = createFx(wispMod, {
      x: 0,
      y: 0,
      palette: ['#1c1824', '#3a3448', '#68748f', '#b8862a', '#e8c468', '#fff4cc', '#ffffff'],
      hover: 14,
      light: 0.32,
      seed: seed(),
    });
  }

  return {
    kind,
    name,
    wx: wx - 20,
    wz: wz - 12,
    wy,
    face: 1,
    cooldown: 4.0,
    assistInterval:
      kind === 'squire' ? 15.0 : kind === 'seraph' || kind === 'raven' || kind === 'dove' ? 14.5 : 14.0,
    fx,
    fxList: [{ fx, ox: 0, oz: 0, oy: 0 }],
  };
}

export function updatePlayerCompanion(player, dt, ctx = null) {
  const comp = player?.companion;
  if (!comp || !dt) return;

  comp.fx?.update?.(dt);
  const targetWx = player.wx - (player.face || 1) * 22;
  const targetWz = player.wz - 10;
  const t = 1 - Math.exp(-7 * dt);
  comp.wx += (targetWx - comp.wx) * t;
  comp.wz += (targetWz - comp.wz) * t;
  comp.face = player.face || 1;
  if (comp.fx?.options && 'flip' in comp.fx.options) {
    comp.fx.options.flip = comp.face < 0;
  }

  if (player.hp <= 0) return;
  comp.cooldown = Math.max(0, (comp.cooldown || 0) - dt);
  if (comp.cooldown > 0) return;

  const { monsters } = getCombatWorld(ctx);
  if (!Array.isArray(monsters) || monsters.length === 0) return;

  const maxRange = comp.kind === 'squire' ? 145 : comp.kind === 'seraph' ? 165 : 175;
  const zs = getZScale(ctx);
  let target = null;
  let bestScore = Infinity;
  for (const m of monsters) {
    if (!m || m.hp <= 0) continue;
    const engaged =
      m.kind === 'dummy'
        ? (m.lastHitAge ?? 99) < 5
        : Boolean(m.aggroed && ((player.lastAttackAge ?? 99) < 7 || (m.lastHitAge ?? 99) < 7));
    if (!engaged) continue;
    const d = Math.hypot(m.wx - player.wx, (m.wz - player.wz) / zs);
    // Seraph prioritizes Undead targets first within tactical support range
    const score = comp.kind === 'seraph' && m.isUndead ? d - 1000 : d;
    if (d <= maxRange && score < bestScore) {
      bestScore = score;
      target = m;
    }
  }
  if (!target) return;

  comp.cooldown =
    comp.assistInterval ||
    (comp.kind === 'squire' ? 15.0 : comp.kind === 'seraph' || comp.kind === 'raven' || comp.kind === 'dove' ? 14.5 : 14.0);
  comp.face = target.wx >= comp.wx ? 1 : -1;

  if (comp.kind === 'raven') {
    applyDamageToMonster(
      target,
      4,
      {
        player,
        fromWx: comp.wx,
        fromWz: comp.wz,
        knockback: 10,
        critChance: 0,
        skipUpgradeScale: true,
        noProc: true,
        isSpell: true,
        silent: true,
        palette: VOID_PAL,
      },
      ctx
    );
    if (target.hp > 0 && target.statusesMap) {
      for (const k of ['blighted', 'poisoned', 'cursed']) {
        if (target.statusesMap[k]) {
          target.statusesMap[k].timer += 1.0;
        }
      }
    }
    emitSfx(ctx, 'darkCast', comp.wx, 0);
  } else if (comp.kind === 'dove') {
    if (player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + 4);
      emitSfx(ctx, 'holyChime', comp.wx, 0);
    }
  } else if (comp.kind === 'seraph') {
    player.resource = Math.min(player.maxResource, player.resource + 4);
    emitSfx(ctx, 'hit', target.wx, 0);
  } else if (comp.kind === 'squire') {
    if (player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + 4);
      emitSfx(ctx, 'hit', comp.wx, 0);
    }
  } else if (comp.kind === 'wisp') {
    player.resource = Math.min(player.maxResource, player.resource + 4);
    applyDamageToMonster(
      target,
      5,
      {
        player,
        fromWx: comp.wx,
        fromWz: comp.wz,
        knockback: 10,
        critChance: 0,
        skipUpgradeScale: true,
        noProc: true,
        isSpell: true,
        silent: true,
        palette: PAL.ice,
      },
      ctx
    );
    emitSfx(ctx, 'magic', comp.wx, 0);
  } else {
    player.resource = Math.min(player.maxResource, player.resource + 3);
    applyDamageToMonster(
      target,
      5,
      {
        player,
        fromWx: comp.wx,
        fromWz: comp.wz,
        knockback: 12,
        critChance: 0,
        element: 'physical',
        skipUpgradeScale: true,
        noProc: true,
        silent: true,
        palette: PAL.blood,
      },
      ctx
    );
    emitSfx(ctx, 'dagger', target.wx, 0);
  }
}
