const P = '/Users/rheavictor/Code/apps/genesis-rpg/';
const { createFx, createFrame, stockActor } = await import(P + 'vendor/pixelfx/src/core/index.js');
const frame = createFrame(800, 450);
for (const p of ['impacts/hit-flash', 'shadow/dark-explosion', 'nature/acid-splash', 'spawn/poof', 'impacts/hit-spark', 'impacts/crit-hit', 'explosions/small-explosion']) {
  const m = await import(P + 'vendor/pixelfx/src/fx/' + p + '.js');
  const D = m.meta.duration; const N = Math.round(D * 60);
  let tot = 0, peak = 0;
  for (let rep = 0; rep < 4; rep++) {
    const fx = createFx(m, { x: 0, y: 0, seed: rep + 7, light: 0.36, side: 1, actor: stockActor(2) });
    for (let f = 0; f < N; f++) { fx.update(1 / 60); frame.ox = -400; frame.oy = -260; const t = performance.now(); fx.draw(frame, 'back'); fx.draw(frame, 'front'); const d = performance.now() - t; tot += d; if (rep > 0 && d > peak) peak = d; }
  }
  frame.ox = frame.oy = 0;
  console.log(p.padEnd(28), `dur=${D}s avg=${(tot / (N * 4) * 1000).toFixed(0)}us peak=${(peak * 1000).toFixed(0)}us  frame-seconds-of-cost=${(tot / 4).toFixed(1)}ms total`);
}
