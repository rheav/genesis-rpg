/**
 * Phase 11 Deep Design Dossier & Sandbox Data Module:
 * Necromante (Blightcaster / Soul Reaper) & Clerigo (Luminary / Oraculo Solar)
 *
 * Self-contained ESM data module consumed by:
 * - mockups/necromancer-cleric-renderer.js (360-degree visual + sandbox runtime)
 * - mockups/necromancer-cleric-ui.js (interactive workbench & research dossier tabs)
 */

export const RESEARCH_COMPARISON = {
  title: 'Pesquisa ARPG & Matriz de Identidade de Classes',
  summary:
    'Síntese mecânica baseada em referências consagradas de ARPGs isométricos e fantasia sombria/sagrada para garantir que Necromante e Clérigo entreguem fantasias distintas e zero sobreposição com as 4 classes atuais (Knight, Mage, Ranger, Paladin).',
  references: [
    {
      game: 'Diablo II / IV',
      necromancerTakeaway:
        'Curse amplificadora (Amplify Damage / Decrepify) + Blight em área + colheita sangrenta de almas sem depender só de lacaios passivos.',
      clericTakeaway:
        'Milagres sagrados em anel que purgam status, punem Mortos-Vivos com dano extra e sustentam a linha de frente à distância.',
    },
    {
      game: 'Path of Exile',
      necromancerTakeaway:
        'Combo Essence Drain + Contagion + Bane: aplicar maldição + DoTs empilhados e detonar/espalhar quando o primeiro alvo cai.',
      clericTakeaway:
        'Projéteis sagrados em feixe/arco prismático perfurante alinhados com zonas de Consagração (Consecrated Ground) que regeneram HP.',
    },
    {
      game: 'Last Epoch',
      necromancerTakeaway:
        'Acolyte / Lich Harvest: converter dano ao longo do tempo acumulado (Poison + Necrotic) em bursts de ceifa que devolvem vida e recurso.',
      clericTakeaway:
        'Paladino foca em placa/martelo de perto; Oráculo/Clérigo foca em cast ágil, Searing marks acumulativas e feixes solares longos.',
    },
    {
      game: 'D&D 5e & Elden Ring',
      necromancerTakeaway:
        'School of Necromancy / Death Rancor: caveiras flutuantes e foice espectral (Grim Reaper) em vez de bolas de fogo elementais.',
      clericTakeaway:
        'Light/Life Domain + Loretta Greatbow / Golden Order: Arco Divino de Luz Sólida que perfura fileiras inteiras + Spirit Guardians/Sanctuary AoE.',
    },
  ],
  roleMatrix: [
    {
      id: 'knight',
      name: 'Knight',
      role: 'Lutador / Parry Físico',
      armor: 'Placa Pesada',
      range: 'Corpo a corpo',
      resource: 'STAMINA (100)',
      coreLoop: 'Slash -> Combo 3 hits -> Dash Strike -> Ground Slam',
      overlapRisk: 'Zero — combate físico direto sem magia DoT nem cura em área.',
    },
    {
      id: 'paladin',
      name: 'Paladin',
      role: 'Templário Tanque Híbrido',
      armor: 'Placa Sagrada (145 HP)',
      range: 'Curto / Médio (Martelos)',
      resource: 'FAITH (120)',
      coreLoop: '2H Warhammer / Sunblade+Aegis -> Parry -> Martelos Orbitais -> Wrath AoE',
      overlapRisk:
        'Zero com Clérigo: Paladino é tanque frontal de placa com martelo/escudo; Clérigo é conjurador em vestes com Arco Perfurante linear e Santuário de cura.',
    },
    {
      id: 'mage',
      name: 'Mage (Warlock)',
      role: 'Mago Elemental de Burst',
      armor: 'Robe Arcano (100 HP)',
      range: 'Médio-Longo',
      resource: 'MANA (120)',
      coreLoop: 'Arcane Bolt -> Fireball -> Frost Nova -> Lightning Call (Stun)',
      overlapRisk:
        'Zero com Necromante: Mage foca burst elemental instantâneo (Fogo/Gelo/Raio); Necromante foca atrito prolongado (Curse + Blight DoT + Poison) e Soul Harvest.',
    },
    {
      id: 'ranger',
      name: 'Ranger',
      role: 'Atirador Crítico / Mobilidade',
      armor: 'Couro Tático',
      range: 'Longo Físico + Adagas',
      resource: 'FOCUS (100)',
      coreLoop: 'Quick Shot -> Dagger Flurry -> Arrow Volley (cone) -> Starfall',
      overlapRisk:
        'Zero com Clérigo: Ranger usa aljava física/flechas em leque e veneno/sangramento; Clérigo conjura 1 Arco de Luz perfurante que atravessa TODA a linha inimiga.',
    },
    {
      id: 'necromancer',
      name: 'Necromante',
      title: 'Arauto da Peste',
      role: 'Blightcaster / Soul Reaper (DoT & Maldições)',
      armor: 'Vestes Sombrias (108 HP)',
      range: 'Médio-Longo + Ceifa Arc',
      resource: 'SOUL (120)',
      coreLoop: 'Hex Sigil (+35% DoT) -> Empilhar Blight/Poison -> Ceifar/Detonar Stacks',
      overlapRisk: 'Único especialista em Maldições, Contagion em cadeia e detonações de DoT.',
      isNew: true,
    },
    {
      id: 'cleric',
      name: 'Clérigo',
      title: 'Oráculo Solar',
      role: 'Luminary / Ranged Sanctifier (Linha Perfurante & Cura)',
      armor: 'Vestes Sagradas (122 HP)',
      range: 'Longo Linear (360px) + Santuário AoE',
      resource: 'GRACE (130)',
      coreLoop: 'Radiant Bolt (Searing) -> Solar Piercer (perfura linha) -> Sanctuary Well -> Dawn',
      overlapRisk: 'Único especialista em linha perfurante sagrada de longo alcance e cura ativa em área.',
      isNew: true,
    },
  ],
};

