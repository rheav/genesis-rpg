import { PAL, createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as blessingMod from '../../../vendor/pixelfx/src/fx/holy/blessing.js';
import * as divineShieldMod from '../../../vendor/pixelfx/src/fx/holy/divine-shield.js';
import * as forceFieldMod from '../../../vendor/pixelfx/src/fx/scifi/force-field.js';
import * as poofMod from '../../../vendor/pixelfx/src/fx/spawn/poof.js';
import * as plasmaShotMod from '../../../vendor/pixelfx/src/fx/projectiles/plasma-shot.js';
import * as ricochetMod from '../../../vendor/pixelfx/src/fx/impacts/ricochet.js';
import * as smallExplosionMod from '../../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import * as hitSparkMod from '../../../vendor/pixelfx/src/fx/impacts/hit-spark.js';
import * as healMod from '../../../vendor/pixelfx/src/fx/holy/heal.js';
import * as parryMod from '../../../vendor/pixelfx/src/fx/impacts/parry.js';
import * as shieldBlockMod from '../../../vendor/pixelfx/src/fx/impacts/shield-block.js';
import { emitSfx, getCombatWorld, getZScale, seed, spawnFloatingText, spawnWorldFx } from './world.js';
import { buildActorFromPose } from './actors.js';
import { makeProjectileAngle } from './aim.js';
import { applyDamageToMonster, hitDestructiblesInBox, hitMonstersInBox } from './damage.js';
import { VOID_PAL } from './palettes.js';
import { applyStatusToMonster } from './status.js';

function addTimedPlayerFx(player, mod, lifeSec, opts = {}, entryOpts = {}) {
  const fx = createFx(mod, { x: 0, y: 0, seed: seed(), light: 0.38, ...opts });
  const origUpdate = fx.update.bind(fx);
  const origDone = fx.done ? fx.done.bind(fx) : () => false;
  let elapsed = 0;
  fx.update = (dt) => {
    elapsed += dt;
    origUpdate(dt);
  };
  fx.done = () => elapsed >= lifeSec || Boolean(origDone());
  player.fxList.push({ fx, ...entryOpts });
  return fx;
}

function spawnParryRadiantBurst(player) {
  const actorDesc = buildActorFromPose(player.pose, player.paletteMap);
  addTimedPlayerFx(player, blessingMod, 0.72, { actor: actorDesc, light: 0.38 });
}

/**
 * Reflect an enemy projectile back at monsters along aim / towards nearest threat.
 */
export function reflectProjectile(pr, player, ctx, triggerFx = false) {
  if (!pr || pr.owner === 'player') return false;
  const mods = player.mods || {};
  const hasMirror = (mods.mirrorAegis || 0) > 0;
  const speedMult = hasMirror ? 2.0 : 1.55;
  const dmgMult = hasMirror ? 2.0 : 1.65;

  const { monsters } = getCombatWorld(ctx);
  let target = null;
  let bestD = Infinity;
  for (const m of monsters) {
    if (!m || m.hp <= 0 || m.kind === 'dummy') continue;
    const d = Math.hypot(m.wx - pr.wx, m.wz - pr.wz);
    if (d < bestD && d <= 360) {
      bestD = d;
      target = m;
    }
  }

  let dirX = -(pr.vx || 1);
  let dirZ = -(pr.vz || 0);
  if (target) {
    dirX = target.wx - pr.wx;
    dirZ = target.wz - pr.wz;
  } else if (Number.isFinite(player.aimDirX)) {
    dirX = player.aimDirX;
    dirZ = player.aimDirZ || 0;
  }
  const len = Math.hypot(dirX, dirZ) || 1;
  dirX /= len;
  dirZ /= len;

  const baseSpeed = Math.hypot(pr.vx || 180, pr.vz || 0) || 180;
  const newSpeed = Math.max(240, baseSpeed * speedMult);
  pr.owner = 'player';
  pr.vx = dirX * newSpeed;
  pr.vz = dirZ * newSpeed;
  pr.traveled = 0;
  pr.maxDist = 420;
  pr.radius = Math.max(pr.radius || 9, 12);

  const reflectedDmg = Math.max(18, Math.round((pr.damage || 16) * dmgMult));
  const { flip, angle } = makeProjectileAngle(pr.vx, pr.vz, getZScale(ctx));
  const boltFx = createFx(plasmaShotMod, {
    x: 0,
    y: 0,
    flip,
    angle,
    palette: hasMirror ? PAL.gold : PAL.arcane,
    size: hasMirror ? 5 : 4,
    speed: newSpeed,
    light: 0.38,
    seed: seed(),
  });
  pr.fxList = [{ fx: boltFx }];
  pr.onHit = (targetHit, c) => {
    if (targetHit && (targetHit.kind === 'barrel' || targetHit.kind === 'crate')) {
      hitDestructiblesInBox(pr.wx, pr.wz, 10, 10, reflectedDmg, { fromWx: player.wx, fromWz: player.wz }, c);
      return;
    }
    if (hasMirror) {
      spawnWorldFx(c, smallExplosionMod, pr.wx, pr.wz, 0, { size: 0.72, palette: PAL.gold });
      hitMonstersInBox(
        player,
        pr.wx,
        pr.wz,
        52,
        34,
        reflectedDmg,
        {
          forceCrit: true,
          knockback: 165,
          postureDmg: 32,
          element: 'heavy',
          isAoe: true,
          palette: PAL.gold,
        },
        c
      );
      emitSfx(c, 'explosion', pr.wx, player.combo || 0);
      c?.addShake?.(1.6, 0.18);
    } else if (targetHit) {
      applyDamageToMonster(
        targetHit,
        reflectedDmg,
        {
          player,
          fromWx: pr.wx - pr.vx * 0.05,
          fromWz: pr.wz - pr.vz * 0.05,
          forceCrit: true,
          knockback: 150,
          postureDmg: 28,
          palette: PAL.gold,
        },
        c
      );
      c?.addHitstop?.(0.06);
    }
  };

  spawnWorldFx(ctx, ricochetMod, pr.wx, pr.wz + 2, 14, { flip: dirX < 0 });
  if (triggerFx) {
    spawnFloatingText(ctx, player.wx, player.wz, 16, 'REFLECT!', true, PAL.gold);
    emitSfx(ctx, 'ricochet', pr.wx, player.combo || 0);
  }
  return true;
}

function triggerPaladinParryBonus(player, ctx, alreadyHitMirror = false) {
  if (player.id !== 'paladin') return;
  player.lastAttackAge = 0;
  spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 2, 16, { height: 18, palette: PAL.gold });
  const prevHp = player.hp;
  player.hp = Math.min(player.maxHp, player.hp + 12);
  const healed = Math.max(0, Math.round(player.hp - prevHp));
  const healActor = buildActorFromPose(player.pose, player.paletteMap);
  player.fxList.push({ fx: createFx(healMod, { x: 0, y: 0, actor: healActor, light: 0.36 }), ox: 0, oz: 0, oy: 0 });
  spawnFloatingText(ctx, player.wx, player.wz, 24, `+${healed || 12} HP`, false, '#74e87e');

  const hasMirror = (player.mods?.mirrorAegis || 0) > 0;
  const burstDmg = 26 + (hasMirror && !alreadyHitMirror ? 20 * player.mods.mirrorAegis : 0);
  hitMonstersInBox(
    player,
    player.wx,
    player.wz,
    104,
    64,
    burstDmg,
    {
      forceCrit: true,
      knockback: 175,
      postureDmg: 42,
      status: 'stunned',
      statusDuration: 2.0,
      isAoe: true,
      palette: PAL.gold,
    },
    ctx
  );
}

