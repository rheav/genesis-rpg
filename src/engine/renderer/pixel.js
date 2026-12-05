import { SKINS, clamp, hex, mix } from '../../../vendor/pixelfx/src/core/index.js';

export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export function toUint32Color(v) {
  if (typeof v === 'number') return v >>> 0;
  if (typeof v === 'string') return hex(v) >>> 0;
  return 0;
}

export function resolveSkin(skin, skinAlpha) {
  if (!skin) return null;
  let col = 0;
  let baseAmt = 0;
  if (typeof skin === 'string') {
    if (SKINS[skin]) {
      col = SKINS[skin][0] >>> 0;
      baseAmt = SKINS[skin][1];
    } else if (skin.startsWith('#')) {
      col = hex(skin) >>> 0;
      baseAmt = 0.6;
    }
  } else if (Array.isArray(skin)) {
    col = toUint32Color(skin[0]);
    baseAmt = skin[1] ?? 0.6;
  } else if (typeof skin === 'number') {
    col = skin >>> 0;
    baseAmt = 0.6;
  }
  if (!col) return null;
  const w = clamp(baseAmt * (skinAlpha ?? 1), 0, 1);
  if (w <= 0.005) return null;
  return { col, w };
}

export function tintColor(c, skinInfo) {
  if (!skinInfo) return c;
  if (skinInfo.w >= 0.995) return skinInfo.col;
  return mix(c, skinInfo.col, skinInfo.w) >>> 0;
}

export function putPixel(frame, px, py, color, alpha = 1, skinInfo = null, clearLight = false) {
  if (!color || alpha <= 0) return;
  if (px < 0 || py < 0 || px >= frame.w || py >= frame.h) return;
  if (alpha < 1 && alpha <= BAYER[((py & 3) << 2) | (px & 3)]) return;
  const idx = py * frame.w + px;
  frame.color[idx] = tintColor(color, skinInfo);
  if (clearLight) frame.light[idx] = 0;
}

export function addLightPixel(frame, px, py, color, k) {
  const lk = k * 0.48;
  if (lk <= 0.004 || px < 0 || py < 0 || px >= frame.w || py >= frame.h) return;
  const idx = py * frame.w + px;
  const d = frame.light[idx];
  const r = Math.min(255, ((d & 255) + (color & 255) * lk) | 0);
  const g = Math.min(255, (((d >>> 8) & 255) + ((color >>> 8) & 255) * lk) | 0);
  const b = Math.min(255, (((d >>> 16) & 255) + ((color >>> 16) & 255) * lk) | 0);
  frame.light[idx] = (255 << 24) | (b << 16) | (g << 8) | r;
}

export function addGlow(frame, cx, cy, r, color, k) {
  if (r < 1 || k <= 0.004) return;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(frame.w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(frame.h - 1, Math.ceil(cy + r));
  for (let sy = y0; sy <= y1; sy++) {
    const dy = (sy + 0.5 - cy) / r;
    for (let sx = x0; sx <= x1; sx++) {
      const dx = (sx + 0.5 - cx) / r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= 1) continue;
      const f = 1 - Math.sqrt(d2);
      addLightPixel(frame, sx, sy, color, f * f * k);
    }
  }
}

export function blendTelegraphPixel(frame, px, py, rgb, alpha, lightAdd = 0) {
  if (px < 0 || py < 0 || px >= frame.w || py >= frame.h) return;
  const idx = py * frame.w + px;
  const d = frame.color[idx];
  const da = (d >>> 24) / 255;
  // over an opaque ground overlay (bridge, spikes, stairs) tint it and stay opaque, so the warning still shows
  const oa = da >= 0.99 ? 1 : alpha + da * (1 - alpha);
  if (oa <= 0.005) return;
  const k = alpha / oa;
  const r = (((rgb & 255) * k + (d & 255) * (1 - k)) & 255);
  const g = ((((rgb >>> 8) & 255) * k + ((d >>> 8) & 255) * (1 - k)) & 255);
  const b = ((((rgb >>> 16) & 255) * k + ((d >>> 16) & 255) * (1 - k)) & 255);
  frame.color[idx] = (((oa * 255) & 255) << 24) | (b << 16) | (g << 8) | r;
  if (lightAdd > 0.005) addLightPixel(frame, px, py, rgb, lightAdd);
}
