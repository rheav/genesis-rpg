import {
  createFrame,
  clearFrame,
  composite,
  SKINS,
  hex,
  mix,
  clamp,
} from '../../vendor/pixelfx/src/core/index.js';
import { ORGANIC_MODEL_META, ORGANIC_HERO_IDS } from '../data/visualModels.js';
import { CLASS_PRESETS } from '../data/organicClassPresets.js';
export { ORGANIC_MODEL_IDS, ORGANIC_MODEL_META, CLASS_MODEL_DESCRIPTIONS, ORGANIC_HERO_IDS } from '../data/visualModels.js';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const INK_ORGANIC = hex('#1d1522') >>> 0;

// Material IDs tracked in grid.mat for clean silhouette tinting & eye preservation:
// 0=empty, 1=skin, 2=hair, 3=cloth/armor, 4=cape/stole, 5=trim/helm, 6=weapon, 7=offhand, 8=boot, 9=eye
const MAT = {
  EMPTY: 0,
  SKIN: 1,
  HAIR: 2,
  ARMOR: 3,
  CAPE: 4,
  TRIM: 5,
  WEAPON: 6,
  OFFHAND: 7,
  BOOT: 8,
  EYE: 9,
};

const COMPACT_POOL = {
  cols: new Uint32Array(72 * 72),
  mats: new Uint8Array(72 * 72),
};

const GRID_POOL = new Map();
function getWorkGrid(w, h) {
  const key = (w << 8) | h;
  let g = GRID_POOL.get(key);
  if (!g) {
    g = { w, h, col: new Uint32Array(w * h), mat: new Uint8Array(w * h) };
    GRID_POOL.set(key, g);
  } else {
    g.col.fill(0);
    g.mat.fill(0);
  }
  return g;
}

function toUint32(v) {
  if (typeof v === 'number') return v >>> 0;
  if (typeof v === 'string') return hex(v) >>> 0;
  return 0;
}

function pSet(g, x, y, hexOrU32, mat = MAT.ARMOR) {
  if (!hexOrU32) return;
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 1 || iy < 1 || ix >= g.w - 1 || iy >= g.h - 1) return;
  const idx = iy * g.w + ix;
  g.col[idx] = (typeof hexOrU32 === 'string' ? hex(hexOrU32) : hexOrU32) >>> 0;
  g.mat[idx] = mat;
}

function pDisk(g, cx, cy, rx, ry, fnColor, mat = MAT.ARMOR) {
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

function pLineThick(g, x0, y0, x1, y1, r, fnColor, mat = MAT.WEAPON) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.4));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = x0 + (x1 - x0) * u;
    const y = y0 + (y1 - y0) * u;
    pDisk(g, x, y, r, r, (dx, dy) => fnColor(u, dx, dy), mat);
  }
}

function snapYaw24(rad) {
  const step = (Math.PI * 2) / 24;
  let a = Math.round(rad / step) * step;
  a = ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  if (a <= -Math.PI + 1e-6) a = Math.PI;
  return a;
}

function resolveDirection(opts) {
  if (typeof opts.dir === 'string') return opts.dir.toUpperCase();
  const rawYaw = opts.yaw ?? opts.pose?.yaw;
  if (typeof rawYaw === 'number' && Number.isFinite(rawYaw)) {
    // 8 equal 45° sectors (3 of the 24 snapped steps each); +angle points south (screen down)
    const idx = ((Math.round(snapYaw24(rawYaw) / (Math.PI / 4)) % 8) + 8) % 8;
    return ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][idx];
  }
  return (opts.face ?? opts.pose?.face ?? 1) < 0 ? 'W' : 'E';
}

function resolveAnimMode(opts) {
  if (opts.animMode) return opts.animMode;
  if (opts.defending) return 'guard';
  const p = opts.pose;
  if (!p) return 'idle';
  if ((p.fy ?? -15) < -27 || (p.by ?? -15) < -27) return 'cast';
  if (Math.abs(p.sa ?? 0) > 0.12 && (p.fx ?? 0) > 10) return 'attack';
  if (Math.abs((p.ffx ?? 0) - (p.fbx ?? 0)) > 6.5) return 'walk';
  return 'idle';
}

// ---- Cleric's Approved Open Hardcover Book & Solid Weapons ----

function drawOpenHardcoverBook(g, bx, by, P, spec, facingSide = 'front', isCast = false, sideSign = 1) {
  const cover = spec.bookCover || '#8a2335';
  const coverD = spec.bookCoverDark || '#52111d';
  const pageHi = spec.pageHi || '#fff9e6';
  const pageMid = spec.pageMid || '#e8d7b2';
  const pageEdge = spec.pageEdge || '#b89f74';
  const inkText = spec.inkText || '#5e462d';

  if (facingSide === 'side') {
    const f = sideSign;
    for (let px = -3; px <= 5; px += 0.5) {
      const slope = px * -0.35 * f;
      for (let py = 0; py <= 6.2; py += 0.5) {
        const x = bx + px;
        const y = by - py + slope;
        const isCover = py < 1.5 || px * f > 3.8;
        if (isCover) pSet(g, x, y, py < 1.2 ? coverD : cover, MAT.OFFHAND);
        else if (py < 2.6) pSet(g, x, y, pageEdge, MAT.OFFHAND);
        else pSet(g, x, y, py > 5.0 ? pageHi : pageMid, MAT.OFFHAND);
      }
    }
    pSet(g, bx + f * 4.5, by - 1.2, P.trimHi, MAT.TRIM);
    pSet(g, bx + f * 4.5, by - 6.0, P.trimHi, MAT.TRIM);
    pSet(g, bx - f * 1.5, by - 4.2, inkText, MAT.OFFHAND);
    pSet(g, bx + f * 0.5, by - 4.0, isCast ? P.gem : inkText, MAT.OFFHAND);
    pSet(g, bx, by + 1.5, cover, MAT.OFFHAND);
    return;
  }

  const halfW = 6.2;
  const bookH = 6.5;
  for (const side of [-1, 1]) {
    for (let px = 0; px <= halfW; px += 0.5) {
      const x = bx + side * px;
      const curve = Math.sin((px / halfW) * 1.1) * 1.6;
      for (let py = 0; py <= bookH; py += 0.5) {
        const y = by - curve - py;
        const isBottom = py < 1.2 || px > halfW - 1.1;
        const isGoldCorner = px > halfW - 1.3 && (py < 1.5 || py > bookH - 1.2);
        if (isGoldCorner) pSet(g, x, y, P.trimHi, MAT.TRIM);
        else if (isBottom) pSet(g, x, y, side > 0 ? coverD : cover, MAT.OFFHAND);
        else {
          const isPageEdge = py < 2.2;
          let col = isPageEdge ? pageEdge : py > bookH - 1.5 ? pageHi : pageMid;
          if (px < 0.9) col = inkText;
          pSet(g, x, y, col, MAT.OFFHAND);
        }
      }
    }
  }
  pSet(g, bx, by + 1, cover, MAT.OFFHAND);
  pSet(g, bx, by + 2, cover, MAT.OFFHAND);
  pSet(g, bx + 0.5, by + 3, coverD, MAT.OFFHAND);

  if (facingSide !== 'back') {
    pSet(g, bx - 3.5, by - 4.8, cover, MAT.OFFHAND);
    pSet(g, bx - 2.5, by - 4.8, P.trimMid, MAT.TRIM);
    for (let row = 0; row < 3; row++) {
      const ly = by - 2.8 - row * 1.2;
      pSet(g, bx - 4.2, ly, inkText, MAT.OFFHAND);
      pSet(g, bx - 3.0, ly, inkText, MAT.OFFHAND);
      pSet(g, bx - 2.0, ly, inkText, MAT.OFFHAND);
      pSet(g, bx + 1.8, ly, inkText, MAT.OFFHAND);
      pSet(g, bx + 2.8, ly, inkText, MAT.OFFHAND);
      pSet(g, bx + 3.8, ly, isCast ? P.gem : inkText, MAT.OFFHAND);
    }
  }
}

