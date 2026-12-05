import { clamp, mix } from '../../../../vendor/pixelfx/src/core/index.js';
import { putPixel } from '../pixel.js';
import { GEAR } from '../palette.js';

export function commitGearPixels(frame, pxMap, sx, sy, alpha, skinInfo) {
  const outline = new Set();
  for (const [key] of pxMap) {
    const x = ((key % 4096) + 4096) % 4096 - 2048;
    const y = Math.floor((key - (x + 2048)) / 4096) - 2048;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nk = (y + dy + 2048) * 4096 + (x + dx + 2048);
      if (!pxMap.has(nk)) outline.add(nk);
    }
  }
  for (const nk of outline) {
    const x = ((nk % 4096) + 4096) % 4096 - 2048;
    const y = Math.floor((nk - (x + 2048)) / 4096) - 2048;
    putPixel(frame, sx + x, sy + y, GEAR.ink, alpha, skinInfo, true);
  }
  for (const [key, c] of pxMap) {
    const x = ((key % 4096) + 4096) % 4096 - 2048;
    const y = Math.floor((key - (x + 2048)) / 4096) - 2048;
    putPixel(frame, sx + x, sy + y, c, alpha, skinInfo, true);
  }
}

export function setGear(map, lx, ly, c) {
  const x = Math.round(lx);
  const y = Math.round(ly);
  if (x < -2000 || x > 2000 || y < -2000 || y > 2000) return;
  map.set((y + 2048) * 4096 + (x + 2048), c);
}

export function computeWeaponDir(pose, joints, aim3d, defaultSa) {
  const sa = pose.sa ?? defaultSa;
  const wl = Math.max(0.4, pose.wl ?? 1);
  const ax = Math.cos(sa) * wl;
  const ay = -Math.sin(sa) * wl;
  const az = Math.sqrt(Math.max(0, 1 - wl * wl)) * (pose.wz ?? 1);
  const wx = ax * aim3d.fwdX - az * aim3d.fwdZ;
  const wz = ax * aim3d.fwdZ + az * aim3d.fwdX;
  const screenDx = wx + aim3d.rightX * (1 - Math.abs(aim3d.fwdX)) * 0.25;
  const screenDy = -ay + wz * 0.48;
  const rawLen = Math.hypot(screenDx, screenDy) || 1;
  const dx = screenDx / rawLen;
  const dy = screenDy / rawLen;
  const sx = -dy * aim3d.faceSign;
  const sy = dx * aim3d.faceSign;
  void joints;
  return { dx, dy, sx, sy, lenScale: clamp(Math.max(0.58, rawLen), 0.58, 1.05) };
}

export function tintGearCol(base, tint, weight = 0.62) {
  return tint ? mix(base, tint, weight) >>> 0 : base;
}

export function drawBackCloak(map, joints, aim3d, midCol, darkCol, maxRows = 14, widthBias = 0, extra = null) {
  const nx = joints.neck[0];
  const ny = joints.neck[1];
  const wy = joints.waist[1];
  const az = Math.abs(aim3d.fwdZ);
  const cx = nx - aim3d.fwdX * (3.2 + (1 - az) * 1.1);
  const baseHalf = 1.5 + widthBias * 0.5 + az * 3.1;
  const ragged = Boolean(extra?.ragged);
  const hiCol = extra?.hiCol ?? midCol;
  const rimCol = extra?.rimCol ?? darkCol;
  for (let dy = -2; dy <= maxRows; dy++) {
    const py = ny + dy;
    if (py > wy + 13) break;
    const hw = Math.max(1, Math.round(baseHalf + dy * (0.14 + az * 0.08)));
    for (let dx = -hw; dx <= hw; dx++) {
      if (ragged && dy >= maxRows - 1 && (Math.abs(dx) & 1) === 1 && dy === maxRows) continue;
      const onRim = Math.abs(dx) === hw || dy >= maxRows - 1;
      const fold = az > 0.45 && Math.abs(dx) === Math.round(hw * 0.46);
      let c = midCol;
      if (onRim) c = dy >= maxRows - 2 ? rimCol : darkCol;
      else if (fold) c = darkCol;
      else if (dy <= 1 && Math.abs(dx) <= 2) c = hiCol;
      setGear(map, cx + dx, py, c);
    }
  }
}

export function drawPauldron(map, sh, hi, mid, dark, aim3d) {
  if (!sh) return;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const c = dy === -1 ? hi : dx * aim3d.faceSign > 0 ? dark : mid;
      setGear(map, sh[0] + dx, sh[1] + dy, c);
    }
  }
}

export function drawBuckler(map, cx, cy) {
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > 3.2) continue;
      const c = d > 2.2 ? GEAR.steelD : d < 1.1 ? GEAR.steelHi : GEAR.rust;
      setGear(map, cx + dx, cy + dy, c);
    }
  }
}
