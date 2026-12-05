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

export const SYMBOL_UINT32 = Object.fromEntries([
  ...Object.entries(DUMMY_PAL).map(([k, v]) => [k, hex(v) >>> 0]),
  ...Object.entries(STEEL_HEX).map(([k, v]) => [k, hex(v) >>> 0]),
]);

export const SHADOW_RGB = hex('#080610') & 0xffffff;
export const GHOST_DEFAULT = hex('#8fb4ff') >>> 0;

export const GEAR = {
  ink: hex('#0e0c14') >>> 0,
  steelHi: hex('#ffffff') >>> 0,
  steelA: hex('#e8edf6') >>> 0,
  steelB: hex('#9fb0cc') >>> 0,
  steelD: hex('#5a6782') >>> 0,
  goldHi: hex('#fff3a8') >>> 0,
  gold: hex('#ffd84a') >>> 0,
  goldD: hex('#b8862a') >>> 0,
  grip: hex('#7a3a2a') >>> 0,
  gripD: hex('#4a2018') >>> 0,
  wood: hex('#7c4e2b') >>> 0,
  woodD: hex('#4c2d17') >>> 0,

  plumeHi: hex('#ff595e') >>> 0,
  plumeMid: hex('#c92a38') >>> 0,
  plumeDark: hex('#781622') >>> 0,
  shieldRed: hex('#9e2434') >>> 0,
  shieldRedD: hex('#6e1522') >>> 0,

  hatHi: hex('#4a5db5') >>> 0,
  hatMid: hex('#2d3a7c') >>> 0,
  hatDark: hex('#1a224d') >>> 0,
  robeInk: hex('#14091f') >>> 0,
  robeHi: hex('#9248cc') >>> 0,
  robeMid: hex('#6a2e9e') >>> 0,
  robeDark: hex('#3e1b63') >>> 0,
  robeDeep: hex('#27103f') >>> 0,
  beardHi: hex('#ffffff') >>> 0,
  beardMid: hex('#e2e9f2') >>> 0,
  beardDark: hex('#9fb0c7') >>> 0,
  beltHi: hex('#8a5730') >>> 0,
  beltMid: hex('#5e371c') >>> 0,
  beltDark: hex('#3a200e') >>> 0,
  buckleHi: hex('#eef5ff') >>> 0,
  buckleMid: hex('#9aa8bd') >>> 0,
  gnarlHi: hex('#8a5b35') >>> 0,
  gnarlMid: hex('#5d3a20') >>> 0,
  gnarlDark: hex('#361f10') >>> 0,
  crystCore: hex('#e8fcff') >>> 0,
  crystBright: hex('#6be5ff') >>> 0,
  crystMid: hex('#28a2eb') >>> 0,
  crystDark: hex('#1458a6') >>> 0,
  orbCore: hex('#ffffff') >>> 0,
  orbBright: hex('#8ae8ff') >>> 0,
  orbMid: hex('#3cb8f0') >>> 0,
  orbRim: hex('#7a48e8') >>> 0,

  boneHi: hex('#f0e7cf') >>> 0,
  boneMid: hex('#c8bca0') >>> 0,
  boneDark: hex('#8a7f68') >>> 0,
  rust: hex('#7c2c24') >>> 0,

  cowlHi: hex('#8a2232') >>> 0,
  cowlMid: hex('#561522') >>> 0,
  cowlDark: hex('#2b111c') >>> 0,
  emberHi: hex('#fff09a') >>> 0,
  emberMid: hex('#ff7b24') >>> 0,
  emberDark: hex('#c4281c') >>> 0,

  rangerHi: hex('#4aa873') >>> 0,
  rangerMid: hex('#2f7852') >>> 0,
  rangerDark: hex('#1d4a34') >>> 0,
  rangerDeep: hex('#112c1f') >>> 0,
  leatherHi: hex('#7d4d2c') >>> 0,
  leatherMid: hex('#54321c') >>> 0,
  leatherDark: hex('#2e1a0d') >>> 0,
  featherRed: hex('#e85845') >>> 0,
  bowString: hex('#f2e2a0') >>> 0,
  eyeEmerald: hex('#82ff9e') >>> 0,

  apronHi: hex('#855533') >>> 0,
  apronMid: hex('#59361e') >>> 0,
  apronDark: hex('#331c0d') >>> 0,
  alchHi: hex('#44b57c') >>> 0,
  alchMid: hex('#257d56') >>> 0,
  alchDark: hex('#164a35') >>> 0,
  alchFlask: hex('#56f0d8') >>> 0,
  alchFlaskHi: hex('#e0fff9') >>> 0,
  cmdHi: hex('#e04646') >>> 0,
  cmdMid: hex('#9c222a') >>> 0,
  cmdDark: hex('#571018') >>> 0,

  palTabardHi: hex('#ffffff') >>> 0,
  palTabardMid: hex('#e8ecf5') >>> 0,
  palTabardDark: hex('#b5c0d4') >>> 0,
  palCrimsonHi: hex('#e03b44') >>> 0,
  palCrimsonMid: hex('#a61e2b') >>> 0,
  palCrimsonDark: hex('#5e0f18') >>> 0,
  palHaloCore: hex('#fff7c8') >>> 0,
  palHaloMid: hex('#ffd24c') >>> 0,
  palHaloDark: hex('#d48a1e') >>> 0,
  palCoreHi: hex('#d8f8ff') >>> 0,
  palCoreMid: hex('#34a4f4') >>> 0,
  palCoreDark: hex('#1b589c') >>> 0,

  necroHi: hex('#4f366e') >>> 0,
  necroMid: hex('#2e1c47') >>> 0,
  necroDark: hex('#1a0e2b') >>> 0,
  necroDeep: hex('#0f071a') >>> 0,
  blightBright: hex('#9efcd0') >>> 0,
  blightCore: hex('#4ee69e') >>> 0,
  blightDark: hex('#1d6e4c') >>> 0,
  soulViolet: hex('#c78cff') >>> 0,
  necroCyan: hex('#8affef') >>> 0,

  ivoryHi: hex('#fffdf5') >>> 0,
  ivoryMid: hex('#ece4cf') >>> 0,
  ivoryDark: hex('#b5ab94') >>> 0,
  azureHi: hex('#78ccff') >>> 0,
  azureMid: hex('#3b82d6') >>> 0,
  azureDark: hex('#1b4585') >>> 0,
  holyWhite: hex('#ffffff') >>> 0,
  bowLightStr: hex('#e8fbff') >>> 0,
};

