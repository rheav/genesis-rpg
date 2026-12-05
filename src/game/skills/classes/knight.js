import { PAL, clamp, createFx, poseAt } from '../../../../vendor/pixelfx/src/core/index.js';
import * as swordSlashMod from '../../../../vendor/pixelfx/src/fx/melee/sword-slash.js';
import * as doubleSlashMod from '../../../../vendor/pixelfx/src/fx/melee/double-slash.js';
import * as heavyCleaveMod from '../../../../vendor/pixelfx/src/fx/melee/heavy-cleave.js';
import * as swordComboMod from '../../../../vendor/pixelfx/src/fx/moves/sword-combo.js';
import * as dashStrikeMod from '../../../../vendor/pixelfx/src/fx/moves/dash-strike.js';
import * as groundPoundMod from '../../../../vendor/pixelfx/src/fx/moves/ground-pound.js';
import * as groundSlamMod from '../../../../vendor/pixelfx/src/fx/impacts/ground-slam.js';
import { advanceAlongWorld, emitSfx, seed, snapYaw, spawnWorldFx, syncPlayerYawFromAim } from '../world.js';
import { cleanPose } from '../actors.js';
import { getPlayerAimVector, resolveActionAngle } from '../aim.js';
import { hitMonstersInBox, spawnScorchedPool } from '../damage.js';

// ---- Knight Attacks & Skills

export function startKnightSlash(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'atk',
    id: 'sword-slash',
    elapsed: 0,
    actT: -0.18,
    duration: 0.56,
    cancelAt: 0.42,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    fxSpawned: false,
    hitDone: false,
    stepped: false,
  };
  emitSfx(ctx, 'swing', player.wx, player.combo || 0);
  return true;
}

export function startKnightBladeCombo(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'blade-combo',
    elapsed: 0,
    actT: -0.14,
    duration: 1.62,
    cancelAt: 1.48,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    stage: 0,
    hitFlags: [false, false, false, false],
    fxFlags: [false, false, false],
  };
  emitSfx(ctx, 'comboSlash', player.wx, player.combo || 0);
  return true;
}

export function startKnightDashStrike(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.24);
  player.action = {
    kind: 'skill',
    id: 'dash-strike',
    elapsed: 0,
    actT: -0.12,
    duration: 0.56,
    cancelAt: 0.46,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    dashDist: 128,
    dashedDist: 0,
    ghostTimer: 0,
    hitSet: new Set(),
    slashSpawned: false,
  };
  emitSfx(ctx, 'dash', player.wx, player.combo || 0);
  return true;
}

export function startKnightGroundPound(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  syncPlayerYawFromAim(player, aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.36);
  player.action = {
    kind: 'skill',
    id: 'ground-pound',
    elapsed: 0,
    actT: -0.15,
    duration: 0.85,
    cancelAt: 0.74,
    slammed: false,
  };
  emitSfx(ctx, 'swing', player.wx, player.combo || 0);
  return true;
}

// ---- Knight Sword Slash
export function updateSwordSlash(player, dt, ctx, act) {
  const dirX = act.dirX ?? player.face;
  const dirZ = act.dirZ ?? 0;
  const windSpeed = act.actT < 0 ? 1.35 : 0.85;
  act.actT += dt * windSpeed;
  if (!act.fxSpawned && act.actT >= 0) {
    act.fxSpawned = true;
    const fxAngle = resolveActionAngle(act, player, ctx);
    const fx = createFx(swordSlashMod, {
      x: 0,
      y: 0,
      flip: false,
      light: 0.38,
      seed: seed(),
    });
    player.fxList.push({ fx, rotate2d: true, angle: fxAngle, pivotY: -18 });
  }
  if (!act.stepped && act.actT >= 0.01) {
    act.stepped = true;
    advanceAlongWorld(player, dirX * 6, dirZ * 6, ctx);
  }
  if (!act.hitDone && act.actT >= 0.06) {
    act.hitDone = true;
    const res = hitMonstersInBox(
      player,
      player.wx + dirX * 26,
      player.wz + dirZ * 20,
      38,
      28,
      13,
      { critChance: 0.12, knockback: 105, postureDmg: 10 },
      ctx
    );
    if (res.hits > 0) {
      player.resource = Math.min(player.maxResource, player.resource + Math.min(12, res.hits * 4));
      ctx?.addHitstop?.(res.anyCrit ? 0.085 : 0.045);
      ctx?.addShake?.(res.anyCrit ? 1.4 : 0.75, 0.14);
    }
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(swordSlashMod.act.poses, act.actT), 1, player.yaw);
}

