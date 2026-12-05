import { PAL, createFx, poseAt } from '../../../../vendor/pixelfx/src/core/index.js';
import * as arrowShotMod from '../../../../vendor/pixelfx/src/fx/moves/arrow-shot.js';
import * as arrowMod from '../../../../vendor/pixelfx/src/fx/projectiles/arrow.js';
import * as daggerFlurryMod from '../../../../vendor/pixelfx/src/fx/melee/dagger-flurry.js';
import * as poisonCloudMod from '../../../../vendor/pixelfx/src/fx/nature/poison-cloud.js';
import * as scytheReapMod from '../../../../vendor/pixelfx/src/fx/melee/scythe-reap.js';
import { clampPosSafe, emitSfx, getCombatWorld, getZScale, seed, spawnFloatingText, syncPlayerYawFromAim } from '../world.js';
import { buildActorFromPose, cleanPose } from '../actors.js';
import { findBestAimPoint, getPlayerAimVector, resolveActionAngle } from '../aim.js';
import { hitMonstersInBox } from '../damage.js';
import { spawnMageProjectile } from '../projectiles.js';

// ---- Phase 7 Skill Mastery Starters

export function startRangerVenomRain(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 360);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const clamped = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 135,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 120,
    24,
    ctx
  );
  const zs = getZScale(ctx);
  const vdx = clamped.wx - player.wx;
  const vdz = clamped.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(vdx, vdz) > 6 ? Math.atan2(vdz * zs, vdx) : aim.angle);
  player.action = {
    kind: 'skill',
    id: 'venom-rain',
    elapsed: 0,
    duration: 0.58,
    cancelAt: 0.48,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    cloudSpawned: false,
  };
  emitSfx(ctx, 'arrow', player.wx, player.combo || 0);
  return true;
}

export function startRangerPiercingNova(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 360);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'piercing-nova',
    elapsed: 0,
    duration: 0.52,
    cancelAt: 0.42,
    aim,
    fired: false,
  };
  emitSfx(ctx, 'arrow', player.wx, player.combo || 0);
  return true;
}

export function startRangerShadowReap(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'shadow-reap',
    elapsed: 0,
    actT: -0.15,
    duration: 0.58,
    cancelAt: 0.48,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    fxSpawned: false,
    reaped: false,
  };
  emitSfx(ctx, 'dagger', player.wx, player.combo || 0);
  return true;
}

export function startRangerFrostFangs(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'frost-fangs',
    elapsed: 0,
    actT: 0,
    duration: 0.72,
    cancelAt: 0.62,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    fxSpawned: false,
    hitsDone: 0,
  };
  emitSfx(ctx, 'dagger', player.wx, player.combo || 0);
  return true;
}

// Ranger Tier 5A: Venom Rain (Poison Cloud + Poisoned DoT)
export function updateVenomRain(player, dt, ctx, act) {
  if (!act.cloudSpawned && act.elapsed >= 0.2) {
    act.cloudSpawned = true;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    const { worldFx } = getCombatWorld(ctx);
    const pcFx = createFx(poisonCloudMod, {
      x: 0,
      y: 0,
      spread: 0.9 * aoeRad,
      light: 0.36,
      seed: seed(),
    });
    const entry = { wx: act.targetWx, wz: act.targetWz, wy: 0, fx: pcFx };
    let age = 0;
    let pulseTimer = 0.02;
    const origUpdate = pcFx.update.bind(pcFx);
    pcFx.update = (dtStep) => {
      age += dtStep;
      origUpdate(dtStep);
      pulseTimer -= dtStep;
      if (pulseTimer <= 0 && age <= 2.55) {
        pulseTimer = 0.38;
        hitMonstersInBox(
          player,
          entry.wx,
          entry.wz,
          78,
          52,
          11,
          {
            critChance: 0.14,
            knockback: 25,
            status: 'poisoned',
            statusDuration: 4.5,
            element: 'physical',
            isAoe: true,
            isSpell: false,
            palette: PAL.poison,
            postureDmg: 9,
          },
          ctx
        );
      }
    };
    pcFx.done = () => age >= 2.6;
    worldFx.push(entry);
    emitSfx(ctx, 'slime', entry.wx, player.combo || 0);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(arrowShotMod.act.poses, Math.min(0.9, 0.3 + act.elapsed)), 1, player.yaw) };
}