export const ELEMENT_AURA = {
  fire: { edge: hex('#ff9c3b') >>> 0, core: hex('#fff0a6') >>> 0, glow: hex('#ff6d29') & 0xffffff },
  ice: { edge: hex('#5ce6ff') >>> 0, core: hex('#e8fcff') >>> 0, glow: hex('#3ec8ff') & 0xffffff },
  lightning: { edge: hex('#b56eff') >>> 0, core: hex('#f2dbff') >>> 0, glow: hex('#9b4dff') & 0xffffff },
  blood: { edge: hex('#e8304a') >>> 0, core: hex('#ff9ea8') >>> 0, glow: hex('#d91c38') & 0xffffff },
};

export const RARITY_COLORS = {
  common: { main: hex('#dce4f0') >>> 0, hi: hex('#ffffff') >>> 0, glow: hex('#b8c7dc') & 0xffffff },
  rare: { main: hex('#4ca6ff') >>> 0, hi: hex('#b8e2ff') >>> 0, glow: hex('#3b8ef5') & 0xffffff },
  epic: { main: hex('#c25bff') >>> 0, hi: hex('#f0c2ff') >>> 0, glow: hex('#a642eb') & 0xffffff },
  legendary: { main: hex('#ffb830') >>> 0, hi: hex('#fff3b0') >>> 0, glow: hex('#ff9c1a') & 0xffffff },
};

