import {
  createFx,
  posed,
  PAL,
  hex,
} from '../../vendor/pixelfx/src/core/index.js';
import * as levelUpMod from '../../vendor/pixelfx/src/fx/ui/level-up.js';
import * as collectBurstMod from '../../vendor/pixelfx/src/fx/pickups/collect-burst.js';

let upgradeSeed = 700;
const nextSeed = () => (upgradeSeed = (upgradeSeed + 13) % 99991);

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

export const MASTERY_BRANCHES = {
  mage: {
    5: [
      {
        id: 'fire-tornado',
        tier: 5,
        hero: 'mage',
        skillKey: '3',
        replaces: 'Fireball',
        name: 'Fire Tornado',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'HOMING VORTEX',
        desc: 'Evolves Skill 3: Conjures a homing Fire Tornado that pursues enemies and burns everything nearby.',
        cooldown: 5.8,
        cost: 29,
      },
      {
        id: 'meteor-call',
        tier: 5,
        hero: 'mage',
        skillKey: '3',
        replaces: 'Fireball',
        name: 'Meteor Call',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'METEOR STRIKE',
        desc: 'Evolves Skill 3: Drops a blazing sky meteor onto your cursor aim for massive scorching blast damage.',
        cooldown: 6.5,
        cost: 34,
      },
    ],
    10: [
      {
        id: 'blizzard-vortex',
        tier: 10,
        hero: 'mage',
        skillKey: '4',
        replaces: 'Frost Nova',
        name: 'Blizzard Vortex',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'CRYO VORTEX',
        desc: 'Evolves Skill 4: Summons a swirling Blizzard Vortex that pulls enemies inward and freezes them solid.',
        cooldown: 10.2,
        cost: 40,
      },
      {
        id: 'shatter-lance',
        tier: 10,
        hero: 'mage',
        skillKey: '4',
        replaces: 'Frost Nova',
        name: 'Shatter Lance',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: '8-WAY LANCES',
        desc: 'Evolves Skill 4: Launches 8 piercing Ice Lances in a 360-degree ring that chill and shred targets.',
        cooldown: 9.4,
        cost: 38,
      },
    ],
  },
  knight: {
    5: [
      {
        id: 'holy-smite',
        tier: 5,
        hero: 'knight',
        skillKey: '5',
        replaces: 'Ground Pound',
        name: 'Holy Smite',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'SMITE +28 HP',
        desc: 'Evolves Skill 5: Calls down a radiant judgment hammer that heals you +28 HP and stuns surrounding foes.',
        cooldown: 11.6,
        cost: 42,
      },
      {
        id: 'seismic-tremor',
        tier: 5,
        hero: 'knight',
        skillKey: '5',
        replaces: 'Ground Pound',
        name: 'Seismic Tremor',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'TRIPLE SPIKES',
        desc: 'Evolves Skill 5: Shatters the earth with 3 cascading stone spikes tearing forward along your aim.',
        cooldown: 11.2,
        cost: 42,
      },
    ],
    10: [
      {
        id: 'storm-dash',
        tier: 10,
        hero: 'knight',
        skillKey: '4',
        replaces: 'Dash Strike',
        name: 'Storm Dash',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'CHAIN DASH',
        desc: 'Evolves Skill 4: Charges through enemies leaving crackling Chain Lightning arcs that stun foes.',
        cooldown: 7.8,
        cost: 30,
      },
      {
        id: 'blood-cleave',
        tier: 10,
        hero: 'knight',
        skillKey: '4',
        replaces: 'Dash Strike',
        name: 'Blood Cleave',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'LEECH CLEAVE',
        desc: 'Evolves Skill 4: Ends your dash in a devastating crimson cleave that inflicts Bleeding and steals 15% HP.',
        cooldown: 8.4,
        cost: 32,
      },
    ],
  },
  ranger: {
    5: [
      {
        id: 'venom-rain',
        tier: 5,
        hero: 'ranger',
        skillKey: '5',
        replaces: 'Starfall Barrage',
        name: 'Venom Rain',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'POISON CLOUD',
        desc: 'Evolves Skill 5: Rains toxic arrows and spawns a lingering Poison Cloud at aim, applying stacking Poison.',
        cooldown: 10.8,
        cost: 44,
      },
      {
        id: 'piercing-nova',
        tier: 5,
        hero: 'ranger',
        skillKey: '5',
        replaces: 'Starfall Barrage',
        name: 'Piercing Nova',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'CRIT NOVA',
        desc: 'Evolves Skill 5: Fires a blazing 10-arrow radial piercing spread with guaranteed critical strikes.',
        cooldown: 10.2,
        cost: 44,
      },
    ],
    10: [
      {
        id: 'shadow-reap',
        tier: 10,
        hero: 'ranger',
        skillKey: '3',
        replaces: 'Dagger Flurry',
        name: 'Shadow Reap',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'CD RESET + REAP',
        desc: 'Evolves Skill 3: Sweeps a spectral crescent scythe and immediately resets Shadow Roll & Arrow Volley CDs.',
        cooldown: 6.0,
        cost: 28,
      },
      {
        id: 'frost-fangs',
        tier: 10,
        hero: 'ranger',
        skillKey: '3',
        replaces: 'Dagger Flurry',
        name: 'Frost Fangs',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'FREEZE + BLEED',
        desc: 'Evolves Skill 3: Strikes rapidly with glacial fang blades that chill-freeze and inflict Bleeding DoT.',
        cooldown: 5.4,
        cost: 28,
      },
    ],
  },
  paladin: {
    5: [
      {
        id: 'orbiting-hammers',
        tier: 5,
        hero: 'paladin',
        skillKey: '3',
        replaces: 'Blessed Hammers',
        name: 'Orbiting Hammers',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: '5-HAMMER VORTEX',
        desc: 'Evolves Skill 3: Conjures 5 larger, wider-spiraling Celestial Hammers trailing radiant golden arcs.',
        cooldown: 6.8,
        cost: 32,
      },
      {
        id: 'radiant-hammers',
        tier: 5,
        hero: 'paladin',
        skillKey: '3',
        replaces: 'Blessed Hammers',
        name: 'Radiant Hammers',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'SUNBURST HEAL',
        desc: 'Evolves Skill 3: Blessed Hammers burst into golden Sunburst healing waves that restore Paladin HP on impact.',
        cooldown: 6.4,
        cost: 30,
      },
    ],
    10: [
      {
        id: 'cathedral-judgment',
        tier: 10,
        hero: 'paladin',
        skillKey: '5',
        replaces: "Heaven's Wrath",
        name: 'Cathedral Judgment',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: '3X HOLY PILLARS',
        desc: 'Evolves Skill 5: Calls down 3 cascading Holy Pillars of celestial judgment rays that obliterate Undead.',
        cooldown: 12.2,
        cost: 48,
      },
      {
        id: 'archangel-descent',
        tier: 10,
        hero: 'paladin',
        skillKey: '5',
        replaces: "Heaven's Wrath",
        name: 'Archangel Descent',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'WINGED SANCTUARY',
        desc: 'Evolves Skill 5: Soar and slam down with radiant wings, spawning Consecration and a Resurrection shockwave.',
        cooldown: 12.6,
        cost: 50,
      },
    ],
  },
  necromancer: {
    5: [
      {
        id: 'hex-detonation',
        tier: 5,
        hero: 'necromancer',
        skillKey: '3',
        replaces: 'Hex Sigil',
        name: 'Hex Detonation',
        category: 'Mastery',
        rarity: 'Epic',
        badge: 'CURSE DETONATION',
        desc: 'Evolves Skill 3: Hex Sigil detonates after 1.4s in a dark explosion that stacks extra Blight.',
        cooldown: 6.6,
        cost: 28,
      },
      {
        id: 'orbiting-death-skulls',
        tier: 5,
        hero: 'necromancer',
        skillKey: '3',
        replaces: 'Hex Sigil',
        name: 'Orbiting Death Skulls',
        category: 'Mastery',
        rarity: 'Epic',
        badge: '3 ORBITING SKULLS',
        desc: 'Evolves Skill 3: Summon spectral skulls orbiting you for 5s, striking nearby foes with Blight & Curse.',
        cooldown: 7.8,
        cost: 32,
      },
    ],
    10: [
      {
        id: 'void-black-hole',
        tier: 10,
        hero: 'necromancer',
        skillKey: '5',
        replaces: 'Soul Harvest',
        name: 'Void Black Hole',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'GRAVITY SINGULARITY',
        desc: 'Evolves Skill 5: Collapse a Void Black Hole at aim pulling enemies inward before harvesting their souls.',
        cooldown: 11.8,
        cost: 46,
      },
      {
        id: 'lich-reaper-form',
        tier: 10,
        hero: 'necromancer',
        skillKey: '5',
        replaces: 'Soul Harvest',
        name: 'Lich Reaper Form',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'LICH FORM + PIERCE',
        desc: 'Evolves Skill 5: Reap in an eclipse burst and enter Lich Form for 6s (+25% damage, piercing Skull Bolts).',
        cooldown: 12.4,
        cost: 48,
      },
    ],
  },
  cleric: {
    5: [
      {
        id: 'solar-constellation-bow',
        tier: 5,
        hero: 'cleric',
        skillKey: '3',
        replaces: 'Solar Piercer',
        name: 'Solar Constellation Bow',
        category: 'Mastery',
        rarity: 'Epic',
        badge: '3-ARROW CONSTELLATION',
        desc: 'Evolves Skill 3: Conjure 3 fanned Holy Arrows (-14°, 0°, +14°) piercing entire packs simultaneously.',
        cooldown: 6.4,
        cost: 32,
      },
      {
        id: 'prism-halo-beam',
        tier: 5,
        hero: 'cleric',
        skillKey: '3',
        replaces: 'Solar Piercer',
        name: 'Twin Prism Piercer',
        category: 'Mastery',
        rarity: 'Epic',
        badge: 'TWIN CRIT BEAM',
        desc: 'Evolves Skill 3: Fires a rapid twin Solar Piercer along aim whose second beam is a guaranteed Critical strike.',
        cooldown: 6.2,
        cost: 30,
      },
    ],
    10: [
      {
        id: 'choir-of-resurrection',
        tier: 10,
        hero: 'cleric',
        skillKey: '5',
        replaces: 'Judgement of Dawn',
        name: 'Choir of Resurrection',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: 'MIRACLE +50% CD',
        desc: 'Evolves Skill 5: Radiant wave restoring +45 HP, halving Skill 3/4 cooldowns, and shattering Undead.',
        cooldown: 12.4,
        cost: 50,
      },
      {
        id: 'cathedral-halo-storm',
        tier: 10,
        hero: 'cleric',
        skillKey: '5',
        replaces: 'Judgement of Dawn',
        name: 'Cathedral Halo Storm',
        category: 'Mastery',
        rarity: 'Legendary',
        badge: '3X PILLAR STORM',
        desc: 'Evolves Skill 5: Summons 3 cascading celestial Smite beams forward shattering Undead.',
        cooldown: 12.8,
        cost: 52,
      },
    ],
  },
};

