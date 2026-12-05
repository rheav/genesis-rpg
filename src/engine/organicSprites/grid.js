import { hex } from '../../../vendor/pixelfx/src/core/index.js';

// Material IDs tracked in grid.mat for clean silhouette tinting & eye preservation:
// 0=empty, 1=skin, 2=hair, 3=cloth/armor, 4=cape/stole, 5=trim/helm, 6=weapon, 7=offhand, 8=boot, 9=eye
export const MAT = {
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

const GRID_POOL = new Map();

export function getWorkGrid(w, h) {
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

export function toUint32(v) {
  if (typeof v === 'number') return v >>> 0;
  if (typeof v === 'string') return hex(v) >>> 0;
  return 0;
}

export function pSet(g, x, y, hexOrU32, mat = MAT.ARMOR) {
  if (!hexOrU32) return;
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 1 || iy < 1 || ix >= g.w - 1 || iy >= g.h - 1) return;
  const idx = iy * g.w + ix;
  g.col[idx] = (typeof hexOrU32 === 'string' ? hex(hexOrU32) : hexOrU32) >>> 0;
  g.mat[idx] = mat;
}

export function pDisk(g, cx, cy, rx, ry, fnColor, mat = MAT.ARMOR) {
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

export function pLineThick(g, x0, y0, x1, y1, r, fnColor, mat = MAT.WEAPON) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.4));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = x0 + (x1 - x0) * u;
    const y = y0 + (y1 - y0) * u;
    pDisk(g, x, y, r, r, (dx, dy) => fnColor(u, dx, dy), mat);
  }
}
