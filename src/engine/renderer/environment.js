import { clamp, rand } from '../../../vendor/pixelfx/src/core/index.js';
import { MINE_GLOW_RGB, SLIME_GLOW_RGB, WEATHER_COL, WORLD_VOID_COL } from './palette.js';
import { addGlow, putPixel } from './pixel.js';
import { blitBuffer, getTile } from '../assets.js';

export function resolveNightFactor(state, scene) {
  if (scene?.isDungeon) return 0;
  if (typeof state.nightFactor === 'number') return clamp(state.nightFactor, 0, 1);
  if (typeof state.dayTime === 'number') {
    const raw = (1 - Math.sin(state.dayTime * Math.PI * 2)) * 0.5;
    return clamp(Math.pow(raw, 1.35), 0, 1);
  }
  return 0;
}

export function resolveTwilightFactor(state, scene) {
  if (scene?.isDungeon || typeof state.dayTime !== 'number') return 0;
  return clamp(1 - Math.abs(Math.sin(state.dayTime * Math.PI * 2)) * 3.1, 0, 1);
}

export function applyAmbientTint(bgSlice, frame, nightFactor, twilightFactor) {
  const nAmt = clamp(nightFactor * 0.5, 0, 0.55);
  const tAmt = clamp(twilightFactor * 0.14 * (1 - nightFactor * 0.6), 0, 0.2);
  const wAmt = nAmt + tAmt;
  if (wAmt <= 0.008) return;

  // Target blend: deep moonlight #1c2544 (28, 37, 68) + warm twilight #d47838 (212, 120, 56)
  const mr = (28 * nAmt + 212 * tAmt) / wAmt;
  const mg = (37 * nAmt + 120 * tAmt) / wAmt;
  const mb = (68 * nAmt + 56 * tAmt) / wAmt;
  const w = Math.min(180, Math.round(wAmt * 256));
  const inv = 256 - w;
  const mrW = (mr * w) | 0;
  const mgW = (mg * w) | 0;
  const mbW = (mb * w) | 0;

  const n = bgSlice.length;
  for (let i = 0; i < n; i++) {
    const c = bgSlice[i];
    const r = ((c & 255) * inv + mrW) >> 8;
    const g = (((c >>> 8) & 255) * inv + mgW) >> 8;
    const b = (((c >>> 16) & 255) * inv + mbW) >> 8;
    bgSlice[i] = 0xff000000 | (b << 16) | (g << 8) | r;
  }

  const C = frame.color;
  for (let i = 0; i < n; i++) {
    const c = C[i];
    if (!c) continue;
    const r = ((c & 255) * inv + mrW) >> 8;
    const g = (((c >>> 8) & 255) * inv + mgW) >> 8;
    const b = (((c >>> 16) & 255) * inv + mbW) >> 8;
    C[i] = (c & 0xff000000) | (b << 16) | (g << 8) | r;
  }
}

