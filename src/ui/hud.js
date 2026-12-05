import { confirmDialog, isConfirmDialogOpen } from './confirm-dialog.js';
import { focusDialog, releaseDialogFocus, cycleDialogFocus } from './dialog-focus.js';

const ORGANIC_MODEL_IDS = ['hd_tactics', 'snes_compact', 'tiny_sturdy'];
const VALID_VISUAL_STYLES = new Set(ORGANIC_MODEL_IDS);

const DEFAULT_MODEL_META = {
  hd_tactics: {
    id: 'hd_tactics',
    title: 'Modelo 1 · Orgânico HD',
    badge: 'Padrão',
    worldScale: 0.72,
    aspect: '56×56 · 1:1.68',
    summary: 'Proporção humana natural 32-bit com rosto expressivo e equipamento detalhado.',
  },
  snes_compact: {
    id: 'snes_compact',
    title: 'Modelo 2 · 16-bit Compacto',
    badge: '16-bit',
    worldScale: 0.82,
    aspect: '48×48 · 1:1.48',
    summary: 'Silhueta JRPG 16-bit equilibrada, contraste marcante e leitura imediata.',
  },
  tiny_sturdy: {
    id: 'tiny_sturdy',
    title: 'Modelo 3 · Robusto Tiny Swords',
    badge: 'Tiny Swords',
    worldScale: 0.78,
    aspect: '52×48 · 1:1.38',
    summary: 'Porte encorpado harmonizado com árvores, pontes e props do mapa.',
  },
};

const DEFAULT_CLASS_MODEL_DESCRIPTIONS = {
  knight: {
    hd_tactics: 'Armadura articulada, elmo emplumado e manto natural com proporção heroica clássica.',
    snes_compact: 'Cavaleiro 16-bit compacto com elmo de viseira e ombreiras marcantes.',
    tiny_sturdy: 'Guerreiro robusto com escudo largo e silhueta encorpada estilo Tiny Swords.',
  },
  paladin: {
    hd_tactics: 'Templário com placa dourada, capa rubra esvoaçante e rosto nítido de cruzado.',
    snes_compact: 'Paladino 16-bit com elmo alado, tabardo sagrado e ombreiras solares.',
    tiny_sturdy: 'Guardião robusto com armadura pesada, martelo/escudo largos e postura firme.',
  },
  mage: {
    hd_tactics: 'Arcanista com vestes em camadas, capuz detalhado, rosto e cajado sólido.',
    snes_compact: 'Mago 16-bit com capuz pontudo clássico e manto violeta contrastado.',
    tiny_sturdy: 'Feiticeiro compacto com ombros amplos, cajado grosso e cinto com grimório.',
  },
  ranger: {
    hd_tactics: 'Patrulheira ágil com capa de folhas, aljava visível, trança e arco recurvo.',
    snes_compact: 'Arqueira 16-bit com capuz esmeralda e silhueta leve estilo SNES.',
    tiny_sturdy: 'Caçadora robusta com botas altas, arco reforçado e porte equilibrado.',
  },
  necromancer: {
    hd_tactics: 'Ocultista com chifres de osso, manto sombrio esfarrapado e foice/cajado detalhado.',
    snes_compact: 'Necromante 16-bit com capuz caveira estilizado e aura sombria nítida.',
    tiny_sturdy: 'Ceifador robusto com ombreiras de crânio e manto largo estilo Tiny Swords.',
  },
  cleric: {
    hd_tactics: 'Clérigo orgânico com rosto humano nítido, cajado de carvalho+ouro e livro aberto.',
    snes_compact: 'Clérigo 16-bit clássico de manto marfim e estola azul com leitura instantânea.',
    tiny_sturdy: 'Oráculo robusto estilo Tiny Swords com livro sagrado e cajado firme.',
  },
};

function normalizeVisualStyleId(styleId) {
  const clean = typeof styleId === 'string' ? styleId.trim().toLowerCase() : '';
  return VALID_VISUAL_STYLES.has(clean) ? clean : 'hd_tactics';
}

const HERO_PORTRAITS = {
  knight: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" class="pixel-svg">
    <rect width="16" height="16" fill="#131622" />
    <rect x="6" y="1" width="4" height="2" fill="#c93b3b" />
    <rect x="5" y="3" width="6" height="1" fill="#e6b84c" />
    <rect x="4" y="4" width="8" height="6" fill="#9ea8ba" />
    <rect x="5" y="4" width="6" height="1" fill="#d7e0ee" />
    <rect x="5" y="6" width="6" height="2" fill="#181b26" />
    <rect x="6" y="6" width="1" height="1" fill="#f6d365" />
    <rect x="9" y="6" width="1" height="1" fill="#f6d365" />
    <rect x="5" y="9" width="6" height="1" fill="#6f7889" />
    <rect x="3" y="10" width="10" height="5" fill="#5e687a" />
    <rect x="4" y="10" width="8" height="2" fill="#8994a8" />
    <rect x="6" y="10" width="4" height="5" fill="#c99b3b" />
    <rect x="7" y="11" width="2" height="3" fill="#f3d27a" />
  </svg>`,
  mage: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" class="pixel-svg">
    <rect width="16" height="16" fill="#14091f" />
    <rect x="5" y="1" width="6" height="2" fill="#3e1b63" />
    <rect x="4" y="2" width="8" height="2" fill="#6a2e9e" />
    <rect x="5" y="2" width="5" height="1" fill="#9248cc" />
    <rect x="3" y="4" width="9" height="5" fill="#6a2e9e" />
    <rect x="3" y="4" width="1" height="5" fill="#3e1b63" />
    <rect x="11" y="4" width="1" height="5" fill="#3e1b63" />
    <rect x="5" y="4" width="6" height="3" fill="#0d0617" />
    <rect x="6" y="5" width="1" height="1" fill="#5ce1ff" />
    <rect x="9" y="5" width="1" height="1" fill="#d6fbff" />
    <rect x="5" y="7" width="6" height="2" fill="#e6ecf7" />
    <rect x="6" y="9" width="4" height="2" fill="#bac6dc" />
    <rect x="7" y="11" width="2" height="1" fill="#e6ecf7" />
    <rect x="3" y="9" width="3" height="6" fill="#6a2e9e" />
    <rect x="10" y="9" width="2" height="6" fill="#6a2e9e" />
    <rect x="4" y="12" width="8" height="3" fill="#3e1b63" />
    <rect x="4" y="11" width="8" height="1" fill="#7c5638" />
    <rect x="7" y="11" width="2" height="1" fill="#cfd8e6" />
    <rect x="13" y="5" width="1" height="10" fill="#5b3b24" />
    <rect x="14" y="4" width="1" height="4" fill="#3e2717" />
    <rect x="12" y="1" width="3" height="3" fill="#1e82d8" />
    <rect x="13" y="0" width="1" height="4" fill="#6be5ff" />
    <rect x="12" y="2" width="2" height="1" fill="#e0fbff" />
  </svg>`,
  ranger: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" class="pixel-svg">
    <rect width="16" height="16" fill="#0b1a14" />
    <rect x="12" y="1" width="1" height="6" fill="#7d5333" />
    <rect x="13" y="1" width="1" height="2" fill="#e8e2c8" />
    <rect x="11" y="2" width="1" height="2" fill="#5ce8a8" />
    <rect x="5" y="2" width="6" height="2" fill="#174d38" />
    <rect x="4" y="3" width="8" height="2" fill="#237352" />
    <rect x="5" y="2" width="5" height="1" fill="#37a374" />
    <rect x="3" y="4" width="9" height="5" fill="#1f6448" />
    <rect x="5" y="4" width="5" height="3" fill="#09110d" />
    <rect x="6" y="5" width="1" height="1" fill="#63f5b4" />
    <rect x="8" y="5" width="1" height="1" fill="#c7ffdf" />
    <rect x="4" y="7" width="7" height="2" fill="#2a3a31" />
    <rect x="3" y="9" width="10" height="6" fill="#194a36" />
    <rect x="4" y="9" width="8" height="2" fill="#29825c" />
    <rect x="6" y="10" width="4" height="5" fill="#4f3524" />
    <rect x="4" y="11" width="8" height="1" fill="#8b6239" />
    <rect x="7" y="11" width="2" height="1" fill="#e8c36b" />
    <rect x="2" y="5" width="1" height="6" fill="#a87644" />
    <rect x="1" y="4" width="1" height="2" fill="#c99558" />
    <rect x="1" y="10" width="1" height="2" fill="#c99558" />
  </svg>`,
  paladin: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" class="pixel-svg">
    <rect width="16" height="16" fill="#12101d" />
    <rect x="4" y="0" width="8" height="1" fill="#ffe885" />
    <rect x="3" y="1" width="2" height="2" fill="#f5b83b" />
    <rect x="11" y="1" width="2" height="2" fill="#f5b83b" />
    <rect x="5" y="2" width="6" height="1" fill="#f0c24b" />
    <rect x="4" y="3" width="8" height="6" fill="#dce4f2" />
    <rect x="5" y="3" width="6" height="1" fill="#ffffff" />
    <rect x="5" y="5" width="6" height="2" fill="#181926" />
    <rect x="6" y="5" width="1" height="1" fill="#8cf0ff" />
    <rect x="9" y="5" width="1" height="1" fill="#8cf0ff" />
    <rect x="2" y="9" width="3" height="6" fill="#9e2434" />
    <rect x="11" y="9" width="2" height="6" fill="#9e2434" />
    <rect x="4" y="9" width="8" height="6" fill="#aab5cc" />
    <rect x="7" y="9" width="2" height="6" fill="#ffd666" />
    <rect x="5" y="11" width="6" height="1" fill="#ffd666" />
    <rect x="13" y="4" width="2" height="11" fill="#7c5638" />
    <rect x="12" y="2" width="4" height="3" fill="#e6ecf7" />
    <rect x="13" y="3" width="2" height="1" fill="#7cf2ff" />
  </svg>`,
  necromancer: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" class="pixel-svg">
    <rect width="16" height="16" fill="#090612" />
    <rect x="3" y="0" width="2" height="3" fill="#d4d0c8" />
    <rect x="11" y="0" width="2" height="3" fill="#d4d0c8" />
    <rect x="5" y="1" width="6" height="2" fill="#3a2552" />
    <rect x="4" y="3" width="8" height="6" fill="#4a3560" />
    <rect x="5" y="2" width="6" height="2" fill="#d4d0c8" />
    <rect x="5" y="4" width="6" height="4" fill="#0d0818" />
    <rect x="6" y="5" width="1" height="1" fill="#6ae696" />
    <rect x="9" y="5" width="1" height="1" fill="#6ae696" />
    <rect x="6" y="7" width="4" height="1" fill="#b8b0c4" />
    <rect x="3" y="9" width="10" height="6" fill="#2b1942" />
    <rect x="5" y="9" width="6" height="5" fill="#4a3560" />
    <rect x="6" y="10" width="4" height="2" fill="#d4d0c8" />
    <rect x="7" y="11" width="2" height="1" fill="#090612" />
    <rect x="13" y="2" width="1" height="12" fill="#6d627d" />
    <rect x="10" y="1" width="4" height="2" fill="#6ae696" />
    <rect x="1" y="11" width="2" height="2" fill="#b678ff" />
  </svg>`,
  cleric: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" class="pixel-svg">
    <rect width="16" height="16" fill="#0f1222" />
    <rect x="4" y="0" width="8" height="1" fill="#fff2b8" />
    <rect x="3" y="1" width="2" height="2" fill="#ffe07d" />
    <rect x="11" y="1" width="2" height="2" fill="#ffe07d" />
    <rect x="5" y="1" width="6" height="3" fill="#e6b84c" />
    <rect x="6" y="2" width="4" height="2" fill="#fff5e0" />
    <rect x="5" y="4" width="6" height="4" fill="#d9c6b0" />
    <rect x="6" y="5" width="1" height="1" fill="#63e2ff" />
    <rect x="9" y="5" width="1" height="1" fill="#63e2ff" />
    <rect x="3" y="8" width="10" height="7" fill="#f2ead8" />
    <rect x="5" y="8" width="2" height="7" fill="#2b75c9" />
    <rect x="9" y="8" width="2" height="7" fill="#2b75c9" />
    <rect x="7" y="9" width="2" height="6" fill="#e6b84c" />
    <rect x="13" y="4" width="2" height="8" fill="#63e2ff" />
    <rect x="14" y="3" width="1" height="10" fill="#ffe07d" />
    <rect x="1" y="10" width="2" height="3" fill="#ffe07d" />
  </svg>`,
};

const NPC_PORTRAITS = {
  blacksmith: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" class="pixel-svg">
    <rect width="16" height="16" fill="#1b110d" />
    <rect x="4" y="2" width="8" height="2" fill="#4a372d" />
    <rect x="5" y="4" width="6" height="4" fill="#d99b72" />
    <rect x="6" y="5" width="1" height="1" fill="#1b1210" />
    <rect x="9" y="5" width="1" height="1" fill="#1b1210" />
    <rect x="4" y="7" width="8" height="3" fill="#c95b2b" />
    <rect x="5" y="8" width="6" height="2" fill="#e67e3e" />
    <rect x="3" y="10" width="10" height="5" fill="#4d3122" />
    <rect x="5" y="10" width="6" height="5" fill="#704a32" />
    <rect x="12" y="7" width="2" height="6" fill="#73513a" />
    <rect x="11" y="5" width="4" height="2" fill="#aeb8c7" />
    <rect x="12" y="5" width="2" height="1" fill="#eef4ff" />
  </svg>`,
  alchemist: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" class="pixel-svg">
    <rect width="16" height="16" fill="#0d171c" />
    <rect x="5" y="1" width="6" height="2" fill="#1f615c" />
    <rect x="4" y="3" width="8" height="5" fill="#2c827b" />
    <rect x="5" y="4" width="6" height="3" fill="#0c1518" />
    <rect x="6" y="5" width="1" height="1" fill="#6bf5e6" />
    <rect x="9" y="5" width="1" height="1" fill="#6bf5e6" />
    <rect x="4" y="8" width="8" height="7" fill="#1e5954" />
    <rect x="6" y="9" width="4" height="6" fill="#7c4dff" />
    <rect x="12" y="8" width="2" height="1" fill="#d8c39b" />
    <rect x="11" y="9" width="4" height="4" fill="#32e6cf" />
    <rect x="12" y="10" width="2" height="2" fill="#bafff6" />
  </svg>`,
  commander: `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" class="pixel-svg">
    <rect width="16" height="16" fill="#16141f" />
    <rect x="5" y="1" width="6" height="2" fill="#e5b84b" />
    <rect x="4" y="3" width="8" height="6" fill="#9ea8bc" />
    <rect x="5" y="3" width="6" height="1" fill="#e4ecf8" />
    <rect x="5" y="5" width="6" height="2" fill="#161924" />
    <rect x="6" y="5" width="1" height="1" fill="#ffd96b" />
    <rect x="9" y="5" width="1" height="1" fill="#ffd96b" />
    <rect x="3" y="9" width="10" height="6" fill="#7d2230" />
    <rect x="4" y="9" width="8" height="2" fill="#c99a3b" />
    <rect x="6" y="11" width="4" height="4" fill="#636d80" />
    <rect x="7" y="12" width="2" height="2" fill="#f7da7c" />
  </svg>`,
};

const DEFAULT_HEROES = {
  knight: {
    id: 'knight',
    name: 'Knight',
    resourceLabel: 'STAMINA',
    defenseLabel: 'SHIELD GUARD',
    maxHp: 140,
    maxResource: 100,
    fantasy: 'Ironclad frontline duelist who cleaves through swarms, parries lethal blows, and shatters stone.',
    stats: [
      { label: 'HP', value: '140' },
      { label: 'STAMINA', value: '100' },
      { label: 'ARMOR', value: 'Heavy' },
      { label: 'RANGE', value: 'Melee' },
    ],
    attack: {
      id: 'attack',
      key: '1',
      name: 'Sword Slash',
      desc: 'Crisp broadsword arc with knockback',
      cost: 0,
    },
    defense: {
      id: 'defend',
      key: '2',
      name: 'Aegis Guard',
      fullName: 'Aegis Guard / Parry',
      desc: 'Blocks frontal damage; timed block parries',
      cost: 0,
    },
    skills: [
      {
        id: 'blade-combo',
        key: '3',
        name: 'Blade Combo',
        desc: 'Rapid 3-hit flurry finishing in a heavy cleave',
        cost: 20,
      },
      {
        id: 'dash-strike',
        key: '4',
        name: 'Dash Strike',
        desc: 'Lunges forward through foes with a piercing thrust',
        cost: 25,
      },
      {
        id: 'ground-pound',
        key: '5',
        name: 'Ground Pound',
        desc: 'Seismic slam that damages and stuns nearby monsters',
        cost: 35,
      },
    ],
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    resourceLabel: 'MANA',
    defenseLabel: 'ARCANE WARD',
    maxHp: 100,
    maxResource: 120,
    fantasy: 'Purple-cloaked Warlock wielding a crystal staff, weaving scorching fire, freezing novas, and sky lightning.',
    stats: [
      { label: 'HP', value: '100' },
      { label: 'MANA', value: '120' },
      { label: 'ARMOR', value: 'Light' },
      { label: 'RANGE', value: 'Ranged' },
    ],
    attack: {
      id: 'attack',
      key: '1',
      name: 'Arcane Bolt',
      desc: 'Fast bolt of pure mana along your facing',
      cost: 0,
    },
    defense: {
      id: 'defend',
      key: '2',
      name: 'Arcane Ward',
      fullName: 'Arcane Ward / Blink',
      desc: 'Projects a mana barrier and phases clear',
      cost: 10,
    },
    skills: [
      {
        id: 'fireball',
        key: '3',
        name: 'Fireball',
        desc: 'Explosive orb that ignites foes with BURNING',
        cost: 25,
      },
      {
        id: 'frost-nova',
        key: '4',
        name: 'Frost Nova',
        desc: 'Cryo ring around you that applies FROZEN',
        cost: 30,
      },
      {
        id: 'lightning-call',
        key: '5',
        name: 'Lightning Call',
        desc: 'Summons thunderbolts that burst and STUN targets',
        cost: 40,
      },
    ],
  },
  ranger: {
    id: 'ranger',
    name: 'Ranger',
    subtitle: 'Shadow Stalker',
    resourceLabel: 'FOCUS',
    defenseLabel: 'SHADOW EVASION',
    maxHp: 115,
    maxResource: 110,
    fantasy: 'Emerald-cloaked Shadow Stalker wielding dual daggers and a recurve bow, chaining bleeds, arrow volleys, and starfall.',
    stats: [
      { label: 'HP', value: '115' },
      { label: 'FOCUS', value: '110' },
      { label: 'ARMOR', value: 'Medium' },
      { label: 'RANGE', value: 'Hybrid' },
    ],
    attack: {
      id: 'attack',
      key: '1',
      name: 'Quick Shot',
      desc: 'Fast bow shot that restores +6 Focus on hit',
      cost: 0,
    },
    defense: {
      id: 'defend',
      key: '2',
      name: 'Shadow Evasion',
      fullName: 'Shadow Evasion',
      desc: '65% damage mitigation guard or shadow dash while moving',
      cost: 12,
    },
    skills: [
      {
        id: 'dagger-flurry',
        key: '3',
        name: 'Dagger Flurry',
        desc: 'Twin-blade combo slashes that inflict BLEEDING',
        cost: 22,
      },
      {
        id: 'arrow-volley',
        key: '4',
        name: 'Arrow Volley',
        desc: '3-arrow fan volley followed by a swift claw swipe',
        cost: 28,
      },
      {
        id: 'starfall-barrage',
        key: '5',
        name: 'Starfall Barrage',
        desc: 'Rains celestial arrows onto foes across a target zone',
        cost: 42,
      },
    ],
  },
  paladin: {
    id: 'paladin',
    name: 'Paladin',
    subtitle: 'Celestial Templar',
    resourceLabel: 'FAITH',
    defenseLabel: 'SACRED AEGIS',
    maxHp: 145,
    maxResource: 120,
    fantasy: 'Crusader of Dawn swapping 2H Celestial Hammer & Sword+Shield [X]; deals +35% Undead Bane damage.',
    stats: [
      { label: 'HP', value: '145' },
      { label: 'FAITH', value: '120' },
      { label: 'ARMOR', value: 'Heavy' },
      { label: 'BANE', value: '+35% Undead' },
    ],
    attack: {
      id: 'attack',
      key: '1',
      name: 'Divine Strike',
      desc: '2H Hammer smash or Sunblade slash (+8 Faith; [X] swap stance)',
      cost: 0,
    },
    defense: {
      id: 'defend',
      key: '2',
      name: 'Sacred Aegis',
      fullName: 'Sacred Aegis',
      desc: '80% Gold-Cross barrier; timed parry heals +12 HP & smites',
      cost: 12,
    },
    skills: [
      {
        id: 'blessed-hammers',
        key: '3',
        name: 'Blessed Hammers',
        desc: 'Launches 3 spiraling celestial hammers orbiting outward',
        cost: 24,
      },
      {
        id: 'consecration',
        key: '4',
        name: 'Consecration',
        desc: 'Sanctifies ground zone pulsing Holy dmg & +6 HP/s heal',
        cost: 30,
      },
      {
        id: 'heavens-wrath',
        key: '5',
        name: "Heaven's Wrath",
        desc: 'Calls blinding sky judgment down (1.6x vs Undead)',
        cost: 40,
      },
    ],
  },
  necromancer: {
    id: 'necromancer',
    name: 'Necromancer',
    subtitle: 'Blightcaster',
    resourceLabel: 'SOUL',
    defenseLabel: 'SOUL WARD',
    defaultStance: 'scythe',
    maxHp: 108,
    maxResource: 120,
    fantasy:
      'Blightcaster & Soul Reaper who stacks Curse + Blight DoTs with Skull Bolts & Plague Miasma, then detonates souls.',
    stats: [
      { label: 'HP', value: '108' },
      { label: 'SOUL', value: '120' },
      { label: 'ARMOR', value: 'Shroud' },
      { label: 'STYLE', value: 'DoT / Curse' },
    ],
    attack: {
      id: 'attack',
      key: '1',
      name: 'Skull Bolt',
      desc: 'Spectral skull curse-ray (+6 SOUL, applies Blight DoT & Curse)',
      cost: 0,
    },
    defense: {
      id: 'defend',
      key: '2',
      name: 'Soul Ward',
      fullName: 'Soul Ward / Wraith Step',
      desc: 'Hold 65% spectral ward (curses melee); tap while moving for Wraith Step (12 SOUL)',
      cost: 0,
    },
    skills: [
      {
        id: 'hex-sigil',
        key: '3',
        name: 'Hex Sigil',
        desc: 'Cursed rune AoE amplifying DoTs +35%, slowing foes 30%, spreading Contagion on kill',
        cooldown: 4.8,
        cost: 22,
      },
      {
        id: 'plague-miasma',
        key: '4',
        name: 'Plague Miasma',
        desc: 'Open necrotic ground pool + grasping hands dealing Poison & Blight DoTs + slow',
        cooldown: 6.4,
        cost: 30,
      },
      {
        id: 'soul-harvest',
        key: '5',
        name: 'Soul Harvest',
        desc: '360° scythe reap consuming DoT/Curse stacks for burst dmg + HP/SOUL drain',
        cooldown: 8.6,
        cost: 38,
      },
    ],
  },
  cleric: {
    id: 'cleric',
    name: 'Cleric',
    subtitle: 'Luminary Oracle',
    resourceLabel: 'GRACE',
    defenseLabel: 'SERAPHIC WARD',
    defaultStance: 'holy_bow',
    maxHp: 122,
    maxResource: 130,
    fantasy:
      'Radiant Sanctifier who channels a piercing Hard-Light Bow across enemy lines, heals inside Sanctuary Well, and smites Undead (+35%).',
    stats: [
      { label: 'HP', value: '122' },
      { label: 'GRACE', value: '130' },
      { label: 'ARMOR', value: 'Vestments' },
      { label: 'BANE', value: '+35% Undead' },
    ],
    attack: {
      id: 'attack',
      key: '1',
      name: 'Radiant Bolt',
      desc: 'Holy star projectile (+6 GRACE, stacks Searing light marks)',
      cost: 0,
    },
    defense: {
      id: 'defend',
      key: '2',
      name: 'Seraphic Ward',
      fullName: 'Seraphic Ward / Angelic Glide',
      desc: 'Hold 75% Holy barrier & reflect; tap while moving for Angelic Glide +10 HP (12 GRACE)',
      cost: 0,
    },
    skills: [
      {
        id: 'solar-piercer',
        key: '3',
        name: 'Solar Piercer',
        desc: 'Conjure Hard-Light Bow piercing ALL lined-up foes (240px, +35% Undead)',
        cooldown: 4.4,
        cost: 24,
      },
      {
        id: 'sanctuary-well',
        key: '4',
        name: 'Sanctuary Well',
        desc: '5s consecrated sanctuary healing +8 HP/s while burning enemies in AoE',
        cooldown: 7.2,
        cost: 32,
      },
      {
        id: 'judgement-of-dawn',
        key: '5',
        name: 'Judgement of Dawn',
        desc: 'Call down solar pillar (1.6x Undead) staggering foes and restoring +18 HP',
        cooldown: 9.0,
        cost: 42,
      },
    ],
  },
};

const SLOT_KEYS = ['1', '2', '3', '4', '5'];

const DEFAULT_MOUSE_BINDS = {
  left: '1',
  right: '2',
  middle: '3',
  back: '4',
  forward: '5',
};

const MOUSE_BUTTON_ROWS = [
  { key: 'left', badge: 'LMB', label: 'Left Click', hint: 'Primary mouse button' },
  { key: 'right', badge: 'RMB', label: 'Right Click', hint: 'Secondary mouse button' },
  { key: 'middle', badge: 'MMB', label: 'Middle Click', hint: 'Scroll wheel click' },
  { key: 'back', badge: 'M4', label: 'Side Back', hint: 'Thumb back button' },
  { key: 'forward', badge: 'M5', label: 'Side Forward', hint: 'Thumb forward button' },
];

const VALID_BIND_VALUES = new Set(['1', '2', '3', '4', '5', 'none']);

const FALLBACK_GAMEPAD_BINDS = {
  attack: 7,
  defend: 6,
  skill3: 5,
  skill4: 4,
  skill5: 3,
  interact: 0,
  toggleStance: 12,
  potionHp: 14,
  potionMp: 15,
  toggleSprint: 13,
  toggleInventory: 8,
  toggleMap: 9,
};

const FALLBACK_GAMEPAD_BUTTON_LABELS = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'View',
  'Menu',
  'L3',
  'R3',
  'D-Pad ↑',
  'D-Pad ↓',
  'D-Pad ←',
  'D-Pad →',
];

const XBOX_CHIP_LABELS = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'View',
  'Menu',
  'L3',
  'R3',
  'D↑',
  'D↓',
  'D←',
  'D→',
];

const XBOX_ACTION_ROWS = [
  { key: 'attack', label: 'Ataque [1]', sub: 'Golpe / projétil primário' },
  { key: 'defend', label: 'Defesa / Aparar [2]', sub: 'Guarda ou esquiva tática' },
  { key: 'skill3', label: 'Habilidade [3]', sub: 'Slot de habilidade 3' },
  { key: 'skill4', label: 'Habilidade [4]', sub: 'Slot de habilidade 4' },
  { key: 'skill5', label: 'Habilidade [5]', sub: 'Ultimate / Slot 5' },
  { key: 'interact', label: 'Interagir (A)', sub: 'NPCs, portais e baú' },
  { key: 'toggleStance', label: 'Trocar Arma / Postura', sub: 'Alternar postura [X]' },
  { key: 'potionHp', label: 'Poção de HP', sub: 'Cura instantânea [Q]' },
  { key: 'potionMp', label: 'Elixir', sub: 'Restaurar recurso [C]' },
  { key: 'toggleSprint', label: 'Sprint', sub: 'Corrida fora de combate [V]' },
  { key: 'toggleInventory', label: 'Inventário', sub: 'Equipamentos e mochila [I]' },
  { key: 'toggleMap', label: 'Mapa', sub: 'Mapa-múndi e viagem rápida [M]' },
];

const XBOX_ACTION_KEY_SET = new Set(XBOX_ACTION_ROWS.map((r) => r.key));

const FALLBACK_FARM_MATERIALS = {
  slime_gel: { id: 'slime_gel', name: 'Slime Gel', shortName: 'Gel', color: '#6be88c' },
  bone_shard: { id: 'bone_shard', name: 'Bone Shard', shortName: 'Osso', color: '#dfd6c5' },
  frost_essence: { id: 'frost_essence', name: 'Frost Essence', shortName: 'Gelo', color: '#7be3ff' },
  ember_dust: { id: 'ember_dust', name: 'Ember Dust', shortName: 'Brasa', color: '#ff9654' },
};

