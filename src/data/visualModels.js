// Visual model catalogue: hero select (HERO_VISUAL_MODELS) and the organic sprite renderer (ORGANIC_*).
export const HERO_VISUAL_MODELS = Object.freeze([
  { id: 'hd_tactics', label: 'Modelo 1 · Orgânico HD' },
  { id: 'snes_compact', label: 'Modelo 2 · 16-bit Compacto' },
  { id: 'tiny_sturdy', label: 'Modelo 3 · Robusto Tiny Swords' },
]);

export const VALID_VISUAL_MODEL_IDS = new Set(HERO_VISUAL_MODELS.map((m) => m.id));

export const ORGANIC_MODEL_IDS = ['hd_tactics', 'snes_compact', 'tiny_sturdy'];

export const ORGANIC_MODEL_META = {
  hd_tactics: {
    id: 'hd_tactics',
    title: 'Modelo 1 · Orgânico HD',
    badge: 'PADRÃO · 32-BIT',
    worldScale: 0.72,
    aspect: '1:1.68',
    gridW: 56,
    gridH: 56,
    headScale: 1.0,
    widthScale: 1.0,
    torsoRows: 10,
    legRows: 12,
    summary: 'Proporção humana natural 1:1.68 (grade 56×56), feições faciais detalhadas e trajes em camadas.',
  },
  snes_compact: {
    id: 'snes_compact',
    title: 'Modelo 2 · 16-bit Compacto',
    badge: 'JRPG · 16-BIT',
    worldScale: 0.82,
    aspect: '1:1.48',
    gridW: 48,
    gridH: 48,
    headScale: 1.06,
    widthScale: 1.04,
    torsoRows: 9,
    legRows: 9,
    summary: 'Silhueta carismática 1:1.48 estilo Chrono/Sea of Stars (grade 48×48), traço limpo e cores vivas.',
  },
  tiny_sturdy: {
    id: 'tiny_sturdy',
    title: 'Modelo 3 · Robusto Tiny Swords',
    badge: 'ROBUSTO · MAPA',
    worldScale: 0.78,
    aspect: '1:1.38',
    gridW: 52,
    gridH: 48,
    headScale: 1.08,
    widthScale: 1.15,
    torsoRows: 9,
    legRows: 8,
    summary: 'Corpo largo 1:1.38 com ombreiras maciças e armas encorpadas no mesmo traço dos props do mapa.',
  },
};

export const CLASS_MODEL_DESCRIPTIONS = {
  knight: {
    hd_tactics: 'Placa prateada polida, elmo barbuto aberto exibindo rosto humano, pluma escarlate e capa carmesim.',
    snes_compact: 'Peitoral aço-azul real estilo 16-bit, cabelo castanho rebelde com tiara dourada e cachecol rubro.',
    tiny_sturdy: 'Armadura pesada de ferro maciço, grande elmo fechado com viseira em T dourada e escudo largo.',
  },
  paladin: {
    hd_tactics: 'Placa cruzada prata-marfim, tabardo branco bordado com cruz dourada e elmo aberto com trança loira.',
    snes_compact: 'Brigantina marfim e azul-safira, diadema alado dourado sobre cabelo loiro e capa azul real.',
    tiny_sturdy: 'Placa larga de aço e latão, elmo alado fechado de templário e ombreiras com crista de leão.',
  },
  mage: {
    hd_tactics: 'Túnica azul-meia-noite bordada a ouro, chapéu pontudo de aba larga, barba branca aparada e cajado solar/gelo.',
    snes_compact: 'Capuz fundo de mago clássico azul-violeta com olhos âmbar brilhantes, veste carmesim e cajado crescente.',
    tiny_sturdy: 'Sobretudo bordô pesado com gola de pele, boina erudita, barba espessa cinza e cajado-lanterna maciço.',
  },
  ranger: {
    hd_tactics: 'Brigantina verde-floresta, capuz aberto com trança ruiva, aljava de couro nas costas e arco recurvo de teixo.',
    snes_compact: 'Túnica ágil verde-oliva, boina emplumada de caçadora sobre cabelo mel, lenço rubro e arco curto.',
    tiny_sturdy: 'Couro batido robusto com manto de pele nos ombros, faixa de bronze, pintura facial e arco pesado de carvalho.',
  },
  necromancer: {
    hd_tactics: 'Vestes plum-carvão com barras rasgadas, gola alta, rosto pálido de olhos esmeralda e foice de osso.',
    snes_compact: 'Manto negro com debrum violeta, meia-máscara de crânio com chifres sobre capuz sombrio e foice curva.',
    tiny_sturdy: 'Casaco de ocultista com costelas de osso no peito, capuz de carrasco barbudo e grande foice de guerra.',
  },
  cleric: {
    hd_tactics: 'Vestes marfim e estola azul cobalto, cabelo castanho ondulado, livro encadernado bordô e cajado astrolábio.',
    snes_compact: 'Túnica clara com capuz azul-celeste nos ombros, cabelo loiro luminoso, tomo azul e cajado crescente.',
    tiny_sturdy: 'Veste larga com estola turquesa e fecho de ouro, cabelo prata com faixa dourada e cajado-lanterna.',
  },
};

export const ORGANIC_HERO_IDS = new Set(['knight', 'paladin', 'mage', 'ranger', 'necromancer', 'cleric']);
