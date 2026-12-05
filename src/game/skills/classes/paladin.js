import { PAL, clamp, createFx, poseAt } from '../../../../vendor/pixelfx/src/core/index.js';
import * as swordSlashMod from '../../../../vendor/pixelfx/src/fx/melee/sword-slash.js';
import * as holySmiteMod from '../../../../vendor/pixelfx/src/fx/moves/holy-smite.js';
import * as smiteMod from '../../../../vendor/pixelfx/src/fx/holy/smite.js';
import * as celestialCleaveMod from '../../../../vendor/pixelfx/src/fx/holy/celestial-cleave.js';
import * as holyPillarMod from '../../../../vendor/pixelfx/src/fx/holy/holy-pillar.js';
import { advanceAlongWorld, clampPosSafe, emitSfx, getZScale, seed, spawnFloatingText, spawnWorldFx, syncPlayerYawFromAim } from '../world.js';
import { cleanPose } from '../actors.js';
import { findBestAimPoint, resolveActionAngle } from '../aim.js';
import { hitMonstersInBox } from '../damage.js';
import { spawnBlessedHammers, spawnConsecrationZone } from './paladinEffects.js';

export function startPaladinStrike(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 120);
  const angle = syncPlayerYawFromAim(player, aim.angle);
  const isSword = player.weaponStance === 'sword_shield';
  if (isSword) {
    player.action = {
      kind: 'atk',
      id: 'paladin-sunblade',
      elapsed: 0,
      actT: -0.08,
      duration: 0.52,
      cancelAt: 0.38,
      dirX: aim.dirX,
      dirZ: aim.dirZ,
      angle,
      fxSpawned: false,
      stepped: false,
      hitDone: false,
    };
    emitSfx(ctx, 'swing', player.wx, player.combo || 0);
  } else {
    player.action = {
      kind: 'atk',
      id: 'paladin-hammer-cleave',
      elapsed: 0,
      actT: -0.24,
      duration: 0.82,
      cancelAt: 0.62,
      dirX: aim.dirX,
      dirZ: aim.dirZ,
      angle,
      fxSpawned: false,
      stepped: false,
      hitDone: false,
    };
    emitSfx(ctx, 'hammerSwing', player.wx, player.combo || 0);
  }
  return true;
}

export function startPaladinBlessedHammers(player, input, ctx, variant = 'base') {
  const aim = findBestAimPoint(player, input, ctx, 180);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'paladin-hammers',
    variant,
    elapsed: 0,
    actT: -0.1,
    duration: 0.42,
    cancelAt: 0.28,
    aim,
    launched: false,
  };
  emitSfx(ctx, 'blessedHammer', player.wx, player.combo || 0);
  return true;
}

export function startPaladinConsecration(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 140);
  syncPlayerYawFromAim(player, aim.angle);
  player.action = {
    kind: 'skill',
    id: 'paladin-consecration',
    elapsed: 0,
    actT: -0.1,
    duration: 0.44,
    cancelAt: 0.3,
    castDone: false,
  };
  emitSfx(ctx, 'consecration', player.wx, player.combo || 0);
  return true;
}

export function startPaladinHeavensWrath(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 280);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const target = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 105,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 65,
    24,
    ctx
  );
  const zs = getZScale(ctx);
  const hdx = target.wx - player.wx;
  const hdz = target.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(hdx, hdz) > 6 ? Math.atan2(hdz * zs, hdx) : aim.angle);
  player.action = {
    kind: 'skill',
    id: 'paladin-heavens-wrath',
    elapsed: 0,
    actT: 0,
    duration: 0.68,
    cancelAt: 0.52,
    targetWx: target.wx,
    targetWz: target.wz,
    smote: false,
  };
  emitSfx(ctx, 'charge', player.wx, player.combo || 0);
  return true;
}