export function drawWeatherOverlay(frame, weather, nightFactor, clock) {
  if (!weather || weather === 'clear') return;
  const W = frame.w;
  const H = frame.h;

  if (weather === 'rain_storm') {
    const count = 66;
    const slantX = -0.22;
    const speed = 440;
    for (let i = 0; i < count; i++) {
      const len = 6 + ((rand(11, i, 1) * 5) | 0);
      const u = (clock * (0.9 + rand(11, i, 2) * 0.45) * (speed / H) + rand(11, i, 3)) % 1;
      const hx = ((rand(11, i, 4) * (W + 80) + u * H * slantX) % (W + 40) + (W + 40)) % (W + 40) - 20;
      const hy = u * (H + 24) - 12;
      for (let s = 0; s < len; s++) {
        const px = Math.round(hx - s * slantX);
        const py = Math.round(hy - s);
        const col = s === 0 ? WEATHER_COL.rainTip : s < len * 0.55 ? WEATHER_COL.rainMid : WEATHER_COL.rainTail;
        putPixel(frame, px, py, col, s === 0 ? 0.9 : 0.62);
      }
      if (u > 0.94 && (i & 3) === 0) {
        const sx = Math.round(hx);
        const sy = Math.round(hy);
        putPixel(frame, sx - 2, sy, WEATHER_COL.rainMid, 0.55);
        putPixel(frame, sx + 2, sy, WEATHER_COL.rainMid, 0.55);
      }
    }
    const boltPhase = clock % 7.5;
    if (boltPhase < 0.14) {
      const k = (1 - boltPhase / 0.14) * 0.22;
      const L = frame.light;
      const addB = (255 * k) | 0;
      const addG = (225 * k) | 0;
      const addR = (195 * k) | 0;
      for (let i = 0; i < L.length; i += 2) {
        const d = L[i];
        const r = Math.min(255, (d & 255) + addR);
        const g = Math.min(255, ((d >>> 8) & 255) + addG);
        const b = Math.min(255, ((d >>> 16) & 255) + addB);
        L[i] = (255 << 24) | (b << 16) | (g << 8) | r;
      }
    }
    return;
  }

  if (weather === 'blizzard') {
    const count = 76;
    for (let i = 0; i < count; i++) {
      const len = 4 + ((rand(23, i, 1) * 6) | 0);
      const spd = 1.05 + rand(23, i, 2) * 0.65;
      const u = (clock * spd + rand(23, i, 3)) % 1;
      const x = ((u * (W + 120) - 60) % (W + 60) + (W + 60)) % (W + 60) - 30;
      const yBase = rand(23, i, 4) * H;
      const y = (yBase + u * 55 + Math.sin(clock * 3 + i) * 5) % H;
      for (let s = 0; s < len; s++) {
        const px = Math.round(x - s * 1.15);
        const py = Math.round(y - s * 0.25);
        const col = s === 0 ? WEATHER_COL.snowHi : s < len * 0.6 ? WEATHER_COL.snowMid : WEATHER_COL.snowTail;
        putPixel(frame, px, py, col, s === 0 ? 0.92 : 0.6);
      }
    }
    return;
  }

  if (weather === 'fireflies_night') {
    const count = 24;
    const glowBoost = 0.26 + nightFactor * 0.28;
    for (let i = 0; i < count; i++) {
      const bx = rand(37, i, 1) * W;
      const by = rand(37, i, 2) * H;
      const spd = 0.6 + rand(37, i, 3) * 0.7;
      const ph = rand(37, i, 4) * Math.PI * 2;
      const x = Math.round(bx + Math.sin(clock * spd + ph) * 26);
      const y = Math.round(by + Math.cos(clock * (spd * 0.85) + ph * 1.3) * 16);
      const pulse = Math.max(0, Math.sin(clock * (1.6 + rand(37, i, 5) * 1.8) + ph * 2));
      if (pulse < 0.08) continue;
      putPixel(frame, x, y, pulse > 0.6 ? WEATHER_COL.fireflyHi : WEATHER_COL.fireflyMid, Math.min(1, pulse * 1.3));
      if (pulse > 0.4) {
        addGlow(frame, x, y, 10, WEATHER_COL.fireflyGlow, pulse * glowBoost);
      }
    }
    return;
  }

  if (weather === 'poison_fog') {
    const count = 32;
    for (let i = 0; i < count; i++) {
      const u = (clock * (0.14 + rand(53, i, 1) * 0.12) + rand(53, i, 2)) % 1;
      const x = Math.round(rand(53, i, 3) * W + Math.sin(clock * 1.5 + i) * 14);
      const y = Math.round(H - u * H);
      const a = Math.sin(u * Math.PI);
      if (a <= 0.1) continue;
      putPixel(frame, x, y, a > 0.6 ? WEATHER_COL.sporeHi : WEATHER_COL.sporeMid, a * 0.85);
      addGlow(frame, x, y, 8, SLIME_GLOW_RGB, a * 0.18);
    }
    return;
  }

  if (weather === 'heat_shimmer') {
    const count = 26;
    for (let i = 0; i < count; i++) {
      const u = (clock * (0.2 + rand(71, i, 1) * 0.18) + rand(71, i, 2)) % 1;
      const x = Math.round(rand(71, i, 3) * W + Math.sin(clock * 4 + i * 1.7) * 6);
      const y = Math.round(H - u * H);
      const a = Math.sin(u * Math.PI);
      if (a <= 0.12) continue;
      putPixel(frame, x, y, a > 0.55 ? WEATHER_COL.emberHi : WEATHER_COL.emberMid, a * 0.8);
      addGlow(frame, x, y, 7, MINE_GLOW_RGB, a * 0.16);
    }
  }
}

