import {
  createFrame,
  clearFrame,
  composite,
  posed,
  skeleton,
  READY,
  DUMMY_PAL,
  hex,
  mix,
  clamp,
} from '../vendor/pixelfx/src/core/index.js';
import { createFx } from '../vendor/pixelfx/src/core/fx.js';
import * as holyArrowMod from '../vendor/pixelfx/src/fx/holy/holy-arrow.js';
import * as healAoeMod from '../vendor/pixelfx/src/fx/holy/heal-aoe.js';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const SYMBOL_UINT32 = Object.fromEntries(Object.entries(DUMMY_PAL).map(([k, v]) => [k, hex(v) >>> 0]));

const INK_ORGANIC = hex('#1d1522') >>> 0;
const INK_LEGACY = hex('#0b0912') >>> 0;

// ---------------------------------------------------------------------------
// Legacy Baseline Renderer (Current rig.js 24x38 elongated silhouette)
// ---------------------------------------------------------------------------
const LEGACY_PALETTE = {
  A: '#f2c8a4',
  B: '#f4f0e4',
  C: '#dad2bf',
  D: '#a69c88',
  E: '#ffd65c',
  F: '#b88322',
  G: '#3b82d6',
  J: '#1d4587',
};

const LEGACY_NORM = new Map(
  Object.entries(LEGACY_PALETTE).map(([k, v]) => [SYMBOL_UINT32[k], hex(v) >>> 0])
);

function renderLegacyCleric(frame, sx, sy, yawRad, animMode, clock) {
  const s = animMode === 'walk' ? Math.sin(clock * 7) : 0;
  const b = Math.sin(clock * 2.5);
  const pose = {
    ...READY,
    face: 1,
    yaw: yawRad,
    crouch: animMode === 'walk' ? 2.2 + Math.abs(s) * 0.4 : 2.0 + b * 0.6,
    lean: 1.1 + b * 0.25,
    fx: 10 + s * 2,
    fy: animMode === 'cast' ? -26 : -22 + b * 0.9,
    bx: -3 - s * 1.5,
    by: -20 - b * 0.7,
    ffx: 5 * (animMode === 'walk' ? s : 1),
    ffy: -4 - Math.max(0, s) * 1.8,
    fbx: -5 * (animMode === 'walk' ? s : 1),
    fby: -4 - Math.max(0, -s) * 1.8,
    sa: -0.95,
  };
  const r = posed(pose);
  const joints = skeleton(pose).joints;
  const fwdX = Math.cos(yawRad);
  const fwdZ = Math.sin(yawRad);

  // Body
  for (let i = 0; i < r.n; i++) {
    const px = sx + r.xs[i];
    const py = sy + r.ys[i];
    if (px < 0 || py < 0 || px >= frame.w || py >= frame.h) continue;
    const c = LEGACY_NORM.get(r.color[i] >>> 0) ?? (r.color[i] >>> 0);
    frame.color[py * frame.w + px] = c;
  }

  // Block robe + Mitre hat overlay matching live game
  const putL = (x, y, c) => {
    const px = Math.round(sx + x);
    const py = Math.round(sy + y);
    if (px >= 0 && py >= 0 && px < frame.w && py < frame.h) frame.color[py * frame.w + px] = c >>> 0;
  };
  const waistX = joints.waist[0];
  const topY = Math.round(joints.waist[1]) - 1;
  const hemY = Math.min(-2, Math.round(Math.max(joints.ankleN[1], joints.ankleF[1]) + 1));
  const h = Math.max(10, hemY - topY);
  const ivoryHi = hex('#fffdf5');
  const ivoryMid = hex('#ece4cf');
  const gold = hex('#ffd65c');
  const azure = hex('#3b82d6');
  for (let py = topY; py <= hemY; py++) {
    const u = (py - topY) / h;
    const hw = 4.2 + u * 3.3;
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      putL(waistX + dx, py, py >= hemY - 1 ? gold : dx < -1 ? ivoryHi : ivoryMid);
    }
  }
  const cx = joints.crown[0];
  const cy = joints.crown[1];
  for (let row = -4; row <= 0; row++) {
    const w = row <= -3 ? 1 : row === -2 ? 2 : 3;
    for (let dx = -w; dx <= w; dx++) {
      putL(cx + dx, cy + row, Math.abs(dx) === w || row === 0 ? gold : ivoryHi);
    }
  }
  // Static ethereal halo ring
  for (let i = 0; i < 10; i++) {
    const th = (i / 10) * Math.PI * 2 + clock * 0.8;
    putL(cx - fwdX * 1.3 + Math.cos(th) * 5, cy - 4 + Math.sin(th) * 2, gold);
  }
  // Tiny unreadable stick-bow at handF
  const hx = joints.handF[0] + fwdX * 2;
  const hy = joints.handF[1];
  for (let s0 = -6; s0 <= 6; s0++) {
    putL(hx + fwdX * (2.5 - Math.abs(s0) * 0.35), hy + s0, Math.abs(s0) < 2 ? gold : azure);
  }
  if (fwdZ < -0.99) putL(0, 0, INK_LEGACY);
}