// Ranger Tier 5B: Piercing Nova (10-Arrow High-Crit Radial Spread)
export function updatePiercingNova(player, dt, ctx, act) {
  if (!act.fired && act.elapsed >= 0.18) {
    act.fired = true;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      spawnMageProjectile(
        player,
        { dirX: dx, dirZ: dz, face: dx >= 0 ? 1 : -1 },
        {
          kind: 'arrow',
          mod: arrowMod,
          modOpts: { light: 0.35 },
          speed: 320,
          damage: 21,
          critChance: 0.32,
          knockback: 95,
          radius: 10,
          maxDist: 380,
          pierce: true,
          status: 'bleeding',
          statusDuration: 3.5,
          element: 'physical',
          isSpell: false,
          hitSfx: 'arrow',
          palette: PAL.gold,
          postureDmg: 16,
        },
        ctx
      );
    }
    emitSfx(ctx, 'arrow', player.wx, player.combo || 0);
    ctx?.addShake?.(1.4, 0.16);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(arrowShotMod.act.poses, Math.min(0.9, 0.25 + act.elapsed)), 1, player.yaw) };
}

// Ranger Tier 10A: Shadow Reap (Scythe Reap + Resets Skill 4 & 2 CDs)
export function updateShadowReap(player, dt, ctx, act) {
  act.actT += dt * 1.45;
  if (!act.fxSpawned && act.elapsed >= 0.08) {
    act.fxSpawned = true;
    const fxAngle = resolveActionAngle(act, player, ctx);
    const actor = buildActorFromPose(cleanPose(player.pose, 1, 0), player.paletteMap);
    const reapFx = createFx(scytheReapMod, {
      x: 0,
      y: 0,
      actor,
      flip: false,
      light: 0.38,
      seed: seed(),
    });
    player.fxList.push({ fx: reapFx, rotate2d: true, angle: fxAngle, pivotY: -18 });
  }
  if (!act.reaped && act.elapsed >= 0.2) {
    act.reaped = true;
    const cx = player.wx + act.dirX * 34;
    const cz = player.wz + act.dirZ * 22;
    const r = hitMonstersInBox(
      player,
      cx,
      cz,
      66,
      42,
      32,
      {
        critChance: 0.24,
        knockback: 135,
        status: 'bleeding',
        statusDuration: 4.5,
        element: 'physical',
        isAoe: true,
        isSpell: false,
        postureDmg: 28,
        palette: PAL.arcane,
      },
      ctx
    );
    // Reset Shadow Roll (blinkCooldown) and Skill 4 (Arrow Volley)
    player.blinkCooldown = 0;
    const s4 = player.skills?.find((s) => s.key === '4');
    if (s4) s4.cooldown = 0;
    spawnFloatingText(ctx, player.wx, player.wz, 28, 'COOLDOWNS RESET!', true, PAL.arcane);
    emitSfx(ctx, 'dagger', cx, player.combo || 0);
    if (r.hits > 0) ctx?.addHitstop?.(0.085);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(scytheReapMod.act.poses, Math.min(1.5, Math.max(-0.2, act.actT))), 1, player.yaw) };
}

// Ranger Tier 10B: Frost Fangs (Chill + Bleed Flurry)
export function updateFrostFangs(player, dt, ctx, act) {
  act.actT += dt * 1.35;
  if (!act.fxSpawned && act.elapsed >= 0.06) {
    act.fxSpawned = true;
    const fxAngle = resolveActionAngle(act, player, ctx);
    player.fxList.push({
      fx: createFx(daggerFlurryMod, {
        x: 0,
        y: 0,
        flip: false,
        palette: PAL.ice,
        light: 0.38,
        seed: seed(),
      }),
      ox: act.dirX * 10,
      oz: 1,
      rotate2d: true,
      angle: fxAngle,
      pivotY: -18,
    });
  }
  const hitTimes = [0.14, 0.32, 0.5];
  if (act.hitsDone < hitTimes.length && act.elapsed >= hitTimes[act.hitsDone]) {
    const idx = act.hitsDone;
    act.hitsDone += 1;
    const cx = player.wx + act.dirX * 32;
    const cz = player.wz + act.dirZ * 22;
    hitMonstersInBox(
      player,
      cx,
      cz,
      40,
      28,
      idx === 2 ? 17 : 13,
      {
        critChance: 0.16,
        knockback: idx === 2 ? 120 : 40,
        status: idx === 2 ? 'frozen' : 'bleeding',
        statusDuration: idx === 2 ? 2.4 : 4.2,
        skin: 'ice',
        element: 'ice',
        isSpell: false,
        postureDmg: 14,
        palette: PAL.ice,
      },
      ctx
    );
    if (idx > 0) emitSfx(ctx, 'shatter', cx, player.combo || 0);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(daggerFlurryMod.act.poses, Math.min(0.95, act.actT)), 1, player.yaw) };
}
