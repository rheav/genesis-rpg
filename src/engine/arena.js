import { PAL, createFx, hex, mix, rand, clamp } from '../../vendor/pixelfx/src/core/index.js';
import * as brazierMod from '../../vendor/pixelfx/src/fx/fire/brazier.js';
import * as campfireMod from '../../vendor/pixelfx/src/fx/fire/campfire.js';
import * as iceCrystalMod from '../../vendor/pixelfx/src/fx/ice/ice-crystal.js';
import * as teslaCoilMod from '../../vendor/pixelfx/src/fx/lightning/tesla-coil.js';
import { FRAME_H, HORIZON_Y, Z_SCALE } from './camera.js';

export const WORLD_WIDTH = 1440;
export const WORLD_BOUNDS = { minX: 48, maxX: 1392, minZ: 28, maxZ: 430 };

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export const BIOMES = {
  courtyard: {
    id: 'courtyard',
    name: 'Pátio Gótico',
    subtitle: 'Ruínas Enluaradas',
    colors: {
      skyTop: hex('#070712'),
      skyMid: hex('#0f0e22'),
      skyLow: hex('#1b1834'),
      starDim: hex('#6c71a4'),
      starBright: hex('#c7cffc'),
      moonHalo: hex('#232046'),
      moonDark: hex('#737ba8'),
      moonMid: hex('#a5afd9'),
      moonLit: hex('#dce2fb'),
      spireFar: hex('#0d0c1c'),
      spireNear: hex('#141226'),
      torchDistant: hex('#9a4e26'),

      wallInk: hex('#120f1c'),
      wallDark: hex('#1c1829'),
      wallMid: hex('#252035'),
      wallLit: hex('#312b45'),
      wallHi: hex('#403959'),
      alcoveBg: hex('#0a0914'),
      alcoveDeep: hex('#110f20'),
      ironDark: hex('#181624'),
      ironLit: hex('#2b283d'),

      bannerDark: hex('#3b1420'),
      bannerMid: hex('#5a1e2c'),
      bannerLit: hex('#782b3a'),
      bannerGold: hex('#7a5d2e'),

      mossDark: hex('#182c22'),
      mossMid: hex('#223d2f'),
      mossLit: hex('#2f523e'),

      ledgeHi: hex('#4d4668'),
      ledgeFace: hex('#342f49'),
      ledgeShade: hex('#211d30'),
      ledgeUnder: hex('#110e1a'),
      floorEdge: hex('#3e3857'),

      mortar: hex('#13111c'),
      tileA: hex('#231f31'),
      tileB: hex('#201c2d'),
      tileC: hex('#272337'),
      tileD: hex('#1d1a29'),
      tileHi: hex('#312c44'),
      crack: hex('#161321'),

      runeDark: hex('#2b2944'),
      runeMid: hex('#3a385c'),
      runeLit: hex('#4c4b7a'),
      runeGlow: hex('#566c96'),

      curbDark: hex('#171422'),
      curbMid: hex('#272337'),
      curbLit: hex('#3a3452'),
    },
  },
  crypt: {
    id: 'crypt',
    name: 'Cripta Congelada',
    subtitle: 'Abóbadas Glaciais',
    colors: {
      skyTop: hex('#040914'),
      skyMid: hex('#09152c'),
      skyLow: hex('#13284a'),
      starDim: hex('#5d89b8'),
      starBright: hex('#cbefff'),
      moonHalo: hex('#19345c'),
      moonDark: hex('#5f8ab5'),
      moonMid: hex('#93c6e8'),
      moonLit: hex('#def5ff'),
      spireFar: hex('#081020'),
      spireNear: hex('#0e1a30'),
      torchDistant: hex('#4eb8e6'),

      wallInk: hex('#0b1120'),
      wallDark: hex('#131e33'),
      wallMid: hex('#1a2a45'),
      wallLit: hex('#243959'),
      wallHi: hex('#36527a'),
      alcoveBg: hex('#070c18'),
      alcoveDeep: hex('#0c1629'),
      ironDark: hex('#152036'),
      ironLit: hex('#2d4266'),

      bannerDark: hex('#122a42'),
      bannerMid: hex('#1c4266'),
      bannerLit: hex('#2a5c8a'),
      bannerGold: hex('#7ab8db'),

      mossDark: hex('#2d6b99'),
      mossMid: hex('#58a4d4'),
      mossLit: hex('#a6e4ff'),

      ledgeHi: hex('#4a719c'),
      ledgeFace: hex('#294163'),
      ledgeShade: hex('#192840'),
      ledgeUnder: hex('#0b1220'),
      floorEdge: hex('#3c5c85'),

      mortar: hex('#0e1729'),
      tileA: hex('#182740'),
      tileB: hex('#152238'),
      tileC: hex('#1e314f'),
      tileD: hex('#121d30'),
      tileHi: hex('#2e4a73'),
      crack: hex('#4e94c4'),

      runeDark: hex('#1f385c'),
      runeMid: hex('#2f598a'),
      runeLit: hex('#4f8ec4'),
      runeGlow: hex('#82d5ff'),

      curbDark: hex('#111a2b'),
      curbMid: hex('#1e2f4a'),
      curbLit: hex('#36537d'),
    },
  },
  sanctum: {
    id: 'sanctum',
    name: 'Santuário da Tempestade',
    subtitle: 'Altar Trovejante',
    colors: {
      skyTop: hex('#070412'),
      skyMid: hex('#130b29'),
      skyLow: hex('#221345'),
      starDim: hex('#8668bd'),
      starBright: hex('#e2c7ff'),
      moonHalo: hex('#2f1959'),
      moonDark: hex('#7352a6'),
      moonMid: hex('#a17ee0'),
      moonLit: hex('#e4d4ff'),
      spireFar: hex('#0e091c'),
      spireNear: hex('#170e2b'),
      torchDistant: hex('#b066ff'),

      wallInk: hex('#0d0817'),
      wallDark: hex('#161026'),
      wallMid: hex('#211738'),
      wallLit: hex('#2e204d'),
      wallHi: hex('#43306e'),
      alcoveBg: hex('#080512'),
      alcoveDeep: hex('#110a21'),
      ironDark: hex('#181129'),
      ironLit: hex('#312352'),

      bannerDark: hex('#2e1245'),
      bannerMid: hex('#4a1c70'),
      bannerLit: hex('#6c2aa1'),
      bannerGold: hex('#c4983f'),

      mossDark: hex('#371f5e'),
      mossMid: hex('#563094'),
      mossLit: hex('#8654d4'),

      ledgeHi: hex('#573d8a'),
      ledgeFace: hex('#362559'),
      ledgeShade: hex('#201536'),
      ledgeUnder: hex('#0e081a'),
      floorEdge: hex('#473073'),

      mortar: hex('#0f0a1a'),
      tileA: hex('#1b1429'),
      tileB: hex('#181124'),
      tileC: hex('#221933'),
      tileD: hex('#140f1f'),
      tileHi: hex('#32254d'),
      crack: hex('#4a2d7a'),

      runeDark: hex('#331f59'),
      runeMid: hex('#4e2e8a'),
      runeLit: hex('#7245c4'),
      runeGlow: hex('#a97eff'),

      curbDark: hex('#130d1f'),
      curbMid: hex('#231938'),
      curbLit: hex('#3d2c61'),
    },
  },
};