function drawSolidStaffFinial(g, sx, topY, botY, tiltDx, P, staffTop, isCast, isIceMage = false) {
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
    MAT.WEAPON
  );
  pDisk(g, tx, topY + 3.5, 1.8, 1.2, () => P.trimMid, MAT.TRIM);
  pSet(g, tx - 0.8, topY + 3.5, P.trimHi, MAT.TRIM);

  const fx = tx + tiltDx * 0.1;
  const fy = topY - 0.5;
  const gemCol = isIceMage ? '#6be8ff' : P.gem;
  if (staffTop === 'crescent') {
    pDisk(g, fx, fy, 4.1, 4.1, (dx, dy) => (dy > -0.25 && dx * dx + dy * dy > 0.32 ? P.trimMid : 0), MAT.WEAPON);
    pSet(g, fx - 3.2, fy - 1.8, P.trimHi, MAT.WEAPON);
    pSet(g, fx + 3.2, fy - 1.8, P.trimHi, MAT.WEAPON);
    pDisk(g, fx, fy - 1.2, 1.7, 1.7, (dx, dy) => (dx + dy < -0.5 ? '#ffffff' : gemCol), MAT.WEAPON);
  } else if (staffTop === 'lantern') {
    for (let y = fy - 4; y <= fy + 2; y++) {
      for (let x = fx - 3; x <= fx + 3; x++) {
        const edge = Math.abs(x - fx) >= 2.2 || y === fy - 4 || y === fy + 2;
        pSet(g, x, y, edge ? (y < fy ? P.trimHi : P.trimDark) : Math.abs(x - fx) < 1 ? P.trimHi : gemCol, MAT.WEAPON);
      }
    }
    pSet(g, fx, fy - 5, P.trimHi, MAT.WEAPON);
  } else if (staffTop === 'skull') {
    pDisk(g, fx, fy + 1, 2.7, 2.4, (dx, dy) => (dx < 0 && dy < 0 ? P.woodHi : P.woodMid), MAT.WEAPON);
    pSet(g, fx - 2.6, fy - 1.8, P.woodHi, MAT.WEAPON);
    pSet(g, fx + 2.6, fy - 1.8, P.woodHi, MAT.WEAPON);
    pDisk(g, fx, fy - 1.5, 1.8, 1.8, (dx, dy) => (dx + dy < -0.3 ? P.metalHi : P.gem), MAT.WEAPON);
  } else if (staffTop === 'crystal') {
    for (let dy = -5; dy <= 2; dy += 0.5) {
      const w = dy < -2 ? (dy + 5.5) * 0.7 : (2.6 - dy) * 0.55;
      for (let dx = -w; dx <= w; dx += 0.5) {
        pSet(g, fx + dx, fy + dy, dx < -0.2 ? '#ffffff' : isCast ? '#d8ffff' : gemCol, MAT.WEAPON);
      }
    }
  } else {
    pDisk(g, fx, fy, 4.0, 4.0, (dx, dy) => (Math.hypot(dx, dy) > 0.62 ? (dx + dy < 0 ? P.trimHi : P.trimMid) : 0), MAT.WEAPON);
    pSet(g, fx, fy - 5, P.trimHi, MAT.WEAPON);
    pSet(g, fx - 5, fy, P.trimHi, MAT.WEAPON);
    pSet(g, fx + 5, fy, P.trimMid, MAT.WEAPON);
    pDisk(g, fx, fy, 2.0, 2.0, (dx, dy) => (dx < -0.25 && dy < -0.25 ? '#ffffff' : isCast ? '#aef0ff' : gemCol), MAT.WEAPON);
  }
}

function drawSolidSword(g, hx, hy, dirVecX, dirVecY, len, width, P) {
  const l = Math.hypot(dirVecX, dirVecY) || 1;
  const ux = dirVecX / l;
  const uy = dirVecY / l;
  const px = -uy;
  const py = ux;
  pLineThick(g, hx - ux * 3, hy - uy * 3, hx + ux * 1.5, hy + uy * 1.5, 1.0, () => P.woodMid, MAT.WEAPON);
  pSet(g, hx - ux * 3.5, hy - uy * 3.5, P.trimHi, MAT.WEAPON);
  pLineThick(g, hx + ux * 2 - px * (width + 1.8), hy + uy * 2 - py * (width + 1.8), hx + ux * 2 + px * (width + 1.8), hy + uy * 2 + py * (width + 1.8), 1.0, () => P.trimMid, MAT.WEAPON);
  pLineThick(
    g,
    hx + ux * 3,
    hy + uy * 3,
    hx + ux * len,
    hy + uy * len,
    width,
    (u, dx, dy) => {
      if (u > 0.85 && Math.hypot(dx, dy) > 0.65) return 0;
      return dx * px + dy * py < 0 ? P.metalHi : u > 0.65 ? P.metalMid : P.metalDark;
    },
    MAT.WEAPON
  );
}

function drawSolidMaul(g, hx, hy, dirVecX, dirVecY, len, P) {
  const l = Math.hypot(dirVecX, dirVecY) || 1;
  const ux = dirVecX / l;
  const uy = dirVecY / l;
  const px = -uy;
  const py = ux;
  pLineThick(g, hx - ux * 8, hy - uy * 8, hx + ux * len, hy + uy * len, 1.15, () => P.woodMid, MAT.WEAPON);
  pDisk(g, hx - ux * 9, hy - uy * 9, 1.4, 1.4, () => P.trimHi, MAT.WEAPON);
  const mx = hx + ux * (len - 2);
  const my = hy + uy * (len - 2);
  pLineThick(
    g,
    mx - px * 5.2,
    my - py * 5.2,
    mx + px * 5.2,
    my + py * 5.2,
    2.8,
    (u, dx, dy) => (Math.abs(u - 0.5) < 0.16 ? P.trimMid : dx + dy < 0 ? P.metalHi : P.metalMid),
    MAT.WEAPON
  );
  pDisk(g, mx, my, 1.5, 1.5, () => P.gem, MAT.WEAPON);
}

function drawSolidScythe(g, hx, hy, tiltSign, swingAngle, P, wide = false) {
  const bx = hx - tiltSign * 3.5;
  const by = hy + 11;
  const tx = hx + tiltSign * (wide ? 4.5 : 3.0) + Math.sin(swingAngle) * 5;
  const ty = hy - 14 + Math.abs(swingAngle) * 3;
  pLineThick(g, bx, by, tx, ty, 1.1, (u) => (Math.floor(u * 10) % 2 === 0 ? P.woodHi : P.woodMid), MAT.WEAPON);
  pDisk(g, tx, ty, 1.7, 1.5, () => P.woodHi, MAT.WEAPON);
  // Wide curved ghost-steel scythe crescent curving opposite to face/behind grip
  const curveDir = -tiltSign;
  for (let s = 0; s <= 12; s += 0.45) {
    const u = s / 12;
    const rx = tx + curveDir * s * (wide ? 1.1 : 0.95);
    const ry = ty - Math.sin(u * Math.PI * 0.75) * 3.0 + u * u * 7.2;
    const thickness = Math.max(0.75, (1 - u * 0.72) * (wide ? 2.4 : 2.0));
    pDisk(
      g,
      rx,
      ry,
      thickness,
      thickness,
      (dx, dy) => (dy > 0.25 ? P.metalHi : u > 0.6 ? P.metalMid : P.metalDark),
      MAT.WEAPON
    );
  }
}

function drawSolidKiteShield(g, cx, cy, faceSign, isSide, P, isPaladin = false) {
  const hwMax = isSide ? 2.6 : 4.2;
  for (let dy = -5; dy <= 6; dy += 0.5) {
    const u = (dy + 5) / 11;
    const hw = dy < -1 ? hwMax : Math.max(0.5, hwMax * (1 - (u - 0.35) * 1.15));
    for (let dx = -hw; dx <= hw; dx += 0.5) {
      const edge = Math.abs(dx) > hw - 1.1 || dy < -4.2 || dy > 5.0;
      let col;
      if (edge) col = dx * faceSign >= 0 ? P.trimHi : P.trimMid;
      else if (Math.abs(dx) < 0.9 || Math.abs(dy + 0.5) < 0.9) col = isPaladin ? P.trimHi : P.trimMid;
      else col = isPaladin ? (dx < 0 ? P.armorHi : P.armorMid) : (dx < 0 ? P.capeHi : P.capeDark);
      pSet(g, cx + dx, cy + dy, col, MAT.OFFHAND);
    }
  }
}

