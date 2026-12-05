import { createFx, poseAt } from '../../../../vendor/pixelfx/src/core/index.js';
import * as fireballThrowMod from '../../../../vendor/pixelfx/src/fx/moves/fireball-throw.js';
import * as frostNovaMod from '../../../../vendor/pixelfx/src/fx/ice/frost-nova.js';
import * as scytheReapMod from '../../../../vendor/pixelfx/src/fx/melee/scythe-reap.js';
import * as skullBoltMod from '../../../../vendor/pixelfx/src/fx/shadow/skull-bolt.js';
import * as plagueMiasmaMod from '../../../../vendor/pixelfx/src/fx/shadow/plague-miasma.js';
import * as hexSigilMod from '../../../../vendor/pixelfx/src/fx/shadow/hex-sigil.js';
import * as blackHoleMod from '../../../../vendor/pixelfx/src/fx/shadow/black-hole.js';
import * as darkExplosionMod from '../../../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import { emitSfx, getCombatWorld, getZScale, seed, spawnFloatingText, spawnWorldFx, syncPlayerYawFromAim } from '../world.js';
import { buildActorFromPose, cleanPose } from '../actors.js';
import { PLAGUE_PAL, VOID_PAL } from '../palettes.js';
import { findBestAimPoint, getPlayerAimVector, resolveActionAngle, resolveTargetedPoint } from '../aim.js';
import { applyDamageToMonster, hitDestructiblesInBox, hitMonstersInBox } from '../damage.js';
import { applyStatusToMonster, clearMonsterStatus } from '../status.js';
import { spawnMageProjectile } from '../projectiles.js';

// ---- Necromancer Attacks & Skills

export function startNecroSkullBolt(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 320);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'atk',
    id: 'skull-bolt',
    elapsed: 0,
    duration: 0.56,
    cancelAt: 0.42,
    aim,
    angle,
    fired: false,
  };
  emitSfx(ctx, 'darkCast', player.wx, player.combo || 0);
  return true;
}

export function startNecroHexSigil(player, input, ctx, detonate = false) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 125, 95, 24);
  player.action = {
    kind: 'skill',
    id: detonate ? 'hex-detonation' : 'hex-sigil',
    detonate,
    elapsed: 0,
    actT: 0,
    duration: 0.48,
    cancelAt: 0.36,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    castDone: false,
  };
  emitSfx(ctx, 'curseHex', player.wx, player.combo || 0);
  return true;
}

export function startNecroOrbitSkulls(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'orbiting-death-skulls',
    elapsed: 0,
    actT: 0,
    duration: 0.46,
    cancelAt: 0.34,
    spawned: false,
  };
  emitSfx(ctx, 'curseHex', player.wx, player.combo || 0);
  return true;
}

export function startNecroPlagueMiasma(player, input, ctx) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 120, 95, 24);
  player.action = {
    kind: 'skill',
    id: 'plague-miasma',
    elapsed: 0,
    actT: 0,
    duration: 0.52,
    cancelAt: 0.38,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    spawned: false,
  };
  emitSfx(ctx, 'darkCast', player.wx, player.combo || 0);
  return true;
}

export function startNecroSoulHarvest(player, input, ctx, lichForm = false) {
  const aim = getPlayerAimVector(player, input, ctx);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: lichForm ? 'lich-reaper-form' : 'soul-harvest',
    lichForm,
    elapsed: 0,
    actT: -0.18,
    duration: 0.58,
    cancelAt: 0.46,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    angle,
    fxSpawned: false,
    reaped: false,
  };
  emitSfx(ctx, 'scytheReap', player.wx, player.combo || 0);
  return true;
}

export function startNecroVoidBlackHole(player, input, ctx) {
  const { clamped } = resolveTargetedPoint(player, input, ctx, 130, 100, 26);
  player.action = {
    kind: 'skill',
    id: 'void-black-hole',
    elapsed: 0,
    actT: 0,
    duration: 0.54,
    cancelAt: 0.4,
    targetWx: clamped.wx,
    targetWz: clamped.wz,
    spawned: false,
  };
  emitSfx(ctx, 'curseHex', player.wx, player.combo || 0);
  return true;
}

