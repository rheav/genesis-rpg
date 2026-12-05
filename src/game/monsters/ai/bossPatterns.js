import { createFx, PAL } from '../../../../vendor/pixelfx/src/core/index.js';
import * as heavyCleaveMod from '../../../../vendor/pixelfx/src/fx/melee/heavy-cleave.js';
import * as fireballMod from '../../../../vendor/pixelfx/src/fx/fire/fireball.js';
import * as smallExplosionMod from '../../../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import * as meteorMod from '../../../../vendor/pixelfx/src/fx/fire/meteor.js';
import * as flamePillarMod from '../../../../vendor/pixelfx/src/fx/fire/flame-pillar.js';
import * as lightningStrikeMod from '../../../../vendor/pixelfx/src/fx/lightning/lightning-strike.js';
import { clampPosSafe, emitSfx, getZScale, snapYaw, spawnWorldFx } from '../../skills.js';
import { Z_SCALE } from '../../../engine/camera.js';
import { mSeed } from '../ids.js';
import { makeAnglePair } from '../steering.js';

export function spawnBossProjectile(m, angle, speed, damage, pal, ctx, manager, zScale = Z_SCALE) {
  const startWx = m.wx + Math.cos(angle) * 16;
  const startWz = m.wz + Math.sin(angle) * 12;
  const vx = Math.cos(angle) * speed;
  const vz = Math.sin(angle) * speed;
  const { flip, angle: visualAngle } = makeAnglePair(vx, vz, zScale);
  const fx = createFx(fireballMod, {
    x: 0,
    y: 0,
    flip,
    angle: visualAngle,
    palette: pal,
    radius: 5,
    speed: 140,
    seed: mSeed(),
  });
  manager.projectiles.push({
    owner: 'enemy',
    kind: 'boss-bolt',
    damage,
    palette: pal,
    wx: startWx,
    wz: startWz,
    wy: 22,
    vx,
    vz,
    radius: 10,
    shadowRadius: 7,
    traveled: 0,
    maxDist: 360,
    fxList: [{ fx }],
    onHit(target, c) {
      spawnWorldFx(c, smallExplosionMod, this.wx, this.wz, 0, { size: 0.52, palette: pal });
      if (target) {
        target.takeDamage(damage, this.wx, this.wz, c, m);
      }
    },
  });
}