function drawSolidBow(g, bx, by, dir, P, isCast = false, isHolyCast = false) {
  const isBack = dir === 'N' || dir === 'NE' || dir === 'NW';
  const isLeft = dir === 'W' || dir === 'SW' || dir === 'NW';
  const sign = isLeft ? -1 : 1;
  const span = 8.2;
  const woodH = isHolyCast ? '#fff099' : P.woodHi;
  const woodM = isHolyCast ? '#e6b23a' : P.woodMid;
  const strCol = isHolyCast ? '#aef0ff' : '#ede4cc';

  if (dir === 'S' || dir === 'N') {
    const leanSign = dir === 'S' ? 1 : -1;
    for (let s = -span; s <= span; s += 0.45) {
      const u = Math.abs(s) / span;
      const curve = (1 - u * u) * 4.2;
      pDisk(g, bx + leanSign * (curve - 0.6) + s * 0.16, by + s * 0.95, 1.0, 1.0, () => (u > 0.7 ? woodH : woodM), MAT.WEAPON);
    }
    const drawX = bx - leanSign * (isCast ? 2.6 : 0.4);
    pLineThick(g, bx - leanSign * 0.6 - span * 0.16, by - span * 0.95, drawX, by, 0.55, () => strCol, MAT.WEAPON);
    pLineThick(g, drawX, by, bx - leanSign * 0.6 + span * 0.16, by + span * 0.95, 0.55, () => strCol, MAT.WEAPON);
    if (isCast || isHolyCast) {
      pLineThick(g, drawX, by, bx + leanSign * 7.2, by + (dir === 'S' ? 1.5 : -1.5), 0.75, () => (isHolyCast ? '#ffffff' : P.metalHi), MAT.WEAPON);
    }
    return;
  }

  for (let s = -span; s <= span; s += 0.45) {
    const u = Math.abs(s) / span;
    const curve = (1 - u * u) * 4.6;
    pDisk(g, bx + sign * curve, by + s, 1.0, 1.0, () => (u > 0.7 ? woodH : woodM), MAT.WEAPON);
  }
  pLineThick(g, bx, by - span + 0.5, bx - (isCast ? sign * 2.5 : 0), by, 0.55, () => strCol, MAT.WEAPON);
  pLineThick(g, bx - (isCast ? sign * 2.5 : 0), by, bx, by + span - 0.5, 0.55, () => strCol, MAT.WEAPON);
  if ((isCast || isHolyCast) && !isBack) {
    pLineThick(g, bx - sign * 2.5, by, bx + sign * 8, by, 0.75, () => (isHolyCast ? '#ffffff' : P.metalHi), MAT.WEAPON);
  }
}

function drawFetishSkull(g, fx, fy, P, clock) {
  const bob = Math.sin(clock * 4) * 1.2;
  const cx = fx;
  const cy = fy - 2 + bob;
  pDisk(g, cx, cy, 2.8, 2.6, (dx, dy) => (dx < 0 && dy < 0 ? P.woodHi : P.woodMid), MAT.OFFHAND);
  pSet(g, cx - 1, cy, '#150b21', MAT.OFFHAND);
  pSet(g, cx + 1, cy, '#150b21', MAT.OFFHAND);
  pSet(g, cx - 1, cy - 0.3, P.gem, MAT.EYE);
  pSet(g, cx + 1, cy - 0.3, P.gem, MAT.EYE);
  pSet(g, cx, cy + 2.2, P.woodDark, MAT.OFFHAND);
}

// ---- Headgear & Hair Layer ----

