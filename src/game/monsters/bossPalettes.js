import { createPaletteMap } from '../skills.js';

export const BOSS_PALETTES = {
  warden: createPaletteMap(
    {
      k: '#09080f',
      A: '#4d465e',
      B: '#332d42',
      C: '#221d2c',
      D: '#15121d',
      E: '#ffb838',
      F: '#c46418',
      G: '#6b280e',
      J: '#1c1824',
      m: '#ff6a28',
    },
    {
      hi: '#ffd878',
      a: '#9486a8',
      b: '#5c4c6e',
      d: '#2c2238',
      gold: '#ffb838',
      goldD: '#9c4e12',
    }
  ),
  lich: createPaletteMap(
    {
      k: '#070c18',
      A: '#d6f2ff',
      B: '#89c4e8',
      C: '#346894',
      D: '#1b355c',
      E: '#66ecff',
      F: '#2f92c8',
      G: '#144168',
      J: '#13203d',
      m: '#a8f8ff',
    },
    {
      hi: '#d8fbff',
      a: '#7cd0f2',
      b: '#3574a8',
      d: '#19365c',
      gold: '#66ecff',
      goldD: '#246694',
    }
  ),
  overlord: createPaletteMap(
    {
      k: '#090614',
      A: '#8670f0',
      B: '#543ec2',
      C: '#31207a',
      D: '#1c104a',
      E: '#ffd84a',
      F: '#e08e24',
      G: '#783c10',
      J: '#171036',
      m: '#66ecff',
    },
    {
      hi: '#ffe985',
      a: '#b6a8ff',
      b: '#6952c7',
      d: '#332375',
      gold: '#ffd84a',
      goldD: '#b5741c',
    }
  ),
  mimic: createPaletteMap(
    {
      k: '#140908',
      A: '#d99636',
      B: '#9c5a22',
      C: '#6b3614',
      D: '#3d1c0c',
      E: '#e0364a',
      F: '#991b2b',
      G: '#4d0e16',
      J: '#29120b',
      m: '#ffd84a',
    },
    {
      hi: '#ffe885',
      a: '#ffd84a',
      b: '#9c5a22',
      d: '#4d260c',
      gold: '#ffd84a',
      goldD: '#9c6218',
    }
  ),
};
