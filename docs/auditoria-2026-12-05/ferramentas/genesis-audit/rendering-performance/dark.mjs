const P = '/Users/rheavictor/Code/apps/genesis-rpg/';
const { createFx, createFrame } = await import(P + 'vendor/pixelfx/src/core/index.js');
const m = await import(P + 'vendor/pixelfx/src/fx/shadow/dark-explosion.js');
const frame = createFrame(800, 450);
const N = Math.round(m.meta.duration * 60), REPS = 8;
const per = Array.from({ length: N }, () => []);
for (let rep = 0; rep < REPS; rep++) { const fx = createFx(m, { x: 0, y: 0, seed: rep + 7 }); for (let f = 0; f < N; f++) { fx.update(1 / 60); frame.ox = -400; frame.oy = -260; const t = performance.now(); fx.draw(frame, 'back'); fx.draw(frame, 'front'); per[f].push(performance.now() - t); } }
const med = per.map((a) => a.sort((x, y) => x - y)[a.length >> 1]);
const top = med.map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]).slice(0, 6);
console.log('median per-frame ms, worst frames:', top.map(([i, v]) => `f${i}(${(i / 60).toFixed(2)}s)=${v.toFixed(2)}`).join('  '));
console.log('median over lifetime ms:', (med.reduce((a, b) => a + b, 0) / N).toFixed(2), ' frames >2ms:', med.filter((v) => v > 2).length, 'of', N);