export function tryParryProjectiles(player, ctx, radius = 68) {
  const { projectiles } = getCombatWorld(ctx);
  if (!Array.isArray(projectiles) || projectiles.length === 0) return 0;
  const zs = getZScale(ctx);
  let reflected = 0;
  for (const pr of projectiles) {
    if (!pr || pr.owner !== 'enemy') continue;
    const d = Math.hypot(pr.wx - player.wx, (pr.wz - player.wz) / zs);
    if (d <= radius + (pr.radius || 8)) {
      if (reflectProjectile(pr, player, ctx, reflected === 0)) {
        reflected++;
      }
    }
  }
  if (reflected > 0) {
    player.parryWindow = 0;
    player.invulnTimer = Math.max(player.invulnTimer, 0.45);
    player.resource = Math.min(player.maxResource, player.resource + 25);
    player.fxList.push({ fx: createFx(parryMod, { x: 0, y: 0, height: 28, light: 0.38, seed: seed() }) });
    spawnParryRadiantBurst(player);
    emitSfx(ctx, 'parry', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.11, { major: true });
    ctx?.addShake?.(1.7, 0.18);
    ctx?.showBanner?.('REFLECT!', 700);
    if ((player.mods?.mirrorAegis || 0) > 0) {
      hitMonstersInBox(
        player,
        player.wx,
        player.wz,
        82,
        52,
        24 * player.mods.mirrorAegis,
        {
          forceCrit: true,
          knockback: 175,
          postureDmg: 38,
          status: 'stunned',
          statusDuration: 1.5,
          isAoe: true,
          palette: PAL.gold,
        },
        ctx
      );
    }
    triggerPaladinParryBonus(player, ctx, true);
  }
  return reflected;
}

