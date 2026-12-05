import { DUMMY_PAL, hex } from '../../../vendor/pixelfx/src/core/index.js';

export const STEEL_HEX = {
  hi: '#ffffff',
  a: '#e8edf6',
  b: '#a4afc6',
  d: '#68748f',
  gold: '#ffd84a',
  goldD: '#b8862a',
  grip: '#7a3a2a',
  gripD: '#4a2018',
  wood: '#8a5a32',
  woodD: '#5a3820',
  dark: '#3a3448',
  darkD: '#262033',
  olive: '#58663f',
  oliveA: '#7d8c58',
  oliveD: '#3a4529',
};

export const VOID_PAL = ['#090412', '#1f1038', '#421d7a', '#7035c2', '#9d5cec', '#b678ff', '#e4d4ff', '#ffffff'];
export const PLAGUE_PAL = ['#0c1f1a', '#163d2e', '#266e4a', '#3aa366', '#6ae696', '#a8f5be', '#e8fff0', '#ffffff'];

/**
 * Build a Map<uint32, uint32> remapping DUMMY_PAL and STEEL colors for `blitPosed`.
 */
export function createPaletteMap(dummyOverrides = {}, steelOverrides = {}) {
  const map = new Map();
  for (const [k, srcHex] of Object.entries(DUMMY_PAL)) {
    const dstHex = dummyOverrides[k] ?? srcHex;
    map.set(hex(srcHex) >>> 0, hex(dstHex) >>> 0);
  }
  for (const [k, srcHex] of Object.entries(STEEL_HEX)) {
    const dstHex = steelOverrides[k] ?? srcHex;
    map.set(hex(srcHex) >>> 0, hex(dstHex) >>> 0);
  }
  return map;
}

export const PALETTE_MAPS = {
  knight: createPaletteMap(
    {
      k: '#0e101a',
      A: '#eef4ff',
      B: '#bcc9dd',
      C: '#7b8aa6',
      D: '#4a556e',
      E: '#c23442',
      F: '#8b1f2c',
      G: '#4e111a',
      J: '#262b3d',
      m: '#ffd452',
    },
    {
      hi: '#ffffff',
      a: '#eef4ff',
      b: '#aebdd6',
      d: '#667594',
      gold: '#ffd84a',
      goldD: '#b88424',
    }
  ),
  mage: createPaletteMap(
    {
      k: '#14091f',
      A: '#9248cc',
      B: '#6a2e9e',
      C: '#4d1f78',
      D: '#30124d',
      E: '#f0c49a',
      F: '#c48660',
      G: '#6e3d24',
      J: '#241138',
      m: '#66ecff',
    },
    {
      hi: '#e0fbff',
      a: '#6be5ff',
      b: '#6e4526',
      d: '#3d2212',
      gold: '#c8d4e8',
      goldD: '#7a879e',
    }
  ),
  skeleton: createPaletteMap(
    {
      k: '#120d0c',
      A: '#f4ebd4',
      B: '#d6c8a8',
      C: '#a39274',
      D: '#6e5e49',
      E: '#3d322e',
      F: '#261e1d',
      G: '#171214',
      J: '#3a2c24',
      m: '#ff5238',
    },
    {
      hi: '#d8c8b8',
      a: '#9e826c',
      b: '#704938',
      d: '#47281e',
      gold: '#8a5c32',
      goldD: '#54351b',
    }
  ),
  cultist: createPaletteMap(
    {
      k: '#0c070a',
      A: '#ba362e',
      B: '#7d2025',
      C: '#441623',
      D: '#24121b',
      E: '#ff8a2a',
      F: '#c44218',
      G: '#5e1a12',
      J: '#1f0e14',
      m: '#ffd452',
    },
    {
      hi: '#ffb668',
      a: '#8c3b2b',
      b: '#4f2026',
      d: '#2c131b',
      gold: '#ff8a2a',
      goldD: '#a83c18',
    }
  ),
  ranger: createPaletteMap(
    {
      k: '#0b1410',
      A: '#4aa873',
      B: '#2f7852',
      C: '#1d4a34',
      D: '#112c1f',
      E: '#4a3228',
      F: '#332019',
      G: '#1f130f',
      J: '#26201a',
      m: '#ffd84a',
    },
    {
      hi: '#f2f7ec',
      a: '#84d89e',
      b: '#6e4728',
      d: '#3d2514',
      gold: '#ffd84a',
      goldD: '#a87d24',
    }
  ),
  archer: createPaletteMap(
    {
      k: '#10140e',
      A: '#dfd8c2',
      B: '#afa388',
      C: '#58663f',
      D: '#333d24',
      E: '#3d2a20',
      F: '#261a14',
      G: '#17100c',
      J: '#2a2c22',
      m: '#ff7048',
    },
    {
      hi: '#eef4e0',
      a: '#a3b58c',
      b: '#6e4b2b',
      d: '#3d2817',
      gold: '#c29244',
      goldD: '#785622',
    }
  ),
  summoner: createPaletteMap(
    {
      k: '#0e0717',
      A: '#8246c2',
      B: '#53258c',
      C: '#33155c',
      D: '#1b0b33',
      E: '#e06eff',
      F: '#9e2ec2',
      G: '#4f1266',
      J: '#1c1026',
      m: '#ff5cb8',
    },
    {
      hi: '#f7c2ff',
      a: '#a45cf0',
      b: '#4c2673',
      d: '#281140',
      gold: '#ff6ae6',
      goldD: '#9c2ea6',
    }
  ),
  ghost: createPaletteMap(
    {
      k: '#10142a',
      A: '#d8e4ff',
      B: '#a3b8e2',
      C: '#6b84bb',
      D: '#3e4f86',
      E: '#232c52',
      F: '#172040',
      G: '#10142a',
      J: '#1b2442',
      m: '#ffffff',
    },
    {}
  ),
  paladin: createPaletteMap(
    {
      k: '#12101a',
      A: '#f6f8ff',
      B: '#cfd8ec',
      C: '#8d9bba',
      D: '#55607d',
      E: '#d93848',
      F: '#9e1f2f',
      G: '#59111d',
      J: '#2e2738',
      m: '#ffe05c',
    },
    {
      hi: '#ffffff',
      a: '#f4f8ff',
      b: '#ffd85c',
      d: '#b07b20',
      gold: '#ffe46b',
      goldD: '#b57b1b',
    }
  ),
  necromancer: createPaletteMap(
    {
      k: '#090612',
      A: '#d4d0c8',
      B: '#8e869c',
      C: '#4a3560',
      D: '#241736',
      E: '#b678ff',
      F: '#6ae696',
      G: '#1b3f30',
      J: '#181026',
      m: '#6ae696',
    },
    {
      hi: '#e4fff0',
      a: '#a89fc2',
      b: '#5c4b7d',
      d: '#281d40',
      gold: '#6ae696',
      goldD: '#1e5c42',
    }
  ),
  cleric: createPaletteMap(
    {
      k: '#1c1524',
      A: '#fbf7ee',
      B: '#e6dcc8',
      C: '#337cb8',
      D: '#1d4d7a',
      E: '#ffd859',
      F: '#68dcff',
      G: '#c9882c',
      J: '#9e8868',
      m: '#68dcff',
    },
    {
      hi: '#ffffff',
      a: '#ffe88c',
      b: '#d49a35',
      d: '#754616',
      gold: '#ffd859',
      goldD: '#a86518',
    }
  ),
};
