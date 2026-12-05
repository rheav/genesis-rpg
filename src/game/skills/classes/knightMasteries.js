import { PAL, clamp, poseAt } from '../../../../vendor/pixelfx/src/core/index.js';
import * as heavyCleaveMod from '../../../../vendor/pixelfx/src/fx/melee/heavy-cleave.js';
import * as dashStrikeMod from '../../../../vendor/pixelfx/src/fx/moves/dash-strike.js';
import * as groundPoundMod from '../../../../vendor/pixelfx/src/fx/moves/ground-pound.js';
import * as thunderclapMod from '../../../../vendor/pixelfx/src/fx/lightning/thunderclap.js';
import * as earthSpikeMod from '../../../../vendor/pixelfx/src/fx/nature/earth-spike.js';
import * as holySmiteMod from '../../../../vendor/pixelfx/src/fx/moves/holy-smite.js';
import * as smiteMod from '../../../../vendor/pixelfx/src/fx/holy/smite.js';
import { advanceAlongWorld, clampPosSafe, emitSfx, getCombatWorld, snapYaw, spawnFloatingText, spawnWorldFx, syncPlayerYawFromAim } from '../world.js';
import { buildBoxActor, cleanPose } from '../actors.js';
import { getPlayerAimVector, resolveActionAngle } from '../aim.js';
import { applyDamageToMonster, hitMonstersInBox, triggerChainArc } from '../damage.js';

export function startKnightHolySmite(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  const target = clampPosSafe(player.wx + aim.dirX * 48, player.wz + aim.dirZ * 26, 20, ctx);
  player.action = {
    kind: 'skill',
    id: 'holy-smite',
    elapsed: 0,
    actT: -0.1,
    duration: 0.72,
    cancelAt: 0.6,
    angle,
    targetWx: target.wx,
    targetWz: target.wz,
    smote: false,
  };
  emitSfx(ctx, 'parry', player.wx, player.combo || 0);
  return true;
}

export function startKnightSeismicTremor(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.36);
  player.action = {
    kind: 'skill',
    id: 'seismic-tremor',
    elapsed: 0,
    actT: -0.12,
    duration: 0.78,
    cancelAt: 0.66,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    spikesDone: 0,
  };
  emitSfx(ctx, 'swing', player.wx, player.combo || 0);
  return true;
}

export function startKnightStormDash(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.3);
  player.action = {
    kind: 'skill',
    id: 'storm-dash',
    elapsed: 0,
    actT: -0.1,
    duration: 0.54,
    cancelAt: 0.44,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    dashDist: 165,
    dashedDist: 0,
    ghostTimer: 0,
    arcTimer: 0,
    hitSet: new Set(),
    slashSpawned: false,
  };
  emitSfx(ctx, 'dash', player.wx, player.combo || 0);
  return true;
}

export function startKnightBloodCleave(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.28);
  player.action = {
    kind: 'skill',
    id: 'blood-cleave',
    elapsed: 0,
    actT: -0.1,
    duration: 0.58,
    cancelAt: 0.46,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    dashDist: 84,
    dashedDist: 0,
    ghostTimer: 0,
    hitSet: new Set(),
    cleaved: false,
  };
  emitSfx(ctx, 'dash', player.wx, player.combo || 0);
  return true;
}

// Knight Tier 5A: Holy Smite (+28 HP heal)
export function updateHolySmite(player, dt, ctx, act) {
  act.actT += dt * 1.5;
  if (!act.smote && act.elapsed >= 0.32) {
    act.smote = true;
    const smFx = spawnWorldFx(ctx, smiteMod, act.targetWx, act.targetWz, 0, { palette: PAL.gold, light: 0.4 });
    smFx?.update?.(0.45);

    // Heal Knight +28 HP
    const prevHp = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + 28);
    spawnFloatingText(ctx, player.wx, player.wz, 20, `+${Math.max(28, Math.round(player.hp - prevHp)) || 28} HP`, true, PAL.gold);

    const r = hitMonstersInBox(
      player,
      act.targetWx,
      act.targetWz,
      96,
      62,
      38,
      {
        critChance: 0.18,
        knockback: 165,
        status: 'stunned',
        statusDuration: 1.6,
        element: 'heavy',
        isAoe: true,
        postureDmg: 36,
        palette: PAL.gold,
      },
      ctx
    );
    emitSfx(ctx, 'groundPound', act.targetWx, player.combo || 0);
    ctx?.addShake?.(2.0, 0.22);
    if (r.hits > 0) ctx?.addHitstop?.(0.11);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(holySmiteMod.act.poses, act.actT), 1, player.yaw);
}

