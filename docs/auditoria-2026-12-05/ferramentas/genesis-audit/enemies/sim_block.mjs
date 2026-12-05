import { makeWorld, makePlayer, stepPlayer, spawn } from './harness.mjs';
const DT = 1/60, T = 60;
// Pack of 5 melee/ranged at T3 surrounding a stationary player; compare guard vs no guard.
function run(mult, iframe, label) {
  let total = 0, hits = 0;
  for (let s = 0; s < 6; s++) {
    const { mgr, ctx } = makeWorld({ torment: 3 });
    const p = makePlayer(720, 470, { iframes: iframe });
    const orig = p.takeDamage; p.takeDamage = (d, ...a) => orig(Math.max(1, Math.round(d * mult)), ...a);
    [['skeleton', 680, 470], ['skeleton', 760, 470], ['ghost', 720, 430], ['skull', 720, 510], ['archer', 900, 470]].forEach(([k, x, z]) => spawn(mgr, ctx, k, x, z, { levelScale: 1.55 }));
    for (const m of mgr.monsters) m.hp = m.maxHp = 1e9;
    for (let t = 0; t < T; t += DT) { p._t = t; stepPlayer(p, DT, ctx); mgr.update(DT, p, ctx); }
    total += p.dmgTaken; hits += p.hits;
  }
  return { mode: label, dps: +(total / 6 / T).toFixed(1), hitsPerMin: Math.round(hits / 6) };
}
const base = run(1, 0.58, 'sem guarda (i-frame 0.58s)');
const rows = [base, run(0.22, 0.25, 'Knight guarda frontal c/ stamina (x0.22, i-frame 0.25s)'), run(0.45, 0.25, 'Knight/Cleric guarda sem recurso (x0.45)'), run(0.55, 0.25, 'Mage/Necro guarda sem recurso (x0.55)'), run(0.65, 0.25, 'Knight guarda golpe por trás (x0.65)')];
for (const r of rows) r.vsNoGuard = +(r.dps / base.dps).toFixed(2);
console.table(rows);
