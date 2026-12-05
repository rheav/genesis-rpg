import { SKINS, hex, mix, clamp } from '../../../vendor/pixelfx/src/core/index.js';
import { MAT, toUint32 } from './grid.js';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const INK_ORGANIC = hex('#1d1522') >>> 0;

const COMPACT_POOL = {
  cols: new Uint32Array(72 * 72),
  mats: new Uint8Array(72 * 72),
};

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

export function blitGridScaled(g, frame, sx, sy, scale, opts) {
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