// ---- Necromancer Basic Attack: Skull Bolt
export function updateSkullBolt(player, dt, ctx, act) {
  if (!act.fired && act.elapsed >= 0.14) {
    act.fired = true;
    spawnMageProjectile(
      player,
      act.aim,
      {
        kind: 'skull-bolt',
        mod: skullBoltMod,
        modOpts: { speed: 220, light: 0.38 },
        speed: 248,
        damage: 8,
        critChance: 0.12,
        knockback: 55,
        radius: 10,
        maxDist: 330,
        pierce: (player.lichFormTimer || 0) > 0,
        manaRefundOnHit: 6,
        resourceLabel: 'SOUL',
        status: 'blighted',
        statusDuration: 3.5,
        statusMaxStacks: 1,
        isSpell: true,
        element: 'physical',
        palette: VOID_PAL,
        hitSfx: 'darkCast',
      },
      ctx
    );
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  const poseKey = act.elapsed < 0.14 ? 0.45 : 0.95;
  return { ...cleanPose(poseAt(fireballThrowMod.act.poses, poseKey), 1, player.yaw), sa: act.elapsed < 0.14 ? -1.45 : -0.3 };
}

// ---- Necromancer Skill 1: Hex Sigil (+ Mastery: Hex Detonation)
export function updateHexSigil(player, dt, ctx, act) {
  if (!act.castDone && act.elapsed >= 0.18) {
    act.castDone = true;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    const hsFx = spawnWorldFx(ctx, hexSigilMod, act.targetWx, act.targetWz + 1, 0, {
      palette: ['#06040b', '#1b0b33', '#3b1566', '#6922b8', '#9d4cf5', '#b678ff', '#6ae696', '#f4eaff'],
      light: 0.38,
    });
    if (hsFx) {
      let hAge = 0;
      let detonated = false;
      const origU = hsFx.update.bind(hsFx);
      hsFx.update = (dtStep) => {
        hAge += dtStep;
        origU(dtStep);
        if (act.detonate && !detonated && hAge >= 1.4) {
          detonated = true;
          spawnWorldFx(ctx, darkExplosionMod, act.targetWx, act.targetWz, 0, {
            size: 0.9 * aoeRad,
            palette: ['#090412', '#26104a', '#522296', '#8d48e6', '#b678ff', '#6ae696', '#e8ffef'],
            light: 0.4,
          });
          const detRes = hitMonstersInBox(
            player,
            act.targetWx,
            act.targetWz,
            84,
            54,
            26,
            {
              critChance: 0.18,
              knockback: 110,
              status: 'blighted',
              statusDuration: 4.0,
              element: 'physical',
              isAoe: true,
              isSpell: true,
              palette: PLAGUE_PAL,
              postureDmg: 22,
            },
            ctx
          );
          emitSfx(ctx, 'explosion', act.targetWx, player.combo || 0);
          ctx?.addShake?.(1.4, 0.16);
          if (detRes.hits > 0) ctx?.addHitstop?.(0.06);
        }
      };
    }
    const r = hitMonstersInBox(
      player,
      act.targetWx,
      act.targetWz,
      74,
      48,
      18,
      {
        critChance: 0.12,
        knockback: 35,
        status: 'cursed',
        statusDuration: 6.0,
        element: 'physical',
        isAoe: true,
        isSpell: true,
        palette: VOID_PAL,
        postureDmg: 14,
      },
      ctx
    );
    if (r.hits > 0) ctx?.addHitstop?.(0.045);
    ctx?.addShake?.(0.9, 0.12);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.elapsed)), 1, player.yaw), sa: -1.35 };
}

// ---- Necromancer Tier 5B Mastery: Orbiting Death Skulls
export function updateOrbitingDeathSkulls(player, dt, ctx, act) {
  if (!act.spawned && act.elapsed >= 0.16) {
    act.spawned = true;
    const { projectiles } = getCombatWorld(ctx);
    const zs = getZScale(ctx);

    for (let i = 0; i < 3; i++) {
      const baseA = (i / 3) * Math.PI * 2;
      let age = 0;
      const skullFx = createFx(skullBoltMod, { x: 0, y: 0, speed: 180, light: 0.36, seed: seed() });
      projectiles.push({
        owner: 'player',
        kind: 'orbit-skull',
        pierce: true,
        ignoreWalls: true,
        ignoreBounds: true,
        hitInterval: 0.55,
        hitCooldowns: new Map(),
        wx: player.wx + Math.cos(baseA) * 54,
        wz: player.wz + Math.sin(baseA) * 54 * zs,
        wy: 18,
        vx: -Math.sin(baseA) * 120,
        vz: Math.cos(baseA) * 120 * zs,
        radius: 13,
        traveled: 0,
        maxDist: 9999,
        fxList: [{ fx: skullFx }],
        customUpdate(dtStep) {
          age += dtStep;
          if (age >= 5.0) return 'expire';
          const th = baseA + age * 3.8;
          this.wx = player.wx + Math.cos(th) * 56;
          this.wz = player.wz + Math.sin(th) * 56 * zs;
          this.vx = -Math.sin(th) * 140;
          this.vz = Math.cos(th) * 140 * zs;
          return null;
        },
        onHit(target, c) {
          if (!target || target.hp <= 0) return;
          applyDamageToMonster(
            target,
            14,
            {
              player,
              fromWx: player.wx,
              fromWz: player.wz,
              knockback: 45,
              status: 'blighted',
              statusDuration: 3.5,
              isSpell: true,
              isAoe: true,
              palette: PLAGUE_PAL,
              postureDmg: 10,
            },
            c
          );
          if (target.hp > 0) applyStatusToMonster(target, 'cursed', 4.0, c);
          emitSfx(c, 'darkCast', this.wx, 0);
        },
      });
    }
    ctx?.addShake?.(1.0, 0.14);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.elapsed)), 1, player.yaw), sa: -1.4 };
}

