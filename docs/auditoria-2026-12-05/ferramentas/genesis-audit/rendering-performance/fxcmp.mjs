const base = process.argv[2];
const { createFx, createFrame } = await import(base + '/core/index.js');
const frame = createFrame(800, 450);
const out = [];
for (const p of ['critters/flying-skull', 'critters/ghost', 'critters/slime', 'status/burning', 'explosions/small-explosion', 'shadow/dark-explosion', 'holy/divine-shield', 'arcane/portal', 'fire/fireball', 'melee/heavy-cleave']) {
  const m = await import(base + '/fx/' + p + '.js');
  const N = Math.round(m.meta.duration * 60);
  let tot = 0, n = 0;
  for (let rep = 0; rep < 5; rep++) { const fx = createFx(m, { x: 0, y: 0, seed: rep + 1, light: 0.38 }); for (let f = 0; f < N; f++) { fx.update(1 / 60); frame.ox = -400; frame.oy = -260; const t = performance.now(); fx.draw(frame, 'back'); fx.draw(frame, 'front'); if (rep > 0) { tot += performance.now() - t; n++; } } }
  out.push(`${p}=${(tot / n * 1000).toFixed(0)}`);
}
console.log(out.join(' '));
