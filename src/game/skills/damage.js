import * as chainLightningMod from '../../../vendor/pixelfx/src/fx/lightning/chain-lightning.js';
import { PAL, createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as fireRingMod from '../../../vendor/pixelfx/src/fx/fire/fire-ring.js';
import * as critHitMod from '../../../vendor/pixelfx/src/fx/impacts/crit-hit.js';
import * as hitSparkMod from '../../../vendor/pixelfx/src/fx/impacts/hit-spark.js';
import * as hitFlashMod from '../../../vendor/pixelfx/src/fx/impacts/hit-flash.js';
import * as smallExplosionMod from '../../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import * as iceShatterMod from '../../../vendor/pixelfx/src/fx/ice/ice-shatter.js';
import { emitSfx, getCombatWorld, getZScale, seed, spawnFloatingText, spawnWorldFx } from './world.js';
import { makeProjectileAngle } from './aim.js';
import { getActorDescForMonster } from './actors.js';
import { applyStatusToMonster, clearMonsterStatus } from './status.js';

export function triggerChainArc(srcMonster, arcDmg, player, ctx, excludeIds = null) {
  if (!srcMonster) return false;
  const { monsters } = getCombatWorld(ctx);
  let target = null;
  let bestD = Infinity;
  const zs = getZScale(ctx);
  for (const cand of monsters) {
    if (!cand || cand.hp <= 0 || cand.id === srcMonster.id) continue;
    if (excludeIds && excludeIds.has(cand.id)) continue;
    const d = Math.hypot(cand.wx - srcMonster.wx, (cand.wz - srcMonster.wz) / zs);
    if (d <= 210 && (d < bestD || (target?.kind === 'dummy' && cand.kind !== 'dummy'))) {
      if (target && cand.kind === 'dummy' && target.kind !== 'dummy') continue;
      bestD = d;
      target = cand;
    }
  }
  if (!target) return false;

  const { flip, angle } = makeProjectileAngle(target.wx - srcMonster.wx, target.wz - srcMonster.wz, zs);
  const arcFx = spawnWorldFx(ctx, chainLightningMod, srcMonster.wx, srcMonster.wz + 2, 14, {
    flip,
    angle,
    palette: PAL.volt,
  });
  arcFx.update(0.11);

  applyDamageToMonster(
    target,
    arcDmg,
    {
      player,
      fromWx: srcMonster.wx,
      fromWz: srcMonster.wz,
      knockback: 45,
      critChance: 0.25,
      element: 'lightning',
      status: 'stunned',
      statusDuration: 0.65,
      electrified: true,
      skin: 'shock',
      palette: PAL.volt,
      noProc: true,
      isSpell: true,
      skipUpgradeScale: true,
    },
    ctx
  );
  emitSfx(ctx, 'lightning', target.wx, player?.combo || 0);
  return true;
}

export function spawnScorchedPool(player, wx, wz, radius = 56, stacks = 1, ctx = {}) {
  const reach = Math.max(36, Math.round(radius));
  const poolFx = spawnWorldFx(ctx, fireRingMod, wx, wz, 0, {
    palette: PAL.fire,
    reach,
    light: 0.36,
  });
  poolFx.update(0.32);

  let poolElapsed = 0;
  let tickTimer = 0.22;
  const origUpdate = poolFx.update.bind(poolFx);
  const origDone = poolFx.done ? poolFx.done.bind(poolFx) : () => false;
  const dotDmg = 7 + stacks * 4;
  poolFx.update = (dt) => {
    origUpdate(dt);
    poolElapsed += dt;
    if (poolElapsed > 2.5) return;
    tickTimer -= dt;
    if (tickTimer <= 0) {
      tickTimer = 0.48;
      const { monsters } = getCombatWorld(ctx);
      const zs = getZScale(ctx);
      for (const m of monsters) {
        if (!m || m.hp <= 0) continue;
        const d = Math.hypot(m.wx - wx, (m.wz - wz) / zs);
        if (d <= reach + (m.radius || 10)) {
          applyDamageToMonster(
            m,
            dotDmg,
            {
              player,
              fromWx: wx,
              fromWz: wz,
              knockback: 0,
              isDot: true,
              status: 'burning',
              statusDuration: 2.2,
              palette: PAL.fire,
              silent: true,
              noProc: true,
              isSpell: true,
            },
            ctx
          );
        }
      }
      hitDestructiblesInBox(wx, wz, reach * 0.85, reach * 0.55, dotDmg, { fromWx: wx, fromWz: wz }, ctx);
    }
  };
  poolFx.done = () => poolElapsed >= 2.5 || Boolean(origDone());
  return poolFx;
}

export function hitDestructiblesInBox(cx, cz, rangeX, rangeZ, damage, opts = {}, ctx = {}, hitSet = null) {
  const { mgr, destructibles } = getCombatWorld(ctx);
  let hits = 0;
  if (Array.isArray(destructibles) && destructibles.length > 0) {
    for (let i = destructibles.length - 1; i >= 0; i--) {
      const d = destructibles[i];
      if (!d || d.hp <= 0) continue;
      if (hitSet && hitSet.has(d.id)) continue;
      const rad = d.radius || 14;
      if (Math.abs(d.wx - cx) <= rangeX + rad && Math.abs(d.wz - cz) <= rangeZ + rad * 0.65) {
        if (hitSet) hitSet.add(d.id);
        if (mgr.damageDestructible) {
          mgr.damageDestructible(d, damage, ctx, opts);
        } else {
          d.hp = Math.max(0, d.hp - Math.round(damage));
          d.flashTimer = 0.12;
        }
        hits++;
      }
    }
  }
  // Hitting an unopened Mimic chest awakens its ambush!
  const chests = ctx?.sceneManager?.activeScene?.chests || ctx?.scene?.chests;
  if (Array.isArray(chests)) {
    for (let ci = 0; ci < chests.length; ci++) {
      const ch = chests[ci];
      if (!ch || ch.opened || ch.kind !== 'mimic') continue;
      if (hitSet && hitSet.has(ch.id)) continue;
      const rad = ch.radius || 14;
      if (Math.abs(ch.wx - cx) <= rangeX + rad && Math.abs(ch.wz - cz) <= rangeZ + rad * 0.65) {
        if (hitSet) hitSet.add(ch.id);
        if (ctx?.sceneManager?.triggerMimicChest) {
          ctx.sceneManager.triggerMimicChest(ch, opts?.player || ctx?.player || null, ctx);
        } else {
          ch.opened = true;
          mgr.spawnMimicAmbush?.(ch, ctx, opts?.player || ctx?.player || null);
        }
        hits++;
      }
    }
  }
  return hits;
}

/**
 * Apply damage, knockback, posture pressure, elemental synergies, upgrade procs, and statuses.
 */
export function applyDamageToMonster(m, rawDmg, opts = {}, ctx = {}) {
  if (!m || m.hp <= 0) return { hit: false, killed: false, damage: 0 };
  const {
    player: optPlayer = null,
    fromWx = m.wx,
    fromWz = m.wz,
    knockback = 90,
    critChance = 0.12,
    forceCrit = false,
    status = null,
    statusDuration = 0,
    statusMaxStacks = 0,
    skin = null,
    palette = null,
    shiver = 0,
    silent = false,
    isDot = false,
    element = 'physical',
    isAoe = false,
    isSpell = false,
    noProc = false,
    skipUpgradeScale = false,
    postureDmg = undefined,
    undeadMult = undefined,
    allowUndeadBane = false,
    suppressSmiteBanner = false,
  } = opts;

  void suppressSmiteBanner;
  const player = optPlayer || ctx?.player || null;
  const mods = player?.mods || {};
  const isUndeadBane = Boolean(
    (player?.id === 'paladin' || player?.id === 'cleric') && m.isUndead && (!isDot || allowUndeadBane)
  );
  const effPalette = isUndeadBane ? (palette || PAL.gold) : palette;

  let scaledBase = rawDmg;
  // DoT ticks scale with upgrades too (spell for burn/poison/blight, melee for bleed); crits stay direct-only
  if (player && !skipUpgradeScale) {
    scaledBase *= player.dmgMult || 1;
    if (element === 'fire' || element === 'ice' || element === 'lightning' || isSpell) {
      scaledBase *= mods.spellDamageMult || 1;
    } else {
      scaledBase *= mods.meleeDamageMult || 1;
    }
    if (isAoe) {
      scaledBase *= mods.aoeDamageMult || 1;
    }
    if (player.id === 'necromancer' && (player.lichFormTimer || 0) > 0) {
      scaledBase *= 1.25;
    }
  }
  if (isUndeadBane) {
    scaledBase *= Math.max(1.35, undeadMult || 1.35);
  }
  if (!isDot && m.statusesMap?.cursed) {
    scaledBase *= 1.15;
  }

  // Elemental Synergies
  const comboMult = mods.elementalComboMult || 1;
  let synergyTag = null;
  let synergyMult = 1;
  if (!isDot) {
    if (m.statusesMap?.frozen && element === 'fire') {
      synergyTag = 'MELT';
      synergyMult = 1.35 * comboMult;
    } else if (m.statusesMap?.frozen && element === 'heavy') {
      synergyTag = 'SHATTER';
      synergyMult = 1.45 * comboMult;
    } else if (m.statusesMap?.burning && element === 'lightning') {
      synergyTag = 'OVERLOAD';
      synergyMult = 1.35 * comboMult;
    }
  }

  const isStaggered = !isDot && (m.staggeredTimer || 0) > 0;
  const critFromPlayer = player?.critBonus ?? (mods.critChanceBonus || 0);
  const finalCritChance = critChance + critFromPlayer;
  const isCrit = !isDot && (forceCrit || isStaggered || synergyTag !== null || Math.random() < finalCritChance);

  let dmgMult = 1;
  if (synergyTag) {
    dmgMult = synergyMult * (isStaggered ? 1.2 : 1);
  } else if (isCrit) {
    dmgMult = isStaggered ? 1.35 * comboMult : 1.35;
  }

  let damage = Math.max(1, Math.round(scaledBase * dmgMult));

  if (m.eliteShield > 0 && !isDot) {
    const absorbed = Math.min(m.eliteShield, damage);
    m.eliteShield -= absorbed;
    damage = Math.max(0, damage - absorbed);
    if (m.eliteShield <= 0) {
      m.eliteShield = 0;
      m.fxList = Array.isArray(m.fxList) ? m.fxList.filter((e) => e.tag !== 'elite-shield') : [];
      spawnFloatingText(ctx, m.wx, m.wz, 28, 'SHIELD BROKEN!', true, PAL.arcane);
      emitSfx(ctx, 'shatter', m.wx, opts.combo ?? 0);
    }
  }

  m.hp = Math.max(0, m.hp - damage);
  m.outOfCombatTimer = 0;
  m.showHpBar = true;
  m.lastHitAge = 0;

  if (ctx?.mgr?.markTarget) {
    ctx.mgr.markTarget(m);
  } else {
    const { mgr } = getCombatWorld(ctx);
    if (mgr && typeof mgr === 'object') {
      mgr.lastTargetId = m.id;
      mgr.lastTargetTimer = 5.0;
    }
  }

  // Knockback vector away from source
  const dx = m.wx - fromWx;
  const dz = m.wz - fromWz;
  const dist = Math.hypot(dx, dz) || 1;
  const kbX = Math.abs(dx) < 1 && Math.abs(dz) < 1 ? (m.face ? -m.face : 1) : dx / dist;
  const kbZ = Math.abs(dx) < 1 && Math.abs(dz) < 1 ? 0 : dz / dist;
  const kbScale = m.kind === 'dummy' ? 0 : m.isBoss ? 0.35 : m.kind === 'skeleton' ? 0.78 : 1.0;

  if (knockback > 0 && kbScale > 0 && !isDot) {
    m.vx = (m.vx || 0) + kbX * knockback * kbScale;
    m.vz = (m.vz || 0) + kbZ * knockback * 0.45 * kbScale;
  }

  // Visual hit feedback
  if (m.kind === 'dummy' && m.targetObj) {
    const pushDir = fromWx <= m.wx ? 1 : -1;
    m.targetObj.hit({
      push: pushDir * (isCrit ? 3.2 : 1.9),
      straw: isCrit ? 22 : isDot ? 3 : 10,
      flash: 0.06,
      skin: skin ?? undefined,
      shiver: shiver || (isCrit ? 0.3 : 0),
      y: -24,
    });
    if (skin) {
      m.skin = skin;
      m.skinTimer = Math.max(m.skinTimer || 0, 0.55);
    }
    if (m.hp <= 0) {
      m.hp = m.maxHp;
      m.targetObj.hit({ push: pushDir * 3.0, straw: 26, flash: 0.08 });
    }
  } else {
    if (m.kind !== 'skull' && !isDot && !m.isBoss) {
      m.hurtTimer = 0.22;
    } else if (m.isBoss && !isDot && isStaggered) {
      m.hurtTimer = 0.14;
    }
    m.flashTimer = isDot ? 0.06 : 0.1;
    if (skin) {
      m.skin = skin;
      m.skinTimer = Math.max(m.skinTimer || 0, 0.55);
    }
  }

  if (!isDot) {
    const side = fromWx <= m.wx ? -1 : 1;
    const fxPal = Array.isArray(effPalette) ? effPalette : null;
    if (isCrit) {
      spawnWorldFx(ctx, critHitMod, m.wx, m.wz + 1, 0, {
        height: 24,
        aim: side < 0 ? 0.12 : Math.PI - 0.12,
        ...(fxPal ? { palette: fxPal } : {}),
      });
    } else {
      // multi-hit skills: one spark per monster every 0.1 s (fx time), and one hit-flash per monster
      if (!(m.lastSparkFx && m.lastSparkFx.t < 0.1)) {
        m.lastSparkFx = spawnWorldFx(ctx, hitSparkMod, m.wx, m.wz + 1, 0, {
          height: 22,
          aim: side < 0 ? 0.1 : Math.PI - 0.1,
          ...(fxPal ? { palette: fxPal } : {}),
        });
      }
      if (m.kind !== 'dummy' && m.kind !== 'skull') {
        const actorDesc = getActorDescForMonster(m);
        const hf = createFx(hitFlashMod, { x: 0, y: 0, side, actor: actorDesc, light: 0.36, seed: seed() });
        const at = m.fxList.findIndex((e) => e.tag === 'hit-flash');
        if (at >= 0) m.fxList[at] = { fx: hf, tag: 'hit-flash' };
        else m.fxList.push({ fx: hf, tag: 'hit-flash' });
      }
    }
  }

  if (!silent && !isDot) {
    spawnFloatingText(ctx, m.wx, m.wz, 0, isCrit ? `${damage}!` : `-${damage}`, isCrit, effPalette);
  }

  // Posture build & Stagger break
  if (m.maxPosture > 0 && m.hp > 0 && !isDot && (m.staggeredTimer || 0) <= 0) {
    const banePostureMult = isUndeadBane ? 1.35 : 1;
    const pGain =
      (postureDmg ?? (element === 'heavy' ? 28 : element === 'lightning' ? 15 : isCrit ? 14 : 9)) *
      (mods.postureMult || 1) *
      banePostureMult;
    m.posture = Math.min(m.maxPosture, (m.posture || 0) + pGain);
    m.postureDecayDelay = 3.2;
    if (m.posture >= m.maxPosture) {
      m.staggeredTimer = 1.6;
      m.telegraph = null;
      m.attackState = null;
      spawnFloatingText(ctx, m.wx, m.wz, 28, 'STAGGERED!', true, PAL.gold);
      emitSfx(ctx, 'stagger', m.wx, opts.combo ?? 0);
      ctx?.addHitstop?.(0.1, { major: true });
      ctx?.addShake?.(1.6, 0.2);
    }
  }

  // Trigger Elemental Synergy Burst FX & Secondary Effects
  if (synergyTag === 'MELT') {
    clearMonsterStatus(m, 'frozen');
    spawnWorldFx(ctx, smallExplosionMod, m.wx, m.wz + 1, 0, { size: 0.62, light: 0.38 });
    spawnFloatingText(ctx, m.wx, m.wz, 36, 'MELT!', true, PAL.fire);
    emitSfx(ctx, 'shatter', m.wx, opts.combo ?? 0);
  } else if (synergyTag === 'SHATTER') {
    clearMonsterStatus(m, 'frozen');
    const shFx = spawnWorldFx(ctx, iceShatterMod, m.wx, m.wz + 2, 0, { palette: PAL.ice });
    shFx.update(0.62);
    spawnFloatingText(ctx, m.wx, m.wz, 36, 'SHATTER!', true, PAL.ice);
    emitSfx(ctx, 'shatter', m.wx, opts.combo ?? 0);
    const { monsters } = getCombatWorld(ctx);
    const splashDmg = Math.max(10, Math.round(rawDmg * 0.55 * comboMult));
    for (const near of monsters) {
      if (!near || near.hp <= 0 || near.id === m.id) continue;
      if (Math.abs(near.wx - m.wx) <= 78 && Math.abs(near.wz - m.wz) <= 48) {
        applyDamageToMonster(
          near,
          splashDmg,
          {
            player,
            fromWx: m.wx,
            fromWz: m.wz,
            forceCrit: true,
            knockback: 110,
            element: 'ice',
            skin: 'ice',
            palette: PAL.ice,
            noProc: true,
            skipUpgradeScale: true,
          },
          ctx
        );
      }
    }
  } else if (synergyTag === 'OVERLOAD') {
    clearMonsterStatus(m, 'burning');
    spawnWorldFx(ctx, smallExplosionMod, m.wx, m.wz + 1, 0, {
      size: 0.72,
      palette: PAL.volt,
    });
    spawnFloatingText(ctx, m.wx, m.wz, 36, 'OVERLOAD!', true, PAL.volt);
    emitSfx(ctx, 'explosion', m.wx, opts.combo ?? 0);
    if (m.hp > 0) {
      applyStatusToMonster(m, 'stunned', 0.9, ctx, { electrified: true });
    }
    triggerChainArc(m, Math.max(12, Math.round(rawDmg * 0.65 * comboMult)), player, ctx);
  }

  // Apply status unless just consumed by an elemental reaction
  if (
    status &&
    statusDuration > 0 &&
    m.hp > 0 &&
    !(synergyTag === 'MELT' && status === 'burning') &&
    !(synergyTag === 'OVERLOAD' && status === 'burning')
  ) {
    applyStatusToMonster(m, status, statusDuration, ctx, {
      electrified: Boolean(opts.electrified || element === 'lightning' || skin === 'shock'),
      element,
      skin,
      maxStacks: statusMaxStacks,
    });
  }

  // Storm Conduit proc
  if (!isDot && !noProc && (mods.stormConduitChance || 0) > 0 && Math.random() < mods.stormConduitChance) {
    triggerChainArc(m, Math.round(14 * (mods.spellDamageMult || 1)), player, ctx);
  }

  if (!silent) {
    emitSfx(ctx, isCrit ? 'crit' : 'hit', m.wx, opts.combo ?? 0);
  }

  const killed = m.kind !== 'dummy' && m.hp <= 0;

  // Gear Lifesteal heal on direct hit
  const lifestealPct = !isDot && !noProc && player ? (player.lifesteal || 0) : 0;
  if (lifestealPct > 0 && damage > 0 && player.hp > 0 && player.hp < player.maxHp) {
    const leeched = Math.max(1, Math.min(18, Math.round(damage * lifestealPct)));
    player.hp = Math.min(player.maxHp, player.hp + leeched);
    if (leeched >= 2) {
      spawnFloatingText(ctx, player.wx, player.wz, 22, `+${leeched}`, false, PAL.poison);
    }
  }

  // Vampiric Edge heal on kill
  if (killed && !noProc && player && (mods.vampiricHeal || 0) > 0 && player.hp > 0) {
    player.hp = Math.min(player.maxHp, player.hp + mods.vampiricHeal);
    spawnFloatingText(ctx, player.wx, player.wz, 18, `+${mods.vampiricHeal}`, false, PAL.poison);
    emitSfx(ctx, 'heal', player.wx, 0);
  }

  return { hit: true, killed, isCrit, damage, synergyTag };
}

/**
 * Resolve a 2.5D box hitbox around `(cx, cz)` against all alive monsters & destructibles.
 */
export function hitMonstersInBox(player, cx, cz, rangeX, rangeZ, damage, hitOpts, ctx, hitSet = null) {
  const { monsters } = getCombatWorld(ctx);
  const aoeRadMult = hitOpts?.isAoe ? player?.mods?.aoeRadiusMult || 1 : 1;
  const rx = rangeX * aoeRadMult;
  const rz = rangeZ * aoeRadMult;
  let hits = 0;
  let anyCrit = false;
  for (const m of monsters) {
    if (!m || m.hp <= 0) continue;
    if (hitSet && hitSet.has(m.id)) continue;
    const dx = m.wx - cx;
    const dz = m.wz - cz;
    const rad = m.radius || 10;
    if (Math.abs(dx) <= rx + rad && Math.abs(dz) <= rz + rad * 0.5) {
      if (hitSet) hitSet.add(m.id);
      const nextCombo = (player.combo || 0) + hits + 1;
      const res = applyDamageToMonster(
        m,
        damage,
        { player, fromWx: player.wx, fromWz: player.wz, combo: nextCombo, ...hitOpts },
        ctx
      );
      if (res.hit) {
        hits++;
        if (res.isCrit) anyCrit = true;
      }
    }
  }
  const destHits = hitDestructiblesInBox(
    cx,
    cz,
    rx,
    rz,
    damage,
    { player, fromWx: player.wx, fromWz: player.wz, ...hitOpts },
    ctx,
    hitSet
  );
  if (hits > 0) {
    player.combo = (player.combo || 0) + hits;
    player.comboTimer = 3.2;
  }
  return { hits: hits + destHits, monsterHits: hits, destHits, anyCrit };
}
