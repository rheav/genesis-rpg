import { createFx, PAL } from '../../../../vendor/pixelfx/src/core/index.js';
import * as acidSplashMod from '../../../../vendor/pixelfx/src/fx/nature/acid-splash.js';
import * as summonRiseMod from '../../../../vendor/pixelfx/src/fx/spawn/summon-rise.js';
import * as arrowMod from '../../../../vendor/pixelfx/src/fx/projectiles/arrow.js';
import * as heavyCleaveMod from '../../../../vendor/pixelfx/src/fx/melee/heavy-cleave.js';
import * as fireballMod from '../../../../vendor/pixelfx/src/fx/fire/fireball.js';
import * as smallExplosionMod from '../../../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import * as darkExplosionMod from '../../../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import * as poofMod from '../../../../vendor/pixelfx/src/fx/spawn/poof.js';
import * as hitSparkMod from '../../../../vendor/pixelfx/src/fx/impacts/hit-spark.js';
import { clampPosSafe, emitSfx, getZScale, snapYaw, spawnFloatingText, spawnWorldFx } from '../../skills.js';
import { Z_SCALE } from '../../../engine/camera.js';
import { mSeed } from '../ids.js';
import { makeAnglePair } from '../steering.js';
import { makeSkull } from '../factories/critters.js';
import { makeSkeleton } from '../factories/humanoids.js';

// Primary affix or a secondary one added by attachSingleEliteAffix
export const monsterHasAffix = (m, key) => m.affix === key || (Array.isArray(m.affixes) && m.affixes.includes(key));

export function dealMonsterDamage(m, baseDmg, fromWx, fromWz, ctx, player) {
  if (!player || player.hp <= 0) return false;
  const dmg = Math.max(1, Math.round(baseDmg));
  const hit = player.takeDamage(dmg, fromWx, fromWz, ctx, m);
  if (hit && m && m.isElite && m.hp > 0) {
    const hasAffix = (key) => monsterHasAffix(m, key);
    if (hasAffix('vampiric')) {
      const heal = Math.max(8, Math.round(dmg * 0.65));
      m.hp = Math.min(m.maxHp, m.hp + heal);
      spawnFloatingText(ctx, m.wx, m.wz, 28, `+${heal}`, false, PAL.blood);
    }
    if (hasAffix('frostbound')) {
      player.vx = (player.vx || 0) * 0.35;
      player.vz = (player.vz || 0) * 0.35;
      spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz, 10, { palette: PAL.ice });
    }
    if (hasAffix('volatile')) {
      spawnWorldFx(ctx, smallExplosionMod, player.wx, player.wz, 0, {
        size: 0.42,
        palette: PAL.fire,
      });
    }
  }
  return hit;
}

export function executeSkeletonCleave(m, st, player, ctx) {
  const zScale = getZScale(ctx);
  const cleaveAngle = Number.isFinite(st.yawAngle)
    ? st.yawAngle
    : snapYaw(Number.isFinite(m.yaw) ? m.yaw : st.dir < 0 ? Math.PI : 0);
  spawnWorldFx(ctx, heavyCleaveMod, m.wx, m.wz, 0, {
    flip: false,
    rotate2d: true,
    angle: cleaveAngle,
    pivotY: -18,
    palette: m.isMimic ? PAL.gold : PAL.blood,
  });
  emitSfx(ctx, 'swing', m.wx, 0);

  if (player && player.hp > 0 && (player.wy || 0) < 28) {
    const dx = player.wx - m.wx;
    const dz = player.wz - m.wz;
    const hitAng = Number.isFinite(st.angle) ? st.angle : st.dir < 0 ? Math.PI : 0;
    const fx = Math.cos(hitAng);
    const fz = Math.sin(hitAng);
    const scaledDz = dz / (zScale || Z_SCALE);
    const fwdProj = dx * fx + scaledDz * fz;
    const sidePerp = Math.abs(-dx * fz + scaledDz * fx);
    const legacyHit = dx * st.dir >= -8 && dx * st.dir <= 56 && Math.abs(dz) <= 24;
    if ((fwdProj >= -8 && fwdProj <= 58 && sidePerp <= 28) || (st.angle === undefined && legacyHit)) {
      const dmg = Math.round(22 * (m.damageMult || 1));
      dealMonsterDamage(m, dmg, m.wx, m.wz, ctx, player);
    }
  }
}