// ---- Knight Skill 1: Blade Combo
export function updateBladeCombo(player, dt, ctx, act) {
  const dirX = act.dirX ?? player.face;
  const dirZ = act.dirZ ?? 0;
  const fxAngle = resolveActionAngle(act, player, ctx);
  const speed = act.actT < 0 ? 1.8 : 1.0;
  act.actT += dt * speed;

  // 3 chained FX + 4 hit beats matching sword-combo timing (0.06, 0.56, 0.66, 1.375)
  if (!act.fxFlags[0] && act.actT >= 0) {
    act.fxFlags[0] = true;
    player.fxList.push({
      fx: createFx(swordSlashMod, { x: 0, y: 0, flip: false, light: 0.38, seed: seed() }),
      rotate2d: true,
      angle: fxAngle,
      pivotY: -18,
    });
  }
  if (!act.hitFlags[0] && act.actT >= 0.06) {
    act.hitFlags[0] = true;
    advanceAlongWorld(player, dirX * 12, dirZ * 10, ctx);
    const r1 = hitMonstersInBox(
      player,
      player.wx + dirX * 28,
      player.wz + dirZ * 22,
      40,
      26,
      17,
      { critChance: 0.14, knockback: 60, postureDmg: 10 },
      ctx
    );
    if (r1.hits > 0) {
      ctx?.addHitstop?.(0.04);
      ctx?.addShake?.(0.8, 0.11);
    }
  }

  if (!act.fxFlags[1] && act.actT >= 0.5) {
    act.fxFlags[1] = true;
    emitSfx(ctx, 'comboSlash', player.wx, (player.combo || 0) + 1);
    player.fxList.push({
      fx: createFx(doubleSlashMod, { x: 0, y: 0, flip: false, light: 0.38, seed: seed() }),
      rotate2d: true,
      angle: fxAngle,
      pivotY: -18,
    });
  }
  if (!act.hitFlags[1] && act.actT >= 0.56) {
    act.hitFlags[1] = true;
    advanceAlongWorld(player, dirX * 10, dirZ * 8, ctx);
    const r2 = hitMonstersInBox(
      player,
      player.wx + dirX * 30,
      player.wz + dirZ * 22,
      42,
      28,
      15,
      { critChance: 0.14, knockback: 45, postureDmg: 10 },
      ctx
    );
    if (r2.hits > 0) ctx?.addShake?.(0.75, 0.1);
  }
  if (!act.hitFlags[2] && act.actT >= 0.66) {
    act.hitFlags[2] = true;
    const r3 = hitMonstersInBox(
      player,
      player.wx + dirX * 30,
      player.wz + dirZ * 22,
      42,
      28,
      15,
      { critChance: 0.14, knockback: 65, postureDmg: 10 },
      ctx
    );
    if (r3.hits > 0) {
      ctx?.addHitstop?.(0.05);
      ctx?.addShake?.(1.0, 0.12);
    }
  }

  if (!act.fxFlags[2] && act.actT >= 1.04) {
    act.fxFlags[2] = true;
    emitSfx(ctx, 'comboSlash', player.wx, (player.combo || 0) + 2);
    spawnWorldFx(ctx, heavyCleaveMod, player.wx, player.wz, 0, {
      flip: false,
      rotate2d: true,
      angle: fxAngle,
      pivotY: -18,
      light: 0.4,
    });
  }
  if (!act.hitFlags[3] && act.actT >= 1.375) {
    act.hitFlags[3] = true;
    advanceAlongWorld(player, dirX * 12, dirZ * 10, ctx);
    const hitCx = player.wx + dirX * 34;
    const hitCz = player.wz + dirZ * 24;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    const r4 = hitMonstersInBox(
      player,
      hitCx,
      hitCz,
      48,
      30,
      33,
      { critChance: 0.22, knockback: 165, element: 'heavy', isAoe: true, postureDmg: 26, palette: PAL.fire },
      ctx
    );
    if ((player.mods?.scorchedEarth || 0) > 0) {
      spawnScorchedPool(
        player,
        hitCx,
        hitCz,
        50 * aoeRad,
        player.mods.scorchedEarth,
        ctx
      );
    }
    if (r4.hits > 0) {
      ctx?.addHitstop?.(0.11);
      ctx?.addShake?.(1.8, 0.2);
    } else {
      ctx?.addShake?.(1.0, 0.14);
    }
  }

  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(swordComboMod.act.poses, act.actT), 1, player.yaw);
}

