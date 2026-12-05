import { PAL, clamp, createFx, poseAt } from '../../../../vendor/pixelfx/src/core/index.js';
import * as fireballThrowMod from '../../../../vendor/pixelfx/src/fx/moves/fireball-throw.js';
import * as fireballMod from '../../../../vendor/pixelfx/src/fx/fire/fireball.js';
import * as plasmaShotMod from '../../../../vendor/pixelfx/src/fx/projectiles/plasma-shot.js';
import * as spellChargeMod from '../../../../vendor/pixelfx/src/fx/arcane/spell-charge.js';
import * as frostNovaMod from '../../../../vendor/pixelfx/src/fx/ice/frost-nova.js';
import * as lightningCallMod from '../../../../vendor/pixelfx/src/fx/moves/lightning-call.js';
import * as lightningStrikeMod from '../../../../vendor/pixelfx/src/fx/lightning/lightning-strike.js';
import { emitSfx, getWorldBounds, getZScale, seed, spawnWorldFx, syncPlayerYawFromAim } from '../world.js';
import { cleanPose } from '../actors.js';
import { findBestAimPoint, getPlayerAimVector } from '../aim.js';
import { hitMonstersInBox } from '../damage.js';
import { spawnMageProjectile } from '../projectiles.js';

// ---- Mage Attacks & Skills

export function startMageBolt(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 280);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'atk',
    id: 'arcane-bolt',
    elapsed: 0,
    duration: 0.52,
    cancelAt: 0.39,
    fired: false,
    aim,
  };
  emitSfx(ctx, 'arcaneBolt', player.wx, player.combo || 0);
  return true;
}

export function startMageFireball(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 300);
  syncPlayerYawFromAim(player, aim.angle);
  const chargeFx = createFx(spellChargeMod, {
    x: 0,
    y: 0,
    palette: PAL.fire,
    flip: player.face < 0,
    light: 0.36,
    seed: seed(),
  });
  player.fxList.push({ fx: chargeFx, tag: 'cast-charge' });
  player.action = {
    kind: 'skill',
    id: 'fireball',
    elapsed: 0,
    duration: 0.46,
    cancelAt: 0.36,
    fired: false,
    aim,
    chargeFx,
  };
  emitSfx(ctx, 'fireball', player.wx, player.combo || 0);
  return true;
}

export function startMageFrostNova(player, input, ctx) {
  const aim = getPlayerAimVector(player, input, ctx);
  if (aim.hasExplicitAim) syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'frost-nova',
    elapsed: 0,
    actT: -0.14,
    duration: 0.62,
    cancelAt: 0.52,
    erupted: false,
    fxStarted: false,
  };
  emitSfx(ctx, 'frost', player.wx, player.combo || 0);
  return true;
}

export function startMageLightningCall(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 290);
  let tx = aim.wx;
  let tz = aim.wz;
  const dx = tx - player.wx;
  const dz = tz - player.wz;
  const dist = Math.hypot(dx, dz);
  if (dist > 300) {
    tx = player.wx + (dx / dist) * 300;
    tz = player.wz + (dz / dist) * 300;
  }
  const bounds = getWorldBounds(ctx);
  const targetWx = clamp(tx, bounds.minX + 10, bounds.maxX - 10);
  const targetWz = clamp(tz, bounds.minZ + 6, bounds.maxZ - 6);
  const zs = getZScale(ctx);
  const ldx = targetWx - player.wx;
  const ldz = targetWz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(ldx, ldz) > 6 ? Math.atan2(ldz * zs, ldx) : aim.angle);

  const strikeFx = spawnWorldFx(ctx, lightningStrikeMod, targetWx, targetWz, 0, { light: 0.4 });
  const origUpdate = strikeFx.update.bind(strikeFx);
  const bolts = [
    { delay: 0.76, dmg: 20, stun: 1.6, amp: 1.4, crit: false, fired: false },
    { delay: 1.04, dmg: 14, stun: 0, amp: 0.9, crit: false, fired: false },
    { delay: 1.26, dmg: 18, stun: 0.6, amp: 1.5, crit: false, fired: false },
  ];
  let strikeElapsed = 0;
  strikeFx.update = (dt) => {
    origUpdate(dt);
    strikeElapsed += dt;
    for (const s of bolts) {
      if (!s.fired && strikeElapsed >= s.delay) {
        s.fired = true;
        const res = hitMonstersInBox(
          player,
          targetWx,
          targetWz,
          44,
          30,
          s.dmg,
          {
            forceCrit: s.crit,
            critChance: 0.3,
            knockback: 45,
            status: s.stun > 0 ? 'stunned' : null,
            statusDuration: s.stun,
            electrified: true,
            skin: 'shock',
            palette: PAL.volt,
            element: 'lightning',
            isAoe: true,
            isSpell: true,
            postureDmg: s.crit ? 22 : 14,
          },
          ctx
        );
        emitSfx(ctx, 'lightning', targetWx, player.combo || 0);
        ctx?.addShake?.(s.amp, 0.2);
        if (res.hits > 0) ctx?.addHitstop?.(s.crit ? 0.09 : 0.05);
      }
    }
  };

  player.action = {
    kind: 'skill',
    id: 'lightning-call',
    elapsed: 0,
    actT: 0.08,
    duration: 0.56,
    cancelAt: 0.44,
  };
  emitSfx(ctx, 'arcaneBolt', player.wx, player.combo || 0);
  return true;
}

