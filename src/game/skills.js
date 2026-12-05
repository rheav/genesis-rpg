import {
  createFx,
  poseAt,
  STAND,
  READY,
  PAL,
} from '../../vendor/pixelfx/src/core/index.js';

import * as divineShieldMod from '../../vendor/pixelfx/src/fx/holy/divine-shield.js';

import * as forceFieldMod from '../../vendor/pixelfx/src/fx/scifi/force-field.js';
import * as blinkOutMod from '../../vendor/pixelfx/src/fx/arcane/blink-out.js';
import * as blinkInMod from '../../vendor/pixelfx/src/fx/arcane/blink-in.js';

import * as hitSparkMod from '../../vendor/pixelfx/src/fx/impacts/hit-spark.js';
import * as poofMod from '../../vendor/pixelfx/src/fx/spawn/poof.js';
import { getActiveMasteryForSkill } from './upgrades.js';
import { clampPosSafe, emitSfx, getCombatWorld, getZScale, seed, spawnFloatingText, spawnWorldFx, syncPlayerYawFromAim } from './skills/world.js';
import { DEFENSE_POSES, buildActorFromPose, cleanPose } from './skills/actors.js';

import { applyStatusToMonster } from './skills/status.js';
import { stopPlayerDefense, tryParryProjectiles } from './skills/defense.js';
import { setPlayerSprint } from './skills/mobility.js';
import { startKnightBladeCombo, startKnightDashStrike, startKnightGroundPound, startKnightSlash, updateBladeCombo, updateDashStrike, updateGroundPound, updateSwordSlash } from './skills/classes/knight.js';
import { startKnightBloodCleave, startKnightHolySmite, startKnightSeismicTremor, startKnightStormDash, updateBloodCleave, updateHolySmite, updateSeismicTremor, updateStormDash } from './skills/classes/knightMasteries.js';
import { startMageBolt, startMageFireball, startMageFrostNova, startMageLightningCall, updateArcaneBolt, updateFireball, updateFrostNova, updateLightningCall } from './skills/classes/mage.js';
import { startMageBlizzardVortex, startMageFireTornado, startMageMeteorCall, startMageShatterLance, updateBlizzardVortex, updateFireTornado, updateMeteorCall, updateShatterLance } from './skills/classes/mageMasteries.js';
import { startRangerArrowVolley, startRangerDaggerFlurry, startRangerQuickShot, startRangerStarfall, updateArrowVolley, updateDaggerFlurry, updateQuickShot, updateStarfallBarrage } from './skills/classes/ranger.js';
import { startRangerFrostFangs, startRangerPiercingNova, startRangerShadowReap, startRangerVenomRain, updateFrostFangs, updatePiercingNova, updateShadowReap, updateVenomRain } from './skills/classes/rangerMasteries.js';
import { startNecroHexSigil, startNecroOrbitSkulls, startNecroPlagueMiasma, startNecroSkullBolt, startNecroSoulHarvest, startNecroVoidBlackHole, updateHexSigil, updateOrbitingDeathSkulls, updatePlagueMiasma, updateSkullBolt, updateSoulHarvest, updateVoidBlackHole } from './skills/classes/necromancer.js';
import { startClericChoirResurrection, startClericHaloStorm, startClericJudgementOfDawn, startClericRadiantBolt, startClericSanctuaryWell, startClericSolarPiercer, updateCathedralHaloStorm, updateChoirOfResurrection, updateJudgementOfDawn, updateRadiantBolt, updateSanctuaryWell, updateSolarPiercer } from './skills/classes/cleric.js';
import { startPaladinArchangelDescent, startPaladinBlessedHammers, startPaladinCathedralJudgment, startPaladinConsecration, startPaladinHeavensWrath, startPaladinStrike, updateArchangelDescent, updateCathedralJudgment, updatePaladinConsecration, updatePaladinHammerCleave, updatePaladinHammers, updatePaladinHeavensWrath, updatePaladinSunblade } from './skills/classes/paladin.js';

// ---- Player action state machine