const COMPASS_ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];

function computeQuestCompassArrow(px, pz, gx, gz) {
  if (!Number.isFinite(px) || !Number.isFinite(pz) || !Number.isFinite(gx) || !Number.isFinite(gz)) {
    return null;
  }
  const dx = gx - px;
  const dz = gz - pz;
  const dist = Math.hypot(dx, dz);
  if (dist <= 55) {
    return { arrow: '✦', dist };
  }
  const deg = ((Math.atan2(dz, dx) * 180) / Math.PI + 360) % 360;
  const idx = Math.round(deg / 45) % 8;
  return { arrow: COMPASS_ARROWS[idx] || '→', dist };
}

function resolveFarmMaterialsList(inventoryMod) {
  const src = inventoryMod?.FARM_MATERIALS;
  if (Array.isArray(src) && src.length > 0) {
    return src.map((m) => ({
      id: String(m.id),
      name: String(m.name || m.id),
      shortName: String(m.shortName || m.name || m.id),
      color: String(m.color || '#a9d8ff'),
      biomeHint: m.biomeHint ? String(m.biomeHint) : '',
    }));
  }
  if (src && typeof src === 'object') {
    const entries = Object.entries(src).map(([k, m]) => ({
      id: String(m?.id || k),
      name: String(m?.name || k),
      shortName: String(m?.shortName || m?.name || k),
      color: String(m?.color || '#a9d8ff'),
      biomeHint: m?.biomeHint ? String(m.biomeHint) : '',
    }));
    if (entries.length > 0) return entries;
  }
  return Object.values(FALLBACK_FARM_MATERIALS);
}

function extractOfferMaterialCosts(offer) {
  const list = [];
  if (!offer || typeof offer !== 'object') return list;
  const push = (id, amount) => {
    const qty = Math.max(0, Math.round(Number(amount) || 0));
    if (id && qty > 0) {
      list.push({ materialId: String(id), amount: qty });
    }
  };
  const mc = offer.materialCost ?? offer.materialsCost ?? offer.materials;
  if (Array.isArray(mc)) {
    for (const entry of mc) {
      if (entry && typeof entry === 'object') {
        push(entry.materialId ?? entry.id, entry.amount ?? entry.qty ?? entry.count);
      }
    }
  } else if (mc && typeof mc === 'object') {
    if (mc.materialId || mc.id) {
      push(mc.materialId ?? mc.id, mc.amount ?? mc.qty ?? mc.count);
    } else {
      for (const [k, v] of Object.entries(mc)) {
        push(k, v);
      }
    }
  }
  if (offer.materialId && (offer.materialAmount ?? offer.materialQty ?? offer.materialCount)) {
    push(offer.materialId, offer.materialAmount ?? offer.materialQty ?? offer.materialCount);
  }
  return list;
}

function checkOfferMaterialsAffordable(costs, heldMap) {
  if (!Array.isArray(costs) || costs.length === 0) return true;
  const held = heldMap && typeof heldMap === 'object' ? heldMap : {};
  for (const c of costs) {
    if (Math.max(0, Math.round(Number(held[c.materialId]) || 0)) < c.amount) {
      return false;
    }
  }
  return true;
}

function renderMaterialsPillsHtml(materialsHeld, materialsList, labelPrefix = '') {
  const held = materialsHeld && typeof materialsHeld === 'object' ? materialsHeld : {};
  const pills = materialsList
    .map((mat) => {
      const count = Math.max(0, Math.round(Number(held[mat.id]) || 0));
      const tip = mat.biomeHint ? `${mat.name} — ${mat.biomeHint}` : mat.name;
      return `<span class="material-pill" title="${escapeHtml(tip)}"><span class="material-dot" style="background:${escapeHtml(mat.color)}"></span><span>${escapeHtml(mat.shortName || mat.name)}</span><strong>x${count}</strong></span>`;
    })
    .join('');
  return `${labelPrefix ? `<span class="inv-materials-label">${escapeHtml(labelPrefix)}</span>` : ''}${pills}`;
}

function formatOfferMaterialCostHtml(costs, heldMap, materialsList) {
  if (!Array.isArray(costs) || costs.length === 0) return '';
  const held = heldMap && typeof heldMap === 'object' ? heldMap : {};
  const byId = new Map(materialsList.map((m) => [m.id, m]));
  return costs
    .map((c) => {
      const meta = byId.get(c.materialId) || FALLBACK_FARM_MATERIALS[c.materialId] || { name: c.materialId, shortName: c.materialId };
      const owned = Math.max(0, Math.round(Number(held[c.materialId]) || 0));
      const cls = owned >= c.amount ? 'npc-mat-req is-ready' : 'npc-mat-req is-missing';
      return `<span class="${cls}">+ ${c.amount} ${escapeHtml(meta.shortName || meta.name)} (${owned})</span>`;
    })
    .join(' ');
}

function normalizeMouseBinds(raw) {
  const next = { ...DEFAULT_MOUSE_BINDS };
  if (raw && typeof raw === 'object') {
    for (const { key } of MOUSE_BUTTON_ROWS) {
      if (raw[key] != null) {
        const val = String(raw[key]).trim().toLowerCase();
        if (VALID_BIND_VALUES.has(val)) {
          next[key] = val;
        }
      }
    }
  }
  return next;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function formatHpInt(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return num < 1 ? 1 : Math.round(num);
}

function formatDuration(seconds, dashOnZero = false) {
  const num = Number(seconds);
  if (!Number.isFinite(num) || num < 0 || (dashOnZero && num <= 0)) {
    return dashOnZero ? '--:--' : '00:00';
  }
  const total = Math.floor(num);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function shortResourceTag(resourceLabel) {
  const upper = String(resourceLabel || 'STM').toUpperCase();
  if (upper.includes('MANA')) return 'MP';
  if (upper.includes('STAM')) return 'STM';
  if (upper.includes('FOC')) return 'FOC';
  if (upper.includes('FAITH')) return 'FTH';
  if (upper.includes('SOUL')) return 'SOL';
  if (upper.includes('GRACE')) return 'GRC';
  return upper.slice(0, 3);
}

function normalizeStatsList(raw, fallback) {
  if (Array.isArray(raw?.stats) && raw.stats.length > 0) {
    return raw.stats.slice(0, 4).map((s) => ({
      label: String(s.label ?? s.k ?? ''),
      value: String(s.value ?? s.v ?? ''),
    }));
  }
  if (raw?.stats && typeof raw.stats === 'object') {
    const entries = Object.entries(raw.stats).slice(0, 4);
    if (entries.length > 0) {
      return entries.map(([k, v]) => ({
        label: k.toUpperCase(),
        value: String(v),
      }));
    }
  }
  const next = fallback.stats.map((item) => ({ ...item }));
  if (raw?.maxHp != null) next[0] = { label: 'HP', value: String(raw.maxHp) };
  if (raw?.maxResource != null) {
    next[1] = {
      label: String(raw.resourceLabel || fallback.resourceLabel).toUpperCase(),
      value: String(raw.maxResource),
    };
  }
  return next;
}

function structuredCloneSafe(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function normalizeHeroMeta(raw, fallbackId = 'knight') {
  if (!raw || typeof raw !== 'object') {
    return structuredCloneSafe(DEFAULT_HEROES[fallbackId] || DEFAULT_HEROES.knight);
  }
  const id = String(raw.id || raw.heroId || fallbackId).toLowerCase();
  const base = DEFAULT_HEROES[id] || DEFAULT_HEROES[fallbackId] || DEFAULT_HEROES.knight;

  const resourceLabel = String(
    raw.resourceLabel || raw.resourceName || raw.resourceType || base.resourceLabel
  ).toUpperCase();

  let attack = { ...base.attack };
  if (typeof raw.attack === 'string') {
    attack.name = raw.attack;
  } else if (raw.attack && typeof raw.attack === 'object') {
    attack = { ...attack, ...raw.attack };
  }

  let defense = { ...base.defense };
  if (typeof raw.defense === 'string') {
    defense.name = raw.defense;
    defense.fullName = raw.defense;
  } else if (raw.defense && typeof raw.defense === 'object') {
    defense = { ...defense, ...raw.defense };
    if (!raw.defense.fullName && raw.defense.name) {
      defense.fullName = raw.defense.name;
    }
  }

  let skills = base.skills.map((s) => ({ ...s }));
  if (Array.isArray(raw.skills) && raw.skills.length > 0) {
    const byKey = new Map();
    for (const s of raw.skills) {
      if (s && s.key != null) byKey.set(String(s.key).toUpperCase(), s);
    }
    if (!raw.attack && raw.skills.length === 5) {
      attack = { ...attack, ...(byKey.get('1') || raw.skills[0]), key: '1' };
    }
    if (!raw.defense && raw.skills.length === 5) {
      const defRaw = byKey.get('2') || raw.skills[1];
      defense = { ...defense, ...defRaw, fullName: defRaw?.fullName || defRaw?.name || defense.fullName, key: '2' };
    }
    const specialSlots = raw.skills.filter((s) => {
      const k = String(s?.key ?? '');
      return k === '3' || k === '4' || k === '5';
    });
    const sourceThree =
      raw.skills.length === 5
        ? [byKey.get('3') || raw.skills[2], byKey.get('4') || raw.skills[3], byKey.get('5') || raw.skills[4]]
        : specialSlots.length >= 3
          ? specialSlots.slice(0, 3)
          : raw.skills.slice(0, 3);
    skills = [0, 1, 2].map((idx) => ({
      ...base.skills[idx],
      ...(sourceThree[idx] || {}),
      key: String(idx + 3),
    }));
  }
  attack.key = String(attack.key || '1');
  defense.key = String(defense.key || '2');

  return {
    id,
    name: raw.name || raw.heroName || base.name,
    subtitle:
      raw.subtitle ??
      base.subtitle ??
      (id === 'mage'
        ? 'Warlock'
        : id === 'ranger'
          ? 'Shadow Stalker'
          : id === 'paladin'
            ? 'Celestial Templar'
            : id === 'necromancer'
              ? 'Blightcaster'
              : id === 'cleric'
                ? 'Luminary Oracle'
                : ''),
    resourceLabel,
    defenseLabel:
      raw.defenseLabel ||
      base.defenseLabel ||
      (resourceLabel === 'MANA'
        ? 'ARCANE WARD'
        : resourceLabel === 'FOCUS'
          ? 'SHADOW EVASION'
          : resourceLabel === 'FAITH'
            ? 'SACRED AEGIS'
            : resourceLabel === 'SOUL'
              ? 'SOUL WARD'
              : resourceLabel === 'GRACE'
                ? 'SERAPHIC WARD'
                : 'SHIELD GUARD'),
    maxHp: Number(raw.maxHp ?? raw.hp ?? base.maxHp),
    maxResource: Number(raw.maxResource ?? raw.resource ?? base.maxResource),
    fantasy: raw.fantasy || raw.description || raw.desc || base.fantasy || raw.subtitle || '',
    stats: normalizeStatsList(raw, { ...base, resourceLabel }),
    attack,
    defense,
    skills,
  };
}

function normalizeHeroesCollection(heroesMeta) {
  const fallbackIds = ['knight', 'mage', 'ranger', 'paladin', 'necromancer', 'cleric'];
  if (!heroesMeta) {
    return fallbackIds.map((id) => normalizeHeroMeta(DEFAULT_HEROES[id], id));
  }
  if (Array.isArray(heroesMeta)) {
    return heroesMeta.map((item, idx) =>
      normalizeHeroMeta(item, fallbackIds[idx] || 'knight')
    );
  }
  if (typeof heroesMeta === 'object') {
    const list = Object.entries(heroesMeta).map(([key, val]) =>
      normalizeHeroMeta({ id: key, ...(val || {}) }, key)
    );
    if (list.length > 0) return list;
  }
  return fallbackIds.map((id) => normalizeHeroMeta(DEFAULT_HEROES[id], id));
}

function buildFiveSlots(heroMeta) {
  const atk = heroMeta.attack || DEFAULT_HEROES.knight.attack;
  const def = heroMeta.defense || DEFAULT_HEROES.knight.defense;
  const skl = heroMeta.skills || DEFAULT_HEROES.knight.skills;
  return [
    { id: atk.id || 'attack', key: String(atk.key || '1'), name: atk.name, desc: atk.desc || atk.name, cost: Number(atk.cost) || 0 },
    { id: def.id || 'defend', key: String(def.key || '2'), name: def.name, desc: def.fullName || def.desc || def.name, cost: Number(def.cost) || 0 },
    { id: skl[0]?.id || 'skill-1', key: String(skl[0]?.key || '3'), name: skl[0]?.name || 'Skill 1', desc: skl[0]?.desc || '', cost: Number(skl[0]?.cost) || 0 },
    { id: skl[1]?.id || 'skill-2', key: String(skl[1]?.key || '4'), name: skl[1]?.name || 'Skill 2', desc: skl[1]?.desc || '', cost: Number(skl[1]?.cost) || 0 },
    { id: skl[2]?.id || 'skill-3', key: String(skl[2]?.key || '5'), name: skl[2]?.name || 'Skill 3', desc: skl[2]?.desc || '', cost: Number(skl[2]?.cost) || 0 },
  ];
}

function renderHeroCardMarkup(hero, isSelected) {
  const portrait = HERO_PORTRAITS[hero.id] || HERO_PORTRAITS.knight;
  const tagClass =
    hero.resourceLabel === 'MANA'
      ? 'tag-mana'
      : hero.resourceLabel === 'FOCUS'
        ? 'tag-focus'
        : hero.resourceLabel === 'FAITH'
          ? 'tag-faith'
          : hero.resourceLabel === 'SOUL'
            ? 'tag-soul'
            : hero.resourceLabel === 'GRACE'
              ? 'tag-grace'
              : 'tag-stamina';
  const subLabel =
    hero.subtitle ||
    (hero.id === 'mage'
      ? 'Warlock'
      : hero.id === 'ranger'
        ? 'Shadow Stalker'
        : hero.id === 'paladin'
          ? 'Celestial Templar'
          : hero.id === 'necromancer'
            ? 'Blightcaster'
            : hero.id === 'cleric'
              ? 'Luminary Oracle'
              : '');
  const subClass =
    hero.id === 'ranger'
      ? ' sub-ranger'
      : hero.id === 'paladin'
        ? ' sub-paladin'
        : hero.id === 'necromancer'
          ? ' sub-necromancer'
          : hero.id === 'cleric'
            ? ' sub-cleric'
            : '';
  const subHtml = subLabel
    ? ` <span class="hero-card-sub${subClass}">${escapeHtml(subLabel)}</span>`
    : '';
  const cardClass = `hero-card hero-card-${escapeHtml(hero.id)}${isSelected ? ' is-selected' : ''}`;
  const statsHtml = hero.stats
    .map(
      (s) =>
        `<div class="mini-stat"><span class="mini-k">${escapeHtml(s.label)}</span><strong class="mini-v">${escapeHtml(s.value)}</strong></div>`
    )
    .join('');

  const skillsHtml = hero.skills
    .map(
      (s) =>
        `<div class="skill-row" title="${escapeHtml(s.desc)}">
          <span class="kit-key">${escapeHtml(s.key)}</span>
          <span class="skill-row-name">${escapeHtml(s.name)}</span>
          <span class="skill-row-desc">${escapeHtml(s.desc)}</span>
        </div>`
    )
    .join('');

  return `
    <article
      class="${cardClass}"
      data-hero-id="${escapeHtml(hero.id)}"
      role="option"
      tabindex="0"
      aria-selected="${isSelected ? 'true' : 'false'}"
    >
      <div class="hero-card-top">
        <div class="hero-card-portrait" aria-hidden="true">${portrait}</div>
        <div class="hero-card-heading">
          <div class="hero-card-title-row">
            <h2 class="hero-card-name">${escapeHtml(hero.name)}${subHtml}</h2>
            <span class="hero-card-tag ${tagClass}">${escapeHtml(hero.resourceLabel)}</span>
          </div>
          <p class="hero-card-fantasy" title="${escapeHtml(hero.fantasy)}">${escapeHtml(hero.fantasy)}</p>
        </div>
      </div>

      <div class="hero-card-stats">${statsHtml}</div>

      <div class="hero-card-kit">
        <div class="kit-summary-row" title="${escapeHtml(hero.attack.desc)}">
          <span class="kit-key">${escapeHtml(hero.attack.key || '1')}</span>
          <div class="kit-info">
            <span class="kit-label">Attack · ${escapeHtml(hero.attack.name)}</span>
            <span class="kit-desc">${escapeHtml(hero.attack.desc)}</span>
          </div>
        </div>
        <div class="kit-summary-row" title="${escapeHtml(hero.defense.desc)}">
          <span class="kit-key">${escapeHtml(hero.defense.key || '2')}</span>
          <div class="kit-info">
            <span class="kit-label">Defense · ${escapeHtml(hero.defense.fullName || hero.defense.name)}</span>
            <span class="kit-desc">${escapeHtml(hero.defense.desc)}</span>
          </div>
        </div>
      </div>

      <div class="hero-card-skills">${skillsHtml}</div>
    </article>
  `;
}

function resolveModelListAndDescriptions(heroId, organicMod, heroesMod) {
  const hId = String(heroId || 'knight').toLowerCase();
  const ids = Array.isArray(organicMod?.ORGANIC_MODEL_IDS) && organicMod.ORGANIC_MODEL_IDS.length > 0
    ? organicMod.ORGANIC_MODEL_IDS
    : ORGANIC_MODEL_IDS;
  const metaSrc = organicMod?.ORGANIC_MODEL_META;
  const heroModelLabels = new Map();
  if (Array.isArray(heroesMod?.HERO_VISUAL_MODELS)) {
    for (const item of heroesMod.HERO_VISUAL_MODELS) {
      if (item?.id && item?.label) {
        heroModelLabels.set(String(item.id).toLowerCase(), String(item.label));
      }
    }
  }
  const descMap =
    organicMod?.CLASS_MODEL_DESCRIPTIONS?.[hId] ||
    DEFAULT_CLASS_MODEL_DESCRIPTIONS[hId] ||
    DEFAULT_CLASS_MODEL_DESCRIPTIONS.knight;

  return ids.map((id) => {
    const rawMeta = Array.isArray(metaSrc)
      ? metaSrc.find((m) => m?.id === id)
      : metaSrc?.[id];
    const fallbackMeta = DEFAULT_MODEL_META[id] || DEFAULT_MODEL_META.hd_tactics;
    const descEntry = descMap?.[id];
    const descText =
      typeof descEntry === 'string'
        ? descEntry
        : descEntry?.summary || descEntry?.desc || descEntry?.description ||
          DEFAULT_CLASS_MODEL_DESCRIPTIONS[hId]?.[id] ||
          rawMeta?.summary ||
          fallbackMeta.summary;
    const title =
      heroModelLabels.get(id) ||
      rawMeta?.title ||
      rawMeta?.label ||
      fallbackMeta.title;
    const badge = rawMeta?.badge || fallbackMeta.badge;
    const aspect =
      rawMeta?.gridW && rawMeta?.gridH && rawMeta?.aspect
        ? `${rawMeta.gridW}×${rawMeta.gridH} · ${rawMeta.aspect}`
        : rawMeta?.aspect ||
          (rawMeta?.worldScale != null
            ? `${fallbackMeta.aspect.split('·')[0].trim()} · ${Number(rawMeta.worldScale).toFixed(2)}×`
            : fallbackMeta.aspect);

    return {
      id,
      title,
      badge,
      isDefault: id === 'hd_tactics' || String(badge).toLowerCase().includes('padr'),
      aspect,
      desc: descText,
    };
  });
}

function renderModelCardsMarkup(heroId, selectedStyle, organicMod, heroesMod) {
  const models = resolveModelListAndDescriptions(heroId, organicMod, heroesMod);
  const portraitSvg = HERO_PORTRAITS[heroId] || HERO_PORTRAITS.knight;
  return models
    .map((m) => {
      const isSelected = m.id === selectedStyle;
      const safeId = escapeHtml(m.id);
      return `
        <article
          class="model-card model-card-${safeId}${isSelected ? ' is-selected' : ''}"
          data-visual-style="${safeId}"
          role="option"
          tabindex="0"
          aria-selected="${isSelected ? 'true' : 'false'}"
        >
          <div class="model-card-stage" aria-hidden="true">
            <div class="model-card-fallback">${portraitSvg}</div>
            <canvas class="model-preview-canvas is-hidden" width="64" height="64" data-model-canvas="${safeId}"></canvas>
          </div>
          <div class="model-card-body">
            <div class="model-card-title-row">
              <span class="model-card-title">${escapeHtml(m.title)}</span>
              <span class="model-card-badge${m.isDefault ? ' is-default' : ''}">${escapeHtml(m.badge)}</span>
            </div>
            <p class="model-card-desc" title="${escapeHtml(m.desc)}">${escapeHtml(m.desc)}</p>
            <span class="model-card-meta">${escapeHtml(m.aspect)}</span>
          </div>
        </article>
      `;
    })
    .join('');
}

function drawOrganicPreviewOnCanvas(canvas, organicMod, heroId, visualStyle, opts) {
  if (!canvas || typeof organicMod?.renderOrganicHeroPreview !== 'function') return false;
  try {
    const ctx = canvas.getContext?.('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    organicMod.renderOrganicHeroPreview(canvas, heroId, visualStyle, opts);
    return true;
  } catch {
    return false;
  }
}

function renderUpgradeCardsMarkup(cards, isMastery = false) {
  return cards
    .map((card, idx) => {
      const title = card?.name || card?.title || `Blessing ${idx + 1}`;
      const rarity = isMastery
        ? String(card?.tag || card?.branch || 'MASTERY').toUpperCase()
        : String(card?.rarity || 'RARE').toUpperCase();
      const raritySlug = String(card?.rarity || 'RARE').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const desc = card?.desc || card?.description || '';
      const tagClass = isMastery ? 'tag-mastery' : `tag-rarity-${escapeHtml(raritySlug)}`;
      return `
        <button
          type="button"
          class="upgrade-card rarity-${escapeHtml(raritySlug)}${isMastery ? ' is-mastery' : ''}"
          data-upgrade-index="${idx}"
          role="option"
        >
          <div class="upgrade-card-top">
            <span class="upgrade-title-row">
              <span class="upgrade-rarity-dot" aria-hidden="true"></span>
              <span class="upgrade-card-title">${escapeHtml(title)}</span>
            </span>
            <span class="upgrade-tag ${tagClass}">${escapeHtml(rarity)}</span>
          </div>
          <p class="upgrade-card-desc">${escapeHtml(desc)}</p>
        </button>
      `;
    })
    .join('');
}

function renderStatusTagsHtml(statuses) {
  return statuses
    .map((tag) => {
      const slug = tag.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      return `<span class="status-tag status-${escapeHtml(slug)}">${escapeHtml(tag.toUpperCase())}</span>`;
    })
    .join('');
}

function normalizeClearedCount(value) {
  if (Array.isArray(value)) return value.length;
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
}

function parseInteractPrompt(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const match = trimmed.match(/^\[([a-z0-9]+)\]\s*(.+)$/i);
    if (match) {
      return { key: match[1].toUpperCase(), label: match[2].trim() };
    }
    return { key: 'E', label: trimmed };
  }
  if (typeof raw === 'object') {
    const label = String(raw.label || raw.text || '').trim();
    if (!label) return null;
    const match = label.match(/^\[([a-z0-9]+)\]\s*(.+)$/i);
    const key = String(raw.key || (match ? match[1] : 'E')).toUpperCase();
    return { key, label: match ? match[2].trim() : label };
  }
  return null;
}

function renderMapRegionsHtml(mapState) {
  const regions = Array.isArray(mapState?.regions) ? mapState.regions : [];
  const dungeons = Array.isArray(mapState?.dungeons) ? mapState.dungeons : [];
  const rows = [];

  for (const d of dungeons) {
    const cleared = Boolean(d?.cleared);
    rows.push(`
      <div class="map-list-row">
        <div class="map-row-main">
          <span class="map-row-name">${escapeHtml(d.name || d.id || 'Dungeon')}</span>
          ${d.bossName ? `<span class="map-row-sub">Boss: ${escapeHtml(d.bossName)}</span>` : ''}
        </div>
        <span class="map-status-tag${cleared ? ' is-cleared' : ''}">${cleared ? 'CLEARED' : 'DUNGEON'}</span>
      </div>
    `);
  }

  for (const r of regions) {
    rows.push(`
      <div class="map-list-row">
        <div class="map-row-main">
          <span class="map-row-name">${escapeHtml(r.name || r.id || 'Region')}</span>
          ${r.subtitle ? `<span class="map-row-sub">${escapeHtml(r.subtitle)}</span>` : ''}
        </div>
        <span class="map-status-tag">REGION</span>
      </div>
    `);
  }

  return rows.length > 0
    ? rows.join('')
    : '<div class="map-list-row"><span class="map-row-sub">Explore the Overworld to chart regions.</span></div>';
}

function renderFastTravelHtml(campfires, inDungeon) {
  if (!Array.isArray(campfires) || campfires.length === 0) {
    return '<div class="map-list-row"><span class="map-row-sub">Discover campfires to unlock fast travel.</span></div>';
  }
  return campfires
    .map((cf, idx) => {
      const unlocked = Boolean(cf?.unlocked ?? true);
      const canTravel = unlocked && !inDungeon;
      const name = cf?.name || cf?.regionName || cf?.id || `Campfire ${idx + 1}`;
      const sub = !unlocked
        ? 'Undiscovered'
        : inDungeon
          ? 'Exit dungeon first'
          : 'Lit sanctuary';
      return `
        <div class="map-list-row">
          <div class="map-row-main">
            <span class="map-row-name">${escapeHtml(name)}</span>
            <span class="map-row-sub">${escapeHtml(sub)}</span>
          </div>
          <button
            type="button"
            class="hud-btn map-travel-btn"
            data-campfire-index="${idx}"
            ${canTravel ? '' : 'disabled'}
          >${unlocked ? 'TRAVEL' : 'LOCKED'}</button>
        </div>
      `;
    })
    .join('');
}

const EQUIP_SLOTS = [
  { key: 'weapon', label: 'WEAPON' },
  { key: 'helm', label: 'HELM' },
  { key: 'ring', label: 'RING' },
  { key: 'rune', label: 'RUNE' },
];

const SALVAGE_DEFAULTS = {
  common: 12,
  rare: 28,
  epic: 55,
  legendary: 110,
};

const STAT_LABELS = {
  atk: 'ATK',
  attack: 'ATK',
  damage: 'DMG',
  damagebonus: 'DMG',
  dmg: 'DMG',
  dmgpct: 'DMG',
  damagepct: 'DMG',
  maxhp: 'HP',
  hp: 'HP',
  armor: 'ARMOR',
  def: 'DEF',
  defense: 'DEF',
  crit: 'CRIT',
  critchance: 'CRIT',
  critpct: 'CRIT',
  critdmg: 'CRIT DMG',
  speed: 'SPD',
  movespeed: 'SPD',
  movespeedpct: 'SPD',
  atkspeed: 'ATK SPD',
  attackspeed: 'ATK SPD',
  cdr: 'CDR',
  cooldownreduction: 'CDR',
  lifesteal: 'LEECH',
  maxresource: 'RES',
  resource: 'RES',
};

const PERCENT_STAT_KEYS = new Set([
  'crit',
  'critchance',
  'critpct',
  'critdmg',
  'dmgpct',
  'damagepct',
  'movespeedpct',
  'atkspeed',
  'attackspeed',
  'cdr',
  'cooldownreduction',
  'lifesteal',
]);

const DEFAULT_BLACKSMITH_OFFERS = [
  { id: 'temper', name: 'Temper Weapon', desc: '+10% Attack Damage per rank', bonusText: '+10% DMG/rank', baseCost: 50, stepCost: 45, maxRank: 5 },
  { id: 'fortify', name: 'Reinforce Armor', desc: '+20 Max HP & +4 Armor per rank', bonusText: '+20 HP / +4 ARMOR', baseCost: 50, stepCost: 45, maxRank: 5 },
  { id: 'celerity', name: 'Swift Runes', desc: '+6% Move & Attack Speed per rank', bonusText: '+6% SPD/rank', baseCost: 50, stepCost: 45, maxRank: 5 },
];

const DEFAULT_ALCHEMIST_OFFERS = [
  { id: 'hp_potion', name: 'Crimson HP Potion [Q]', desc: 'Restores 45% Max HP instantly', cost: 35 },
  { id: 'mp_potion', name: 'Focus / Mana Elixir [C]', desc: 'Restores 50% Stamina, Mana, or Focus', cost: 35 },
  { id: 'mystery_gear', name: 'Mystery Gear Box', desc: 'Forges a random Rare–Legendary equipment relic', cost: 110 },
];

function normalizeItemRarity(rarity) {
  const r = String(rarity || 'common').trim().toLowerCase();
  if (r === 'legendary' || r === 'mythic') return 'legendary';
  if (r === 'epic') return 'epic';
  if (r === 'rare' || r === 'uncommon') return 'rare';
  return 'common';
}

function normalizeItemSlot(slot) {
  const s = String(slot || 'weapon').trim().toLowerCase();
  if (s === 'helm' || s === 'helmet' || s === 'head') return 'helm';
  if (s === 'ring' || s === 'trinket') return 'ring';
  if (s === 'rune' || s === 'charm' || s === 'amulet') return 'rune';
  return 'weapon';
}

function resolveAuraSlug(item) {
  const raw = String(item?.aura || item?.auraElement || item?.element || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw.includes('fire') || raw.includes('flame') || raw.includes('burn')) return 'fire';
  if (raw.includes('ice') || raw.includes('frost') || raw.includes('cryo')) return 'ice';
  if (raw.includes('light') || raw.includes('thunder') || raw.includes('storm') || raw.includes('volt')) return 'lightning';
  if (raw.includes('blood') || raw.includes('bleed') || raw.includes('crimson') || raw.includes('vamp')) return 'blood';
  return '';
}

function renderAuraBadgeHtml(item) {
  const slug = resolveAuraSlug(item);
  if (!slug) return '';
  const rawLabel = String(item?.auraLabel || item?.aura || item?.auraElement || slug).toUpperCase();
  return `<span class="item-aura-badge item-aura-${slug}">${escapeHtml(rawLabel)}</span>`;
}

function extractItemStatsMap(item) {
  const map = {};
  if (!item || typeof item !== 'object') return map;
  const src = item.stats && typeof item.stats === 'object' && !Array.isArray(item.stats) ? item.stats : item;
  for (const [rawKey, rawVal] of Object.entries(src)) {
    const num = Number(rawVal);
    if (!Number.isFinite(num) || num === 0) continue;
    const keyLower = rawKey.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (STAT_LABELS[keyLower]) {
      const canon =
        keyLower === 'attack' || keyLower === 'damage' || keyLower === 'damagebonus' || keyLower === 'dmg'
          ? 'atk'
          : keyLower === 'maxhp'
            ? 'hp'
            : keyLower === 'def' || keyLower === 'defense'
              ? 'armor'
              : keyLower === 'critchance' || keyLower === 'critpct'
                ? 'crit'
                : keyLower === 'speed'
                  ? 'movespeed'
                  : keyLower === 'attackspeed'
                    ? 'atkspeed'
                    : keyLower === 'cooldownreduction'
                      ? 'cdr'
                      : keyLower;
      map[canon] = (map[canon] || 0) + num;
    }
  }
  return map;
}

function formatStatValue(key, val) {
  const isPct = PERCENT_STAT_KEYS.has(key) || (Math.abs(val) > 0 && Math.abs(val) < 1);
  if (isPct) {
    const pct = Math.abs(val) < 1 ? Math.round(val * 100) : Math.round(val);
    return `${pct >= 0 ? '+' : ''}${pct}%`;
  }
  const rounded = Math.round(val);
  return `${rounded >= 0 ? '+' : ''}${rounded}`;
}

function formatItemStatsHtml(item, equippedCounterpart = null) {
  const map = extractItemStatsMap(item);
  const eqMap = equippedCounterpart ? extractItemStatsMap(equippedCounterpart) : null;
  const keys = Array.from(new Set([...Object.keys(map), ...(eqMap ? Object.keys(eqMap) : [])]));

  if (keys.length === 0) {
    const fallbackText =
      typeof item?.stats === 'string'
        ? item.stats
        : item?.statsLabel || item?.bonusText || item?.desc || '';
    return escapeHtml(fallbackText || 'Balanced relic');
  }

  return keys
    .map((key) => {
      const val = map[key] || 0;
      const label = STAT_LABELS[key] || key.toUpperCase();
      let diffHtml = '';
      if (equippedCounterpart && eqMap) {
        const diff = val - (eqMap[key] || 0);
        if (Math.abs(diff) > 1e-4) {
          const diffStr = formatStatValue(key, diff);
          const color = diff > 0 ? '#68eb9f' : '#ff7b89';
          diffHtml = ` <span style="color:${color}">(${escapeHtml(diffStr)})</span>`;
        }
      } else if (val > 0 && eqMap === null && equippedCounterpart === undefined) {
        diffHtml = '';
      }
      if (val === 0 && diffHtml) {
        return `<span style="color:#a9b4cf">${escapeHtml(label)}${diffHtml}</span>`;
      }
      return `<span>${escapeHtml(formatStatValue(key, val))} ${escapeHtml(label)}${diffHtml}</span>`;
    })
    .join(' · ');
}

function resolveSalvageGold(item) {
  const explicit = Number(item?.salvageGold ?? item?.sellValue ?? item?.salvageValue);
  if (Number.isFinite(explicit) && explicit > 0) return Math.round(explicit);
  return SALVAGE_DEFAULTS[normalizeItemRarity(item?.rarity)] || 12;
}

function renderInvStatsBarHtml(invState) {
  const stats = invState?.stats && typeof invState.stats === 'object' ? invState.stats : {};
  const chips = [];
  const pushChip = (label, val) => {
    if (val === undefined || val === null || val === '') return;
    chips.push(`<div class="inv-stat-chip"><span>${escapeHtml(label)}</span><strong>${escapeHtml(val)}</strong></div>`);
  };
  if (stats.atk != null || stats.attack != null || stats.damage != null) {
    pushChip('ATK', Math.round(Number(stats.atk ?? stats.attack ?? stats.damage)));
  } else if (stats.dmgMult != null) {
    pushChip('DMG', `${Math.round(Number(stats.dmgMult) * 100)}%`);
  }
  if (stats.maxHp != null || stats.hp != null) {
    pushChip('MAX HP', Math.round(Number(stats.maxHp ?? stats.hp)));
  }
  if (stats.armor != null || stats.defense != null) {
    pushChip('ARMOR', Math.round(Number(stats.armor ?? stats.defense)));
  }
  if (stats.critChance != null || stats.crit != null) {
    const rawCrit = Number(stats.critChance ?? stats.crit);
    const critPct = rawCrit <= 1 ? Math.round(rawCrit * 100) : Math.round(rawCrit);
    pushChip('CRIT', `${critPct}%`);
  }
  if (stats.moveSpeed != null || stats.speed != null) {
    const rawSpd = Number(stats.moveSpeed ?? stats.speed);
    pushChip('SPD', rawSpd <= 3 ? `${Math.round(rawSpd * 100)}%` : Math.round(rawSpd));
  }
  if (invState?.gold != null || stats.gold != null) {
    pushChip('GOLD', `${Math.max(0, Math.round(Number(invState?.gold ?? stats.gold) || 0))}g`);
  }
  if (chips.length === 0) {
    pushChip('SLOTS', `${EQUIP_SLOTS.length} GEAR`);
  }
  return chips.join('');
}

function renderEquippedSlotsHtml(equipped) {
  const eq = equipped && typeof equipped === 'object' ? equipped : {};
  return EQUIP_SLOTS.map(({ key, label }) => {
    const item = eq[key] || null;
    if (!item) {
      return `
        <div class="inv-slot-card is-empty" data-equip-slot="${key}">
          <div class="item-head">
            <span class="item-slot-label">${label}</span>
          </div>
          <div class="item-name">Empty Slot</div>
          <div class="item-stats">Equip from backpack</div>
        </div>
      `;
    }
    const rarity = normalizeItemRarity(item.rarity);
    return `
      <div class="inv-slot-card item-rarity-${rarity}" data-equip-slot="${key}">
        <div class="item-head">
          <span class="item-slot-label">${label} · ${escapeHtml(rarity.toUpperCase())}</span>
          ${renderAuraBadgeHtml(item)}
        </div>
        <div class="item-name">${escapeHtml(item.name || `${label} Relic`)}</div>
        <div class="item-stats">${formatItemStatsHtml(item, null)}</div>
      </div>
    `;
  }).join('');
}

function renderBackpackGridHtml(backpack, equipped, capacity = 16) {
  const eq = equipped && typeof equipped === 'object' ? equipped : {};
  const list = Array.isArray(backpack) ? backpack.slice(0, capacity) : [];
  const cells = list.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      return `<div class="inv-bag-empty">EMPTY</div>`;
    }
    const slot = normalizeItemSlot(item.slot);
    const rarity = normalizeItemRarity(item.rarity);
    const counterpart = eq[slot] || null;
    const salvageGold = resolveSalvageGold(item);
    return `
      <div class="inv-bag-item item-rarity-${rarity}" data-bag-index="${idx}">
        <div class="item-head">
          <span class="item-slot-label">${escapeHtml(slot.toUpperCase())}</span>
          ${renderAuraBadgeHtml(item)}
        </div>
        <div class="item-name" title="${escapeHtml(item.name || 'Relic')}">${escapeHtml(item.name || 'Relic')}</div>
        <div class="item-stats">${formatItemStatsHtml(item, counterpart)}</div>
        <div class="item-actions">
          <button type="button" class="hud-btn btn-primary item-btn" data-inv-action="equip" data-bag-index="${idx}">EQUIP</button>
          <button type="button" class="hud-btn item-btn" data-inv-action="salvage" data-bag-index="${idx}">+${salvageGold}g</button>
        </div>
      </div>
    `;
  });

  while (cells.length < capacity) {
    cells.push(`<div class="inv-bag-empty">EMPTY</div>`);
  }
  return cells.join('');
}

