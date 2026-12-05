import { PAL, createFx, poseAt } from '../../../../vendor/pixelfx/src/core/index.js';
import * as plasmaShotMod from '../../../../vendor/pixelfx/src/fx/projectiles/plasma-shot.js';
import * as arrowShotMod from '../../../../vendor/pixelfx/src/fx/moves/arrow-shot.js';
import * as holySmiteMod from '../../../../vendor/pixelfx/src/fx/moves/holy-smite.js';
import * as smiteMod from '../../../../vendor/pixelfx/src/fx/holy/smite.js';
import * as consecrationMod from '../../../../vendor/pixelfx/src/fx/holy/consecration.js';
import * as resurrectionMod from '../../../../vendor/pixelfx/src/fx/holy/resurrection.js';
import * as holyArrowMod from '../../../../vendor/pixelfx/src/fx/holy/holy-arrow.js';
import { clampPosSafe, emitSfx, getCombatWorld, getZScale, seed, spawnFloatingText, spawnWorldFx, syncPlayerYawFromAim } from '../world.js';
import { buildActorFromPose, cleanPose } from '../actors.js';
import { findBestAimPoint, getPlayerAimVector, resolveActionAngle, resolveTargetedPoint } from '../aim.js';
import { applyDamageToMonster, hitDestructiblesInBox, hitMonstersInBox } from '../damage.js';
import { clearMonsterStatus } from '../status.js';
import { spawnMageProjectile } from '../projectiles.js';

// ---- Cleric Attacks & Skills

export function startClericRadiantBolt(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 330);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'atk',
    id: 'radiant-bolt',
    elapsed: 0,
    duration: 0.54,
    cancelAt: 0.4,
    aim,
    angle,
    fired: false,
  };
  emitSfx(ctx, 'holyChime', player.wx, player.combo || 0);
  return true;
}

export function startClericSolarPiercer(player, input, ctx, variant = 'base') {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'solar-piercer',
    variant,
    elapsed: 0,
    actT: 0,
    duration: variant === 'twin' ? 0.64 : 0.54,
    cancelAt: variant === 'twin' ? 0.52 : 0.42,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    bowDrawn: false,
    bowTwoDrawn: false,
    firedOne: false,
    firedTwo: false,
  };
  emitSfx(ctx, 'solarBowDraw', player.wx, player.combo || 0);
  return true;
}

export function startClericSanctuaryWell(player, input, ctx) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 95, 70, 24);
  player.action = {
    kind: 'skill',
    id: 'sanctuary-well',
    elapsed: 0,
    actT: -0.1,
    duration: 0.46,
    cancelAt: 0.32,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    spawned: false,
  };
  emitSfx(ctx, 'sanctuaryChoir', player.wx, player.combo || 0);
  return true;
}

export function startClericJudgementOfDawn(player, input, ctx) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 120, 80, 24);
  player.action = {
    kind: 'skill',
    id: 'judgement-of-dawn',
    elapsed: 0,
    actT: 0,
    duration: 0.68,
    cancelAt: 0.52,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    smote: false,
  };
  emitSfx(ctx, 'holyChime', player.wx, player.combo || 0);
  return true;
}

export function startClericChoirResurrection(player, input, ctx) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 70, 50, 22);
  player.action = {
    kind: 'skill',
    id: 'choir-of-resurrection',
    elapsed: 0,
    actT: 0,
    duration: 0.64,
    cancelAt: 0.48,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    triggered: false,
  };
  emitSfx(ctx, 'sanctuaryChoir', player.wx, player.combo || 0);
  return true;
}

export function startClericHaloStorm(player, input, ctx) {
  const { aim, clamped } = resolveTargetedPoint(player, input, ctx, 110, 72, 24);
  player.action = {
    kind: 'skill',
    id: 'cathedral-halo-storm',
    elapsed: 0,
    actT: 0,
    duration: 0.78,
    cancelAt: 0.58,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    pillarsDone: 0,
  };
  emitSfx(ctx, 'sanctuaryChoir', player.wx, player.combo || 0);
  return true;
}