// Knight Tier 5B: Seismic Tremor (Triple Cascading Earth Spikes)
export function updateSeismicTremor(player, dt, ctx, act) {
  act.actT += dt * 1.45;
  const rawPose = poseAt(groundPoundMod.act.poses, Math.min(0.95, act.actT));
  player.wy = act.spikesDone === 0 ? Math.max(0, -(rawPose.y || 0)) : 0;
  const spikeTimes = [0.24, 0.38, 0.52];
  if (act.spikesDone < spikeTimes.length && act.elapsed >= spikeTimes[act.spikesDone]) {
    const idx = act.spikesDone;
    act.spikesDone += 1;
    player.wy = 0;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    const dist = (idx + 1) * 44;
    const sx = act.targetWx ?? player.wx + act.dirX * dist;
    const sz = act.targetWz ?? player.wz + act.dirZ * dist * 0.72;
    void sx; void sz;
    const px = player.wx + act.dirX * dist;
    const pz = player.wz + act.dirZ * dist * 0.72;
    const spFx = spawnWorldFx(ctx, earthSpikeMod, px, pz, 0, {
      height: Math.round((56 + idx * 8) * aoeRad),
      light: 0.38,
    });
    spFx?.update?.(0.28);
    const r = hitMonstersInBox(
      player,
      px,
      pz,
      54,
      36,
      24,
      {
        critChance: 0.16,
        knockback: 130,
        status: 'stunned',
        statusDuration: 1.4,
        element: 'heavy',
        isAoe: true,
        postureDmg: 24,
        palette: PAL.fire,
      },
      ctx
    );
    emitSfx(ctx, 'groundPound', px, player.combo || 0);
    ctx?.addShake?.(1.6, 0.16);
    if (r.hits > 0) ctx?.addHitstop?.(0.06);
  }
  if (act.elapsed >= act.duration) {
    player.wy = 0;
    player.action = null;
    return null;
  }
  return cleanPose(rawPose, 1, player.yaw);
}

// Knight Tier 10A: Storm Dash (Chain Lightning Trail)
export function updateStormDash(player, dt, ctx, act) {
  const dirX = act.dirX ?? player.face;
  const dirZ = act.dirZ ?? 0;
  act.actT += dt * (act.actT < 0 ? 1.8 : 1.0);
  if (act.actT >= 0 && act.actT <= 0.26) {
    const targetDist = act.dashDist * clamp(act.actT / 0.22, 0, 1);
    const step = targetDist - act.dashedDist;
    if (step > 0) {
      act.dashedDist = targetDist;
      advanceAlongWorld(player, dirX * step, dirZ * step, ctx);
    }
    if (!act.thunderSpawned) {
      act.thunderSpawned = true;
      spawnWorldFx(ctx, thunderclapMod, player.wx, player.wz + 1, 0, {
        actor: buildBoxActor(16, 30, -8, -30, '#e8fcff'),
        reach: 52,
        light: 0.36,
      });
    }
    act.ghostTimer -= dt;
    if (act.ghostTimer <= 0 && (act.ghostsSpawned || 0) < 2 && player.ghosts.length < 2) {
      act.ghostTimer = 0.085;
      act.ghostsSpawned = (act.ghostsSpawned || 0) + 1;
      const gYaw = snapYaw(player.yaw);
      player.ghosts.push({
        wx: player.wx,
        wz: player.wz,
        wy: player.wy,
        face: 1,
        yaw: gYaw,
        pose: cleanPose(poseAt(dashStrikeMod.act.poses, Math.min(0.16, act.actT)), 1, gYaw),
        alpha: 0.36,
        tint: '#ffe066',
        life: 0.22,
        maxLife: 0.22,
      });
    }
    hitMonstersInBox(
      player,
      player.wx,
      player.wz,
      40,
      30,
      28,
      {
        critChance: 0.18,
        knockback: 125,
        status: 'electrified',
        statusDuration: 1.5,
        element: 'lightning',
        palette: PAL.volt,
        postureDmg: 22,
      },
      ctx,
      act.hitSet
    );
  }
  if (!act.slashSpawned && act.actT >= 0.16) {
    act.slashSpawned = true;
    emitSfx(ctx, 'lightning', player.wx, player.combo || 0);
    triggerChainArc(
      { id: 'storm-dash-origin', wx: player.wx, wz: player.wz },
      20,
      player,
      ctx
    );
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(dashStrikeMod.act.poses, Math.min(0.45, act.actT)), 1, player.yaw);
}

