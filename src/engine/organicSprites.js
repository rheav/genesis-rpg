import { createFrame, composite, hex } from '../../vendor/pixelfx/src/core/index.js';
import { ORGANIC_MODEL_META, ORGANIC_HERO_IDS } from '../data/visualModels.js';
import { getWorkGrid } from './organicSprites/grid.js';
import { drawOrganicHeroToGrid } from './organicSprites/heroBuilder.js';
import { blitGridScaled } from './organicSprites/blit.js';
export { ORGANIC_MODEL_IDS, ORGANIC_MODEL_META, CLASS_MODEL_DESCRIPTIONS, ORGANIC_HERO_IDS } from '../data/visualModels.js';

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
