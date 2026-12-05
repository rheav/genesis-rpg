import { PAL, createFx, poseAt } from '../../../../vendor/pixelfx/src/core/index.js';
import * as fireballThrowMod from '../../../../vendor/pixelfx/src/fx/moves/fireball-throw.js';
import * as frostNovaMod from '../../../../vendor/pixelfx/src/fx/ice/frost-nova.js';
import * as fireTornadoMod from '../../../../vendor/pixelfx/src/fx/fire/fire-tornado.js';
import * as meteorCallMod from '../../../../vendor/pixelfx/src/fx/moves/meteor-call.js';
import * as meteorMod from '../../../../vendor/pixelfx/src/fx/fire/meteor.js';
import * as blizzardVortexMod from '../../../../vendor/pixelfx/src/fx/ice/blizzard-vortex.js';
import * as iceLanceMod from '../../../../vendor/pixelfx/src/fx/ice/ice-lance.js';
import { clampPosSafe, emitSfx, getCombatWorld, getZScale, seed, spawnWorldFx, syncPlayerYawFromAim } from '../world.js';
import { cleanPose } from '../actors.js';
import { findBestAimPoint, getPlayerAimVector } from '../aim.js';
import { hitMonstersInBox, spawnScorchedPool } from '../damage.js';
import { spawnMageProjectile } from '../projectiles.js';

export function startMageFireTornado(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 320);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'fire-tornado',
    elapsed: 0,
    duration: 0.42,
    cancelAt: 0.34,
    aim,
    spawned: false,
  };
  emitSfx(ctx, 'fireball', player.wx, player.combo || 0);
  return true;
}

export function startMageMeteorCall(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 340);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const clamped = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 135,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 120,
    24,
    ctx
  );
  const zs = getZScale(ctx);
  const mdx = clamped.wx - player.wx;
  const mdz = clamped.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(mdx, mdz) > 6 ? Math.atan2(mdz * zs, mdx) : aim.angle);
  const mFx = spawnWorldFx(ctx, meteorMod, clamped.wx, clamped.wz, 0, { palette: PAL.fire, light: 0.4 });
  mFx?.update?.(0.35);
  player.action = {
    kind: 'skill',
    id: 'meteor-call',
    elapsed: 0,
    actT: 0.8,
    duration: 0.56,
    cancelAt: 0.45,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    impacted: false,
  };
  emitSfx(ctx, 'fireball', player.wx, player.combo || 0);
  return true;
}

export function startMageBlizzardVortex(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 300);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const clamped = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 110,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 95,
    24,
    ctx
  );
  const zs = getZScale(ctx);
  const bdx = clamped.wx - player.wx;
  const bdz = clamped.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(bdx, bdz) > 6 ? Math.atan2(bdz * zs, bdx) : aim.angle);
  player.action = {
    kind: 'skill',
    id: 'blizzard-vortex',
    elapsed: 0,
    actT: -0.1,
    duration: 0.56,
    cancelAt: 0.45,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    spawned: false,
  };
  emitSfx(ctx, 'frost', player.wx, player.combo || 0);
  return true;
}

export function startMageShatterLance(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'shatter-lance',
    elapsed: 0,
    actT: -0.1,
    duration: 0.52,
    cancelAt: 0.42,
    launched: false,
  };
  emitSfx(ctx, 'frost', player.wx, player.combo || 0);
  return true;
}

// Mage Tier 5A: Homing Fire Tornado
export function updateFireTornado(player, dt, ctx, act) {
  if (!act.spawned && act.elapsed >= 0.16) {
    act.spawned = true;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    const { worldFx, monsters } = getCombatWorld(ctx);
    let vx = act.aim.dirX * 125;
    let vz = act.aim.dirZ * 125;
    let fxWx = player.wx + act.aim.dirX * 20;
    let fxWz = player.wz + act.aim.dirZ * 12;
    const tornFx = createFx(fireTornadoMod, {
      x: 0,
      y: 0,
      palette: PAL.fire,
      height: Math.round(72 * aoeRad),
      light: 0.38,
      seed: seed(),
    });
    const entry = { wx: fxWx, wz: fxWz, wy: 0, fx: tornFx };
    let age = 0;
    let pulseTimer = 0.08;
    const origUpdate = tornFx.update.bind(tornFx);
    tornFx.update = (dtStep) => {
      age += dtStep;
      origUpdate(dtStep);
      // Gentle homing steer toward nearest alive non-dummy or aggro target
      let target = null;
      let best = 240;
      for (const m of monsters) {
        if (!m || m.hp <= 0 || m.kind === 'dummy') continue;
        const d = Math.hypot(m.wx - entry.wx, m.wz - entry.wz);
        if (d < best) {
          best = d;
          target = m;
        }
      }
      if (target && best > 8) {
        const dx = target.wx - entry.wx;
        const dz = target.wz - entry.wz;
        const steer = Math.min(1, dtStep * 3.5);
        vx += ((dx / best) * 125 - vx) * steer;
        vz += ((dz / best) * 125 - vz) * steer;
      }
      const safe = clampPosSafe(entry.wx + vx * dtStep, entry.wz + vz * dtStep, 16, ctx);
      entry.wx = safe.wx;
      entry.wz = safe.wz;
      pulseTimer -= dtStep;
      if (pulseTimer <= 0 && age <= 2.45) {
        pulseTimer = 0.32;
        hitMonstersInBox(
          player,
          entry.wx,
          entry.wz,
          48,
          34,
          10,
          {
            critChance: 0.14,
            knockback: 45,
            status: 'burning',
            statusDuration: 2.8,
            skin: 'char',
            palette: PAL.fire,
            element: 'fire',
            isAoe: true,
            isSpell: true,
            postureDmg: 9,
          },
          ctx
        );
      }
    };
    tornFx.done = () => age >= 2.5;
    worldFx.push(entry);
    emitSfx(ctx, 'explosion', entry.wx, player.combo || 0);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(fireballThrowMod.act.poses, 0.72), 1, player.yaw), sa: -0.65 };
}

