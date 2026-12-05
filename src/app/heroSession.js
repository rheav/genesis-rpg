const STANCE_CONFIG_BY_HERO = {
  paladin: { valid: new Set(['hammer', 'sword_shield']), defaultStance: 'hammer' },
  necromancer: { valid: new Set(['scythe', 'staff']), defaultStance: 'scythe' },
  cleric: { valid: new Set(['holy_bow', 'censer']), defaultStance: 'holy_bow' },
};

export function resolveHeroStance(heroId, candidateStance) {
  const cfg = STANCE_CONFIG_BY_HERO[heroId];
  if (!cfg) return null;
  const normalized = String(candidateStance || '').trim().toLowerCase();
  return cfg.valid.has(normalized) ? normalized : cfg.defaultStance;
}