export const NPC_PALETTES = {
  blacksmith: {
    A: '#ebb48c',
    B: '#d49068',
    C: '#a36548',
    D: '#6e3f2d',
    E: '#5c4134',
    F: '#3f2b22',
    G: '#2a1c17',
    J: '#1c120e',
  },
  alchemist: {
    A: '#f5cfa8',
    B: '#52c48c',
    C: '#2f9668',
    D: '#1d6647',
    E: '#257d56',
    F: '#194f3a',
    G: '#113628',
    J: '#1c1222',
  },
  commander: {
    A: '#f2e0a8',
    B: '#e04e48',
    C: '#b0282e',
    D: '#781822',
    E: '#808ca6',
    F: '#4e5870',
    G: '#303647',
    J: '#1e222e',
  },
};

export const PIL_THEMES = {
  courtyard: {
    ink: hex('#0c0a14') >>> 0,
    hi: hex('#5a5373') >>> 0,
    lit: hex('#47415c') >>> 0,
    mid: hex('#363147') >>> 0,
    dark: hex('#262233') >>> 0,
    deep: hex('#1a1724') >>> 0,
    rune: hex('#4e75a3') >>> 0,
    moss: hex('#284635') >>> 0,
    mossD: hex('#1b3024') >>> 0,
  },
  crypt: {
    ink: hex('#09101f') >>> 0,
    hi: hex('#78a8cf') >>> 0,
    lit: hex('#4b759c') >>> 0,
    mid: hex('#325173') >>> 0,
    dark: hex('#203552') >>> 0,
    deep: hex('#132238') >>> 0,
    rune: hex('#8ae8ff') >>> 0,
    moss: hex('#9de0ff') >>> 0,
    mossD: hex('#4e98c9') >>> 0,
  },
  sanctum: {
    ink: hex('#0a0614') >>> 0,
    hi: hex('#5e4687') >>> 0,
    lit: hex('#453269') >>> 0,
    mid: hex('#30214d') >>> 0,
    dark: hex('#211636') >>> 0,
    deep: hex('#140c24') >>> 0,
    rune: hex('#b57aff') >>> 0,
    moss: hex('#7542b8') >>> 0,
    mossD: hex('#49247a') >>> 0,
  },
};

export const DESTR = {
  ink: hex('#0e0c14') >>> 0,
  woodHi: hex('#c48a52') >>> 0,
  woodLit: hex('#9e6839') >>> 0,
  woodMid: hex('#754825') >>> 0,
  woodDark: hex('#4d2d16') >>> 0,
  barrelHi: hex('#d9463e') >>> 0,
  barrelMid: hex('#a62826') >>> 0,
  barrelDark: hex('#691519') >>> 0,
  ironHi: hex('#9ca8bd') >>> 0,
  ironMid: hex('#5b6478') >>> 0,
  ironDark: hex('#343947') >>> 0,
  hazardHi: hex('#fff099') >>> 0,
  hazardGlow: hex('#ff6d29') >>> 0,
};

export const HP_INK = hex('#0b0a14') >>> 0;
export const HP_BG = hex('#1d1626') >>> 0;
export const HP_FILL = hex('#d93040') >>> 0;
export const HP_HI = hex('#ff7078') >>> 0;

export const POSTURE_FILL = hex('#ebae34') >>> 0;
export const POSTURE_HI = hex('#ffe682') >>> 0;
export const STAGGER_FILL = hex('#62e2ff') >>> 0;
export const STAGGER_HI = hex('#ffffff') >>> 0;

export const ENRAGE_RIM = hex('#ff3048') >>> 0;