export const MASTERY_BY_ID = Object.freeze(
  Object.fromEntries(
    Object.values(MASTERY_BRANCHES)
      .flatMap((tiers) => Object.values(tiers).flat())
      .map((m) => [m.id, m])
  )
);

export function rollMasteryChoices(heroId = 'knight', tier = 5) {
  const heroSet = MASTERY_BRANCHES[heroId] || MASTERY_BRANCHES.knight;
  const t = Number(tier) >= 10 ? 10 : 5;
  const list = heroSet[t] || heroSet[5] || [];
  return list.map((m) => ({
    ...m,
    isMastery: true,
    stacks: 0,
    nextStack: 1,
    maxStacks: 1,
  }));
}

export function getActiveMasteryForSkill(player, skillKey) {
  const mMap = player?.masteries;
  if (!mMap || typeof mMap !== 'object') return null;
  for (const val of Object.values(mMap)) {
    const id = typeof val === 'string' ? val : val?.id;
    const def = MASTERY_BY_ID[id];
    if (def && def.hero === player.id && def.skillKey === String(skillKey)) {
      return def;
    }
  }
  return null;
}

export function ownsMasteryTier(player, tier) {
  return Object.values(player?.masteries || {}).some((id) => {
    const def = MASTERY_BY_ID[typeof id === 'string' ? id : id?.id];
    return def?.hero === player.id && def.tier === tier;
  });
}

