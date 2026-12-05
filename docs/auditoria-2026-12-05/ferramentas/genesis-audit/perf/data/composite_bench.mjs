import { composite, createFrame } from '/Users/rheavictor/Code/apps/genesis-rpg/vendor/pixelfx/src/core/fx.js';
const W = 720, H = 450, n = W * H;
const f = createFrame(W, H); const bg = new Uint32Array(n); const out = new Uint8ClampedArray(n * 4);
for (let i = 0; i < n; i++) { bg[i] = 0xff336699; if (i % 7 === 0) f.color[i] = 0xff8899aa; if (i % 11 === 0) f.color[i] = 0x80112233; if (i % 13 === 0) f.light[i] = 0xff102030; }
function composite32(f, out8, bg, lightK) {
  const out = new Uint32Array(out8.buffer, out8.byteOffset, out8.length >> 2);
  const N = f.w * f.h, C = f.color, L = f.light;
  for (let i = 0; i < N; i++) {
    const c = C[i], l = L[i] & 0xffffff, ca = c >>> 24;
    if (ca === 255 && !l) { out[i] = c; continue; }
    if (ca === 0 && !l) { out[i] = bg[i] | 0xff000000; continue; }
    let r, g, b;
    if (ca === 255) { r = c & 255; g = (c >>> 8) & 255; b = (c >>> 16) & 255; }
    else { const k = bg[i], a = ca / 255, ia = 1 - a; r = (c & 255) * a + (k & 255) * ia; g = ((c >>> 8) & 255) * a + ((k >>> 8) & 255) * ia; b = ((c >>> 16) & 255) * a + ((k >>> 16) & 255) * ia; }
    if (l) { r += (l & 255) * lightK; g += ((l >>> 8) & 255) * lightK; b += ((l >>> 16) & 255) * lightK; }
    r = r > 255 ? 255 : r | 0; g = g > 255 ? 255 : g | 0; b = b > 255 ? 255 : b | 0;
    out[i] = 0xff000000 | (b << 16) | (g << 8) | r;
  }
}
const ref = new Uint8ClampedArray(n * 4); composite(f, ref, bg, 0.5); const o2 = new Uint8ClampedArray(n * 4); composite32(f, o2, bg, 0.5);
let maxDiff = 0; for (let i = 0; i < ref.length; i++) maxDiff = Math.max(maxDiff, Math.abs(ref[i] - o2[i]));
for (const [name, fn] of [['composite (vendor)', composite], ['composite32 (Uint32 view)', composite32]]) {
  for (let i = 0; i < 30; i++) fn(f, out, bg, 0.5);
  const t0 = performance.now(); for (let i = 0; i < 200; i++) fn(f, out, bg, 0.5); console.log(name, ((performance.now() - t0) / 200).toFixed(3), 'ms/frame');
}
console.log('max channel diff vs vendor:', maxDiff);