export const TEL_FILL_RGB = hex('#ff3244') & 0xffffff;
export const TEL_HOT_RGB = hex('#ff9c42') & 0xffffff;
export const TEL_EDGE = hex('#ff6854') >>> 0;
export const TEL_BRIGHT = hex('#ffd2a6') >>> 0;

export const AIM_DEFAULT = hex('#7cf2ff') >>> 0;
export const AIM_CORE = hex('#ffffff') >>> 0;

export const INTERACT_RING_DEFAULT = hex('#ffe066') >>> 0;
export const INTERACT_RING_CORE = hex('#fff7c2') >>> 0;
export const KEYCAP_INK = hex('#0e0c14') >>> 0;
export const KEYCAP_FACE = hex('#f7e6a3') >>> 0;
export const KEYCAP_HI = hex('#fffbe6') >>> 0;
export const KEYCAP_SHADE = hex('#c99a3b') >>> 0;
export const KEYCAP_GLYPH = hex('#1c1226') >>> 0;
export const WORLD_VOID_COL = hex('#100d18') >>> 0;

export const LAVA_GLOW_RGB = hex('#ff6d29') & 0xffffff;
export const SLIME_GLOW_RGB = hex('#5ce64a') & 0xffffff;
export const MINE_GLOW_RGB = hex('#ffcc55') & 0xffffff;
export const CHEST_GLOW_RGB = hex('#ffd24a') & 0xffffff;
export const KEYCAP_GLOW_RGB = hex('#ffdf7a') & 0xffffff;
export const BUTTON_BLUE_RGB = hex('#56d8ff') & 0xffffff;
export const BUTTON_RED_RGB = hex('#ff595e') & 0xffffff;
export const EVENT_RIFT_COL = hex('#e052ff') >>> 0;
export const EVENT_RIFT_HI = hex('#f7b8ff') >>> 0;
export const EVENT_AMBUSH_COL = hex('#ffae34') >>> 0;
export const EVENT_AMBUSH_HI = hex('#fff0a8') >>> 0;
export const CORE_COL = hex('#58e8ff') >>> 0;
export const CORE_MID = hex('#2fa4f0') >>> 0;
export const CORE_HI = hex('#eefcff') >>> 0;

export const WEATHER_COL = {
  rainTail: hex('#5674a8') >>> 0,
  rainMid: hex('#9cc0f0') >>> 0,
  rainTip: hex('#e8f4ff') >>> 0,
  rainLight: hex('#9cc0f0') & 0xffffff,
  snowTail: hex('#9cb0d0') >>> 0,
  snowMid: hex('#d8e4f6') >>> 0,
  snowHi: hex('#ffffff') >>> 0,
  fireflyMid: hex('#9ad02a') >>> 0,
  fireflyHi: hex('#f4ffb8') >>> 0,
  fireflyGlow: hex('#a6eb36') & 0xffffff,
  sporeMid: hex('#5ce64a') >>> 0,
  sporeHi: hex('#b4ff8a') >>> 0,
  emberMid: hex('#ffae42') >>> 0,
  emberHi: hex('#fff0a8') >>> 0,
  sprintWind: hex('#dceeff') >>> 0,
  sprintDust: hex('#cbb592') >>> 0,
  poisonRim: hex('#1e4d26') & 0xffffff,
  poisonPool: hex('#3fa838') & 0xffffff,
  poisonBubble: hex('#9eff59') >>> 0,
  shrineDark: hex('#262033') >>> 0,
  shrineMid: hex('#47415c') >>> 0,
  shrineHi: hex('#766c94') >>> 0,
  shrineRune: hex('#d86eff') >>> 0,
  shrineRuneHi: hex('#ffeb99') >>> 0,
};

export const TEXT_OUTLINE_DEFAULT = hex('#080710') >>> 0;
export const TEXT_DEFAULT_WHITE = hex('#f4f7ff') >>> 0;
export const TEXT_DEFAULT_GOLD = hex('#ffe468') >>> 0;