// Mage Tier 5B: Meteor Call
export function updateMeteorCall(player, dt, ctx, act) {
  act.actT += dt * 2.2;
  if (!act.impacted && act.elapsed >= 0.28) {
    act.impacted = true;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    const r = hitMonstersInBox(
      player,
      act.targetWx,
      act.targetWz,
      88,
      56,
      44,
      {
        critChance: 0.2,
        knockback: 165,
        status: 'burning',
        statusDuration: 3.6,
        skin: 'char',
        palette: PAL.fire,
        element: 'fire',
        isAoe: true,
        isSpell: true,
        postureDmg: 30,
      },
      ctx
    );
    if ((player.mods?.scorchedEarth || 0) > 0) {
      spawnScorchedPool(player, act.targetWx, act.targetWz, 82 * aoeRad, player.mods.scorchedEarth, ctx);
    }
    emitSfx(ctx, 'explosion', act.targetWx, player.combo || 0);
    ctx?.addShake?.(2.2, 0.24);
    if (r.hits > 0) ctx?.addHitstop?.(0.11);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(meteorCallMod.act.poses, Math.min(2.15, act.actT)), 1, player.yaw), sa: -1.1 };
}

// Mage Tier 10A: Blizzard Vortex (Cryo Pull + Freeze)
export function updateBlizzardVortex(player, dt, ctx, act) {
  act.actT += dt * 1.5;
  if (!act.spawned && act.elapsed >= 0.22) {
    act.spawned = true;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    const { worldFx, monsters } = getCombatWorld(ctx);
    const bvFx = createFx(blizzardVortexMod, {
      x: 0,
      y: 0,
      palette: PAL.ice,
      height: Math.round(74 * aoeRad),
      light: 0.38,
      seed: seed(),
    });
    const entry = { wx: act.targetWx, wz: act.targetWz, wy: 0, fx: bvFx };
    let age = 0;
    let pulseTimer = 0.05;
    const origUpdate = bvFx.update.bind(bvFx);
    bvFx.update = (dtStep) => {
      age += dtStep;
      origUpdate(dtStep);
      // Gentle pull inward
      for (const m of monsters) {
        if (!m || m.hp <= 0 || m.kind === 'dummy' || m.isBoss) continue;
        const dx = entry.wx - m.wx;
        const dz = entry.wz - m.wz;
        const dist = Math.hypot(dx, dz);
        if (dist > 14 && dist <= 135 * aoeRad) {
          m.wx += (dx / dist) * 44 * dtStep;
          m.wz += (dz / dist) * 32 * dtStep;
        }
      }
      pulseTimer -= dtStep;
      if (pulseTimer <= 0 && age <= 2.35) {
        pulseTimer = 0.44;
        hitMonstersInBox(
          player,
          entry.wx,
          entry.wz,
          92,
          58,
          11,
          {
            critChance: 0.14,
            knockback: 0,
            status: 'frozen',
            statusDuration: 2.2,
            skin: 'ice',
            palette: PAL.ice,
            element: 'ice',
            isAoe: true,
            isSpell: true,
            postureDmg: 10,
          },
          ctx
        );
      }
    };
    bvFx.done = () => age >= 2.4;
    worldFx.push(entry);
    emitSfx(ctx, 'shatter', entry.wx, player.combo || 0);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.actT)), 1, player.yaw), sa: -1.4 };
}

// Mage Tier 10B: Shatter Lance (8-way Piercing Ice Lances)
export function updateShatterLance(player, dt, ctx, act) {
  act.actT += dt * 1.6;
  if (!act.launched && act.elapsed >= 0.2) {
    act.launched = true;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      spawnMageProjectile(
        player,
        { dirX: dx, dirZ: dz, face: dx >= 0 ? 1 : -1 },
        {
          kind: 'ice-lance',
          mod: iceLanceMod,
          modOpts: { length: 36, light: 0.36 },
          speed: 295,
          damage: 20,
          critChance: 0.16,
          knockback: 85,
          radius: 10,
          maxDist: 340,
          pierce: true,
          status: 'frozen',
          statusDuration: 2.2,
          element: 'ice',
          isSpell: true,
          hitSfx: 'shatter',
          palette: PAL.ice,
          postureDmg: 14,
        },
        ctx
      );
    }
    emitSfx(ctx, 'shatter', player.wx, player.combo || 0);
    ctx?.addShake?.(1.3, 0.16);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.actT)), 1, player.yaw), sa: -0.9 };
}
