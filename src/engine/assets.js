import { hex, clamp } from '../../vendor/pixelfx/src/core/index.js';

const MODULE_ROOT_URL = new URL('../../', import.meta.url);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const IS_LITTLE_ENDIAN = (() => {
  const buf = new ArrayBuffer(4);
  new Uint32Array(buf)[0] = 0x0a0b0c0d;
  return new Uint8Array(buf)[0] === 0x0d;
})();

const state = {
  loaded: false,
  loadingPromise: null,
  manifest: null,
  sheets: new Map(),
  sprites: new Map(),
  tilesets: new Map(),
  scaledCache: new Map(),
};

/**
 * Resolve a relative asset path (`./assets/...` or `assets/...`) against an explicit base URL,
 * this module's project root (`import.meta.url`), or `document.baseURI`.
 */
export function resolveAssetUrl(relPath, baseUrl) {
  const clean = String(relPath || '').replace(/^\.\//, '');
  if (/^(?:https?:|data:|blob:|file:)/i.test(clean)) return clean;
  if (baseUrl) return new URL(clean, baseUrl).href;
  if (MODULE_ROOT_URL && MODULE_ROOT_URL.href) {
    return new URL(clean, MODULE_ROOT_URL).href;
  }
  if (typeof document !== 'undefined' && document.baseURI) {
    return new URL(clean, document.baseURI).href;
  }
  return clean;
}

/**
 * Convert an RGBA byte array (ImageData.data layout: R, G, B, A) into a little-endian Uint32Array
 * matching pixelfx's `(a << 24) | (b << 16) | (g << 8) | r` format. Transparent pixels (a === 0)
 * are canonicalized to 0 so opaque/empty checks are fast.
 */
export function rgbaToUint32Buffer(rgba, w, h) {
  const total = w * h;
  const pixels = new Uint32Array(total);
  let opaque = true;
  let hasTranslucent = false;

  if (IS_LITTLE_ENDIAN && (rgba.byteOffset & 3) === 0 && rgba.byteLength >= total * 4) {
    const view = new Uint32Array(rgba.buffer, rgba.byteOffset, total);
    for (let i = 0; i < total; i++) {
      const px = view[i];
      const a = px >>> 24;
      if (a === 0) {
        pixels[i] = 0;
        opaque = false;
      } else if (a === 255) {
        pixels[i] = px;
      } else {
        pixels[i] = px;
        opaque = false;
        hasTranslucent = true;
      }
    }
  } else {
    for (let i = 0; i < total; i++) {
      const j = i * 4;
      const a = rgba[j + 3];
      if (a === 0) {
        pixels[i] = 0;
        opaque = false;
      } else {
        const px = ((a << 24) | (rgba[j + 2] << 16) | (rgba[j + 1] << 8) | rgba[j]) >>> 0;
        pixels[i] = px;
        if (a < 255) {
          opaque = false;
          hasTranslucent = true;
        }
      }
    }
  }

  return { w, h, pixels, opaque, hasTranslucent };
}

function getTrimBounds(sheet, rx, ry, rw, rh) {
  const { w: sw, pixels } = sheet;
  let minX = rw;
  let minY = rh;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < rh; y++) {
    const rowOff = (ry + y) * sw + rx;
    for (let x = 0; x < rw; x++) {
      if ((pixels[rowOff + x] >>> 24) > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX) return null;
  return { tx: minX, ty: minY, tw: maxX - minX + 1, th: maxY - minY + 1 };
}

function resolveAnchorOffset(dw, dh, tx, ty, rect, anchor, scale) {
  if (typeof rect.ax === 'number' && typeof rect.ay === 'number') {
    return {
      ax: Math.round((rect.ax - tx) * scale),
      ay: Math.round((rect.ay - ty) * scale),
    };
  }
  if (anchor === 'bottomCenter') return { ax: Math.round(dw * 0.5), ay: dh };
  if (anchor === 'center') return { ax: Math.round(dw * 0.5), ay: Math.round(dh * 0.5) };
  return { ax: 0, ay: 0 };
}

/**
 * Extract and optionally trim + nearest-neighbor prescale a rect from a raw sheet buffer.
 */
export function extractBuffer(sheet, rect, opts = {}) {
  const rx = Math.max(0, rect.x | 0);
  const ry = Math.max(0, rect.y | 0);
  const rw = Math.min(sheet.w - rx, rect.w | 0);
  const rh = Math.min(sheet.h - ry, rect.h | 0);
  const scale = opts.scale > 0 ? opts.scale : 1;
  const trim = opts.trim !== false;
  const anchor = opts.anchor || 'topLeft';

  if (rw <= 0 || rh <= 0) {
    return { w: 1, h: 1, pixels: new Uint32Array(1), opaque: false, hasTranslucent: false, ax: 0, ay: 0, scale };
  }

  let tx = 0;
  let ty = 0;
  let tw = rw;
  let th = rh;

  if (trim) {
    const bounds = getTrimBounds(sheet, rx, ry, rw, rh);
    if (!bounds) {
      return { w: 1, h: 1, pixels: new Uint32Array(1), opaque: false, hasTranslucent: false, ax: 0, ay: 0, scale };
    }
    tx = bounds.tx;
    ty = bounds.ty;
    tw = bounds.tw;
    th = bounds.th;
  }

  const sx0 = rx + tx;
  const sy0 = ry + ty;
  const dw = scale === 1 ? tw : Math.max(1, Math.round(tw * scale));
  const dh = scale === 1 ? th : Math.max(1, Math.round(th * scale));
  const out = new Uint32Array(dw * dh);
  const src = sheet.pixels;
  const sw = sheet.w;

  let opaque = true;
  let hasTranslucent = false;

  if (dw === tw && dh === th) {
    for (let y = 0; y < dh; y++) {
      const sOff = (sy0 + y) * sw + sx0;
      const dOff = y * dw;
      for (let x = 0; x < dw; x++) {
        const px = src[sOff + x];
        out[dOff + x] = px;
        const a = px >>> 24;
        if (a === 0) opaque = false;
        else if (a < 255) {
          opaque = false;
          hasTranslucent = true;
        }
      }
    }
  } else {
    for (let dy = 0; dy < dh; dy++) {
      const sy = sy0 + (((dy * th) / dh) | 0);
      const sRow = sy * sw + sx0;
      const dRow = dy * dw;
      for (let dx = 0; dx < dw; dx++) {
        const sx = ((dx * tw) / dw) | 0;
        const px = src[sRow + sx];
        out[dRow + dx] = px;
        const a = px >>> 24;
        if (a === 0) opaque = false;
        else if (a < 255) {
          opaque = false;
          hasTranslucent = true;
        }
      }
    }
  }

  const { ax, ay } = resolveAnchorOffset(dw, dh, tx, ty, rect, anchor, scale);
  return { w: dw, h: dh, pixels: out, opaque, hasTranslucent, ax, ay, scale };
}

/**
 * Nearest-neighbor rescale of an existing pixel buffer `{ w, h, pixels, ax, ay }`.
 */
export function scaleBufferNearest(buf, scale = 1) {
  if (!buf || !buf.pixels || scale <= 0 || scale === 1) return buf;
  const dw = Math.max(1, Math.round(buf.w * scale));
  const dh = Math.max(1, Math.round(buf.h * scale));
  const out = new Uint32Array(dw * dh);
  const src = buf.pixels;
  const sw = buf.w;
  const sh = buf.h;

  for (let dy = 0; dy < dh; dy++) {
    const sy = ((dy * sh) / dh) | 0;
    const sRow = sy * sw;
    const dRow = dy * dw;
    for (let dx = 0; dx < dw; dx++) {
      out[dRow + dx] = src[sRow + (((dx * sw) / dw) | 0)];
    }
  }

  return {
    w: dw,
    h: dh,
    pixels: out,
    opaque: buf.opaque,
    hasTranslucent: buf.hasTranslucent,
    ax: Math.round((buf.ax ?? 0) * scale),
    ay: Math.round((buf.ay ?? 0) * scale),
    scale: (buf.scale ?? 1) * scale,
  };
}

function createScratchCanvas(w, h) {
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  throw new Error('No 2D canvas available in this environment to decode PNG images.');
}

async function decodeImageBrowser(url, scratch) {
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.decoding = 'sync';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Failed to load image asset: ${url}`));
    el.src = url;
  });

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!scratch.canvas) {
    scratch.canvas = createScratchCanvas(w, h);
    scratch.ctx = scratch.canvas.getContext('2d', { willReadFrequently: true });
  } else if (scratch.canvas.width !== w || scratch.canvas.height !== h) {
    scratch.canvas.width = w;
    scratch.canvas.height = h;
  }

  const ctx = scratch.ctx;
  ctx.imageSmoothingEnabled = false;
  ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, w, h);
  return rgbaToUint32Buffer(imageData.data, w, h);
}

function resolveRequestedScale(id, entry, options) {
  if (options.scales && typeof options.scales[id] === 'number') return options.scales[id];
  if (typeof options.scale === 'function') return options.scale(id, entry);
  if (typeof options.scale === 'number') return options.scale;
  return entry.scaleHint > 0 ? entry.scaleHint : 1;
}

function buildTilesetRecord(setId, def, sheet, scale) {
  const tiles = new Array(def.cols * def.rows);
  const named = {};
  for (let r = 0; r < def.rows; r++) {
    for (let c = 0; c < def.cols; c++) {
      const rect = {
        x: (def.offsetX || 0) + c * def.cellW,
        y: (def.offsetY || 0) + r * def.cellH,
        w: def.cellW,
        h: def.cellH,
      };
      const buf = extractBuffer(sheet, rect, { scale, trim: false, anchor: def.anchor || 'topLeft' });
      buf.setId = setId;
      buf.col = c;
      buf.row = r;
      tiles[r * def.cols + c] = buf;
    }
  }
  if (def.tiles) {
    for (const [name, coords] of Object.entries(def.tiles)) {
      if (Array.isArray(coords) && coords.length >= 2) {
        named[name] = coords[1] * def.cols + coords[0];
      }
    }
  }
  return { id: setId, def, sheet, scale, tiles, named };
}

function buildSpriteRecord(id, def, sheet, scale) {
  const frames = def.frames.map((fr, idx) => {
    const buf = extractBuffer(sheet, fr, {
      scale,
      trim: def.trim !== false,
      anchor: def.anchor || 'bottomCenter',
    });
    buf.id = id;
    buf.frameIdx = idx;
    return buf;
  });
  return { id, def, sheet, scale, frames };
}

/**
 * Load `assets/manifest.json` and decode all referenced PNGs into fast little-endian Uint32Array
 * sprite & tile pixel buffers matching `pixelfx`'s `frame.color` layout.
 */
export async function loadAllAssets(options = {}) {
  if (state.loaded && !options.force && !options.manifest && !options.scale && !options.scales && !options.only) {
    return getAssetRegistryView();
  }
  if (state.loadingPromise && !options.force && !options.manifest) {
    return state.loadingPromise;
  }

  const run = async () => {
    const baseUrl = options.baseUrl;
    let manifest = options.manifest;
    if (!manifest) {
      const manifestUrl = resolveAssetUrl('./assets/manifest.json', baseUrl);
      const res = await fetch(manifestUrl);
      if (!res.ok) {
        throw new Error(`Failed to fetch assets/manifest.json (${res.status}) from ${manifestUrl}`);
      }
      manifest = await res.json();
    }

    const wantedSprites = options.sprites ? new Set(options.sprites) : null;
    const wantedTilesets = options.tilesets ? new Set(options.tilesets) : null;

    const neededFiles = new Set();
    for (const [setId, def] of Object.entries(manifest.tilesets || {})) {
      if (!wantedTilesets || wantedTilesets.has(setId)) neededFiles.add(def.file);
    }
    for (const [id, def] of Object.entries(manifest.sprites || {})) {
      if (!wantedSprites || wantedSprites.has(id)) neededFiles.add(def.file);
    }

    const scratch = { canvas: null, ctx: null };
    const loader = options.loadImage || ((url) => decodeImageBrowser(url, scratch));
    const sheets = new Map();

    await Promise.all(
      Array.from(neededFiles).map(async (relFile) => {
        const url = resolveAssetUrl(relFile, baseUrl);
        const raw = await loader(url, relFile);
        const sheet = raw?.pixels instanceof Uint32Array
          ? raw
          : rgbaToUint32Buffer(raw.data, raw.width, raw.height);
        sheets.set(relFile, sheet);
      })
    );

    state.manifest = manifest;
    state.sheets = sheets;
    state.sprites = new Map();
    state.tilesets = new Map();
    state.scaledCache = new Map();

    for (const [setId, def] of Object.entries(manifest.tilesets || {})) {
      if (wantedTilesets && !wantedTilesets.has(setId)) continue;
      const sheet = sheets.get(def.file);
      if (!sheet) continue;
      const scale = resolveRequestedScale(setId, def, options);
      state.tilesets.set(setId, buildTilesetRecord(setId, def, sheet, scale));
    }

    for (const [id, def] of Object.entries(manifest.sprites || {})) {
      if (wantedSprites && !wantedSprites.has(id)) continue;
      const sheet = sheets.get(def.file);
      if (!sheet) continue;
      const scale = resolveRequestedScale(id, def, options);
      state.sprites.set(id, buildSpriteRecord(id, def, sheet, scale));
    }

    state.loaded = true;
    return getAssetRegistryView();
  };

  if (!options.manifest && !options.force) {
    state.loadingPromise = run().finally(() => {
      state.loadingPromise = null;
    });
    return state.loadingPromise;
  }

  return run();
}

function getAssetRegistryView() {
  return {
    loaded: state.loaded,
    manifest: state.manifest,
    sheets: state.sheets,
    sprites: state.sprites,
    tilesets: state.tilesets,
    spriteCount: state.sprites.size,
    tilesetCount: state.tilesets.size,
    getSprite,
    getTile,
    hasSprite,
    hasTile,
    blitBuffer,
  };
}

export function isAssetsLoaded() {
  return state.loaded;
}

export function getManifest() {
  return state.manifest;
}

export function hasSprite(id) {
  return state.sprites.has(id);
}

export function hasTile(setId, col = 0, row = 0) {
  const ts = state.tilesets.get(setId);
  if (!ts) return false;
  if (typeof col === 'string') return ts.named[col] !== undefined;
  return col >= 0 && col < ts.def.cols && row >= 0 && row < ts.def.rows;
}

/**
 * Retrieve a pre-extracted sprite frame buffer `{ w, h, pixels, opaque, hasTranslucent, ax, ay }`.
 * Optional `scale` extracts and caches a clean nearest-neighbor variant from the original PNG sheet.
 */
export function getSprite(id, frameIdx = 0, scale) {
  const rec = state.sprites.get(id);
  if (!rec || rec.frames.length === 0) return null;
  const n = rec.frames.length;
  const idx = ((frameIdx | 0) % n + n) % n;

  if (scale === undefined || scale === null || scale === rec.scale) {
    return rec.frames[idx];
  }

  const key = `s:${id}:${idx}:${scale}`;
  let cached = state.scaledCache.get(key);
  if (!cached) {
    const fr = rec.def.frames[idx];
    cached = extractBuffer(rec.sheet, fr, {
      scale,
      trim: rec.def.trim !== false,
      anchor: rec.def.anchor || 'bottomCenter',
    });
    cached.id = id;
    cached.frameIdx = idx;
    state.scaledCache.set(key, cached);
  }
  return cached;
}

/**
 * Retrieve a pre-extracted tile buffer from `setId` by `(col, row)` or named tile key.
 * Optional `scale` extracts and caches a clean nearest-neighbor variant from the original PNG sheet.
 */
export function getTile(setId, col = 0, row = 0, scale) {
  const ts = state.tilesets.get(setId);
  if (!ts) return null;

  let c = col;
  let r = row;
  if (typeof col === 'string') {
    const flatIdx = ts.named[col];
    if (flatIdx === undefined) return null;
    c = flatIdx % ts.def.cols;
    r = (flatIdx / ts.def.cols) | 0;
  }

  if (c < 0 || c >= ts.def.cols || r < 0 || r >= ts.def.rows) return null;

  if (scale === undefined || scale === null || scale === ts.scale) {
    return ts.tiles[r * ts.def.cols + c];
  }

  const key = `t:${setId}:${c}:${r}:${scale}`;
  let cached = state.scaledCache.get(key);
  if (!cached) {
    const rect = {
      x: (ts.def.offsetX || 0) + c * ts.def.cellW,
      y: (ts.def.offsetY || 0) + r * ts.def.cellH,
      w: ts.def.cellW,
      h: ts.def.cellH,
    };
    cached = extractBuffer(ts.sheet, rect, { scale, trim: false, anchor: ts.def.anchor || 'topLeft' });
    cached.setId = setId;
    cached.col = c;
    cached.row = r;
    state.scaledCache.set(key, cached);
  }
  return cached;
}

function parseTint(opts) {
  let col = 0;
  let amt = 0;

  if (opts.flash) {
    if (typeof opts.flash === 'number') {
      col = 0xffffffff;
      amt = clamp(opts.flash, 0, 1);
    } else if (typeof opts.flash === 'object') {
      col = opts.flash.color !== undefined ? (typeof opts.flash.color === 'number' ? opts.flash.color >>> 0 : hex(opts.flash.color) >>> 0) : 0xffffffff;
      amt = clamp(opts.flash.amount ?? opts.flash.alpha ?? 0.85, 0, 1);
    }
  } else if (opts.tint !== undefined && opts.tint !== null) {
    col = typeof opts.tint === 'number' ? opts.tint >>> 0 : hex(opts.tint) >>> 0;
    amt = clamp(opts.tintAlpha ?? opts.flashAlpha ?? 0.6, 0, 1);
  }

  if (amt <= 0.004 || !col) return null;
  return {
    r: col & 255,
    g: (col >>> 8) & 255,
    b: (col >>> 16) & 255,
    w: amt,
  };
}

function blendPixelOver(dst, sr, sg, sb, sa) {
  if (sa <= 0) return dst;
  if (sa >= 255) return ((255 << 24) | (sb << 16) | (sg << 8) | sr) >>> 0;
  const da = dst >>> 24;
  if (da === 0) return ((sa << 24) | (sb << 16) | (sg << 8) | sr) >>> 0;

  if (da === 255) {
    const fa = sa / 255;
    const inv = 1 - fa;
    const r = ((sr * fa + (dst & 255) * inv) + 0.5) | 0;
    const g = ((sg * fa + ((dst >>> 8) & 255) * inv) + 0.5) | 0;
    const b = ((sb * fa + ((dst >>> 16) & 255) * inv) + 0.5) | 0;
    return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }

  const fa = sa / 255;
  const daNorm = da / 255;
  const oa = fa + daNorm * (1 - fa);
  if (oa <= 0.004) return 0;
  const k = fa / oa;
  const invK = 1 - k;
  const r = ((sr * k + (dst & 255) * invK) + 0.5) | 0;
  const g = ((sg * k + ((dst >>> 8) & 255) * invK) + 0.5) | 0;
  const b = ((sb * k + ((dst >>> 16) & 255) * invK) + 0.5) | 0;
  const a = ((oa * 255) + 0.5) | 0;
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/**
 * Fast row-by-row blit of an extracted buffer `{ w, h, pixels, opaque, hasTranslucent, ax, ay }`
 * onto a `pixelfx` Frame `{ w, h, color, light? }`, with clipping, flipX, alpha, and flash/tint.
 */
export function blitBuffer(frame, buf, sx, sy, opts = {}) {
  if (!frame || !frame.color || !buf || !buf.pixels) return;
  const alpha = opts.alpha ?? 1;
  if (alpha <= 0.005) return;

  const bw = buf.w;
  const bh = buf.h;
  const fw = frame.w;
  const fh = frame.h;
  const flipX = Boolean(opts.flipX);

  let ax = buf.ax ?? 0;
  let ay = buf.ay ?? 0;
  if (opts.anchor === 'topLeft') {
    ax = 0;
    ay = 0;
  } else if (opts.anchor === 'center') {
    ax = Math.round(bw * 0.5);
    ay = Math.round(bh * 0.5);
  } else if (opts.anchor === 'bottomCenter') {
    ax = Math.round(bw * 0.5);
    ay = bh;
  }

  const effectiveAx = flipX && opts.anchor !== 'topLeft' ? bw - ax : ax;
  const dx0 = Math.round(sx - effectiveAx);
  const dy0 = Math.round(sy - ay);

  const xStart = dx0 < 0 ? -dx0 : 0;
  const xEnd = dx0 + bw > fw ? fw - dx0 : bw;
  if (xStart >= xEnd) return;

  const yStart = dy0 < 0 ? -dy0 : 0;
  const yEnd = dy0 + bh > fh ? fh - dy0 : bh;
  if (yStart >= yEnd) return;

  const C = frame.color;
  const L = opts.clearLight === false ? null : frame.light || null;
  const src = buf.pixels;
  const tint = parseTint(opts);
  const fullAlpha = alpha >= 0.995;

  // Path 1: Solid opaque buffer, no flip, no tint, full alpha -> direct subarray copy per row
  if (buf.opaque && !flipX && !tint && fullAlpha) {
    const copyLen = xEnd - xStart;
    for (let y = yStart; y < yEnd; y++) {
      const sOff = y * bw + xStart;
      const dOff = (dy0 + y) * fw + dx0 + xStart;
      if (xStart === 0 && copyLen === bw) {
        C.set(src.subarray(sOff, sOff + bw), dOff);
      } else {
        C.set(src.subarray(sOff, sOff + copyLen), dOff);
      }
      if (L) L.fill(0, dOff, dOff + copyLen);
    }
    return;
  }

  // Path 2: Binary alpha (0 or 255 only), no tint, full alpha -> zero-blend branchless copy
  if (!buf.hasTranslucent && !tint && fullAlpha) {
    for (let y = yStart; y < yEnd; y++) {
      const sRow = y * bw;
      const dRow = (dy0 + y) * fw + dx0;
      if (!flipX) {
        for (let x = xStart; x < xEnd; x++) {
          const px = src[sRow + x];
          if (px) {
            const di = dRow + x;
            C[di] = px;
            if (L) L[di] = 0;
          }
        }
      } else {
        for (let x = xStart; x < xEnd; x++) {
          const px = src[sRow + (bw - 1 - x)];
          if (px) {
            const di = dRow + x;
            C[di] = px;
            if (L) L[di] = 0;
          }
        }
      }
    }
    return;
  }

  // Path 3: General path (translucent shadow pixels, alpha fade, flash/tint, dither, flipX)
  const useDither = Boolean(opts.dither) && !fullAlpha;
  const tr = tint ? tint.r : 0;
  const tg = tint ? tint.g : 0;
  const tb = tint ? tint.b : 0;
  const tw = tint ? tint.w : 0;
  const invW = 1 - tw;

  for (let y = yStart; y < yEnd; y++) {
    const sRow = y * bw;
    const py = dy0 + y;
    const dRow = py * fw + dx0;
    const bayerRow = (py & 3) << 2;

    for (let x = xStart; x < xEnd; x++) {
      const px = src[sRow + (flipX ? bw - 1 - x : x)];
      if (!px) continue;

      let sa = px >>> 24;
      if (sa === 0) continue;

      const gx = dx0 + x;
      if (useDither && alpha <= BAYER[bayerRow | (gx & 3)]) continue;
      if (!useDither && !fullAlpha) sa = (sa * alpha + 0.5) | 0;
      if (sa <= 0) continue;

      let sr = px & 255;
      let sg = (px >>> 8) & 255;
      let sb = (px >>> 16) & 255;
      if (tint) {
        sr = (sr * invW + tr * tw + 0.5) | 0;
        sg = (sg * invW + tg * tw + 0.5) | 0;
        sb = (sb * invW + tb * tw + 0.5) | 0;
      }

      const di = dRow + x;
      if (sa >= 255) {
        C[di] = ((255 << 24) | (sb << 16) | (sg << 8) | sr) >>> 0;
        if (L) L[di] = 0;
      } else {
        C[di] = blendPixelOver(C[di], sr, sg, sb, sa);
      }
    }
  }
}
