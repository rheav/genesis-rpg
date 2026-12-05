import { PAL, createFx, poseAt } from '../../../../vendor/pixelfx/src/core/index.js';
import * as arrowShotMod from '../../../../vendor/pixelfx/src/fx/moves/arrow-shot.js';
import * as arrowMod from '../../../../vendor/pixelfx/src/fx/projectiles/arrow.js';
import * as daggerFlurryMod from '../../../../vendor/pixelfx/src/fx/melee/dagger-flurry.js';
import * as clawSwipeMod from '../../../../vendor/pixelfx/src/fx/melee/claw-swipe.js';
import * as starFallMod from '../../../../vendor/pixelfx/src/fx/arcane/star-fall.js';
import { clampPosSafe, emitSfx, getZScale, seed, spawnWorldFx, syncPlayerYawFromAim } from '../world.js';
import { cleanPose } from '../actors.js';
import { findBestAimPoint, getPlayerAimVector, resolveActionAngle } from '../aim.js';
import { hitDestructiblesInBox, hitMonstersInBox } from '../damage.js';
import { spawnMageProjectile } from '../projectiles.js';

// ---- Ranger Attacks & Skills

export function startRangerQuickShot(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 380);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'atk',
    id: 'quick-shot',
    elapsed: 0,
    actT: 0,
    duration: 0.54,
    cancelAt: 0.41,
    aim,
    fired: false,
  };
  return true;
}

export function startRangerDaggerFlurry(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'dagger-flurry',
    elapsed: 0,
    actT: 0,
    duration: 0.72,
    cancelAt: 0.62,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    fxSpawned: false,
    hitsDone: 0,
    stepDone: false,
  };
  emitSfx(ctx, 'dagger', player.wx, player.combo || 0);
  return true;
}

export function startRangerArrowVolley(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 380);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'arrow-volley',
    elapsed: 0,
    actT: 0,
    duration: 0.52,
    cancelAt: 0.44,
    aim,
    angle,
    clawDone: false,
    arrowsFired: false,
  };
  emitSfx(ctx, 'dagger', player.wx, player.combo || 0);
  return true;
}

export function startRangerStarfall(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 360);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const rawTx = useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 145;
  const rawTz = useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 125;
  const clamped = clampPosSafe(rawTx, rawTz, 24, ctx);
  const sdx = clamped.wx - player.wx;
  const sdz = clamped.wz - player.wz;
  const zs = getZScale(ctx);
  syncPlayerYawFromAim(player, Math.hypot(sdx, sdz) > 6 ? Math.atan2(sdz * zs, sdx) : aim.angle);

  const targetWx = clamped.wx;
  const targetWz = clamped.wz;

  const starFx = spawnWorldFx(ctx, starFallMod, targetWx, targetWz, 0, {
    palette: PAL.arcane,
    light: 0.38,
  });
  if (starFx) {
    const origUpdate = starFx.update.bind(starFx);
    const origDone = starFx.done ? starFx.done.bind(starFx) : () => false;
    let age = 0;
    starFx.update = (dt) => {
      age += dt;
      origUpdate(dt);
    };
    starFx.done = () => age >= 1.8 || Boolean(origDone());
  }

  player.action = {
    kind: 'skill',
    id: 'starfall-barrage',
    elapsed: 0,
    actT: 0,
    duration: 0.76,
    cancelAt: 0.62,
    targetWx,
    targetWz,
    wavesDone: 0,
  };
  emitSfx(ctx, 'magic', player.wx, player.combo || 0);
  return true;
}

// ---- Ranger Basic Attack: Quick Shot
export function updateQuickShot(player, dt, ctx, act) {
  if (!act.fired && act.elapsed >= 0.16) {
    act.fired = true;
    spawnMageProjectile(
      player,
      act.aim,
      {
        kind: 'arrow',
        mod: arrowMod,
        modOpts: { speed: 210, light: 0.36 },
        speed: 300,
        damage: 12,
        critChance: 0.12,
        knockback: 45,
        radius: 9,
        maxDist: 380,
        manaRefundOnHit: 6,
        element: 'physical',
        isSpell: false,
        hitSfx: 'arrow',
        palette: PAL.poison,
      },
      ctx
    );
    emitSfx(ctx, 'arrow', player.wx, player.combo || 0);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  const tPose = act.elapsed < 0.16 ? 0.35 : 0.85;
  return { ...cleanPose(poseAt(arrowShotMod.act.poses, tPose), 1, player.yaw), sa: -0.95 };
}

// ---- Ranger Skill 1: Dagger Flurry
export function updateDaggerFlurry(player, dt, ctx, act) {
  act.actT += dt * 1.35;
  if (!act.stepDone && act.elapsed >= 0.08) {
    act.stepDone = true;
    player.vx = (player.vx || 0) + act.dirX * 155;
    player.vz = (player.vz || 0) + act.dirZ * 95;
  }
  if (!act.fxSpawned && act.elapsed >= 0.06) {
    act.fxSpawned = true;
    const fxAngle = resolveActionAngle(act, player, ctx);
    const fx = createFx(daggerFlurryMod, {
      x: 0,
      y: 0,
      flip: false,
      light: 0.38,
      seed: seed(),
    });
    player.fxList.push({ fx, ox: act.dirX * 10, oz: 1, rotate2d: true, angle: fxAngle, pivotY: -18 });
  }
  const hitTimes = [0.14, 0.32, 0.5];
  if (act.hitsDone < hitTimes.length && act.elapsed >= hitTimes[act.hitsDone]) {
    const idx = act.hitsDone;
    act.hitsDone += 1;
    const dmg = idx === 2 ? 13 : 9;
    const cx = player.wx + act.dirX * 30;
    const cz = player.wz + act.dirZ * 20;
    const res = hitMonstersInBox(
      player,
      cx,
      cz,
      36,
      24,
      dmg,
      {
        critChance: idx === 2 ? 0.18 : 0.12,
        knockback: idx === 2 ? 120 : 45,
        status: 'bleeding',
        statusDuration: 2.5,
        element: 'physical',
        isSpell: false,
        postureDmg: idx === 2 ? 14 : 7,
        palette: PAL.blood,
      },
      ctx
    );
    hitDestructiblesInBox(cx, cz, 32, 22, dmg, { player, fromWx: player.wx, fromWz: player.wz }, ctx);
    if (idx > 0) emitSfx(ctx, 'dagger', player.wx, player.combo || 0);
    if (res.hits > 0) ctx?.addHitstop?.(idx === 2 ? 0.06 : 0.025);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(daggerFlurryMod.act.poses, Math.min(0.95, act.actT)), 1, player.yaw) };
}