export const CLASS_CONCEPTS = {
  necromancer: {
    id: 'necromancer',
    name: 'Necromante',
    englishName: 'Necromancer',
    title: 'Arauto da Peste',
    archetype: 'Blightcaster / Soul Reaper',
    tagline: 'Atrito necrótico implacável: amaldiçoe, empilhe podridão viva e ceife todas as almas num único arco mortal.',
    accentColor: '#b678ff',
    secondaryColor: '#6ae696',
    gradient: 'linear-gradient(135deg, #1b0f30 0%, #0d211b 100%)',
    resource: {
      label: 'SOUL',
      max: 120,
      regenPerSec: 10,
      hitGain: 6,
      color: '#a864ff',
      barClass: 'soul',
    },
    stats: {
      hp: 108,
      resourceMax: 120,
      speed: 80,
      armorType: 'Vestes Sombrias',
      rangeProfile: 'Médio-Longo (260–310px)',
      critBase: '12%',
      passiveTrait: 'Contágio Maldito: alvos sob Hex recebem +35% dano DoT e explodem ao morrer',
    },
    statCards: [
      { label: 'HP', value: '108' },
      { label: 'SOUL', value: '120' },
      { label: 'VEL.', value: '80' },
      { label: 'ARMADURA', value: 'Vestes Sombrias' },
      { label: 'ALCANCE', value: 'Médio-Longo' },
      { label: 'FOCO', value: 'DoT / Curse / Reap' },
    ],
    coreLoop: [
      { step: '01', title: 'Amaldiçoar (Hex)', detail: 'Abra [3] Hex Sigil para reduzir velocidade inimiga (-30%) e amplificar DoTs em +35%.' },
      { step: '02', title: 'Saturar (Miasma)', detail: 'Conjurando [4] Plague Miasma, mãos ósseas prendem o grupo e empilham Poison + Blight.' },
      { step: '03', title: 'Alimentar (Bolt)', detail: 'Dispare [1] Blight Bolt para gerar +6 SOUL e somar stacks de podridão com segurança.' },
      { step: '04', title: 'Ceifar (Harvest)', detail: 'Feche com [5] Soul Harvest para consumir stacks acumulados em explosão massiva + cura.' },
    ],
    stances: [
      {
        id: 'scythe',
        name: 'Foice Ossuária 2H',
        tag: 'Postura Ceifadora',
        desc: 'Segura grande foice de coluna vertebral + lâmina espectral ciano-violeta em duas mãos; amplia alcance da Ceifa e dano de colheita.',
        bonus: '+15% Alcance em Soul Harvest · Visual: Foice Curva 2H',
      },
      {
        id: 'staff',
        name: 'Cajado Ossuário + Filactério',
        tag: 'Postura Conjuradora',
        desc: 'Empunha cajado de crânio com aura de praga na mão principal enquanto um filactério flutuante orbita na mão secundária.',
        bonus: '+15% Cadência em Blight Bolt & +2s Duração de Curse',
      },
    ],
    skills: [
      {
        key: '1',
        id: 'skull-bolt',
        name: 'Raio Caveira',
        nameEn: 'Skull Bolt',
        roleTag: 'Ataque Básico · +6 SOUL',
        cooldown: 0,
        cost: 0,
        castTime: '0.46s',
        damageFormula: '13 Dano Sombrio + 1x Blight DoT (5 dano/0.5s) + Curse',
        pixelfx: ['shadow/skull-bolt', 'status/cursed'],
        mechanics:
          'Dispara uma caveirinha espectral conectada a um raio necrótico em 360°. Cada impacto gera +6 SOUL, aplica 1 stack de Blight e marca de Maldição (Curse) no alvo.',
        synergy: 'Se o alvo estiver dentro do Plague Miasma, o impacto dispara 1 pulso imediato de veneno.',
        sandboxEffect: 'skull_bolt',
      },
      {
        key: '2',
        id: 'soul-ward',
        name: 'Égide Espectral / Passo Espectro',
        nameEn: 'Soul Ward / Wraith Step',
        roleTag: 'Defesa · Hold / Tap-Move',
        cooldown: 0.9,
        cost: 12,
        castTime: 'Instantâneo (Tap) / Contínuo (Hold)',
        damageFormula: '65% Mitigação (Hold) · Teleporte 94px + Maldição (Tap)',
        pixelfx: ['shadow/curse', 'arcane/blink-out', 'arcane/blink-in', 'shadow/shadow-flames'],
        mechanics:
          'Segurar [2] ativa escudo ósseo sombrio que absorve 65% do dano e amaldiçoa atacantes corpo-a-corpo. Tocar andando realiza Passo Espectral de 94px com 0.44s de invulnerabilidade.',
        synergy: 'Ao atravessar inimigos no Passo Espectral, aplica Curse (-20% defesa) no rastro sem interromper DoTs.',
        sandboxEffect: 'wraith_step',
      },
      {
        key: '3',
        id: 'hex-sigil',
        name: 'Selo Maldito',
        nameEn: 'Hex Sigil',
        roleTag: 'Skill 1 · Maldição Contagiosa',
        cooldown: 4.8,
        cost: 22,
        castTime: '0.48s',
        damageFormula: '18 Dano + Curse (6s): -30% Vel. e +35% Dano de DoT',
        pixelfx: ['shadow/hex-sigil', 'shadow/curse', 'status/cursed'],
        mechanics:
          'Grava um sigilo heptagonal no cursor que explode em runas roxas. Inimigos amaldiçoados sofrem +35% de todo dano contínuo (Blight/Poison) e detonam em Contagion ao morrer.',
        synergy: 'Qualquer morte sob Hex espalha metade dos stacks de Blight + Poison para inimigos a até 85px.',
        sandboxEffect: 'hex_sigil',
      },
      {
        key: '4',
        id: 'plague-miasma',
        name: 'Miasma da Peste',
        nameEn: 'Plague Miasma',
        roleTag: 'Skill 2 · Zona DoT + Raiz Sombria',
        cooldown: 6.4,
        cost: 30,
        castTime: '0.52s',
        damageFormula: '9 Dano / 0.5s por 3.2s + 2x Poison + Grasping Slow (40%)',
        pixelfx: ['shadow/plague-miasma', 'shadow/grasping-hands', 'status/poisoned'],
        mechanics:
          'Abre poça necrótica de borda verde-esmeralda borbulhante acompanhada de mãos sombrias que agarram os inimigos. Empilha Veneno e Blight a cada meio segundo dentro do raio de 72px.',
        synergy: 'Prende e agrupa inimigos lentos no centro para maximizar os stacks antes de apertar [5].',
        sandboxEffect: 'plague_miasma',
      },
      {
        key: '5',
        id: 'soul-harvest',
        name: 'Ceifa de Almas',
        nameEn: 'Soul Harvest',
        roleTag: 'Skill 3 · Detonação / Sustain',
        cooldown: 8.6,
        cost: 38,
        castTime: '0.58s',
        damageFormula: '36 Base + 12 Dano por stack de DoT/Curse consumido · Cura +5 HP/alvo',
        pixelfx: ['shadow/soul-drain', 'melee/scythe-reap', 'shadow/eclipse'],
        mechanics:
          'Varre o arco frontal em 360° com uma foice fantasma colossal (`scythe-reap`), sugando essência (`soul-drain`) e convertendo cada stack ativo de Blight/Poison/Curse em dano explosivo + cura instantânea.',
        synergy: 'Em inimigo com Hex + 4 stacks de Blight/Poison, atinge pico de 84+ de dano sombrio e regenera SOUL.',
        sandboxEffect: 'soul_harvest',
      },
    ],
    masteries: {
      tier5: {
        level: 5,
        slotHint: 'Aprimora Skill [3] ou [1]/[2]',
        choices: [
          {
            id: 'hex-detonation',
            name: 'Detonação do Selo',
            tag: 'Nv. 5 · Caminho Contágio',
            replacesSkill: '3',
            pixelfx: ['shadow/hex-sigil', 'shadow/dark-explosion'],
            desc: 'Hex Sigil passa a detonar após 1.4s quando um inimigo recebe 3+ stacks de DoT, causando 26 dano AoE e espalhando Blight para todo o bando.',
          },
          {
            id: 'orbiting-death-skulls',
            name: 'Crânios Orbitais da Morte',
            tag: 'Nv. 5 · Caminho Ocultista',
            replacesSkill: '3',
            pixelfx: ['shadow/necro-skulls'],
            desc: 'Substitui a conjuração passiva invocando 3 Crânios Necróticos orbitando o Necromante por 8s que avançam em alvos próximos aplicando Blight + Curse.',
          },
        ],
      },
      tier10: {
        level: 10,
        slotHint: 'Aprimora Ultimate [5] Soul Harvest',
        choices: [
          {
            id: 'void-black-hole',
            name: 'Singularidade do Vazio',
            tag: 'Nv. 10 · Caminho Entropia',
            replacesSkill: '5',
            pixelfx: ['shadow/black-hole', 'shadow/shadow-tendrils'],
            desc: 'Soul Harvest colapsa num Buraco Negro (`shadow/black-hole`) no cursor por 2.8s puxando todos os inimigos para o centro da Plague Miasma antes de detonar.',
          },
          {
            id: 'lich-reaper-form',
            name: 'Transfiguração Ceifadora (Lich)',
            tag: 'Nv. 10 · Caminho Lich',
            replacesSkill: '5',
            pixelfx: ['melee/scythe-reap', 'shadow/dark-explosion', 'shadow/eclipse'],
            desc: 'Teleporta-se com ceifa dupla de 360° e entra em Forma de Lich por 6s (+25% dano DoT, +15% velocidade, Soul Bolts com perfuração).',
          },
        ],
      },
    },
    companion: {
      name: 'Corvo da Peste / Grimório Crânio',
      nameEn: 'Plague Raven / Floating Skull',
      cadence: '7.5s (somente em combate ativo)',
      damage: '4 Dano Sombrio',
      pixelfx: ['critters/eyeball', 'critters/flying-skull'],
      effect: 'Aplica 4 de dano necrótico no alvo engajado e estende todos os DoTs + Curse ativos em +1.5s.',
    },
    palettes: {
      paletteMapName: 'PALETTE_MAPS.necromancer',
      dummyOverrides: {
        k: '#090612',
        A: '#d4d0c8', // Máscara/crânio cinza-osso
        B: '#8e869c',
        C: '#4a3560', // Túnica roxa machucada
        D: '#241736', // Sombra da veste
        E: '#b678ff', // Núcleo roxo espectral
        F: '#6ae696', // Acentos verde-praga
        G: '#1b3f30',
        J: '#181026', // Costura escura
        m: '#6ae696', // Olhos esmeralda
      },
      steelOverrides: {
        hi: '#e4fff0', // Fio espectral da foice
        a: '#a89fc2',
        b: '#5c4b7d',
        d: '#281d40',
        gold: '#6ae696', // Runas verde-praga nos metais
        goldD: '#1e5c42',
      },
      swatches: [
        { label: 'Obsidiana Vazio', hex: '#090612' },
        { label: 'Manto Violeta', hex: '#4a3560' },
        { label: 'Osso Antigo', hex: '#d4d0c8' },
        { label: 'Alma Violeta', hex: '#b678ff' },
        { label: 'Peste Esmeralda', hex: '#6ae696' },
      ],
    },
    anatomy360: {
      southFront: 'Capuz chifrudo pontudo visível, dois olhos verde-esmeralda brilhantes no rosto sombrio, cinto com fivela de crânio e costelas expostas.',
      northBack: 'Capa rasgada roxo-obsidiana passa para a camada frontal cobrindo as costas; ponta curva da foice e ombreiras de costelas se destacam por trás.',
      profile: 'Foice 2H projetada em ângulo com lâmina crescente ciano-esmeralda (ou Cajado Ossuário com Filactério orbital à frente).',
    },
    gearPool: [
      {
        templateId: 'necro_bone_scythe',
        name: 'Bone-Rib Scythe',
        slot: 'weapon',
        rarity: 'rare',
        desc: '+14% Dano, +6% Crit, +10% Alcance de Ceifa',
        bonuses: { dmgMult: 1.14, critBonus: 0.06, speed: 4 },
      },
      {
        templateId: 'necro_ossuary_staff',
        name: 'Ossuary Grimoire Staff',
        slot: 'weapon',
        rarity: 'epic',
        desc: '+19% Dano, +15% Dano DoT, -10% Recarga',
        bonuses: { dmgMult: 1.19, cooldownMult: 0.9, maxResource: 15 },
      },
      {
        templateId: 'necro_reaper_greatscythe',
        name: 'Harvester of the Pale Eclipse',
        slot: 'weapon',
        rarity: 'legendary',
        desc: '+26% Dano, +10% Crit, +8% Roubo de Vida, -12% CD',
        bonuses: { dmgMult: 1.26, critBonus: 0.1, lifesteal: 0.08, cooldownMult: 0.88 },
      },
      {
        templateId: 'necro_plague_cowl',
        name: 'Plague Doctor Cowl',
        slot: 'helm',
        rarity: 'common',
        desc: '+18 HP Máximo, +5% Mitigação',
        bonuses: { maxHp: 18, armorMitigation: 0.05 },
      },
      {
        templateId: 'necro_lich_diadem',
        name: 'Soul-Harvester Diadem',
        slot: 'helm',
        rarity: 'epic',
        desc: '+32 HP, +12% Dano, +8% Crit, -8% Recarga',
        bonuses: { maxHp: 32, dmgMult: 1.12, critBonus: 0.08, cooldownMult: 0.92 },
      },
      {
        templateId: 'necro_vile_phylactery',
        name: 'Vile Phylactery Signet',
        slot: 'ring',
        rarity: 'rare',
        desc: '+10% Dano, +5% Lifesteal, +20 SOUL',
        bonuses: { dmgMult: 1.1, lifesteal: 0.05, maxResource: 20 },
      },
      {
        templateId: 'necro_withered_covenant',
        name: 'Ring of the Withered Covenant',
        slot: 'ring',
        rarity: 'legendary',
        desc: '+20% Dano, -14% Recarga, +6% Lifesteal',
        bonuses: { dmgMult: 1.2, cooldownMult: 0.86, lifesteal: 0.06, critBonus: 0.07 },
      },
      {
        templateId: 'necro_emerald_blight_rune',
        name: 'Emerald Blight-Rune',
        slot: 'rune',
        rarity: 'epic',
        desc: '+16% Dano, +25 HP, Aura Verde-Peste (+Velocidade)',
        bonuses: { dmgMult: 1.16, maxHp: 25, speed: 6 },
      },
    ],
    progressionCurve: [
      { stage: 'Early (Nv. 1–4)', power: 'Kit base Hex -> Miasma -> Harvest já limpa hordas com eficiência via Contagion.' },
      { stage: 'Mid (Nv. 5–9)', power: 'Orbiting Death Skulls ou Hex Detonation acelera o empilhamento de DoTs sem parar de se mover.' },
      { stage: 'Endgame (Tormento I–III)', power: 'Void Black Hole agrupa elites sob Miasma + Hex (+35% DoT) antes da Ceifa de cura massiva.' },
    ],
    audioCues: [
      { cue: 'darkCast', style: 'Sub-grave sombrio (110 -> 58Hz) + ruído de sussurro filtrado' },
      { cue: 'curseHex', style: 'Acorde dissonante diminuto + eco metálico curto' },
      { cue: 'scytheReap', style: 'Whoosh agudo metálico cortante com cauda grave de colheita' },
      { cue: 'soulDrain', style: 'Varredura harmônica ascendente (drenando essência ao HP)' },
    ],
  },

  cleric: {
    id: 'cleric',
    name: 'Clérigo',
    englishName: 'Cleric',
    title: 'Oráculo Solar',
    archetype: 'Luminary / Hardlight Sanctifier',
    tagline: 'Feixes prismáticos perfurantes e santuários vivos: cure aliados, puna legiões em linha reta e reduza Mortos-Vivos a cinzas.',
    accentColor: '#ffe57a',
    secondaryColor: '#68dcff',
    gradient: 'linear-gradient(135deg, #2d210a 0%, #0d2438 100%)',
    resource: {
      label: 'GRACE',
      max: 130,
      regenPerSec: 11,
      hitGain: 6,
      color: '#ffd84a',
      barClass: 'grace',
    },
    stats: {
      hp: 122,
      resourceMax: 130,
      speed: 82,
      armorType: 'Vestes Sagradas',
      rangeProfile: 'Longo / Perfuração Linear (360px) + AoE',
      critBase: '12%',
      passiveTrait: 'Ruína Solar: +35% dano base contra Mortos-Vivos (1.6x em Julgamento da Aurora)',
    },
    statCards: [
      { label: 'HP', value: '122' },
      { label: 'GRACE', value: '130' },
      { label: 'VEL.', value: '82' },
      { label: 'ARMADURA', value: 'Vestes Sagradas' },
      { label: 'ALCANCE', value: 'Longo + AoE' },
      { label: 'BÔNUS', value: '+35% Undead' },
    ],
    coreLoop: [
      { step: '01', title: 'Iluminar (Bolt)', detail: 'Dispare [1] Radiant Bolt para carregar +6 GRACE e aplicar marca cumulativa Searing.' },
      { step: '02', title: 'Alinhar (Line)', detail: 'Reposicione em 360° e dispare [3] Arco Divino (Solar Piercer) atravessando toda a fileira inimiga.' },
      { step: '03', title: 'Consagrar (Well)', detail: 'Abra [4] Sanctuary Well sob seus pés ou nos inimigos para curar +8 HP/s enquanto queima a área.' },
      { step: '04', title: 'Julgar (Dawn)', detail: 'Finalize grupos cercados com [5] Judgement of Dawn (1.6x Undead + stagger + burst healing).' },
    ],
    stances: [
      {
        id: 'censer',
        name: 'Turíbulo Solar + Cálice',
        tag: 'Postura Litúrgica',
        desc: 'Cajado-turíbulo radiante na mão principal com Cálice/Tomo dourado na mão esquerda; potencializa cura contínua do Santuário e aura.',
        bonus: '+20% Cura no Sanctuary Well & Halo mais amplo',
      },
      {
        id: 'holy_bow',
        name: 'Arco Sagrado de Luz Sólida',
        tag: 'Postura Arqueira Prismática',
        desc: 'Projeta permanentemente um arco geométrico dourado-ciano com corda prismática e flecha solar engatilhada mirando em 360°.',
        bonus: '+15% Dano Perfurante em Solar Piercer & Flechas +20% rápidas',
      },
    ],
    skills: [
      {
        key: '1',
        id: 'radiant-bolt',
        name: 'Raio Radiante',
        nameEn: 'Radiant Bolt',
        roleTag: 'Ataque Básico · +6 GRACE',
        cooldown: 0,
        cost: 0,
        castTime: '0.44s',
        damageFormula: '13 Dano Sagrado (+35% vs Undead) + 1x Marca Searing (até 3x)',
        pixelfx: ['holy/blessing', 'projectiles/magic-missile'],
        mechanics:
          'Dispara projétil dourado-ciano teleguiado em pequena curva. Restaura +6 GRACE ao acertar e marca o inimigo com Searing (aumenta dano das magias solares seguintes).',
        synergy: 'Quando Solar Piercer acerta um alvo com marca Searing, detona um estalo extra de 14 de dano AoE.',
        sandboxEffect: 'radiant_bolt',
      },
      {
        key: '2',
        id: 'seraphic-ward',
        name: 'Égide Seráfica / Voo Angélico',
        nameEn: 'Seraphic Ward / Angelic Glide',
        roleTag: 'Defesa · Reflexão + Pulso Curativo',
        cooldown: 0.9,
        cost: 12,
        castTime: 'Instantâneo (Tap) / Contínuo (Hold)',
        damageFormula: '75% Mitigação + Reflexão (Hold) · Glide 96px +10 HP (Tap)',
        pixelfx: ['holy/divine-shield', 'holy/feather-burst', 'holy/heal'],
        mechanics:
          'Segurar [2] ergue cúpula prismática que reduz dano em 75% e reflete projéteis inimigos. Tocar andando executa Voo Angélico de 96px soltando penas douradas (`feather-burst`) e curando +10 HP.',
        synergy: 'Permite reposicionamento limpo para alinhar 4+ inimigos na linha reta perfeita do Solar Piercer.',
        sandboxEffect: 'angelic_glide',
      },
      {
        key: '3',
        id: 'solar-piercer',
        name: 'Arco Divino: Flecha Solar',
        nameEn: 'Holy Bow: Solar Piercer',
        roleTag: 'Skill 1 · Perfuração Linear 360°',
        cooldown: 4.4,
        cost: 24,
        castTime: '0.52s',
        damageFormula: '34 Dano Sagrado em TODA a linha (240px) · 1.35x Undead + Detona Searing',
        pixelfx: ['moves/arrow-shot', 'holy/holy-arrow', 'holy/feather-burst'],
        mechanics:
          'Assinatura do Clérigo! Conjura um grande arco geométrico de luz pura (`holy/holy-arrow`) e dispara uma Flecha Solar perfurante que atravessa TODOS os inimigos na linha à frente com anéis de choque prismáticos.',
        synergy: 'Não perde dano após atravessar o primeiro alvo — quanto mais inimigos alinhados, maior o multiplicador efetivo.',
        sandboxEffect: 'solar_piercer',
      },
      {
        key: '4',
        id: 'sanctuary-well',
        name: 'Fonte do Santuário',
        nameEn: 'Sanctuary Well',
        roleTag: 'Skill 2 · Cura Contínua + Queima AoE',
        cooldown: 7.2,
        cost: 32,
        castTime: '0.46s',
        damageFormula: 'Cura +8 HP/s + Limpa Debuffs · 11 Dano Sagrado / 0.55s por 5.0s',
        pixelfx: ['holy/heal-aoe', 'holy/consecration', 'holy/heal'],
        mechanics:
          'Consagra uma rosácea de vitral dourado-ciano no chão no cursor (`consecration` + `heal-aoe`). Aliados dentro recuperam HP continuamente e limpam veneno/queimadura, enquanto inimigos queimam a cada pulso.',
        synergy: 'Permite ao Clérigo ficar dentro da zona sagrada trocando magia de frente enquanto derrete enxames.',
        sandboxEffect: 'sanctuary_well',
      },
      {
        key: '5',
        id: 'judgement-of-dawn',
        name: 'Julgamento da Aurora',
        nameEn: 'Judgement of Dawn',
        roleTag: 'Skill 3 · Nova Solar + Stagger',
        cooldown: 9.0,
        cost: 42,
        castTime: '0.68s',
        damageFormula: '46 Dano AoE (1.6x Undead = 74!) · Stagger + Knockback + Cura +18 HP',
        pixelfx: ['holy/holy-pillar', 'holy/sunburst', 'holy/smite'],
        mechanics:
          'Convoca um pilar solar massivo (`holy-pillar` + `sunburst`) no alvo, esmagando posturas inimigas com knockback radial, bônus de 1.6x em Mortos-Vivos e devolvendo +18 HP instantâneos ao Clérigo.',
        synergy: 'Dispare sobre o Sanctuary Well para manter os alvos dentro da queima solar após o atordoamento.',
        sandboxEffect: 'judgement_of_dawn',
      },
    ],
    masteries: {
      tier5: {
        level: 5,
        slotHint: 'Aprimora Skill [3] Arco Divino',
        choices: [
          {
            id: 'solar-constellation-bow',
            name: 'Arco da Constelação Solar',
            tag: 'Nv. 5 · Três Flechas Perfurantes',
            replacesSkill: '3',
            pixelfx: ['holy/holy-arrow', 'holy/halo'],
            desc: 'Dispara 3 Flechas Solares perfurantes em leque estreito (-14°, 0°, +14°), multiplicando cobertura lateral e detonando múltiplas marcas Searing.',
          },
          {
            id: 'prism-halo-beam',
            name: 'Feixe Prismático Duplo (Twin Piercer)',
            tag: 'Nv. 5 · Raio Concentrado',
            replacesSkill: '3',
            pixelfx: ['holy/holy-arrow', 'holy/sunburst'],
            desc: 'Dispara uma dupla Flecha Solar gêmea em sequência rápida (0.14s entre tiros) no mesmo eixo — segundo impacto crítico garantido contra elites e chefes.',
          },
        ],
      },
      tier10: {
        level: 10,
        slotHint: 'Aprimora Ultimate [5] Julgamento da Aurora',
        choices: [
          {
            id: 'choir-of-resurrection',
            name: 'Coro da Ressurreição',
            tag: 'Nv. 10 · Milagre Supremo',
            replacesSkill: '5',
            pixelfx: ['holy/resurrection', 'holy/heal-aoe', 'holy/feather-burst'],
            desc: 'Onda prismática de `holy/resurrection`: cura +45 HP, purifica todos os debuffs, reduz recarga das skills [3]/[4] em 50% e explode Undeads em cinzas.',
          },
          {
            id: 'cathedral-halo-storm',
            name: 'Tempestade da Catedral',
            tag: 'Nv. 10 · Oráculo Inquisidor',
            replacesSkill: '5',
            pixelfx: ['holy/halo', 'holy/holy-pillar', 'holy/smite'],
            desc: 'Invoca 3 Pilares Sagrados em cascata enquanto um Halo Hexagonal gigante sobre o Clérigo dispara raios sagrados por 4s.',
          },
        ],
      },
    },
    companion: {
      name: 'Pomba Solar / Querubim Seráfico',
      nameEn: 'Solar Dove / Seraphic Cherub',
      cadence: '7.5s (somente em combate ativo)',
      damage: '5 Dano Sagrado + +6 HP',
      pixelfx: ['critters/bird', 'holy/halo'],
      effect: 'A cada 7.5s em combate, cura o Clérigo em +6 HP e aplica marca Searing em 1 inimigo próximo.',
    },
    palettes: {
      paletteMapName: 'PALETTE_MAPS.cleric',
      dummyOverrides: {
        k: '#1c1524',
        A: '#fbf7ee', // Veste pérola-marfim
        B: '#e6dcc8',
        C: '#337cb8', // Estola azul vitral
        D: '#1d4d7a',
        E: '#ffd859', // Ouro celestial
        F: '#68dcff', // Luz prismática ciano
        G: '#c9882c',
        J: '#9e8868',
        m: '#68dcff', // Visor/olhos celestes luminosos
      },
      steelOverrides: {
        hi: '#ffffff',
        a: '#ffe88c',
        b: '#d49a35',
        d: '#754616',
        gold: '#ffd859',
        goldD: '#a86518',
      },
      swatches: [
        { label: 'Marfim Litúrgico', hex: '#fbf7ee' },
        { label: 'Ouro Celestial', hex: '#ffd859' },
        { label: 'Vitral Azul', hex: '#337cb8' },
        { label: 'Prisma Ciano', hex: '#68dcff' },
        { label: 'Âmbar Solar', hex: '#c9882c' },
      ],
    },
    anatomy360: {
      southFront: 'Mitra dourada pontuda com emblema solar, olhos azul-celeste, estola sacerdotal azul partida ao centro revelando túnica marfim.',
      northBack: 'Manto clerical marfim-ouro e estola azul descem inteiros pelas costas; Halo Hexagonal dourado atrás da cabeça mantém a mitra visível.',
      profile: 'Turíbulo Solar fumigando partículas douradas (ou Arco Sagrado Hard-Light desenhado completo com flecha prismática à frente).',
    },
    gearPool: [
      {
        templateId: 'cleric_solaris_censer',
        name: 'Solaris Censer Staff',
        slot: 'weapon',
        rarity: 'rare',
        desc: '+14% Dano, +15% Cura, +20 GRACE',
        bonuses: { dmgMult: 1.14, maxResource: 20, maxHp: 12 },
      },
      {
        templateId: 'cleric_seraph_bow',
        name: 'Hardlight Seraph Bow',
        slot: 'weapon',
        rarity: 'epic',
        desc: '+20% Dano, +10% Crit, -10% Recarga (Solar Piercer)',
        bonuses: { dmgMult: 1.2, critBonus: 0.1, cooldownMult: 0.9 },
      },
      {
        templateId: 'cleric_dawnbreaker_rod',
        name: 'Scepter of Eternal Dawn',
        slot: 'weapon',
        rarity: 'legendary',
        desc: '+25% Dano, +25% Undead Bane, +12% Crit, -14% CD',
        bonuses: { dmgMult: 1.25, critBonus: 0.12, cooldownMult: 0.86, maxResource: 25 },
      },
      {
        templateId: 'cleric_stained_mitre',
        name: 'Stained-Glass Mitre',
        slot: 'helm',
        rarity: 'rare',
        desc: '+24 HP Máximo, +7% Mitigação',
        bonuses: { maxHp: 24, armorMitigation: 0.07 },
      },
      {
        templateId: 'cleric_penitence_halo',
        name: 'Halo of Penitence',
        slot: 'helm',
        rarity: 'legendary',
        desc: '+38 HP, +16% Dano, +10% Crit, +6% Mitigação',
        bonuses: { maxHp: 38, dmgMult: 1.16, critBonus: 0.1, armorMitigation: 0.06 },
      },
      {
        templateId: 'cleric_chalice_grace',
        name: 'Chalice of Grace',
        slot: 'ring',
        rarity: 'epic',
        desc: '+14% Dano, +25 GRACE, +5% Lifesteal, -10% CD',
        bonuses: { dmgMult: 1.14, maxResource: 25, lifesteal: 0.05, cooldownMult: 0.9 },
      },
      {
        templateId: 'cleric_prism_signet',
        name: 'Celestial Prism Signet',
        slot: 'ring',
        rarity: 'rare',
        desc: '+10% Dano, +8% Velocidade, +6% Crit',
        bonuses: { dmgMult: 1.1, speed: 7, critBonus: 0.06 },
      },
      {
        templateId: 'cleric_covenant_feather',
        name: 'Covenant Feather Rune',
        slot: 'rune',
        rarity: 'epic',
        desc: '+16% Dano, +28 HP, Aura Solar (+8 Velocidade)',
        bonuses: { dmgMult: 1.16, maxHp: 28, speed: 8 },
      },
    ],
    progressionCurve: [
      { stage: 'Early (Nv. 1–4)', power: 'Arco Divino perfura filas de Skeletons (+35% Undead) enquanto Sanctuary mantém HP cheio.' },
      { stage: 'Mid (Nv. 5–9)', power: 'Solar Constellation Bow (3 flechas perfurantes) ou Twin Piercer transforma corredores em zonas de extermínio.' },
      { stage: 'Endgame (Tormento I–III)', power: 'Coro da Ressurreição recarrega Arco + Santuário em 50%, sustentando burst contínuo em chefes.' },
    ],
    audioCues: [
      { cue: 'holyChime', style: 'Acorde cristalino de sino em quinta justa + brilho agudo suave' },
      { cue: 'solarBowDraw', style: 'Tensão harmônica ascendente em filtro passa-banda cristalino' },
      { cue: 'solarPiercer', style: 'Estalo laser-coral dourado agudo com decaimento perfurante longo' },
      { cue: 'sanctuaryChoir', style: 'Pad etéreo quente de órgão/coro em intervalo maior sustentado' },
    ],
  },
};