// ---------------------------------------------------------------------------
// Organic Human Pixel-Art Character Formats (Hand-Crafted Layered Pixel Grid)
// ---------------------------------------------------------------------------
export const ORGANIC_STYLES = {
  legacy: {
    id: 'legacy',
    badge: 'ATUAL DO JOGO',
    name: 'Atual · Esqueleto 24×38',
    gridNote: 'Corpo magro 14×38 px (proporção ~1:2.8) + halo flutuante',
    worldScale: 1.0,
    ratio: '1 : 2.8 (alto/estreito)',
    faceDetail: '5×5 px (sem rosto nítido)',
    readability: 'Objetos somem no ruído de pixel + aspecto etéreo',
  },
  hd_tactics: {
    id: 'hd_tactics',
    badge: 'MODELO 1 · RECOMENDADO',
    name: 'Orgânico HD (32-bit)',
    gridNote: 'Grade 56×56 · Proporção humana natural ~1:1.65 (estilo Fire Emblem / Raka)',
    worldScale: 0.72,
    ratio: '1 : 1.68 (humano natural)',
    faceDetail: '13×14 px (olhos, sobrancelha, nariz, cabelo ondulado)',
    readability: 'Cajado de carvalho+ouro + Livro aberto encadernado super claros',
    pal: {
      skinHi: '#f8d8bc',
      skinMid: '#e8b38c',
      skinShade: '#bf805a',
      hairHi: '#a86b3e',
      hairMid: '#784726',
      hairDark: '#4a2a17',
      eyeIris: '#2b5f8c',
      eyeWhite: '#fcfcfc',
      lipShade: '#a65d4e',
      robeHi: '#f6f1e4',
      robeMid: '#ded4bc',
      robeDark: '#afa388',
      stoleHi: '#4276bd',
      stoleMid: '#2a5291',
      stoleDark: '#1b3564',
      trimHi: '#ffe078',
      trimMid: '#d9a434',
      trimDark: '#8f6216',
      woodHi: '#a46d44',
      woodMid: '#724628',
      woodDark: '#452815',
      bookCover: '#8a2335',
      bookCoverDark: '#52111d',
      pageHi: '#fff9e6',
      pageMid: '#e8d7b2',
      pageEdge: '#b89f74',
      inkText: '#5e462d',
      bootHi: '#6b4430',
      bootDark: '#3b2317',
      trouser: '#343b52',
      gem: '#5cc8ff',
    },
    headScale: 1.0,
    widthScale: 1.0,
    torsoRows: 10,
    legRows: 12,
    hoodOnShoulder: false,
    headband: false,
    staffTop: 'sun',
  },
  snes_compact: {
    id: 'snes_compact',
    badge: 'MODELO 2',
    name: '16-bit Compacto (JRPG)',
    gridNote: 'Grade 48×48 · Mais baixo e carismático (estilo Chrono Trigger / Sea of Stars)',
    worldScale: 0.82,
    ratio: '1 : 1.48 (compacto)',
    faceDetail: '13×13 px (olhos expressivos, cabelo loiro c/ capuz nos ombros)',
    readability: 'Traço limpo de 16-bit, zero poluição visual no combate',
    pal: {
      skinHi: '#fae0c6',
      skinMid: '#eab790',
      skinShade: '#c2835e',
      hairHi: '#f2cc6b',
      hairMid: '#c99738',
      hairDark: '#8c611b',
      eyeIris: '#2f6d7e',
      eyeWhite: '#ffffff',
      lipShade: '#b56e5c',
      robeHi: '#fbf7ec',
      robeMid: '#e3dbc8',
      robeDark: '#b8ad95',
      stoleHi: '#5ca9e6',
      stoleMid: '#3777b8',
      stoleDark: '#204b82',
      trimHi: '#ffe484',
      trimMid: '#d9a238',
      trimDark: '#946319',
      woodHi: '#b57b4a',
      woodMid: '#82512b',
      woodDark: '#523018',
      bookCover: '#284a85',
      bookCoverDark: '#172d59',
      pageHi: '#fffbef',
      pageMid: '#ebdcba',
      pageEdge: '#bfa77e',
      inkText: '#574832',
      bootHi: '#784c35',
      bootDark: '#45281a',
      trouser: '#3e475e',
      gem: '#70e0ff',
    },
    headScale: 1.06,
    widthScale: 1.04,
    torsoRows: 9,
    legRows: 9,
    hoodOnShoulder: true,
    headband: false,
    staffTop: 'crescent',
  },
  tiny_sturdy: {
    id: 'tiny_sturdy',
    badge: 'MODELO 3',
    name: 'Robusto Tiny Swords',
    gridNote: 'Grade 52×48 · Encorpado no mesmo traço das árvores/casas do jogo',
    worldScale: 0.78,
    ratio: '1 : 1.38 (atarracado/firme)',
    faceDetail: '14×13 px (rosto sólido, cabelo grisalho/prata c/ faixa dourada)',
    readability: 'Ombros largos, livro espesso turquesa-ouro e cajado lanterna maciço',
    pal: {
      skinHi: '#f5d2b4',
      skinMid: '#e3aa82',
      skinShade: '#b87650',
      hairHi: '#eef3f8',
      hairMid: '#c2cbd9',
      hairDark: '#7d889c',
      eyeIris: '#1f5e5c',
      eyeWhite: '#ffffff',
      lipShade: '#a4604e',
      robeHi: '#f7f1e3',
      robeMid: '#dfd5bf',
      robeDark: '#ada085',
      stoleHi: '#39b8a8',
      stoleMid: '#21877e',
      stoleDark: '#135252',
      trimHi: '#ffd966',
      trimMid: '#cf9629',
      trimDark: '#875a12',
      woodHi: '#965f38',
      woodMid: '#683d20',
      woodDark: '#3f2210',
      bookCover: '#1e6963',
      bookCoverDark: '#11403e',
      pageHi: '#fff8e2',
      pageMid: '#e6d4ae',
      pageEdge: '#b0976a',
      inkText: '#4e3c28',
      bootHi: '#5e3c2b',
      bootDark: '#331e14',
      trouser: '#2d3b42',
      gem: '#ffb84d',
    },
    headScale: 1.08,
    widthScale: 1.14,
    torsoRows: 9,
    legRows: 8,
    hoodOnShoulder: false,
    headband: true,
    staffTop: 'lantern',
  },
};

function createGrid(w, h) {
  return {
    w,
    h,
    col: new Uint32Array(w * h),
    mat: new Uint8Array(w * h), // 0=empty, 1=skin, 2=hair, 3=cloth, 4=stole, 5=trim, 6=wood, 7=book, 8=boot, 9=eye
  };
}

function pSet(g, x, y, hexOrU32, mat = 3) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 1 || iy < 1 || ix >= g.w - 1 || iy >= g.h - 1) return;
  const idx = iy * g.w + ix;
  g.col[idx] = (typeof hexOrU32 === 'string' ? hex(hexOrU32) : hexOrU32) >>> 0;
  g.mat[idx] = mat;
}

function pDisk(g, cx, cy, rx, ry, fnColor, mat = 3) {
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1.0) {
        const c = typeof fnColor === 'function' ? fnColor(dx, dy, x, y) : fnColor;
        if (c) pSet(g, x, y, c, mat);
      }
    }
  }
}

function pLineThick(g, x0, y0, x1, y1, r, fnColor, mat = 6) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = x0 + (x1 - x0) * u;
    const y = y0 + (y1 - y0) * u;
    pDisk(g, x, y, r, r, (dx, dy) => fnColor(u, dx, dy), mat);
  }
}

