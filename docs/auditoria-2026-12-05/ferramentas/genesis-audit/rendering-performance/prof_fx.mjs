const P = '/Users/rheavictor/Code/apps/genesis-rpg/';
const core = await import(P + 'vendor/pixelfx/src/core/index.js');
const { createFx, createFrame } = core;
const mods = await Promise.all(['critters/flying-skull','critters/ghost','status/burning','explosions/small-explosion','holy/divine-shield','arcane/portal'].map(p => import(P + 'vendor/pixelfx/src/fx/' + p + '.js')));
const frame = createFrame(800, 450, 0, 0);
const fxs = mods.map((m, i) => createFx(m, { x: 0, y: 0, seed: i + 1, light: 0.38 }));
const t0 = performance.now();
for (let f = 0; f < 1500; f++) {
  for (const fx of fxs) { fx.update(1/60); frame.ox = -400; frame.oy = -260; fx.draw(frame, 'back'); fx.draw(frame, 'front'); }
}
console.log('ms', performance.now() - t0);