// ---- Cleric Basic Attack: Radiant Bolt
export function updateRadiantBolt(player, dt, ctx, act) {
  if (!act.fired && act.elapsed >= 0.14) {
    act.fired = true;
    spawnMageProjectile(
      player,
      act.aim,
      {
        kind: 'radiant-bolt',
        mod: plasmaShotMod,
        modOpts: { palette: PAL.gold, size: 4.5, speed: 220, light: 0.36 },
        speed: 245,
        damage: 12,
        critChance: 0.12,
        knockback: 55,
        radius: 9,
        maxDist: 340,
        manaRefundOnHit: 6,
        resourceLabel: 'GRACE',
        status: 'searing',
        statusDuration: 5.5,
        isSpell: true,
        element: 'heavy',
        palette: PAL.gold,
        hitSfx: 'holyChime',
      },
      ctx
    );
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  const tPose = act.elapsed < 0.14 ? 0.35 : 0.85;
  return { ...cleanPose(poseAt(arrowShotMod.act.poses, tPose), 1, player.yaw), sa: -0.9 };
}

// ---- Cleric Skill 1: Holy Bow Solar Piercer (+ Twin / Constellation Masteries)
export function updateSolarPiercer(player, dt, ctx, act) {
  const fxAngle = resolveActionAngle(act, player, ctx);
  const angles =
    act.variant === 'constellation'
      ? [fxAngle - 0.24, fxAngle, fxAngle + 0.24]
      : [fxAngle];

  if (!act.bowDrawn) {
    act.bowDrawn = true;
    for (const ang of angles) {
      const arrowFx = createFx(holyArrowMod, {
        x: 0,
        y: 0,
        flip: false,
        range: 220,
        light: 0.38,
        seed: seed(),
      });
      player.fxList.push({ fx: arrowFx, rotate2d: true, angle: ang, pivotY: -18 });
    }
  }
  if (act.variant === 'twin' && !act.bowTwoDrawn && act.elapsed >= 0.16) {
    act.bowTwoDrawn = true;
    const arrowFx2 = createFx(holyArrowMod, {
      x: 0,
      y: 0,
      flip: false,
      range: 220,
      light: 0.38,
      seed: seed(),
    });
    player.fxList.push({ fx: arrowFx2, rotate2d: true, angle: fxAngle, pivotY: -18 });
  }

  const sweepPiercerLine = (lineAngle, forceCrit = false, hitSet = null) => {
    const zs = getZScale(ctx);
    const cos = Math.cos(lineAngle);
    const sin = Math.sin(lineAngle);
    const stanceMult = player.weaponStance === 'holy_bow' ? 1.15 : 1.0;
    const { monsters } = getCombatWorld(ctx);
    let lineHits = 0;
    let anyCrit = false;
    for (const m of monsters) {
      if (!m || m.hp <= 0) continue;
      const dx = m.wx - player.wx;
      const dy = (m.wz - player.wz) * zs;
      const along = dx * cos + dy * sin;
      const perp = Math.abs(-dx * sin + dy * cos);
      if (along >= -8 && along <= 240 && perp <= 24 + (m.radius || 10)) {
        if (hitSet) {
          if (hitSet.has(m.id)) continue;
          hitSet.add(m.id);
        }
        const searingStacks = m.statusesMap?.searing?.stacks || 0;
        const baseDmg = Math.round(34 * stanceMult) + searingStacks * 12;
        const res = applyDamageToMonster(
          m,
          baseDmg,
          {
            player,
            fromWx: player.wx,
            fromWz: player.wz,
            critChance: forceCrit ? 1.0 : 0.16,
            forceCrit,
            knockback: 95,
            undeadMult: 1.35,
            element: 'heavy',
            isSpell: true,
            postureDmg: 22,
            palette: PAL.gold,
          },
          ctx
        );
        if (res.hit) {
          lineHits++;
          if (res.isCrit) anyCrit = true;
          if (searingStacks > 0) {
            clearMonsterStatus(m, 'searing');
            spawnFloatingText(ctx, m.wx, m.wz, 30, `SEARING x${searingStacks}!`, true, '#ffe468');
          }
        }
      }
    }
    for (const stepDist of [60, 125, 190]) {
      hitDestructiblesInBox(
        player.wx + cos * stepDist,
        player.wz + (sin * stepDist) / (zs || 0.72),
        24,
        18,
        34,
        { player, fromWx: player.wx, fromWz: player.wz },
        ctx
      );
    }
    emitSfx(ctx, 'solarPiercer', player.wx, player.combo || 0);
    ctx?.addShake?.(anyCrit ? 1.5 : 1.1, 0.16);
    if (lineHits > 0) ctx?.addHitstop?.(anyCrit ? 0.08 : 0.05);
  };

  if (!act.firedOne && act.elapsed >= 0.34) {
    act.firedOne = true;
    // Constellation's three lines overlap near the hero: each target takes one arrow
    const volleyHits = new Set();
    for (const ang of angles) sweepPiercerLine(ang, false, volleyHits);
  }
  if (act.variant === 'twin' && !act.firedTwo && act.elapsed >= 0.5) {
    act.firedTwo = true;
    sweepPiercerLine(fxAngle, true);
  }

  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  const bowT = act.elapsed < 0.34 ? 0.36 : 0.92;
  return { ...cleanPose(poseAt(arrowShotMod.act.poses, bowT), 1, player.yaw), sa: -0.92 };
}

// ---- Cleric Skill 2: Sanctuary Well (Healing Zone + Holy Burn AoE)
export function updateSanctuaryWell(player, dt, ctx, act) {
  act.actT += dt * 1.4;
  if (!act.spawned && act.elapsed >= 0.16) {
    act.spawned = true;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    const { worldFx } = getCombatWorld(ctx);
    const consFx = createFx(consecrationMod, { x: 0, y: 0, radius: 78, light: 0.36, seed: seed() });
    const entry = { wx: act.targetWx, wz: act.targetWz, wy: 0, fx: consFx };
    let age = 0;
    let pulseTimer = 0.08;
    let healAccum = 0;
    const origU = consFx.update.bind(consFx);
    const origDone = consFx.done ? consFx.done.bind(consFx) : () => false;
    consFx.update = (dtStep) => {
      age += dtStep;
      origU(dtStep);
      pulseTimer -= dtStep;
      if (pulseTimer <= 0 && age <= 2.95) {
        pulseTimer = 0.36;
        hitMonstersInBox(
          player,
          entry.wx,
          entry.wz,
          90,
          58,
          10,
          {
            critChance: 0.14,
            knockback: 0,
            element: 'heavy',
            isAoe: true,
            isSpell: true,
            allowUndeadBane: true,
            undeadMult: 1.35,
            postureDmg: 8,
            palette: PAL.gold,
            silent: true,
          },
          ctx
        );
      }
      if (player && player.hp > 0 && age <= 3.0) {
        const zs = getZScale(ctx);
        const d = Math.hypot(player.wx - entry.wx, (player.wz - entry.wz) / zs);
        if (d <= 92 * aoeRad + (player.radius || 10)) {
          const censerMult = player.weaponStance === 'censer' ? 1.2 : 1.0;
          const hRate = 13 * censerMult * dtStep;
          const missing = Math.max(0, player.maxHp - player.hp);
          player.hp = Math.min(player.maxHp, player.hp + hRate);
          healAccum += Math.min(missing, hRate);
          if (healAccum >= 4.0) {
            const shown = Math.round(healAccum);
            healAccum = 0;
            if (shown > 0) {
              spawnFloatingText(ctx, player.wx, player.wz, 22, `+${shown} HP`, false, '#74e87e');
            }
          }
        }
      }
    };
    consFx.done = () => age >= 3.0 || Boolean(origDone());
    worldFx.push(entry);
    ctx?.addShake?.(0.8, 0.12);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.2, act.actT)), 1, player.yaw);
}