function bakeWithOrganicOutline(g, frame, sx, sy, outlineCol = INK_ORGANIC) {
  const W = g.w;
  const H = g.h;
  const ox = Math.round(sx - W * 0.5);
  const oy = Math.round(sy - (H - 5));
  const outPositions = [];

  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (g.col[i] !== 0) continue;
      if (g.col[i - 1] || g.col[i + 1] || g.col[i - W] || g.col[i + W]) {
        outPositions.push(i);
      }
    }
  }
  for (const i of outPositions) {
    const x = i % W;
    const y = (i / W) | 0;
    const fx = ox + x;
    const fy = oy + y;
    if (fx >= 0 && fy >= 0 && fx < frame.w && fy < frame.h) {
      frame.color[fy * frame.w + fx] = outlineCol;
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = g.col[y * W + x];
      if (!c) continue;
      const fx = ox + x;
      const fy = oy + y;
      if (fx >= 0 && fy >= 0 && fx < frame.w && fy < frame.h) {
        frame.color[fy * frame.w + fx] = c;
      }
    }
  }
}

function drawOpenHardcoverBook(g, bx, by, P, facingSide = 'front', isCast = false, sideSign = 1) {
  // Crisp readable leather-bound open book! No glowing orbs, pure artisanal pages + ink
  if (facingSide === 'side') {
    // 3/4 side profile: leather outer cover backing + thick curved white/cream page block tilted cleanly upward
    const f = sideSign;
    for (let px = -3; px <= 5; px += 0.5) {
      const slope = px * -0.35 * f;
      for (let py = 0; py <= 6.2; py += 0.5) {
        const x = bx + px;
        const y = by - py + slope;
        const isCover = py < 1.5 || px * f > 3.8;
        if (isCover) {
          pSet(g, x, y, py < 1.2 ? P.bookCoverDark : P.bookCover, 7);
        } else if (py < 2.6) {
          pSet(g, x, y, P.pageEdge, 7);
        } else {
          pSet(g, x, y, py > 5.0 ? P.pageHi : P.pageMid, 7);
        }
      }
    }
    pSet(g, bx + f * 4.5, by - 1.2, P.trimHi, 5);
    pSet(g, bx + f * 4.5, by - 6.0, P.trimHi, 5);
    pSet(g, bx - f * 1.5, by - 4.2, P.inkText, 7);
    pSet(g, bx + f * 0.5, by - 4.0, isCast ? P.gem : P.inkText, 7);
    pSet(g, bx, by + 1.5, P.bookCover, 7);
    return;
  }

  const halfW = 6.2;
  const bookH = 6.5;

  // Leather exterior cover & gold corners
  for (let side of [-1, 1]) {
    for (let px = 0; px <= halfW; px += 0.5) {
      const x = bx + side * px;
      const curve = Math.sin((px / halfW) * 1.1) * 1.6;
      for (let py = 0; py <= bookH; py += 0.5) {
        const y = by - curve - py;
        const isBottomEdge = py < 1.2 || px > halfW - 1.1;
        const isGoldCorner = px > halfW - 1.3 && (py < 1.5 || py > bookH - 1.2);
        if (isGoldCorner) {
          pSet(g, x, y, P.trimHi, 5);
        } else if (isBottomEdge) {
          pSet(g, x, y, side > 0 ? P.bookCoverDark : P.bookCover, 7);
        } else {
          const isPageEdge = py < 2.2;
          let col = isPageEdge ? P.pageEdge : py > bookH - 1.5 ? P.pageHi : P.pageMid;
          if (px < 0.9) col = P.inkText;
          pSet(g, x, y, col, 7);
        }
      }
    }
  }
  pSet(g, bx, by + 1, P.bookCover, 7);
  pSet(g, bx, by + 2, P.bookCover, 7);
  pSet(g, bx + 0.5, by + 3, P.bookCoverDark, 7);

  if (facingSide !== 'back') {
    pSet(g, bx - 3.5, by - 4.8, P.bookCover, 7);
    pSet(g, bx - 2.5, by - 4.8, P.trimMid, 5);
    for (let row = 0; row < 3; row++) {
      const ly = by - 2.8 - row * 1.2;
      pSet(g, bx - 4.2, ly, P.inkText, 7);
      pSet(g, bx - 3.0, ly, P.inkText, 7);
      pSet(g, bx - 2.0, ly, P.inkText, 7);
      pSet(g, bx + 1.8, ly, P.inkText, 7);
      pSet(g, bx + 2.8, ly, P.inkText, 7);
      pSet(g, bx + 3.8, ly, isCast ? P.gem : P.inkText, 7);
    }
  }
}

function drawSolidCelestialStaff(g, sx, topY, botY, tiltDx, P, staffTop = 'sun', isCast = false) {
  const bx = sx - tiltDx * 0.45;
  const tx = sx + tiltDx;
  pLineThick(
    g,
    bx,
    botY,
    tx,
    topY + 4,
    1.15,
    (u, dx) => (u > 0.72 && u < 0.8 ? P.trimMid : dx < -0.2 ? P.woodHi : dx > 0.25 ? P.woodDark : P.woodMid),
    6
  );
  // Gold ferrule collar below finial
  pDisk(g, tx, topY + 3.5, 1.8, 1.2, () => P.trimMid, 5);
  pSet(g, tx - 0.8, topY + 3.5, P.trimHi, 5);

  // Ornate Tangible Sun / Crescent / Lantern Headpiece (solid metalwork, zero ethereal smudge!)
  const fx = tx + tiltDx * 0.1;
  const fy = topY - 0.5;
  if (staffTop === 'crescent') {
    pDisk(g, fx, fy, 4.1, 4.1, (dx, dy) => (dy > -0.25 && dx * dx + dy * dy > 0.32 ? P.trimMid : 0), 5);
    pSet(g, fx - 3.2, fy - 1.8, P.trimHi, 5);
    pSet(g, fx + 3.2, fy - 1.8, P.trimHi, 5);
    pDisk(g, fx, fy - 1.2, 1.7, 1.7, (dx, dy) => (dx + dy < -0.5 ? '#ffffff' : P.gem), 5);
  } else if (staffTop === 'lantern') {
    for (let y = fy - 4; y <= fy + 2; y++) {
      for (let x = fx - 3; x <= fx + 3; x++) {
        const edge = Math.abs(x - fx) >= 2.2 || y === fy - 4 || y === fy + 2;
        if (edge) {
          pSet(g, x, y, y < fy ? P.trimHi : P.trimDark, 5);
        } else {
          pSet(g, x, y, Math.abs(x - fx) < 1 && Math.abs(y - (fy - 1)) < 1.2 ? P.trimHi : P.gem, 5);
        }
      }
    }
    pSet(g, fx, fy - 5, P.trimHi, 5);
  } else {
    // Sculpted Sun-Astrolabe Finial
    pDisk(g, fx, fy, 4.0, 4.0, (dx, dy) => {
      const d = Math.hypot(dx, dy);
      if (d > 0.62) return dx + dy < 0 ? P.trimHi : P.trimMid;
      return 0;
    }, 5);
    // Cardinal sun rays
    pSet(g, fx, fy - 5, P.trimHi, 5);
    pSet(g, fx - 5, fy, P.trimHi, 5);
    pSet(g, fx + 5, fy, P.trimMid, 5);
    // Inset sky jewel
    pDisk(g, fx, fy, 2.0, 2.0, (dx, dy) => (dx < -0.25 && dy < -0.25 ? '#ffffff' : isCast ? '#aef0ff' : P.gem), 5);
  }
}