// ---- Mage Basic Attack: Arcane Bolt
export function updateArcaneBolt(player, dt, ctx, act) {
  if (!act.fired && act.elapsed >= 0.14) {
    act.fired = true;
    spawnMageProjectile(player, act.aim, {
      kind: 'arcane-bolt',
      mod: plasmaShotMod,
      modOpts: { palette: PAL.arcane, size: 4, speed: 210, light: 0.38 },
      speed: 225,
      damage: 13,
      critChance: 0.12,
      knockback: 65,
      radius: 9,
      maxDist: 320,
      manaRefundOnHit: 4,
      isSpell: true,
      element: 'physical',
    }, ctx);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  const poseKey = act.elapsed < 0.14 ? 0.5 : 0.95;
  return { ...cleanPose(poseAt(fireballThrowMod.act.poses, poseKey), 1, player.yaw), sa: act.elapsed < 0.14 ? -1.45 : -0.35 };
}

// ---- Mage Skill 1: Fireball
export function updateFireball(player, dt, ctx, act) {
  if (!act.fired && act.elapsed >= 0.24) {
    act.fired = true;
    if (act.chargeFx) {
      act.chargeFx.stop?.();
      player.fxList = player.fxList.filter((e) => e.fx !== act.chargeFx);
    }
    spawnMageProjectile(player, act.aim, {
      kind: 'fireball',
      mod: fireballMod,
      modOpts: { radius: 5, speed: 140, light: 0.38 },
      speed: 225,
      damage: 28,
      critChance: 0.16,
      knockback: 130,
      radius: 11,
      maxDist: 330,
      aoeRangeX: 58,
      aoeRangeZ: 38,
      status: 'burning',
      statusDuration: 3.2,
      explosive: true,
      element: 'fire',
      isAoe: true,
      isSpell: true,
    }, ctx);
  }
  if (act.elapsed >= act.duration) {
    if (act.chargeFx) {
      act.chargeFx.stop?.();
      player.fxList = player.fxList.filter((e) => e.fx !== act.chargeFx);
    }
    player.action = null;
    return null;
  }
  const tPose = act.elapsed < 0.22 ? 0.25 : 0.95;
  return { ...cleanPose(poseAt(fireballThrowMod.act.poses, tPose), 1, player.yaw), sa: act.elapsed < 0.22 ? -1.55 : -0.25 };
}

// ---- Mage Skill 2: Frost Nova
export function updateFrostNova(player, dt, ctx, act) {
  const speed = act.actT < 0 ? 1.8 : 1.4;
  act.actT += dt * speed;
  const aoeRad = player.mods?.aoeRadiusMult || 1;
  if (!act.fxStarted && act.actT >= 0.02) {
    act.fxStarted = true;
    spawnWorldFx(ctx, frostNovaMod, player.wx, player.wz, 0, {
      reach: Math.round(92 * aoeRad),
      light: 0.38,
    });
  }
  if (!act.erupted && act.actT >= 0.42) {
    act.erupted = true;
    const r = hitMonstersInBox(
      player,
      player.wx,
      player.wz,
      96,
      58,
      30,
      {
        critChance: 0.14,
        knockback: 68,
        status: 'frozen',
        statusDuration: 2.4,
        skin: 'ice',
        palette: PAL.ice,
        element: 'ice',
        isAoe: true,
        isSpell: true,
        postureDmg: 18,
      },
      ctx
    );
    ctx?.addShake?.(1.4, 0.18);
    if (r.hits > 0) ctx?.addHitstop?.(0.08);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(frostNovaMod.act.poses, act.actT), 1, player.yaw), sa: act.actT < 0.42 ? -1.65 : -0.6 };
}

// ---- Mage Skill 3: Lightning Call
export function updateLightningCall(player, dt, ctx, act) {
  act.actT += dt * 1.45;
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return { ...cleanPose(poseAt(lightningCallMod.act.poses, act.actT), 1, player.yaw), sa: act.actT < 0.72 ? -1.65 : -0.4 };
}