function buildRowTable() {
  const rows = [];
  let y = HORIZON_Y + 2;
  let idx = 0;
  while (y < FRAME_H) {
    const h = Math.round(7 + idx * 0.85);
    const yEnd = Math.min(FRAME_H, y + h);
    rows.push({ idx, y0: y, y1: yEnd, h: yEnd - y });
    y = yEnd;
    idx++;
  }
  return rows;
}

function renderBiomeBuffer(buf, width, height, biomeId) {
  const C = (BIOMES[biomeId] || BIOMES.courtyard).colors;
  const rows = buildRowTable();
  const rowLookup = new Int16Array(height);
  rowLookup.fill(-1);
  for (const r of rows) {
    for (let y = r.y0; y < r.y1; y++) rowLookup[y] = r.idx;
  }

  const parapetTop = new Int16Array(width);
  const skylineTop = new Int16Array(width);
  for (let x = 0; x < width; x++) {
    const seg = Math.floor(x / 18);
    const merlon = (seg & 1) === 0 ? 0 : 8;
    const crumble = Math.floor(rand(Math.floor(x / 8), 19) * 6);
    const dip = Math.sin(x * 0.011) > 0.65 ? 6 : 0;
    parapetTop[x] = 36 + merlon + crumble + dip;

    const tower = Math.floor(x / 54);
    const tType = rand(tower, 41);
    let sy = 44 - Math.floor(rand(Math.floor(x / 14), 43) * 10);
    if (tType > 0.74) sy -= 18 + ((x % 54) < 27 ? (x % 27) * 0.35 : (27 - (x % 27)) * 0.35);
    else if (tType > 0.45) sy -= 8;
    skylineTop[x] = clamp(Math.round(sy), 12, 52);
  }

  const archCenters = [72, 216, 360, 504, 648, 792, 936, 1080, 1224, 1368];
  const bannerCenters = [144, 432, 720, 1008, 1296];
  const moonX = biomeId === 'crypt' ? 520 : biomeId === 'sanctum' ? 720 : 940;
  const moonY = 26;
  const moonR = 14;
  const ledgeTop = HORIZON_Y - 10;

  const isInArch = (x, y) => {
    for (let i = 0; i < archCenters.length; i++) {
      const cx = archCenters[i];
      const dx = Math.abs(x - cx);
      if (dx > 32) continue;
      const innerHalfW = y >= 84 ? 23 : 23 * Math.sqrt(Math.max(0, 1 - Math.pow((84 - y) / 29, 1.45)));
      if (y >= 52 && y < ledgeTop && dx <= innerHalfW + 4.5) {
        return { cx, dx, innerHalfW, inOpening: dx <= innerHalfW && y >= 55 };
      }
    }
    return null;
  };

  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const bayer = BAYER[((y & 3) << 2) | (x & 3)] / 16;

      if (y < ledgeTop) {
        const skyT = y / ledgeTop;
        const skyStep = (skyT * 6 + bayer) | 0;
        let skyColor = skyStep < 3
          ? mix(C.skyTop, C.skyMid, skyStep / 3)
          : mix(C.skyMid, C.skyLow, Math.min(1, (skyStep - 3) / 3));

        const md = Math.hypot(x - moonX, y - moonY);
        if (md < 46) {
          const halo = (1 - md / 46) * 0.55;
          if (halo > bayer * 0.7) skyColor = mix(skyColor, C.moonHalo, 0.55);
        }
        const sr = rand(x, y, 77);
        if (sr > 0.9958 && md > moonR + 3) {
          skyColor = sr > 0.9985 ? C.starBright : C.starDim;
        }
        if (md <= moonR) {
          const nx = (x - moonX) / moonR;
          const ny = (y - moonY) / moonR;
          const crater = rand(Math.floor(x / 3), Math.floor(y / 3), 91);
          const lit = -nx * 0.45 - ny * 0.45;
          if (md > moonR - 1.2) skyColor = C.moonDark;
          else if (crater > 0.76 && lit < 0.25) skyColor = C.moonDark;
          else if (lit > 0.15) skyColor = C.moonLit;
          else skyColor = C.moonMid;
        }
        if (y >= skylineTop[x] && y < parapetTop[x] + 8) {
          skyColor = (x % 54) < 27 ? C.spireNear : C.spireFar;
          if (y >= 32 && y <= 35 && Math.abs((x % 216) - 108) <= 0 && rand(Math.floor(x / 54), 55) > 0.5) {
            skyColor = C.torchDistant;
          }
        }

        if (y >= parapetTop[x]) {
          const arch = isInArch(x, y);
          if (arch && arch.inOpening) {
            const bar = (x - arch.cx + 21) % 7 === 0;
            const crossbar = y === 78 || y === 96;
            if (y < 74 && Math.abs(x - arch.cx) < 10 && !bar) {
              buf[rowOff + x] = mix(skyColor, C.alcoveDeep, 0.35);
            } else if (bar || crossbar) {
              buf[rowOff + x] = (x - arch.cx) % 7 === 1 ? C.ironLit : C.ironDark;
            } else {
              buf[rowOff + x] = y < 76 ? C.alcoveBg : C.alcoveDeep;
            }
            continue;
          }

          if (arch && !arch.inOpening) {
            const edge = Math.abs(arch.dx - arch.innerHalfW);
            const ang = Math.atan2(y - 84, x - arch.cx) * 4.5;
            const blockAngle = Math.floor(ang);
            const joint = Math.abs(ang - blockAngle) < 0.08;
            if (edge < 1.1 || joint) {
              buf[rowOff + x] = C.wallInk;
            } else {
              buf[rowOff + x] = edge < 2.4 ? C.wallHi : C.wallLit;
            }
            continue;
          }

          const by = y - 34;
          const bRow = Math.floor(by / 8);
          const bOff = (bRow & 1) ? 14 : 0;
          const bx = x + bOff;
          const bCol = Math.floor(bx / 28);
          const inBrickX = bx % 28;
          const inBrickY = by % 8;

          let col;
          if (y === parapetTop[x]) {
            col = C.wallHi;
          } else if (y === parapetTop[x] + 1) {
            col = C.wallLit;
          } else if (inBrickY === 7 || inBrickX === 0) {
            col = C.wallInk;
          } else {
            const v = rand(bCol, bRow, 17);
            col = v > 0.72 ? C.wallLit : v > 0.3 ? C.wallMid : C.wallDark;
            if (inBrickY === 0 || inBrickX === 1) col = mix(col, C.wallHi, 0.35);
            if (rand(x, y, 29) > 0.94) col = C.wallInk;
          }

          const mossSeed = rand(Math.floor(x / 3), 67);
          const mossLen = mossSeed > 0.72 ? 5 + Math.floor(rand(x, 68) * 11) : 0;
          if (mossLen > 0 && y >= parapetTop[x] && y < parapetTop[x] + mossLen) {
            col = y === parapetTop[x] ? C.mossLit : (y > parapetTop[x] + mossLen - 3 ? C.mossDark : C.mossMid);
          }

          for (let bi = 0; bi < bannerCenters.length; bi++) {
            const bx0 = bannerCenters[bi];
            const bdx = x - bx0;
            if (Math.abs(bdx) <= 9 && y >= 58 && y <= 102) {
              const tatter = 98 + ((Math.abs(bdx) % 3) * 2 - (bdx === 0 ? 1 : 0));
              if (y === 58) {
                col = C.ironLit;
              } else if (y <= tatter) {
                if (Math.abs(bdx) === 9 || y === tatter) col = C.wallInk;
                else if (Math.abs(bdx) === 8 || y === 60) col = C.bannerGold;
                else if (Math.abs(bdx) <= 1 && y >= 68 && y <= 84) col = C.bannerGold;
                else if (Math.abs(bdx) <= 4 && Math.abs(y - 74) <= 1) col = C.bannerGold;
                else col = bdx < 0 ? C.bannerLit : (bdx > 3 ? C.bannerDark : C.bannerMid);
              }
            }
          }

          buf[rowOff + x] = col;
          continue;
        }

        buf[rowOff + x] = skyColor;
        continue;
      }

      if (y < HORIZON_Y) {
        if (y === ledgeTop) {
          buf[rowOff + x] = rand(Math.floor(x / 5), 101) > 0.92 ? C.ledgeFace : C.ledgeHi;
        } else if (y <= ledgeTop + 4) {
          const joint = (x % 22) === 0;
          buf[rowOff + x] = joint ? C.ledgeUnder : (y === ledgeTop + 1 ? C.ledgeFace : mix(C.ledgeFace, C.ledgeShade, 0.45));
        } else if (y <= ledgeTop + 7) {
          buf[rowOff + x] = C.ledgeShade;
        } else {
          buf[rowOff + x] = C.ledgeUnder;
        }
        continue;
      }

      if (y === HORIZON_Y) {
        buf[rowOff + x] = C.floorEdge;
        continue;
      }
      if (y === HORIZON_Y + 1) {
        buf[rowOff + x] = mix(C.floorEdge, C.tileA, 0.55);
        continue;
      }

      if (x < 28 || x >= width - 28) {
        const edgeDist = x < 28 ? 28 - x : x - (width - 29);
        const by = Math.floor((y - HORIZON_Y) / 12);
        const joint = (y - HORIZON_Y) % 12 === 0;
        if (edgeDist === 1) buf[rowOff + x] = C.mortar;
        else if (edgeDist === 2) buf[rowOff + x] = C.curbLit;
        else buf[rowOff + x] = joint ? C.mortar : (rand(edgeDist, by, 14) > 0.5 ? C.curbMid : C.curbDark);
        continue;
      }

      const rIdx = rowLookup[y];
      const row = rows[rIdx >= 0 ? rIdx : rows.length - 1];
      const ty = y - row.y0;
      const tDepth = (y - HORIZON_Y) / (height - HORIZON_Y);
      const persp = 0.72 + 0.44 * tDepth;
      const tileW = 36;
      const wxProj = (x - width * 0.5) / persp + ((row.idx & 1) ? tileW * 0.5 : 0);
      const colIdx = Math.floor(wxProj / tileW);
      const tx = ((wxProj % tileW) + tileW) % tileW;

      const isHorizMortar = ty === row.h - 1;
      const isVertMortar = tx < 1.25;

      let col;
      if (isHorizMortar || isVertMortar) {
        col = C.mortar;
        const mr = rand(colIdx, row.idx, 33);
        if (mr > 0.85 && (tx < 5 || tx > tileW - 5)) {
          col = rand(x, y, 34) > 0.45 ? C.mossMid : C.mossDark;
        }
      } else {
        const tv = rand(colIdx, row.idx, 12);
        col = tv > 0.75 ? C.tileC : tv > 0.5 ? C.tileA : tv > 0.25 ? C.tileB : C.tileD;

        if (ty === 0) {
          col = mix(col, C.tileHi, 0.65);
        } else if (tx < 2.4 && ty > 0) {
          col = mix(col, C.tileHi, 0.3);
        }

        const grain = rand(x, y, 25);
        if (grain > 0.94) col = mix(col, C.tileHi, 0.25);
        else if (grain < 0.06) col = mix(col, C.mortar, 0.35);

        const crackThresh = biomeId === 'crypt' ? 0.72 : 0.86;
        if (rand(colIdx, row.idx, 52) > crackThresh) {
          const cx0 = tileW * 0.35 + rand(colIdx, row.idx, 53) * 10;
          const crackX = cx0 + Math.sin(ty * 0.85) * 2.4;
          if (Math.abs(tx - crackX) < 0.75 && ty > 1 && ty < row.h - 1) {
            col = C.crack;
          }
        }

        if (rand(colIdx, row.idx, 71) > 0.88 && ty >= row.h - 4 && tx < 6) {
          col = rand(x, y, 72) > 0.5 ? C.mossMid : C.mossDark;
        }
      }

      // Grand central inlaid rune circle at (wx=720, wz=220 -> sy=273.6)
      const cyCenter = HORIZON_Y + 220 * Z_SCALE;
      const dxC = x - 720;
      const dyC = (y - cyCenter) / Z_SCALE;
      const distC = Math.hypot(dxC, dyC);
      if (distC >= 60 && distC <= 118) {
        const ang = Math.atan2(dyC, dxC);
        const onOuter = distC >= 110 && distC <= 117;
        const onInner = distC >= 68 && distC <= 74;
        const onBand = distC > 76 && distC < 108;
        if (onOuter || onInner) {
          const rim = distC < 69.5 || distC > 115.5;
          col = rim ? C.runeDark : (Math.abs(distC - 113.5) < 1.1 || Math.abs(distC - 71) < 1.1 ? C.runeLit : C.runeMid);
        } else if (onBand && !isHorizMortar && !isVertMortar) {
          const sector = ((ang + Math.PI) / (Math.PI * 2)) * 16;
          const frac = sector - Math.floor(sector);
          if (frac < 0.14) {
            col = C.runeDark;
          } else if (Math.abs(distC - 92) < 4.5 && frac > 0.32 && frac < 0.68 && rand(Math.floor(sector), Math.floor(distC / 2), 99) > 0.45) {
            col = C.runeGlow;
          } else {
            col = mix(col, C.runeMid, 0.35);
          }
        }
      } else if (distC >= 20 && distC <= 30) {
        if (Math.abs(distC - 25) < 2.2) col = C.runeLit;
      }

      if (y >= height - 14) {
        const edgeMix = (y - (height - 14)) / 14;
        col = mix(col, C.mortar, edgeMix * 0.55);
      }

      buf[rowOff + x] = col;
    }
  }
}