export const INTEGRATION_BLUEPRINT = {
  summary:
    'Mapa completo dos arquivos reais em src/ que serão estendidos após aprovação do protótipo (sem quebrar saves antigos nem a cadência da Fase 9/10).',
  files: [
    {
      path: 'src/data/heroClasses.js & src/game/heroes.js',
      purpose: 'Registrar HEROES.necromancer & HEROES.cleric, stances ("scythe"/"staff" e "censer"/"holy_bow"), e pose idle/walk com backpedal 360°.',
      snippet: `// Adicionar em HEROES (src/data/heroClasses.js):
necromancer: {
  id: 'necromancer',
  name: 'Necromancer',
  subtitle: 'BLIGHTCASTER',
  resourceLabel: 'SOUL',
  defenseLabel: 'SOUL WARD',
  maxHp: 108,
  maxResource: 120,
  speed: 80,
  weaponStance: 'scythe',
  attack: { id: 'attack', key: '1', name: 'Skull Bolt', desc: 'Spectral skull curse-ray (+6 SOUL, applies Blight & Curse)' },
  skills: [
    { id: 'hex-sigil', key: '3', name: 'Hex Sigil', cooldown: 4.8, cost: 22 },
    { id: 'plague-miasma', key: '4', name: 'Plague Miasma', cooldown: 6.4, cost: 30 },
    { id: 'soul-harvest', key: '5', name: 'Soul Harvest', cooldown: 8.6, cost: 38 },
  ],
},
cleric: {
  id: 'cleric',
  name: 'Cleric',
  subtitle: 'LUMINARY ORACLE',
  resourceLabel: 'GRACE',
  defenseLabel: 'SERAPHIC WARD',
  maxHp: 122,
  maxResource: 130,
  speed: 82,
  weaponStance: 'holy_bow',
  skills: [
    { id: 'solar-piercer', key: '3', name: 'Solar Piercer', cooldown: 4.4, cost: 24 },
    { id: 'sanctuary-well', key: '4', name: 'Sanctuary Well', cooldown: 7.2, cost: 32 },
    { id: 'judgement-of-dawn', key: '5', name: 'Judgement of Dawn', cooldown: 9.0, cost: 42 },
  ],
}`,
    },
    {
      path: 'src/game/skills/palettes.js & src/game/skills/classes/',
      purpose: 'Adicionar paletas PALETTE_MAPS.{necromancer,cleric}, handlers 1–5 (incluindo linha perfurante 240px do Holy Arrow + Plague Miasma DoT pool) e status cursed/blighted.',
      snippet: `// Linha perfurante Solar Piercer em src/game/skills/classes/cleric.js:
import * as holyArrowMod from '../../../../vendor/pixelfx/src/fx/holy/holy-arrow.js';
// (src/game/skills/classes/necromancer.js)
import * as plagueMiasmaMod from '../../../../vendor/pixelfx/src/fx/shadow/plague-miasma.js';

function fireSolarPiercerLine(player, angle, ctx) {
  const fx = createFx(holyArrowMod, { x: 0, y: 0, flip: false, range: 220, seed: seed() });
  player.fxList.push({ fx, rotate2d: true, angle, pivotY: -18 });
  // Checa todos os monstros dentro de corridor dist <= 235 e perp <= 22 (perfura todos!)
  const cos = Math.cos(angle), sin = Math.sin(angle), zs = getZScale(ctx);
  for (const m of getCombatWorld(ctx).monsters) {
    if (!m || m.hp <= 0) continue;
    const dx = m.wx - player.wx, dy = (m.wz - player.wz) * zs;
    const along = dx * cos + dy * sin, perp = Math.abs(-dx * sin + dy * cos);
    if (along >= -6 && along <= 235 && perp <= 22 + (m.radius || 10)) {
      applyDamageToMonster(m, 34, { undeadMult: 1.35, critChance: 0.16, palette: PAL.gold }, ctx);
    }
  }
}`,
    },
    {
      path: 'src/engine/renderer/gear/frontAttachments.js & backAttachments.js',
      purpose: 'Renderização 3D em 24 ângulos: mitra/estola/halo/turíbulo/arco Hard-Light (Cleric) e capuz/costelas/capa/foice 2H/filactério (Necromancer).',
      snippet: `// Em src/engine/renderer/gear/{frontAttachments,backAttachments}.js (drawFrontAttachments / drawBackAttachments):
if (entity.attachment === 'necromancer') {
  drawNecromancerGear(frame, J, aim3d, whole, stance, scale, tint, weaponStance);
} else if (entity.attachment === 'cleric') {
  drawClericGear(frame, J, aim3d, whole, stance, scale, tint, weaponStance);
}`,
    },
    {
      path: 'src/data/masteryBranches.js & src/data/gearPool.js',
      purpose: 'Adicionar MASTERY_BRANCHES.{necromancer,cleric} (Nv. 5 e Nv. 10) e os 16 itens exclusivos de GEAR_POOL com rollLootItem(..., heroId).',
      snippet: `// Em src/data/masteryBranches.js:
MASTERY_BRANCHES.necromancer = { tier5: ['hex-detonation', 'orbiting-death-skulls'], tier10: ['void-black-hole', 'lich-reaper-form'] };
MASTERY_BRANCHES.cleric = { tier5: ['solar-constellation-bow', 'prism-halo-beam'], tier10: ['choir-of-resurrection', 'cathedral-halo-storm'] };`,
    },
    {
      path: 'src/game/audio.js & src/ui/hud.js',
      purpose: 'Novos cues de áudio sintetizados (solarPiercer, holyChime, darkCast, curseHex, scytheReap) e barras SOUL/GRACE + cards na tela de seleção.',
      snippet: `// CSS em src/styles/*.css / src/ui/hud/ para barras de recurso:
// SOUL: gradiente violeta-esmeralda | GRACE: gradiente ouro-ciano prismático`,
    },
  ],
};