function drawHeadgearAndHair(g, cx, headCy, headRX, headRY, profileX, isBack, isSide, sideSign, P, spec, modelCfg) {
  const gear = spec.headgear;
  const isFullHelmet = gear === 'greathelm_visor' || gear === 'winged_greathelm';

  // Back hair layer behind head (when not wearing closed greathelm)
  if (!isFullHelmet) {
    pDisk(
      g,
      cx - profileX * 0.8,
      headCy + 0.5,
      headRX + 1.2,
      headRY + 0.8,
      (dx, dy) => (dy > 0.2 ? P.hairDark : dx + dy < 0 ? P.hairHi : P.hairMid),
      MAT.HAIR
    );
  }

  // Tapered organic human face
  if (!isBack && !isFullHelmet) {
    pDisk(
      g,
      cx + profileX * 0.9,
      headCy + 0.8,
      isSide ? headRX * 0.86 : headRX * 0.92,
      headRY * 0.88,
      (dx, dy) => {
        if (dy > 0.55 && Math.abs(dx) > 0.65) return 0;
        if (dy > 0.62) return P.skinShade;
        return dx - profileX * 0.15 < -0.15 && dy < 0.2 ? P.skinHi : P.skinMid;
      },
      MAT.SKIN
    );
    if (!isSide) {
      pSet(g, cx - headRX * 0.9, headCy + 1, P.skinShade, MAT.SKIN);
      pSet(g, cx + headRX * 0.9, headCy + 1, P.skinShade, MAT.SKIN);
    } else {
      pSet(g, cx - sideSign * 1.8, headCy + 1.2, P.skinShade, MAT.SKIN);
      pSet(g, cx + sideSign * (headRX * 0.88 + 0.6), headCy + 1.0, P.skinMid, MAT.SKIN);
    }

    // Crisp expressive eyes, brows, nose & mouth
    const eyeY = Math.round(headCy + 0.6);
    if (isSide) {
      const ex = cx + sideSign * 3.1;
      pSet(g, ex, eyeY - 1.5, P.hairDark, MAT.HAIR);
      pSet(g, ex - sideSign * 0.8, eyeY, P.eyeWhite, MAT.EYE);
      pSet(g, ex, eyeY, P.eyeIris, MAT.EYE);
      pSet(g, ex, eyeY + 0.6, P.eyeIris, MAT.EYE);
      pSet(g, ex, eyeY + 1.6, P.lipShade, MAT.SKIN);
    } else {
      const lookOff = profileX * 1.1;
      for (const side of [-1, 1]) {
        const ex = cx + side * 2.1 + lookOff;
        pSet(g, ex - 0.3, eyeY - 1.6, P.hairDark, MAT.HAIR);
        pSet(g, ex + 0.4, eyeY - 1.6, P.hairDark, MAT.HAIR);
        pSet(g, ex - side * 0.5, eyeY, P.eyeWhite, MAT.EYE);
        pSet(g, ex + side * 0.2, eyeY, P.eyeIris, MAT.EYE);
        pSet(g, ex + side * 0.2, eyeY + 0.6, P.eyeIris, MAT.EYE);
        pSet(g, ex, eyeY + 1.3, P.skinShade, MAT.SKIN);
      }
      pSet(g, cx + lookOff * 0.8, eyeY + 1.7, P.skinShade, MAT.SKIN);
      pSet(g, cx + lookOff * 0.7, eyeY + 3.0, P.lipShade, MAT.SKIN);
    }
  }

  // Beard variants (Wizard / Scholar / Executioner)
  if (!isBack && (gear === 'wizard_hat_beard' || gear === 'scholar_cap_beard' || gear === 'executioner_hood_beard')) {
    const bLen = gear === 'wizard_hat_beard' ? 7 : 5.5;
    for (let dy = 0; dy <= bLen; dy += 0.5) {
      const hw = (gear === 'scholar_cap_beard' ? 4.4 : 3.6) * (1 - (dy / (bLen + 2)) * 0.7);
      for (let dx = -hw; dx <= hw; dx += 0.5) {
        pSet(g, cx + profileX * 1.0 + dx, headCy + 3.2 + dy, dx < -0.5 ? P.hairHi : dy > bLen - 1.5 ? P.hairDark : P.hairMid, MAT.HAIR);
      }
    }
  }

  // Hair crown + bangs (except full helmet & closed hoods)
  if (!isFullHelmet && gear !== 'shadow_cowl_hat' && gear !== 'horned_skull_cowl' && gear !== 'scout_hood') {
    pDisk(
      g,
      cx - profileX * 0.5,
      headCy - 2.4,
      headRX + 1.1,
      headRY * 0.65,
      (dx, dy) => {
        if (dy > 0.35 && Math.abs(dx) < 0.35) return 0;
        return dy < -0.2 ? P.hairHi : dx > 0.35 ? P.hairDark : P.hairMid;
      },
      MAT.HAIR
    );
    if (!isBack) {
      pSet(g, cx - 3.6 + profileX * 0.5, headCy - 0.6, P.hairMid, MAT.HAIR);
      pSet(g, cx + 3.6 + profileX * 0.5, headCy - 0.6, P.hairDark, MAT.HAIR);
      pSet(g, cx + 0.8 + profileX * 0.6, headCy - 2.0, P.hairHi, MAT.HAIR);
    }
  }

  // Headgear specializations
  if (gear === 'hair_headband' || gear === 'circlet_hair' || gear === 'hunter_headband') {
    for (let dx = -headRX; dx <= headRX; dx += 0.5) {
      pSet(g, cx + dx, headCy - 2.3, Math.abs(dx) < 1.2 ? P.trimHi : P.trimMid, MAT.TRIM);
    }
    if (gear === 'circlet_hair') {
      pSet(g, cx + profileX * 1.1, headCy - 2.6, P.gem, MAT.TRIM);
    }
  } else if (gear === 'barbute_plume' || gear === 'open_helm_crown') {
    // Open-face armored helm framing human cheeks & eyes + top crest/plume!
    pDisk(
      g,
      cx - profileX * 0.3,
      headCy - 1.8,
      headRX + 1.2,
      headRY * 0.72,
      (dx, dy) => (dy > 0.42 && !isBack && Math.abs(dx - profileX * 0.2) < 0.55 ? 0 : dy < -0.1 ? P.armorHi : P.armorMid),
      MAT.TRIM
    );
    if (!isBack) {
      for (const s of [-1, 1]) {
        pLineThick(g, cx + s * (headRX * 0.75) + profileX * 0.3, headCy - 1, cx + s * (headRX * 0.55) + profileX * 0.4, headCy + 4.2, 1.1, () => P.armorMid, MAT.TRIM);
      }
    }
    const trimCol = gear === 'open_helm_crown' ? P.trimHi : P.capeHi;
    pLineThick(g, cx - profileX * 0.4, headCy - headRY - 2.2, cx - sideSign * 4.5, headCy - 1.2, 1.4, (u) => (u < 0.4 ? trimCol : P.capeMid), MAT.TRIM);
  } else if (gear === 'winged_diadem') {
    for (let dx = -headRX; dx <= headRX; dx += 0.5) {
      pSet(g, cx + dx, headCy - 2.4, Math.abs(dx) < 1.4 ? P.gem : P.trimHi, MAT.TRIM);
    }
    for (const s of [-1, 1]) {
      pLineThick(g, cx + s * headRX, headCy - 2, cx + s * (headRX + 3.2), headCy - 4.8, 1.0, () => P.trimHi, MAT.TRIM);
    }
  } else if (gear === 'greathelm_visor' || gear === 'winged_greathelm') {
    pDisk(
      g,
      cx,
      headCy - 0.2,
      headRX + 1.2,
      headRY + 0.6,
      (dx, dy) => (dx < -0.2 ? P.armorHi : dy > 0.5 ? P.armorDark : P.armorMid),
      MAT.TRIM
    );
    for (let dx = -headRX; dx <= headRX; dx += 0.5) {
      pSet(g, cx + dx, headCy - 2.0, P.trimMid, MAT.TRIM);
    }
    if (!isBack) {
      const vx = cx + profileX * 1.4;
      for (let dx = -3; dx <= 3; dx += 0.5) pSet(g, vx + dx, headCy + 0.2, '#15101a', MAT.EYE);
      for (let dy = 0.2; dy <= 3.6; dy += 0.5) pSet(g, vx, headCy + dy, '#15101a', MAT.EYE);
    }
    if (gear === 'winged_greathelm') {
      for (const s of [-1, 1]) {
        pLineThick(g, cx + s * headRX, headCy - 1.5, cx + s * (headRX + 3.5), headCy - 5.2, 1.1, () => P.trimHi, MAT.TRIM);
      }
    } else {
      pLineThick(g, cx, headCy - headRY - 2.4, cx - sideSign * 4, headCy - 1.5, 1.5, () => P.trimHi, MAT.TRIM);
    }
  } else if (gear === 'wizard_hat_beard' || gear === 'shadow_cowl_hat') {
    // Classic wide-brim pointed wizard hat (with solid fabric brim + curving peak)
    const brimW = headRX + 4.4;
    pDisk(g, cx, headCy - 2.2, brimW, 2.2, (dx, dy) => (dy > 0.2 ? P.armorDark : P.armorMid), MAT.TRIM);
    for (let row = 0; row <= 7.5; row += 0.5) {
      const w = Math.max(0.8, (headRX + 0.4) * (1 - row / 8.2));
      const tilt = -sideSign * (row > 2 ? (row - 2) * 0.65 : 0);
      for (let dx = -w; dx <= w; dx += 0.5) {
        pSet(g, cx + tilt + dx, headCy - 3.0 - row, row < 1.2 ? P.trimMid : dx < 0 ? P.armorHi : P.armorDark, MAT.TRIM);
      }
    }
    if (gear === 'shadow_cowl_hat' && !isBack) {
      for (const s of [-1, 1]) {
        pDisk(g, cx + s * 2.1 + profileX, headCy + 0.8, 1.0, 1.0, () => P.eyeIris, MAT.EYE);
      }
    }
  } else if (gear === 'scholar_cap_beard') {
    pDisk(g, cx, headCy - 3.0, headRX + 2.5, 3.2, (dx, dy) => (dy > 0.35 ? P.trimMid : dx < 0 ? P.armorHi : P.armorDark), MAT.TRIM);
  } else if (gear === 'scout_hood' || gear === 'necro_high_cowl' || gear === 'horned_skull_cowl' || gear === 'executioner_hood_beard') {
    const colHi = gear === 'scout_hood' ? P.armorHi : P.armorHi;
    const colMid = P.armorMid;
    const colDark = P.armorDark;
    pDisk(
      g,
      cx - profileX * 0.4,
      headCy - 0.6,
      headRX + 1.8,
      headRY + 1.0,
      (dx, dy) => {
        if (!isBack && dy > -0.25 && dy < 0.72 && Math.abs(dx - profileX * 0.2) < (isSide ? 0.6 : 0.65)) return 0;
        return dy < -0.2 ? colHi : dx > 0.2 ? colDark : colMid;
      },
      MAT.TRIM
    );
    // Pointed hood crest trailing backward
    pLineThick(g, cx - profileX * 0.4, headCy - headRY, cx - sideSign * (headRX + 3.2), headCy - 1.5, 1.6, () => colDark, MAT.TRIM);
    if (gear === 'horned_skull_cowl' || gear === 'necro_high_cowl') {
      for (const s of [-1, 1]) {
        pLineThick(g, cx + s * (headRX * 0.7), headCy - 3, cx + s * (headRX + 2.4), headCy - headRY - 2.6, 1.0, (u) => (u > 0.6 ? P.trimHi : P.trimMid), MAT.TRIM);
      }
    }
    if (gear === 'horned_skull_cowl' && !isBack) {
      // Glowing emerald eyes inside deep skull shadow
      for (const s of [-1, 1]) {
        pDisk(g, cx + s * 2.0 + profileX * 0.9, headCy + 0.5, 1.1, 0.9, () => P.eyeIris, MAT.EYE);
      }
    }
  } else if (gear === 'feathered_beret') {
    pDisk(g, cx - sideSign * 0.8, headCy - 3.4, headRX + 2.4, 2.5, (dx, dy) => (dy < 0 ? P.capeHi : P.capeDark), MAT.TRIM);
    pLineThick(g, cx + sideSign * 2.5, headCy - 4.2, cx - sideSign * 4.5, headCy - 7.5, 0.95, () => P.trimHi, MAT.TRIM);
  }
  void modelCfg;
}