export function startPaladinCathedralJudgment(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 280);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const target = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 110,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 65,
    24,
    ctx
  );
  const zs = getZScale(ctx);
  const cdx = target.wx - player.wx;
  const cdz = target.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(cdx, cdz) > 6 ? Math.atan2(cdz * zs, cdx) : aim.angle);
  player.action = {
    kind: 'skill',
    id: 'cathedral-judgment',
    elapsed: 0,
    actT: 0,
    duration: 0.85,
    cancelAt: 0.64,
    dirX: aim.dirX,
    dirZ: aim.dirZ,
    targetWx: target.wx,
    targetWz: target.wz,
    pillarsDone: 0,
  };
  emitSfx(ctx, 'charge', player.wx, player.combo || 0);
  return true;
}

export function startPaladinArchangelDescent(player, input, ctx) {
  const aim = findBestAimPoint(player, input, ctx, 260);
  const rawAim = input?.getAimWorld?.();
  const useCursor = rawAim && Number.isFinite(rawAim.wx) && Number.isFinite(rawAim.wz);
  const target = clampPosSafe(
    useCursor ? rawAim.wx : aim.hasExplicitAim ? aim.wx : player.wx + aim.dirX * 115,
    useCursor ? rawAim.wz : aim.hasExplicitAim ? aim.wz : player.wz + aim.dirZ * 65,
    20,
    ctx
  );
  const zs = getZScale(ctx);
  const adx = target.wx - player.wx;
  const adz = target.wz - player.wz;
  syncPlayerYawFromAim(player, Math.hypot(adx, adz) > 6 ? Math.atan2(adz * zs, adx) : aim.angle);
  player.invulnTimer = Math.max(player.invulnTimer, 0.45);
  player.action = {
    kind: 'skill',
    id: 'archangel-descent',
    elapsed: 0,
    actT: 0,
    duration: 0.78,
    cancelAt: 0.62,
    startWx: player.wx,
    startWz: player.wz,
    targetWx: target.wx,
    targetWz: target.wz,
    slammed: false,
  };
  emitSfx(ctx, 'jump', player.wx, player.combo || 0);
  return true;
}

// ---- Paladin Sunblade & Cross Aegis Fast Strike (+15% Attack Speed)
export function updatePaladinSunblade(player, dt, ctx, act) {
  const dirX = act.dirX ?? player.face;
  const dirZ = act.dirZ ?? 0;
  const fxAngle = resolveActionAngle(act, player, ctx);
  const spdScale = 1.0;
  act.actT += dt * (act.actT < 0 ? 1.5 : spdScale);
  if (!act.fxSpawned && act.actT >= 0) {
    act.fxSpawned = true;
    const fx = createFx(swordSlashMod, {
      x: 0,
      y: 0,
      flip: false,
      palette: PAL.gold,
      light: 0.38,
      seed: seed(),
    });
    player.fxList.push({ fx, rotate2d: true, angle: fxAngle, pivotY: -18 });
  }
  if (!act.stepped && act.actT >= 0.01) {
    act.stepped = true;
    advanceAlongWorld(player, dirX * 5, dirZ * 5, ctx);
  }
  if (!act.hitDone && act.actT >= 0.06) {
    act.hitDone = true;
    const hitWx = player.wx + dirX * 26;
    const hitWz = player.wz + dirZ * 18;
    const res = hitMonstersInBox(
      player,
      hitWx,
      hitWz,
      42,
      28,
      14,
      { critChance: 0.12, knockback: 95, postureDmg: 12, palette: PAL.gold },
      ctx
    );
    if (res.hits > 0) {
      const prevRes = player.resource;
      player.resource = Math.min(player.maxResource, player.resource + 8);
      const gained = Math.round(player.resource - prevRes);
      if (gained > 0) {
        spawnFloatingText(ctx, player.wx, player.wz, 22, `+${gained} FTH`, false, '#ffe468');
      }
      ctx?.addHitstop?.(res.anyCrit ? 0.06 : 0.035);
      ctx?.addShake?.(res.anyCrit ? 1.1 : 0.6, 0.12);
    }
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(swordSlashMod.act.poses, act.actT), 1, player.yaw);
}