export function executeArcherShot(m, st, player, ctx, manager, zScale = Z_SCALE) {
  const dmgMult = m.damageMult || 1;
  const startWx = m.wx + m.face * 12;
  const startWz = m.wz;
  const tx = st.targetWx ?? player?.wx ?? m.wx + m.face * 140;
  const tz = st.targetWz ?? player?.wz ?? m.wz;
  const dx = tx - startWx;
  const dz = tz - startWz;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = 215;
  const vx = (dx / dist) * speed;
  const vz = (dz / dist) * speed;
  const { flip, angle } = makeAnglePair(vx, vz, zScale);
  const fx = createFx(arrowMod, {
    x: 0,
    y: 0,
    flip,
    angle,
    seed: mSeed(),
  });

  manager.projectiles.push({
    owner: 'enemy',
    kind: 'enemy-arrow',
    damage: Math.round(15 * dmgMult),
    palette: PAL.poison,
    wx: startWx,
    wz: startWz,
    wy: 22,
    vx,
    vz,
    radius: 7,
    shadowRadius: 5,
    traveled: 0,
    maxDist: 360,
    fxList: [{ fx }],
    onHit(target, c) {
      spawnWorldFx(c, hitSparkMod, this.wx, this.wz, 18, { palette: PAL.poison });
      if (target) {
        dealMonsterDamage(m, this.damage, this.wx, this.wz, c, target);
      }
    },
  });
  emitSfx(ctx, 'arrow', m.wx, 0);
}

export function executeSummonerSpell(m, st, player, ctx, manager, zScale = Z_SCALE) {
  const dmgMult = m.damageMult || 1;
  if (st.spell === 'summon') {
    m.summonsLeft = (m.summonsLeft ?? 6) - 1;
    const tx = st.targetWx;
    const tz = st.targetWz;
    const riseFx = spawnWorldFx(ctx, summonRiseMod, tx, tz, 0, {});
    riseFx?.update?.(0.45);
    emitSfx(ctx, 'magic', tx, 0);
    manager.timedEvents.push({
      timer: 0.75,
      fn: (c) => {
        if (!m || m.hp <= 0) return;
        const pos = clampPosSafe(tx, tz, 11, c);
        const waveApprox = Math.max(1, Math.round((dmgMult - 1) * 4) + 1);
        const pickSkeleton = Math.random() < 0.45;
        const minion = pickSkeleton
          ? makeSkeleton(pos.wx, pos.wz, waveApprox, {
              name: 'Risen Guard',
              levelScale: Math.max(0.85, dmgMult * 0.78),
            })
          : makeSkull(pos.wx, pos.wz, waveApprox, {
              name: 'Summoned Skull',
              levelScale: Math.max(0.85, dmgMult * 0.8),
            });
        minion.isSummoned = true;
        minion.summonOwnerId = m.id;
        minion.aggroed = true;
        minion.eventId = m.eventId || undefined;
        if (player) minion.face = player.wx >= minion.wx ? 1 : -1;
        manager.monsters.push(minion);
        spawnWorldFx(c, poofMod, minion.wx, minion.wz, 0, { palette: PAL.arcane });
      },
    });
    return;
  }

  // Dark Void bolt
  const startWx = m.wx + m.face * 14;
  const startWz = m.wz;
  const dx = (st.targetWx ?? player?.wx ?? startWx + m.face * 120) - startWx;
  const dz = (st.targetWz ?? player?.wz ?? startWz) - startWz;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = 165;
  const vx = (dx / dist) * speed;
  const vz = (dz / dist) * speed;
  const { flip, angle } = makeAnglePair(vx, vz, zScale);
  const fx = createFx(fireballMod, {
    x: 0,
    y: 0,
    flip,
    angle,
    palette: PAL.arcane,
    radius: 4.5,
    speed: 130,
    seed: mSeed(),
  });
  manager.projectiles.push({
    owner: 'enemy',
    kind: 'enemy-voidbolt',
    damage: Math.round(17 * dmgMult),
    palette: PAL.arcane,
    wx: startWx,
    wz: startWz,
    wy: 22,
    vx,
    vz,
    radius: 8,
    shadowRadius: 6,
    traveled: 0,
    maxDist: 320,
    fxList: [{ fx }],
    onHit(target, c) {
      spawnWorldFx(c, smallExplosionMod, this.wx, this.wz, 0, { size: 0.45, palette: PAL.arcane });
      if (target) {
        dealMonsterDamage(m, this.damage, this.wx, this.wz, c, target);
      }
    },
  });
  emitSfx(ctx, 'magic', m.wx, 0);
}