function formatQuestReward(quest) {
  if (!quest || typeof quest !== 'object') return '';
  if (quest.rewardText) return String(quest.rewardText);
  if (quest.rewardLabel) return String(quest.rewardLabel);
  if (typeof quest.reward === 'string') return quest.reward;

  const r = quest.reward && typeof quest.reward === 'object' ? quest.reward : quest;
  const parts = [];
  if (Number(r.gold) > 0) parts.push(`${Math.round(r.gold)}g`);
  if (Number(r.rewardGold) > 0) parts.push(`${Math.round(r.rewardGold)}g`);
  if (Number(r.xp) > 0) parts.push(`${Math.round(r.xp)} XP`);
  if (Number(r.rewardXp) > 0) parts.push(`${Math.round(r.rewardXp)} XP`);
  if (Number(r.crystalCores ?? r.cores ?? r.rewardCores) > 0) {
    parts.push(`${Math.round(r.crystalCores ?? r.cores ?? r.rewardCores)} Cores`);
  }
  if (r.item) parts.push(typeof r.item === 'string' ? r.item : r.item.name || 'Relic');
  return parts.length > 0 ? `Reward: ${parts.join(' · ')}` : '';
}

function resolveNpcRole(npcState) {
  const npcObj = npcState?.npc && typeof npcState.npc === 'object' ? npcState.npc : npcState;
  const raw = String(npcObj?.role || npcState?.role || npcObj?.id || npcObj?.name || '').toLowerCase();
  if (raw.includes('blacksmith') || raw.includes('garin') || raw.includes('forge')) return 'blacksmith';
  if (raw.includes('alchemist') || raw.includes('lyra') || raw.includes('potion')) return 'alchemist';
  return 'commander';
}

const ENCHANT_ELEMENTS = [
  { id: 'fire', label: 'Fire' },
  { id: 'ice', label: 'Ice' },
  { id: 'lightning', label: 'Lightning' },
  { id: 'blood', label: 'Blood' },
];

const NEXT_FUSE_RARITY = {
  common: 'Rare',
  rare: 'Epic',
  epic: 'Legendary',
};

const TORMENT_NAMES = ['NORMAL', 'TORMENT I', 'TORMENT II', 'TORMENT III'];

function resolveDayPhaseFromSnapshot(snapshot) {
  if (snapshot?.dayPhase) {
    return String(snapshot.dayPhase).trim().toUpperCase();
  }
  const t = Number(snapshot?.dayTime);
  if (!Number.isFinite(t)) return '';
  const wrapped = ((t % 1) + 1) % 1;
  if (wrapped < 0.16 || wrapped >= 0.84) return 'NIGHT';
  if (wrapped < 0.30) return 'DAWN';
  if (wrapped < 0.70) return 'DAY';
  return 'DUSK';
}

function collectEnchantCandidates(state, fallbackInv) {
  const candidates = [];
  const equipped = state?.equipped || state?.inventory?.equipped || fallbackInv?.equipped || {};
  const backpack = Array.isArray(state?.backpack)
    ? state.backpack
    : Array.isArray(state?.inventory?.backpack)
      ? state.inventory.backpack
      : Array.isArray(fallbackInv?.backpack)
        ? fallbackInv.backpack
        : [];

  for (const { key, label } of EQUIP_SLOTS) {
    const item = equipped[key];
    if (item && typeof item === 'object') {
      candidates.push({
        key: `eq:${key}`,
        kind: 'equipped',
        slot: key,
        bagIndex: -1,
        index: -1,
        id: item.id,
        item,
        sourceTag: `EQUIPPED · ${label}`,
      });
    }
  }
  backpack.forEach((item, idx) => {
    if (item && typeof item === 'object') {
      const slot = normalizeItemSlot(item.slot);
      candidates.push({
        key: `bag:${idx}`,
        kind: 'backpack',
        slot,
        bagIndex: idx,
        index: idx,
        id: item.id,
        item,
        sourceTag: `BAG #${idx + 1} · ${slot.toUpperCase()}`,
      });
    }
  });
  return candidates;
}

function collectFuseBackpack(state, fallbackInv) {
  if (Array.isArray(state?.backpack)) return state.backpack;
  if (Array.isArray(state?.inventory?.backpack)) return state.inventory.backpack;
  if (Array.isArray(fallbackInv?.backpack)) return fallbackInv.backpack;
  return [];
}

function renderBlacksmithPanelHtml(state, uiState) {
  const gold = Math.max(0, Math.round(Number(state?.gold) || 0));
  const cores = Math.max(0, Math.round(Number(state?.crystalCores ?? state?.cores) || 0));
  const heldMaterials = uiState?.materials || state?.materials || {};
  const materialsList = uiState?.farmMaterials || Object.values(FALLBACK_FARM_MATERIALS);
  const tab = uiState?.tab || 'forge';

  const tabsHtml = `
    <div class="npc-tabs" role="tablist" aria-label="Blacksmith services">
      <button type="button" role="tab" class="npc-tab${tab === 'forge' ? ' is-active' : ''}" data-bs-tab="forge" aria-selected="${tab === 'forge'}">Forge</button>
      <button type="button" role="tab" class="npc-tab${tab === 'enchant' ? ' is-active' : ''}" data-bs-tab="enchant" aria-selected="${tab === 'enchant'}">Enchant</button>
      <button type="button" role="tab" class="npc-tab${tab === 'fuse' ? ' is-active' : ''}" data-bs-tab="fuse" aria-selected="${tab === 'fuse'}">Fuse (3→1)</button>
    </div>
  `;

  if (tab === 'enchant') {
    const candidates = uiState?.enchantCandidates || [];
    const selectedKey = uiState?.selectedTargetKey || '';
    const selectedElement = uiState?.selectedElement || 'fire';
    const enchantGold = Math.max(0, Math.round(Number(state?.enchantCost) || 80));
    const enchantCores = Math.max(0, Math.round(Number(state?.enchantCoreCost) || 1));
    const hasTarget = candidates.some((c) => c.key === selectedKey);
    const canEnchant = hasTarget && gold >= enchantGold && cores >= enchantCores;

    const itemsHtml =
      candidates.length > 0
        ? candidates
            .map((cand) => {
              const rarity = normalizeItemRarity(cand.item?.rarity);
              const isSel = cand.key === selectedKey;
              return `
                <button
                  type="button"
                  class="bs-item-chip item-rarity-${rarity}${isSel ? ' is-selected' : ''}"
                  data-bs-target="${escapeHtml(cand.key)}"
                >
                  <div class="item-head">
                    <span class="item-slot-label">${escapeHtml(cand.sourceTag)}</span>
                    ${renderAuraBadgeHtml(cand.item)}
                  </div>
                  <div class="item-name">${escapeHtml(cand.item?.name || 'Relic')}</div>
                </button>
              `;
            })
            .join('')
        : `<div class="npc-row-desc">Equip or carry an item in your backpack to enchant it.</div>`;

    const elemsHtml = ENCHANT_ELEMENTS.map((el) => {
      const isSel = selectedElement === el.id;
      return `
        <button
          type="button"
          class="bs-elem-btn bs-elem-${el.id}${isSel ? ' is-selected' : ''}"
          data-bs-element="${el.id}"
        >${escapeHtml(el.label)}</button>
      `;
    }).join('');

    return `
      ${tabsHtml}
      <div class="npc-tab-panel">
        <div class="bs-section-label">1. Select Equipment or Backpack Item</div>
        <div class="bs-item-grid">${itemsHtml}</div>
        <div class="bs-section-label">2. Infuse Elemental Aura</div>
        <div class="bs-elem-row">${elemsHtml}</div>
        <div class="bs-action-bar">
          <span class="bs-cost-text">Cost: ${enchantGold}g + ${enchantCores} Crystal Core</span>
          <button
            type="button"
            class="hud-btn btn-primary npc-action-btn"
            data-npc-kind="blacksmith-enchant"
            ${canEnchant ? '' : 'disabled'}
          >ENCHANT (${escapeHtml(selectedElement.toUpperCase())})</button>
        </div>
      </div>
    `;
  }

  if (tab === 'fuse') {
    const bag = uiState?.fuseBag || [];
    const selectedIndices = uiState?.selectedFuseIndices || [];
    const selectedSet = new Set(selectedIndices);
    const selectedRarity =
      selectedIndices.length > 0 && bag[selectedIndices[0]]
        ? normalizeItemRarity(bag[selectedIndices[0]].rarity)
        : null;
    const fuseGold = Math.max(0, Math.round(Number(state?.fuseCost) || 60));

    const countsByRarity = {};
    bag.forEach((it) => {
      if (!it) return;
      const r = normalizeItemRarity(it.rarity);
      if (NEXT_FUSE_RARITY[r]) {
        countsByRarity[r] = (countsByRarity[r] || 0) + 1;
      }
    });
    const hasAutoPick = Object.values(countsByRarity).some((n) => n >= 3);

    const gridHtml =
      bag.filter(Boolean).length > 0
        ? bag
            .map((item, idx) => {
              if (!item || typeof item !== 'object') return '';
              const rarity = normalizeItemRarity(item.rarity);
              const isSel = selectedSet.has(idx);
              const isFusableRarity = Boolean(NEXT_FUSE_RARITY[rarity]);
              const incompatible = Boolean(selectedRarity && selectedRarity !== rarity);
              const limitReached = selectedIndices.length >= 3 && !isSel;
              const disabled = !isFusableRarity || incompatible || limitReached;
              return `
                <button
                  type="button"
                  class="bs-item-chip item-rarity-${rarity}${isSel ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}"
                  data-bs-fuse-index="${idx}"
                  ${disabled ? 'disabled' : ''}
                >
                  <div class="item-head">
                    <span class="item-slot-label">${escapeHtml(normalizeItemSlot(item.slot).toUpperCase())} · ${escapeHtml(rarity.toUpperCase())}</span>
                    ${renderAuraBadgeHtml(item)}
                  </div>
                  <div class="item-name">${escapeHtml(item.name || 'Relic')}</div>
                </button>
              `;
            })
            .join('')
        : `<div class="npc-row-desc">Backpack is empty. Collect 3 items of matching Common, Rare, or Epic rarity to fuse.</div>`;

    const targetRarity = selectedRarity ? NEXT_FUSE_RARITY[selectedRarity] : 'Higher Rarity';
    const canFuse = selectedIndices.length === 3 && gold >= fuseGold;

    return `
      ${tabsHtml}
      <div class="npc-tab-panel">
        <div class="bs-section-label">Select 3 Matching Items (${selectedIndices.length}/3) → ${escapeHtml(targetRarity)}</div>
        <div class="bs-item-grid">${gridHtml}</div>
        <div class="bs-action-bar">
          <span class="bs-cost-text">Cost: ${fuseGold}g · Merges 3 into 1 upgraded relic</span>
          <div style="display:flex;gap:6px;">
            <button
              type="button"
              class="hud-btn npc-action-btn"
              data-bs-auto-fuse="1"
              ${hasAutoPick ? '' : 'disabled'}
            >AUTO-PICK 3</button>
            <button
              type="button"
              class="hud-btn btn-primary npc-action-btn"
              data-npc-kind="blacksmith-fuse"
              ${canFuse ? '' : 'disabled'}
            >FUSE 3 → 1</button>
          </div>
        </div>
      </div>
    `;
  }

  const rawOffers = Array.isArray(state?.offers)
    ? state.offers
    : Array.isArray(state?.upgrades)
      ? state.upgrades
      : DEFAULT_BLACKSMITH_OFFERS;
  const rowsHtml = rawOffers
    .map((offer, idx) => {
      const id = offer.id || DEFAULT_BLACKSMITH_OFFERS[idx]?.id || `upgrade-${idx}`;
      const rank = Math.max(0, Math.round(Number(offer.rank ?? offer.level ?? state?.ranks?.[id]) || 0));
      const maxRank = Math.max(1, Math.round(Number(offer.maxRank) || 5));
      const isMaxed = Boolean(offer.maxed || rank >= maxRank);
      const cost = Math.max(
        0,
        Math.round(Number(offer.cost ?? offer.goldCost ?? ((offer.baseCost || 50) + rank * (offer.stepCost || 45))))
      );
      const coreCost = Math.max(0, Math.round(Number(offer.coreCost ?? offer.coresCost) || 0));
      const matCosts = extractOfferMaterialCosts(offer);
      const hasMats = checkOfferMaterialsAffordable(matCosts, heldMaterials);
      const canAfford = !isMaxed && gold >= cost && cores >= coreCost && hasMats;
      const matSuffixHtml = formatOfferMaterialCostHtml(matCosts, heldMaterials, materialsList);
      const metaHtml = isMaxed
        ? `Rank ${rank}/${maxRank} · MAX FORGED`
        : `Rank ${rank}/${maxRank} · Cost: ${cost}g${coreCost > 0 ? ` + ${coreCost} Cores` : ''}${matSuffixHtml ? ` ${matSuffixHtml}` : ''}`;
      return `
        <div class="npc-row">
          <div class="npc-row-info">
            <div class="npc-row-title">${escapeHtml(offer.name || offer.title || 'Forge Upgrade')}</div>
            <div class="npc-row-desc">${escapeHtml(offer.desc || offer.description || offer.bonusText || '')}</div>
            <div class="npc-row-meta">${metaHtml}</div>
          </div>
          <button
            type="button"
            class="hud-btn btn-primary npc-action-btn"
            data-npc-kind="blacksmith"
            data-offer-index="${idx}"
            data-offer-id="${escapeHtml(id)}"
            ${canAfford ? '' : 'disabled'}
          >${isMaxed ? 'MAXED' : 'FORGE'}</button>
        </div>
      `;
    })
    .join('');

  return `${tabsHtml}<div class="npc-tab-panel">${rowsHtml}</div>`;
}

function renderStashGridHtml(items, mode, destFull, capacity) {
  const list = Array.isArray(items) ? items.slice(0, capacity) : [];
  const cells = list.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      return `<div class="stash-card-empty">EMPTY</div>`;
    }
    const slot = normalizeItemSlot(item.slot);
    const rarity = normalizeItemRarity(item.rarity);
    const actionLabel = mode === 'store' ? 'STORE →' : '← TAKE';
    return `
      <div class="stash-card item-rarity-${rarity}" data-stash-item-index="${idx}">
        <div class="item-head">
          <span class="item-slot-label">${escapeHtml(slot.toUpperCase())}</span>
          ${renderAuraBadgeHtml(item)}
        </div>
        <div class="item-name" title="${escapeHtml(item.name || 'Relic')}">${escapeHtml(item.name || 'Relic')}</div>
        <div class="item-stats">${formatItemStatsHtml(item, null)}</div>
        <button
          type="button"
          class="hud-btn btn-primary stash-btn"
          data-stash-action="${mode}"
          data-item-index="${idx}"
          ${destFull ? 'disabled' : ''}
        >${actionLabel}</button>
      </div>
    `;
  });
  while (cells.length < capacity) {
    cells.push(`<div class="stash-card-empty">EMPTY</div>`);
  }
  return cells.join('');
}

function renderNpcContentHtml(role, state, uiState = null) {
  const gold = Math.max(0, Math.round(Number(state?.gold) || 0));
  const cores = Math.max(0, Math.round(Number(state?.crystalCores ?? state?.cores) || 0));
  const heldMaterials = uiState?.materials || state?.materials || {};
  const materialsList = uiState?.farmMaterials || Object.values(FALLBACK_FARM_MATERIALS);

  if (role === 'blacksmith') {
    return renderBlacksmithPanelHtml(state, uiState);
  }

  if (role === 'alchemist') {
    const rawOffers = Array.isArray(state?.offers)
      ? state.offers
      : Array.isArray(state?.items)
        ? state.items
        : Array.isArray(state?.shop)
          ? state.shop
          : DEFAULT_ALCHEMIST_OFFERS;
    return rawOffers
      .map((offer, idx) => {
        const id = offer.id || DEFAULT_ALCHEMIST_OFFERS[idx]?.id || `item-${idx}`;
        const cost = Math.max(0, Math.round(Number(offer.cost ?? offer.price ?? offer.goldCost) || 35));
        const coreCost = Math.max(0, Math.round(Number(offer.coreCost ?? offer.coresCost) || 0));
        const matCosts = extractOfferMaterialCosts(offer);
        const hasMats = checkOfferMaterialsAffordable(matCosts, heldMaterials);
        const owned = offer.owned ?? offer.stock;
        const canAfford = gold >= cost && cores >= coreCost && hasMats;
        const matSuffixHtml = formatOfferMaterialCostHtml(matCosts, heldMaterials, materialsList);
        const metaHtml = `Cost: ${cost}g${coreCost > 0 ? ` + ${coreCost} Cores` : ''}${matSuffixHtml ? ` ${matSuffixHtml}` : ''}${owned != null ? ` · Owned: x${owned}` : ''}`;
        return `
          <div class="npc-row">
            <div class="npc-row-info">
              <div class="npc-row-title">${escapeHtml(offer.name || offer.title || 'Alchemical Goods')}</div>
              <div class="npc-row-desc">${escapeHtml(offer.desc || offer.description || '')}</div>
              <div class="npc-row-meta">${metaHtml}</div>
            </div>
            <button
              type="button"
              class="hud-btn btn-primary npc-action-btn"
              data-npc-kind="alchemist"
              data-offer-index="${idx}"
              data-offer-id="${escapeHtml(id)}"
              ${canAfford ? '' : 'disabled'}
            >BUY</button>
          </div>
        `;
      })
      .join('');
  }

  const quest = state?.quest || state?.currentQuest || null;
  if (!quest || state?.allComplete || quest?.allComplete) {
    return `
      <div class="npc-quest-card">
        <div class="npc-row-title">All Bastion Directives Fulfilled</div>
        <div class="npc-row-desc">You have proven your mastery across the realm. Hunt dungeon bosses and mythic relics to push further.</div>
        <div class="npc-quest-foot">
          <span class="npc-row-meta">Bastion Honor: Champion</span>
        </div>
      </div>
    `;
  }

  const prog = Math.max(0, Math.round(Number(quest.progress ?? quest.current) || 0));
  const target = Math.max(1, Math.round(Number(quest.target ?? quest.required ?? quest.goal) || 1));
  const isCompleted = Boolean(quest.readyToTurnIn || quest.completed || (quest.active && prog >= target));
  const isActive = Boolean(quest.active);
  const action = isCompleted ? 'claim' : !isActive ? 'accept' : 'progress';
  const btnLabel = isCompleted ? 'CLAIM REWARD' : !isActive ? 'ACCEPT QUEST' : `IN PROGRESS (${prog}/${target})`;
  const rewardStr = formatQuestReward(quest);

  return `
    <div class="npc-quest-card">
      <div class="npc-row-title">${escapeHtml(quest.title || quest.name || 'Bastion Quest')}</div>
      <div class="npc-row-desc">${escapeHtml(quest.desc || quest.description || '')}</div>
      <div class="npc-quest-foot">
        <span class="npc-row-meta">${escapeHtml(rewardStr || `Progress: ${Math.min(prog, target)}/${target}`)}</span>
        <button
          type="button"
          class="hud-btn btn-primary npc-action-btn"
          data-npc-kind="commander"
          data-quest-action="${action}"
          data-quest-id="${escapeHtml(quest.id || '')}"
          ${action === 'progress' ? 'disabled' : ''}
        >${escapeHtml(btnLabel)}</button>
      </div>
    </div>
  `;
}

