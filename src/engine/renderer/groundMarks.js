import { clamp } from '../../../vendor/pixelfx/src/core/index.js';
import { addGlow, addLightPixel, blendTelegraphPixel, putPixel, toUint32Color } from './pixel.js';
import { AIM_CORE, AIM_DEFAULT, BUTTON_BLUE_RGB, SLIME_GLOW_RGB, TEL_BRIGHT, TEL_EDGE, TEL_FILL_RGB, TEL_HOT_RGB, WEATHER_COL } from './palette.js';
import { Z_SCALE } from '../camera.js';
import { drawFxEntry } from './fxEntry.js';

function resolveTelegraphAngle(tel, monster) {
  if (typeof tel.angle === 'number') return tel.angle;
  if (tel.dir && typeof tel.dir === 'object') {
    return Math.atan2(tel.dir.z ?? tel.dir.dz ?? 0, tel.dir.x ?? tel.dir.dx ?? 1);
  }
  if (typeof tel.toWx === 'number' && typeof tel.toWz === 'number') {
    const sx0 = tel.wx ?? monster.wx;
    const sz0 = tel.wz ?? monster.wz;
    return Math.atan2(tel.toWz - sz0, tel.toWx - sx0);
  }
  const face = typeof tel.dir === 'number' ? tel.dir : (monster.face ?? 1);
  return face < 0 ? Math.PI : 0;
}

function paintTelegraphCell(frame, px, py, onBorder, u, frontThresh, progress, borderCol, fillRgb) {
  if (onBorder) {
    putPixel(frame, px, py, borderCol, 0.94, null, true);
    addLightPixel(frame, px, py, fillRgb, 0.14 + 0.1 * progress);
    return;
  }
  if (u <= progress) {
    const front = u > frontThresh;
    blendTelegraphPixel(
      frame,
      px,
      py,
      front ? TEL_HOT_RGB : fillRgb,
      front ? 0.48 : 0.24 + 0.12 * progress,
      front ? 0.14 : 0.04
    );
    return;
  }
  blendTelegraphPixel(frame, px, py, fillRgb, 0.12, 0.01);
}

