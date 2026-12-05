import { createFx, PAL } from '../../../vendor/pixelfx/src/core/index.js';
import * as collectBurstMod from '../../../vendor/pixelfx/src/fx/pickups/collect-burst.js';
import { setPlayerSprint, spawnFloatingText } from '../skills.js';
import { getActiveMasteryForSkill } from '../upgrades.js';
import { saveHeroVisualStyle } from '../storage.js';
import { VALID_VISUAL_MODEL_IDS } from '../../data/visualModels.js';

export function syncPlayerSkillStats(player) {
  const mobCdMult = player.mods?.mobilityCdMult ?? 1;
  const costMult = player.mods?.mobilityCostMult ?? 1;
  const gearCdMult = player.cooldownMult ?? 1;
  for (const s of player.skills) {
    const mastery = getActiveMasteryForSkill(player, s.key);
    if (mastery) {
      s.id = mastery.id;
      s.name = mastery.name;
      s.desc = mastery.desc;
      s.baseCooldown = mastery.cooldown;
      s.baseCost = mastery.cost;
      s.masteryId = mastery.id;
    } else {
      s.id = s.origId ?? s.id;
      s.name = s.origName ?? s.name;
      s.desc = s.origDesc ?? s.desc;
      s.baseCooldown = s.origCooldown ?? s.baseCooldown;
      s.baseCost = s.origCost ?? s.baseCost;
      s.masteryId = null;
    }
    const mobFactor = s.key === '4' || s.key === '5' ? mobCdMult : 1;
    const costFactor = s.key === '4' || s.key === '5' ? costMult : 1;
    s.maxCooldown = Number((s.baseCooldown * mobFactor * gearCdMult).toFixed(2));
    if (s.cooldown > s.maxCooldown) s.cooldown = s.maxCooldown;
    s.cost = Math.max(1, Math.round(s.baseCost * costFactor));
  }
}

export function togglePlayerSprint(player, force = null, ctx = null) {
  if (player.hp <= 0) return false;
  const target = typeof force === 'boolean' ? force : !player.sprinting;
  return setPlayerSprint(player, target, ctx);
}

export function setPlayerVisualStyle(player, styleId, persist = true) {
  const s = String(styleId || '').trim().toLowerCase();
  if (!VALID_VISUAL_MODEL_IDS.has(s)) return player.visualStyle;
  player.visualStyle = s;
  if (persist) {
    saveHeroVisualStyle(player.id, s);
  }
  return player.visualStyle;
}

export function togglePlayerWeaponStance(player, ctx = null) {
  if (player.hp <= 0) return null;
  if (player.id !== 'paladin' && player.id !== 'necromancer' && player.id !== 'cleric') {
    return null;
  }
  let label = '';
  let fxPal = PAL.gold;
  if (player.id === 'paladin') {
    player.weaponStance = player.weaponStance === 'hammer' ? 'sword_shield' : 'hammer';
    label = player.weaponStance === 'hammer' ? '2H HAMMER' : 'SWORD + SHIELD';
    fxPal = PAL.gold;
  } else if (player.id === 'necromancer') {
    player.weaponStance = player.weaponStance === 'scythe' ? 'staff' : 'scythe';
    label = player.weaponStance === 'scythe' ? '2H SCYTHE' : 'STAFF + ORB';
    fxPal = ['#090612', '#2d1a4a', '#5b3986', '#8d48e6', '#b678ff', '#6ae696', '#ffffff'];
  } else {
    player.weaponStance = player.weaponStance === 'holy_bow' ? 'censer' : 'holy_bow';
    label = player.weaponStance === 'holy_bow' ? 'HOLY BOW' : 'SUN CENSER';
    fxPal = PAL.gold;
  }
  player.recomputeStats();
  if (Array.isArray(player.fxList)) {
    player.fxList.push({
      fx: createFx(collectBurstMod, { x: 0, y: 0, palette: fxPal, light: 0.36 }),
      ox: 0,
      oz: 0,
      oy: 0,
    });
  }
  spawnFloatingText(ctx, player.wx, player.wz, 24, label, false, fxPal);
  ctx?.playSfx?.('stanceSwap', { wx: player.wx, stance: player.weaponStance });
  return player.weaponStance;
}