export function startPlayerAction(player, key, input, ctx) {
  const norm = String(key || '').trim().toLowerCase();

  // Defense / Parry / Blink / Shadow Evasion / Wraith Step / Angelic Glide ('2' or 'def')
  if (norm === '2' || norm === 'def') {
    if (
      player.id === 'mage' ||
      player.id === 'ranger' ||
      player.id === 'necromancer' ||
      player.id === 'cleric'
    ) {
      // A skill wind-up cannot be blinked out of before its cancel window (same rule as guard below)
      if (
        player.action &&
        player.action.kind !== 'atk' &&
        player.action.elapsed < (player.action.cancelAt ?? Infinity)
      ) {
        return false;
      }
      const move = input?.getMoveVector?.() || { moveX: 0, moveZ: 0 };
      const moveMag = Math.hypot(move.moveX, move.moveZ);
      const mods = player.mods || {};
      const baseCost = player.id === 'necromancer' || player.id === 'cleric' ? 12 : 10;
      const blinkCost = Math.max(4, Math.round(baseCost * (mods.mobilityCostMult ?? 1)));
      const baseBlinkCd = player.id === 'necromancer' || player.id === 'cleric' ? 0.9 : 0.85;
      const blinkCd = Number(
        (baseBlinkCd * (mods.mobilityCdMult ?? 1) * (player.cooldownMult ?? 1)).toFixed(2)
      );
      if (moveMag > 0.15 && player.blinkCooldown <= 0 && player.resource >= blinkCost) {
        player.resource -= blinkCost;
        player.blinkCooldown = blinkCd;
        player.action = null;
        player.defending = false;
        player.invulnTimer = Math.max(player.invulnTimer, 0.44);
        const zs = getZScale(ctx);
        const dashYaw = syncPlayerYawFromAim(player, Math.atan2(move.moveZ * zs, move.moveX));
        const dist =
          player.id === 'ranger'
            ? 92
            : player.id === 'necromancer'
            ? 94
            : 96;
        const stepDx = (move.moveX / moveMag) * dist;
        const stepDz = (move.moveZ / moveMag) * dist * (zs >= 0.9 ? 1.0 : 0.72);
        const steps = 6;
        let curX = player.wx;
        let curZ = player.wz;
        const rad = player.radius || 10;
        const wallBlocked = ctx?.sceneManager?.isWallBlocked || ctx?.scene?.isWallBlocked;
        const cursePassed = new Set();

        if (player.id === 'ranger' || player.id === 'cleric') {
          // Minimal mobility departure (finish FX handles arrival cleanly)
        } else {
          const outPose = cleanPose(
            player.pose || DEFENSE_POSES[player.id] || DEFENSE_POSES.mage,
            1,
            dashYaw
          );
          const actorOut = buildActorFromPose(outPose, player.paletteMap);
          spawnWorldFx(ctx, blinkOutMod, player.wx, player.wz, 0, {
            actor: actorOut,
            flip: false,
            light: 0.36,
            ...(player.id === 'necromancer'
              ? { palette: ['#090412', '#1d0d36', '#3d196e', '#6c2cb8', '#b678ff', '#6ae696', '#d8ffeb', '#ffffff'] }
              : {}),
          });
        }

        const startWx = player.wx;
        const startWz = player.wz;
        for (let st = 1; st <= steps; st++) {
          const nx = startWx + (stepDx * st) / steps;
          const nz = startWz + (stepDz * st) / steps;
          if (typeof wallBlocked === 'function' && wallBlocked(nx, nz, rad)) {
            break;
          }
          const clampedStep = clampPosSafe(nx, nz, rad, ctx);
          curX = clampedStep.wx;
          curZ = clampedStep.wz;
          if (player.id === 'necromancer') {
            for (const m of getCombatWorld(ctx).monsters) {
              if (!m || m.hp <= 0 || cursePassed.has(m.id)) continue;
              if (Math.hypot(m.wx - curX, (m.wz - curZ) / zs) <= 62 + (m.radius || 10)) {
                cursePassed.add(m.id);
                applyStatusToMonster(m, 'cursed', 4.0, ctx);
                applyStatusToMonster(m, 'blighted', 3.5, ctx);
              }
            }
          }
          if ((player.id === 'ranger' || player.id === 'cleric') && (st === 3 || st === 6) && Array.isArray(player.ghosts) && player.ghosts.length < 2) {
            const defPose = DEFENSE_POSES[player.id] || DEFENSE_POSES.ranger;
            player.ghosts.push({
              pose: { ...defPose, weapon: undefined, face: 1, yaw: dashYaw },
              face: 1,
              yaw: dashYaw,
              wx: curX,
              wz: curZ,
              wy: 2,
              alpha: 0.35,
              life: 0.22,
              maxLife: 0.22,
              tint: player.id === 'cleric' ? '#ffd859' : '#1d4a34',
            });
          }
        }
        player.wx = curX;
        player.wz = curZ;

        if (player.id === 'ranger') {
          spawnWorldFx(ctx, poofMod, player.wx, player.wz, 4, { size: 0.65, light: 0.35 });
          emitSfx(ctx, 'blink', player.wx, player.combo || 0);
          ctx?.addShake?.(0.65, 0.1);
        } else if (player.id === 'cleric') {
          spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 1, 16, { height: 14, light: 0.36, palette: PAL.gold });
          const prevHp = player.hp;
          player.hp = Math.min(player.maxHp, player.hp + 10);
          const healed = Math.max(0, Math.round(player.hp - prevHp));
          if (healed > 0) {
            spawnFloatingText(ctx, player.wx, player.wz, 24, `+${healed} HP`, false, '#ffe468');
          }
          emitSfx(ctx, 'holyChime', player.wx, player.combo || 0);
          ctx?.addShake?.(0.6, 0.1);
        } else {
          const landPose = { ...poseAt(blinkInMod.act.poses, 0.48), weapon: undefined, face: 1, yaw: dashYaw };
          const actorIn = buildActorFromPose(landPose, player.paletteMap);
          const blinkInFx = createFx(blinkInMod, {
            x: 0,
            y: 0,
            actor: actorIn,
            flip: false,
            light: 0.36,
            ...(player.id === 'necromancer'
              ? { palette: ['#090412', '#1d0d36', '#3d196e', '#6c2cb8', '#b678ff', '#6ae696', '#d8ffeb', '#ffffff'] }
              : {}),
          });
          blinkInFx.update(0.16);
          player.fxList.push({ fx: blinkInFx, tag: 'blink-in' });
          player.blinkHideTimer = 0.24;
          emitSfx(ctx, player.id === 'necromancer' ? 'curseHex' : 'blink', player.wx, player.combo || 0);
          ctx?.addShake?.(0.7, 0.1);
        }
        return true;
      }
    }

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

  // Cancel guard & sprint if triggering an attack or skill
  if (player.defending) {
    stopPlayerDefense(player);
  }
  if (norm !== '2' && norm !== 'def' && player.sprinting) {
    setPlayerSprint(player, false, ctx);
  }

  if (player.action) {
    // Allow buffering/canceling only near the end of basic attack recovery
    if (!(player.action.kind === 'atk' && player.action.elapsed >= player.action.cancelAt)) {
      return false;
    }
  }

  // Basic Attack ('1' or 'atk')
  if (norm === '1' || norm === 'atk') {
    player.lastAttackAge = 0;
    if (player.id === 'knight') return startKnightSlash(player, input, ctx);
    if (player.id === 'paladin') return startPaladinStrike(player, input, ctx);
    if (player.id === 'ranger') return startRangerQuickShot(player, input, ctx);
    if (player.id === 'necromancer') return startNecroSkullBolt(player, input, ctx);
    if (player.id === 'cleric') return startClericRadiantBolt(player, input, ctx);
    return startMageBolt(player, input, ctx);
  }

  // Skills ('3', '4', '5')
  if (norm === '3' || norm === '4' || norm === '5') {
    const slot = player.skills.find((s) => s.key === norm);
    if (!slot) return false;
    if (slot.cooldown > 0.01) return false;
    if (player.resource < slot.cost) return false;
    player.lastAttackAge = 0;
    player.resource -= slot.cost;
    slot.cooldown = slot.maxCooldown;

    const mastery = getActiveMasteryForSkill(player, norm);
    const activeId = mastery?.id || slot.masteryId || slot.id;

    if (player.id === 'knight') {
      if (activeId === 'storm-dash') return startKnightStormDash(player, input, ctx);
      if (activeId === 'blood-cleave') return startKnightBloodCleave(player, input, ctx);
      if (activeId === 'holy-smite') return startKnightHolySmite(player, input, ctx);
      if (activeId === 'seismic-tremor') return startKnightSeismicTremor(player, input, ctx);
      if (norm === '3') return startKnightBladeCombo(player, input, ctx);
      if (norm === '4') return startKnightDashStrike(player, input, ctx);
      if (norm === '5') return startKnightGroundPound(player, input, ctx);
    } else if (player.id === 'paladin') {
      if (activeId === 'orbiting-hammers') return startPaladinBlessedHammers(player, input, ctx, 'orbiting');
      if (activeId === 'radiant-hammers') return startPaladinBlessedHammers(player, input, ctx, 'radiant');
      if (activeId === 'cathedral-judgment') return startPaladinCathedralJudgment(player, input, ctx);
      if (activeId === 'archangel-descent') return startPaladinArchangelDescent(player, input, ctx);
      if (norm === '3') return startPaladinBlessedHammers(player, input, ctx, 'base');
      if (norm === '4') return startPaladinConsecration(player, input, ctx);
      if (norm === '5') return startPaladinHeavensWrath(player, input, ctx);
    } else if (player.id === 'necromancer') {
      if (activeId === 'hex-detonation') return startNecroHexSigil(player, input, ctx, true);
      if (activeId === 'orbiting-death-skulls') return startNecroOrbitSkulls(player, input, ctx);
      if (activeId === 'void-black-hole') return startNecroVoidBlackHole(player, input, ctx);
      if (activeId === 'lich-reaper-form') return startNecroSoulHarvest(player, input, ctx, true);
      if (norm === '3') return startNecroHexSigil(player, input, ctx, false);
      if (norm === '4') return startNecroPlagueMiasma(player, input, ctx);
      if (norm === '5') return startNecroSoulHarvest(player, input, ctx, false);
    } else if (player.id === 'cleric') {
      if (activeId === 'solar-constellation-bow') return startClericSolarPiercer(player, input, ctx, 'constellation');
      if (activeId === 'prism-halo-beam') return startClericSolarPiercer(player, input, ctx, 'twin');
      if (activeId === 'choir-of-resurrection') return startClericChoirResurrection(player, input, ctx);
      if (activeId === 'cathedral-halo-storm') return startClericHaloStorm(player, input, ctx);
      if (norm === '3') return startClericSolarPiercer(player, input, ctx, 'base');
      if (norm === '4') return startClericSanctuaryWell(player, input, ctx);
      if (norm === '5') return startClericJudgementOfDawn(player, input, ctx);
    } else if (player.id === 'ranger') {
      if (activeId === 'shadow-reap') return startRangerShadowReap(player, input, ctx);
      if (activeId === 'frost-fangs') return startRangerFrostFangs(player, input, ctx);
      if (activeId === 'venom-rain') return startRangerVenomRain(player, input, ctx);
      if (activeId === 'piercing-nova') return startRangerPiercingNova(player, input, ctx);
      if (norm === '3') return startRangerDaggerFlurry(player, input, ctx);
      if (norm === '4') return startRangerArrowVolley(player, input, ctx);
      if (norm === '5') return startRangerStarfall(player, input, ctx);
    } else {
      if (activeId === 'fire-tornado') return startMageFireTornado(player, input, ctx);
      if (activeId === 'meteor-call') return startMageMeteorCall(player, input, ctx);
      if (activeId === 'blizzard-vortex') return startMageBlizzardVortex(player, input, ctx);
      if (activeId === 'shatter-lance') return startMageShatterLance(player, input, ctx);
      if (norm === '3') return startMageFireball(player, input, ctx);
      if (norm === '4') return startMageFrostNova(player, input, ctx);
      if (norm === '5') return startMageLightningCall(player, input, ctx);
    }
  }
  return false;
}