function drawOrganicHumanBody(g, cfg, dir, animMode, clock) {
  const P = cfg.pal;
  const cx = Math.floor(g.w * 0.5);
  const baseY = g.h - 6;

  const isWalk = animMode === 'walk';
  const isCast = animMode === 'cast';
  const walkPh = isWalk ? Math.sin(clock * 7.5) : 0;
  const walkAbs = isWalk ? Math.abs(walkPh) : 0;
  const breath = Math.round(Math.sin(clock * 2.6) * 0.45) * (isWalk ? 0 : 1);
  const bobY = isWalk ? -Math.round(walkAbs * 1.3) : breath;

  const legLen = cfg.legRows;
  const torsoLen = cfg.torsoRows;
  const hipY = baseY - legLen + bobY;
  const waistY = hipY - 2;
  const shoulderY = waistY - torsoLen + 2;
  const headCy = shoulderY - Math.round(7.2 * cfg.headScale);

  const wScale = cfg.widthScale;
  const hScale = cfg.headScale;
  const shoulderHW = 8.4 * wScale;
  const waistHW = 5.6 * wScale;
  const hipHW = 7.4 * wScale;

  const isBack = dir === 'N';
  const isRight = dir === 'E' || dir === 'SE';
  const isLeft = dir === 'W' || dir === 'SW';
  const isSide = dir === 'E' || dir === 'W';
  const sideSign = isLeft ? -1 : 1;
  const stridePx = isWalk ? walkPh * 3.1 : 0;

  // 1. Boots & Lower Legs (naturally planted shoulder-width, swinging in walk!)
  const legSpread = isSide ? 1.4 : 3.4 * wScale;
  const legLx = cx - legSpread + (isSide ? -stridePx : stridePx * 0.35);
  const legRx = cx + legSpread + (isSide ? stridePx : -stridePx * 0.35);
  const liftL = isWalk ? Math.max(0, -walkPh) * 1.8 : 0;
  const liftR = isWalk ? Math.max(0, walkPh) * 1.8 : 0;

  const drawLegAndBoot = (lx, lift, isBackLeg) => {
    const kneeY = hipY + legLen * 0.45;
    const footY = baseY - lift;
    pLineThick(g, lx, hipY, lx, footY - 3, 2.2, () => P.trouser, 8);
    // Leather boot with rounded toe
    const toeDir = isSide ? sideSign * 2.2 : lx < cx ? -0.9 : 0.9;
    pDisk(
      g,
      lx + toeDir * 0.6,
      footY - 1.3,
      2.8,
      2.0,
      (dx, dy) => (isBackLeg || dy > 0.25 ? P.bootDark : P.bootHi),
      8
    );
    // Boot fold rim
    pLineThick(g, lx - 1.6, footY - 3.6, lx + 1.6, footY - 3.6, 0.85, () => P.bootHi, 8);
    if (kneeY < 0) void 0;
  };
  if (isSide && stridePx > 0) {
    drawLegAndBoot(legLx, liftL, true);
    drawLegAndBoot(legRx, liftR, false);
  } else {
    drawLegAndBoot(legRx, liftR, false);
    drawLegAndBoot(legLx, liftL, true);
  }

  // 2. Back Cape / Cloak (subtle behind-shoulders wool cloak visible from N/E/W/SE)
  if (!isBack) {
    for (let y = shoulderY + 1; y <= hipY + 7; y++) {
      const u = (y - shoulderY) / (hipY + 7 - shoulderY);
      const backShift = isSide ? -sideSign * (2.5 + u * 3.8) : 0;
      const cw = (isSide ? 4.2 : shoulderHW + 0.8) + u * 2.2;
      const sway = isWalk ? Math.sin(clock * 7.5 - u * 1.6) * 1.2 : Math.sin(clock * 1.8 - u) * 0.35;
      for (let dx = -cw; dx <= cw; dx += 0.5) {
        if (!isSide && Math.abs(dx) < shoulderHW * 0.72) continue;
        pSet(g, cx + backShift + dx + sway, y, dx < 0 ? P.stoleMid : P.stoleDark, 4);
      }
    }
  }

  // 3. Natural Torso & Layered Organic Robe + Inverted-V Skirt Vent showing boots!
  const skirtBot = hipY + Math.round(legLen * 0.64);
  for (let y = shoulderY; y <= skirtBot; y++) {
    const isSkirt = y > waistY;
    let hw;
    if (!isSkirt) {
      const u = (y - shoulderY) / Math.max(1, waistY - shoulderY);
      hw = shoulderHW * (1 - u * 0.28) + waistHW * (u * 0.28);
      // Natural neck/collar shoulder slope on top 2 rows
      if (y - shoulderY < 2) hw *= 0.68 + (y - shoulderY) * 0.18;
    } else {
      const u = (y - waistY) / Math.max(1, skirtBot - waistY);
      hw = waistHW + (hipHW - waistHW) * Math.min(1, u * 1.25) + u * 1.4;
    }
    if (isSide) hw *= 0.68;

    const sway = isSkirt && isWalk ? walkPh * ((y - waistY) / 8) * 0.9 : 0;
    const splitHalf = !isSide && !isBack && isSkirt ? Math.max(0, (y - waistY - 2) * 0.35 + (isWalk ? walkAbs * 0.9 : 0)) : 0;

    for (let dx = -hw; dx <= hw; dx += 0.5) {
      if (splitHalf > 0 && Math.abs(dx) < splitHalf) continue;
      // Organic cloth shading: key-light left/top, soft folds on skirt
      let c = dx < -hw * 0.22 ? P.robeHi : dx > hw * 0.35 ? P.robeDark : P.robeMid;
      if (isSkirt && Math.abs(Math.sin(dx * 1.35)) > 0.85 && y < skirtBot - 2) {
        c = P.robeDark; // organic vertical cloth fold!
      }
      if (y >= skirtBot - 1.5) c = P.trimMid; // subtle woven hem border
      pSet(g, cx + dx + sway, y, c, 3);
    }
  }

  // Draped Celeste/Teal Shoulder Mantle & Chest Stole
  for (let y = shoulderY; y <= waistY + 5; y++) {
    const u = (y - shoulderY) / Math.max(1, waistY + 5 - shoulderY);
    if (isBack) {
      const cw = shoulderHW * (1 - u * 0.22);
      for (let dx = -cw; dx <= cw; dx += 0.5) {
        const isEdge = y >= waistY + 4 || Math.abs(dx) > cw - 1.2;
        pSet(g, cx + dx, y, isEdge ? P.trimMid : dx < 0 ? P.stoleHi : P.stoleMid, 4);
      }
    } else {
      // Draped shawl curving down shoulders into central V collar!
      if (y <= shoulderY + 5) {
        const shawW = (isSide ? 5.8 : shoulderHW + 0.2) * (1 - u * 0.45);
        for (let dx = -shawW; dx <= shawW; dx += 0.5) {
          if (!isSide && Math.abs(dx) < Math.max(0, 2.2 - (y - shoulderY) * 0.3)) continue;
          pSet(g, cx + dx, y, dx < 0 ? P.stoleHi : P.stoleMid, 4);
        }
      }
      // Hanging vertical liturgical stole tails + gold brooch
      if (!isSide && y > shoulderY + 3) {
        for (const sSide of [-2.4, 2.4]) {
          pSet(g, cx + sSide, y, y > waistY + 3.5 ? P.trimHi : P.stoleMid, 4);
          pSet(g, cx + sSide + 0.6, y, y > waistY + 3.5 ? P.trimMid : P.stoleDark, 4);
        }
      }
    }
  }

  // Sculpted Leather/Gold Waist Belt + Front Clasp
  for (let dx = -waistHW; dx <= waistHW; dx += 0.5) {
    const isBuckle = !isBack && Math.abs(dx) <= 1.3;
    pSet(g, cx + dx, waistY, isBuckle ? P.trimHi : P.bootDark, 5);
    pSet(g, cx + dx, waistY + 1, isBuckle ? P.trimMid : P.bootHi, 5);
  }
  if (!isBack && !isSide) {
    pDisk(g, cx, shoulderY + 4, 1.6, 1.3, () => P.trimHi, 5);
  }

  // Rolled Hood Resting Organically Behind Neck (Modelo 2)
  if (cfg.hoodOnShoulder) {
    pDisk(g, cx - (isSide ? sideSign * 2.5 : 0), shoulderY + 1.2, 5.4, 2.2, (dx, dy) => (dy < 0 ? P.stoleHi : P.stoleDark), 4);
  }

  // 4. Neck, Expressive Head, Human Face & Hair
  const neckW = 2.4 * hScale;
  for (let y = shoulderY - 3; y <= shoulderY + 1; y++) {
    for (let dx = -neckW; dx <= neckW; dx += 0.5) {
      pSet(g, cx + dx, y, y === shoulderY - 2 ? P.skinShade : P.skinMid, 1);
    }
  }

  const headRX = 5.4 * hScale;
  const headRY = 5.8 * hScale;
  const profileX = isSide ? sideSign * 1.4 : dir === 'SE' ? 0.9 : dir === 'SW' ? -0.9 : 0;

  // Back-hair volume behind ears
  pDisk(
    g,
    cx - profileX * 0.8,
    headCy + 0.5,
    headRX + 1.2,
    headRY + 0.8,
    (dx, dy) => (dy > 0.2 ? P.hairDark : dx + dy < 0 ? P.hairHi : P.hairMid),
    2
  );

  // Tapered Human Face (cheekbones + subtle jaw narrowing toward chin!)
  if (!isBack) {
    pDisk(
      g,
      cx + profileX * 0.9,
      headCy + 0.8,
      isSide ? headRX * 0.86 : headRX * 0.92,
      headRY * 0.88,
      (dx, dy) => {
        if (dy > 0.55 && Math.abs(dx) > 0.65) return 0; // tapered jaw/chin!
        if (dy > 0.62) return P.skinShade;
        return dx - profileX * 0.15 < -0.15 && dy < 0.2 ? P.skinHi : P.skinMid;
      },
      1
    );
    // Warm side ear pixel
    if (!isSide) {
      pSet(g, cx - headRX * 0.9, headCy + 1, P.skinShade, 1);
      pSet(g, cx + headRX * 0.9, headCy + 1, P.skinShade, 1);
    } else {
      pSet(g, cx - sideSign * 1.8, headCy + 1.2, P.skinShade, 1);
      // Human profile nose bridge sticking cleanly 1px out!
      pSet(g, cx + sideSign * (headRX * 0.88 + 0.6), headCy + 1.0, P.skinMid, 1);
    }

    // Crisp Readable Human Eyes + Eyebrows + Gentle Mouth Shadow!
    const eyeY = Math.round(headCy + 0.6);
    if (isSide) {
      const ex = cx + sideSign * 3.1;
      pSet(g, ex, eyeY - 1.5, P.hairDark, 2);
      pSet(g, ex - sideSign * 0.8, eyeY, P.eyeWhite, 9);
      pSet(g, ex, eyeY, P.eyeIris, 9);
      pSet(g, ex, eyeY + 1.6, P.lipShade, 1);
    } else {
      const lookOff = profileX * 1.1;
      for (const side of [-1, 1]) {
        const ex = cx + side * 2.1 + lookOff;
        pSet(g, ex - 0.3, eyeY - 1.6, P.hairDark, 2);
        pSet(g, ex + 0.4, eyeY - 1.6, P.hairDark, 2);
        pSet(g, ex - side * 0.5, eyeY, P.eyeWhite, 9);
        pSet(g, ex + side * 0.2, eyeY, P.eyeIris, 9);
        pSet(g, ex, eyeY + 1.3, P.skinShade, 1); // subtle cheek warmth
      }
      // Subtle nose & mouth pixels (human expression!)
      pSet(g, cx + lookOff * 0.8, eyeY + 1.7, P.skinShade, 1);
      pSet(g, cx + lookOff * 0.7, eyeY + 3.0, P.lipShade, 1);
    }
  }

  // Sculpted Hair Crown & Asymmetric Bangs Framing Forehead (NO cone mitre, NO glowing halo!)
  pDisk(
    g,
    cx - profileX * 0.5,
    headCy - 2.4,
    headRX + 1.1,
    headRY * 0.65,
    (dx, dy) => {
      if (dy > 0.35 && Math.abs(dx) < 0.35) return 0; // brow bangs parted naturally
      return dy < -0.2 ? P.hairHi : dx > 0.35 ? P.hairDark : P.hairMid;
    },
    2
  );
  // Textured front bangs / sideburns
  if (!isBack) {
    pSet(g, cx - 3.6 + profileX * 0.5, headCy - 0.6, P.hairMid, 2);
    pSet(g, cx + 3.6 + profileX * 0.5, headCy - 0.6, P.hairDark, 2);
    pSet(g, cx + 0.8 + profileX * 0.6, headCy - 2.0, P.hairHi, 2);
  }
  if (cfg.headband) {
    for (let dx = -headRX; dx <= headRX; dx += 0.5) {
      pSet(g, cx + dx, headCy - 2.3, Math.abs(dx) < 1.2 ? P.trimHi : P.trimMid, 5);
    }
  }

  // 5. Right Arm + Solid Celestial Staff & Left Arm + Solid Open Book
  const armSway = isWalk ? walkPh * 1.4 : 0;
  const castLift = isCast ? -4.5 : 0;

  if (isBack) {
    // North Back view: Staff visible on right hand, open book edge peeking slightly on left hand!
    const shR = cx + shoulderHW;
    const hRx = shR + 2.2;
    const hRy = waistY + 1 + castLift;
    pLineThick(g, shR - 1, shoulderY + 2, hRx, hRy, 1.8, () => P.robeMid, 3);
    pDisk(g, hRx, hRy, 1.5, 1.5, () => P.skinMid, 1);
    drawSolidCelestialStaff(g, hRx + 1.2, headCy - 6 + castLift, baseY - 2, 1.5, P, cfg.staffTop, isCast);

    const shL = cx - shoulderHW;
    const hLx = shL - 2.5;
    const hLy = waistY - 1;
    pLineThick(g, shL + 1, shoulderY + 2, hLx, hLy, 1.8, () => P.robeDark, 3);
    drawOpenHardcoverBook(g, hLx - 1.5, hLy + 1, P, 'back', isCast);
  } else if (isSide) {
    // Side East / West view: Forward hand holds open book CLEARLY in front of torso; other hand holds staff!
    const dirM = sideSign;
    const staffHandX = cx - dirM * 2.0 + armSway * 0.4;
    const staffHandY = waistY - 1 + castLift;
    drawSolidCelestialStaff(g, staffHandX + dirM * 1.2, headCy - 7 + castLift, baseY - 2, dirM * 2.2, P, cfg.staffTop, isCast);
    pLineThick(g, cx - dirM * 1.5, shoulderY + 2.5, staffHandX, staffHandY, 1.9, () => P.robeHi, 3);
    pDisk(g, staffHandX, staffHandY, 1.6, 1.6, () => P.skinHi, 1);

    // Forward arm reaching smoothly to hold the Open Book well clear of robes!
    const bookHandX = cx + dirM * 9.0;
    const bookHandY = waistY + 0.5 + (isCast ? -2.5 : 0);
    pLineThick(g, cx + dirM * 2.5, shoulderY + 3, cx + dirM * 5.2, waistY - 2, 1.9, () => P.robeMid, 3);
    pLineThick(g, cx + dirM * 5.2, waistY - 2, bookHandX, bookHandY, 1.7, () => P.robeHi, 3);
    pDisk(g, bookHandX, bookHandY, 1.5, 1.5, () => P.skinMid, 1);
    drawOpenHardcoverBook(g, bookHandX + dirM * 1.2, bookHandY + 1, P, 'side', isCast, dirM);
  } else {
    // Front South / SE view: Staff held comfortably on viewer's LEFT (hero's right), Open Book on viewer's RIGHT (hero's left)!
    const staffShoulderX = cx - shoulderHW + 1.0;
    const staffHandX = cx - shoulderHW - 2.6 - armSway * 0.4;
    const staffHandY = waistY - 0.5 + castLift;
    drawSolidCelestialStaff(g, staffHandX - 0.5, headCy - 6 + castLift, baseY - 2, -2.2, P, cfg.staffTop, isCast);
    pLineThick(g, staffShoulderX, shoulderY + 2.5, staffHandX, staffHandY, 1.9, () => P.robeHi, 3);
    pDisk(g, staffHandX, staffHandY, 1.6, 1.6, () => P.skinHi, 1);

    const bookShoulderX = cx + shoulderHW - 1.0;
    const bookHandX = cx + shoulderHW + 2.2 + armSway * 0.4;
    const bookHandY = waistY + 0.5 + (isCast ? -2.5 : 0);
    pLineThick(g, bookShoulderX, shoulderY + 2.5, bookHandX, bookHandY, 1.9, () => P.robeMid, 3);
    pDisk(g, bookHandX, bookHandY, 1.6, 1.6, () => P.skinMid, 1);
    drawOpenHardcoverBook(g, bookHandX + 1.2, bookHandY + 1.2, P, 'front', isCast);
  }
}