export function executeSlimeSplat(m, st, player, ctx, zScale = Z_SCALE) {
  const tx = st.targetWx ?? m.wx;
  const tz = st.targetWz ?? m.wz;
  const safe = clampPosSafe(tx, tz, m.radius || 11, ctx);
  m.wx = safe.wx;
  m.wz = safe.wz;
  spawnWorldFx(ctx, acidSplashMod, tx, tz + 1, 0, {});
  emitSfx(ctx, 'slime', tx, 0);
  if (player && player.hp > 0 && (player.wy || 0) < 28) {
    const d = Math.hypot(player.wx - tx, (player.wz - tz) / zScale);
    if (d <= (st.radius || 42) + 8) {
      dealMonsterDamage(m, Math.round(14 * (m.damageMult || 1)), tx, tz, ctx, player);
    }
  }
}

export function executeCultistSpell(m, st, player, ctx, manager, zScale = Z_SCALE) {
  const dmgMult = m.damageMult || 1;
  if (st.spell === 'void-circle') {
    const tx = st.targetWx;
    const tz = st.targetWz;
    spawnWorldFx(ctx, darkExplosionMod, tx, tz, 0, {});
    emitSfx(ctx, 'explosion', tx, 0);
    manager.timedEvents.push({
      timer: 0.52,
      fn: (c) => {
        c?.addShake?.(2.6, 0.22);
        if (!player || player.hp <= 0) return;
        const dx = player.wx - tx;
        const dz = player.wz - tz;
        if (Math.hypot(dx, dz / getZScale(c)) <= 42 && (player.wy || 0) < 30) {
          dealMonsterDamage(m, Math.round(24 * dmgMult), tx, tz, c, player);
        }
      },
    });
    return;
  }

  // Fire bolt projectile (reflectable by Knight Parry / Mirror Aegis)
  const startWx = m.wx + m.face * 14;
  const startWz = m.wz;
  const dx = st.targetWx - startWx;
  const dz = st.targetWz - startWz;
  const dist = Math.hypot(dx, dz) || 1;
  const speed = 158;
  const vx = (dx / dist) * speed;
  const vz = (dz / dist) * speed;
  const { flip, angle } = makeAnglePair(vx, vz, zScale);
  const fx = createFx(fireballMod, {
    x: 0,
    y: 0,
    flip,
    angle,
    radius: 4.5,
    speed: 120,
    seed: mSeed(),
  });

  manager.projectiles.push({
    owner: 'enemy',
    kind: 'enemy-fireball',
    damage: Math.round(16 * dmgMult),
    palette: PAL.fire,
    wx: startWx,
    wz: startWz,
    wy: 22,
    vx,
    vz,
    radius: 8,
    shadowRadius: 6,
    traveled: 0,
    maxDist: 300,
    fxList: [{ fx }],
    onHit(target, c) {
      spawnWorldFx(c, smallExplosionMod, this.wx, this.wz, 0, { size: 0.45 });
      if (target) {
        dealMonsterDamage(m, this.damage, this.wx, this.wz, c, target);
      } else {
        spawnWorldFx(c, hitSparkMod, this.wx, this.wz, 0, { height: 20, palette: PAL.fire });
      }
    },
  });
  emitSfx(ctx, 'fireball', m.wx, 0);
}