// Knight Tier 10B: Blood Cleave (Bleeding + 15% HP Lifesteal Finisher)
export function updateBloodCleave(player, dt, ctx, act) {
  const dirX = act.dirX ?? player.face;
  const dirZ = act.dirZ ?? 0;
  act.actT += dt * (act.actT < 0 ? 1.8 : 1.0);
  if (act.actT >= 0 && act.actT <= 0.2) {
    const targetDist = act.dashDist * clamp(act.actT / 0.18, 0, 1);
    const step = targetDist - act.dashedDist;
    if (step > 0) {
      act.dashedDist = targetDist;
      advanceAlongWorld(player, dirX * step, dirZ * step, ctx);
    }
    hitMonstersInBox(
      player,
      player.wx,
      player.wz,
      28,
      24,
      13,
      {
        critChance: 0.15,
        knockback: 40,
        status: 'bleeding',
        statusDuration: 3.0,
        element: 'heavy',
        palette: PAL.blood,
        postureDmg: 10,
      },
      ctx,
      act.hitSet
    );
  }
  if (!act.cleaved && act.elapsed >= 0.22) {
    act.cleaved = true;
    const fxAngle = resolveActionAngle(act, player, ctx);
    spawnWorldFx(ctx, heavyCleaveMod, player.wx, player.wz, 0, {
      flip: false,
      rotate2d: true,
      angle: fxAngle,
      pivotY: -18,
      palette: PAL.blood,
      light: 0.38,
    });
    const cx = player.wx - dirX * 4;
    const cz = player.wz - dirZ * 4;
    const { monsters } = getCombatWorld(ctx);
    let totalLeech = 0;
    for (const m of monsters) {
      if (!m || m.hp <= 0) continue;
      if (Math.abs(m.wx - cx) <= 68 + (m.radius || 10) && Math.abs(m.wz - cz) <= 38) {
        const r = applyDamageToMonster(
          m,
          34,
          {
            player,
            fromWx: player.wx,
            fromWz: player.wz,
            critChance: 0.22,
            knockback: 165,
            status: 'bleeding',
            statusDuration: 4.5,
            element: 'heavy',
            palette: PAL.blood,
            postureDmg: 30,
          },
          ctx
        );
        if (r.hit) totalLeech += Math.max(4, Math.round(r.damage * 0.15));
      }
    }
    if (totalLeech > 0 && player.hp > 0) {
      player.hp = Math.min(player.maxHp, player.hp + totalLeech);
      spawnFloatingText(ctx, player.wx, player.wz, 22, `+${totalLeech} HP`, true, PAL.blood);
    }
    emitSfx(ctx, 'swing', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.09);
    ctx?.addShake?.(1.6, 0.18);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(dashStrikeMod.act.poses, Math.min(0.45, Math.max(0, act.actT))), 1, player.yaw);
}