// ---- Main Organic Layered Builder ----

function drawOrganicHeroToGrid(g, heroId, modelId, dir, animMode, weaponStance, clock) {
  const modelCfg = ORGANIC_MODEL_META[modelId] || ORGANIC_MODEL_META.hd_tactics;
  const classPreset = CLASS_PRESETS[heroId] || CLASS_PRESETS.knight;
  const spec = classPreset[modelId] || classPreset.hd_tactics;
  const P = spec.pal;
  const stance = weaponStance || classPreset.defaultStance;
  const isIceMage = heroId === 'mage' && stance === 'ice';

  const cx = Math.floor(g.w * 0.5);
  const baseY = g.h - 6;

  const isWalk = animMode === 'walk';
  const isCast = animMode === 'cast';
  const isAtk = animMode === 'attack';
  const isGuard = animMode === 'guard';
  const walkPh = isWalk ? Math.sin(clock * 7.8) : 0;
  const walkAbs = isWalk ? Math.abs(walkPh) : 0;
  // idle breathing: the upper body rises and falls 1 px, legs and hips stay planted
  const breath = animMode === 'idle' ? Math.round(Math.sin(clock * 2.6) * 1.4) : 0;
  const bobY = isWalk ? -Math.round(walkAbs * 1.25) : isGuard ? 2 : 0;

  const legLen = modelCfg.legRows;
  const torsoLen = modelCfg.torsoRows;
  const hipY = baseY - legLen + bobY;
  const waistY = hipY - 2 + breath;
  const shoulderY = waistY - torsoLen + 2;
  const headCy = shoulderY - Math.round(7.2 * modelCfg.headScale);

  const wScale = modelCfg.widthScale;
  const hScale = modelCfg.headScale;
  const shoulderHW = 8.4 * wScale;
  const waistHW = 5.6 * wScale;
  const hipHW = 7.4 * wScale;

  const isBack = dir === 'N' || dir === 'NE' || dir === 'NW';
  const isLeft = dir === 'W' || dir === 'SW' || dir === 'NW';
  const isSide = dir === 'E' || dir === 'W';
  const sideSign = isLeft ? -1 : 1;
  const profileX = isSide ? sideSign * 1.4 : dir === 'SE' || dir === 'NE' ? 0.9 : dir === 'SW' || dir === 'NW' ? -0.9 : 0;
  const stridePx = isWalk ? walkPh * 3.1 : 0;

  // 1. Legs & Leather Boots
  const legSpread = isSide ? 1.4 : 3.4 * wScale;
  const legLx = cx - legSpread + (isSide ? -stridePx : stridePx * 0.35);
  const legRx = cx + legSpread + (isSide ? stridePx : -stridePx * 0.35);
  const liftL = isWalk ? Math.max(0, -walkPh) * 1.8 : 0;
  const liftR = isWalk ? Math.max(0, walkPh) * 1.8 : 0;

  const drawLeg = (lx, lift, isBackLeg) => {
    const footY = baseY - lift;
    pLineThick(g, lx, hipY, lx, footY - 3, 2.2, () => P.trouser, MAT.BOOT);
    const toeDir = isSide ? sideSign * 2.2 : lx < cx ? -0.9 : 0.9;
    pDisk(g, lx + toeDir * 0.6, footY - 1.3, 2.8, 2.0, (dx, dy) => (isBackLeg || dy > 0.25 ? P.bootDark : P.bootHi), MAT.BOOT);
    pLineThick(g, lx - 1.6, footY - 3.6, lx + 1.6, footY - 3.6, 0.85, () => P.bootHi, MAT.BOOT);
  };
  if (isSide && stridePx > 0) {
    drawLeg(legLx, liftL, true);
    drawLeg(legRx, liftR, false);
  } else {
    drawLeg(legRx, liftR, false);
    drawLeg(legLx, liftL, true);
  }

  // 2. Back Cape / Cloak peeking from behind on non-back views
  if (!isBack) {
    const cloakEnd = hipY + (spec.cloakStyle === 'scarf_flow' ? 2 : 7);
    for (let y = shoulderY + 1; y <= cloakEnd; y++) {
      const u = (y - shoulderY) / Math.max(1, cloakEnd - shoulderY);
      const backShift = isSide ? -sideSign * (2.5 + u * 3.8) : 0;
      const cw = (isSide ? 4.2 : shoulderHW + 0.9) + u * 2.1;
      const sway = isWalk ? Math.sin(clock * 7.5 - u * 1.6) * 1.2 : Math.sin(clock * 1.8 - u) * 0.35;
      for (let dx = -cw; dx <= cw; dx += 0.5) {
        if (!isSide && Math.abs(dx) < shoulderHW * 0.72) continue;
        if (spec.cloakStyle === 'tattered_shroud' && y > cloakEnd - 2 && (Math.round(dx) & 1) === 1) continue;
        pSet(g, cx + backShift + dx + sway, y, dx < 0 ? P.capeMid : P.capeDark, MAT.CAPE);
      }
    }
  }

  // 3. Torso Armor / Vestments + Inverted-V Skirt / Tunic Hem
  const skirtBot = hipY + Math.round(legLen * classPreset.skirtRatio);
  const armorHi = isIceMage ? '#285e8c' : P.armorHi;
  const armorMid = isIceMage ? '#1b4166' : P.armorMid;
  const armorDark = isIceMage ? '#102640' : P.armorDark;

  for (let y = shoulderY; y <= skirtBot; y++) {
    const isSkirt = y > waistY;
    let hw;
    if (!isSkirt) {
      const u = (y - shoulderY) / Math.max(1, waistY - shoulderY);
      hw = shoulderHW * (1 - u * 0.28) + waistHW * (u * 0.28);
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
      if (spec.cloakStyle === 'tattered_shroud' && y >= skirtBot - 1 && (Math.round(dx) & 1) === 1) continue;
      let c = dx < -hw * 0.22 ? armorHi : dx > hw * 0.35 ? armorDark : armorMid;
      if (isSkirt && Math.abs(Math.sin(dx * 1.35)) > 0.85 && y < skirtBot - 2) c = armorDark;
      if (y >= skirtBot - 1.5) c = P.trimMid;
      pSet(g, cx + dx + sway, y, c, MAT.ARMOR);
    }
  }

  // Class Mantle, Tabard, Cleric Stole, or North Back-Cape Overlay
  if (isBack) {
    const backLen = spec.cloakStyle === 'full_mantle' || spec.cloakStyle === 'tattered_shroud' || spec.cloakStyle === 'back_heavy' ? skirtBot - 1 : waistY + 5;
    for (let y = shoulderY; y <= backLen; y++) {
      const u = (y - shoulderY) / Math.max(1, backLen - shoulderY);
      const cw = shoulderHW * (1 - u * 0.12) + u * 1.2;
      for (let dx = -cw; dx <= cw; dx += 0.5) {
        if (spec.cloakStyle === 'tattered_shroud' && y > backLen - 2 && (Math.round(dx) & 1) === 1) continue;
        const isEdge = y >= backLen - 1.2 || Math.abs(dx) > cw - 1.2;
        pSet(g, cx + dx, y, isEdge ? P.trimMid : dx < 0 ? P.capeHi : P.capeMid, MAT.CAPE);
      }
    }
  } else {
    if (spec.hasTabard === 'cleric_stole') {
      for (let y = shoulderY; y <= waistY + 5; y++) {
        const u = (y - shoulderY) / Math.max(1, waistY + 5 - shoulderY);
        if (y <= shoulderY + 5) {
          const shawW = (isSide ? 5.8 : shoulderHW + 0.2) * (1 - u * 0.45);
          for (let dx = -shawW; dx <= shawW; dx += 0.5) {
            if (!isSide && Math.abs(dx) < Math.max(0, 2.2 - (y - shoulderY) * 0.3)) continue;
            pSet(g, cx + dx, y, dx < 0 ? P.capeHi : P.capeMid, MAT.CAPE);
          }
        }
        if (!isSide && y > shoulderY + 3) {
          for (const sSide of [-2.4, 2.4]) {
            pSet(g, cx + sSide, y, y > waistY + 3.5 ? P.trimHi : P.capeMid, MAT.CAPE);
            pSet(g, cx + sSide + 0.6, y, y > waistY + 3.5 ? P.trimMid : P.capeDark, MAT.CAPE);
          }
        }
      }
      if (!isSide) pDisk(g, cx, shoulderY + 4, 1.6, 1.3, () => P.trimHi, MAT.TRIM);
    } else if (spec.hasTabard === 'white_cross' || spec.hasTabard === 'azure_cross' || spec.hasTabard === 'crimson_cross') {
      const tabBg = spec.hasTabard === 'crimson_cross' ? P.capeMid : P.metalHi;
      const tabDark = spec.hasTabard === 'crimson_cross' ? P.capeDark : P.armorMid;
      for (let y = shoulderY + 1; y <= skirtBot; y++) {
        const hw = isSide ? 1.8 : 2.8;
        for (let dx = -hw; dx <= hw; dx += 0.5) {
          pSet(g, cx + profileX * 0.8 + dx, y, dx > 0.8 ? tabDark : tabBg, MAT.CAPE);
        }
      }
      const crX = cx + profileX * 0.8;
      const crY = shoulderY + 4;
      for (let dy = -2; dy <= 2; dy += 0.5) pSet(g, crX, crY + dy, P.trimHi, MAT.TRIM);
      for (let dx = -2; dx <= 2; dx += 0.5) pSet(g, crX + dx, crY - 0.5, P.trimHi, MAT.TRIM);
    } else if (spec.hasTabard === 'leather_strap') {
      pLineThick(g, cx - shoulderHW * 0.5, shoulderY + 1, cx + waistHW * 0.6, waistY, 0.9, () => P.trimHi, MAT.TRIM);
    } else if (spec.hasTabard === 'bone_ribcage') {
      for (let ry = shoulderY + 2; ry <= shoulderY + 6; ry += 2) {
        pLineThick(g, cx - 3.5, ry, cx + 3.5, ry + 0.5, 0.65, () => P.trimHi, MAT.TRIM);
      }
    }
  }

  // Ranger back quiver on non-front views (N, E, W, SE, SW)
  if (heroId === 'ranger' && dir !== 'S') {
    const qx = cx - sideSign * (isBack ? 2.5 : 5.2);
    const qy = shoulderY + 1;
    pLineThick(g, qx, qy, qx + sideSign * 3.5, qy + 7, 1.5, () => P.trimMid, MAT.CAPE);
    pSet(g, qx - sideSign * 1.0, qy - 1.5, P.capeHi, MAT.CAPE);
    pSet(g, qx - sideSign * 0.2, qy - 2.0, P.trimHi, MAT.TRIM);
  }

  // Sculpted Waist Belt & Clasp
  for (let dx = -waistHW; dx <= waistHW; dx += 0.5) {
    const isCenter = !isBack && Math.abs(dx) <= 1.4;
    pSet(g, cx + dx, waistY, isCenter ? P.trimHi : P.bootDark, MAT.TRIM);
    pSet(g, cx + dx, waistY + 1, isCenter ? P.trimMid : P.bootHi, MAT.TRIM);
  }
  if (spec.beltStyle === 'skull_clasp' && !isBack) {
    pDisk(g, cx + profileX * 0.6, waistY, 1.8, 1.5, () => P.trimHi, MAT.TRIM);
    pSet(g, cx + profileX * 0.6, waistY + 0.5, P.gem, MAT.EYE);
  }

  // Cleric Rolled Hood Behind Shoulders (Model 2)
  if (spec.hoodOnShoulder) {
    pDisk(g, cx - (isSide ? sideSign * 2.5 : 0), shoulderY + 1.2, 5.4, 2.2, (dx, dy) => (dy < 0 ? P.capeHi : P.capeDark), MAT.CAPE);
  }

  // Shoulder Pauldrons (Knight, Paladin, Necromancer Bone Ribs)
  if (spec.shoulderPlate) {
    for (const s of [-1, 1]) {
      const sxP = cx + s * (isSide ? 1.8 : shoulderHW - 0.8);
      if (spec.shoulderPlate === 'bone_ribs') {
        pDisk(g, sxP, shoulderY + 1.2, 2.8, 2.0, (dx, dy) => (dy < 0 ? P.trimHi : P.trimMid), MAT.TRIM);
        pLineThick(g, sxP + s * 1.2, shoulderY + 0.5, sxP + s * 3.0, shoulderY - 2.5, 0.85, () => P.trimHi, MAT.TRIM);
      } else {
        pDisk(g, sxP, shoulderY + 1.4, 3.2, 2.4, (dx, dy) => (dy < -0.2 ? P.armorHi : dy > 0.4 ? P.armorDark : P.armorMid), MAT.TRIM);
        pSet(g, sxP, shoulderY - 0.8, P.trimHi, MAT.TRIM);
      }
    }
  }

  // 4. Neck, Human Face, Hair & Class Headgear
  const neckW = 2.4 * hScale;
  for (let y = shoulderY - 3; y <= shoulderY + 1; y++) {
    for (let dx = -neckW; dx <= neckW; dx += 0.5) {
      pSet(g, cx + dx, y, y === shoulderY - 2 ? P.skinShade : P.skinMid, MAT.SKIN);
    }
  }
  drawHeadgearAndHair(g, cx, headCy, 5.4 * hScale, 5.8 * hScale, profileX, isBack, isSide, sideSign, P, spec, modelCfg);

  // 5. Arms & Tangible Stance-Aware Equipment (NO glowing floating noise!)
  const armSway = isWalk ? walkPh * 1.5 : 0;
  const swingPh = isAtk ? Math.sin((clock * 12) % Math.PI) : 0;
  const atkRot = isAtk ? (0.8 - swingPh * 1.8) : 0;
  const castLift = isCast ? -4.5 : 0;
  const sleeveHi = P.armorHi;
  const sleeveMid = P.armorMid;

  const drawMainHandAndOffhand = (hxR, hyR, hxL, hyL) => {
    // Back order vs front order by direction!
    if (heroId === 'cleric') {
      // Cleric ALWAYS carries solid staff + open book, ONLY conjuring light bow during cast/attack!
      const conjuringBow = stance === 'holy_bow' && (isCast || isAtk);
      const staffBaseX = conjuringBow
        ? hxR - (isSide ? sideSign * 2.5 : 2.2)
        : hxR + (isSide ? sideSign * 1.2 : -0.5);
      const staffTopY = conjuringBow ? headCy - 4 : headCy - 6 + castLift;
      const staffTilt = conjuringBow
        ? (isSide ? -sideSign * 4.0 : -4.2)
        : (isSide ? sideSign * 2.2 : isBack ? 1.5 : -2.2);
      drawSolidStaffFinial(g, staffBaseX, staffTopY, baseY - 2, staffTilt, P, spec.staffTop || 'sun', isCast);
      if (conjuringBow) {
        drawSolidBow(g, hxL + (isSide ? sideSign * 2 : 1.5), hyL - 1, dir, P, isCast, true);
      } else {
        drawOpenHardcoverBook(g, hxL + (isSide ? sideSign * 1.2 : isBack ? -1.5 : 1.2), hyL + 1, P, isBack ? 'back' : isSide ? 'side' : 'front', isCast, sideSign);
      }
      return;
    }

    if (heroId === 'mage') {
      drawSolidStaffFinial(g, hxR + (isSide ? sideSign * 1.2 : -0.5), headCy - 6 + castLift, baseY - 2, isSide ? sideSign * 2.2 : isBack ? 1.5 : -2.2, P, isIceMage ? 'crystal' : spec.headgear === 'shadow_cowl_hat' ? 'crescent' : 'sun', isCast, isIceMage);
      return;
    }

    if (heroId === 'necromancer') {
      if (stance === 'staff' || stance === 'fetish') {
        drawSolidStaffFinial(g, hxR + (isSide ? sideSign * 1.2 : -0.5), headCy - 6 + castLift, baseY - 2, isSide ? sideSign * 2.2 : isBack ? 1.5 : -2.2, P, 'skull', isCast);
        drawFetishSkull(g, hxL, hyL, P, clock);
      } else {
        drawSolidScythe(g, hxR, hyR + castLift, isSide ? sideSign : isBack ? 1 : -1, atkRot, P, true);
      }
      return;
    }

    if (heroId === 'ranger') {
      if (stance === 'dagger') {
        const dx = isSide ? sideSign * 1.0 : 0.6;
        const dy = isAtk ? 0.5 : -0.9;
        drawSolidSword(g, hxR, hyR, dx, dy, 10, 0.9, P);
        drawSolidSword(g, hxL, hyL, isSide ? sideSign * 0.9 : -0.6, dy, 9, 0.85, P);
      } else {
        drawSolidBow(g, hxL + (isSide ? sideSign * 1.2 : 1.5), hyL - 1, dir, P, isAtk || isCast, false);
      }
      return;
    }

    if (heroId === 'paladin') {
      if (stance === 'sword_shield') {
        const sDx = isSide ? sideSign * (isAtk ? 1.1 : 0.7) : isAtk ? 0.8 : -0.45;
        const sDy = isAtk ? -0.2 + swingPh * 0.9 : -0.88;
        drawSolidSword(g, hxR, hyR, sDx, sDy, 15.5, 1.35, P);
        const shCx = isGuard ? cx + profileX * 3.5 : hxL;
        const shCy = isGuard ? waistY - 2 : hyL;
        drawSolidKiteShield(g, shCx, shCy, sideSign, isSide, P, true);
      } else {
        const mDx = isSide ? sideSign * (isAtk ? 1.0 : 0.55) : isAtk ? 0.75 : -0.5;
        const mDy = isAtk ? -0.3 + swingPh * 1.1 : -0.9;
        drawSolidMaul(g, hxR, hyR, mDx, mDy, 16.5, P);
        if (isGuard) drawSolidKiteShield(g, cx + profileX * 3.5, waistY - 2, sideSign, isSide, P, true);
      }
      return;
    }

    // Knight
    if (stance === 'greatsword') {
      const gDx = isSide ? sideSign * (isAtk ? 1.1 : 0.62) : isAtk ? 0.9 : -0.52;
      const gDy = isAtk ? -0.42 + swingPh * 0.72 : -0.9;
      drawSolidSword(g, hxR, hyR, gDx, gDy, 22.0, 1.85, P);
    } else {
      const kDx = isSide ? sideSign * (isAtk ? 1.1 : 0.7) : isAtk ? 0.8 : -0.45;
      const kDy = isAtk ? -0.2 + swingPh * 0.95 : -0.88;
      drawSolidSword(g, hxR, hyR, kDx, kDy, 15.5, 1.35, P);
      const shCx = isGuard ? cx + profileX * 3.5 : hxL;
      const shCy = isGuard ? waistY - 2 : hyL;
      drawSolidKiteShield(g, shCx, shCy, sideSign, isSide, P, false);
    }
  };

  if (isBack) {
    const shR = cx + shoulderHW;
    const hRx = shR + 2.2;
    const hRy = waistY + 1 + castLift;
    pLineThick(g, shR - 1, shoulderY + 2, hRx, hRy, 1.8, () => sleeveMid, MAT.ARMOR);
    pDisk(g, hRx, hRy, 1.5, 1.5, () => P.skinMid, MAT.SKIN);

    const shL = cx - shoulderHW;
    const hLx = shL - 2.4;
    const hLy = waistY - 1;
    pLineThick(g, shL + 1, shoulderY + 2, hLx, hLy, 1.8, () => sleeveMid, MAT.ARMOR);
    pDisk(g, hLx, hLy, 1.4, 1.4, () => P.skinMid, MAT.SKIN);
    drawMainHandAndOffhand(hRx, hRy, hLx, hLy);
  } else if (isSide) {
    const dirM = sideSign;
    const hRx = cx - dirM * 2.0 + armSway * 0.4;
    const hRy = waistY - 1 + castLift;
    const hLx = cx + dirM * 8.6;
    const hLy = waistY + 0.5 + (isCast ? -2.5 : 0);

    // Draw arms cleanly + equipment
    pLineThick(g, cx - dirM * 1.5, shoulderY + 2.5, hRx, hRy, 1.9, () => sleeveHi, MAT.ARMOR);
    pDisk(g, hRx, hRy, 1.6, 1.6, () => P.skinHi, MAT.SKIN);
    pLineThick(g, cx + dirM * 2.5, shoulderY + 3, cx + dirM * 5.2, waistY - 2, 1.9, () => sleeveMid, MAT.ARMOR);
    pLineThick(g, cx + dirM * 5.2, waistY - 2, hLx, hLy, 1.7, () => sleeveHi, MAT.ARMOR);
    pDisk(g, hLx, hLy, 1.5, 1.5, () => P.skinMid, MAT.SKIN);
    drawMainHandAndOffhand(hRx, hRy, hLx, hLy);
  } else {
    const hRx = cx - shoulderHW - 2.6 - armSway * 0.4;
    const hRy = waistY - 0.5 + castLift;
    const hLx = cx + shoulderHW + 2.2 + armSway * 0.4;
    const hLy = waistY + 0.5 + (isCast ? -2.5 : 0);
    pLineThick(g, cx - shoulderHW + 1.0, shoulderY + 2.5, hRx, hRy, 1.9, () => sleeveHi, MAT.ARMOR);
    pDisk(g, hRx, hRy, 1.6, 1.6, () => P.skinHi, MAT.SKIN);
    pLineThick(g, cx + shoulderHW - 1.0, shoulderY + 2.5, hLx, hLy, 1.9, () => sleeveMid, MAT.ARMOR);
    pDisk(g, hLx, hLy, 1.6, 1.6, () => P.skinMid, MAT.SKIN);
    drawMainHandAndOffhand(hRx, hRy, hLx, hLy);
  }
}

