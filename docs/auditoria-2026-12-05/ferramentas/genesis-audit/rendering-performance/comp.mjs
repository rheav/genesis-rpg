const P = '/Users/rheavictor/Code/apps/genesis-rpg/';
const { createFrame, composite, createFx } = await import(P + 'vendor/pixelfx/src/core/index.js');
const W = 800, H = 450, N = W * H;
const f = createFrame(W, H);
const bg = new Uint32Array(N); for (let i = 0; i < N; i++) bg[i] = 0xff000000 | ((i * 2654435761) & 0x3f3f3f);
// realistic occupancy: ~12% opaque sprite pixels, ~3% translucent shadows, ~8% light
for (let i = 0; i < N; i++) { const r = (i * 2246822519 >>> 0) % 100; if (r < 12) f.color[i] = 0xff8090a0; else if (r < 15) f.color[i] = (110 << 24) | 0x100608; if (r >= 90 && r < 98) f.light[i] = 0xff203040; }
const out = new Uint8ClampedArray(N * 4);
const out32 = new Uint32Array(out.buffer);
function fast(fr, o8, o32, bg, lightK) {
  const C = fr.color, L = fr.light, n = fr.w * fr.h;
  for (let i = 0; i < n; i++) {
    const c = C[i], l = L[i] & 0xffffff;
    if (l === 0) {
      if (c === 0) { o32[i] = bg[i] | 0xff000000; continue; }
      if ((c >>> 24) === 255) { o32[i] = c; continue; }
    }
    // rare path: translucent and/or lit — same math as vendor composite
    const ca = c >>> 24, k = bg[i];
    let r, g, b;
    if (ca === 255) { r = c & 255; g = (c >>> 8) & 255; b = (c >>> 16) & 255; }
    else { const fa = ca / 255, ia = 1 - fa; r = (c & 255) * fa + (k & 255) * ia; g = ((c >>> 8) & 255) * fa + ((k >>> 8) & 255) * ia; b = ((c >>> 16) & 255) * fa + ((k >>> 16) & 255) * ia; }
    if (l) { r += (l & 255) * lightK; g += ((l >>> 8) & 255) * lightK; b += ((l >>> 16) & 255) * lightK; }
    r = r > 255 ? 255 : r | 0; g = g > 255 ? 255 : g | 0; b = b > 255 ? 255 : b | 0;
    o32[i] = 0xff000000 | (b << 16) | (g << 8) | r;
  }
}
function bench(name, fn, it = 600) { for (let i = 0; i < 100; i++) fn(); const t = performance.now(); for (let i = 0; i < it; i++) fn(); console.log(name.padEnd(50), ((performance.now() - t) / it).toFixed(3), 'ms'); }
bench('vendor composite (realistic occupancy)', () => composite(f, out, bg, 0.45));
const ref = out.slice();
bench('uint32 fast-path composite (same occupancy)', () => fast(f, out, out32, bg, 0.45));
let diff = 0; for (let i = 0; i < out.length; i++) if (Math.abs(out[i] - ref[i]) > 1) diff++;
console.log('bytes differing by >1 vs vendor:', diff, 'of', out.length);
f.color.fill(0); f.light.fill(0);
// coherent occupancy: 60 blobs 24x40 opaque + shadows, light discs
for (let b = 0; b < 60; b++) { const x0 = (b * 97) % 760, y0 = (b * 53) % 400; for (let y = y0; y < y0 + 40; y++) for (let x = x0; x < x0 + 24; x++) f.color[y * W + x] = 0xff8090a0; for (let y = y0 + 40; y < y0 + 44; y++) for (let x = x0 - 2; x < x0 + 26; x++) f.color[y * W + x] = (110 << 24) | 0x100608; }
for (let b = 0; b < 30; b++) { const cx = (b * 131) % 780, cy = (b * 71) % 430; for (let y = cy - 15; y < cy + 15; y++) for (let x = cx - 15; x < cx + 15; x++) if (x >= 0 && y >= 0 && x < W && y < H) f.light[y * W + x] = 0xff203040; }
bench('vendor composite (coherent scene)', () => composite(f, out, bg, 0.45));
bench('uint32 fast-path composite (coherent scene)', () => fast(f, out, out32, bg, 0.45));
f.color.fill(0); f.light.fill(0);
bench('vendor composite (empty frame)', () => composite(f, out, bg, 0.45));
bench('uint32 fast-path composite (empty frame)', () => fast(f, out, out32, bg, 0.45));