// ---- Cleric Skill 3: Judgement of Dawn
export function updateJudgementOfDawn(player, dt, ctx, act) {
  act.actT += dt * 1.5;
  if (!act.smote && act.elapsed >= 0.34) {
    act.smote = true;
    const smFx = spawnWorldFx(ctx, smiteMod, act.targetWx, act.targetWz, 0, {
      palette: PAL.gold,
      light: 0.42,
    });
    smFx?.update?.(0.42);

    const r = hitMonstersInBox(
      player,
      act.targetWx,
      act.targetWz,
      106,
      68,
      46,
      {
        critChance: 0.2,
        knockback: 165,
        status: 'stunned',
        statusDuration: 1.5,
        element: 'heavy',
        isAoe: true,
        isSpell: true,
        postureDmg: 42,
        undeadMult: 1.6,
        palette: PAL.gold,
      },
      ctx
    );
    const prevHp = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + 18);
    const healed = Math.max(0, Math.round(player.hp - prevHp));
    spawnFloatingText(ctx, player.wx, player.wz, 24, `+${healed || 18} HP`, true, '#74e87e');
    emitSfx(ctx, 'holySmite', act.targetWx, player.combo || 0);
    ctx?.addShake?.(2.0, 0.22);
    if (r.hits > 0) ctx?.addHitstop?.(0.1);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.8, act.actT)), 1, player.yaw);
}

