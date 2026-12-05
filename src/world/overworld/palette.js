import { hex } from '../../../vendor/pixelfx/src/core/index.js';

function u32Color(hexStr) {
  return hex(hexStr) >>> 0;
}

export const FALLBACK_COLORS = {
  waterDeep: u32Color('#246a7d'),
  waterMid: u32Color('#2e8296'),
  waterFoam: u32Color('#9ee8ef'),
  grassMain: u32Color('#589444'),
  grassAlt: u32Color('#4e853d'),
  grassAsh: u32Color('#625b49'),
  grassFrost: u32Color('#7ba7b5'),
  grassStorm: u32Color('#474263'),
  grassMire: u32Color('#365231'),
  sandMain: u32Color('#d9c273'),
  sandAsh: u32Color('#9e8867'),
  sandFrost: u32Color('#b9cdd6'),
  sandStorm: u32Color('#786b8a'),
  sandDesert: u32Color('#e3b862'),
  sandMire: u32Color('#6b6e49'),
  cliffTop: u32Color('#758d91'),
  cliffWall: u32Color('#495c63'),
  bridge: u32Color('#9c6938'),
};

export const MINIMAP_PAL = {
  water: u32Color('#1b4f78'),
  waterShallow: u32Color('#246694'),
  grassHaven: u32Color('#478743'),
  grassEmerald: u32Color('#36753d'),
  grassAsh: u32Color('#5e5344'),
  grassFrost: u32Color('#6f9fb3'),
  grassStorm: u32Color('#473b66'),
  grassMire: u32Color('#304c2e'),
  sand: u32Color('#c9b06b'),
  sandDesert: u32Color('#deb45e'),
  sandMire: u32Color('#636644'),
  cliffTop: u32Color('#6a7b82'),
  cliffWall: u32Color('#2f3940'),
  bridge: u32Color('#9e6834'),
};
