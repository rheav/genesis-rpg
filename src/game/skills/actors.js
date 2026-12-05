import { READY, STAND, hex, posed } from '../../../vendor/pixelfx/src/core/index.js';
import * as hitFlashMod from '../../../vendor/pixelfx/src/fx/impacts/hit-flash.js';
import { snapYaw } from './world.js';

/**
 * Construct a pixelfx `actor` mask/pixels descriptor from a live 3D rig pose.
 * Used by `onBody: true` effects (`hit-flash`, `freeze`, `blink-out`, `burning`).
 */
export function buildActorFromPose(pose, paletteMap) {
  const r = posed(pose);
  if (!r || !r.n) {
    return buildBoxActor(20, 38, 0, -38, '#9aa4b8');
  }
  const x0 = r.x0;
  const y0 = r.y0;
  const w = Math.max(1, r.x1 - x0 + 1);
  const h = Math.max(1, r.y1 - y0 + 1);
  const maskData = new Uint8Array(w * h);
  const pixels = new Uint32Array(w * h);
  for (let i = 0; i < r.n; i++) {
    const lx = r.xs[i] - x0;
    const ly = r.ys[i] - y0;
    if (lx < 0 || ly < 0 || lx >= w || ly >= h) continue;
    const idx = ly * w + lx;
    maskData[idx] = 1;
    const raw = r.color[i] >>> 0;
    pixels[idx] = paletteMap ? paletteMap.get(raw) ?? raw : raw;
  }
  return {
    mask: { w, h, data: maskData },
    pixels,
    x: x0,
    y: y0,
    w,
    h,
    k: 2,
    head: [0, y0],
    chest: [0, Math.round(y0 + h * 0.42)],
  };
}

/**
 * Build a simple capsule/box `actor` mask for non-rig entities (dummy, flying skull).
 */
export function buildBoxActor(w, h, x = -Math.floor(w / 2), y = -h, tintHex = '#b8a078') {
  const maskData = new Uint8Array(w * h);
  const pixels = new Uint32Array(w * h);
  const col = hex(tintHex) >>> 0;
  const cx = (w - 1) * 0.5;
  const cy = (h - 1) * 0.5;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const nx = (px - cx) / (w * 0.5);
      const ny = (py - cy) / (h * 0.5);
      if (nx * nx + ny * ny <= 1.05) {
        const idx = py * w + px;
        maskData[idx] = 1;
        pixels[idx] = col;
      }
    }
  }
  return {
    mask: { w, h, data: maskData },
    pixels,
    x,
    y,
    w,
    h,
    k: 2,
    head: [0, y],
    chest: [0, Math.round(y + h * 0.5)],
  };
}

export function getActorDescForMonster(m) {
  if (m.kind === 'dummy') {
    return buildBoxActor(24, 44, -12, -44, '#c9a26c');
  }
  if (m.kind === 'skull') {
    return buildBoxActor(22, 22, -11, -48, '#efe2bf');
  }
  if (m.kind === 'slime') {
    return buildBoxActor(26, 22, -13, -22, '#47c752');
  }
  if (m.kind === 'ghost') {
    return buildBoxActor(22, 34, -11, -44, '#a3b8e2');
  }
  return buildActorFromPose(m.pose || { ...STAND, face: m.face }, m.paletteMap);
}

export function cleanPose(p, face, yaw = undefined) {
  if (Number.isFinite(yaw)) {
    const baseYaw = Number.isFinite(p?.yaw) ? p.yaw : 0;
    return {
      ...p,
      weapon: undefined,
      offWeapon: undefined,
      x: 0,
      y: 0,
      face: 1,
      yaw: snapYaw(yaw + baseYaw),
    };
  }
  return { ...p, weapon: undefined, offWeapon: undefined, x: 0, y: 0, face };
}

export const DEFENSE_POSES = {
  knight: {
    ...READY,
    crouch: 5,
    lean: 2,
    fx: 7,
    fy: -22,
    bx: 13,
    by: -24,
    armsFront: true,
    sa: -1.15,
    ffx: 8,
    fbx: -8,
  },
  mage: {
    turn: 0.9,
    crouch: 3,
    lean: 1,
    fx: -8,
    fy: -34,
    bx: 9,
    by: -34,
    ffx: -4,
    fbx: 5,
  },
  ranger: {
    ...READY,
    crouch: 6,
    lean: -2.2,
    fx: 8,
    fy: -23,
    bx: -6,
    by: -17,
    ffx: 7,
    fbx: -8,
    sa: -0.58,
  },
  paladin: {
    ...READY,
    crouch: 5,
    lean: 2,
    fx: 8,
    fy: -23,
    bx: 14,
    by: -24,
    armsFront: true,
    sa: -1.1,
    ffx: 8,
    fbx: -8,
  },
  necromancer: {
    turn: 0.9,
    crouch: 3.5,
    lean: 1.5,
    fx: -8,
    fy: -33,
    bx: 9,
    by: -33,
    ffx: -4,
    fbx: 5,
  },
  cleric: {
    turn: 1.0,
    crouch: 3,
    lean: 1,
    fx: -4,
    fy: -28,
    bx: 6,
    by: -28,
    armsFront: true,
    hy: 1,
    ffx: -4,
    fbx: 5,
  },
};

export const HURT_POSE_TRACK = hitFlashMod.act.poses;