export function applyMasteryChoice(player, masteryOrId, ctx = {}) {
  if (!player) return null;
  const id = typeof masteryOrId === 'string' ? masteryOrId : masteryOrId?.id;
  const def = MASTERY_BY_ID[id];
  if (!def) return null;

  if (!player.masteries || typeof player.masteries !== 'object') {
    player.masteries = {};
  }
  // Keyed per class and tier so switching class never overwrites another class's pick (old saves use bare tiers).
  player.masteries[`${def.hero}:${def.tier}`] = def.id;

  player.syncSkillStats?.();

  if (Array.isArray(player.fxList)) {
    const fx = createFx(collectBurstMod, {
      x: 0,
      y: 0,
      palette: PAL.gold,
      seed: nextSeed(),
    });
    player.fxList.push({ fx, ox: 0, oz: 0, oy: 0 });
  }
  ctx?.playSfx?.('levelUp', { wx: player.wx });
  ctx?.showBanner?.(`MASTERY UNLOCKED: ${def.name.toUpperCase()}!`, 2200);
  return def;
}

export function xpRequiredForLevel(level = 1) {
  const lvl = Math.max(1, Math.floor(level));
  return 100 + (lvl - 1) * 65 + Math.floor((lvl - 1) * (lvl - 1) * 4);
}

