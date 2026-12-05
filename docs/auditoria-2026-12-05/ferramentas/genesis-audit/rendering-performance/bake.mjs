const P = '/Users/rheavictor/Code/apps/genesis-rpg/';
const { createFx, createFrame, clearFrame } = await import(P + 'vendor/pixelfx/src/core/index.js');
const frame = createFrame(800, 450);
async function test(path, opts = {}) {
  const m = await import(P + 'vendor/pixelfx/src/fx/' + path + '.js');
  const [sw, sh] = m.meta.size, [ox, oy] = m.meta.origin, fps = m.meta.fps || 30, D = m.meta.duration;
  const nF = Math.round(D * fps);
  const t0 = performance.now();
  const frames = [];
  for (let i = 0; i < nF; i++) {
    const fx = createFx(m, { x: ox, y: oy, seed: 3, light: 0.38, ...opts });
    fx.update(i / fps);
    const f = createFrame(sw, sh, 0, 0);
    fx.draw(f, 'back'); fx.draw(f, 'front');
    frames.push(f);
  }
  const bakeMs = performance.now() - t0;
  // blit: opaque/alpha color overwrite where non-zero, light add
  function blit(f, dx, dy) {
    const C = frame.color, L = frame.light, W = frame.w;
    for (let y = 0; y < f.h; y++) { const py = dy + y; if (py < 0 || py >= frame.h) continue; const s = y * f.w, d = py * W;
      for (let x = 0; x < f.w; x++) { const px = dx + x; if (px < 0 || px >= W) continue; const c = f.color[s + x]; if (c) C[d + px] = c; const l = f.light[s + x];
        if (l & 0xffffff) { const dl = L[d + px]; const r = Math.min(255, (dl & 255) + (l & 255)), g = Math.min(255, ((dl >>> 8) & 255) + ((l >>> 8) & 255)), b = Math.min(255, ((dl >>> 16) & 255) + ((l >>> 16) & 255)); L[d + px] = 0xff000000 | (b << 16) | (g << 8) | r; } } }
  }
  for (let i = 0; i < 500; i++) blit(frames[i % nF], 300, 200);
  const t1 = performance.now();
  for (let i = 0; i < 5000; i++) blit(frames[i % nF], 300, 200);
  const us = (performance.now() - t1) / 5000 * 1000;
  // live cost for comparison
  const live = createFx(m, { x: 0, y: 0, seed: 3, light: 0.38, ...opts });
  for (let i = 0; i < 100; i++) { live.update(1 / 60); frame.ox = -300; frame.oy = -200; live.draw(frame, 'back'); live.draw(frame, 'front'); }
  const t2 = performance.now();
  for (let i = 0; i < 600; i++) { live.update(1 / 60); frame.ox = -300; frame.oy = -200; live.draw(frame, 'back'); live.draw(frame, 'front'); }
  const liveUs = (performance.now() - t2) / 600 * 1000; frame.ox = 0; frame.oy = 0;
  const bytes = nF * sw * sh * 8;
  console.log(path.padEnd(24), `frames=${nF} bake=${bakeMs.toFixed(0)}ms mem=${(bytes / 1e6).toFixed(2)}MB(untrimmed) live=${liveUs.toFixed(0)}us/frame baked-blit=${us.toFixed(1)}us/frame speedup=${(liveUs / us).toFixed(0)}x`);
}
for (const p of ['critters/flying-skull', 'critters/ghost', 'critters/slime', 'status/burning', 'holy/divine-shield', 'arcane/portal', 'fire/fireball', 'pickups/xp-orb']) await test(p);