/**
 * Advance active player action & return pose overrides (or null if idle/walking).
 */
export function updatePlayerAction(player, dt, ctx) {
  const act = player.action;
  if (!act) return null;

  act.elapsed += dt;

  if (act.id === 'sword-slash') return updateSwordSlash(player, dt, ctx, act);

  if (act.id === 'blade-combo') return updateBladeCombo(player, dt, ctx, act);

  if (act.id === 'dash-strike') return updateDashStrike(player, dt, ctx, act);

  if (act.id === 'ground-pound') return updateGroundPound(player, dt, ctx, act);

  if (act.id === 'arcane-bolt') return updateArcaneBolt(player, dt, ctx, act);

  if (act.id === 'fireball') return updateFireball(player, dt, ctx, act);

  if (act.id === 'frost-nova') return updateFrostNova(player, dt, ctx, act);

  if (act.id === 'lightning-call') return updateLightningCall(player, dt, ctx, act);

  if (act.id === 'quick-shot') return updateQuickShot(player, dt, ctx, act);

  if (act.id === 'dagger-flurry') return updateDaggerFlurry(player, dt, ctx, act);

  if (act.id === 'arrow-volley') return updateArrowVolley(player, dt, ctx, act);

  if (act.id === 'starfall-barrage') return updateStarfallBarrage(player, dt, ctx, act);

  // ---- Phase 7 Mastery Handlers ----

  if (act.id === 'fire-tornado') return updateFireTornado(player, dt, ctx, act);

  if (act.id === 'meteor-call') return updateMeteorCall(player, dt, ctx, act);

  if (act.id === 'blizzard-vortex') return updateBlizzardVortex(player, dt, ctx, act);

  if (act.id === 'shatter-lance') return updateShatterLance(player, dt, ctx, act);

  if (act.id === 'holy-smite') return updateHolySmite(player, dt, ctx, act);

  if (act.id === 'seismic-tremor') return updateSeismicTremor(player, dt, ctx, act);

  if (act.id === 'storm-dash') return updateStormDash(player, dt, ctx, act);

  if (act.id === 'blood-cleave') return updateBloodCleave(player, dt, ctx, act);

  if (act.id === 'venom-rain') return updateVenomRain(player, dt, ctx, act);

  if (act.id === 'piercing-nova') return updatePiercingNova(player, dt, ctx, act);

  if (act.id === 'shadow-reap') return updateShadowReap(player, dt, ctx, act);

  if (act.id === 'frost-fangs') return updateFrostFangs(player, dt, ctx, act);

  if (act.id === 'paladin-sunblade') return updatePaladinSunblade(player, dt, ctx, act);

  if (act.id === 'paladin-hammer-cleave') return updatePaladinHammerCleave(player, dt, ctx, act);

  if (act.id === 'paladin-hammers') return updatePaladinHammers(player, dt, ctx, act);

  if (act.id === 'paladin-consecration') return updatePaladinConsecration(player, dt, ctx, act);

  if (act.id === 'paladin-heavens-wrath') return updatePaladinHeavensWrath(player, dt, ctx, act);

  if (act.id === 'cathedral-judgment') return updateCathedralJudgment(player, dt, ctx, act);

  if (act.id === 'archangel-descent') return updateArchangelDescent(player, dt, ctx, act);

  if (act.id === 'skull-bolt') return updateSkullBolt(player, dt, ctx, act);

  if (act.id === 'hex-sigil' || act.id === 'hex-detonation') return updateHexSigil(player, dt, ctx, act);

  if (act.id === 'orbiting-death-skulls') return updateOrbitingDeathSkulls(player, dt, ctx, act);

  if (act.id === 'plague-miasma') return updatePlagueMiasma(player, dt, ctx, act);

  if (act.id === 'soul-harvest' || act.id === 'lich-reaper-form') return updateSoulHarvest(player, dt, ctx, act);

  if (act.id === 'void-black-hole') return updateVoidBlackHole(player, dt, ctx, act);

  if (act.id === 'radiant-bolt') return updateRadiantBolt(player, dt, ctx, act);

  if (act.id === 'solar-piercer') return updateSolarPiercer(player, dt, ctx, act);

  if (act.id === 'sanctuary-well') return updateSanctuaryWell(player, dt, ctx, act);

  if (act.id === 'judgement-of-dawn') return updateJudgementOfDawn(player, dt, ctx, act);

  if (act.id === 'choir-of-resurrection') return updateChoirOfResurrection(player, dt, ctx, act);

  if (act.id === 'cathedral-halo-storm') return updateCathedralHaloStorm(player, dt, ctx, act);

  player.action = null;
  return null;
}

export { STAND, READY };
export { VOID_PAL, PLAGUE_PAL, createPaletteMap, PALETTE_MAPS } from './skills/palettes.js';
export { buildActorFromPose, buildBoxActor, DEFENSE_POSES, HURT_POSE_TRACK } from './skills/actors.js';
export { getCombatWorld, emitSfx, getZScale, YAW_STEPS, YAW_STEP, normalizeYaw, snapYaw, turnTowardYaw, getWorldBounds, clampPosSafe, spawnWorldFx, spawnFloatingText } from './skills/world.js';
export { getPlayerAimVector } from './skills/aim.js';
export { applyStatusToMonster, clearMonsterStatus } from './skills/status.js';
export { triggerChainArc, spawnScorchedPool, hitDestructiblesInBox, applyDamageToMonster } from './skills/damage.js';
export { setPlayerSprint } from './skills/mobility.js';
export { createPlayerCompanion, updatePlayerCompanion } from './skills/companion.js';
export { reflectProjectile, tryParryProjectiles, stopPlayerDefense, resolvePlayerDefense, resolveIncomingProjectileOnPlayer } from './skills/defense.js';