export function createHUD(callbacks = {}) {
  const cleanups = [];
  const listen = (el, type, fn, opts) => {
    if (!el || !el.addEventListener) return;
    el.addEventListener(type, fn, opts);
    cleanups.push(() => el.removeEventListener?.(type, fn, opts));
  };

  const dom = {
    hudOverlay: document.getElementById('hud-overlay'),
    heroPortrait: document.getElementById('hero-portrait'),
    heroPortraitFallback: document.getElementById('hero-portrait-fallback'),
    heroPortraitCanvas: document.getElementById('hero-portrait-canvas'),
    heroName: document.getElementById('hero-name'),
    heroLevel: document.getElementById('hero-level'),
    defenseBadge: document.getElementById('defense-badge'),
    hpRow: document.querySelector('.vital-hp'),
    hpTrack: document.querySelector('.vital-hp .bar-track'),
    hpFill: document.getElementById('hp-fill'),
    hpText: document.getElementById('hp-text'),
    resourceLabel: document.getElementById('resource-label'),
    resourceTrack: document.querySelector('.vital-resource .bar-track'),
    resourceFill: document.getElementById('resource-fill'),
    resourceText: document.getElementById('resource-text'),
    xpTrack: document.querySelector('.xp-track'),
    xpFill: document.getElementById('xp-fill'),
    xpText: document.getElementById('xp-text'),
    goldValue: document.getElementById('gold-value'),
    coresPill: document.getElementById('cores-pill'),
    coresValue: document.getElementById('cores-value'),
    upgradesPill: document.getElementById('upgrades-pill'),
    upgradesCount: document.getElementById('upgrades-count'),
    questTracker: document.getElementById('quest-tracker'),
    questTag: document.getElementById('quest-tag'),
    questProgress: document.getElementById('quest-progress'),
    questTitle: document.getElementById('quest-title'),
    questGuideRow: document.getElementById('quest-guide-row'),
    questDirArrow: document.getElementById('quest-dir-arrow'),
    questGuideHint: document.getElementById('quest-guide-hint'),
    questReward: document.getElementById('quest-reward'),
    zoneBannerPill: document.getElementById('zone-banner-pill'),
    zoneBannerName: document.getElementById('zone-banner-name'),
    zoneLevelBadge: document.getElementById('zone-level-badge'),
    dungeonHudMetrics: document.getElementById('dungeon-hud-metrics'),
    biomeWrap: document.getElementById('biome-wrap'),
    biomeValue: document.getElementById('biome-value'),
    dungeonRoomLabel: document.getElementById('dungeon-room-label'),
    waveValue: document.getElementById('wave-value'),
    killsWrap: document.getElementById('kills-wrap'),
    killsValue: document.getElementById('kills-value'),
    aliveWrap: document.getElementById('alive-wrap'),
    aliveLabel: document.getElementById('alive-label'),
    aliveValue: document.getElementById('alive-value'),
    timeWrap: document.getElementById('time-wrap'),
    runTimeValue: document.getElementById('run-time-value'),
    comboBadge: document.getElementById('combo-badge'),
    hudEnvPills: document.getElementById('hud-env-pills'),
    dayPhasePill: document.getElementById('day-phase-pill'),
    tormentPill: document.getElementById('torment-pill'),
    bossRushPill: document.getElementById('boss-rush-pill'),
    gamepadPill: document.getElementById('gamepad-pill'),
    bossHud: document.getElementById('boss-hud'),
    bossName: document.getElementById('boss-name'),
    bossTitle: document.getElementById('boss-title'),
    bossEnragedBadge: document.getElementById('boss-enraged-badge'),
    bossStaggeredBadge: document.getElementById('boss-staggered-badge'),
    bossHpText: document.getElementById('boss-hp-text'),
    bossHpFill: document.getElementById('boss-hp-fill'),
    bossPostureWrap: document.getElementById('boss-posture-wrap'),
    bossPostureFill: document.getElementById('boss-posture-fill'),
    bossPostureText: document.getElementById('boss-posture-text'),
    bossStatuses: document.getElementById('boss-statuses'),
    targetPanel: document.getElementById('target-panel'),
    targetName: document.getElementById('target-name'),
    targetKind: document.getElementById('target-kind'),
    targetHpText: document.getElementById('target-hp-text'),
    targetHpFill: document.getElementById('target-hp-fill'),
    targetPostureWrap: document.getElementById('target-posture-wrap'),
    targetPostureFill: document.getElementById('target-posture-fill'),
    targetStatuses: document.getElementById('target-statuses'),
    btnMap: document.getElementById('btn-map'),
    btnInventory: document.getElementById('btn-inventory'),
    btnMenu: document.getElementById('btn-menu'),
    menuOverlay: document.getElementById('menu-overlay'),
    menuModal: document.getElementById('menu-modal'),
    btnMenuClose: document.getElementById('btn-menu-close'),
    btnMouse: document.getElementById('btn-mouse'),
    btnFullscreen: document.getElementById('btn-fullscreen'),
    btnMute: document.getElementById('btn-mute'),
    btnRespawn: document.getElementById('btn-respawn'),
    btnSwitchHero: document.getElementById('btn-switch-hero'),
    minimapWrap: document.getElementById('minimap-wrap'),
    minimapCanvas: document.getElementById('minimap-canvas'),
    zoneName: document.getElementById('zone-name'),
    dungeonsProgress: document.getElementById('dungeons-progress'),
    interactPrompt: document.getElementById('interact-prompt'),
    interactKey: document.getElementById('interact-key'),
    interactText: document.getElementById('interact-text'),
    banner: document.getElementById('hud-banner'),
    bannerText: document.getElementById('hud-banner-text'),
    potionBar: document.getElementById('potion-bar'),
    btnPotionHp: document.getElementById('btn-potion-hp'),
    potionHpCount: document.getElementById('potion-hp-count'),
    btnPotionMp: document.getElementById('btn-potion-mp'),
    potionMpCount: document.getElementById('potion-mp-count'),
    btnSprint: document.getElementById('btn-sprint'),
    sprintStateText: document.getElementById('sprint-state-text'),
    btnStance: document.getElementById('btn-stance'),
    stanceLabel: document.getElementById('stance-label'),
    actionBar: document.getElementById('action-bar'),
    titleOverlay: document.getElementById('title-overlay'),
    btnPlay: document.getElementById('btn-play'),
    btnContinue: document.getElementById('btn-continue'),
    btnBossRush: document.getElementById('btn-boss-rush'),
    titleTormentSelector: document.getElementById('title-torment-selector'),
    continueSummary: document.getElementById('continue-summary'),
    recRunsPlayed: document.getElementById('rec-runs-played'),
    recBestWave: document.getElementById('rec-best-wave'),
    recMaxCombo: document.getElementById('rec-max-combo'),
    recTotalKills: document.getElementById('rec-total-kills'),
    recBestTime: document.getElementById('rec-best-time'),
    recTotalGold: document.getElementById('rec-total-gold'),
    recDungeonsCleared: document.getElementById('rec-dungeons-cleared'),
    recBossRush: document.getElementById('rec-boss-rush'),
    selectOverlay: document.getElementById('select-overlay'),
    selectModal: document.getElementById('select-modal'),
    selectStepPill1: document.getElementById('step-pill-1'),
    selectStepPill2: document.getElementById('step-pill-2'),
    selectClassStep: document.getElementById('select-class-step'),
    selectCards: document.getElementById('select-cards'),
    selectVisualStep: document.getElementById('select-visual-step'),
    selectVisualHeroName: document.getElementById('select-visual-hero-name'),
    selectModelCards: document.getElementById('select-model-cards'),
    selectChoicePill: document.getElementById('select-choice-pill'),
    btnEnterArena: document.getElementById('btn-enter-arena'),
    upgradeDock: document.getElementById('upgrade-dock'),
    upgradeEyebrow: document.getElementById('upgrade-eyebrow'),
    upgradeQueueBadge: document.getElementById('upgrade-queue-badge'),
    upgradeCards: document.getElementById('upgrade-cards'),
    mouseOverlay: document.getElementById('mouse-overlay'),
    tabControlsMouse: document.getElementById('tab-controls-mouse'),
    tabControlsXbox: document.getElementById('tab-controls-xbox'),
    controlsPanelMouse: document.getElementById('controls-panel-mouse'),
    controlsPanelXbox: document.getElementById('controls-panel-xbox'),
    mouseBindRows: document.getElementById('mouse-bind-rows'),
    gamepadStatusPill: document.getElementById('gamepad-status-pill'),
    xboxBindRows: document.getElementById('xbox-bind-rows'),
    xboxCaptureBox: document.getElementById('xbox-capture-box'),
    xboxCapturePrompt: document.getElementById('xbox-capture-prompt'),
    btnXboxCancelCapture: document.getElementById('btn-xbox-cancel-capture'),
    xboxButtonChips: document.getElementById('xbox-button-chips'),
    controlsFooterHint: document.getElementById('controls-footer-hint'),
    btnMouseReset: document.getElementById('btn-mouse-reset'),
    btnMouseDone: document.getElementById('btn-mouse-done'),
    mapOverlay: document.getElementById('map-overlay'),
    worldMapCanvas: document.getElementById('worldmap-canvas'),
    mapZoneBadge: document.getElementById('map-zone-badge'),
    mapDungeonProgress: document.getElementById('map-dungeon-progress'),
    btnMapBossRush: document.getElementById('btn-map-boss-rush'),
    mapTormentSelector: document.getElementById('map-torment-selector'),
    mapRegionsList: document.getElementById('map-regions-list'),
    mapFastTravelList: document.getElementById('map-fast-travel-list'),
    btnMapClose: document.getElementById('btn-map-close'),
    inventoryOverlay: document.getElementById('inventory-overlay'),
    invStatsBar: document.getElementById('inv-stats-bar'),
    invMaterialsBar: document.getElementById('inv-materials-bar'),
    invEquippedSlots: document.getElementById('inv-equipped-slots'),
    invBagCount: document.getElementById('inv-bag-count'),
    invBackpackGrid: document.getElementById('inv-backpack-grid'),
    btnInventoryClose: document.getElementById('btn-inventory-close'),
    npcOverlay: document.getElementById('npc-overlay'),
    npcPortrait: document.getElementById('npc-portrait'),
    npcRoleTag: document.getElementById('npc-role-tag'),
    npcName: document.getElementById('npc-name'),
    npcSubtitle: document.getElementById('npc-subtitle'),
    npcGoldValue: document.getElementById('npc-gold-value'),
    npcCoresValue: document.getElementById('npc-cores-value'),
    npcMaterialsRow: document.getElementById('npc-materials-row'),
    npcContent: document.getElementById('npc-content'),
    btnNpcClose: document.getElementById('btn-npc-close'),
    stashOverlay: document.getElementById('stash-overlay'),
    stashGoldValue: document.getElementById('stash-gold-value'),
    stashCoresValue: document.getElementById('stash-cores-value'),
    stashBagCount: document.getElementById('stash-bag-count'),
    stashBagGrid: document.getElementById('stash-bag-grid'),
    stashVaultCount: document.getElementById('stash-vault-count'),
    stashVaultGrid: document.getElementById('stash-vault-grid'),
    btnStashClose: document.getElementById('btn-stash-close'),
  };

  const actionSlots = dom.actionBar
    ? Array.from(dom.actionBar.querySelectorAll('[data-action-slot]')).map((el, idx) => ({
        el,
        defaultKey: SLOT_KEYS[idx] || String(idx + 1),
        cdFill: el.querySelector('.slot-cd-fill'),
        keyEl: el.querySelector('.slot-key'),
        mouseBadgeEl: el.querySelector('.slot-mouse-badge'),
        costEl: el.querySelector('.slot-cost'),
        nameEl: el.querySelector('.slot-name'),
        cdTextEl: el.querySelector('.slot-cd-text'),
      }))
    : [];

  let activeHeroMeta = normalizeHeroMeta(DEFAULT_HEROES.knight, 'knight');
  let activeSlotsMeta = buildFiveSlots(activeHeroMeta);
  let selectedHeroId = 'knight';
  let selectedVisualStyle = 'hd_tactics';
  let activeVisualStyle = 'hd_tactics';
  let visualStyleByHero = {};
  let cachedHeroesMeta = null;
  let externalOrganicMod = null;
  let externalHeroesMod = null;
  let externalStorageMod = null;
  let externalInventoryMod = null;
  let externalRendererMod = null;
  let externalModulesLoading = null;
  let latestMaterials = { slime_gel: 0, bone_shard: 0, frost_essence: 0, ember_dust: 0 };
  let latestMinimapGuide = null;
  let lastMinimapData = null;
  let selectPreviewTimer = null;
  let selectPreviewClock = 0;
  let lastSavedRun = null;
  let activeUpgradeCards = [];
  let activeMapCampfires = [];
  let lastInvState = null;
  let activeBagItems = [];
  let lastNpcState = null;
  let activeNpcRole = 'commander';
  let activeNpcOffers = [];
  let activeNpcQuest = null;
  let activeBlacksmithTab = 'forge';
  let bsSelectedTargetKey = '';
  let bsSelectedElement = 'fire';
  let bsSelectedFuseIndices = [];
  let activeEnchantCandidates = [];
  let activeFuseBag = [];
  let lastStashState = null;
  let activeStashBag = [];
  let activeStashVault = [];
  let currentTormentLevel = 0;
  let currentUnlockedTorment = 0;
  let currentBossRushUnlocked = false;
  let currentMouseBinds = { ...DEFAULT_MOUSE_BINDS };
  let activeControlsTab = 'mouse';
  let currentGamepadBinds = { ...FALLBACK_GAMEPAD_BINDS };
  let currentGamepadStatus = { connected: false, name: '' };
  let capturingXboxAction = null;
  let lastXboxCaptureFeedback = '';
  let bannerTimer = null;
  let comboPopTimer = null;
  let terrainOffscreen = null;

  const cache = {
    heroId: 'knight',
    visualStyle: 'hd_tactics',
    weaponStance: '',
    portraitSig: '',
    organicReadyRendered: false,
    biomeId: 'courtyard',
    resourceLabel: 'STAMINA',
    combo: 0,
    targetStatusesKey: '',
    bossStatusesKey: '',
    upgradesKey: '',
    invSig: '',
    stashSig: '',
    muted: null,
    fullscreen: null,
  };

  function getSelectedHeroId() {
    return selectedHeroId;
  }

  function getSelectedVisualStyle() {
    return selectedVisualStyle;
  }

  function resolveVisualStyleForHero(heroId, explicitStyle) {
    const hId = String(heroId || selectedHeroId || 'knight').toLowerCase();
    if (explicitStyle && VALID_VISUAL_STYLES.has(String(explicitStyle).toLowerCase())) {
      return normalizeVisualStyleId(explicitStyle);
    }
    if (visualStyleByHero[hId]) {
      return normalizeVisualStyleId(visualStyleByHero[hId]);
    }
    if (typeof externalHeroesMod?.getHeroVisualStyle === 'function') {
      try {
        return normalizeVisualStyleId(externalHeroesMod.getHeroVisualStyle(hId));
      } catch {
        // Ignore transient external getter failures and fall back cleanly.
      }
    }
    return 'hd_tactics';
  }

  function renderHeroPortrait(heroId, visualStyle, opts = {}) {
    const hId = String(heroId || cache.heroId || 'knight').toLowerCase();
    const vStyle = resolveVisualStyleForHero(hId, visualStyle);
    const svg = HERO_PORTRAITS[hId] || HERO_PORTRAITS.knight;

    if (dom.heroPortraitFallback) {
      dom.heroPortraitFallback.innerHTML = svg;
    } else if (dom.heroPortrait && !dom.heroPortraitCanvas) {
      dom.heroPortrait.innerHTML = svg;
    }

    const drawn = drawOrganicPreviewOnCanvas(dom.heroPortraitCanvas, externalOrganicMod, hId, vStyle, {
      dir: 'S',
      animMode: opts.animMode || 'idle',
      clock: Number(opts.clock) || 0,
      weaponStance: opts.weaponStance || cache.weaponStance || undefined,
      rarity: opts.rarity || undefined,
      gearVisuals: opts.gearVisuals || undefined,
    });

    if (dom.heroPortraitCanvas) {
      dom.heroPortraitCanvas.classList.toggle('is-hidden', !drawn);
    }
    if (dom.heroPortraitFallback) {
      dom.heroPortraitFallback.classList.toggle('is-hidden', drawn);
    }
    if (drawn) {
      cache.organicReadyRendered = true;
    }
  }

  function renderSelectModelCanvases(clockSec = selectPreviewClock) {
    if (!dom.selectModelCards) return;
    const stageEls = dom.selectModelCards.querySelectorAll('[data-visual-style]');
    const hId = selectedHeroId || 'knight';
    const stance = DEFAULT_HEROES[hId]?.defaultStance;
    for (const card of stageEls) {
      const styleId = card.dataset.visualStyle;
      const canvas = card.querySelector('.model-preview-canvas');
      const fallbackEl = card.querySelector('.model-card-fallback');
      const drawn = drawOrganicPreviewOnCanvas(canvas, externalOrganicMod, hId, styleId, {
        dir: 'S',
        animMode: 'idle',
        clock: clockSec,
        weaponStance: stance,
      });
      if (canvas) canvas.classList.toggle('is-hidden', !drawn);
      if (fallbackEl) fallbackEl.classList.toggle('is-hidden', drawn);
    }
  }

  function stopSelectPreviewLoop() {
    if (selectPreviewTimer) {
      clearInterval(selectPreviewTimer);
      selectPreviewTimer = null;
    }
  }

  function startSelectPreviewLoop() {
    stopSelectPreviewLoop();
    if (!dom.selectOverlay?.classList.contains('is-open')) return;
    selectPreviewTimer = setInterval(() => {
      if (!dom.selectOverlay?.classList.contains('is-open')) {
        stopSelectPreviewLoop();
        return;
      }
      selectPreviewClock += 0.14;
      if (externalOrganicMod) {
        renderSelectModelCanvases(selectPreviewClock);
      }
    }, 140);
  }

  function ensureExternalUiModules() {
    if (
      externalOrganicMod &&
      externalHeroesMod &&
      externalStorageMod &&
      externalInventoryMod &&
      externalRendererMod
    ) {
      return Promise.resolve({
        organicSprites: externalOrganicMod,
        heroes: externalHeroesMod,
        storage: externalStorageMod,
        inventory: externalInventoryMod,
        renderer: externalRendererMod,
      });
    }
    if (externalModulesLoading) return externalModulesLoading;
    externalModulesLoading = Promise.all([
      externalOrganicMod
        ? Promise.resolve(externalOrganicMod)
        : import('../engine/organicSprites.js').catch(() => null),
      externalHeroesMod
        ? Promise.resolve(externalHeroesMod)
        : import('../game/heroes.js').catch(() => null),
      externalStorageMod
        ? Promise.resolve(externalStorageMod)
        : import('../game/storage.js').catch(() => null),
      externalInventoryMod
        ? Promise.resolve(externalInventoryMod)
        : import('../game/inventory.js').catch(() => null),
      externalRendererMod
        ? Promise.resolve(externalRendererMod)
        : import('../engine/renderer.js').catch(() => null),
    ])
      .then(([organicMod, heroesMod, storageMod, inventoryMod, rendererMod]) => {
        const organicNewlyReady = !externalOrganicMod && Boolean(organicMod);
        const heroesNewlyReady = !externalHeroesMod && Boolean(heroesMod);
        const storageNewlyReady = !externalStorageMod && Boolean(storageMod);
        const inventoryNewlyReady = !externalInventoryMod && Boolean(inventoryMod);
        const rendererNewlyReady = !externalRendererMod && Boolean(rendererMod);
        if (organicMod) externalOrganicMod = organicMod;
        if (heroesMod) externalHeroesMod = heroesMod;
        if (storageMod) externalStorageMod = storageMod;
        if (inventoryMod) externalInventoryMod = inventoryMod;
        if (rendererMod) externalRendererMod = rendererMod;
        externalModulesLoading = null;

        if ((organicNewlyReady || heroesNewlyReady) && dom.selectOverlay?.classList.contains('is-open')) {
          if (heroesNewlyReady && !visualStyleByHero[selectedHeroId]) {
            selectedVisualStyle = resolveVisualStyleForHero(selectedHeroId);
          }
          renderVisualStepSection(selectedHeroId, selectedVisualStyle, { pulse: false });
        }
        if (storageNewlyReady && dom.mouseOverlay?.classList.contains('is-open') && activeControlsTab === 'xbox') {
          currentGamepadBinds = normalizeGamepadBindsLocal(currentGamepadBinds);
          renderXboxBindRows();
        }
        if (inventoryNewlyReady) {
          if (dom.inventoryOverlay?.classList.contains('is-open')) {
            renderInventoryContents(lastInvState || {}, true);
          }
          if (dom.npcOverlay?.classList.contains('is-open')) {
            renderNpcModalContents(lastNpcState || {});
          }
        }
        if (rendererNewlyReady && lastMinimapData && dom.minimapCanvas) {
          drawMinimap(lastMinimapData, { minimapGuide: latestMinimapGuide });
        }
        if (organicNewlyReady || heroesNewlyReady) {
          const nextInGameStyle = resolveVisualStyleForHero(cache.heroId, activeVisualStyle);
          activeVisualStyle = nextInGameStyle;
          cache.visualStyle = nextInGameStyle;
          renderHeroPortrait(cache.heroId, nextInGameStyle, {
            weaponStance: cache.weaponStance,
          });
        }
        return {
          organicSprites: externalOrganicMod,
          heroes: externalHeroesMod,
          storage: externalStorageMod,
          inventory: externalInventoryMod,
          renderer: externalRendererMod,
        };
      })
      .catch(() => {
        externalModulesLoading = null;
        return {
          organicSprites: externalOrganicMod,
          heroes: externalHeroesMod,
          storage: externalStorageMod,
          inventory: externalInventoryMod,
          renderer: externalRendererMod,
        };
      });
    return externalModulesLoading;
  }

  function applySelectModalTheme(heroId) {
    if (!dom.selectModal) return;
    dom.selectModal.classList.remove(
      'hero-theme-knight',
      'hero-theme-mage',
      'hero-theme-ranger',
      'hero-theme-paladin',
      'hero-theme-necromancer',
      'hero-theme-cleric'
    );
    const hId = String(heroId || 'knight').toLowerCase();
    const cls = DEFAULT_HEROES[hId] ? `hero-theme-${hId}` : 'hero-theme-knight';
    dom.selectModal.classList.add(cls);
  }

  function updateSelectSummaryBar(heroId, styleId) {
    const hId = String(heroId || 'knight').toLowerCase();
    const sId = normalizeVisualStyleId(styleId);
    const heroName = DEFAULT_HEROES[hId]?.name || hId.toUpperCase();
    if (dom.selectVisualHeroName) {
      dom.selectVisualHeroName.textContent = heroName;
    }
    if (dom.selectChoicePill) {
      const models = resolveModelListAndDescriptions(hId, externalOrganicMod, externalHeroesMod);
      const chosenModel = models.find((m) => m.id === sId) || models[0];
      dom.selectChoicePill.textContent = `${heroName} · ${chosenModel?.title || sId}`;
    }
  }

  function applyVisualStyleHighlight(styleId) {
    const normalized = normalizeVisualStyleId(styleId);
    selectedVisualStyle = normalized;
    if (!dom.selectModelCards) return normalized;
    const cards = dom.selectModelCards.querySelectorAll('[data-visual-style]');
    for (const card of cards) {
      const match = card.dataset.visualStyle === normalized;
      card.classList.toggle('is-selected', match);
      card.setAttribute('aria-selected', match ? 'true' : 'false');
    }
    return normalized;
  }

  function renderVisualStepSection(heroId, styleId, opts = {}) {
    const hId = String(heroId || selectedHeroId || 'knight').toLowerCase();
    const resolvedStyle = resolveVisualStyleForHero(hId, styleId);
    selectedVisualStyle = resolvedStyle;
    applySelectModalTheme(hId);
    if (dom.selectModelCards) {
      dom.selectModelCards.innerHTML = renderModelCardsMarkup(
        hId,
        resolvedStyle,
        externalOrganicMod,
        externalHeroesMod
      );
      renderSelectModelCanvases(selectPreviewClock);
    }
    updateSelectSummaryBar(hId, resolvedStyle);
    if (dom.selectVisualStep) {
      dom.selectVisualStep.classList.toggle('is-step-focused', Boolean(opts.pulse));
    }
    if (dom.selectStepPill1 && dom.selectStepPill2) {
      const step2Active = Boolean(opts.pulse);
      dom.selectStepPill1.classList.toggle('is-active', !step2Active);
      dom.selectStepPill1.classList.toggle('is-ready', step2Active);
      dom.selectStepPill2.classList.toggle('is-active', step2Active);
      dom.selectStepPill2.classList.toggle('is-ready', !step2Active);
    }
  }

  function applySelectHighlight(heroId) {
    selectedHeroId = heroId;
    if (!dom.selectCards) return;
    const cards = dom.selectCards.querySelectorAll('[data-hero-id]');
    for (const card of cards) {
      const match = card.dataset.heroId === heroId;
      card.classList.toggle('is-selected', match);
      card.setAttribute('aria-selected', match ? 'true' : 'false');
    }
  }

  function selectHeroStep1(heroId, opts = {}) {
    const hId = String(heroId || selectedHeroId || 'knight').toLowerCase();
    applySelectHighlight(hId);
    const nextStyle = resolveVisualStyleForHero(hId, opts.visualStyle);
    renderVisualStepSection(hId, nextStyle, { pulse: opts.pulseStep2 !== false });
    if (opts.focusStep2 && dom.selectModelCards) {
      const selectedModelEl = dom.selectModelCards.querySelector('.model-card.is-selected') ||
        dom.selectModelCards.querySelector('[data-visual-style]');
      selectedModelEl?.focus?.();
    }
    ensureExternalUiModules();
  }

  function setSelectedVisualStyle(styleId, heroId) {
    const targetHeroId = String(heroId || selectedHeroId || cache.heroId || 'knight').toLowerCase();
    const resolved = normalizeVisualStyleId(styleId);
    visualStyleByHero[targetHeroId] = resolved;
    if (targetHeroId === selectedHeroId) {
      applyVisualStyleHighlight(resolved);
      updateSelectSummaryBar(targetHeroId, resolved);
    }
    if (targetHeroId === cache.heroId) {
      activeVisualStyle = resolved;
      cache.visualStyle = resolved;
      cache.portraitSig = `${targetHeroId}|${resolved}|${cache.weaponStance}`;
      renderHeroPortrait(targetHeroId, resolved, { weaponStance: cache.weaponStance });
    }
    return resolved;
  }

  function selectVisualStyleFromUI(styleId) {
    const resolved = setSelectedVisualStyle(styleId, selectedHeroId);
    if (dom.selectVisualStep) {
      dom.selectVisualStep.classList.add('is-step-focused');
    }
    if (dom.selectStepPill2) {
      dom.selectStepPill1?.classList.remove('is-active');
      dom.selectStepPill1?.classList.add('is-ready');
      dom.selectStepPill2.classList.add('is-active');
      dom.selectStepPill2.classList.remove('is-ready');
    }
    callbacks.onSelectVisualStyle?.(resolved, selectedHeroId);
    return resolved;
  }

  function syncStanceButton(heroId, rawStance) {
    if (!dom.btnStance) return;
    const hId = String(heroId || cache.heroId || 'knight').toLowerCase();
    const stanceVal = rawStance != null ? String(rawStance).toLowerCase() : '';
    const isStanceHero =
      hId === 'paladin' || hId === 'necromancer' || hId === 'cleric' || Boolean(stanceVal);

    dom.btnStance.classList.toggle('is-hidden', !isStanceHero);
    dom.btnStance.setAttribute('aria-hidden', isStanceHero ? 'false' : 'true');
    if (!isStanceHero) return;

    let labelText = stanceVal ? stanceVal.toUpperCase().replace(/_/g, '+') : 'STANCE';
    let isAlt = false;
    let tooltip = 'Swap Weapon Stance (X)';
    let canonicalStance = stanceVal || 'default';

    if (hId === 'paladin') {
      isAlt = stanceVal === 'sword_shield' || stanceVal === 'sword-shield' || stanceVal === 'shield';
      canonicalStance = isAlt ? 'sword_shield' : 'hammer';
      labelText = isAlt ? 'SWORD+SHIELD' : '2H HAMMER';
      tooltip = isAlt
        ? 'Sword+Shield Stance (+15% Atk Spd, +12% Move, +15% Mitigation) · [X] 2H Hammer'
        : '2H Celestial Hammer Stance (+18% Melee Dmg, +30% Posture) · [X] Sword+Shield';
    } else if (hId === 'necromancer') {
      isAlt = stanceVal === 'staff';
      canonicalStance = isAlt ? 'staff' : 'scythe';
      labelText = isAlt ? 'STAFF+ORB' : '2H SCYTHE';
      tooltip = isAlt
        ? 'Ossuary Staff + Phylactery (+15% Bolt Speed, +2s Curse) · [X] 2H Scythe'
        : '2H Bone Scythe (+15% Soul Harvest Reach & Detonation) · [X] Staff+Orb';
    } else if (hId === 'cleric') {
      isAlt = stanceVal === 'censer';
      canonicalStance = isAlt ? 'censer' : 'holy_bow';
      labelText = isAlt ? 'SUN CENSER' : 'HOLY BOW';
      tooltip = isAlt
        ? 'Solar Sun-Censer + Chalice (+20% Sanctuary Heal) · [X] Holy Bow'
        : 'Hard-Light Holy Bow (+15% Solar Piercer Dmg & Fast Arrows) · [X] Sun Censer';
    }

    dom.btnStance.classList.remove(
      'stance-paladin',
      'stance-necromancer',
      'stance-cleric',
      'is-primary-stance',
      'is-alt-stance',
      'is-hammer',
      'is-sword-shield'
    );
    if (hId === 'paladin' || hId === 'necromancer' || hId === 'cleric') {
      dom.btnStance.classList.add(`stance-${hId}`);
    }
    dom.btnStance.classList.add(isAlt ? 'is-alt-stance' : 'is-primary-stance');
    if (hId === 'paladin') {
      dom.btnStance.classList.add(isAlt ? 'is-sword-shield' : 'is-hammer');
    }
    dom.btnStance.dataset.stance = canonicalStance;
    dom.btnStance.setAttribute('aria-pressed', isAlt ? 'true' : 'false');
    if (dom.btnStance.title !== tooltip) {
      dom.btnStance.title = tooltip;
    }
    if (dom.stanceLabel && dom.stanceLabel.textContent !== labelText) {
      dom.stanceLabel.textContent = labelText;
    }
  }

  function applyHeroTheme(meta) {
    activeHeroMeta = meta;
    activeSlotsMeta = buildFiveSlots(meta);
    selectedHeroId = meta.id;
    cache.heroId = meta.id;
    cache.resourceLabel = meta.resourceLabel;
    const nextStyle = resolveVisualStyleForHero(meta.id, meta.visualStyle);
    activeVisualStyle = nextStyle;
    cache.visualStyle = nextStyle;
    if (meta.defaultStance != null) {
      cache.weaponStance = String(meta.defaultStance).toLowerCase();
    }

    if (dom.hudOverlay) {
      dom.hudOverlay.classList.remove(
        'hero-knight',
        'hero-mage',
        'hero-ranger',
        'hero-paladin',
        'hero-necromancer',
        'hero-cleric'
      );
      const heroTheme =
        meta.id === 'mage'
          ? 'hero-mage'
          : meta.id === 'ranger'
            ? 'hero-ranger'
            : meta.id === 'paladin'
              ? 'hero-paladin'
              : meta.id === 'necromancer'
                ? 'hero-necromancer'
                : meta.id === 'cleric'
                  ? 'hero-cleric'
                  : 'hero-knight';
      dom.hudOverlay.classList.add(heroTheme);
    }
    syncStanceButton(meta.id, meta.defaultStance);
    cache.portraitSig = `${meta.id}|${nextStyle}|${cache.weaponStance}`;
    renderHeroPortrait(meta.id, nextStyle, { weaponStance: cache.weaponStance });
    ensureExternalUiModules();
    if (dom.heroName) {
      dom.heroName.textContent = meta.name;
    }
    if (dom.resourceLabel) {
      dom.resourceLabel.textContent = meta.resourceLabel;
    }
    if (dom.defenseBadge) {
      dom.defenseBadge.textContent = meta.defenseLabel;
    }

    const shortRes = shortResourceTag(meta.resourceLabel);
    for (let i = 0; i < actionSlots.length; i++) {
      const slotDom = actionSlots[i];
      const slotMeta = activeSlotsMeta[i];
      if (!slotMeta) continue;
      slotDom.el.dataset.actionKey = slotMeta.key;
      slotDom.el.title = slotMeta.desc || slotMeta.name;
      if (slotDom.keyEl) slotDom.keyEl.textContent = slotMeta.key;
      if (slotDom.nameEl) slotDom.nameEl.textContent = slotMeta.name;
      if (slotDom.costEl) {
        slotDom.costEl.textContent = slotMeta.cost > 0 ? `${slotMeta.cost} ${shortRes}` : '';
      }
    }
    applyMouseBadgesToActionBar();
    if (dom.mouseOverlay?.classList.contains('is-open')) {
      renderMouseBindRows();
    }
  }

  function applyMouseBadgesToActionBar() {
    for (let i = 0; i < actionSlots.length; i++) {
      const slotDom = actionSlots[i];
      if (!slotDom.mouseBadgeEl) continue;
      const slotKey = String(slotDom.el.dataset.actionKey || activeSlotsMeta[i]?.key || SLOT_KEYS[i]);
      const matched = MOUSE_BUTTON_ROWS
        .filter((row) => currentMouseBinds[row.key] === slotKey)
        .map((row) => row.badge);
      const text = matched.join('/');
      if (slotDom.mouseBadgeEl.textContent !== text) {
        slotDom.mouseBadgeEl.textContent = text;
      }
    }
  }

  function normalizeGamepadBindsLocal(raw) {
    if (typeof externalStorageMod?.sanitizeGamepadBinds === 'function') {
      return externalStorageMod.sanitizeGamepadBinds(raw);
    }
    const base = externalStorageMod?.DEFAULT_GAMEPAD_BINDS || FALLBACK_GAMEPAD_BINDS;
    const next = { ...base };
    if (raw && typeof raw === 'object') {
      for (const { key } of XBOX_ACTION_ROWS) {
        const v = raw[key];
        if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 15) {
          next[key] = v;
        } else if (typeof v === 'string' && v.trim() !== '') {
          const n = Number(v.trim());
          if (Number.isInteger(n) && n >= 0 && n <= 15) {
            next[key] = n;
          }
        }
      }
    }
    return next;
  }

  function formatXboxButtonText(btnIndex) {
    if (typeof externalStorageMod?.formatGamepadButton === 'function') {
      return externalStorageMod.formatGamepadButton(btnIndex);
    }
    if (typeof btnIndex === 'number' && Number.isInteger(btnIndex) && btnIndex >= 0 && btnIndex <= 15) {
      const labels = externalStorageMod?.GAMEPAD_BUTTON_LABELS || FALLBACK_GAMEPAD_BUTTON_LABELS;
      return labels[btnIndex] || `Btn ${btnIndex}`;
    }
    return '—';
  }

  function renderGamepadStatusUI() {
    const connected = Boolean(currentGamepadStatus.connected);
    const padName = currentGamepadStatus.name || 'Xbox Wireless Controller';
    if (dom.gamepadPill) {
      dom.gamepadPill.classList.toggle('is-hidden', !connected);
      if (connected && currentGamepadStatus.name) {
        const pillTitle = `Xbox Controller: ${currentGamepadStatus.name}`;
        if (dom.gamepadPill.title !== pillTitle) dom.gamepadPill.title = pillTitle;
      }
    }
    if (dom.gamepadStatusPill) {
      dom.gamepadStatusPill.classList.toggle('is-connected', connected);
      const nextText = connected
        ? `Xbox conectado: ${padName}`
        : 'Nenhum controle detectado — conecte e aperte um botão';
      if (dom.gamepadStatusPill.textContent !== nextText) {
        dom.gamepadStatusPill.textContent = nextText;
      }
    }
  }

  function setGamepadStatus(status) {
    const nextConnected = Boolean(status && status.connected);
    const nextName = status && status.name ? String(status.name).trim() : '';
    if (
      nextConnected === currentGamepadStatus.connected &&
      nextName === currentGamepadStatus.name
    ) {
      return;
    }
    currentGamepadStatus = { connected: nextConnected, name: nextName };
    renderGamepadStatusUI();
  }

  function renderXboxCaptureSection() {
    const capturing = Boolean(capturingXboxAction);
    const activeActionMeta = capturing
      ? XBOX_ACTION_ROWS.find((r) => r.key === capturingXboxAction)
      : null;

    if (dom.xboxCaptureBox) {
      dom.xboxCaptureBox.classList.toggle('is-capturing', capturing);
    }
    if (dom.btnXboxCancelCapture) {
      dom.btnXboxCancelCapture.classList.toggle('is-hidden', !capturing);
    }
    if (dom.xboxCapturePrompt) {
      if (capturing && activeActionMeta) {
        dom.xboxCapturePrompt.textContent =
          `[${activeActionMeta.label}] Aperte um botão no controle Xbox (ou escolha abaixo / Esc cancela)...`;
      } else {
        dom.xboxCapturePrompt.textContent =
          lastXboxCaptureFeedback ||
          'Clique em uma ação acima para remapear no controle Xbox ou selecionar um botão.';
      }
    }
    if (dom.xboxButtonChips) {
      dom.xboxButtonChips.classList.toggle('is-hidden', !capturing);
      if (capturing) {
        const currentBtnIdx = currentGamepadBinds[capturingXboxAction];
        const btnOwners = new Map();
        for (const row of XBOX_ACTION_ROWS) {
          btnOwners.set(currentGamepadBinds[row.key], row.label);
        }
        dom.xboxButtonChips.innerHTML = XBOX_CHIP_LABELS.map((chipLabel, idx) => {
          const ownerLabel = btnOwners.get(idx);
          const isCurrent = idx === currentBtnIdx;
          const isInUse = !isCurrent && Boolean(ownerLabel);
          const cls = `xbox-chip-btn${isCurrent ? ' is-current' : isInUse ? ' is-in-use' : ''}`;
          const fullLabel = formatXboxButtonText(idx);
          const title = isCurrent
            ? `${fullLabel} (atual)`
            : isInUse
              ? `${fullLabel} — atribuído a ${ownerLabel} (irá trocar)`
              : `Atribuir ${fullLabel}`;
          return `
            <button
              type="button"
              class="${cls}"
              data-xbox-chip="${idx}"
              title="${escapeHtml(title)}"
            >
              ${escapeHtml(chipLabel)}
            </button>
          `;
        }).join('');
      } else {
        dom.xboxButtonChips.innerHTML = '';
      }
    }
  }

  function renderXboxBindRows() {
    renderGamepadStatusUI();
    if (dom.xboxBindRows) {
      dom.xboxBindRows.innerHTML = XBOX_ACTION_ROWS.map((row) => {
        const btnIdx = currentGamepadBinds[row.key];
        const isCapturing = capturingXboxAction === row.key;
        const btnLabel = isCapturing ? 'APERTE...' : formatXboxButtonText(btnIdx);
        return `
          <button
            type="button"
            class="xbox-row${isCapturing ? ' is-capturing' : ''}"
            data-xbox-action="${escapeHtml(row.key)}"
            role="listitem"
            aria-pressed="${isCapturing ? 'true' : 'false'}"
            title="Clique para remapear ${escapeHtml(row.label)}"
          >
            <span class="xbox-row-meta">
              <span class="xbox-row-label">${escapeHtml(row.label)}</span>
              <span class="xbox-row-sub">${escapeHtml(row.sub)}</span>
            </span>
            <span class="xbox-btn-pill">${escapeHtml(btnLabel)}</span>
          </button>
        `;
      }).join('');
    }
    renderXboxCaptureSection();
  }

  function assignXboxButton(actionKey, rawBtnIndex) {
    if (!XBOX_ACTION_KEY_SET.has(actionKey)) return false;
    const btnIndex = Number(rawBtnIndex);
    if (!Number.isInteger(btnIndex) || btnIndex < 0 || btnIndex > 15) return false;

    const actionMeta = XBOX_ACTION_ROWS.find((r) => r.key === actionKey);
    const prevBtn = currentGamepadBinds[actionKey];
    const next = { ...currentGamepadBinds };
    let swappedLabel = '';
    for (const row of XBOX_ACTION_ROWS) {
      if (row.key !== actionKey && next[row.key] === btnIndex) {
        next[row.key] = prevBtn;
        swappedLabel = row.label;
        break;
      }
    }
    next[actionKey] = btnIndex;
    currentGamepadBinds = normalizeGamepadBindsLocal(next);
    capturingXboxAction = null;

    const newBtnLabel = formatXboxButtonText(btnIndex);
    if (swappedLabel) {
      lastXboxCaptureFeedback = `Trocado: ${actionMeta?.label || actionKey} → ${newBtnLabel} (${swappedLabel} → ${formatXboxButtonText(prevBtn)})`;
    } else {
      lastXboxCaptureFeedback = `Atribuído: ${actionMeta?.label || actionKey} → ${newBtnLabel}`;
    }

    renderXboxBindRows();
    callbacks.onChangeGamepadBinds?.({ ...currentGamepadBinds });
    return true;
  }

  function setGamepadBinds(binds) {
    currentGamepadBinds = normalizeGamepadBindsLocal(binds);
    if (dom.mouseOverlay?.classList.contains('is-open') && activeControlsTab === 'xbox') {
      renderXboxBindRows();
    }
  }

  function isGamepadCapturing() {
    return Boolean(
      dom.mouseOverlay?.classList.contains('is-open') &&
      activeControlsTab === 'xbox' &&
      capturingXboxAction
    );
  }

  function applyCapturedGamepadButton(buttonIndex) {
    if (!isGamepadCapturing()) return false;
    return assignXboxButton(capturingXboxAction, buttonIndex);
  }

  function setControlsTab(tabId) {
    const nextTab = tabId === 'xbox' ? 'xbox' : 'mouse';
    if (nextTab !== 'xbox') {
      capturingXboxAction = null;
      lastXboxCaptureFeedback = '';
    }
    activeControlsTab = nextTab;

    if (dom.tabControlsMouse) {
      const active = nextTab === 'mouse';
      dom.tabControlsMouse.classList.toggle('is-active', active);
      dom.tabControlsMouse.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    if (dom.tabControlsXbox) {
      const active = nextTab === 'xbox';
      dom.tabControlsXbox.classList.toggle('is-active', active);
      dom.tabControlsXbox.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    if (dom.controlsPanelMouse) {
      dom.controlsPanelMouse.classList.toggle('is-hidden', nextTab !== 'mouse');
    }
    if (dom.controlsPanelXbox) {
      dom.controlsPanelXbox.classList.toggle('is-hidden', nextTab !== 'xbox');
    }
    if (dom.controlsFooterHint) {
      dom.controlsFooterHint.textContent =
        nextTab === 'xbox'
          ? 'Esc cancela captura · Done fecha e salva'
          : 'Escape or Done saves and returns to arena';
    }
    if (nextTab === 'xbox') {
      renderXboxBindRows();
    } else {
      renderMouseBindRows();
    }
  }

  function renderMouseBindRows() {
    if (!dom.mouseBindRows) return;
    const options = [
      ...activeSlotsMeta.map((slot, idx) => ({
        value: String(slot.key || idx + 1),
        label: `${slot.key || idx + 1} · ${slot.name}`,
      })),
      { value: 'none', label: 'Off' },
    ];

    dom.mouseBindRows.innerHTML = MOUSE_BUTTON_ROWS.map((row) => {
      const currentVal = currentMouseBinds[row.key] || 'none';
      const optsHtml = options
        .map(
          (opt) =>
            `<option value="${escapeHtml(opt.value)}"${currentVal === opt.value ? ' selected' : ''}>${escapeHtml(opt.label)}</option>`
        )
        .join('');
      return `
        <div class="mouse-row">
          <span class="mouse-btn-badge">${escapeHtml(row.badge)}</span>
          <div class="mouse-btn-meta">
            <span class="mouse-btn-label">${escapeHtml(row.label)}</span>
            <span class="mouse-btn-hint">${escapeHtml(row.hint)}</span>
          </div>
          <select class="mouse-select" data-mouse-button="${escapeHtml(row.key)}" aria-label="${escapeHtml(row.label)} skill binding">
            ${optsHtml}
          </select>
        </div>
      `;
    }).join('');
  }

  function setMouseBinds(binds) {
    currentMouseBinds = normalizeMouseBinds(binds);
    applyMouseBadgesToActionBar();
    if (dom.mouseOverlay?.classList.contains('is-open')) {
      renderMouseBindRows();
    }
  }

  function openMenu(notify = true) {
    hideTitle();
    hideSelect();
    closeMouseConfig();
    closeWorldMap(false);
    closeInventory(false);
    closeNpcModal(false);
    closeStashModal(false);
    const wasOpen = Boolean(dom.menuOverlay?.classList.contains('is-open'));
    if (dom.menuOverlay) {
      dom.menuOverlay.classList.add('is-open');
      dom.menuOverlay.setAttribute('aria-hidden', 'false');
      focusDialog(dom.menuOverlay);
    }
    if (notify && !wasOpen) {
      callbacks.onOpenMenu?.(true);
    }
  }

  function closeMenu(notify = true) {
    const wasOpen = Boolean(dom.menuOverlay?.classList.contains('is-open'));
    if (dom.menuOverlay) {
      releaseDialogFocus(dom.menuOverlay);
      dom.menuOverlay.classList.remove('is-open');
      dom.menuOverlay.setAttribute('aria-hidden', 'true');
    }
    if (notify && wasOpen) {
      callbacks.onOpenMenu?.(false);
      callbacks.onCloseMenu?.();
    }
  }

  function isMenuOpen() {
    return Boolean(dom.menuOverlay?.classList.contains('is-open'));
  }

  function openMouseConfig(initialTab) {
    hideTitle();
    hideSelect();
    closeMenu(false);
    closeWorldMap(false);
    closeInventory(false);
    closeNpcModal(false);
    closeStashModal(false);
    capturingXboxAction = null;
    lastXboxCaptureFeedback = '';
    ensureExternalUiModules();
    setControlsTab(initialTab === 'xbox' ? 'xbox' : activeControlsTab);
    const wasOpen = Boolean(dom.mouseOverlay?.classList.contains('is-open'));
    if (dom.mouseOverlay) {
      dom.mouseOverlay.classList.add('is-open');
      dom.mouseOverlay.setAttribute('aria-hidden', 'false');
    }
    if (!wasOpen) {
      callbacks.onOpenMouseConfig?.(true);
    }
  }

  function closeMouseConfig() {
    capturingXboxAction = null;
    lastXboxCaptureFeedback = '';
    const wasOpen = Boolean(dom.mouseOverlay?.classList.contains('is-open'));
    if (dom.mouseOverlay) {
      dom.mouseOverlay.classList.remove('is-open');
      dom.mouseOverlay.setAttribute('aria-hidden', 'true');
    }
    if (wasOpen) {
      callbacks.onOpenMouseConfig?.(false);
    }
  }

  function renderMapCanvas(canvas, data, isWorldMap = false) {
    if (!canvas || !data || typeof canvas.getContext !== 'function') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width || 160;
    const ch = canvas.height || 120;
    const worldW = Math.max(1, Number(data.worldWidth ?? data.width) || 3072);
    const worldH = Math.max(1, Number(data.worldHeight ?? data.height) || 2304);

    ctx.fillStyle = '#090c14';
    ctx.fillRect(0, 0, cw, ch);

    const colors = data.minimapColors || data.colors;
    const cols = Number(data.cols) || 96;
    const rows = Number(data.rows) || 72;
    if (colors && colors.length >= cols * rows && typeof document !== 'undefined' && document.createElement) {
      if (!terrainOffscreen) {
        terrainOffscreen = document.createElement('canvas');
      }
      if (terrainOffscreen.width !== cols || terrainOffscreen.height !== rows) {
        terrainOffscreen.width = cols;
        terrainOffscreen.height = rows;
      }
      const offCtx = terrainOffscreen.getContext?.('2d');
      if (offCtx) {
        const img = offCtx.createImageData(cols, rows);
        const px = img.data;
        for (let i = 0; i < cols * rows; i++) {
          const c = colors[i] >>> 0;
          const j = i * 4;
          px[j] = c & 0xff;
          px[j + 1] = (c >>> 8) & 0xff;
          px[j + 2] = (c >>> 16) & 0xff;
          px[j + 3] = 255;
        }
        offCtx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(terrainOffscreen, 0, 0, cw, ch);
      }
    } else if (Array.isArray(data.regions)) {
      for (const r of data.regions) {
        if (r.x0 == null || r.z0 == null || r.x1 == null || r.z1 == null) continue;
        const rx = (r.x0 / worldW) * cw;
        const ry = (r.z0 / worldH) * ch;
        const rw = Math.max(2, ((r.x1 - r.x0) / worldW) * cw);
        const rh = Math.max(2, ((r.z1 - r.z0) / worldH) * ch);
        ctx.fillStyle = r.color || 'rgba(46, 62, 92, 0.38)';
        ctx.fillRect(rx, ry, rw, rh);
      }
    }

    const toPx = (wx, wz) => ({
      x: Math.round((clamp(Number(wx) || 0, 0, worldW) / worldW) * cw),
      y: Math.round((clamp(Number(wz) || 0, 0, worldH) / worldH) * ch),
    });

    if (isWorldMap && Array.isArray(data.regions)) {
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const r of data.regions) {
        if (r.x0 == null || r.z0 == null || r.x1 == null || r.z1 == null) continue;
        const name = String(r.name || '');
        if (!name) continue;
        const cx = ((r.x0 + r.x1) * 0.5 / worldW) * cw;
        const spanZ = r.z1 - r.z0;
        const labelWz = r.z0 < worldH * 0.35
          ? r.z0 + Math.min(135, spanZ * 0.14)
          : r.z1 - Math.min(140, spanZ * 0.14);
        const cy = (labelWz / worldH) * ch;
        const tw = ctx.measureText(name).width + 10;
        ctx.fillStyle = 'rgba(7, 9, 16, 0.72)';
        ctx.fillRect(Math.round(cx - tw * 0.5), Math.round(cy - 8), Math.round(tw), 16);
        ctx.fillStyle = 'rgba(246, 232, 198, 0.94)';
        ctx.fillText(name, cx, cy);
      }
    }

    if (Array.isArray(data.chests)) {
      const sz = isWorldMap ? 5 : 3;
      for (const chst of data.chests) {
        if (chst?.opened) continue;
        const p = toPx(chst.wx, chst.wz);
        ctx.fillStyle = '#05060a';
        ctx.fillRect(p.x - 1, p.y - 1, sz + 2, sz + 2);
        ctx.fillStyle = '#ffd257';
        ctx.fillRect(p.x, p.y, sz, sz);
      }
    }

    // Campfires and dungeon entrances are overworld positions: inside a dungeon they would be ghosts
    const campfires = data.inDungeon ? [] : data.campfires || [];
    for (const cf of campfires) {
      const p = toPx(cf.wx, cf.wz);
      const r = isWorldMap ? 5 : 3;
      ctx.fillStyle = '#05060a';
      ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
      ctx.fillStyle = cf.unlocked === false ? '#656c80' : '#ff9a36';
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }

    const dungeons = data.inDungeon ? [] : data.dungeons || data.dungeonEntrances || [];
    for (const dg of dungeons) {
      const p = toPx(dg.wx, dg.wz);
      const r = isWorldMap ? 6 : 4;
      ctx.fillStyle = '#05060a';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r - 1);
      ctx.lineTo(p.x + r + 1, p.y);
      ctx.lineTo(p.x, p.y + r + 1);
      ctx.lineTo(p.x - r - 1, p.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = dg.cleared ? '#4be08a' : '#b46cff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x + r, p.y);
      ctx.lineTo(p.x, p.y + r);
      ctx.lineTo(p.x - r, p.y);
      ctx.closePath();
      ctx.fill();
    }

    if (data.portal && data.portal.active !== false) {
      const p = toPx(data.portal.wx, data.portal.wz);
      ctx.strokeStyle = '#63e6ff';
      ctx.lineWidth = isWorldMap ? 2 : 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isWorldMap ? 6 : 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (Array.isArray(data.npcs)) {
      for (const npc of data.npcs) {
        if (!npc) continue;
        const p = toPx(npc.wx, npc.wz);
        const role = String(npc.role || npc.id || npc.name || '').toLowerCase();
        const color = role.includes('blacksmith') || role.includes('garin')
          ? '#ff9c42'
          : role.includes('alchemist') || role.includes('lyra')
            ? '#3de0c8'
            : '#ffd66b';
        const r = isWorldMap ? 3.5 : 2;
        ctx.fillStyle = '#05060a';
        ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
        ctx.fillStyle = color;
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
        ctx.fillStyle = '#fff5cf';
        ctx.fillRect(p.x - 1, p.y - r, 2, 1);
      }
    }

    const stashMarker = data.stash || data.stashChest;
    if (stashMarker && stashMarker.wx != null && stashMarker.wz != null) {
      const p = toPx(stashMarker.wx, stashMarker.wz);
      const r = isWorldMap ? 3.5 : 2;
      ctx.fillStyle = '#05060a';
      ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
      ctx.fillStyle = '#f5c74c';
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }

    const bossShrineMarker = data.bossShrine || data.shrine;
    if (bossShrineMarker && bossShrineMarker.wx != null && bossShrineMarker.wz != null) {
      const p = toPx(bossShrineMarker.wx, bossShrineMarker.wz);
      const r = isWorldMap ? 4.5 : 2.5;
      ctx.strokeStyle = '#ff4d7d';
      ctx.lineWidth = isWorldMap ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd66b';
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }

    const eventsList = Array.isArray(data.events)
      ? data.events
      : data.activeEvent
        ? [data.activeEvent]
        : [];
    if (eventsList.length > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.006);
      for (const ev of eventsList) {
        if (!ev || ev.active === false || ev.resolved === true || ev.completed === true) continue;
        const p = toPx(ev.wx, ev.wz);
        const ringR = isWorldMap ? 7 + pulse * 3.5 : 4 + pulse * 2;
        ctx.strokeStyle = '#ff4fd8';
        ctx.lineWidth = isWorldMap ? 2 : 1.3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        const d = isWorldMap ? 4 : 2.5;
        ctx.fillStyle = '#05060a';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - d - 1);
        ctx.lineTo(p.x + d + 1, p.y);
        ctx.lineTo(p.x, p.y + d + 1);
        ctx.lineTo(p.x - d - 1, p.y);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffd86b';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - d);
        ctx.lineTo(p.x + d, p.y);
        ctx.lineTo(p.x, p.y + d);
        ctx.lineTo(p.x - d, p.y);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (Array.isArray(data.monsters) && isWorldMap) {
      for (const m of data.monsters) {
        if (m.dead || (m.hp !== undefined && m.hp <= 0)) continue;
        const p = toPx(m.wx, m.wz);
        const r = m.isBoss ? 5 : 3;
        ctx.fillStyle = '#05060a';
        ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
        ctx.fillStyle = m.isBoss ? '#ff3d63' : '#eb5252';
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      }
    }

    if (data.player) {
      const p = toPx(data.player.wx, data.player.wz);
      const r = isWorldMap ? 5 : 3;
      ctx.fillStyle = '#05060a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function getMinimapCanvas() {
    return dom.minimapCanvas;
  }

  function getWorldMapCanvas() {
    return dom.worldMapCanvas;
  }

  function drawMinimap(minimapData, opts = null) {
    lastMinimapData = minimapData || null;
    if (!dom.minimapCanvas || !minimapData) return;
    const guide =
      opts?.minimapGuide ??
      minimapData?.minimapGuide ??
      minimapData?.questGuide ??
      latestMinimapGuide;
    if (typeof externalRendererMod?.drawMinimap === 'function') {
      externalRendererMod.drawMinimap(dom.minimapCanvas, minimapData, { minimapGuide: guide });
      return;
    }
    ensureExternalUiModules();
    renderMapCanvas(dom.minimapCanvas, minimapData, false);
  }

  function syncTormentAndBossRushUi(info = {}) {
    if (info.unlockedTorment != null) {
      currentUnlockedTorment = clamp(Math.round(Number(info.unlockedTorment) || 0), 0, 3);
    } else if (info.dungeonsCleared != null && normalizeClearedCount(info.dungeonsCleared) >= 3 && currentUnlockedTorment < 1) {
      currentUnlockedTorment = 3;
    }
    if (info.tormentLevel != null) {
      currentTormentLevel = clamp(Math.round(Number(info.tormentLevel) || 0), 0, 3);
    }
    if (info.bossRushUnlocked != null) {
      currentBossRushUnlocked = Boolean(info.bossRushUnlocked);
    } else if (info.dungeonsCleared != null && normalizeClearedCount(info.dungeonsCleared) >= 3) {
      currentBossRushUnlocked = true;
    }

    const containers = [dom.titleTormentSelector, dom.mapTormentSelector];
    for (const container of containers) {
      if (!container) continue;
      const btns = container.querySelectorAll('[data-torment-tier]');
      for (const btn of btns) {
        const tier = Math.round(Number(btn.dataset.tormentTier) || 0);
        const unlocked = tier <= currentUnlockedTorment;
        btn.disabled = !unlocked;
        btn.classList.toggle('is-active', tier === currentTormentLevel);
        btn.setAttribute('aria-pressed', tier === currentTormentLevel ? 'true' : 'false');
        btn.title = unlocked ? `Play on ${TORMENT_NAMES[tier] || 'Torment'}` : 'Clear all 3 Dungeons to unlock Torment tiers';
      }
    }

    if (dom.btnBossRush) {
      dom.btnBossRush.disabled = !currentBossRushUnlocked;
    }
    if (dom.btnMapBossRush) {
      dom.btnMapBossRush.disabled = !currentBossRushUnlocked;
    }
  }

  function openWorldMap(mapState) {
    hideTitle();
    hideSelect();
    closeMenu(false);
    closeMouseConfig();
    closeInventory(false);
    closeNpcModal(false);
    closeStashModal(false);

    const state = mapState && typeof mapState === 'object' ? mapState : {};
    const inDungeon = Boolean(state.inDungeon);
    const cleared = normalizeClearedCount(state.dungeonsCleared);
    const total = Math.max(1, Number(state.totalDungeons) || (Array.isArray(state.dungeons) ? state.dungeons.length : 3) || 3);

    syncTormentAndBossRushUi({
      tormentLevel: state.tormentLevel,
      unlockedTorment: state.unlockedTorment,
      bossRushUnlocked: state.bossRushUnlocked,
      dungeonsCleared: cleared,
    });

    if (dom.mapZoneBadge) {
      const zoneLabel = state.zoneName || (inDungeon ? 'Dungeon' : 'Overworld');
      dom.mapZoneBadge.textContent = `${inDungeon ? 'DUNGEON' : 'OVERWORLD'} · ${String(zoneLabel).toUpperCase()}`;
    }
    if (dom.mapDungeonProgress) {
      dom.mapDungeonProgress.textContent = `DUNGEONS ${cleared}/${total}`;
    }
    if (dom.mapRegionsList) {
      dom.mapRegionsList.innerHTML = renderMapRegionsHtml(state);
    }

    activeMapCampfires = Array.isArray(state.campfires) ? state.campfires : [];
    if (dom.mapFastTravelList) {
      dom.mapFastTravelList.innerHTML = renderFastTravelHtml(activeMapCampfires, inDungeon);
    }

    if (state.minimapColors || state.colors || state.player || state.regions) {
      renderMapCanvas(dom.worldMapCanvas, state, true);
    }

    if (dom.mapOverlay) {
      dom.mapOverlay.classList.add('is-open');
      dom.mapOverlay.setAttribute('aria-hidden', 'false');
    }
  }

  function closeWorldMap(notify = false) {
    const wasOpen = Boolean(dom.mapOverlay?.classList.contains('is-open'));
    if (dom.mapOverlay) {
      dom.mapOverlay.classList.remove('is-open');
      dom.mapOverlay.setAttribute('aria-hidden', 'true');
    }
    if (notify && wasOpen) {
      callbacks.onToggleMap?.(false);
    }
  }

  function computeCollectionSig(state) {
    try {
      return JSON.stringify(state);
    } catch {
      return String(Date.now());
    }
  }

  function renderInventoryContents(invState, force = true) {
    const state = invState && typeof invState === 'object' ? invState : {};
    lastInvState = state;
    const heldMats = state.materials || latestMaterials;
    if (state.materials && typeof state.materials === 'object') {
      latestMaterials = { ...latestMaterials, ...state.materials };
    }
    const sig = computeCollectionSig({
      gold: state.gold,
      stats: state.stats,
      materials: heldMats,
      equipped: state.equipped,
      backpack: state.backpack ?? state.bag ?? state.items,
    });
    if (!force && sig === cache.invSig) return false;
    cache.invSig = sig;
    const equipped = state.equipped && typeof state.equipped === 'object' ? state.equipped : {};
    const backpack = Array.isArray(state.backpack)
      ? state.backpack
      : Array.isArray(state.bag)
        ? state.bag
        : Array.isArray(state.items)
          ? state.items
          : [];
    const capacity = Math.max(16, Number(state.capacity ?? state.maxBagSlots) || 16);
    activeBagItems = backpack.slice(0, capacity);

    if (dom.invStatsBar) {
      dom.invStatsBar.innerHTML = renderInvStatsBarHtml(state);
    }
    if (dom.invMaterialsBar) {
      const matList = resolveFarmMaterialsList(externalInventoryMod);
      dom.invMaterialsBar.innerHTML = renderMaterialsPillsHtml(heldMats, matList, 'MATERIAIS');
    }
    if (dom.invEquippedSlots) {
      dom.invEquippedSlots.innerHTML = renderEquippedSlotsHtml(equipped);
    }
    if (dom.invBagCount) {
      dom.invBagCount.textContent = `${activeBagItems.filter(Boolean).length} / ${capacity}`;
    }
    if (dom.invBackpackGrid) {
      dom.invBackpackGrid.innerHTML = renderBackpackGridHtml(activeBagItems, equipped, capacity);
    }
  }

  function openInventory(invState) {
    hideTitle();
    hideSelect();
    closeMenu(false);
    closeMouseConfig();
    closeWorldMap(false);
    closeNpcModal(false);
    closeStashModal(false);

    renderInventoryContents(invState || lastInvState || {});
    if (dom.inventoryOverlay) {
      dom.inventoryOverlay.classList.add('is-open');
      dom.inventoryOverlay.setAttribute('aria-hidden', 'false');
    }
  }

  function closeInventory(notify = false) {
    const wasOpen = Boolean(dom.inventoryOverlay?.classList.contains('is-open'));
    if (dom.inventoryOverlay) {
      dom.inventoryOverlay.classList.remove('is-open');
      dom.inventoryOverlay.setAttribute('aria-hidden', 'true');
    }
    if (notify && wasOpen) {
      callbacks.onToggleInventory?.(false);
    }
  }

  function renderNpcModalContents(npcState) {
    const state = npcState && typeof npcState === 'object' ? npcState : {};
    lastNpcState = state;
    const npcObj = state.npc && typeof state.npc === 'object' ? state.npc : state;
    const role = resolveNpcRole(state);
    activeNpcRole = role;

    const defaultMeta =
      role === 'blacksmith'
        ? { tag: 'BLACKSMITH', name: 'Ferreiro Garin', sub: 'Master Forger' }
        : role === 'alchemist'
          ? { tag: 'ALCHEMIST', name: 'Alquimista Lyra', sub: 'Potion Brewer' }
          : { tag: 'COMMANDER', name: 'Comandante Vane', sub: 'Bastion Guard' };

    if (dom.npcPortrait) {
      dom.npcPortrait.innerHTML = NPC_PORTRAITS[role] || NPC_PORTRAITS.commander;
    }
    if (dom.npcRoleTag) {
      dom.npcRoleTag.textContent = String(npcObj?.roleLabel || defaultMeta.tag).toUpperCase();
    }
    if (dom.npcName) {
      dom.npcName.textContent = npcObj?.name || defaultMeta.name;
    }
    if (dom.npcSubtitle) {
      dom.npcSubtitle.textContent = npcObj?.subtitle || npcObj?.title || defaultMeta.sub;
    }
    const heldMats = state.materials || latestMaterials;
    if (state.materials && typeof state.materials === 'object') {
      latestMaterials = { ...latestMaterials, ...state.materials };
    }
    const farmMaterials = resolveFarmMaterialsList(externalInventoryMod);
    if (dom.npcGoldValue) {
      dom.npcGoldValue.textContent = String(Math.max(0, Math.round(Number(state.gold) || 0)));
    }
    if (dom.npcCoresValue) {
      dom.npcCoresValue.textContent = String(
        Math.max(0, Math.round(Number(state.crystalCores ?? state.cores) || 0))
      );
    }
    if (dom.npcMaterialsRow) {
      const showMats = role === 'blacksmith' || role === 'alchemist';
      dom.npcMaterialsRow.classList.toggle('is-hidden', !showMats);
      dom.npcMaterialsRow.innerHTML = showMats
        ? renderMaterialsPillsHtml(heldMats, farmMaterials, '')
        : '';
    }

    if (role === 'blacksmith') {
      activeNpcOffers = Array.isArray(state.offers)
        ? state.offers
        : Array.isArray(state.upgrades)
          ? state.upgrades
          : DEFAULT_BLACKSMITH_OFFERS;
      activeNpcQuest = null;
      activeEnchantCandidates = collectEnchantCandidates(state, lastInvState);
      if (!activeEnchantCandidates.some((c) => c.key === bsSelectedTargetKey)) {
        bsSelectedTargetKey = activeEnchantCandidates[0]?.key || '';
      }
      activeFuseBag = collectFuseBackpack(state, lastInvState);
      bsSelectedFuseIndices = bsSelectedFuseIndices.filter((idx) => {
        const it = activeFuseBag[idx];
        return it && NEXT_FUSE_RARITY[normalizeItemRarity(it.rarity)];
      });
      if (bsSelectedFuseIndices.length > 0) {
        const firstRarity = normalizeItemRarity(activeFuseBag[bsSelectedFuseIndices[0]].rarity);
        bsSelectedFuseIndices = bsSelectedFuseIndices.filter(
          (idx) => normalizeItemRarity(activeFuseBag[idx].rarity) === firstRarity
        );
      }
    } else if (role === 'alchemist') {
      activeNpcOffers = Array.isArray(state.offers)
        ? state.offers
        : Array.isArray(state.items)
          ? state.items
          : Array.isArray(state.shop)
            ? state.shop
            : DEFAULT_ALCHEMIST_OFFERS;
      activeNpcQuest = null;
      activeEnchantCandidates = [];
      activeFuseBag = [];
    } else {
      activeNpcOffers = [];
      activeNpcQuest = state.quest || state.currentQuest || null;
      activeEnchantCandidates = [];
      activeFuseBag = [];
    }

    if (dom.npcContent) {
      dom.npcContent.innerHTML = renderNpcContentHtml(role, state, {
        tab: activeBlacksmithTab,
        enchantCandidates: activeEnchantCandidates,
        selectedTargetKey: bsSelectedTargetKey,
        selectedElement: bsSelectedElement,
        fuseBag: activeFuseBag,
        selectedFuseIndices: bsSelectedFuseIndices,
        materials: heldMats,
        farmMaterials,
      });
    }
  }

  function openNpcModal(npcState) {
    hideTitle();
    hideSelect();
    closeMenu(false);
    closeMouseConfig();
    closeWorldMap(false);
    closeInventory(false);
    closeStashModal(false);

    const nextRole = resolveNpcRole(npcState || lastNpcState || {});
    if (!dom.npcOverlay?.classList.contains('is-open') || nextRole !== activeNpcRole) {
      activeBlacksmithTab = 'forge';
      bsSelectedFuseIndices = [];
    }

    renderNpcModalContents(npcState || lastNpcState || {});
    if (dom.npcOverlay) {
      dom.npcOverlay.classList.add('is-open');
      dom.npcOverlay.setAttribute('aria-hidden', 'false');
    }
  }

  function closeNpcModal(notify = false) {
    const wasOpen = Boolean(dom.npcOverlay?.classList.contains('is-open'));
    if (dom.npcOverlay) {
      dom.npcOverlay.classList.remove('is-open');
      dom.npcOverlay.setAttribute('aria-hidden', 'true');
    }
    if (wasOpen) {
      activeBlacksmithTab = 'forge';
      bsSelectedFuseIndices = [];
    }
    if (notify && wasOpen) {
      callbacks.onCloseNpc?.();
    }
  }

  function renderStashContents(stashState, force = true) {
    const state = stashState && typeof stashState === 'object' ? stashState : {};
    lastStashState = state;
    const sig = computeCollectionSig({
      gold: state.gold,
      cores: state.crystalCores ?? state.cores,
      backpack: state.backpack ?? state.bag,
      stash: state.stash ?? state.vault ?? state.items,
    });
    if (!force && sig === cache.stashSig) return false;
    cache.stashSig = sig;
    const bagCap = Math.max(16, Number(state.bagCapacity ?? state.backpackCapacity) || 16);
    const vaultCap = Math.max(24, Number(state.stashCapacity ?? state.vaultCapacity) || 24);
    const rawBag = Array.isArray(state.backpack)
      ? state.backpack
      : Array.isArray(state.bag)
        ? state.bag
        : Array.isArray(lastInvState?.backpack)
          ? lastInvState.backpack
          : [];
    const rawVault = Array.isArray(state.stash)
      ? state.stash
      : Array.isArray(state.vault)
        ? state.vault
        : Array.isArray(state.items)
          ? state.items
          : [];
    activeStashBag = rawBag.slice(0, bagCap);
    activeStashVault = rawVault.slice(0, vaultCap);

    const bagCount = activeStashBag.filter(Boolean).length;
    const vaultCount = activeStashVault.filter(Boolean).length;

    if (dom.stashGoldValue && state.gold != null) {
      dom.stashGoldValue.textContent = String(Math.max(0, Math.round(Number(state.gold) || 0)));
    }
    if (dom.stashCoresValue && (state.crystalCores != null || state.cores != null)) {
      dom.stashCoresValue.textContent = String(
        Math.max(0, Math.round(Number(state.crystalCores ?? state.cores) || 0))
      );
    }
    if (dom.stashBagCount) {
      dom.stashBagCount.textContent = `${bagCount} / ${bagCap}`;
    }
    if (dom.stashVaultCount) {
      dom.stashVaultCount.textContent = `${vaultCount} / ${vaultCap}`;
    }
    if (dom.stashBagGrid) {
      dom.stashBagGrid.innerHTML = renderStashGridHtml(activeStashBag, 'store', vaultCount >= vaultCap, bagCap);
    }
    if (dom.stashVaultGrid) {
      dom.stashVaultGrid.innerHTML = renderStashGridHtml(activeStashVault, 'take', bagCount >= bagCap, vaultCap);
    }
  }

  function openStashModal(stashState) {
    hideTitle();
    hideSelect();
    closeMenu(false);
    closeMouseConfig();
    closeWorldMap(false);
    closeInventory(false);
    closeNpcModal(false);

    renderStashContents(stashState || lastStashState || {});
    if (dom.stashOverlay) {
      dom.stashOverlay.classList.add('is-open');
      dom.stashOverlay.setAttribute('aria-hidden', 'false');
    }
  }

  function closeStashModal(notify = false) {
    const wasOpen = Boolean(dom.stashOverlay?.classList.contains('is-open'));
    if (dom.stashOverlay) {
      dom.stashOverlay.classList.remove('is-open');
      dom.stashOverlay.setAttribute('aria-hidden', 'true');
    }
    if (notify && wasOpen) {
      callbacks.onCloseStash?.();
    }
  }

  function setFullscreenState(isFs) {
    const active = Boolean(isFs);
    if (active === cache.fullscreen) return;
    cache.fullscreen = active;
    if (dom.btnFullscreen) {
      dom.btnFullscreen.textContent = active ? 'Sair Tela Cheia [F]' : 'Tela Cheia [F]';
      dom.btnFullscreen.classList.toggle('is-fullscreen', active);
      dom.btnFullscreen.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function formatSavedRunSummary(savedRun) {
    if (!savedRun || typeof savedRun !== 'object') return '';
    const heroRaw = savedRun.heroName || savedRun.heroId || '';
    const heroLabel = heroRaw
      ? String(heroRaw).charAt(0).toUpperCase() + String(heroRaw).slice(1)
      : 'Champion';
    const lvl = Math.max(1, Math.round(Number(savedRun.level) || 1));
    const zone = String(savedRun.zoneName || savedRun.biomeName || 'Bastion Outskirts').trim();
    const gold = Math.max(0, Math.round(Number(savedRun.gold) || 0));
    const cleared = normalizeClearedCount(savedRun.dungeonsCleared);
    const total = Math.max(1, Number(savedRun.totalDungeons) || 3);
    return `${heroLabel} · LVL ${lvl} · ${zone} · ${gold}g · Dungeons ${cleared}/${total}`;
  }

  function showTitle(records, heroesMeta, savedRun) {
    hideSelect();
    hideUpgrades();
    closeMenu(false);
    closeMouseConfig();
    closeWorldMap(false);
    closeInventory(false);
    closeNpcModal(false);
    closeStashModal(false);

    let resolvedHeroesMeta = null;
    let resolvedSavedRun = savedRun ?? null;
    if (heroesMeta && typeof heroesMeta === 'object') {
      if (
        Array.isArray(heroesMeta) ||
        heroesMeta.knight ||
        heroesMeta.mage ||
        heroesMeta.ranger ||
        heroesMeta.paladin ||
        heroesMeta.necromancer ||
        heroesMeta.cleric
      ) {
        resolvedHeroesMeta = heroesMeta;
      } else if (
        resolvedSavedRun == null &&
        (heroesMeta.heroId || heroesMeta.heroName || heroesMeta.level != null || heroesMeta.zoneName || heroesMeta.timestamp)
      ) {
        resolvedSavedRun = heroesMeta;
      }
    }
    if (resolvedHeroesMeta) {
      cachedHeroesMeta = resolvedHeroesMeta;
    }

    const rec = records && typeof records === 'object' ? records : {};
    if (dom.recRunsPlayed) {
      dom.recRunsPlayed.textContent = `RUNS: ${Math.max(0, Math.round(Number(rec.runsPlayed) || 0))}`;
    }
    if (dom.recBestWave) {
      dom.recBestWave.textContent = String(Math.max(0, Math.round(Number(rec.bestWave) || 0)));
    }
    if (dom.recMaxCombo) {
      const mc = Math.max(0, Math.round(Number(rec.maxCombo) || 0));
      dom.recMaxCombo.textContent = mc > 0 ? `x${mc}` : '0';
    }
    if (dom.recTotalKills) {
      dom.recTotalKills.textContent = String(Math.max(0, Math.round(Number(rec.totalKills) || 0)));
    }
    if (dom.recBestTime) {
      dom.recBestTime.textContent = formatDuration(rec.bestTimeSec, true);
    }
    if (dom.recTotalGold) {
      dom.recTotalGold.textContent = String(Math.max(0, Math.round(Number(rec.totalGold) || 0)));
    }
    if (dom.recDungeonsCleared) {
      const cleared = normalizeClearedCount(rec.dungeonsCleared);
      const total = Math.max(1, Number(rec.totalDungeons) || 3);
      dom.recDungeonsCleared.textContent = `${cleared}/${total}`;
    }
    if (dom.recBossRush) {
      dom.recBossRush.textContent = formatDuration(rec.bossRushBestSec ?? rec.bestBossRushSec, true);
    }

    lastSavedRun =
      resolvedSavedRun &&
      typeof resolvedSavedRun === 'object' &&
      (resolvedSavedRun.heroId || resolvedSavedRun.heroName || resolvedSavedRun.level != null)
        ? resolvedSavedRun
        : null;

    syncTormentAndBossRushUi({
      tormentLevel: rec.tormentLevel ?? lastSavedRun?.tormentLevel,
      unlockedTorment: rec.unlockedTorment ?? lastSavedRun?.unlockedTorment,
      bossRushUnlocked: rec.bossRushUnlocked ?? lastSavedRun?.bossRushUnlocked,
      dungeonsCleared: rec.dungeonsCleared ?? lastSavedRun?.dungeonsCleared,
    });

    if (dom.btnContinue) {
      dom.btnContinue.classList.toggle('is-hidden', !lastSavedRun);
    }
    if (dom.continueSummary) {
      if (lastSavedRun) {
        dom.continueSummary.textContent = formatSavedRunSummary(lastSavedRun);
        dom.continueSummary.classList.remove('is-hidden');
      } else {
        dom.continueSummary.textContent = '';
        dom.continueSummary.classList.add('is-hidden');
      }
    }

    if (dom.titleOverlay) {
      dom.titleOverlay.classList.add('is-open');
      dom.titleOverlay.setAttribute('aria-hidden', 'false');
    }
    if (lastSavedRun) dom.btnContinue?.focus({ preventScroll: true });
  }

  function hideTitle() {
    if (dom.titleOverlay) {
      dom.titleOverlay.classList.remove('is-open');
      dom.titleOverlay.setAttribute('aria-hidden', 'true');
    }
  }

  function confirmHeroSelection(heroId, styleId) {
    const chosenId = heroId || selectedHeroId || 'knight';
    const chosenStyle = resolveVisualStyleForHero(chosenId, styleId || selectedVisualStyle);
    selectedHeroId = chosenId;
    selectedVisualStyle = chosenStyle;
    visualStyleByHero[chosenId] = chosenStyle;
    applySelectHighlight(chosenId);
    applyVisualStyleHighlight(chosenStyle);
    hideSelect();
    callbacks.onSelectHero?.(chosenId, chosenStyle);
  }

  function showSelect(heroesMeta, opts = {}) {
    hideTitle();
    closeMenu(false);
    closeMouseConfig();
    closeWorldMap(false);
    closeInventory(false);
    closeNpcModal(false);
    closeStashModal(false);
    const metaToRender = heroesMeta || cachedHeroesMeta;
    if (heroesMeta) {
      cachedHeroesMeta = heroesMeta;
      if (typeof heroesMeta === 'object') {
        const list = Array.isArray(heroesMeta) ? heroesMeta : Object.values(heroesMeta);
        for (const item of list) {
          if (item?.id && item?.visualStyle && VALID_VISUAL_STYLES.has(String(item.visualStyle).toLowerCase())) {
            visualStyleByHero[String(item.id).toLowerCase()] = normalizeVisualStyleId(item.visualStyle);
          }
        }
      }
    }
    if (opts && typeof opts === 'object') {
      if (opts.visualStyles && typeof opts.visualStyles === 'object') {
        for (const [k, v] of Object.entries(opts.visualStyles)) {
          if (k && VALID_VISUAL_STYLES.has(String(v).toLowerCase())) {
            visualStyleByHero[String(k).toLowerCase()] = normalizeVisualStyleId(v);
          }
        }
      }
      if (opts.heroId) {
        selectedHeroId = String(opts.heroId).toLowerCase();
      }
      if (opts.visualStyle && VALID_VISUAL_STYLES.has(String(opts.visualStyle).toLowerCase())) {
        visualStyleByHero[selectedHeroId] = normalizeVisualStyleId(opts.visualStyle);
      }
    }
    if (metaToRender && dom.selectCards) {
      const normalizedList = normalizeHeroesCollection(metaToRender);
      const hasCurrent = normalizedList.some((h) => h.id === selectedHeroId);
      if (!hasCurrent && normalizedList.length > 0) {
        selectedHeroId = normalizedList[0].id;
      }
      dom.selectCards.innerHTML = normalizedList
        .map((hero) => renderHeroCardMarkup(hero, hero.id === selectedHeroId))
        .join('');
    } else {
      applySelectHighlight(selectedHeroId || cache.heroId || 'knight');
    }

    selectHeroStep1(selectedHeroId, {
      visualStyle: opts?.visualStyle,
      pulseStep2: false,
    });

    if (dom.selectOverlay) {
      dom.selectOverlay.classList.add('is-open');
      dom.selectOverlay.setAttribute('aria-hidden', 'false');
    }
    ensureExternalUiModules();
    startSelectPreviewLoop();
  }

  function hideSelect() {
    stopSelectPreviewLoop();
    if (dom.selectOverlay) {
      dom.selectOverlay.classList.remove('is-open');
      dom.selectOverlay.setAttribute('aria-hidden', 'true');
    }
  }

  function showUpgrades(cards, levelOrOpts) {
    activeUpgradeCards = Array.isArray(cards) ? cards.slice(0, 3) : [];
    const isMastery = Boolean(levelOrOpts && typeof levelOrOpts === 'object' && levelOrOpts.isMastery);
    let eyebrow = isMastery ? 'SKILL MASTERY!' : 'BLESSING OF THE ARENA';
    let queuedCount = 0;
    if (typeof levelOrOpts === 'number' && Number.isFinite(levelOrOpts)) {
      eyebrow = `LEVEL ${Math.max(1, Math.round(levelOrOpts))} REACHED`;
    } else if (typeof levelOrOpts === 'string' && levelOrOpts.trim()) {
      eyebrow = levelOrOpts.trim().toUpperCase();
    } else if (levelOrOpts && typeof levelOrOpts === 'object') {
      if (levelOrOpts.eyebrow) eyebrow = String(levelOrOpts.eyebrow).trim().toUpperCase();
      else if (levelOrOpts.level != null) {
        const lvlNum = Math.max(1, Math.round(Number(levelOrOpts.level) || 1));
        eyebrow = isMastery ? `SKILL MASTERY · LVL ${lvlNum}!` : `LEVEL ${lvlNum} REACHED`;
      }
      queuedCount = Math.max(0, Math.round(Number(levelOrOpts.queuedCount) || 0));
    }
    if (dom.upgradeEyebrow) {
      dom.upgradeEyebrow.textContent = eyebrow;
    }
    if (dom.upgradeQueueBadge) {
      dom.upgradeQueueBadge.classList.toggle('is-hidden', queuedCount <= 0);
      if (queuedCount > 0) {
        dom.upgradeQueueBadge.textContent = `+${queuedCount} QUEUED`;
      }
    }
    if (dom.upgradeCards) {
      dom.upgradeCards.innerHTML = renderUpgradeCardsMarkup(activeUpgradeCards, isMastery);
    }
    if (dom.upgradeDock) {
      dom.upgradeDock.classList.toggle('is-mastery', isMastery);
      dom.upgradeDock.classList.remove('is-hidden', 'is-open');
      void dom.upgradeDock.offsetWidth;
      dom.upgradeDock.classList.add('is-open');
      dom.upgradeDock.setAttribute('aria-hidden', 'false');
    }
  }

  function hideUpgrades() {
    activeUpgradeCards = [];
    if (dom.upgradeQueueBadge) {
      dom.upgradeQueueBadge.classList.add('is-hidden');
    }
    if (dom.upgradeDock) {
      dom.upgradeDock.classList.remove('is-open', 'is-mastery');
      dom.upgradeDock.classList.add('is-hidden');
      dom.upgradeDock.setAttribute('aria-hidden', 'true');
    }
  }

  function pickUpgradeByIndex(idx) {
    if (idx < 0 || idx >= activeUpgradeCards.length) return;
    const chosenCard = activeUpgradeCards[idx];
    hideUpgrades();
    callbacks.onPickUpgrade?.(chosenCard, idx);
  }

  function setHeroMeta(heroMeta) {
    const normalized = normalizeHeroMeta(heroMeta, heroMeta?.id || heroMeta?.heroId || cache.heroId);
    const resolvedStyle = resolveVisualStyleForHero(normalized.id, heroMeta?.visualStyle);
    visualStyleByHero[normalized.id] = resolvedStyle;
    selectedHeroId = normalized.id;
    applyHeroTheme({ ...normalized, visualStyle: resolvedStyle });
  }

  function resolveActionSlots(skills, isDefending) {
    const resolved = activeSlotsMeta.map((slot) => ({
      ...slot,
      cooldown: 0,
      maxCooldown: 0,
      ready: true,
      active: false,
    }));

    if (Array.isArray(skills) && skills.length > 0) {
      if (skills.length === 5) {
        for (let i = 0; i < 5; i++) {
          const s = skills[i];
          if (!s) continue;
          resolved[i] = {
            ...resolved[i],
            ...s,
            key: s.key != null ? String(s.key) : resolved[i].key,
            name: s.name || resolved[i].name,
            desc: s.desc ?? resolved[i].desc,
            cost: s.cost != null ? Number(s.cost) : resolved[i].cost,
            cooldown: Number(s.cooldown) || 0,
            maxCooldown: Number(s.maxCooldown) || 0,
            ready: s.ready !== undefined ? Boolean(s.ready) : !(Number(s.cooldown) > 0),
            active: Boolean(s.active),
          };
        }
      } else {
        let fallbackIdx = 2;
        for (const s of skills) {
          if (!s) continue;
          const k = s.key != null ? String(s.key).toUpperCase() : '';
          let targetIdx = resolved.findIndex((r) => r.key.toUpperCase() === k);
          if (targetIdx === -1 && s.id) {
            targetIdx = resolved.findIndex((r) => r.id === s.id);
          }
          if (targetIdx === -1 && fallbackIdx < 5) {
            targetIdx = fallbackIdx++;
          }
          if (targetIdx >= 0 && targetIdx < 5) {
            resolved[targetIdx] = {
              ...resolved[targetIdx],
              ...s,
              key: s.key != null ? String(s.key) : resolved[targetIdx].key,
              name: s.name || resolved[targetIdx].name,
              desc: s.desc ?? resolved[targetIdx].desc,
              cost: s.cost != null ? Number(s.cost) : resolved[targetIdx].cost,
              cooldown: Number(s.cooldown) || 0,
              maxCooldown: Number(s.maxCooldown) || 0,
              ready: s.ready !== undefined ? Boolean(s.ready) : !(Number(s.cooldown) > 0),
              active: Boolean(s.active),
            };
          }
        }
      }
    }

    if (isDefending && !resolved[1].active) {
      resolved[1].active = true;
    }

    return resolved;
  }

  function updateState(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return;

    const incomingHeroId = snapshot.heroId ? String(snapshot.heroId).toLowerCase() : cache.heroId;
    const incomingStyle = snapshot.visualStyle
      ? normalizeVisualStyleId(snapshot.visualStyle)
      : resolveVisualStyleForHero(incomingHeroId, cache.visualStyle);
    const incomingStance = snapshot.weaponStance != null ? String(snapshot.weaponStance).toLowerCase() : cache.weaponStance;
    if (incomingHeroId && incomingHeroId !== cache.heroId) {
      applyHeroTheme(
        normalizeHeroMeta(
          {
            id: incomingHeroId,
            name: snapshot.heroName,
            resourceLabel: snapshot.resourceLabel,
            visualStyle: incomingStyle,
          },
          incomingHeroId
        )
      );
    } else if (incomingStyle !== cache.visualStyle || incomingStance !== cache.weaponStance || (!cache.organicReadyRendered && externalOrganicMod)) {
      cache.visualStyle = incomingStyle;
      activeVisualStyle = incomingStyle;
      cache.weaponStance = incomingStance;
      visualStyleByHero[incomingHeroId] = incomingStyle;
      const nextSig = `${incomingHeroId}|${incomingStyle}|${incomingStance}`;
      if (nextSig !== cache.portraitSig || (!cache.organicReadyRendered && externalOrganicMod)) {
        cache.portraitSig = nextSig;
        renderHeroPortrait(incomingHeroId, incomingStyle, {
          weaponStance: incomingStance,
          rarity: snapshot.rarity,
          gearVisuals: snapshot.gearVisuals,
        });
      }
    }

    if (snapshot.biomeId && dom.hudOverlay) {
      const bId = String(snapshot.biomeId).toLowerCase();
      if (bId !== cache.biomeId) {
        dom.hudOverlay.classList.remove(`biome-${cache.biomeId}`);
        dom.hudOverlay.classList.add(`biome-${bId}`);
        cache.biomeId = bId;
      }
    }

    if (snapshot.heroName && dom.heroName && dom.heroName.textContent !== snapshot.heroName) {
      dom.heroName.textContent = snapshot.heroName;
    }

    if (dom.heroLevel) {
      const lvl = Math.max(1, Math.round(Number(snapshot.level) || 1));
      const lvlText = `LVL ${lvl}`;
      if (dom.heroLevel.textContent !== lvlText) dom.heroLevel.textContent = lvlText;
    }

    const maxHp = Math.max(1, Number(snapshot.maxHp) || activeHeroMeta.maxHp || 1);
    const hp = clamp(Number(snapshot.hp) || 0, 0, maxHp);
    const hpPct = (hp / maxHp) * 100;
    if (dom.hpFill) dom.hpFill.style.width = `${hpPct.toFixed(1)}%`;
    if (dom.hpText) dom.hpText.textContent = `${formatHpInt(hp)} / ${Math.round(maxHp)}`;
    if (dom.hpRow) dom.hpRow.classList.toggle('is-low-hp', hp > 0 && hp / maxHp <= 0.25);
    if (dom.hpTrack) {
      dom.hpTrack.setAttribute('aria-valuemax', String(Math.round(maxHp)));
      dom.hpTrack.setAttribute('aria-valuenow', String(formatHpInt(hp)));
    }

    const resourceLabel = snapshot.resourceLabel
      ? String(snapshot.resourceLabel).toUpperCase()
      : cache.resourceLabel;
    if (resourceLabel !== cache.resourceLabel) {
      cache.resourceLabel = resourceLabel;
      if (dom.resourceLabel) dom.resourceLabel.textContent = resourceLabel;
    }

    const maxRes = Math.max(1, Number(snapshot.maxResource) || activeHeroMeta.maxResource || 1);
    const res = clamp(Number(snapshot.resource) || 0, 0, maxRes);
    const resPct = (res / maxRes) * 100;
    if (dom.resourceFill) dom.resourceFill.style.width = `${resPct.toFixed(1)}%`;
    if (dom.resourceText) dom.resourceText.textContent = `${Math.round(res)} / ${Math.round(maxRes)}`;
    if (dom.resourceTrack) {
      dom.resourceTrack.setAttribute('aria-valuemax', String(Math.round(maxRes)));
      dom.resourceTrack.setAttribute('aria-valuenow', String(Math.round(res)));
    }

    const xpToNext = Math.max(1, Number(snapshot.xpToNext ?? snapshot.maxXp) || 80);
    const xp = clamp(Number(snapshot.xp) || 0, 0, xpToNext);
    const xpPct = (xp / xpToNext) * 100;
    if (dom.xpFill) dom.xpFill.style.width = `${xpPct.toFixed(1)}%`;
    if (dom.xpText) dom.xpText.textContent = `${Math.floor(xp)} / ${Math.round(xpToNext)}`;
    if (dom.xpTrack) {
      dom.xpTrack.setAttribute('aria-valuemax', String(Math.round(xpToNext)));
      dom.xpTrack.setAttribute('aria-valuenow', String(Math.floor(xp)));
    }

    if (dom.goldValue) {
      const goldText = String(Math.max(0, Math.round(Number(snapshot.gold) || 0)));
      if (dom.goldValue.textContent !== goldText) dom.goldValue.textContent = goldText;
    }

    const rawCores = snapshot.crystalCores ?? snapshot.cores;
    if (dom.coresPill && dom.coresValue && rawCores !== undefined) {
      const coresNum = Math.max(0, Math.round(Number(rawCores) || 0));
      dom.coresPill.classList.remove('is-hidden');
      const coresText = String(coresNum);
      if (dom.coresValue.textContent !== coresText) dom.coresValue.textContent = coresText;
    }

    if (dom.upgradesPill && dom.upgradesCount) {
      const upgList = Array.isArray(snapshot.upgrades) ? snapshot.upgrades : null;
      const upgCount = upgList ? upgList.length : Math.max(0, Math.round(Number(snapshot.upgradeCount) || 0));
      dom.upgradesPill.classList.toggle('is-hidden', upgCount <= 0);
      if (upgCount > 0) {
        const upgKey = upgList
          ? upgList.map((u) => (typeof u === 'string' ? u : u?.name || u?.title || u?.id || '')).join(', ')
          : `${upgCount} active`;
        if (upgKey !== cache.upgradesKey) {
          cache.upgradesKey = upgKey;
          dom.upgradesCount.textContent = String(upgCount);
          dom.upgradesPill.title = `Active Upgrades: ${upgKey}`;
        }
      }
    }

    if (snapshot.materials && typeof snapshot.materials === 'object') {
      latestMaterials = { ...latestMaterials, ...snapshot.materials };
    } else if (snapshot.inventory?.materials && typeof snapshot.inventory.materials === 'object') {
      latestMaterials = { ...latestMaterials, ...snapshot.inventory.materials };
    }

    const qGuide = snapshot.questGuide ?? snapshot.minimapGuide ?? null;
    const rawQuest = snapshot.quest ?? snapshot.quests?.active ?? null;
    const px = Number(
      snapshot.playerPos?.wx ??
      snapshot.wx ??
      snapshot.playerWx ??
      snapshot.minimapData?.player?.wx
    );
    const pz = Number(
      snapshot.playerPos?.wz ??
      snapshot.wz ??
      snapshot.playerWz ??
      snapshot.minimapData?.player?.wz
    );
    // In a dungeon the quest's coordinates and directions are overworld ones: main's scene-aware
    // minimapGuide (the exit portal, or nothing) drives the marker and the compass there
    const inDungeon = Boolean(snapshot.minimapData?.inDungeon);
    const sceneGuide = inDungeon ? snapshot.minimapGuide ?? null : null;
    const guideWx = Number(inDungeon ? sceneGuide?.wx : rawQuest?.guideWx ?? qGuide?.wx ?? qGuide?.guideWx);
    const guideWz = Number(inDungeon ? sceneGuide?.wz : rawQuest?.guideWz ?? qGuide?.wz ?? qGuide?.guideWz);
    if (Number.isFinite(guideWx) && Number.isFinite(guideWz)) {
      latestMinimapGuide = {
        wx: guideWx,
        wz: guideWz,
        label: String(sceneGuide?.label || qGuide?.label || rawQuest?.zoneHint || rawQuest?.title || 'Objetivo'),
      };
    } else if (inDungeon || (qGuide === null && !rawQuest)) {
      latestMinimapGuide = null;
    }

    if (dom.questTracker) {
      const q = rawQuest;
      if (q && typeof q === 'object') {
        const prog = Math.max(0, Math.round(Number(q.progress ?? q.current) || 0));
        const target = Math.max(1, Math.round(Number(q.target ?? q.required ?? q.goal) || 1));
        const completed = Boolean(q.completed || q.readyToTurnIn || q.status === 'ready' || prog >= target);
        dom.questTracker.classList.remove('is-hidden');
        dom.questTracker.setAttribute('aria-hidden', 'false');
        dom.questTracker.classList.toggle('is-complete', completed);
        if (dom.questTag) {
          const tagTxt = completed ? 'ENTREGAR' : 'OBJETIVO';
          if (dom.questTag.textContent !== tagTxt) dom.questTag.textContent = tagTxt;
        }
        if (dom.questProgress) {
          const pText = completed ? `PRONTO (${Math.min(prog, target)}/${target})` : `${Math.min(prog, target)}/${target}`;
          if (dom.questProgress.textContent !== pText) dom.questProgress.textContent = pText;
        }
        if (dom.questTitle) {
          const qTitle = String(q.title || q.name || q.desc || 'Active Quest');
          if (dom.questTitle.textContent !== qTitle) dom.questTitle.textContent = qTitle;
        }
        // in a dungeon only the scene guide (the exit portal) has a meaningful direction
        const hintText = inDungeon ? String(sceneGuide?.label || '') : String(
          q.actionHint ||
            qGuide?.actionHint ||
            q.zoneHint ||
            qGuide?.zoneHint ||
            (completed ? 'Volte a Bastion Haven (Comandante Vane)' : '')
        ).trim();
        const compass = computeQuestCompassArrow(px, pz, guideWx, guideWz);
        if (dom.questGuideRow) {
          const showGuide = Boolean(hintText || compass);
          dom.questGuideRow.classList.toggle('is-hidden', !showGuide);
          if (showGuide) {
            if (dom.questDirArrow) {
              const arrowStr = compass ? compass.arrow : '→';
              if (dom.questDirArrow.textContent !== arrowStr) dom.questDirArrow.textContent = arrowStr;
            }
            if (dom.questGuideHint) {
              const finalHint = hintText || 'Siga o marcador dourado no mapa';
              if (dom.questGuideHint.textContent !== finalHint) dom.questGuideHint.textContent = finalHint;
            }
          }
        }
        if (dom.questReward) {
          const rStr = completed
            ? 'Recompensa: Comandante Vane'
            : formatQuestReward(q) || '';
          if (dom.questReward.textContent !== rStr) dom.questReward.textContent = rStr;
        }
      } else {
        dom.questTracker.classList.add('is-hidden');
        dom.questTracker.setAttribute('aria-hidden', 'true');
        dom.questTracker.classList.remove('is-complete');
      }
    }

    const isDefending = Boolean(snapshot.isDefending);
    if (dom.defenseBadge) {
      dom.defenseBadge.textContent =
        activeHeroMeta.defenseLabel ||
        (resourceLabel === 'MANA'
          ? 'ARCANE WARD'
          : resourceLabel === 'FOCUS'
            ? 'SHADOW EVASION'
            : resourceLabel === 'FAITH'
              ? 'SACRED AEGIS'
              : resourceLabel === 'SOUL'
                ? 'SOUL WARD'
                : resourceLabel === 'GRACE'
                  ? 'SERAPHIC WARD'
                  : 'SHIELD GUARD');
      dom.defenseBadge.classList.toggle('is-active', isDefending);
      dom.defenseBadge.classList.toggle('is-idle', !isDefending);
      dom.defenseBadge.setAttribute('aria-hidden', isDefending ? 'false' : 'true');
    }

    const zi = snapshot.zoneInfo && typeof snapshot.zoneInfo === 'object' ? snapshot.zoneInfo : null;
    const isBossRush = Boolean(snapshot.bossRushActive);
    const inOverworld =
      zi && zi.isOverworld !== undefined
        ? Boolean(zi.isOverworld) && !isBossRush
        : !isBossRush && (!snapshot.biomeId || snapshot.biomeId === 'courtyard');

    const zoneTitle = String(zi?.zoneName || snapshot.zoneName || snapshot.biomeName || 'Bastion Haven').trim();
    if (dom.zoneBannerPill) {
      dom.zoneBannerPill.classList.toggle('is-hidden', !inOverworld);
    }
    if (dom.dungeonHudMetrics) {
      dom.dungeonHudMetrics.classList.toggle('is-hidden', inOverworld);
    }

    if (inOverworld) {
      if (dom.zoneBannerName && dom.zoneBannerName.textContent !== zoneTitle) {
        dom.zoneBannerName.textContent = zoneTitle;
      }
      if (dom.zoneLevelBadge) {
        const isSafe = Boolean(
          zi?.safeZone ?? (!zi?.levelRange && zoneTitle.toLowerCase().includes('bastion'))
        );
        const levelText = isSafe ? 'Cidade Segura' : String(zi?.levelRange || 'Nv. 1–4');
        if (dom.zoneLevelBadge.textContent !== levelText) {
          dom.zoneLevelBadge.textContent = levelText;
        }
        dom.zoneLevelBadge.classList.toggle('is-safe', isSafe);
        dom.zoneLevelBadge.classList.toggle('is-danger', !isSafe);
      }
    } else {
      if (dom.biomeWrap && dom.biomeValue) {
        const prefixLabel = isBossRush ? 'Boss Rush' : (zi?.zoneName || snapshot.zoneName || 'Dungeon');
        dom.biomeWrap.classList.remove('is-hidden');
        if (dom.biomeValue.textContent !== prefixLabel) {
          dom.biomeValue.textContent = prefixLabel;
        }
      }
      if (dom.dungeonRoomLabel) {
        const rLabel = isBossRush ? 'Onda' : 'Sala';
        if (dom.dungeonRoomLabel.textContent !== rLabel) {
          dom.dungeonRoomLabel.textContent = rLabel;
        }
      }
      const roomNum = zi?.waveLabel ?? snapshot.bossRushWave ?? snapshot.wave ?? 1;
      if (dom.waveValue) {
        const roomStr = String(roomNum);
        if (dom.waveValue.textContent !== roomStr) dom.waveValue.textContent = roomStr;
      }
      const remaining = zi?.enemyCount ?? snapshot.aliveEnemies ?? 0;
      if (dom.aliveWrap && dom.aliveValue) {
        dom.aliveWrap.classList.remove('is-hidden');
        if (dom.aliveLabel && dom.aliveLabel.textContent !== 'Restantes') {
          dom.aliveLabel.textContent = 'Restantes';
        }
        const remStr = String(Math.max(0, Math.round(Number(remaining) || 0)));
        if (dom.aliveValue.textContent !== remStr) dom.aliveValue.textContent = remStr;
      }
      if (dom.killsWrap) {
        dom.killsWrap.classList.add('is-hidden');
      }
      if (dom.timeWrap && dom.runTimeValue) {
        const showTime = isBossRush && typeof snapshot.bossRushTimeSec === 'number';
        dom.timeWrap.classList.toggle('is-hidden', !showTime);
        if (showTime) {
          const formatted = formatDuration(snapshot.bossRushTimeSec, false);
          if (dom.runTimeValue.textContent !== formatted) dom.runTimeValue.textContent = formatted;
        }
      }
    }
    if (dom.killsValue && snapshot.kills != null) {
      dom.killsValue.textContent = String(snapshot.kills);
    }

    if (dom.zoneName) {
      const zName = String(zi?.zoneName || snapshot.zoneName || snapshot.biomeName || 'Overworld').trim();
      if (dom.zoneName.textContent !== zName) {
        dom.zoneName.textContent = zName;
      }
    }

    if (dom.dungeonsProgress) {
      const cleared = normalizeClearedCount(snapshot.dungeonsCleared);
      const total = Math.max(1, Number(snapshot.totalDungeons) || 3);
      const dgText = `DUNGEONS ${cleared}/${total}`;
      if (dom.dungeonsProgress.textContent !== dgText) {
        dom.dungeonsProgress.textContent = dgText;
      }
    }

    if (dom.minimapWrap && snapshot.minimapData) {
      drawMinimap(snapshot.minimapData, { minimapGuide: latestMinimapGuide });
    }

    if (dom.interactPrompt) {
      const parsedPrompt = parseInteractPrompt(snapshot.interactPrompt);
      if (parsedPrompt) {
        dom.interactPrompt.classList.remove('is-hidden');
        dom.interactPrompt.setAttribute('aria-hidden', 'false');
        if (dom.interactKey && dom.interactKey.textContent !== parsedPrompt.key) {
          dom.interactKey.textContent = parsedPrompt.key;
        }
        if (dom.interactText && dom.interactText.textContent !== parsedPrompt.label) {
          dom.interactText.textContent = parsedPrompt.label;
        }
      } else {
        dom.interactPrompt.classList.add('is-hidden');
        dom.interactPrompt.setAttribute('aria-hidden', 'true');
      }
    }

    const combo = Math.max(0, Math.round(Number(snapshot.combo) || 0));
    if (dom.comboBadge) {
      if (combo > 0) {
        dom.comboBadge.classList.remove('is-hidden');
        dom.comboBadge.textContent = `x${combo} COMBO`;
        dom.comboBadge.classList.toggle('is-hot', combo >= 5 && combo < 10);
        dom.comboBadge.classList.toggle('is-blazing', combo >= 10);
        if (combo > cache.combo) {
          dom.comboBadge.classList.remove('is-pop');
          void dom.comboBadge.offsetWidth;
          dom.comboBadge.classList.add('is-pop');
          clearTimeout(comboPopTimer);
          comboPopTimer = setTimeout(() => {
            dom.comboBadge?.classList.remove('is-pop');
          }, 180);
        }
      } else {
        dom.comboBadge.classList.add('is-hidden');
        dom.comboBadge.classList.remove('is-hot', 'is-blazing', 'is-pop');
      }
    }
    cache.combo = combo;

    const boss = snapshot.boss;
    const hasBoss = Boolean(boss && Number(boss.maxHp) > 0);
    if (dom.bossHud) {
      if (hasBoss) {
        dom.bossHud.classList.remove('is-hidden');
        dom.bossHud.setAttribute('aria-hidden', 'false');
        const bMax = Math.max(1, Number(boss.maxHp) || 1);
        const bHp = clamp(Number(boss.hp) || 0, 0, bMax);
        const bPct = (bHp / bMax) * 100;

        if (dom.bossName) dom.bossName.textContent = boss.name || 'Guardian';
        if (dom.bossTitle) {
          const bTitle = boss.title ? String(boss.title).trim() : '';
          dom.bossTitle.classList.toggle('is-hidden', !bTitle);
          if (bTitle) dom.bossTitle.textContent = bTitle;
        }
        if (dom.bossHpText) dom.bossHpText.textContent = `${formatHpInt(bHp)} / ${Math.round(bMax)}`;
        if (dom.bossHpFill) dom.bossHpFill.style.width = `${bPct.toFixed(1)}%`;

        const rawStatuses = Array.isArray(boss.statuses)
          ? boss.statuses.map((s) => String(s).trim()).filter(Boolean)
          : [];
        const hasEnragedTag = rawStatuses.some((s) => s.toUpperCase() === 'ENRAGED');
        const hasStaggeredTag = rawStatuses.some((s) => s.toUpperCase() === 'STAGGERED');
        const isEnraged = Boolean(boss.enraged) || hasEnragedTag;
        const isStaggered = Boolean(boss.staggered) || hasStaggeredTag;
        dom.bossHud.classList.toggle('is-enraged', isEnraged);
        dom.bossHud.classList.toggle('is-staggered', isStaggered);
        if (dom.bossEnragedBadge) dom.bossEnragedBadge.classList.toggle('is-hidden', !isEnraged);
        if (dom.bossStaggeredBadge) dom.bossStaggeredBadge.classList.toggle('is-hidden', !isStaggered);

        if (dom.bossPostureWrap && dom.bossPostureFill) {
          const pMax = Number(boss.maxPosture) || 0;
          dom.bossPostureWrap.classList.toggle('is-hidden', pMax <= 0);
          if (pMax > 0) {
            const pCur = clamp(Number(boss.posture) || 0, 0, pMax);
            const pPct = (pCur / pMax) * 100;
            dom.bossPostureFill.style.width = `${pPct.toFixed(1)}%`;
            if (dom.bossPostureText) {
              dom.bossPostureText.textContent = isStaggered ? 'STAGGERED' : `POSTURE ${Math.round(pCur)}/${Math.round(pMax)}`;
            }
          }
        }

        if (dom.bossStatuses) {
          const bStatuses = rawStatuses.filter((s) => {
            const upper = s.toUpperCase();
            return !(isEnraged && upper === 'ENRAGED') && !(isStaggered && upper === 'STAGGERED');
          });
          const serialized = bStatuses.join('|');
          if (serialized !== cache.bossStatusesKey) {
            cache.bossStatusesKey = serialized;
            dom.bossStatuses.innerHTML = renderStatusTagsHtml(bStatuses);
          }
        }
      } else {
        dom.bossHud.classList.add('is-hidden');
        dom.bossHud.setAttribute('aria-hidden', 'true');
      }
    }

    const target = snapshot.targetEnemy;
    const isSameBossTarget =
      hasBoss &&
      target &&
      (Boolean(target.isBoss) ||
        (target.id && boss.id && target.id === boss.id) ||
        String(target.name || '').trim().toLowerCase() === String(boss.name || '').trim().toLowerCase());

    if (dom.targetPanel) {
      if (target && Number(target.maxHp) > 0 && !isSameBossTarget) {
        dom.targetPanel.classList.remove('is-hidden');
        dom.targetPanel.setAttribute('aria-hidden', 'false');

        const tMax = Math.max(1, Number(target.maxHp) || 1);
        const tHp = clamp(Number(target.hp) || 0, 0, tMax);
        const tPct = (tHp / tMax) * 100;

        if (dom.targetName) dom.targetName.textContent = target.name || 'Monster';
        if (dom.targetHpText) dom.targetHpText.textContent = `${formatHpInt(tHp)} / ${Math.round(tMax)}`;
        if (dom.targetHpFill) dom.targetHpFill.style.width = `${tPct.toFixed(1)}%`;

        if (dom.targetKind) {
          const kind = target.kind ? String(target.kind).trim() : '';
          dom.targetKind.classList.toggle('is-hidden', !kind);
          if (kind) {
            dom.targetKind.textContent = kind.toUpperCase();
            dom.targetKind.classList.toggle('kind-boss', /boss/i.test(kind));
          }
        }

        if (dom.targetPostureWrap && dom.targetPostureFill) {
          const tpMax = Number(target.maxPosture) || 0;
          dom.targetPostureWrap.classList.toggle('is-hidden', tpMax <= 0);
          if (tpMax > 0) {
            const tpCur = clamp(Number(target.posture) || 0, 0, tpMax);
            dom.targetPostureFill.style.width = `${((tpCur / tpMax) * 100).toFixed(1)}%`;
          }
        }

        if (dom.targetStatuses) {
          const statuses = Array.isArray(target.statuses)
            ? target.statuses.map((s) => String(s).trim()).filter(Boolean)
            : [];
          const serialized = statuses.join('|');
          if (serialized !== cache.targetStatusesKey) {
            cache.targetStatusesKey = serialized;
            dom.targetStatuses.innerHTML = renderStatusTagsHtml(statuses);
          }
        }
      } else {
        dom.targetPanel.classList.add('is-hidden');
        dom.targetPanel.setAttribute('aria-hidden', 'true');
      }
    }

    const shortRes = shortResourceTag(resourceLabel);
    const resolvedSlots = resolveActionSlots(snapshot.skills, isDefending);
    for (let i = 0; i < actionSlots.length; i++) {
      const slotDom = actionSlots[i];
      const slot = resolvedSlots[i];
      if (!slot) continue;

      const cd = Math.max(0, Number(slot.cooldown) || 0);
      const maxCd = Math.max(0, Number(slot.maxCooldown) || 0);
      const onCooldown = cd > 0.01;
      const isActive = Boolean(slot.active);
      const isReady = Boolean(slot.ready) && !onCooldown;
      const isInsufficient = !onCooldown && !isReady;
      const cdPct = onCooldown ? (maxCd > 0 ? clamp((cd / maxCd) * 100, 0, 100) : 100) : 0;

      slotDom.el.dataset.actionKey = slot.key;
      slotDom.el.title = slot.desc || slot.name;
      slotDom.el.classList.toggle('is-cooldown', onCooldown);
      slotDom.el.classList.toggle('is-active', isActive);
      slotDom.el.classList.toggle('is-ready', isReady);
      slotDom.el.classList.toggle('is-insufficient', isInsufficient);

      if (slotDom.keyEl && slotDom.keyEl.textContent !== slot.key) {
        slotDom.keyEl.textContent = slot.key;
      }
      if (slotDom.nameEl && slotDom.nameEl.textContent !== slot.name) {
        slotDom.nameEl.textContent = slot.name;
      }
      if (slotDom.costEl) {
        const costLabel = slot.cost > 0 ? `${slot.cost} ${shortRes}` : '';
        if (slotDom.costEl.textContent !== costLabel) {
          slotDom.costEl.textContent = costLabel;
        }
      }
      if (slotDom.cdFill) {
        slotDom.cdFill.style.setProperty('--cd-pct', `${cdPct.toFixed(1)}%`);
      }
      if (slotDom.cdTextEl) {
        const cdLabel = onCooldown ? (cd >= 10 ? `${Math.ceil(cd)}s` : `${cd.toFixed(1)}s`) : '';
        if (slotDom.cdTextEl.textContent !== cdLabel) {
          slotDom.cdTextEl.textContent = cdLabel;
        }
      }
    }

    if (dom.btnMute && snapshot.muted !== undefined) {
      const muted = Boolean(snapshot.muted);
      if (muted !== cache.muted) {
        cache.muted = muted;
        dom.btnMute.textContent = muted ? 'Áudio SFX: MUDO' : 'Áudio SFX: ON';
        dom.btnMute.classList.toggle('is-muted', muted);
        dom.btnMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
      }
    }

    if (snapshot.fullscreen !== undefined) {
      setFullscreenState(snapshot.fullscreen);
    }

    const potObj = snapshot.potions && typeof snapshot.potions === 'object' ? snapshot.potions : null;
    const rawHpPots = potObj?.hp ?? potObj?.hpPotions ?? snapshot.hpPotions ?? snapshot.hpPotionCount;
    const rawMpPots = potObj?.mp ?? potObj?.elixir ?? potObj?.mpPotions ?? snapshot.mpPotions ?? snapshot.elixirCount;
    if (rawHpPots !== undefined && dom.btnPotionHp && dom.potionHpCount) {
      const hpPot = Math.max(0, Math.round(Number(rawHpPots) || 0));
      const label = `x${hpPot}`;
      if (dom.potionHpCount.textContent !== label) dom.potionHpCount.textContent = label;
      dom.btnPotionHp.classList.toggle('is-empty', hpPot <= 0);
      dom.btnPotionHp.setAttribute('aria-disabled', hpPot <= 0 ? 'true' : 'false');
    }
    if (rawMpPots !== undefined && dom.btnPotionMp && dom.potionMpCount) {
      const mpPot = Math.max(0, Math.round(Number(rawMpPots) || 0));
      const label = `x${mpPot}`;
      if (dom.potionMpCount.textContent !== label) dom.potionMpCount.textContent = label;
      dom.btnPotionMp.classList.toggle('is-empty', mpPot <= 0);
      dom.btnPotionMp.setAttribute('aria-disabled', mpPot <= 0 ? 'true' : 'false');
    }

    let invChanged = false;
    if (snapshot.inventory && typeof snapshot.inventory === 'object') {
      lastInvState = snapshot.inventory;
      if (dom.inventoryOverlay?.classList.contains('is-open')) {
        invChanged = renderInventoryContents(snapshot.inventory, false);
      }
    }
    if (dom.stashOverlay?.classList.contains('is-open') && snapshot.stashModal) {
      renderStashContents(snapshot.stashModal, false);
    }
    if (dom.npcOverlay?.classList.contains('is-open')) {
      if (snapshot.npcModal) {
        renderNpcModalContents(snapshot.npcModal);
      } else if (lastNpcState && (snapshot.gold !== undefined || rawCores !== undefined || (invChanged && activeNpcRole === 'blacksmith'))) {
        const nextGold = snapshot.gold !== undefined ? snapshot.gold : lastNpcState.gold;
        const nextCores = rawCores !== undefined ? rawCores : (lastNpcState.crystalCores ?? lastNpcState.cores);
        if (nextGold !== lastNpcState.gold || nextCores !== (lastNpcState.crystalCores ?? lastNpcState.cores) || (invChanged && activeNpcRole === 'blacksmith')) {
          renderNpcModalContents({ ...lastNpcState, gold: nextGold, crystalCores: nextCores });
        }
      }
    }

    const dayPhase = resolveDayPhaseFromSnapshot(snapshot);
    const tormentVal =
      snapshot.tormentLevel != null ? clamp(Math.round(Number(snapshot.tormentLevel) || 0), 0, 3) : null;
    const bossRushSec = snapshot.bossRushTimeSec ?? snapshot.bossRushElapsedSec;
    const bossRushActive = Boolean(snapshot.bossRushActive || bossRushSec != null);

    if (snapshot.tormentLevel != null || snapshot.unlockedTorment != null || snapshot.bossRushUnlocked != null) {
      syncTormentAndBossRushUi({
        tormentLevel: snapshot.tormentLevel,
        unlockedTorment: snapshot.unlockedTorment,
        bossRushUnlocked: snapshot.bossRushUnlocked,
        dungeonsCleared: snapshot.dungeonsCleared,
      });
    }

    if (dom.dayPhasePill) {
      const showDay = Boolean(dayPhase);
      dom.dayPhasePill.classList.toggle('is-hidden', !showDay);
      if (showDay) {
        dom.dayPhasePill.classList.remove('phase-dawn', 'phase-day', 'phase-dusk', 'phase-night');
        const slug = dayPhase.toLowerCase();
        if (slug === 'dawn' || slug === 'day' || slug === 'dusk' || slug === 'night') {
          dom.dayPhasePill.classList.add(`phase-${slug}`);
        }
        if (dom.dayPhasePill.textContent !== dayPhase) {
          dom.dayPhasePill.textContent = dayPhase;
        }
      }
    }

    const showTormentPill = tormentVal != null && tormentVal > 0;
    if (dom.tormentPill) {
      dom.tormentPill.classList.toggle('is-hidden', !showTormentPill);
      if (showTormentPill) {
        const tLabel = TORMENT_NAMES[tormentVal] || `TORMENT ${tormentVal}`;
        if (dom.tormentPill.textContent !== tLabel) dom.tormentPill.textContent = tLabel;
      }
    }

    if (dom.bossRushPill) {
      dom.bossRushPill.classList.toggle('is-hidden', !bossRushActive);
      if (bossRushActive) {
        const wavePart = snapshot.bossRushWave ? `${snapshot.bossRushWave}/${snapshot.bossRushTotal || 3} · ` : '';
        const brText = `BOSS RUSH ${wavePart}${formatDuration(bossRushSec ?? 0, false)}`;
        if (dom.bossRushPill.textContent !== brText) dom.bossRushPill.textContent = brText;
      }
    }

    if (dom.hudEnvPills) {
      const anyEnv = Boolean(dayPhase) || showTormentPill || bossRushActive;
      dom.hudEnvPills.classList.toggle('is-hidden', !anyEnv);
    }

    if (snapshot.gamepadConnected !== undefined) {
      const nextConnected = Boolean(snapshot.gamepadConnected);
      const nextName =
        snapshot.gamepadName != null ? String(snapshot.gamepadName).trim() : currentGamepadStatus.name;
      if (
        nextConnected !== currentGamepadStatus.connected ||
        nextName !== currentGamepadStatus.name
      ) {
        currentGamepadStatus = { connected: nextConnected, name: nextName };
        renderGamepadStatusUI();
      } else if (dom.gamepadPill) {
        dom.gamepadPill.classList.toggle('is-hidden', !nextConnected);
      }
    }

    if (dom.btnSprint && snapshot.sprinting !== undefined) {
      const sprinting = Boolean(snapshot.sprinting);
      dom.btnSprint.classList.toggle('is-active', sprinting);
      dom.btnSprint.setAttribute('aria-pressed', sprinting ? 'true' : 'false');
      const nextTitle = sprinting
        ? 'Sprint Active (+25% SPD · V / Shift)'
        : 'Toggle Out-of-Combat Sprint (+25% SPD · V / Shift)';
      if (dom.btnSprint.title !== nextTitle) dom.btnSprint.title = nextTitle;
      if (dom.sprintStateText) {
        const stLabel = sprinting ? 'ON' : 'OFF';
        if (dom.sprintStateText.textContent !== stLabel) dom.sprintStateText.textContent = stLabel;
      }
    }

    syncStanceButton(
      snapshot.heroId ? String(snapshot.heroId).toLowerCase() : cache.heroId,
      snapshot.weaponStance ?? snapshot.stance
    );
  }

  function showBanner(text, durationMs = 2200) {
    clearTimeout(bannerTimer);
    if (!dom.banner || !dom.bannerText) return;

    const message = text ? String(text).trim() : '';
    if (!message) {
      dom.banner.classList.add('is-hidden');
      dom.banner.classList.remove('is-animate');
      dom.banner.setAttribute('aria-hidden', 'true');
      return;
    }

    dom.bannerText.textContent = message;
    dom.banner.classList.remove('is-hidden', 'is-animate');
    void dom.banner.offsetWidth;
    dom.banner.classList.add('is-animate');
    dom.banner.setAttribute('aria-hidden', 'false');

    if (typeof durationMs === 'number' && durationMs > 0) {
      bannerTimer = setTimeout(() => {
        if (!dom.banner) return;
        dom.banner.classList.add('is-hidden');
        dom.banner.classList.remove('is-animate');
        dom.banner.setAttribute('aria-hidden', 'true');
      }, durationMs);
    }
  }

  // Bind UI Listeners
  listen(dom.btnPlay, 'click', async () => {
    dom.btnPlay.blur();
    // NEW RUN erases the single save slot once a hero is confirmed: ask first (clearCampaignRun keeps a backup)
    if (lastSavedRun) {
      const ok = await confirmDialog({
        title: 'START A NEW RUN?',
        message: `This erases your saved run (${formatSavedRunSummary(lastSavedRun)}). A backup copy of it is kept.`,
        confirmLabel: 'ERASE & START NEW',
        cancelLabel: 'KEEP MY RUN',
        host: dom.titleOverlay?.parentElement,
      });
      if (!ok) {
        dom.btnContinue?.focus({ preventScroll: true });
        return;
      }
    }
    hideTitle();
    callbacks.onStartGame?.();
  });

  if (dom.btnContinue) {
    listen(dom.btnContinue, 'click', () => {
      dom.btnContinue.blur();
      hideTitle();
      callbacks.onContinueRun?.(lastSavedRun);
    });
  }

  if (dom.selectCards) {
    listen(dom.selectCards, 'click', (e) => {
      const card = e.target.closest?.('[data-hero-id]');
      if (!card) return;
      selectHeroStep1(card.dataset.heroId, { pulseStep2: true });
    });

    listen(dom.selectCards, 'dblclick', (e) => {
      const card = e.target.closest?.('[data-hero-id]');
      if (!card) return;
      selectHeroStep1(card.dataset.heroId, { pulseStep2: true, focusStep2: true });
    });

    listen(dom.selectCards, 'keydown', (e) => {
      const card = e.target.closest?.('[data-hero-id]');
      if (!card) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        selectHeroStep1(card.dataset.heroId, { pulseStep2: true, focusStep2: true });
      } else if (e.key === ' ') {
        e.preventDefault();
        selectHeroStep1(card.dataset.heroId, { pulseStep2: true });
      }
    });
  }

  if (dom.selectModelCards) {
    listen(dom.selectModelCards, 'click', (e) => {
      const card = e.target.closest?.('[data-visual-style]');
      if (!card) return;
      selectVisualStyleFromUI(card.dataset.visualStyle);
    });

    listen(dom.selectModelCards, 'dblclick', (e) => {
      const card = e.target.closest?.('[data-visual-style]');
      if (!card) return;
      const chosenStyle = selectVisualStyleFromUI(card.dataset.visualStyle);
      confirmHeroSelection(selectedHeroId, chosenStyle);
    });

    listen(dom.selectModelCards, 'keydown', (e) => {
      const card = e.target.closest?.('[data-visual-style]');
      if (!card) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        const chosenStyle = selectVisualStyleFromUI(card.dataset.visualStyle);
        confirmHeroSelection(selectedHeroId, chosenStyle);
      } else if (e.key === ' ') {
        e.preventDefault();
        selectVisualStyleFromUI(card.dataset.visualStyle);
      }
    });
  }

  listen(dom.btnEnterArena, 'click', () => {
    dom.btnEnterArena.blur();
    confirmHeroSelection(selectedHeroId, selectedVisualStyle);
  });

  if (dom.upgradeDock) {
    const swallowPointer = (e) => {
      e.stopPropagation();
    };
    listen(dom.upgradeDock, 'pointerdown', swallowPointer);
    listen(dom.upgradeDock, 'mousedown', swallowPointer);
    listen(dom.upgradeDock, 'click', (e) => {
      e.stopPropagation();
      const cardBtn = e.target.closest?.('[data-upgrade-index]');
      if (!cardBtn) return;
      cardBtn.blur();
      const idx = Number(cardBtn.dataset.upgradeIndex);
      if (Number.isInteger(idx)) {
        pickUpgradeByIndex(idx);
      }
    });
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    listen(
      window,
      'keydown',
      (e) => {
        if (dom.stashOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            closeStashModal(true);
          }
          return;
        }

        if (dom.npcOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            closeNpcModal(true);
          }
          return;
        }

        if (dom.inventoryOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape' || e.key === 'i' || e.key === 'I' || e.code === 'KeyI') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            closeInventory(true);
          }
          return;
        }

        if (dom.mapOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape' || e.key === 'm' || e.key === 'M' || e.code === 'KeyM') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            closeWorldMap(true);
          }
          return;
        }

        if (dom.mouseOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            if (activeControlsTab === 'xbox' && capturingXboxAction) {
              capturingXboxAction = null;
              renderXboxBindRows();
            } else {
              closeMouseConfig();
            }
          }
          return;
        }

        if (dom.menuOverlay?.classList.contains('is-open')) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            closeMenu(true);
          } else if (e.key === 'Tab' && !isConfirmDialogOpen()) {
            // Tab moves through the menu's buttons (the game's own Tab, hero select, never sees it)
            e.preventDefault();
            e.stopImmediatePropagation?.();
            cycleDialogFocus(dom.menuOverlay, e.shiftKey);
          }
          return;
        }

        if (dom.titleOverlay?.classList.contains('is-open')) {
          // A focused title button takes Enter itself; otherwise Enter continues the saved run, or starts one
          const focusedBtn = document.activeElement instanceof HTMLButtonElement && dom.titleOverlay.contains(document.activeElement);
          if (e.key === 'Enter' && !isConfirmDialogOpen() && !focusedBtn) {
            e.preventDefault();
            e.stopImmediatePropagation?.();
            if (lastSavedRun && dom.btnContinue) {
              dom.btnContinue.click();
            } else {
              hideTitle();
              callbacks.onStartGame?.();
            }
          }
        }
      },
      { capture: true }
    );
  }

  if (dom.tabControlsMouse) {
    listen(dom.tabControlsMouse, 'click', () => {
      dom.tabControlsMouse.blur();
      setControlsTab('mouse');
    });
  }

  if (dom.tabControlsXbox) {
    listen(dom.tabControlsXbox, 'click', () => {
      dom.tabControlsXbox.blur();
      setControlsTab('xbox');
    });
  }

  if (dom.xboxBindRows) {
    listen(dom.xboxBindRows, 'click', (e) => {
      const rowBtn = e.target.closest?.('[data-xbox-action]');
      if (!rowBtn) return;
      rowBtn.blur();
      const actionKey = rowBtn.dataset.xboxAction;
      if (!XBOX_ACTION_KEY_SET.has(actionKey)) return;
      lastXboxCaptureFeedback = '';
      capturingXboxAction = capturingXboxAction === actionKey ? null : actionKey;
      renderXboxBindRows();
    });
  }

  if (dom.xboxButtonChips) {
    listen(dom.xboxButtonChips, 'click', (e) => {
      const chipBtn = e.target.closest?.('[data-xbox-chip]');
      if (!chipBtn || !capturingXboxAction) return;
      chipBtn.blur();
      const idx = Number(chipBtn.dataset.xboxChip);
      assignXboxButton(capturingXboxAction, idx);
    });
  }

  if (dom.btnXboxCancelCapture) {
    listen(dom.btnXboxCancelCapture, 'click', () => {
      dom.btnXboxCancelCapture.blur();
      capturingXboxAction = null;
      renderXboxBindRows();
    });
  }

  if (dom.mouseBindRows) {
    listen(dom.mouseBindRows, 'change', (e) => {
      const selectEl = e.target.closest?.('[data-mouse-button]');
      if (!selectEl) return;
      const btnKey = selectEl.dataset.mouseButton;
      const val = String(selectEl.value || 'none').toLowerCase();
      if (!btnKey || !VALID_BIND_VALUES.has(val)) return;
      currentMouseBinds = { ...currentMouseBinds, [btnKey]: val };
      applyMouseBadgesToActionBar();
      callbacks.onUpdateMouseBinds?.({ ...currentMouseBinds });
    });
  }

  listen(dom.btnMouse, 'click', () => {
    dom.btnMouse.blur();
    openMouseConfig();
  });

  listen(dom.btnMouseReset, 'click', () => {
    dom.btnMouseReset.blur();
    if (activeControlsTab === 'xbox') {
      capturingXboxAction = null;
      const defaultXbox = externalStorageMod?.DEFAULT_GAMEPAD_BINDS || FALLBACK_GAMEPAD_BINDS;
      currentGamepadBinds = normalizeGamepadBindsLocal(defaultXbox);
      lastXboxCaptureFeedback = 'Padrões do controle Xbox restaurados.';
      renderXboxBindRows();
      callbacks.onChangeGamepadBinds?.({ ...currentGamepadBinds });
    } else {
      setMouseBinds(DEFAULT_MOUSE_BINDS);
      renderMouseBindRows();
      callbacks.onUpdateMouseBinds?.({ ...currentMouseBinds });
    }
  });

  listen(dom.btnMouseDone, 'click', () => {
    dom.btnMouseDone.blur();
    closeMouseConfig();
  });

  if (dom.mouseOverlay) {
    listen(dom.mouseOverlay, 'click', (e) => {
      if (e.target === dom.mouseOverlay) {
        closeMouseConfig();
      }
    });
  }

  if (dom.mapFastTravelList) {
    listen(dom.mapFastTravelList, 'click', (e) => {
      const btn = e.target.closest?.('[data-campfire-index]');
      if (!btn || btn.disabled) return;
      btn.blur();
      const idx = Number(btn.dataset.campfireIndex);
      if (Number.isInteger(idx) && activeMapCampfires[idx]) {
        const cf = activeMapCampfires[idx];
        closeWorldMap(false);
        callbacks.onFastTravel?.(cf);
      }
    });
  }

  listen(dom.btnMap, 'click', () => {
    dom.btnMap.blur();
    callbacks.onToggleMap?.();
  });

  if (dom.btnInventory) {
    listen(dom.btnInventory, 'click', () => {
      dom.btnInventory.blur();
      const isOpen = Boolean(dom.inventoryOverlay?.classList.contains('is-open'));
      if (isOpen) {
        closeInventory(true);
      } else if (typeof callbacks.onToggleInventory === 'function') {
        callbacks.onToggleInventory(true);
      } else {
        openInventory(lastInvState || {});
      }
    });
  }

  if (dom.btnInventoryClose) {
    listen(dom.btnInventoryClose, 'click', () => {
      dom.btnInventoryClose.blur();
      closeInventory(true);
    });
  }

  if (dom.inventoryOverlay) {
    const swallowInvPointer = (e) => {
      e.stopPropagation();
    };
    listen(dom.inventoryOverlay, 'pointerdown', swallowInvPointer);
    listen(dom.inventoryOverlay, 'mousedown', swallowInvPointer);
    listen(dom.inventoryOverlay, 'click', (e) => {
      e.stopPropagation();
      if (e.target === dom.inventoryOverlay) {
        closeInventory(true);
      }
    });
  }

  if (dom.invBackpackGrid) {
    listen(dom.invBackpackGrid, 'click', (e) => {
      const actionBtn = e.target.closest?.('[data-inv-action]');
      if (!actionBtn) return;
      actionBtn.blur();
      const idx = Number(actionBtn.dataset.bagIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx >= activeBagItems.length) return;
      const item = activeBagItems[idx];
      if (!item) return;
      const action = actionBtn.dataset.invAction;
      let nextState = null;
      if (action === 'equip') {
        nextState = callbacks.onEquipItem?.(item, idx);
      } else if (action === 'salvage') {
        // Rare and better need a second click, so one stray click cannot turn a legendary into gold
        if (normalizeItemRarity(item.rarity) !== 'common' && actionBtn.dataset.armed !== '1') {
          actionBtn.dataset.armed = '1';
          actionBtn.textContent = 'CONFIRM?';
          return;
        }
        nextState = callbacks.onSalvageItem?.(item, idx);
      }
      if (nextState && typeof nextState === 'object' && (nextState.equipped || nextState.backpack || nextState.bag)) {
        openInventory(nextState);
      }
    });
  }

  if (dom.btnNpcClose) {
    listen(dom.btnNpcClose, 'click', () => {
      dom.btnNpcClose.blur();
      closeNpcModal(true);
    });
  }

  if (dom.npcOverlay) {
    const swallowNpcPointer = (e) => {
      e.stopPropagation();
    };
    listen(dom.npcOverlay, 'pointerdown', swallowNpcPointer);
    listen(dom.npcOverlay, 'mousedown', swallowNpcPointer);
    listen(dom.npcOverlay, 'click', (e) => {
      e.stopPropagation();
      if (e.target === dom.npcOverlay) {
        closeNpcModal(true);
      }
    });
  }

  if (dom.npcContent) {
    listen(dom.npcContent, 'click', (e) => {
      const tabBtn = e.target.closest?.('[data-bs-tab]');
      if (tabBtn) {
        tabBtn.blur();
        const nextTab = tabBtn.dataset.bsTab;
        if (nextTab === 'forge' || nextTab === 'enchant' || nextTab === 'fuse') {
          activeBlacksmithTab = nextTab;
          renderNpcModalContents(lastNpcState || {});
        }
        return;
      }

      const targetBtn = e.target.closest?.('[data-bs-target]');
      if (targetBtn) {
        targetBtn.blur();
        bsSelectedTargetKey = targetBtn.dataset.bsTarget || '';
        renderNpcModalContents(lastNpcState || {});
        return;
      }

      const elemBtn = e.target.closest?.('[data-bs-element]');
      if (elemBtn) {
        elemBtn.blur();
        bsSelectedElement = elemBtn.dataset.bsElement || 'fire';
        renderNpcModalContents(lastNpcState || {});
        return;
      }

      const fusePickBtn = e.target.closest?.('[data-bs-fuse-index]');
      if (fusePickBtn && !fusePickBtn.disabled) {
        fusePickBtn.blur();
        const idx = Number(fusePickBtn.dataset.bsFuseIndex);
        if (Number.isInteger(idx)) {
          const existingPos = bsSelectedFuseIndices.indexOf(idx);
          if (existingPos >= 0) {
            bsSelectedFuseIndices.splice(existingPos, 1);
          } else if (bsSelectedFuseIndices.length < 3) {
            bsSelectedFuseIndices.push(idx);
          }
          renderNpcModalContents(lastNpcState || {});
        }
        return;
      }

      const autoFuseBtn = e.target.closest?.('[data-bs-auto-fuse]');
      if (autoFuseBtn && !autoFuseBtn.disabled) {
        autoFuseBtn.blur();
        const buckets = new Map();
        activeFuseBag.forEach((it, idx) => {
          if (!it) return;
          const r = normalizeItemRarity(it.rarity);
          if (!NEXT_FUSE_RARITY[r]) return;
          if (!buckets.has(r)) buckets.set(r, []);
          buckets.get(r).push(idx);
        });
        for (const r of ['common', 'rare', 'epic']) {
          const list = buckets.get(r);
          if (list && list.length >= 3) {
            bsSelectedFuseIndices = list.slice(0, 3);
            break;
          }
        }
        renderNpcModalContents(lastNpcState || {});
        return;
      }

      const btn = e.target.closest?.('.npc-action-btn');
      if (!btn || btn.disabled) return;
      btn.blur();
      const kind = btn.dataset.npcKind;
      let nextState = null;
      if (kind === 'blacksmith') {
        const idx = Number(btn.dataset.offerIndex);
        const offer = activeNpcOffers[idx] || { id: btn.dataset.offerId };
        nextState = callbacks.onBlacksmithUpgrade?.(offer.id || btn.dataset.offerId, offer);
      } else if (kind === 'blacksmith-enchant') {
        const targetCand = activeEnchantCandidates.find((c) => c.key === bsSelectedTargetKey) || activeEnchantCandidates[0];
        if (targetCand) {
          const targetRef = {
            kind: targetCand.kind,
            source: targetCand.kind,
            slot: targetCand.slot,
            bagIndex: targetCand.bagIndex,
            index: targetCand.index,
            id: targetCand.id,
            item: targetCand.item,
          };
          nextState = callbacks.onBlacksmithEnchant?.(targetRef, bsSelectedElement);
        }
      } else if (kind === 'blacksmith-fuse') {
        const indices = [...bsSelectedFuseIndices];
        if (indices.length === 3) {
          bsSelectedFuseIndices = [];
          nextState = callbacks.onBlacksmithFuse?.(indices);
        }
      } else if (kind === 'alchemist') {
        const idx = Number(btn.dataset.offerIndex);
        const offer = activeNpcOffers[idx] || { id: btn.dataset.offerId };
        nextState = callbacks.onAlchemistBuy?.(offer.id || btn.dataset.offerId, offer);
      } else if (kind === 'commander') {
        const qAction = btn.dataset.questAction || 'accept';
        nextState = callbacks.onQuestAction?.(qAction, activeNpcQuest);
      }
      if (nextState && typeof nextState === 'object' && (nextState.role || nextState.npc || nextState.offers || nextState.quest || nextState.backpack || nextState.equipped)) {
        openNpcModal(nextState);
      }
    });
  }

  if (dom.btnStashClose) {
    listen(dom.btnStashClose, 'click', () => {
      dom.btnStashClose.blur();
      closeStashModal(true);
    });
  }

  if (dom.stashOverlay) {
    const swallowStashPointer = (e) => {
      e.stopPropagation();
    };
    listen(dom.stashOverlay, 'pointerdown', swallowStashPointer);
    listen(dom.stashOverlay, 'mousedown', swallowStashPointer);
    listen(dom.stashOverlay, 'click', (e) => {
      e.stopPropagation();
      if (e.target === dom.stashOverlay) {
        closeStashModal(true);
        return;
      }
      const actionBtn = e.target.closest?.('[data-stash-action]');
      if (!actionBtn || actionBtn.disabled) return;
      actionBtn.blur();
      const idx = Number(actionBtn.dataset.itemIndex);
      if (!Number.isInteger(idx) || idx < 0) return;
      const mode = actionBtn.dataset.stashAction;
      let nextState = null;
      if (mode === 'store') {
        nextState = callbacks.onStashStore?.(idx, activeStashBag[idx]);
      } else if (mode === 'take') {
        nextState = callbacks.onStashTake?.(idx, activeStashVault[idx]);
      }
      if (nextState && typeof nextState === 'object' && (nextState.stash || nextState.vault || nextState.backpack || nextState.bag)) {
        openStashModal(nextState);
      }
    });
  }

  for (const selectorEl of [dom.titleTormentSelector, dom.mapTormentSelector]) {
    if (!selectorEl) continue;
    listen(selectorEl, 'click', (e) => {
      const btn = e.target.closest?.('[data-torment-tier]');
      if (!btn || btn.disabled) return;
      btn.blur();
      const tier = clamp(Math.round(Number(btn.dataset.tormentTier) || 0), 0, 3);
      syncTormentAndBossRushUi({ tormentLevel: tier });
      callbacks.onSetTorment?.(tier);
    });
  }

  if (dom.btnBossRush) {
    listen(dom.btnBossRush, 'click', () => {
      if (dom.btnBossRush.disabled) return;
      dom.btnBossRush.blur();
      hideTitle();
      callbacks.onStartBossRush?.();
    });
  }

  if (dom.btnMapBossRush) {
    listen(dom.btnMapBossRush, 'click', () => {
      if (dom.btnMapBossRush.disabled) return;
      dom.btnMapBossRush.blur();
      closeWorldMap(false);
      callbacks.onStartBossRush?.();
    });
  }

  if (dom.btnSprint) {
    listen(dom.btnSprint, 'click', (e) => {
      e.stopPropagation();
      dom.btnSprint.blur();
      callbacks.onToggleSprint?.();
    });
  }

  if (dom.btnStance) {
    listen(dom.btnStance, 'click', (e) => {
      e.stopPropagation();
      dom.btnStance.blur();
      callbacks.onToggleStance?.();
    });
  }

  if (dom.btnPotionHp) {
    listen(dom.btnPotionHp, 'click', (e) => {
      e.stopPropagation();
      dom.btnPotionHp.blur();
      callbacks.onUsePotion?.('hp');
    });
  }

  if (dom.btnPotionMp) {
    listen(dom.btnPotionMp, 'click', (e) => {
      e.stopPropagation();
      dom.btnPotionMp.blur();
      callbacks.onUsePotion?.('mp');
    });
  }

  listen(dom.minimapWrap, 'click', () => {
    callbacks.onToggleMap?.();
  });

  listen(dom.interactPrompt, 'click', () => {
    dom.interactPrompt.blur();
    callbacks.onInteract?.();
  });

  listen(dom.btnMapClose, 'click', () => {
    dom.btnMapClose.blur();
    closeWorldMap(true);
  });

  if (dom.mapOverlay) {
    listen(dom.mapOverlay, 'click', (e) => {
      if (e.target === dom.mapOverlay) {
        closeWorldMap(true);
      }
    });
  }

  if (dom.actionBar) {
    listen(dom.actionBar, 'click', (e) => {
      const slot = e.target.closest?.('[data-action-slot]');
      if (!slot) return;
      slot.blur();
      const actionKey = slot.dataset.actionKey || '';
      if (actionKey) {
        callbacks.onTriggerAction?.(actionKey);
      }
    });
  }

  if (dom.btnMenu) {
    listen(dom.btnMenu, 'click', () => {
      dom.btnMenu.blur();
      // main decides: a refused open (scene transition, title, select) must not leave the overlay up
      callbacks.onOpenMenu?.(!isMenuOpen());
    });
  }

  if (dom.btnMenuClose) {
    listen(dom.btnMenuClose, 'click', () => {
      dom.btnMenuClose.blur();
      closeMenu(true);
    });
  }

  if (dom.menuOverlay) {
    const swallowMenuPointer = (e) => {
      e.stopPropagation();
    };
    listen(dom.menuOverlay, 'pointerdown', swallowMenuPointer);
    listen(dom.menuOverlay, 'mousedown', swallowMenuPointer);
    listen(dom.menuOverlay, 'click', (e) => {
      e.stopPropagation();
      if (e.target === dom.menuOverlay) {
        closeMenu(true);
      }
    });
  }

  listen(dom.btnFullscreen, 'click', () => {
    dom.btnFullscreen.blur();
    callbacks.onToggleFullscreen?.();
  });

  listen(dom.btnMute, 'click', () => {
    dom.btnMute.blur();
    callbacks.onToggleMute?.();
  });

  listen(dom.btnRespawn, 'click', () => {
    dom.btnRespawn.blur();
    closeMenu(true);
    callbacks.onRespawnWave?.();
  });

  listen(dom.btnSwitchHero, 'click', () => {
    dom.btnSwitchHero.blur();
    // Back to play first, so a refused switch (combat, fallen) leaves the game running, not a hidden menu
    closeMenu(true);
    callbacks.onOpenSelect?.();
  });

  applyMouseBadgesToActionBar();

  function destroy() {
    clearTimeout(bannerTimer);
    clearTimeout(comboPopTimer);
    stopSelectPreviewLoop();
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      fn();
    }
  }

  return {
    showTitle,
    hideTitle,
    showSelect,
    hideSelect,
    getSelectedHeroId,
    getSelectedVisualStyle,
    setSelectedVisualStyle,
    showUpgrades,
    hideUpgrades,
    setMouseBinds,
    openMouseConfig,
    closeMouseConfig,
    openMenu,
    closeMenu,
    isMenuOpen,
    setGamepadBinds,
    setGamepadStatus,
    isGamepadCapturing,
    applyCapturedGamepadButton,
    getMinimapCanvas,
    getWorldMapCanvas,
    drawMinimap,
    openWorldMap,
    closeWorldMap,
    openInventory,
    closeInventory,
    openNpcModal,
    closeNpcModal,
    openStashModal,
    closeStashModal,
    setHeroMeta,
    updateState,
    showBanner,
    setFullscreenState,
    destroy,
  };
}