export function executeBossPattern(m, st, player, ctx, manager, zScale = Z_SCALE) {
  const enragedMult = (m.enraged ? 1.2 : 1.0) * (m.damageMult || 1);

  if (st.pattern === 'sweeping-cone') {
    const cleaveAngle = Number.isFinite(st.yawAngle)
      ? st.yawAngle
      : snapYaw(Math.atan2(Math.sin(st.angle) * zScale, Math.cos(st.angle)));
    spawnWorldFx(ctx, heavyCleaveMod, m.wx, m.wz, 0, {
      flip: false,
      rotate2d: true,
      angle: cleaveAngle,
      pivotY: -18,
      palette: m.bossType === 'overlord' ? PAL.volt : PAL.blood,
    });
    emitSfx(ctx, 'groundPound', m.wx, 0);
    ctx?.addShake?.(3.8, 0.25);

    if (player && player.hp > 0 && (player.wy || 0) < 30) {
      const dx = player.wx - m.wx;
      const dz = (player.wz - m.wz) / zScale;
      const dist = Math.hypot(dx, dz);
      if (dist <= st.radius) {
        const angDiff = Math.abs(
          Math.atan2(
            Math.sin(Math.atan2(dz, dx) - st.angle),
            Math.cos(Math.atan2(dz, dx) - st.angle)
          )
        );
        if (angDiff <= 0.98) {
          player.takeDamage(Math.round(28 * enragedMult), m.wx, m.wz, ctx, m);
        }
      }
    }

    if (m.bossType === 'overlord') {
      spawnBossProjectile(m, st.angle - 0.16, 210, Math.round(18 * enragedMult), PAL.volt, ctx, manager, zScale);
      spawnBossProjectile(m, st.angle + 0.16, 210, Math.round(18 * enragedMult), PAL.volt, ctx, manager, zScale);
    }
    return;
  }

  if (st.pattern === 'expanding-ring') {
    const pal = m.bossType === 'lich' ? PAL.ice : m.bossType === 'overlord' ? PAL.volt : PAL.fire;
    spawnWorldFx(ctx, smallExplosionMod, m.wx, m.wz, 0, { size: 1.05, palette: pal });
    emitSfx(ctx, 'explosion', m.wx, 0);
    ctx?.addShake?.(4.5, 0.34);

    if (player && player.hp > 0 && (player.wy || 0) < 32) {
      const dist = Math.hypot(player.wx - m.wx, (player.wz - m.wz) / zScale);
      if (dist <= st.radius) {
        player.takeDamage(Math.round(30 * enragedMult), m.wx, m.wz, ctx, m);
      }
    }
    return;
  }

  if (st.pattern === 'frost-volley') {
    const count = m.enraged ? 5 : 3;
    const span = m.enraged ? 0.85 : 0.56;
    for (let k = 0; k < count; k++) {
      const offset = count === 1 ? 0 : (k / (count - 1) - 0.5) * span;
      spawnBossProjectile(
        m,
        st.angle + offset,
        m.enraged ? 215 : 185,
        Math.round(18 * enragedMult),
        PAL.ice,
        ctx,
        manager,
        zScale
      );
    }
    emitSfx(ctx, 'frost', m.wx, 0);
    return;
  }

  if (st.pattern === 'meteor-barrage') {
    const count = m.enraged ? 5 : 3;
    for (let k = 0; k < count; k++) {
      const delay = k * 0.28;
      manager.timedEvents.push({
        timer: delay,
        fn: (c) => {
          if (m.hp <= 0) return;
          const base = player && player.hp > 0 ? player : { wx: st.targetWx, wz: st.targetWz };
          const spreadX = k === 0 ? 0 : (Math.random() - 0.5) * 150;
          const spreadZ = k === 0 ? 0 : (Math.random() - 0.5) * 90;
          const spot = clampPosSafe(base.wx + spreadX, base.wz + spreadZ, 12, c);
          spawnWorldFx(c, meteorMod, spot.wx, spot.wz, 0, { palette: PAL.fire });
          emitSfx(c, 'fireball', spot.wx, 0);
          manager.timedEvents.push({
            timer: 0.62,
            fn: (cc) => {
              spawnWorldFx(cc, smallExplosionMod, spot.wx, spot.wz, 0, { size: 0.72, palette: PAL.fire });
              emitSfx(cc, 'explosion', spot.wx, 0);
              cc?.addShake?.(3.2, 0.22);
              if (!player || player.hp <= 0 || (player.wy || 0) >= 32) return;
              const d = Math.hypot(player.wx - spot.wx, (player.wz - spot.wz) / getZScale(cc));
              if (d <= 50) {
                player.takeDamage(Math.round(25 * enragedMult), spot.wx, spot.wz, cc, m);
              }
            },
          });
        },
      });
    }
    return;
  }

  if (st.pattern === 'pillar-barrage') {
    const count = m.enraged ? 4 : 3;
    for (let k = 0; k < count; k++) {
      const delay = k * 0.3;
      manager.timedEvents.push({
        timer: delay,
        fn: (c) => {
          if (m.hp <= 0) return;
          const base = player && player.hp > 0 ? player : { wx: st.targetWx, wz: st.targetWz };
          const ox = k === 0 ? 0 : (Math.random() - 0.5) * 130;
          const oz = k === 0 ? 0 : (Math.random() - 0.5) * 80;
          const spot = clampPosSafe(base.wx + ox, base.wz + oz, 12, c);
          spawnWorldFx(c, flamePillarMod, spot.wx, spot.wz, 0, { palette: PAL.ice });
          emitSfx(c, 'frost', spot.wx, 0);
          manager.timedEvents.push({
            timer: 0.56,
            fn: (cc) => {
              emitSfx(cc, 'shatter', spot.wx, 0);
              cc?.addShake?.(3.0, 0.22);
              if (!player || player.hp <= 0 || (player.wy || 0) >= 34) return;
              const d = Math.hypot(player.wx - spot.wx, (player.wz - spot.wz) / getZScale(cc));
              if (d <= 46) {
                player.takeDamage(Math.round(24 * enragedMult), spot.wx, spot.wz, cc, m);
              }
            },
          });
        },
      });
    }
    return;
  }

  if (st.pattern === 'storm-barrage') {
    const count = m.enraged ? 5 : 3;
    for (let k = 0; k < count; k++) {
      const delay = k * 0.25;
      manager.timedEvents.push({
        timer: delay,
        fn: (c) => {
          if (m.hp <= 0) return;
          const base = player && player.hp > 0 ? player : { wx: st.targetWx, wz: st.targetWz };
          const ox = k === 0 ? 0 : (Math.random() - 0.5) * 145;
          const oz = k === 0 ? 0 : (Math.random() - 0.5) * 85;
          const spot = clampPosSafe(base.wx + ox, base.wz + oz, 12, c);
          spawnWorldFx(c, lightningStrikeMod, spot.wx, spot.wz, 0, { palette: PAL.volt });
          manager.timedEvents.push({
            timer: 0.76,
            fn: (cc) => {
              emitSfx(cc, 'lightning', spot.wx, 0);
              cc?.addShake?.(3.4, 0.22);
              if (!player || player.hp <= 0 || (player.wy || 0) >= 32) return;
              const d = Math.hypot(player.wx - spot.wx, (player.wz - spot.wz) / getZScale(cc));
              if (d <= 46) {
                player.takeDamage(Math.round(26 * enragedMult), spot.wx, spot.wz, cc, m);
              }
            },
          });
        },
      });
    }
  }
}