function createBiomePillars(biomeId) {
  return [
    { wx: 280, wz: 220, radius: 15, height: 64, seed: 11, broken: true, theme: biomeId },
    { wx: 460, wz: 102, radius: 15, height: 74, seed: 23, broken: false, theme: biomeId },
    { wx: 460, wz: 344, radius: 15, height: 60, seed: 37, broken: true, theme: biomeId },
    { wx: 980, wz: 102, radius: 15, height: 74, seed: 51, broken: false, theme: biomeId },
    { wx: 980, wz: 344, radius: 15, height: 60, seed: 67, broken: false, theme: biomeId },
    { wx: 1160, wz: 220, radius: 15, height: 64, seed: 83, broken: true, theme: biomeId },
  ];
}

function createBiomeProps(biomeId) {
  const wallX = [288, 576, 864, 1152];
  if (biomeId === 'crypt') {
    const frostIron = ['#091020', '#162440', '#243a61', '#3b5b8c', '#6d9bd1'];
    return [
      ...wallX.map((wx, idx) => ({
        kind: 'brazier',
        wx,
        wz: 24,
        wy: 0,
        radius: 0,
        shadowRx: 13,
        shadowRy: 4,
        fx: createFx(brazierMod, { x: 0, y: 0, palette: PAL.ice, iron: frostIron, seed: 10 + idx * 11 }),
      })),
      {
        kind: 'ice-crystal',
        wx: 110,
        wz: 225,
        wy: 0,
        radius: 12,
        shadowRx: 12,
        shadowRy: 4,
        fx: createFx(iceCrystalMod, { x: 0, y: 0, seed: 21 }),
      },
      {
        kind: 'ice-crystal',
        wx: 1330,
        wz: 225,
        wy: 0,
        radius: 12,
        shadowRx: 12,
        shadowRy: 4,
        fx: createFx(iceCrystalMod, { x: 0, y: 0, seed: 33 }),
      },
      {
        kind: 'ice-crystal',
        wx: 520,
        wz: 408,
        wy: 0,
        radius: 12,
        shadowRx: 12,
        shadowRy: 4,
        fx: createFx(iceCrystalMod, { x: 0, y: 0, seed: 47 }),
      },
      {
        kind: 'ice-crystal',
        wx: 920,
        wz: 408,
        wy: 0,
        radius: 12,
        shadowRx: 12,
        shadowRy: 4,
        fx: createFx(iceCrystalMod, { x: 0, y: 0, seed: 63 }),
      },
    ];
  }

  if (biomeId === 'sanctum') {
    const stormIron = ['#0c0817', '#1a122e', '#2c1f4a', '#463373', '#7358ad'];
    return [
      ...wallX.map((wx, idx) => ({
        kind: 'brazier',
        wx,
        wz: 24,
        wy: 0,
        radius: 0,
        shadowRx: 13,
        shadowRy: 4,
        fx: createFx(brazierMod, { x: 0, y: 0, palette: PAL.arcane, iron: stormIron, seed: 14 + idx * 13 }),
      })),
      {
        kind: 'tesla-coil',
        wx: 110,
        wz: 225,
        wy: 0,
        radius: 13,
        shadowRx: 14,
        shadowRy: 5,
        fx: createFx(teslaCoilMod, { x: 0, y: 0, palette: PAL.arcane, sparks: PAL.electric, seed: 4 }),
      },
      {
        kind: 'tesla-coil',
        wx: 1330,
        wz: 225,
        wy: 0,
        radius: 13,
        shadowRx: 14,
        shadowRy: 5,
        fx: createFx(teslaCoilMod, { x: 0, y: 0, palette: PAL.arcane, sparks: PAL.electric, seed: 16 }),
      },
      {
        kind: 'tesla-coil',
        wx: 520,
        wz: 408,
        wy: 0,
        radius: 13,
        shadowRx: 14,
        shadowRy: 5,
        fx: createFx(teslaCoilMod, { x: 0, y: 0, palette: PAL.arcane, sparks: PAL.electric, seed: 28 }),
      },
      {
        kind: 'tesla-coil',
        wx: 920,
        wz: 408,
        wy: 0,
        radius: 13,
        shadowRx: 14,
        shadowRy: 5,
        fx: createFx(teslaCoilMod, { x: 0, y: 0, palette: PAL.arcane, sparks: PAL.electric, seed: 42 }),
      },
    ];
  }

  // Default: courtyard
  return [
    ...wallX.map((wx, idx) => ({
      kind: 'brazier',
      wx,
      wz: 24,
      wy: 0,
      radius: 0,
      shadowRx: 13,
      shadowRy: 4,
      fx: createFx(brazierMod, { x: 0, y: 0, seed: 8 + idx * 13 }),
    })),
    {
      kind: 'campfire',
      wx: 110,
      wz: 225,
      wy: 0,
      radius: 13,
      shadowRx: 15,
      shadowRy: 5,
      fx: createFx(campfireMod, { x: 0, y: 0, seed: 3 }),
    },
    {
      kind: 'campfire',
      wx: 1330,
      wz: 225,
      wy: 0,
      radius: 13,
      shadowRx: 15,
      shadowRy: 5,
      fx: createFx(campfireMod, { x: 0, y: 0, seed: 19 }),
    },
    {
      kind: 'brazier',
      wx: 520,
      wz: 408,
      wy: 0,
      radius: 12,
      shadowRx: 13,
      shadowRy: 4,
      fx: createFx(brazierMod, { x: 0, y: 0, seed: 61 }),
    },
    {
      kind: 'brazier',
      wx: 920,
      wz: 408,
      wy: 0,
      radius: 12,
      shadowRx: 13,
      shadowRy: 4,
      fx: createFx(brazierMod, { x: 0, y: 0, seed: 73 }),
    },
  ];
}