export function drawTelegraph(frame, tel, monster, camera, shakeX, shakeY) {
  const kind = tel.kind || tel.type || tel.shape || 'circle';
  const twx = tel.wx ?? monster.wx;
  const twz = tel.wz ?? monster.wz;
  const pos = camera.worldToScreen(twx, twz, 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;
  const zScale = camera.zScale ?? Z_SCALE;

  let progress = tel.progress;
  if (progress === undefined) {
    if (tel.duration > 0) {
      progress = tel.t !== undefined ? tel.t / tel.duration : 1 - (tel.remaining ?? 0) / tel.duration;
    } else {
      progress = 0.5;
    }
  }
  progress = clamp(progress, 0, 1);

  const fillRgb = tel.color ? (toUint32Color(tel.color) & 0xffffff) : TEL_FILL_RGB;
  const hotFlash = progress > 0.82 ? Math.sin(progress * 40) * 0.5 + 0.5 : 0;
  const borderCol = hotFlash > 0.5 ? TEL_BRIGHT : TEL_EDGE;

  if (kind === 'circle') {
    const radius = tel.radius ?? tel.rangeX ?? tel.r ?? 36;
    const rx = Math.max(4, radius);
    const ry = Math.max(3, radius * zScale);
    if (sx + rx < 0 || sx - rx >= frame.w || sy + ry < 0 || sy - ry >= frame.h) return;
    const x0 = Math.max(0, Math.floor(sx - rx - 1));
    const x1 = Math.min(frame.w - 1, Math.ceil(sx + rx + 1));
    const y0 = Math.max(0, Math.floor(sy - ry - 1));
    const y1 = Math.min(frame.h - 1, Math.ceil(sy + ry + 1));

    for (let py = y0; py <= y1; py++) {
      const dz = (py - sy) / zScale;
      if (Math.abs(dz) > radius) continue;
      // only the x span inside the circle on this row (+1 px slack; the d test below stays authoritative)
      const half = Math.sqrt(radius * radius - dz * dz) + 1;
      const xa = Math.max(x0, Math.floor(sx - half));
      const xb = Math.min(x1, Math.ceil(sx + half));
      for (let px = xa; px <= xb; px++) {
        const dx = px - sx;
        const d = Math.sqrt(dx * dx + dz * dz) / radius;
        if (d > 1) continue;
        paintTelegraphCell(
          frame,
          px,
          py,
          d > 1 - 1.4 / radius,
          d,
          progress - 1.6 / radius,
          progress,
          borderCol,
          fillRgb
        );
      }
    }
  } else if (kind === 'cone') {
    const radius = tel.radius ?? tel.range ?? tel.rangeX ?? tel.length ?? 68;
    const halfAngle =
      tel.halfAngle ??
      tel.spread ??
      (tel.arc ? tel.arc * 0.5 : (tel.rangeZ && tel.rangeX ? clamp(Math.atan2(tel.rangeZ, tel.rangeX), 0.25, 1.2) : 0.55));
    const ang = resolveTelegraphAngle(tel, monster);
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const cosHalf = Math.cos(halfAngle);
    const rx = radius + 2;
    const ry = radius * zScale + 2;
    if (sx + rx < 0 || sx - rx >= frame.w || sy + ry < 0 || sy - ry >= frame.h) return;
    const x0 = Math.max(0, Math.floor(sx - rx));
    const x1 = Math.min(frame.w - 1, Math.ceil(sx + rx));
    const y0 = Math.max(0, Math.floor(sy - ry));
    const y1 = Math.min(frame.h - 1, Math.ceil(sy + ry));

    for (let py = y0; py <= y1; py++) {
      const dz = (py - sy) / zScale;
      if (Math.abs(dz) > radius) continue;
      const half = Math.sqrt(radius * radius - dz * dz) + 1;
      const xa = Math.max(x0, Math.floor(sx - half));
      const xb = Math.min(x1, Math.ceil(sx + half));
      for (let px = xa; px <= xb; px++) {
        const dx = px - sx;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 2 || dist > radius) continue;
        const u = dist / radius;
        const dot = (dx * cosA + dz * sinA) / dist;
        if (dot < cosHalf) continue;

        const onBorder =
          dist >= radius - 1.4 || Math.abs(Math.acos(clamp(dot, -1, 1)) - halfAngle) * dist < 1.3;
        paintTelegraphCell(frame, px, py, onBorder, u, progress - 2 / radius, progress, borderCol, fillRgb);
      }
    }
  } else if (kind === 'line') {
    const ang = resolveTelegraphAngle(tel, monster);
    const length =
      typeof tel.toWx === 'number' && typeof tel.toWz === 'number'
        ? Math.max(12, Math.hypot(tel.toWx - twx, tel.toWz - twz))
        : (tel.length ?? tel.rangeX ?? tel.range ?? tel.radius ?? 110);
    const halfW = (tel.width ?? (tel.rangeZ ? tel.rangeZ * 2 : 22)) * 0.5;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);

    const endX = length * cosA;
    const endZ = length * sinA;
    const minX = Math.min(0, endX) - halfW - 2;
    const maxX = Math.max(0, endX) + halfW + 2;
    const minZ = Math.min(0, endZ) - halfW - 2;
    const maxZ = Math.max(0, endZ) + halfW + 2;

    if (sx + maxX < 0 || sx + minX >= frame.w || sy + maxZ * zScale < 0 || sy + minZ * zScale >= frame.h) return;

    const x0 = Math.max(0, Math.floor(sx + minX));
    const x1 = Math.min(frame.w - 1, Math.ceil(sx + maxX));
    const y0 = Math.max(0, Math.floor(sy + minZ * zScale));
    const y1 = Math.min(frame.h - 1, Math.ceil(sy + maxZ * zScale));

    for (let py = y0; py <= y1; py++) {
      const dz = (py - sy) / zScale;
      for (let px = x0; px <= x1; px++) {
        const dx = px - sx;
        const along = dx * cosA + dz * sinA;
        const perp = Math.abs(-dx * sinA + dz * cosA);
        if (along < 0 || along > length || perp > halfW) continue;

        const onBorder = perp >= halfW - 1.3 || along <= 1.2 || along >= length - 1.3;
        paintTelegraphCell(frame, px, py, onBorder, along / length, progress - 3 / length, progress, borderCol, fillRgb);
      }
    }
  }
}

export function drawAimCursor(frame, aimCursor, player, camera, shakeX, shakeY, clock) {
  const pos = camera.worldToScreen(aimCursor.wx, aimCursor.wz, 0);
  const ax = pos.sx + shakeX;
  const ay = pos.sy + shakeY;
  const zScale = camera.zScale ?? Z_SCALE;
  const col = aimCursor.color ? toUint32Color(aimCursor.color) : AIM_DEFAULT;
  const colRgb = col & 0xffffff;

  // Subtle dotted line from player feet toward aim target
  if (player) {
    const pPos = camera.worldToScreen(player.wx, player.wz, 0);
    const px = pPos.sx + shakeX;
    const py = pPos.sy + shakeY;
    const dx = ax - px;
    const dy = ay - py;
    const dist = Math.hypot(dx, dy);
    if (dist > 28) {
      const step = 12;
      const offset = (clock * 28) % step;
      for (let d = 14 + offset; d < dist - 12; d += step) {
        const lx = Math.round(px + (dx * d) / dist);
        const ly = Math.round(py + (dy * d) / dist);
        blendTelegraphPixel(frame, lx, ly, colRgb, 0.42, 0.14);
      }
    }
  }

  // Crisp ground target reticle scaled by zScale
  const rx = 8;
  const ry = zScale >= 0.9 ? 7 : 5;
  for (let i = 0; i < 16; i++) {
    if ((i & 1) === 1 && i % 4 !== 1) continue;
    const a = (i / 16) * Math.PI * 2 + clock * 1.4;
    const px = Math.round(ax + Math.cos(a) * rx);
    const py = Math.round(ay + Math.sin(a) * ry);
    putPixel(frame, px, py, col, 0.9);
    addLightPixel(frame, px, py, colRgb, 0.25);
  }
  const tickY = ry + 1;
  for (const [tx, ty] of [[-10, 0], [-9, 0], [9, 0], [10, 0], [0, -tickY], [0, tickY]]) {
    putPixel(frame, ax + tx, ay + ty, col, 0.85);
  }
  putPixel(frame, ax, ay, AIM_CORE, 0.95);
  addGlow(frame, ax, ay, 10, colRgb, 0.26);
}