export function createDefaultMods() {
  return {
    aoeRadiusMult: 1,
    aoeDamageMult: 1,
    scorchedEarth: 0,
    mirrorAegis: 0,
    mobilityCdMult: 1,
    mobilityCostMult: 1,
    elementalComboMult: 1,
    vampiricHeal: 0,
    stormConduitChance: 0,
    bonusMaxHp: 0,
    bonusMaxResource: 0,
    resourceRegenMult: 1,
    dmgMult: 1,
    meleeDamageMult: 1,
    spellDamageMult: 1,
    postureMult: 1,
    critChanceBonus: 0,
    speedMult: 1,
    cooldownMult: 1,
  };
}

function getUpgradeStacks(player, id) {
  if (!player || !Array.isArray(player.upgrades)) return 0;
  let total = 0;
  for (let i = 0; i < player.upgrades.length; i++) {
    const entry = player.upgrades[i];
    if (typeof entry === 'string') {
      if (entry === id) total += 1;
    } else if (entry && entry.id === id) {
      total += Math.max(1, Math.floor(entry.stacks || 1));
    }
  }
  return total;
}

export function recomputePlayerMods(player) {
  if (!player) return createDefaultMods();
  const mods = createDefaultMods();

  if (Array.isArray(player.upgrades)) {
    for (let i = 0; i < player.upgrades.length; i++) {
      const entry = player.upgrades[i];
      const id = typeof entry === 'string' ? entry : entry?.id;
      const stacks =
        typeof entry === 'string'
          ? 1
          : Math.max(1, Math.floor(entry?.stacks || 1));
      const def = UPGRADE_BY_ID[id];
      if (!def || typeof def.apply !== 'function') continue;
      // Another class's upgrades stay owned (switching back restores them) but do nothing for this hero
      if (def.hero && def.hero !== 'all' && def.hero !== player.id) continue;
      for (let s = 0; s < stacks; s++) {
        def.apply(mods, player);
      }
    }
  }

  player.mods = mods;

  const gear =
    typeof player._computeGearStats === 'function' ? player._computeGearStats() : null;
  if (gear) {
    player.gearStats = gear;
  }

  player.critBonus = Number(((mods.critChanceBonus || 0) + (gear?.critBonus ?? 0)).toFixed(3));
  player.cooldownMult = Number(Math.max(0.45, (gear?.cooldownMult ?? 1) * (mods.cooldownMult ?? 1)).toFixed(3));
  let armorMit = gear?.armorMitigation ?? 0;
  player.lifesteal = Number((gear?.lifesteal ?? 0).toFixed(3));
  player.gearVisuals = gear?.gearVisuals
    ? { ...gear.gearVisuals }
    : player.gearVisuals || {
        weaponTint: null,
        helmTint: null,
        capeTint: null,
        auraElement: null,
      };

  const baseHp = player.baseMaxHp ?? player.maxHp ?? 100;
  const levelHpBonus = Math.max(0, (player.level || 1) - 1) * 8;
  player.maxHp = Math.round(baseHp + levelHpBonus + mods.bonusMaxHp + (gear?.maxHp ?? 0));
  player.hp = Math.min(player.maxHp, player.hp ?? player.maxHp);

  const baseRes = player.baseMaxResource ?? player.maxResource ?? 100;
  player.maxResource = Math.round(baseRes + mods.bonusMaxResource + (gear?.maxResource ?? 0));
  player.resource = Math.min(
    player.maxResource,
    player.resource ?? player.maxResource
  );

  const baseSpd = player.baseSpeed ?? player.speed ?? 100;
  let speedVal = (baseSpd + (gear?.speed ?? 0)) * mods.speedMult;

  if (player.id === 'paladin') {
    if (player.weaponStance === 'sword_shield') {
      speedVal *= 1.12;
      armorMit += 0.15;
    } else {
      mods.meleeDamageMult *= 1.18;
      mods.postureMult *= 1.3;
    }
  } else if (player.id === 'necromancer') {
    if (player.weaponStance === 'scythe') {
      mods.meleeDamageMult *= 1.15;
      mods.aoeRadiusMult *= 1.15;
    } else {
      mods.spellDamageMult *= 1.12;
      speedVal *= 1.06;
    }
  } else if (player.id === 'cleric') {
    if (player.weaponStance === 'censer') {
      mods.aoeDamageMult *= 1.14;
      armorMit += 0.08;
    } else {
      mods.dmgMult *= 1.08;
      speedVal *= 1.06;
    }
  }

  // After the stance block: holy_bow's +8% lives in mods.dmgMult
  player.dmgMult = Number(((mods.dmgMult || 1) * (gear?.dmgMult ?? 1)).toFixed(3));
  player.armorMitigation = Number(Math.min(0.72, Math.max(0, armorMit)).toFixed(3));
  player.speed = Math.round(speedVal);

  if (typeof player.syncSkillStats === 'function') {
    player.syncSkillStats();
  }

  return mods;
}