export function stopPlayerDefense(player) {
  player.defending = false;
  player.parryWindow = 0;
  for (const entry of player.fxList) {
    if (entry.tag === 'guard-aura' || entry.tag === 'ward-aura' || entry.tag === 'evade-aura') {
      entry.fx.stop?.();
    }
  }
  player.fxList = player.fxList.filter(
    (e) => e.tag !== 'guard-aura' && e.tag !== 'ward-aura' && e.tag !== 'evade-aura'
  );
}

/**
 * Resolve incoming hit while player is defending (Parry / Shield Block / Arcane Ward).
 * Returns `{ handled: boolean, damage: number, reflected?: boolean }`.
 */
export function resolvePlayerDefense(player, dmg, fromWx, fromWz, attacker, ctx, incomingProj = null) {
  if (!player.defending) return { handled: false, damage: dmg, reflected: false };
  const mods = player.mods || {};
  const hasMirror = (mods.mirrorAegis || 0) > 0;

  // Knight (0.28s) & Paladin (0.30s) timed parry window
  if ((player.id === 'knight' || player.id === 'paladin') && player.parryWindow > 0) {
    player.parryWindow = 0;
    player.lastAttackAge = 0;
    player.invulnTimer = Math.max(player.invulnTimer, 0.48);
    player.resource = Math.min(player.maxResource, player.resource + 25);

    const parryFx = createFx(parryMod, { x: 0, y: 0, height: 28, light: 0.38, seed: seed() });
    player.fxList.push({ fx: parryFx });
    spawnParryRadiantBurst(player);

    let reflectedProj = false;
    if (incomingProj) {
      reflectedProj = reflectProjectile(incomingProj, player, ctx, false);
    }

    spawnFloatingText(ctx, player.wx, player.wz, 10, reflectedProj ? 'REFLECT!' : 'PARRY!', true, PAL.gold);
    emitSfx(ctx, reflectedProj ? 'ricochet' : 'parry', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.11, { major: true });
    ctx?.addShake?.(1.6, 0.18);
    ctx?.showBanner?.(reflectedProj ? 'REFLECT!' : 'PARRY!', 700);

    // Counter-stun & posture break nearby attacker
    if (attacker && attacker.hp > 0) {
      const dist = Math.hypot(attacker.wx - player.wx, attacker.wz - player.wz);
      if (dist <= 110) {
        applyDamageToMonster(
          attacker,
          hasMirror ? 28 : player.id === 'paladin' ? 24 : 18,
          {
            player,
            fromWx: player.wx,
            fromWz: player.wz,
            forceCrit: true,
            knockback: 145,
            status: 'stunned',
            statusDuration: 2.2,
            postureDmg: 52,
            element: 'heavy',
            palette: PAL.gold,
            silent: true,
          },
          ctx
        );
      }
    }

    if (player.id === 'paladin') {
      triggerPaladinParryBonus(player, ctx, false);
    } else if (hasMirror) {
      hitMonstersInBox(
        player,
        player.wx,
        player.wz,
        82,
        52,
        24 * mods.mirrorAegis,
        {
          forceCrit: true,
          knockback: 175,
          postureDmg: 38,
          status: 'stunned',
          statusDuration: 1.5,
          isAoe: true,
          palette: PAL.gold,
        },
        ctx
      );
    }
    return { handled: true, damage: 0, reflected: reflectedProj };
  }

  // Cleric Seraphic Ward / Mirror Aegis projectile reflection
  if ((player.id === 'cleric' || (player.id === 'mage' && hasMirror)) && incomingProj) {
    const reflected = reflectProjectile(incomingProj, player, ctx, true);
    if (reflected) {
      emitSfx(ctx, 'parry', player.wx, player.combo || 0);
      ctx?.addHitstop?.(0.08);
      ctx?.addShake?.(1.3, 0.14);
      if (hasMirror) {
        hitMonstersInBox(
          player,
          player.wx,
          player.wz,
          74,
          48,
          18 * mods.mirrorAegis,
          {
            forceCrit: true,
            knockback: 155,
            postureDmg: 28,
            isAoe: true,
            isSpell: true,
            palette: player.id === 'cleric' ? PAL.gold : PAL.arcane,
          },
          ctx
        );
      }
      return { handled: true, damage: 0, reflected: true };
    }
  }

  // Cleric Seraphic Ward (75% Holy mitigation)
  if (player.id === 'cleric') {
    const graceCost = 4;
    const hasGrace = player.resource >= graceCost;
    if (hasGrace) player.resource -= graceCost;
    const finalDmg = Math.max(1, Math.round(dmg * (hasGrace ? 0.25 : 0.45)));

    spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 1, 0, {
      height: 22,
      palette: PAL.gold,
    });
    emitSfx(ctx, 'block', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.035);
    ctx?.addShake?.(0.65, 0.1);
    spawnFloatingText(ctx, player.wx, player.wz, 6, `-${finalDmg}`, false, PAL.gold);
    return { handled: true, damage: finalDmg, reflected: false };
  }

  // Necromancer Soul Ward (65% Spectral mitigation + curses melee attackers)
  if (player.id === 'necromancer') {
    const soulCost = 4;
    const hasSoul = player.resource >= soulCost;
    if (hasSoul) player.resource -= soulCost;
    const finalDmg = Math.max(1, Math.round(dmg * (hasSoul ? 0.35 : 0.55)));
    if (attacker && attacker.hp > 0) {
      applyStatusToMonster(attacker, 'cursed', 4.0, ctx);
      applyStatusToMonster(attacker, 'blighted', 3.5, ctx);
    }

    spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 1, 0, {
      height: 22,
      palette: VOID_PAL,
    });
    emitSfx(ctx, 'block', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.035);
    ctx?.addShake?.(0.65, 0.1);
    spawnFloatingText(ctx, player.wx, player.wz, 6, `-${finalDmg}`, false, '#b678ff');
    return { handled: true, damage: finalDmg, reflected: false };
  }

  // Knight & Paladin Shield Block (Paladin Sacred Aegis = 80% mitigation)
  if (player.id === 'knight' || player.id === 'paladin') {
    const faceToHit = (fromWx - player.wx) * player.face;
    const frontal = faceToHit >= -16;
    const resCost = player.id === 'paladin' ? 5 : 8;
    const hasRes = player.resource >= resCost;
    if (hasRes) player.resource -= resCost;

    const mult =
      player.id === 'paladin'
        ? hasRes
          ? 0.2
          : 0.38
        : frontal
        ? hasRes
          ? 0.22
          : 0.45
        : 0.65;
    const finalDmg = Math.max(1, Math.round(dmg * mult));

    const blockFx = createFx(shieldBlockMod, {
      x: 0,
      y: 0,
      flip: fromWx < player.wx,
      light: 0.38,
      seed: seed(),
    });
    player.fxList.push({ fx: blockFx });

    emitSfx(ctx, 'block', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.045);
    ctx?.addShake?.(0.8, 0.12);
    spawnFloatingText(
      ctx,
      player.wx,
      player.wz,
      6,
      `-${finalDmg}`,
      false,
      player.id === 'paladin' ? PAL.gold : PAL.ice
    );
    return { handled: true, damage: finalDmg, reflected: false };
  }

  // Ranger Shadow Evasion (65% damage mitigation)
  if (player.id === 'ranger') {
    const focusCost = 3;
    const hasFocus = player.resource >= focusCost;
    if (hasFocus) player.resource -= focusCost;
    const finalDmg = Math.max(1, Math.round(dmg * (hasFocus ? 0.35 : 0.5)));

    spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 1, 0, {
      height: 20,
      palette: PAL.poison,
    });
    emitSfx(ctx, 'block', player.wx, player.combo || 0);
    ctx?.addHitstop?.(0.03);
    ctx?.addShake?.(0.55, 0.1);
    spawnFloatingText(ctx, player.wx, player.wz, 6, `-${finalDmg}`, false, PAL.poison);
    return { handled: true, damage: finalDmg, reflected: false };
  }

  // Mage Arcane Ward
  const manaCost = 4;
  const hasMana = player.resource >= manaCost;
  if (hasMana) player.resource -= manaCost;
  const finalDmg = Math.max(1, Math.round(dmg * (hasMana ? 0.28 : 0.55)));

  spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 1, 0, {
    height: 22,
    palette: PAL.arcane,
  });
  emitSfx(ctx, 'block', player.wx, player.combo || 0);
  ctx?.addHitstop?.(0.035);
  ctx?.addShake?.(0.7, 0.1);
  spawnFloatingText(ctx, player.wx, player.wz, 6, `-${finalDmg}`, false, PAL.arcane);
  return { handled: true, damage: finalDmg, reflected: false };
}