// ---- Knight Skill 2: Dash Strike
export function updateDashStrike(player, dt, ctx, act) {
  const dirX = act.dirX ?? player.face;
  const dirZ = act.dirZ ?? 0;
  const fxAngle = resolveActionAngle(act, player, ctx);
  const speed = act.actT < 0 ? 1.8 : 1.0;
  act.actT += dt * speed;
  if (act.actT >= 0 && act.actT <= 0.24) {
    const targetDist = act.dashDist * clamp(act.actT / 0.2, 0, 1);
    const step = targetDist - act.dashedDist;
    if (step > 0) {
      act.dashedDist = targetDist;
      advanceAlongWorld(player, dirX * step, dirZ * step, ctx);
    }
    act.ghostTimer -= dt;
    if (act.ghostTimer <= 0 && (act.ghostsSpawned || 0) < 2 && player.ghosts.length < 2) {
      act.ghostTimer = 0.085;
      act.ghostsSpawned = (act.ghostsSpawned || 0) + 1;
      const gYaw = snapYaw(player.yaw);
      const gPose = cleanPose(poseAt(dashStrikeMod.act.poses, Math.min(0.16, act.actT)), 1, gYaw);
      player.ghosts.push({
        wx: player.wx,
        wz: player.wz,
        wy: player.wy,
        face: 1,
        yaw: gYaw,
        pose: gPose,
        alpha: 0.36,
        tint: '#7ec4ff',
        life: 0.22,
        maxLife: 0.22,
      });
    }
    // Pierce foes along the 360-degree dash path
    const r = hitMonstersInBox(
      player,
      player.wx,
      player.wz,
      30,
      26,
      32,
      { critChance: 0.18, knockback: 130, postureDmg: 18 },
      ctx,
      act.hitSet
    );
    if (r.hits > 0) {
      ctx?.addHitstop?.(0.08);
      ctx?.addShake?.(1.4, 0.18);
    }
  }
  if (!act.slashSpawned && act.actT >= 0.16) {
    act.slashSpawned = true;
    emitSfx(ctx, 'swing', player.wx, player.combo || 0);
    player.fxList.push({
      fx: createFx(swordSlashMod, { x: 0, y: 0, flip: false, light: 0.4, seed: seed() }),
      rotate2d: true,
      angle: fxAngle,
      pivotY: -18,
    });
    const rEnd = hitMonstersInBox(
      player,
      player.wx + dirX * 26,
      player.wz + dirZ * 20,
      38,
      28,
      32,
      { critChance: 0.24, knockback: 155, postureDmg: 24 },
      ctx,
      act.hitSet
    );
    if (rEnd.hits > 0) {
      ctx?.addHitstop?.(0.11);
      ctx?.addShake?.(1.7, 0.2);
    }
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(dashStrikeMod.act.poses, Math.min(0.45, act.actT)), 1, player.yaw);
}

// ---- Knight Skill 3: Ground Pound
export function updateGroundPound(player, dt, ctx, act) {
  const speed = act.actT < 0 ? 2.0 : 1.25;
  act.actT += dt * speed;
  const rawPose = poseAt(groundPoundMod.act.poses, act.actT);
  player.wy = Math.max(0, -(rawPose.y || 0));

  if (!act.slammed && act.actT >= 0.62) {
    act.slammed = true;
    player.wy = 0;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    spawnWorldFx(ctx, groundSlamMod, player.wx, player.wz, 0, {
      reach: Math.round(92 * aoeRad),
      light: 0.4,
    });
    const r = hitMonstersInBox(
      player,
      player.wx,
      player.wz,
      96,
      56,
      50,
      {
        critChance: 0.18,
        knockback: 195,
        status: 'stunned',
        statusDuration: 1.6,
        element: 'heavy',
        isAoe: true,
        postureDmg: 34,
        palette: PAL.gold,
      },
      ctx
    );
    if ((player.mods?.scorchedEarth || 0) > 0) {
      spawnScorchedPool(
        player,
        player.wx,
        player.wz,
        76 * aoeRad,
        player.mods.scorchedEarth,
        ctx
      );
    }
    emitSfx(ctx, 'groundPound', player.wx, player.combo || 0);
    ctx?.addShake?.(2.2, 0.26);
    if (r.hits > 0) ctx?.addHitstop?.(0.12);
  }

  if (act.elapsed >= act.duration) {
    player.wy = 0;
    player.action = null;
    return null;
  }
  return cleanPose(rawPose, 1, player.yaw);
}