// ---- Necromancer Skill 2: Plague Miasma (Ground Blight + Poison + Grasping Slow)
export function updatePlagueMiasma(player, dt, ctx, act) {
  if (!act.spawned && act.elapsed >= 0.2) {
    act.spawned = true;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    const { worldFx, monsters } = getCombatWorld(ctx);
    const poolRad = Math.min(64, Math.round(62 * aoeRad));
    const pmFx = createFx(plagueMiasmaMod, {
      x: 0,
      y: 0,
      radius: poolRad,
      light: 0.36,
      seed: seed(),
    });
    const entry = { wx: act.targetWx, wz: act.targetWz, wy: 0, fx: pmFx };
    let age = 0;
    let pulseTimer = 0.05;
    const origU = pmFx.update.bind(pmFx);
    const origDone = pmFx.done ? pmFx.done.bind(pmFx) : () => false;
    pmFx.update = (dtStep) => {
      age += dtStep;
      origU(dtStep);
      pulseTimer -= dtStep;
      if (pulseTimer <= 0 && age < 2.65) {
        pulseTimer = 0.44;
        const rX = 78 * aoeRad;
        const rZ = 54 * aoeRad;
        const hitSet = new Set();
        for (const m of monsters) {
          if (!m || m.hp <= 0) continue;
          if (Math.abs(m.wx - entry.wx) <= rX + (m.radius || 10) && Math.abs(m.wz - entry.wz) <= rZ + 8) {
            m.graspingSlowTimer = Math.max(m.graspingSlowTimer || 0, 0.75);
            applyStatusToMonster(m, 'blighted', 1.2, ctx, { maxStacks: 2 });
            hitSet.add(m.id);
          }
        }
        if (hitSet.size > 0) {
          hitMonstersInBox(
            player,
            entry.wx,
            entry.wz,
            78,
            54,
            4,
            {
              critChance: 0.1,
              knockback: 12,
              isDot: true,
              status: 'poisoned',
              statusDuration: 0.8,
              isAoe: true,
              isSpell: true,
              palette: PLAGUE_PAL,
              silent: true,
            },
            ctx
          );
        }
      }
    };
    pmFx.done = () => age >= 2.75 || Boolean(origDone());
    worldFx.push(entry);
    emitSfx(ctx, 'slime', entry.wx, player.combo || 0);
    ctx?.addShake?.(0.9, 0.14);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.elapsed)), 1, player.yaw), sa: -1.1 };
}