// ---- Cleric Tier 10A Mastery: Choir of Resurrection
export function updateChoirOfResurrection(player, dt, ctx, act) {
  act.actT += dt * 1.5;
  if (!act.triggered && act.elapsed >= 0.3) {
    act.triggered = true;
    const actorDesc = buildActorFromPose(player.pose, player.paletteMap);
    const resFx = spawnWorldFx(ctx, resurrectionMod, player.wx, player.wz + 2, 0, {
      actor: actorDesc,
      light: 0.38,
      seed: seed(),
    });
    if (resFx) {
      let resAge = 0;
      const origResU = resFx.update.bind(resFx);
      const origResD = resFx.done ? resFx.done.bind(resFx) : () => false;
      resFx.update = (dtStep) => {
        resAge += dtStep;
        origResU(dtStep);
      };
      resFx.done = () => resAge >= 1.5 || Boolean(origResD());
      resFx.update(1.1);
    }

    const prevHp = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + 45);
    const healed = Math.max(0, Math.round(player.hp - prevHp));
    spawnFloatingText(ctx, player.wx, player.wz, 28, `+${healed || 45} HP · MIRACLE!`, true, PAL.gold);

    for (const s of player.skills || []) {
      if (s.key === '3' || s.key === '4') s.cooldown = Number((s.cooldown * 0.5).toFixed(2));
    }

    const r = hitMonstersInBox(
      player,
      act.targetWx,
      act.targetWz,
      118,
      74,
      54,
      {
        critChance: 0.24,
        knockback: 185,
        status: 'stunned',
        statusDuration: 1.8,
        element: 'heavy',
        isAoe: true,
        isSpell: true,
        postureDmg: 48,
        undeadMult: 1.6,
        palette: PAL.gold,
      },
      ctx
    );
    emitSfx(ctx, 'holySmite', player.wx, player.combo || 0);
    ctx?.addShake?.(2.2, 0.22);
    if (r.hits > 0) ctx?.addHitstop?.(0.11);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.8, act.actT)), 1, player.yaw);
}

// ---- Cleric Tier 10B Mastery: Cathedral Halo Storm
export function updateCathedralHaloStorm(player, dt, ctx, act) {
  act.actT += dt * 1.45;
  const times = [0.16, 0.34, 0.52];
  while (act.pillarsDone < times.length && act.elapsed >= times[act.pillarsDone]) {
    const idx = act.pillarsDone;
    act.pillarsDone += 1;
    const pos = clampPosSafe(
      act.targetWx + (act.dirX || player.face) * (idx * 38),
      act.targetWz + (idx === 1 ? -16 : idx === 2 ? 16 : 0),
      20,
      ctx
    );
    const smFx = spawnWorldFx(ctx, smiteMod, pos.wx, pos.wz, 0, {
      palette: PAL.gold,
      light: 0.4,
      seed: seed(),
    });
    smFx?.update?.(0.42);
    const r = hitMonstersInBox(
      player,
      pos.wx,
      pos.wz,
      80,
      52,
      36,
      {
        critChance: 0.2,
        knockback: 130,
        status: 'stunned',
        statusDuration: 1.4,
        element: 'heavy',
        isAoe: true,
        isSpell: true,
        postureDmg: 32,
        undeadMult: 1.6,
        palette: PAL.gold,
      },
      ctx
    );
    emitSfx(ctx, 'holySmite', pos.wx, player.combo || 0);
    ctx?.addShake?.(1.6, 0.16);
    if (r.hits > 0) ctx?.addHitstop?.(0.06);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.8, act.actT)), 1, player.yaw);
}