// ---- Paladin 2H Celestial Hammer Cleave (holy/celestial-cleave)
export function updatePaladinHammerCleave(player, dt, ctx, act) {
  const dirX = act.dirX ?? player.face;
  const dirZ = act.dirZ ?? 0;
  const fxAngle = resolveActionAngle(act, player, ctx);
  act.actT += dt * (act.actT < 0 ? 1.45 : 1.15);
  if (!act.fxSpawned && act.actT >= 0) {
    act.fxSpawned = true;
    const fx = createFx(celestialCleaveMod, {
      x: 0,
      y: 0,
      flip: false,
      light: 0.38,
      seed: seed(),
    });
    player.fxList.push({ fx, rotate2d: true, angle: fxAngle, pivotY: -18 });
  }
  if (!act.stepped && act.actT >= 0.08) {
    act.stepped = true;
    advanceAlongWorld(player, dirX * 8, dirZ * 6, ctx);
  }
  if (!act.hitDone && act.actT >= 0.22) {
    act.hitDone = true;
    const hitWx = player.wx + dirX * 32;
    const hitWz = player.wz + dirZ * 22;
    const res = hitMonstersInBox(
      player,
      hitWx,
      hitWz,
      52,
      34,
      12,
      {
        critChance: 0.14,
        knockback: 135,
        element: 'heavy',
        postureDmg: 22,
        palette: PAL.gold,
      },
      ctx
    );
    if (res.hits > 0) {
      const prevRes = player.resource;
      player.resource = Math.min(player.maxResource, player.resource + 8);
      const gained = Math.round(player.resource - prevRes);
      if (gained > 0) {
        spawnFloatingText(ctx, player.wx, player.wz, 22, `+${gained} FTH`, false, '#ffe468');
      }
      ctx?.addHitstop?.(res.anyCrit ? 0.065 : 0.05);
      ctx?.addShake?.(res.anyCrit ? 1.4 : 1.0, 0.16);
    }
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(celestialCleaveMod.act.poses, clamp(act.actT, -0.38, 1.06)), 1, player.yaw);
}

// ---- Paladin Skill 3 / Masteries: Blessed Hammers (holy/blessed-hammer)
export function updatePaladinHammers(player, dt, ctx, act) {
  const spdScale = player.weaponStance === 'sword_shield' ? 1.15 : 1.0;
  act.actT += dt * 1.45 * spdScale;
  if (!act.launched && act.elapsed >= 0.14) {
    act.launched = true;
    spawnBlessedHammers(player, act.aim, act.variant || 'base', ctx);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(celestialCleaveMod.act.poses, clamp(act.actT, -0.38, 0.85)), 1, player.yaw);
}

// ---- Paladin Skill 4: Consecration (holy/consecration)
export function updatePaladinConsecration(player, dt, ctx, act) {
  const spdScale = player.weaponStance === 'sword_shield' ? 1.15 : 1.0;
  act.actT += dt * 1.5 * spdScale;
  if (!act.castDone && act.elapsed >= 0.16) {
    act.castDone = true;
    spawnConsecrationZone(player, player.wx, player.wz, ctx);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.2, act.actT)), 1, player.yaw);
}

// ---- Paladin Skill 5: Heaven's Wrath (moves/holy-smite + holy/smite + holy/feather-burst)
export function updatePaladinHeavensWrath(player, dt, ctx, act) {
  const spdScale = player.weaponStance === 'sword_shield' ? 1.15 : 1.0;
  act.actT += dt * 1.55 * spdScale;
  if (!act.smote && act.elapsed >= 0.34) {
    act.smote = true;
    const smFx = spawnWorldFx(ctx, smiteMod, act.targetWx, act.targetWz, 0, {
      palette: PAL.gold,
      light: 0.4,
    });
    smFx?.update?.(0.45);
    const r = hitMonstersInBox(
      player,
      act.targetWx,
      act.targetWz,
      106,
      68,
      44,
      {
        critChance: 0.2,
        knockback: 170,
        status: 'stunned',
        statusDuration: 1.6,
        element: 'heavy',
        isAoe: true,
        postureDmg: 42,
        undeadMult: 1.6,
        palette: PAL.gold,
      },
      ctx
    );
    emitSfx(ctx, 'holySmite', act.targetWx, player.combo || 0);
    ctx?.addShake?.(2.1, 0.24);
    if (r.hits > 0) ctx?.addHitstop?.(0.11);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.8, act.actT)), 1, player.yaw);
}