// ---- Scaled Blit + Continuous Screen-Space #1d1522 Outline ----

function resolveSkin(skin, skinAlpha) {
  if (!skin) return null;
  let col = 0;
  let w0 = 0;
  if (typeof skin === 'string') {
    if (SKINS[skin]) {
      col = SKINS[skin][0] >>> 0;
      w0 = SKINS[skin][1];
    } else if (skin.startsWith('#')) {
      col = hex(skin) >>> 0;
      w0 = 0.6;
    }
  } else if (Array.isArray(skin)) {
    col = toUint32(skin[0]);
    w0 = skin[1] ?? 0.6;
  } else if (typeof skin === 'number') {
    col = skin >>> 0;
    w0 = 0.6;
  }
  const w = clamp(w0 * (skinAlpha ?? 1), 0, 1);
  return col && w > 0.005 ? { col, w } : null;
}

function sampleSourceWithEyePriority(g, ox, oy, outW, outH) {
  const sxFloat = ((ox + 0.5) / outW) * g.w;
  const syFloat = ((oy + 0.5) / outH) * g.h;
  const sx = clamp(Math.floor(sxFloat), 0, g.w - 1);
  const sy = clamp(Math.floor(syFloat), 0, g.h - 1);
  const cIdx = sy * g.w + sx;
  const mat = g.mat[cIdx];
  const col = g.col[cIdx];
  if (mat === MAT.EYE) return { col, mat };

  // Keep thin eye iris pixels crisp even when downsampling by 0.72x
  const nx1 = Math.min(g.w - 1, sx + 1);
  const ny1 = Math.min(g.h - 1, sy + 1);
  if (g.mat[sy * g.w + nx1] === MAT.EYE) return { col: g.col[sy * g.w + nx1], mat: MAT.EYE };
  if (g.mat[ny1 * g.w + sx] === MAT.EYE) return { col: g.col[ny1 * g.w + sx], mat: MAT.EYE };
  return { col, mat };
}

