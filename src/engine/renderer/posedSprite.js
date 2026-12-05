import { clamp, hex, mix, posed, skeleton } from '../../../vendor/pixelfx/src/core/index.js';
import { ELEMENT_AURA, ENRAGE_RIM, GHOST_DEFAULT, SYMBOL_UINT32 } from './palette.js';
import { BAYER, addGlow, addLightPixel, putPixel, resolveSkin, tintColor, toUint32Color } from './pixel.js';
import { ORGANIC_HERO_IDS, renderOrganicHero } from '../organicSprites.js';
import { drawBackAttachments } from './gear/backAttachments.js';
import { drawFrontAttachments } from './gear/frontAttachments.js';

const PAL_CACHE = new WeakMap();

function normalizePaletteMap(paletteMap) {
  if (!paletteMap) return null;
  let norm = PAL_CACHE.get(paletteMap);
  if (norm) return norm;

  norm = new Map();
  if (paletteMap instanceof Map) {
    for (const [k, v] of paletteMap.entries()) {
      const ku = typeof k === 'string' && SYMBOL_UINT32[k] !== undefined ? SYMBOL_UINT32[k] : toUint32Color(k);
      const vu = toUint32Color(v);
      if (ku && vu) norm.set(ku, vu);
    }
  } else if (typeof paletteMap === 'object') {
    for (const [k, v] of Object.entries(paletteMap)) {
      let ku = 0;
      if (SYMBOL_UINT32[k] !== undefined) {
        ku = SYMBOL_UINT32[k];
      } else if (k.startsWith('#')) {
        ku = hex(k) >>> 0;
      } else {
        const num = Number(k);
        if (!Number.isNaN(num)) ku = num >>> 0;
      }
      const vu = toUint32Color(v);
      if (ku && vu) norm.set(ku, vu);
    }
  }

  PAL_CACHE.set(paletteMap, norm);
  return norm;
}

const YAW_STEPS = 24;
const YAW_STEP = (Math.PI * 2) / YAW_STEPS;

function normalizeSnappedYaw(rad) {
  let a = Math.round(rad / YAW_STEP) * YAW_STEP;
  a = ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  if (a <= -Math.PI + 1e-6) a = Math.PI;
  return Number(a.toFixed(6));
}

function resolveAim3D(whole) {
  const fwdX = Math.cos(whole);
  const fwdZ = Math.sin(whole);
  const rightX = -fwdZ;
  const rightZ = fwdX;
  const faceSign = fwdX >= -0.05 ? 1 : -1;
  return { whole, fwdX, fwdZ, rightX, rightZ, faceSign };
}

function resolveVisualOverrides(opts) {
  const gv = opts?.gearVisuals;
  if (!gv) return { weaponTint: 0, helmTint: 0, capeTint: 0, elemAura: null };
  return {
    weaponTint: gv.weaponTint ? toUint32Color(gv.weaponTint) : 0,
    helmTint: gv.helmTint ? toUint32Color(gv.helmTint) : 0,
    capeTint: gv.capeTint ? toUint32Color(gv.capeTint) : 0,
    elemAura: gv.auraElement ? ELEMENT_AURA[gv.auraElement] || null : null,
  };
}