function drawGroundShadow(frame, cx, cy, rx, ry, alpha = 95) {
  const x0 = Math.max(0, Math.floor(cx - rx));
  const x1 = Math.min(frame.w - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry));
  const y1 = Math.min(frame.h - 1, Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y++) {
    const dy = (y - cy) / ry;
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      if (dx * dx + dy * dy > 1) continue;
      const i = y * frame.w + x;
      const d = frame.color[i];
      if (!d) continue;
      const k = 1 - alpha / 255;
      const r = ((d & 255) * k) | 0;
      const g = (((d >>> 8) & 255) * k) | 0;
      const b = (((d >>> 16) & 255) * k) | 0;
      frame.color[i] = (255 << 24) | (b << 16) | (g << 8) | r;
    }
  }
}

export function renderFormatCardSprite(frame, styleId, dir, animMode, clock) {
  const cx = Math.floor(frame.w * 0.5);
  const cy = frame.h - 8;
  if (styleId === 'legacy') {
    const yawMap = { S: Math.PI * 0.5, SE: Math.PI * 0.25, E: 0, W: Math.PI, N: -Math.PI * 0.5 };
    drawGroundShadow(frame, cx, cy + 1, 10, 4, 105);
    renderLegacyCleric(frame, cx, cy, yawMap[dir] ?? Math.PI * 0.5, animMode, clock);
    return;
  }
  const cfg = ORGANIC_STYLES[styleId] || ORGANIC_STYLES.hd_tactics;
  const gSize = styleId === 'snes_compact' ? 48 : 56;
  const g = createGrid(gSize, gSize);
  drawGroundShadow(frame, cx, cy + 1, Math.round(11 * cfg.widthScale), 4.2, 100);
  drawOrganicHumanBody(g, cfg, dir, animMode, clock);
  bakeWithOrganicOutline(g, frame, cx, cy, INK_ORGANIC);
}