function blitGridScaled(g, frame, sx, sy, scale, opts) {
  const outW = Math.min(72, Math.max(8, Math.round(g.w * scale)));
  const outH = Math.min(72, Math.max(8, Math.round(g.h * scale)));
  const cols = COMPACT_POOL.cols;
  const mats = COMPACT_POOL.mats;
  const count = outW * outH;
  cols.fill(0, 0, count);
  mats.fill(0, 0, count);

  for (let y = 0; y < outH; y++) {
    const rowOff = y * outW;
    for (let x = 0; x < outW; x++) {
      const sample = sampleSourceWithEyePriority(g, x, y, outW, outH);
      cols[rowOff + x] = sample.col;
      mats[rowOff + x] = sample.mat;
    }
  }

  const footInGrid = g.h - 6;
  const footOut = Math.round(((footInGrid + 0.5) / g.h) * outH);
  const dstX0 = Math.round(sx - outW * 0.5);
  const dstY0 = Math.round(sy - footOut);

  if (opts.ghost) {
    const ga = typeof opts.ghost === 'object' ? (opts.ghost.alpha ?? 0.42) : (opts.ghostAlpha ?? opts.alpha ?? 0.42);
    const gc = toUint32(opts.ghostColor ?? (typeof opts.ghost === 'object' ? opts.ghost.tint : null) ?? '#7cb8ff');
    const k = clamp(ga * 0.65, 0, 1);
    const r0 = (gc & 255) * k;
    const g0 = ((gc >>> 8) & 255) * k;
    const b0 = ((gc >>> 16) & 255) * k;
    for (let y = 0; y < outH; y++) {
      const py = dstY0 + y;
      if (py < 0 || py >= frame.h) continue;
      for (let x = 0; x < outW; x++) {
        if (!cols[y * outW + x]) continue;
        const px = dstX0 + x;
        if (px < 0 || px >= frame.w) continue;
        const idx = py * frame.w + px;
        const d = frame.light[idx];
        frame.light[idx] =
          (255 << 24) |
          (Math.min(255, ((d >>> 16) & 255) + b0) << 16) |
          (Math.min(255, ((d >>> 8) & 255) + g0) << 8) |
          Math.min(255, (d & 255) + r0);
      }
    }
    return;
  }

  const alpha = opts.alpha ?? 1;
  const skinInfo = resolveSkin(opts.skin, opts.skinAlpha);
  const gv = opts.gearVisuals;
  const wTint = gv?.weaponTint ? toUint32(gv.weaponTint) : 0;
  const hTint = gv?.helmTint ? toUint32(gv.helmTint) : 0;
  const cTint = gv?.capeTint ? toUint32(gv.capeTint) : 0;
  const outlineCol = skinInfo ? (mix(INK_ORGANIC, skinInfo.col, skinInfo.w) >>> 0) : INK_ORGANIC;

  const W = frame.w;
  const H = frame.h;
  const C = frame.color;
  const L = frame.light;

  // Pass 1: unbroken 1px #1d1522 outline in screen space
  for (let y = 0; y < outH; y++) {
    const py = dstY0 + y;
    if (py < 0 || py >= H) continue;
    const rowOff = y * outW;
    for (let x = 0; x < outW; x++) {
      if (cols[rowOff + x] !== 0) continue;
      const adj =
        (x > 0 && cols[rowOff + x - 1] !== 0) ||
        (x + 1 < outW && cols[rowOff + x + 1] !== 0) ||
        (y > 0 && cols[rowOff - outW + x] !== 0) ||
        (y + 1 < outH && cols[rowOff + outW + x] !== 0);
      if (!adj) continue;
      const px = dstX0 + x;
      if (px < 0 || px >= W) continue;
      if (alpha < 1 && alpha <= BAYER[((py & 3) << 2) | (px & 3)]) continue;
      const idx = py * W + px;
      C[idx] = outlineCol;
      L[idx] = 0;
    }
  }

  // Pass 2: interior colors with subtle material gear tint + skin flash
  for (let y = 0; y < outH; y++) {
    const py = dstY0 + y;
    if (py < 0 || py >= H) continue;
    const rowOff = y * outW;
    for (let x = 0; x < outW; x++) {
      let c = cols[rowOff + x];
      if (!c) continue;
      const px = dstX0 + x;
      if (px < 0 || px >= W) continue;
      if (alpha < 1 && alpha <= BAYER[((py & 3) << 2) | (px & 3)]) continue;

      const mat = mats[rowOff + x];
      if (wTint && mat === MAT.WEAPON) c = mix(c, wTint, 0.42) >>> 0;
      else if (hTint && mat === MAT.TRIM) c = mix(c, hTint, 0.38) >>> 0;
      else if (cTint && mat === MAT.CAPE) c = mix(c, cTint, 0.48) >>> 0;
      if (skinInfo) c = mix(c, skinInfo.col, skinInfo.w) >>> 0;

      const idx = py * W + px;
      C[idx] = c;
      L[idx] = 0;
    }
  }
}

