import { RARITY_META } from '../../data/items.js';

export function normalizeBonuses(raw = {}) {
  return {
    dmgMult: Number((raw.dmgMult ?? 1).toFixed(3)),
    maxHp: Math.round(raw.maxHp ?? 0),
    speed: Math.round(raw.speed ?? 0),
    critBonus: Number((raw.critBonus ?? 0).toFixed(3)),
    cooldownMult: Number((raw.cooldownMult ?? 1).toFixed(3)),
    armorMitigation: Number((raw.armorMitigation ?? 0).toFixed(3)),
    lifesteal: Number((raw.lifesteal ?? 0).toFixed(3)),
    maxResource: Math.round(raw.maxResource ?? 0),
  };
}

export function normalizeVisuals(raw = {}) {
  return {
    weaponTint: raw.weaponTint || null,
    helmTint: raw.helmTint || null,
    capeTint: raw.capeTint || null,
    auraElement: raw.auraElement || null,
  };
}

export function buildTemplate(def) {
  const rarity = RARITY_META[def.rarity] ? def.rarity : 'common';
  return {
    templateId: def.templateId,
    name: def.name,
    slot: def.slot,
    rarity,
    hero: def.hero || 'all',
    desc: def.desc,
    sellGold: def.sellGold ?? RARITY_META[rarity].sellGold,
    bonuses: normalizeBonuses(def.bonuses),
    gearVisuals: normalizeVisuals(def.gearVisuals),
  };
}
