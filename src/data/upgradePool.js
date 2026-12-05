export const UPGRADE_POOL = [
  {
    id: 'titan-aoe',
    name: 'Titan AoE',
    category: 'Offense',
    rarity: 'Rare',
    hero: 'all',
    maxStacks: 3,
    badge: '+25% RADIUS',
    desc: '+25% AoE blast radius and +20% AoE damage on cleaves, blasts, novas, and slams.',
    apply(mods) {
      mods.aoeRadiusMult *= 1.25;
      mods.aoeDamageMult *= 1.2;
    },
  },
  {
    id: 'scorched-earth',
    name: 'Scorched Earth',
    category: 'Elemental',
    rarity: 'Epic',
    hero: 'all',
    maxStacks: 2,
    badge: 'FIRE POOL',
    desc: 'Fireball, Ground Pound, and heavy slams ignite a blazing ground pool that burns enemies over time.',
    apply(mods) {
      mods.scorchedEarth += 1;
    },
  },
  {
    id: 'mirror-aegis',
    name: 'Mirror Aegis',
    category: 'Defense',
    rarity: 'Epic',
    hero: 'all',
    maxStacks: 2,
    badge: '2X REFLECT',
    desc: 'Parry and Arcane Ward reflect enemy projectiles at 2x speed/damage and unleash a shockwave.',
    apply(mods) {
      mods.mirrorAegis += 1;
    },
  },
  {
    id: 'phantom-momentum',
    name: 'Phantom Momentum',
    category: 'Utility',
    rarity: 'Rare',
    hero: 'all',
    maxStacks: 2,
    badge: '-25% CD/COST',
    desc: '-25% cooldown and -25% resource cost on Skill 4 & Skill 5, plus +10% movement speed.',
    apply(mods) {
      mods.mobilityCdMult *= 0.75;
      mods.mobilityCostMult *= 0.75;
      mods.speedMult *= 1.1;
    },
  },
  {
    id: 'shatter-mastery',
    name: 'Shatter Mastery',
    category: 'Elemental',
    rarity: 'Epic',
    hero: 'all',
    maxStacks: 3,
    badge: '+45% COMBO',
    desc: '+45% Elemental Combo (Melt / Shatter / Overload) and Staggered Critical hit damage.',
    apply(mods) {
      mods.elementalComboMult *= 1.45;
    },
  },
  {
    id: 'vampiric-edge',
    name: 'Vampiric Edge',
    category: 'Defense',
    rarity: 'Rare',
    hero: 'all',
    maxStacks: 3,
    badge: '+7 HP KILL',
    desc: 'Restore +7 HP immediately whenever you slay a foe or shatter an elite.',
    apply(mods) {
      mods.vampiricHeal += 7;
    },
  },
  {
    id: 'storm-conduit',
    name: 'Storm Conduit',
    category: 'Elemental',
    rarity: 'Rare',
    hero: 'all',
    maxStacks: 2,
    badge: 'CHAIN ARC',
    desc: '25% chance on hit (+15% per rank) to arc a chain lightning bolt into a nearby enemy.',
    apply(mods) {
      mods.stormConduitChance =
        mods.stormConduitChance === 0
          ? 0.25
          : Math.min(0.65, mods.stormConduitChance + 0.15);
    },
  },
  {
    id: 'iron-will',
    name: 'Iron Will',
    category: 'Defense',
    rarity: 'Common',
    hero: 'all',
    maxStacks: 3,
    badge: '+35 MAX HP',
    desc: '+35 Max HP (heals +35 HP now) and +35% Stamina / Mana regeneration.',
    apply(mods) {
      mods.bonusMaxHp += 35;
      mods.resourceRegenMult *= 1.35;
    },
  },
  {
    id: 'crimson-tempest',
    name: 'Crimson Tempest',
    category: 'Offense',
    rarity: 'Rare',
    hero: 'knight',
    maxStacks: 2,
    badge: '+22% MELEE',
    desc: '+22% Melee strike damage and +25% Posture break pressure against armored foes and bosses.',
    apply(mods) {
      mods.meleeDamageMult *= 1.22;
      mods.postureMult *= 1.25;
    },
  },
  {
    id: 'arcane-overcharge',
    name: 'Arcane Overcharge',
    category: 'Offense',
    rarity: 'Rare',
    hero: 'mage',
    maxStacks: 2,
    badge: '+20% SPELL',
    desc: '+20% Spell damage and +25 Max Mana (restores +25 Mana now).',
    apply(mods) {
      mods.spellDamageMult *= 1.2;
      mods.bonusMaxResource += 25;
    },
  },
  {
    id: 'keen-instinct',
    name: 'Keen Instinct',
    category: 'Offense',
    rarity: 'Common',
    hero: 'all',
    maxStacks: 3,
    badge: '+12% CRIT',
    desc: '+12% Critical Hit chance across all attacks and skills, plus +6% movement agility.',
    apply(mods) {
      mods.critChanceBonus += 0.12;
      mods.speedMult *= 1.06;
    },
  },
  {
    id: 'phantom-quiver',
    name: 'Phantom Quiver',
    category: 'Offense',
    rarity: 'Rare',
    hero: 'ranger',
    maxStacks: 2,
    badge: '+20% PRECISION',
    desc: '+18% Ranger precision damage, +10% Crit Chance, and +8% Shadow agility.',
    apply(mods) {
      mods.dmgMult *= 1.18;
      mods.critChanceBonus += 0.1;
      mods.speedMult *= 1.08;
    },
  },
  {
    id: 'sanctified-fervor',
    name: 'Sanctified Fervor',
    category: 'Offense',
    rarity: 'Rare',
    hero: 'paladin',
    maxStacks: 2,
    badge: '+20% HOLY/SMITE',
    desc: '+20% Paladin Holy & Melee strike damage, +25% Posture break, and +20% Faith regeneration.',
    apply(mods) {
      mods.meleeDamageMult *= 1.2;
      mods.postureMult *= 1.25;
      mods.resourceRegenMult *= 1.2;
    },
  },
  {
    id: 'plague-apothecary',
    name: 'Plague Apothecary',
    category: 'Offense',
    rarity: 'Rare',
    hero: 'necromancer',
    maxStacks: 2,
    badge: '+20% BLIGHT/DOT',
    desc: '+20% Necromancer Spell & Blight damage, +15% Plague AoE radius, and +18% Soul regeneration.',
    apply(mods) {
      mods.spellDamageMult *= 1.2;
      mods.aoeRadiusMult *= 1.15;
      mods.resourceRegenMult *= 1.18;
    },
  },
  {
    id: 'ossuary-synergy',
    name: 'Ossuary Harvester',
    category: 'Offense',
    rarity: 'Rare',
    hero: 'necromancer',
    maxStacks: 2,
    badge: '+18% REAP/CRIT',
    desc: '+18% Necromancer damage, +8% Crit Chance, and -10% Skill cooldowns.',
    apply(mods) {
      mods.dmgMult *= 1.18;
      mods.critChanceBonus += 0.08;
      mods.cooldownMult *= 0.9;
    },
  },
  {
    id: 'solar-luminance',
    name: 'Solar Luminance',
    category: 'Offense',
    rarity: 'Rare',
    hero: 'cleric',
    maxStacks: 2,
    badge: '+20% HOLY/AOE',
    desc: '+20% Cleric Holy & AoE damage, +25% Posture break, and +18% Grace regeneration.',
    apply(mods) {
      mods.spellDamageMult *= 1.18;
      mods.aoeDamageMult *= 1.15;
      mods.postureMult *= 1.25;
      mods.resourceRegenMult *= 1.18;
    },
  },
  {
    id: 'prism-devotion',
    name: 'Prism Devotion',
    category: 'Mobility',
    rarity: 'Rare',
    hero: 'cleric',
    maxStacks: 2,
    badge: '+12% SPD / -10% CD',
    desc: '+14% Cleric damage, +8% Crit Chance, +12% Move Speed, and -10% Skill cooldowns.',
    apply(mods) {
      mods.dmgMult *= 1.14;
      mods.critChanceBonus += 0.08;
      mods.speedMult *= 1.12;
      mods.cooldownMult *= 0.9;
    },
  },
];

export const UPGRADE_BY_ID = Object.freeze(
  Object.fromEntries(UPGRADE_POOL.map((u) => [u.id, u]))
);