// ---- Ranger Skill 2: Arrow Volley (3 piercing fan arrows + close claw swipe)
export function updateArrowVolley(player, dt, ctx, act) {
  if (!act.clawDone && act.elapsed >= 0.08) {
    act.clawDone = true;
    const fxAngle = resolveActionAngle(act, player, ctx);
    const clawFx = createFx(clawSwipeMod, {
      x: 0,
      y: 0,
      flip: false,
      palette: PAL.poison,
      light: 0.38,
      seed: seed(),
    });
    player.fxList.push({ fx: clawFx, ox: act.aim.dirX * 14, oz: 1, rotate2d: true, angle: fxAngle, pivotY: -18 });
    const cx = player.wx + act.aim.dirX * 32;
    const cz = player.wz + act.aim.dirZ * 22;
    hitMonstersInBox(
      player,
      cx,
      cz,
      42,
      28,
      16,
      {
        critChance: 0.14,
        knockback: 130,
        status: 'bleeding',
        statusDuration: 3.2,
        element: 'physical',
        isSpell: false,
        postureDmg: 12,
        palette: PAL.poison,
      },
      ctx
    );
  }
  if (!act.arrowsFired && act.elapsed >= 0.2) {
    act.arrowsFired = true;
    const baseAng = Math.atan2(act.aim.dirZ, act.aim.dirX);
    const fanAngles = [-0.22, 0, 0.22];
    for (const delta of fanAngles) {
      const a = baseAng + delta;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      spawnMageProjectile(
        player,
        { dirX: dx, dirZ: dz, face: dx >= 0 ? 1 : -1 },
        {
          kind: 'arrow',
          mod: arrowMod,
          modOpts: { light: 0.36 },
          speed: 310,
          damage: 18,
          critChance: 0.15,
          knockback: 85,
          radius: 10,
          maxDist: 380,
          pierce: true,
          element: 'physical',
          isSpell: false,
          hitSfx: 'arrow',
          palette: PAL.poison,
        },
        ctx
      );
    }
    emitSfx(ctx, 'arrow', player.wx, player.combo || 0);
    ctx?.addShake?.(0.8, 0.12);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  const tPose = act.elapsed < 0.2 ? 0.38 : 0.92;
  return { ...cleanPose(poseAt(arrowShotMod.act.poses, tPose), 1, player.yaw) };
}

// ---- Ranger Skill 3: Starfall Barrage (at cursor aim)
export function updateStarfallBarrage(player, dt, ctx, act) {
  const waveTimes = [0.16, 0.38, 0.6];
  if (act.wavesDone < waveTimes.length && act.elapsed >= waveTimes[act.wavesDone]) {
    const waveIdx = act.wavesDone;
    act.wavesDone += 1;
    const res = hitMonstersInBox(
      player,
      act.targetWx,
      act.targetWz,
      66,
      44,
      waveIdx === 2 ? 20 : 15,
      {
        critChance: waveIdx === 2 ? 0.2 : 0.14,
        knockback: waveIdx === 2 ? 130 : 40,
        status: waveIdx === 2 ? 'stunned' : 'bleeding',
        statusDuration: waveIdx === 2 ? 1.4 : 3.5,
        element: 'physical',
        isAoe: true,
        isSpell: false,
        postureDmg: 15,
        palette: PAL.arcane,
      },
      ctx
    );
    hitDestructiblesInBox(
      act.targetWx,
      act.targetWz,
      58,
      38,
      22,
      { player, fromWx: act.targetWx, fromWz: act.targetWz },
      ctx
    );
    emitSfx(ctx, 'arrow', act.targetWx, player.combo || 0);
    ctx?.addShake?.(waveIdx === 2 ? 1.6 : 0.8, 0.14);
    if (res.hits > 0) ctx?.addHitstop?.(waveIdx === 2 ? 0.08 : 0.03);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(arrowShotMod.act.poses, Math.min(0.9, 0.2 + act.elapsed)), 1, player.yaw) };
}