function buildFallbackActor(player) {
  if (player?.pose) {
    const r = posed(player.pose);
    if (r && r.n) {
      const x0 = r.x0;
      const y0 = r.y0;
      const w = Math.max(1, r.x1 - x0 + 1);
      const h = Math.max(1, r.y1 - y0 + 1);
      const maskData = new Uint8Array(w * h);
      const pixels = new Uint32Array(w * h);
      const pmap = player.paletteMap;
      for (let i = 0; i < r.n; i++) {
        const lx = r.xs[i] - x0;
        const ly = r.ys[i] - y0;
        if (lx < 0 || ly < 0 || lx >= w || ly >= h) continue;
        const idx = ly * w + lx;
        maskData[idx] = 1;
        const raw = r.color[i] >>> 0;
        pixels[idx] = pmap ? pmap.get(raw) ?? raw : raw;
      }
      return {
        mask: { w, h, data: maskData },
        pixels,
        x: x0,
        y: y0,
        w,
        h,
        k: 2,
        head: [0, y0],
        chest: [0, Math.round(y0 + h * 0.42)],
      };
    }
  }
  const w = 18;
  const h = 36;
  const maskData = new Uint8Array(w * h);
  const pixels = new Uint32Array(w * h);
  maskData.fill(1);
  pixels.fill(hex('#dbe4ff') >>> 0);
  return {
    mask: { w, h, data: maskData },
    pixels,
    x: -9,
    y: -36,
    w,
    h,
    k: 2,
    head: [0, -36],
    chest: [0, -20],
  };
}

/**
 * Sample `count` distinct hero-appropriate upgrade cards from UPGRADE_POOL.
 */
export function rollUpgradeChoices(player, count = 3) {
  const heroId = player?.id || 'knight';
  const eligible = UPGRADE_POOL.filter((u) => {
    if (u.hero !== 'all' && u.hero !== heroId) return false;
    const owned = getUpgradeStacks(player, u.id);
    return owned < (u.maxStacks ?? 3);
  });

  const pool =
    eligible.length >= count
      ? eligible
      : UPGRADE_POOL.filter((u) => u.hero === 'all' || u.hero === heroId);

  const scored = pool.map((u) => {
    const owned = getUpgradeStacks(player, u.id);
    const heroBonus = u.hero === heroId ? 0.28 : 0;
    const freshBonus = owned === 0 ? 0.16 : 0;
    return {
      u,
      owned,
      weight: Math.random() + heroBonus + freshBonus,
    };
  });

  scored.sort((a, b) => b.weight - a.weight);

  return scored.slice(0, Math.max(1, count)).map(({ u, owned }) => ({
    id: u.id,
    name: u.name,
    category: u.category,
    rarity: u.rarity,
    hero: u.hero,
    badge: u.badge,
    desc: u.desc,
    stacks: owned,
    nextStack: owned + 1,
    maxStacks: u.maxStacks ?? 3,
  }));
}

/**
 * Apply an upgrade card (object or id) to `player`, recomputing all modifiers
 * and triggering immediate HP/Mana grants + crisp pixel burst FX.
 */