export function drawPoisonPoolGround(frame, pool, camera, shakeX, shakeY, clock) {
  if (!pool || pool.wx === undefined) return;
  const pos = camera.worldToScreen(pool.wx, pool.wz, 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;
  const zScale = camera.zScale ?? Z_SCALE;
  const rx = Math.max(14, pool.radius ?? 32);
  const ry = Math.max(8, rx * (zScale >= 0.9 ? 0.62 : 0.44));
  if (sx + rx < 0 || sx - rx >= frame.w || sy + ry < 0 || sy - ry >= frame.h) return;

  const x0 = Math.max(0, Math.floor(sx - rx));
  const x1 = Math.min(frame.w - 1, Math.ceil(sx + rx));
  const y0 = Math.max(0, Math.floor(sy - ry));
  const y1 = Math.min(frame.h - 1, Math.ceil(sy + ry));

  for (let py = y0; py <= y1; py++) {
    const ny = (py - sy) / ry;
    const ny2 = ny * ny;
    if (ny2 > 1) continue;
    const half = rx * Math.sqrt(1 - ny2) + 1;
    const xa = Math.max(x0, Math.floor(sx - half));
    const xb = Math.min(x1, Math.ceil(sx + half));
    for (let px = xa; px <= xb; px++) {
      const nx = (px - sx) / rx;
      const d = Math.sqrt(nx * nx + ny2);
      if (d > 1) continue;
      if (d >= 1 - 1.9 / rx) {
        blendTelegraphPixel(frame, px, py, WEATHER_COL.poisonRim, 0.55, 0.05);
      } else {
        const wave = Math.sin(px * 0.25 + py * 0.2 - clock * 3) * 0.06;
        blendTelegraphPixel(frame, px, py, WEATHER_COL.poisonPool, 0.36 + wave, 0.12);
      }
    }
  }

  // Animated rising poison bubbles
  for (let b = 0; b < 5; b++) {
    const u = (clock * 0.8 + b * 0.21 + (pool.wx || 0) * 0.01) % 1;
    const ang = b * 1.45 + (pool.wz || 0) * 0.1;
    const dist = (0.2 + b * 0.14) * rx * 0.72;
    const bx = Math.round(sx + Math.cos(ang) * dist);
    const by = Math.round(sy + Math.sin(ang) * dist * (ry / rx) - u * 5);
    putPixel(frame, bx, by, WEATHER_COL.poisonBubble, 1 - u * 0.7);
    if (u < 0.35) putPixel(frame, bx + 1, by, WEATHER_COL.poisonBubble, 0.65);
  }
  addGlow(frame, sx, sy, rx * 1.05, SLIME_GLOW_RGB, 0.26 + 0.06 * Math.sin(clock * 4 + (pool.wx || 0)));
  if (pool.fx) {
    drawFxEntry(frame, pool, pool.wx, pool.wz, 0, camera, shakeX, shakeY, 'back');
    drawFxEntry(frame, pool, pool.wx, pool.wz, 0, camera, shakeX, shakeY, 'front');
  }
}

export function drawSprintTrail(frame, player, camera, shakeX, shakeY, clock) {
  const pos = camera.worldToScreen(player.wx, player.wz, 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;
  let dirX = -(player.face ?? 1);
  let dirY = 0;
  const vx = player.vx || 0;
  const vz = player.vz || 0;
  const vLen = Math.hypot(vx, vz);
  if (vLen > 4) {
    dirX = -vx / vLen;
    dirY = (-vz / vLen) * (camera.zScale ?? Z_SCALE);
  }

  for (let i = 0; i < 4; i++) {
    const phase = (clock * 11 + i * 0.27) % 1;
    const yOff = -3 - i * 5;
    const startDist = 6 + phase * 10;
    const streakLen = 10;
    for (let s = 0; s < streakLen; s++) {
      const d = startDist + s;
      const px = Math.round(sx + dirX * d);
      const py = Math.round(sy + yOff + dirY * d);
      const col = i === 0 ? WEATHER_COL.sprintDust : WEATHER_COL.sprintWind;
      const a = (1 - phase * 0.45) * (1 - s / streakLen);
      putPixel(frame, px, py, col, Math.min(1, a * 1.15));
      if (i > 0 && s < 4) addLightPixel(frame, px, py, BUTTON_BLUE_RGB, a * 0.35);
    }
  }
  addGlow(frame, sx + dirX * 10, sy - 9, 14, BUTTON_BLUE_RGB, 0.24);
}
