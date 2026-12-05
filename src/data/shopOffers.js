export const BLACKSMITH_OFFERS = {
  temper: {
    id: 'temper',
    key: 'temper',
    name: 'Temper Weapon',
    desc: '+12% All Damage per rank',
    baseCost: 50,
    stepCost: 45,
    maxRank: 10,
  },
  fortify: {
    id: 'fortify',
    key: 'fortify',
    name: 'Reinforce Armor',
    desc: '+20 Max HP & +4% Mitigation per rank',
    baseCost: 50,
    stepCost: 45,
    maxRank: 10,
  },
  celerity: {
    id: 'celerity',
    key: 'celerity',
    name: 'Swift Runes',
    desc: '-6% Skill Cooldowns per rank',
    baseCost: 50,
    stepCost: 45,
    maxRank: 10,
  },
};

export const ALCHEMIST_OFFERS = {
  hp_potion: {
    id: 'hp_potion',
    key: 'hp_potion',
    name: 'Crimson Vial (HP)',
    desc: '+1 Poção de HP (+65 HP no [Q])',
    cost: 40,
  },
  mp_potion: {
    id: 'mp_potion',
    key: 'mp_potion',
    name: 'Astral Elixir (MP/Focus)',
    desc: '+1 Elixir (+65 Recurso no [C])',
    cost: 40,
  },
  brew_hp_pack: {
    id: 'brew_hp_pack',
    key: 'brew_hp_pack',
    name: 'Destilar Poção (+1 HP)',
    desc: '1x Gel de Slime + 15g -> +1 Poção de HP',
    cost: 15,
    materialCost: {
      materialId: 'slime_gel',
      count: 1,
      name: 'Gel de Slime',
      shortName: 'Gel',
    },
  },
  brew_mp_pack: {
    id: 'brew_mp_pack',
    key: 'brew_mp_pack',
    name: 'Destilar Elixir (+1 MP)',
    desc: '1x Essência Gélida + 15g -> +1 Elixir',
    cost: 15,
    materialCost: {
      materialId: 'frost_essence',
      count: 1,
      name: 'Essência Gélida',
      shortName: 'Gelo',
    },
  },
  mystery_gear: {
    id: 'mystery_gear',
    key: 'mystery_gear',
    name: 'Mystery Relic Box',
    desc: 'Rolls a guaranteed Rare, Epic, or Legendary item',
    cost: 120,
  },
};
