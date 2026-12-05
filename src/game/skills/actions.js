import { getActiveMasteryForSkill } from '../upgrades.js';
import { enterGuardStance, stopPlayerDefense } from './defense.js';
import { setPlayerSprint, tryStartBlink } from './mobility.js';
import { startKnightBladeCombo, startKnightDashStrike, startKnightGroundPound, startKnightSlash, updateBladeCombo, updateDashStrike, updateGroundPound, updateSwordSlash } from './classes/knight.js';
import { startKnightBloodCleave, startKnightHolySmite, startKnightSeismicTremor, startKnightStormDash, updateBloodCleave, updateHolySmite, updateSeismicTremor, updateStormDash } from './classes/knightMasteries.js';
import { startMageBolt, startMageFireball, startMageFrostNova, startMageLightningCall, updateArcaneBolt, updateFireball, updateFrostNova, updateLightningCall } from './classes/mage.js';
import { startMageBlizzardVortex, startMageFireTornado, startMageMeteorCall, startMageShatterLance, updateBlizzardVortex, updateFireTornado, updateMeteorCall, updateShatterLance } from './classes/mageMasteries.js';
import { startRangerArrowVolley, startRangerDaggerFlurry, startRangerQuickShot, startRangerStarfall, updateArrowVolley, updateDaggerFlurry, updateQuickShot, updateStarfallBarrage } from './classes/ranger.js';
import { startRangerFrostFangs, startRangerPiercingNova, startRangerShadowReap, startRangerVenomRain, updateFrostFangs, updatePiercingNova, updateShadowReap, updateVenomRain } from './classes/rangerMasteries.js';
import { startNecroHexSigil, startNecroOrbitSkulls, startNecroPlagueMiasma, startNecroSkullBolt, startNecroSoulHarvest, startNecroVoidBlackHole, updateHexSigil, updateOrbitingDeathSkulls, updatePlagueMiasma, updateSkullBolt, updateSoulHarvest, updateVoidBlackHole } from './classes/necromancer.js';
import { startClericChoirResurrection, startClericHaloStorm, startClericJudgementOfDawn, startClericRadiantBolt, startClericSanctuaryWell, startClericSolarPiercer, updateCathedralHaloStorm, updateChoirOfResurrection, updateJudgementOfDawn, updateRadiantBolt, updateSanctuaryWell, updateSolarPiercer } from './classes/cleric.js';
import { startPaladinArchangelDescent, startPaladinBlessedHammers, startPaladinCathedralJudgment, startPaladinConsecration, startPaladinHeavensWrath, startPaladinStrike, updateArchangelDescent, updateCathedralJudgment, updatePaladinConsecration, updatePaladinHammerCleave, updatePaladinHammers, updatePaladinHeavensWrath, updatePaladinSunblade } from './classes/paladin.js';

// ---- Player action state machine

export function startPlayerAction(player, key, input, ctx) {
  const norm = String(key || '').trim().toLowerCase();

  // Defense / Parry / Blink / Shadow Evasion / Wraith Step / Angelic Glide ('2' or 'def')
  if (norm === '2' || norm === 'def') {
    if (tryStartBlink(player, input, ctx)) return true;
    return enterGuardStance(player, ctx);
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
