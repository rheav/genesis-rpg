const P = '/Users/rheavictor/Code/apps/genesis-rpg/';
const { createFrame, composite } = await import(P + 'vendor/pixelfx/src/core/index.js');
const W = 800, H = 450, N = W * H;
const f = createFrame(W, H);
const bg = new Uint32Array(N).fill(0xff203040);
const out = new Uint8ClampedArray(N * 4), out32 = new Uint32Array(out.buffer);
for (let b = 0; b < 60; b++) { const x0 = (b * 97) % 760, y0 = (b * 53) % 400; for (let y = y0; y < y0 + 40; y++) for (let x = x0; x < x0 + 24; x++) f.color[y * W + x] = 0xff8090a0; }
function fast(fr, o32, bg, lightK) {
  const C = fr.color, L = fr.light, n = fr.w * fr.h;
  for (let i = 0; i < n; i++) {
    const c = C[i], l = L[i] & 0xffffff;
    if (l === 0) { if (c === 0) { o32[i] = bg[i] | 0xff000000; continue; } if ((c >>> 24) === 255) { o32[i] = c; continue; } }
    const ca = c >>> 24, k = bg[i]; let r, g, b;
    if (ca === 255) { r = c & 255; g = (c >>> 8) & 255; b = (c >>> 16) & 255; }
    else { const fa = ca / 255, ia = 1 - fa; r = (c & 255) * fa + (k & 255) * ia; g = ((c >>> 8) & 255) * fa + ((k >>> 8) & 255) * ia; b = ((c >>> 16) & 255) * fa + ((k >>> 16) & 255) * ia; }
    if (l) { r += (l & 255) * lightK; g += ((l >>> 8) & 255) * lightK; b += ((l >>> 16) & 255) * lightK; }
    r = r > 255 ? 255 : r | 0; g = g > 255 ? 255 : g | 0; b = b > 255 ? 255 : b | 0;
    o32[i] = 0xff000000 | (b << 16) | (g << 8) | r;
  }
}
const which = process.argv[2];
for (let i = 0; i < 600; i++) which === 'fast' ? fast(f, out32, bg, 0.45) : composite(f, out, bg, 0.45);