export function blitPosed(frame, pose, sx, sy, opts = {}) {
  // Only heroId picks the organic hero: monsters reuse hero names as gear kinds (archer 'ranger', overlord 'knight')
  const heroKey = ORGANIC_HERO_IDS.has(opts.heroId) ? opts.heroId : null;
  if (heroKey) {
    renderOrganicHero(frame, sx, sy, { ...opts, pose, heroId: heroKey });
    return;
  }
  if (!pose) return;
  const alpha = opts.alpha ?? 1;
  if (alpha <= 0.005) return;

  const rawYaw = opts.yaw ?? pose.yaw;
  let whole;
  let poseForRig;
  if (typeof rawYaw === 'number' && Number.isFinite(rawYaw)) {
    whole = normalizeSnappedYaw(rawYaw);
    poseForRig = pose.yaw === whole && (pose.face ?? 1) === 1 ? pose : { ...pose, face: 1, yaw: whole };
  } else {
    const face = (opts.face ?? pose.face ?? 1) < 0 ? -1 : 1;
    whole = face < 0 ? Math.PI : 0;
    poseForRig = pose.face === face ? pose : { ...pose, face };
  }
  const r = posed(poseForRig);

  if (opts.ghost) {
    const ghostAlpha = typeof opts.ghost === 'object' ? (opts.ghost.alpha ?? 0.45) : (opts.alpha ?? 0.45);
    const gc = toUint32Color(opts.ghostColor ?? (typeof opts.ghost === 'object' ? opts.ghost.tint : null) ?? GHOST_DEFAULT) || GHOST_DEFAULT;
    const k = clamp(ghostAlpha, 0, 1);
    const r0 = (gc & 255) * k;
    const g0 = ((gc >>> 8) & 255) * k;
    const b0 = ((gc >>> 16) & 255) * k;
    const W = frame.w;
    const H = frame.h;
    for (let i = 0; i < r.n; i++) {
      const px = sx + r.xs[i];
      const py = sy + r.ys[i];
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const idx = py * W + px;
      const d = frame.light[idx];
      frame.light[idx] =
        (255 << 24) |
        (Math.min(255, ((d >>> 16) & 255) + b0) << 16) |
        (Math.min(255, ((d >>> 8) & 255) + g0) << 8) |
        Math.min(255, (d & 255) + r0);
    }
    return;
  }

  const normMap = normalizePaletteMap(opts.paletteMap);
  const skinInfo = resolveSkin(opts.skin, opts.skinAlpha);
  const hasGear = Boolean(opts.attachment);
  const joints = hasGear ? skeleton(poseForRig).joints : null;
  const vis = resolveVisualOverrides(opts);
  const aim3d = hasGear ? resolveAim3D(whole) : null;
  const gearOpts = hasGear ? { ...opts, face: aim3d.faceSign, _aim3d: aim3d, _skinInfo: skinInfo, _vis: vis } : null;

  if (joints) {
    drawBackAttachments(frame, poseForRig, joints, sx, sy, gearOpts);
  }

  const W = frame.w;
  const H = frame.h;
  const C = frame.color;
  const L = frame.light;
  const clock = opts.clock ?? 0;
  const enragePulse = opts.enraged ? (0.45 + 0.35 * Math.sin(clock * 9)) : 0;

  for (let i = 0; i < r.n; i++) {
    const px = sx + r.xs[i];
    const py = sy + r.ys[i];
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    if (alpha < 1 && alpha <= BAYER[((py & 3) << 2) | (px & 3)]) continue;

    let c = r.color[i] >>> 0;
    if (normMap) {
      const remapped = normMap.get(c);
      if (remapped !== undefined) c = remapped;
    }
    if (enragePulse > 0 && r.ink[i]) {
      c = mix(c, ENRAGE_RIM, enragePulse) >>> 0;
    }
    if (skinInfo) c = tintColor(c, skinInfo);

    const idx = py * W + px;
    C[idx] = c;
    L[idx] = 0;
  }

  if (opts.enraged) {
    addGlow(frame, sx, sy - 20, 24, ENRAGE_RIM & 0xffffff, 0.24 + enragePulse * 0.2);
  }

  if (joints) {
    drawFrontAttachments(frame, poseForRig, joints, sx, sy, gearOpts);
  }

  if (vis.elemAura) {
    const elem = vis.elemAura;
    addGlow(frame, sx, sy - 18, 22, elem.glow, 0.2 + 0.07 * Math.sin(clock * 6));
    for (let m = 0; m < 4; m++) {
      const a = clock * 3.1 + m * (Math.PI * 0.5);
      const mx = Math.round(sx + Math.cos(a) * 11);
      const my = Math.round(sy - 17 + Math.sin(a * 1.4) * 9);
      putPixel(frame, mx, my, (m & 1) === 0 ? elem.core : elem.edge, 0.85, skinInfo, false);
      addLightPixel(frame, mx, my, elem.glow, 0.45);
    }
  }
}