/**
 * Render one of the 6 playable hero classes in the chosen organic pixel-art model.
 */
export function renderOrganicHero(frame, sx, sy, opts = {}) {
  const alpha = opts.alpha ?? 1;
  if (alpha <= 0.005) return;

  const heroId = ORGANIC_HERO_IDS.has(opts.heroId)
    ? opts.heroId
    : ORGANIC_HERO_IDS.has(opts.attachment)
      ? opts.attachment
      : 'knight';
  const modelId = ORGANIC_MODEL_META[opts.visualStyle] ? opts.visualStyle : 'hd_tactics';
  const modelCfg = ORGANIC_MODEL_META[modelId];
  const dir = resolveDirection(opts);
  const animMode = resolveAnimMode(opts);
  const clock = opts.clock ?? 0;

  const g = getWorkGrid(modelCfg.gridW, modelCfg.gridH);
  drawOrganicHeroToGrid(g, heroId, modelId, dir, animMode, opts.weaponStance, clock);
  const scale = modelCfg.worldScale * (opts.scaleMult ?? 1);
  blitGridScaled(g, frame, sx, sy, scale, opts);
}

const PREVIEW_BG_CACHE = new Map();
function getPreviewBg(w, h) {
  const k = (w << 12) | h;
  let buf = PREVIEW_BG_CACHE.get(k);
  if (buf) return buf;
  buf = new Uint32Array(w * h);
  const floorY = Math.round(h * 0.75);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let c = y < floorY ? hex('#151b2b') : hex('#1e2638');
      if (y >= floorY && ((x >> 3) + (y >> 3)) % 2 === 0) c = hex('#232d42');
      if (y === floorY) c = hex('#2b3650');
      buf[y * w + x] = c >>> 0;
    }
  }
  PREVIEW_BG_CACHE.set(k, buf);
  return buf;
}

/**
 * Render a standalone crisp pixel-art preview onto any UI canvas (cards & portrait).
 */
export function renderOrganicHeroPreview(canvas, heroId, visualStyle = 'hd_tactics', opts = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;

  const W = Math.max(32, canvas.width || 64);
  const H = Math.max(32, canvas.height || 64);
  const frame = createFrame(W, H, 0, 0);
  const bg = opts.transparent ? null : getPreviewBg(W, H);
  if (bg) frame.color.set(bg);

  const modelId = ORGANIC_MODEL_META[visualStyle] ? visualStyle : 'hd_tactics';
  const modelCfg = ORGANIC_MODEL_META[modelId];
  const sx = Math.round(W * 0.5);
  const sy = Math.round(H - Math.max(6, H * 0.12));

  // Scale cleanly to fill the preview canvas crisply without clipping
  const previewScale = opts.scaleMult ?? (W / modelCfg.gridW) * 0.96;
  renderOrganicHero(frame, sx, sy, {
    heroId,
    visualStyle: modelId,
    dir: opts.dir || 'S',
    yaw: opts.yaw,
    animMode: opts.animMode || 'idle',
    weaponStance: opts.weaponStance,
    rarity: opts.rarity,
    gearVisuals: opts.gearVisuals,
    clock: opts.clock ?? 0,
    scaleMult: previewScale / modelCfg.worldScale,
  });

  const imgData = ctx.createImageData(W, H);
  composite(frame, imgData.data, bg, 1);
  ctx.putImageData(imgData, 0, 0);
}