export function createArena(initialBiome = 'courtyard') {
  const width = WORLD_WIDTH;
  const height = FRAME_H;
  const bgBuffer = new Uint32Array(width * height);
  const pillars = [];
  const props = [];
  const colliders = [];

  const arena = {
    width,
    height,
    bgBuffer,
    props,
    pillars,
    biome: BIOMES.courtyard,

    setBiome(biomeId) {
      const id = BIOMES[biomeId] ? biomeId : 'courtyard';
      arena.biome = BIOMES[id];
      renderBiomeBuffer(bgBuffer, width, height, id);
      pillars.length = 0;
      pillars.push(...createBiomePillars(id));
      props.length = 0;
      props.push(...createBiomeProps(id));
      colliders.length = 0;
      colliders.push(...pillars, ...props.filter((p) => p.radius > 0));
      return arena.biome;
    },

    update(dt) {
      if (!dt || dt <= 0) return;
      for (let i = 0; i < props.length; i++) {
        props[i].fx.update(dt);
      }
    },

    clampPos(wx, wz, radius = 10) {
      let x = clamp(wx, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
      let z = clamp(wz, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);

      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < colliders.length; i++) {
          const c = colliders[i];
          const minDist = (c.radius || 0) + radius;
          if (minDist <= 0) continue;
          const dx = x - c.wx;
          const dz = z - c.wz;
          const d2 = dx * dx + dz * dz;
          if (d2 < minDist * minDist) {
            if (d2 < 1e-6) {
              x = c.wx + minDist;
            } else {
              const d = Math.sqrt(d2);
              const push = minDist / d;
              x = c.wx + dx * push;
              z = c.wz + dz * push;
            }
            x = clamp(x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
            z = clamp(z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
          }
        }
      }

      return { wx: x, wz: z };
    },
  };

  arena.setBiome(initialBiome);
  return arena;
}