// ---- Paladin Tier 10A: Cathedral Judgment (3x Cascading holy/holy-pillar)
export function updateCathedralJudgment(player, dt, ctx, act) {
  act.actT += dt * 1.45;
  const times = [0.18, 0.36, 0.54];
  const offsets = [0, -56, 56];
  while (act.pillarsDone < times.length && act.elapsed >= times[act.pillarsDone]) {
    const idx = act.pillarsDone;
    act.pillarsDone += 1;
    const rawWx = act.targetWx + (idx === 0 ? 0 : (act.dirX || player.face) * (idx * 34) + offsets[idx] * 0.45);
    const rawWz = act.targetWz + (idx === 0 ? 0 : (idx === 1 ? -18 : 18));
    const pos = clampPosSafe(rawWx, rawWz, 20, ctx);
    const hpFx = spawnWorldFx(ctx, holyPillarMod, pos.wx, pos.wz, 0, {
      shafts: 4,
      light: 0.38,
      seed: seed(),
    });
    hpFx?.update?.(0.45);
    const r = hitMonstersInBox(
      player,
      pos.wx,
      pos.wz,
      74,
      48,
      32,
      {
        critChance: 0.18,
        knockback: 125,
        status: 'stunned',
        statusDuration: 1.5,
        element: 'heavy',
        isAoe: true,
        postureDmg: 30,
        undeadMult: 1.6,
        palette: PAL.gold,
      },
      ctx
    );
    emitSfx(ctx, 'holySmite', pos.wx, player.combo || 0);
    ctx?.addShake?.(1.7, 0.18);
    if (r.hits > 0) ctx?.addHitstop?.(0.065);
  }
  if (act.elapsed >= act.duration) {
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(holySmiteMod.act.poses, Math.min(1.8, act.actT)), 1, player.yaw);
}

// ---- Paladin Tier 10B: Archangel Descent (Leap + Slam + Consecration + holy/resurrection shockwave)
export function updateArchangelDescent(player, dt, ctx, act) {
  act.actT += dt * 1.45;
  const leapEnd = 0.42;
  if (!act.slammed) {
    const u = clamp(act.elapsed / leapEnd, 0, 1);
    advanceAlongWorld(
      player,
      act.startWx + (act.targetWx - act.startWx) * u - player.wx,
      act.startWz + (act.targetWz - act.startWz) * u - player.wz,
      ctx
    );
    player.wy = Math.sin(u * Math.PI) * 56;
  }
  if (!act.slammed && act.elapsed >= leapEnd) {
    act.slammed = true;
    player.wy = 0;
    spawnConsecrationZone(player, player.wx, player.wz, ctx);

    const r = hitMonstersInBox(
      player,
      player.wx,
      player.wz,
      104,
      66,
      52,
      {
        critChance: 0.22,
        knockback: 190,
        status: 'stunned',
        statusDuration: 1.8,
        element: 'heavy',
        isAoe: true,
        postureDmg: 48,
        undeadMult: 1.6,
        palette: PAL.gold,
      },
      ctx
    );
    emitSfx(ctx, 'hammerSwing', player.wx, player.combo || 0);
    ctx?.addShake?.(2.4, 0.24);
    if (r.hits > 0) ctx?.addHitstop?.(0.12);
  }
  if (act.elapsed >= act.duration) {
    player.wy = 0;
    player.action = null;
    return null;
  }
  return cleanPose(poseAt(celestialCleaveMod.act.poses, clamp(act.actT, -0.38, 1.06)), 1, player.yaw);
}