export function drawTileGridToSlice(bgSlice, scene, viewX, viewY, frameW, frameH) {
  const tileSize = scene.tileSize || 32;
  const cols = scene.cols || 0;
  const rows = scene.rows || 0;
  const grid = scene.tileGrid || scene.tiles;
  if (!grid || cols <= 0 || rows <= 0) {
    bgSlice.fill(scene.voidColor ?? WORLD_VOID_COL);
    return;
  }

  const bgView = { w: frameW, h: frameH, color: bgSlice, light: null };
  const c0 = clamp(Math.floor(viewX / tileSize), 0, cols - 1);
  const c1 = clamp(Math.floor((viewX + frameW - 1) / tileSize), 0, cols - 1);
  const r0 = clamp(Math.floor(viewY / tileSize), 0, rows - 1);
  const r1 = clamp(Math.floor((viewY + frameH - 1) / tileSize), 0, rows - 1);

  if (viewX < 0 || viewY < 0 || viewX + frameW > cols * tileSize || viewY + frameH > rows * tileSize) {
    bgSlice.fill(scene.voidColor ?? WORLD_VOID_COL);
  }

  const is2D = Array.isArray(grid[0]);
  for (let r = r0; r <= r1; r++) {
    const dy = r * tileSize - viewY;
    for (let c = c0; c <= c1; c++) {
      const cell = is2D ? grid[r]?.[c] : grid[r * cols + c];
      if (!cell) continue;
      const dx = c * tileSize - viewX;
      if (Array.isArray(cell)) {
        for (let k = 0; k < cell.length; k++) {
          const layer = cell[k];
          if (!layer || !layer.setId) continue;
          const buf = getTile(layer.setId, layer.col ?? 0, layer.row ?? 0, layer.scale);
          if (buf) blitBuffer(bgView, buf, dx, dy, { anchor: 'topLeft', clearLight: false });
        }
      } else if (cell.setId) {
        const buf = getTile(cell.setId, cell.col ?? 0, cell.row ?? 0, cell.scale);
        if (buf) blitBuffer(bgView, buf, dx, dy, { anchor: 'topLeft', clearLight: false });
      }
    }
  }
}

export function copyBgSlice(bgSlice, bgSource, viewX, viewY, frameW, frameH) {
  const src = bgSource.bgBuffer;
  const srcW = bgSource.width;
  const srcH = bgSource.height;

  if (viewX >= 0 && viewX + frameW <= srcW && viewY >= 0 && viewY + frameH <= srcH) {
    for (let y = 0; y < frameH; y++) {
      const sOff = (viewY + y) * srcW + viewX;
      bgSlice.set(src.subarray(sOff, sOff + frameW), y * frameW);
    }
    return;
  }

  for (let y = 0; y < frameH; y++) {
    const sy = clamp(viewY + y, 0, srcH - 1);
    const sRow = sy * srcW;
    const dRow = y * frameW;
    if (viewX >= 0 && viewX + frameW <= srcW) {
      bgSlice.set(src.subarray(sRow + viewX, sRow + viewX + frameW), dRow);
    } else {
      for (let x = 0; x < frameW; x++) {
        const sx = clamp(viewX + x, 0, srcW - 1);
        bgSlice[dRow + x] = src[sRow + sx];
      }
    }
  }
}
