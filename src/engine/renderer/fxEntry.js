import { clearFrame, createFrame } from '../../../vendor/pixelfx/src/core/index.js';

const ROT_SIZE = 512;
const ROT_HALF = 256;
let rotFramePool = null;

function getRotFrame() {
  if (!rotFramePool) rotFramePool = createFrame(ROT_SIZE, ROT_SIZE, 0, 0);
  return clearFrame(rotFramePool);
}

export function drawFxEntry(frame, entry, baseWx, baseWz, baseWy, camera, shakeX, shakeY, layer) {
  if (layer && entry?.layer && entry.layer !== layer) return;
  const fx = entry?.fx ?? entry;
  if (!fx || typeof fx.draw !== 'function') return;

  const wx = baseWx + (entry.ox ?? 0);
  const wz = baseWz + (entry.oz ?? 0);
  const wy = baseWy + (entry.oy ?? 0);
  const pos = camera.worldToScreen(wx, wz, wy);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;

  if (entry.rotate2d && Number.isFinite(entry.angle)) {
    const angle = entry.angle;
    const pivotY = entry.pivotY ?? -18;
    const rf = getRotFrame();
    rf.ox = -ROT_HALF;
    rf.oy = -(ROT_HALF - pivotY);
    fx.draw(rf, layer);

    const rotC = rf.color;
    const rotL = rf.light;
    let minX = ROT_SIZE;
    let maxX = -1;
    let minY = ROT_SIZE;
    let maxY = -1;
    for (let y = 0; y < ROT_SIZE; y++) {
      const row = y * ROT_SIZE;
      for (let x = 0; x < ROT_SIZE; x++) {
        const i = row + x;
        if (rotC[i] !== 0 || (rotL[i] & 0x00ffffff) !== 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX) return;

    const mirrorY = entry.noMirror ? false : Math.cos(angle) < -0.05;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const cx = Math.round(sx);
    const cy = Math.round(sy + pivotY);

    let dMinX = frame.w;
    let dMaxX = -1;
    let dMinY = frame.h;
    let dMaxY = -1;
    const bxCoords = [minX - ROT_HALF - 1, maxX - ROT_HALF + 1];
    const byRaw = [minY - ROT_HALF - 1, maxY - ROT_HALF + 1];
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        const lx = bxCoords[ix];
        const ly = mirrorY ? -byRaw[iy] : byRaw[iy];
        const rx = cx + lx * cosA - ly * sinA;
        const ry = cy + lx * sinA + ly * cosA;
        if (rx < dMinX) dMinX = rx;
        if (rx > dMaxX) dMaxX = rx;
        if (ry < dMinY) dMinY = ry;
        if (ry > dMaxY) dMaxY = ry;
      }
    }
    const x0 = Math.max(0, Math.floor(dMinX));
    const x1 = Math.min(frame.w - 1, Math.ceil(dMaxX));
    const y0 = Math.max(0, Math.floor(dMinY));
    const y1 = Math.min(frame.h - 1, Math.ceil(dMaxY));
    if (x1 < x0 || y1 < y0) return;

    const dstC = frame.color;
    const dstL = frame.light;
    const W = frame.w;
    for (let py = y0; py <= y1; py++) {
      const dy = py - cy;
      const dstRow = py * W;
      for (let px = x0; px <= x1; px++) {
        const dx = px - cx;
        const sx0 = dx * cosA + dy * sinA;
        const sy0 = -dx * sinA + dy * cosA;
        const syFinal = mirrorY ? -sy0 : sy0;
        const srcX = Math.round(ROT_HALF + sx0);
        const srcY = Math.round(ROT_HALF + syFinal);
        if (srcX < minX || srcX > maxX || srcY < minY || srcY > maxY) continue;
        const si = srcY * ROT_SIZE + srcX;
        const c = rotC[si];
        const l = rotL[si];
        if (c === 0 && (l & 0x00ffffff) === 0) continue;
        const di = dstRow + px;
        if (c !== 0) {
          const ca = c >>> 24;
          if (ca >= 252) {
            dstC[di] = c;
          } else if (ca > 0) {
            const d = dstC[di];
            if (d === 0) {
              dstC[di] = c;
            } else {
              const a = ca / 255;
              const da = (d >>> 24) / 255;
              const oa = a + da * (1 - a);
              const k = a / oa;
              const r = (((c & 255) * k + (d & 255) * (1 - k)) & 255);
              const g = ((((c >>> 8) & 255) * k + ((d >>> 8) & 255) * (1 - k)) & 255);
              const b = ((((c >>> 16) & 255) * k + ((d >>> 16) & 255) * (1 - k)) & 255);
              dstC[di] = (((oa * 255) & 255) << 24) | (b << 16) | (g << 8) | r;
            }
          }
        }
        if ((l & 0x00ffffff) !== 0) {
          const dl = dstL[di];
          const r = Math.min(255, (dl & 255) + (l & 255));
          const g = Math.min(255, ((dl >>> 8) & 255) + ((l >>> 8) & 255));
          const b = Math.min(255, ((dl >>> 16) & 255) + ((l >>> 16) & 255));
          dstL[di] = (255 << 24) | (b << 16) | (g << 8) | r;
        }
      }
    }
    return;
  }

  frame.ox = -sx;
  frame.oy = -sy;
  fx.draw(frame, layer);
  frame.ox = 0;
  frame.oy = 0;
}

export function drawFxGroup(frame, group, baseWx, baseWz, baseWy, camera, shakeX, shakeY, layer) {
  if (!group) return;
  if (Array.isArray(group)) {
    for (let i = 0; i < group.length; i++) {
      drawFxEntry(frame, group[i], baseWx, baseWz, baseWy, camera, shakeX, shakeY, layer);
    }
  } else {
    drawFxEntry(frame, group, baseWx, baseWz, baseWy, camera, shakeX, shakeY, layer);
  }
}