function paintCardBg(w, h) {
  const buf = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let c = y < h - 16 ? hex('#151b2b') : hex('#1e2638');
      if (y >= h - 16 && ((x >> 3) + (y >> 3)) % 2 === 0) c = hex('#232d42');
      if (y === h - 16) c = hex('#2b3650');
      buf[y * w + x] = c >>> 0;
    }
  }
  return buf;
}

export function createCardsController(slots) {
  const CW = 64;
  const CH = 64;
  const bg = paintCardBg(CW, CH);
  const views = slots.map(({ styleId, canvas }) => {
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.imageSmoothingEnabled = false;
    return {
      styleId,
      ctx,
      img: ctx ? ctx.createImageData(CW, CH) : null,
      frame: createFrame(CW, CH, 0, 0),
    };
  });

  const state = {
    dir: 'S',
    animMode: 'idle',
    clock: 0,
  };

  function renderAll() {
    for (const v of views) {
      if (!v.ctx || !v.img) continue;
      clearFrame(v.frame);
      v.frame.color.set(bg);
      renderFormatCardSprite(v.frame, v.styleId, state.dir, state.animMode, state.clock);
      composite(v.frame, v.img.data, null, 1);
      v.ctx.putImageData(v.img, 0, 0);
    }
  }

  let raf = 0;
  let last = 0;
  return {
    start() {
      renderAll();
      if (raf) return;
      const tick = (ts) => {
        if (!raf) return;
        const dt = last ? clamp((ts - last) / 1000, 0.005, 0.05) : 1 / 60;
        last = ts;
        state.clock += dt;
        renderAll();
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    },
    setDir(d) {
      state.dir = d;
      renderAll();
    },
    setAnim(a) {
      state.animMode = a;
      renderAll();
    },
  };
}

// ---------------------------------------------------------------------------
// Real World Scale Stage (Actual Tiny Swords Grass/Road + Pine Tree!)
// ---------------------------------------------------------------------------
function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function makeSpriteCanvas(styleId, dir, animMode, clock) {
  const W = 64;
  const H = 64;
  const frame = createFrame(W, H, 0, 0);
  renderFormatCardSprite(frame, styleId, dir, animMode, clock);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const cctx = c.getContext('2d');
  const imgData = cctx.createImageData(W, H);
  composite(frame, imgData.data, null, 1);
  cctx.putImageData(imgData, 0, 0);
  return c;
}

export function createWorldScaleStage(canvas, onChange) {
  const W = 440;
  const H = 220;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.imageSmoothingEnabled = false;

  const state = {
    selectedStyle: 'hd_tactics',
    worldScale: 0.72,
    dir: 'S',
    animMode: 'walk',
    clock: 0,
    castTimer: 0,
    castFx: null,
    assets: { terrain: null, tree: null, pumpkin: null, bush: null },
  };

  Promise.all([
    loadImg('../assets/tiny-swords/tiny-swords-04.png'),
    loadImg('../assets/tiny-swords/tiny-swords-52.png'),
    loadImg('../assets/tiny-swords/tiny-swords-22.png'),
    loadImg('../assets/tiny-swords/tiny-swords-17.png'),
  ]).then(([terrain, tree, pumpkin, bush]) => {
    state.assets = { terrain, tree, pumpkin, bush };
  });

  // Offscreen pixelFX helper for cast preview (only when button clicked!)
  const fxCanvas = document.createElement('canvas');
  fxCanvas.width = 160;
  fxCanvas.height = 120;
  const fxCtx = fxCanvas.getContext('2d');
  const fxFrame = createFrame(160, 120, 0, 0);
  const fxImg = fxCtx.createImageData(160, 120);

  function triggerSpell(kind) {
    state.castTimer = 1.1;
    state.castFx = kind === 'arrow' ? createFx(holyArrowMod, { range: 130 }) : createFx(healAoeMod, { reach: 44 });
    onChange?.({ ...state });
  }

  function drawWorld() {
    if (!ctx) return;
    const { terrain, tree, pumpkin, bush } = state.assets;

    // 1. Grass & Yellow Dirt Road from real Tiny Swords tiles!
    if (terrain) {
      for (let ty = 0; ty < H; ty += 32) {
        for (let tx = 0; tx < W; tx += 32) {
          ctx.drawImage(terrain, 64, 64, 64, 64, tx, ty, 32, 32);
        }
      }
      // Vertical road path matching game screenshot (wider center path for clear comparison)
      for (let ty = 0; ty < H; ty += 32) {
        ctx.drawImage(terrain, 320, 64, 64, 64, 128, ty, 32, 32);
        ctx.drawImage(terrain, 384, 64, 64, 64, 160, ty, 32, 32);
        ctx.drawImage(terrain, 384, 64, 64, 64, 192, ty, 32, 32);
        ctx.drawImage(terrain, 384, 64, 64, 64, 224, ty, 32, 32);
        ctx.drawImage(terrain, 384, 64, 64, 64, 256, ty, 32, 32);
        ctx.drawImage(terrain, 448, 64, 64, 64, 288, ty, 32, 32);
      }
    } else {
      ctx.fillStyle = '#476838';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#a3894c';
      ctx.fillRect(128, 0, 192, H);
    }

    // 2. Real Pine Tree (scale 0.75x matching manifest.json -> ~144px frame!) & Bush & Pumpkin
    if (tree) {
      const fIdx = Math.floor(state.clock * 4) % 4;
      ctx.drawImage(tree, fIdx * 192, 0, 192, 192, 12, 16, 144, 144);
      ctx.drawImage(tree, ((fIdx + 2) % 4) * 192, 0, 192, 192, 316, 46, 144, 144);
    }
    if (pumpkin) ctx.drawImage(pumpkin, 0, 0, pumpkin.width, pumpkin.height, 304, 150, pumpkin.width * 0.5, pumpkin.height * 0.5);
    if (bush) ctx.drawImage(bush, 0, 0, bush.width, bush.height, 102, 168, bush.width * 0.5, bush.height * 0.5);

    const activeAnim = state.castTimer > 0 ? 'cast' : state.animMode;

    // 3. Left Character on road: CURRENT rig.js (24x38 slim/tall) at 1.0x world scale
    const legCanvas = makeSpriteCanvas('legacy', state.dir, activeAnim, state.clock);
    ctx.drawImage(legCanvas, 146, 144 - 56, 64, 64);

    // 4. Right Character on road: SELECTED ORGANIC FORMAT at user-adjustable scale!
    const orgCanvas = makeSpriteCanvas(state.selectedStyle, state.dir, activeAnim, state.clock);
    const sc = state.worldScale;
    const dw = Math.round(64 * sc);
    const dh = Math.round(64 * sc);
    const rx = Math.round(268 - dw * 0.5);
    const ry = Math.round(144 - Math.round(56 * sc));
    ctx.drawImage(orgCanvas, 0, 0, 64, 64, rx, ry, dw, dh);

    // Non-overlapping crisp dark plates below feet
    ctx.font = 'bold 9px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,12,20,0.82)';
    ctx.fillRect(140, 152, 76, 14);
    ctx.fillRect(230, 152, 76, 14);
    ctx.fillStyle = '#ff9c9c';
    ctx.fillText('ATUAL (24x38)', 178, 162);
    ctx.fillStyle = '#ffe07d';
    const pxH = Math.round(42 * sc);
    ctx.fillText(`NOVO (~${pxH}px)`, 268, 162);

    if (state.castFx) {
      clearFrame(fxFrame);
      fxFrame.ox = -36;
      fxFrame.oy = -72;
      state.castFx.draw(fxFrame);
      composite(fxFrame, fxImg.data, null, 1);
      fxCtx.putImageData(fxImg, 0, 0);
      ctx.drawImage(fxCanvas, 226, 72);
    }
  }

  let raf = 0;
  let last = 0;
  return {
    start() {
      drawWorld();
      if (raf) return;
      const tick = (ts) => {
        if (!raf) return;
        const dt = last ? clamp((ts - last) / 1000, 0.005, 0.05) : 1 / 60;
        last = ts;
        state.clock += dt;
        if (state.castTimer > 0) {
          state.castTimer -= dt;
          state.castFx?.update(dt);
          if (state.castTimer <= 0) state.castFx = null;
        }
        drawWorld();
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    },
    setStyle(id) {
      if (!ORGANIC_STYLES[id] || id === 'legacy') return;
      state.selectedStyle = id;
      state.worldScale = ORGANIC_STYLES[id].worldScale;
      onChange?.({ ...state });
    },
    setScale(sc) {
      state.worldScale = clamp(sc, 0.55, 1.15);
      onChange?.({ ...state });
    },
    setDir(d) {
      state.dir = d;
    },
    setAnim(a) {
      state.animMode = a;
    },
    triggerSpell,
  };
}

export function initPage() {
  if (window.location.protocol === 'file:') {
    document.getElementById('file-warning-banner')?.classList.remove('is-hidden');
  }

  const slots = ['legacy', 'hd_tactics', 'snes_compact', 'tiny_sturdy']
    .map((id) => ({ styleId: id, canvas: document.getElementById(`cv-card-${id}`) }))
    .filter((s) => Boolean(s.canvas));

  const cardsCtrl = createCardsController(slots);
  const scaleSlider = document.getElementById('world-scale-slider');
  const scaleLabel = document.getElementById('world-scale-val');
  const chosenLabel = document.getElementById('world-chosen-name');

  const worldCanvas = document.getElementById('world-scale-canvas');
  const worldCtrl = createWorldScaleStage(worldCanvas, (snap) => {
    const cfg = ORGANIC_STYLES[snap.selectedStyle];
    if (chosenLabel && cfg) chosenLabel.textContent = cfg.name;
    if (scaleSlider) scaleSlider.value = String(snap.worldScale.toFixed(2));
    if (scaleLabel) scaleLabel.textContent = `${snap.worldScale.toFixed(2)}× (~${Math.round(42 * snap.worldScale)} px altura)`;
    document.querySelectorAll('[data-pick-style]').forEach((b) => {
      const active = b.getAttribute('data-pick-style') === snap.selectedStyle;
      b.classList.toggle('is-active', active);
      b.closest('.format-card')?.classList.toggle('is-chosen', active);
    });
  });

  document.querySelectorAll('[data-dir]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = btn.getAttribute('data-dir');
      cardsCtrl.setDir(d);
      worldCtrl.setDir(d);
      document.querySelectorAll('[data-dir]').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  document.querySelectorAll('[data-anim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const a = btn.getAttribute('data-anim');
      cardsCtrl.setAnim(a);
      worldCtrl.setAnim(a);
      document.querySelectorAll('[data-anim]').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  document.querySelectorAll('[data-pick-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      worldCtrl.setStyle(btn.getAttribute('data-pick-style'));
    });
  });

  scaleSlider?.addEventListener('input', () => {
    worldCtrl.setScale(Number(scaleSlider.value));
  });

  document.getElementById('btn-cast-arrow')?.addEventListener('click', () => worldCtrl.triggerSpell('arrow'));
  document.getElementById('btn-cast-heal')?.addEventListener('click', () => worldCtrl.triggerSpell('heal'));

  cardsCtrl.start();
  worldCtrl.start();
}

if (typeof document !== 'undefined') {
  initPage();
}