/**
 * Intercept an enemy projectile colliding with the player (supports Parry/Ward Reflect).
 */
export function resolveIncomingProjectileOnPlayer(pr, player, ctx) {
  if (!player || player.hp <= 0 || player.invulnTimer > 0) return { consumed: false, reflected: false };
  if (player.defending) {
    const defRes = resolvePlayerDefense(player, pr.damage || 15, pr.wx, pr.wz, null, ctx, pr);
    if (defRes.reflected) {
      return { consumed: false, reflected: true };
    }
    if (defRes.handled) {
      if (defRes.damage > 0) {
        player.hp = Math.max(0, player.hp - defRes.damage);
        const dir = player.wx >= pr.wx ? 1 : -1;
        player.vx += dir * 65;
        player.invulnTimer = 0.25;
      }
      return { consumed: true, reflected: false };
    }
  }
  const hit = player.takeDamage(pr.damage || 15, pr.wx, pr.wz, ctx);
  return { consumed: hit, reflected: false };
}

export function enterGuardStance(player, ctx) {
  // Enter Guard / Arcane Ward / Shadow Evasion / Soul Ward / Seraphic Ward stance
  if (
    player.action &&
    player.action.kind !== 'atk' &&
    player.action.elapsed < (player.action.cancelAt ?? Infinity)
  ) {
    return false;
  }
  player.action = null;
  player.defending = true;
  // Parry/reflect re-arms at most every 0.6 s: guard spam must not give a permanent parry
  const canArm = (player.guardRearmCd || 0) <= 0;
  if (canArm) player.guardRearmCd = 0.6;
  if (player.id === 'knight' || player.id === 'paladin') {
    if (canArm) player.parryWindow = player.id === 'paladin' ? 0.3 : 0.28;
    if (!player.fxList.some((e) => e.tag === 'guard-aura')) {
      const fx = createFx(divineShieldMod, {
        x: 0,
        y: 0,
        radius: player.id === 'paladin' ? 24 : 22,
        light: 0.38,
        seed: seed(),
      });
      player.fxList.push({ fx, tag: 'guard-aura' });
    }
    if (canArm) tryParryProjectiles(player, ctx, player.id === 'paladin' ? 74 : 68);
  } else if (player.id === 'cleric') {
    if (canArm) player.parryWindow = 0.28;
    if (!player.fxList.some((e) => e.tag === 'ward-aura')) {
      const fx = createFx(divineShieldMod, {
        x: 0,
        y: 0,
        radius: 24,
        light: 0.38,
        seed: seed(),
      });
      player.fxList.push({ fx, tag: 'ward-aura' });
    }
    if (canArm) tryParryProjectiles(player, ctx, 72);
  } else if (player.id === 'ranger') {
    if (!player.fxList.some((e) => e.tag === 'evade-aura')) {
      const smoke = createFx(poofMod, { x: 0, y: 0, size: 0.58, light: 0.35, seed: seed() });
      player.fxList.push({ fx: smoke, tag: 'evade-aura' });
    }
  } else {
    const wardPal =
      player.id === 'necromancer'
        ? ['#0c0814', '#1f1038', '#3c1e6e', '#6c34bd', '#9d5cec', '#6ae696', '#d8ffeb', '#ffffff']
        : PAL.arcane;
    if (!player.fxList.some((e) => e.tag === 'ward-aura')) {
      const fx = createFx(forceFieldMod, {
        x: 0,
        y: 0,
        palette: wardPal,
        radius: 28,
        light: 0.36,
        seed: seed(),
      });
      player.fxList.push({ fx, tag: 'ward-aura' });
    }
    if (canArm && (player.mods?.mirrorAegis || 0) > 0) {
      tryParryProjectiles(player, ctx, 62);
    }
  }
  return true;
}
