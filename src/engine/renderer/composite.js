// Same output as vendor/pixelfx composite(f, out, bg, lightK) for a Uint32Array bg, byte for byte, but unlit
// opaque and unlit empty pixels are written as one 32-bit word (most of a frame). Every other pixel runs the
// vendor's float math into the same Uint8ClampedArray, so rounding stays identical. Assumes little-endian.
export function compositeOpaque(f, out, bg, lightK) {
  const n = f.w * f.h, C = f.color, L = f.light;
  const out32 = new Uint32Array(out.buffer, out.byteOffset, n);
  for (let i = 0; i < n; i++) {
    const c = C[i], l = L[i] & 0xffffff;
    const ca = c >>> 24;
    if (l === 0) {
      if (ca === 255) { out32[i] = c; continue; }
      if (ca === 0) { out32[i] = (bg[i] | 0xff000000) >>> 0; continue; }
    }
    let r, g, b, a;
    if (ca === 255) {
      r = c & 255; g = (c >>> 8) & 255; b = (c >>> 16) & 255; a = 255;
    } else {
      const k = bg[i], fa = ca / 255;
      r = (c & 255) * fa + (k & 255) * (1 - fa); g = ((c >>> 8) & 255) * fa + ((k >>> 8) & 255) * (1 - fa);
      b = ((c >>> 16) & 255) * fa + ((k >>> 16) & 255) * (1 - fa); a = 255;
    }
    if (l) {
      // a is always 255 here (bg is never null), so the vendor's over-transparency branch cannot run
      r = Math.min(255, r + (l & 255) * lightK);
      g = Math.min(255, g + ((l >>> 8) & 255) * lightK);
      b = Math.min(255, b + ((l >>> 16) & 255) * lightK);
    }
    const j = i * 4;
    out[j] = r; out[j + 1] = g; out[j + 2] = b; out[j + 3] = a;
  }
  return out;
}