export function applyUpgradeToPlayer(player, upgradeOrId, ctx = {}) {
  if (!player) return null;
  const id = typeof upgradeOrId === 'string' ? upgradeOrId : upgradeOrId?.id;
  const def = UPGRADE_BY_ID[id];
  if (!def) return null;

  if (!Array.isArray(player.upgrades)) player.upgrades = [];
  const prevMaxHp = player.maxHp || 100;
  const prevMaxRes = player.maxResource || 100;

  let existing = player.upgrades.find(
    (e) => e && typeof e === 'object' && e.id === def.id
  );
  if (existing) {
    existing.stacks = Math.min(
      def.maxStacks ?? 3,
      Math.max(1, (existing.stacks || 1) + 1)
    );
  } else {
    existing = {
      id: def.id,
      name: def.name,
      category: def.category,
      rarity: def.rarity,
      badge: def.badge,
      desc: def.desc,
      stacks: 1,
    };
    player.upgrades.push(existing);
  }

  recomputePlayerMods(player);

  const hpGain = Math.max(0, player.maxHp - prevMaxHp);
  if (hpGain > 0) {
    player.hp = Math.min(player.maxHp, player.hp + hpGain);
  }
  const resGain = Math.max(0, player.maxResource - prevMaxRes);
  if (resGain > 0) {
    player.resource = Math.min(player.maxResource, player.resource + resGain);
  }

  if (Array.isArray(player.fxList)) {
    const fx = createFx(collectBurstMod, {
      x: 0,
      y: 0,
      palette: def.category === 'Elemental' ? PAL.arcane : PAL.holy,
      seed: nextSeed(),
    });
    player.fxList.push({ fx, ox: 0, oz: 0, oy: 0 });
  }

  ctx?.playSfx?.('powerup', { wx: player.wx });
  return existing;
}

/**
 * Grant XP to the player, triggering level-ups along the `100 + (level-1)*65 + 4*(level-1)^2` curve,
 * spawning `ui/level-up` and playing the `levelUp` sound effect.
 */
export function grantPlayerXp(player, amount, ctx = {}) {
  if (!player || !Number.isFinite(amount) || amount <= 0) {
    return { gained: 0, leveledUp: false, levelsGained: 0, level: player?.level || 1 };
  }

  if (!Number.isFinite(player.level) || player.level < 1) player.level = 1;
  if (!Number.isFinite(player.xp) || player.xp < 0) player.xp = 0;
  if (!Number.isFinite(player.xpToNext) || player.xpToNext <= 0) {
    player.xpToNext = xpRequiredForLevel(player.level);
  }

  const gained = Math.round(amount);
  const prevLevel = player.level;
  player.xp += gained;

  let levelsGained = 0;
  while (player.xp >= player.xpToNext) {
    player.xp -= player.xpToNext;
    player.level += 1;
    player.xpToNext = xpRequiredForLevel(player.level);
    levelsGained += 1;
  }

  if (levelsGained > 0) {
    recomputePlayerMods(player);
    player.hp = Math.min(player.maxHp, Math.round(player.hp + player.maxHp * 0.2));
    player.resource = Math.min(
      player.maxResource,
      Math.round(player.resource + player.maxResource * 0.35)
    );

    if (Array.isArray(player.fxList)) {
      const actor = buildFallbackActor(player);
      const pal =
        player.id === 'mage'
          ? PAL.arcane
          : player.id === 'ranger'
          ? ['#0e2418', '#1d4a34', '#2f7852', '#4aa873', '#84d89e', '#c6f7cf', '#ffffff']
          : PAL.holy;
      const lvlFx = createFx(levelUpMod, {
        x: 0,
        y: 0,
        actor,
        palette: pal,
        light: 0.38,
        text: levelsGained > 1 ? `LEVEL ${player.level}!` : 'LEVEL UP!',
        seed: nextSeed(),
      });
      player.fxList.push({ fx: lvlFx, ox: 0, oz: 0, oy: 0 });
    }

    ctx?.playSfx?.('levelUp', { wx: player.wx });
    ctx?.addShake?.(1.3, 0.14);
    for (let lvl = prevLevel + 1; lvl <= player.level; lvl++) {
      if ((lvl === 5 || lvl === 10) && !ownsMasteryTier(player, lvl)) {
        const choices = rollMasteryChoices(player.id, lvl);
        if (typeof ctx?.onMasteryDraft === 'function') {
          ctx.onMasteryDraft(lvl, choices);
        }
      }
    }
    ctx?.onLevelUpDraft?.(player.level, levelsGained);
  }

  return {
    gained,
    leveledUp: levelsGained > 0,
    levelsGained,
    level: player.level,
  };
}