// ---- Necromancer Skill 3 / Lich Form: Soul Harvest (Stack Detonation + Drain)
export function updateSoulHarvest(player, dt, ctx, act) {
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
      palette: ['#07040c', '#180a2e', '#381666', '#6c2cb8', '#b678ff', '#6ae696', '#d8fff2', '#ffffff'],
      light: 0.4,
      seed: seed(),
    });
    player.fxList.push({ fx: reapFx, rotate2d: true, angle: fxAngle, pivotY: -18 });
  }
  if (!act.reaped && act.elapsed >= 0.22) {
    act.reaped = true;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    const stanceReach = player.weaponStance === 'scythe' ? 1.15 : 1.0;
    const cx = player.wx + (act.dirX || player.face) * 32 * stanceReach;
    const cz = player.wz + (act.dirZ || 0) * 22 * stanceReach;
    const rX = 72 * aoeRad * stanceReach;
    const rZ = 48 * aoeRad * stanceReach;
    const { monsters } = getCombatWorld(ctx);
    let hitsCount = 0;
    let anyCrit = false;
    for (const m of monsters) {
      if (!m || m.hp <= 0) continue;
      if (Math.abs(m.wx - cx) <= rX + (m.radius || 10) && Math.abs(m.wz - cz) <= rZ) {
        const stackBonus =
          (m.statusesMap?.blighted?.stacks || 0) +
          (m.statusesMap?.poisoned?.stacks || 0) +
          (m.statusesMap?.cursed ? 1 : 0);
        const dmg = (act.lichForm ? 48 : 36) + stackBonus * 10;
        const res = applyDamageToMonster(
          m,
          dmg,
          {
            player,
            fromWx: player.wx,
            fromWz: player.wz,
            critChance: act.lichForm ? 0.24 : 0.16,
            knockback: 115,
            element: 'physical',
            isAoe: true,
            isSpell: true,
            postureDmg: act.lichForm ? 34 : 24,
            palette: stackBonus > 0 ? PLAGUE_PAL : VOID_PAL,
          },
          ctx
        );
        if (res.hit) {
          hitsCount++;
          if (res.isCrit) anyCrit = true;
          if (stackBonus > 0 && m.hp > 0) {
            clearMonsterStatus(m, 'blighted');
            clearMonsterStatus(m, 'poisoned');
            spawnFloatingText(ctx, m.wx, m.wz, 28, `HARVEST x${stackBonus}`, true, '#6ae696');
          }
        }
      }
    }
    hitDestructiblesInBox(cx, cz, rX, rZ, 34, { player, fromWx: player.wx, fromWz: player.wz }, ctx);
    if (hitsCount > 0) {
      const healAmt = Math.min(28, hitsCount * 5);
      const soulGain = Math.min(24, hitsCount * 4);
      player.hp = Math.min(player.maxHp, player.hp + healAmt);
      player.resource = Math.min(player.maxResource, player.resource + soulGain);
      spawnFloatingText(ctx, player.wx, player.wz, 24, `+${healAmt} HP`, false, '#6ae696');
      emitSfx(ctx, 'soulDrain', player.wx, player.combo || 0);
      ctx?.addHitstop?.(anyCrit ? 0.1 : 0.065);
      ctx?.addShake?.(1.7, 0.18);
    }
    if (act.lichForm) {
      player.lichFormTimer = 6.0;
      spawnFloatingText(ctx, player.wx, player.wz, 34, 'LICH FORM!', true, '#b678ff');
    }
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(scytheReapMod.act.poses, Math.min(1.5, Math.max(-0.2, act.actT))), 1, player.yaw);
}

// ---- Necromancer Tier 10A Mastery: Void Black Hole
export function updateVoidBlackHole(player, dt, ctx, act) {
  if (!act.spawned && act.elapsed >= 0.2) {
    act.spawned = true;
    const aoeRad = player.mods?.aoeRadiusMult || 1;
    const { worldFx, monsters } = getCombatWorld(ctx);
    const bhFx = createFx(blackHoleMod, { x: 0, y: 0, light: 0.38, seed: seed() });
    const entry = { wx: act.targetWx, wz: act.targetWz, wy: 0, fx: bhFx };
    let age = 0;
    let pulseTimer = 0.25;
    let collapsed = false;
    const origU = bhFx.update.bind(bhFx);
    bhFx.update = (dtStep) => {
      age += dtStep;
      origU(dtStep);
      for (const m of monsters) {
        if (!m || m.hp <= 0 || m.kind === 'dummy' || m.isBoss) continue;
        const dx = entry.wx - m.wx;
        const dz = entry.wz - m.wz;
        const dist = Math.hypot(dx, dz);
        if (dist > 14 && dist <= 155 * aoeRad) {
          m.wx += (dx / dist) * 66 * dtStep;
          m.wz += (dz / dist) * 48 * dtStep;
        }
      }
      pulseTimer -= dtStep;
      if (pulseTimer <= 0 && age < 1.8) {
        pulseTimer = 0.42;
        hitMonstersInBox(
          player,
          entry.wx,
          entry.wz,
          96,
          64,
          12,
          {
            knockback: 0,
            status: 'cursed',
            statusDuration: 5.0,
            isAoe: true,
            isSpell: true,
            palette: VOID_PAL,
            silent: true,
          },
          ctx
        );
      }
      if (!collapsed && age >= 1.85) {
        collapsed = true;
        spawnWorldFx(ctx, darkExplosionMod, entry.wx, entry.wz, 0, { size: 0.95, light: 0.4 });
        const r = hitMonstersInBox(
          player,
          entry.wx,
          entry.wz,
          106,
          68,
          52,
          {
            critChance: 0.24,
            knockback: 145,
            status: 'blighted',
            statusDuration: 4.0,
            isAoe: true,
            isSpell: true,
            postureDmg: 36,
            palette: PLAGUE_PAL,
          },
          ctx
        );
        if (r.hits > 0) {
          const healAmt = Math.min(30, r.hits * 6);
          player.hp = Math.min(player.maxHp, player.hp + healAmt);
          emitSfx(ctx, 'soulDrain', entry.wx, player.combo || 0);
          ctx?.addShake?.(2.0, 0.22);
        }
      }
    };
    bhFx.done = () => age >= 2.2;
    worldFx.push(entry);
    emitSfx(ctx, 'explosion', entry.wx, player.combo || 0);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(frostNovaMod.act.poses, Math.max(0, act.elapsed)), 1, player.yaw), sa: -1.45 };
}
