import { makeWorld, makePlayer, stepPlayer, spawn } from './harness.mjs';
const DT = 1/60;
// Camp compositions from overworld.js (levelScale / elite)
const camps = {
  ec_west_glade: [['slime',1.0],['archer',1.0]],
  ec_island_ruins: [['ghost',1.25],['cultist',1.25,true]],
  ao_mine_camp: [['summoner',1.4,true],['archer',1.35],['skull',1.35]],
  fr_ruin_village: [['summoner',1.6,true],['slime',1.55],['skeleton',1.55]],
  sc_west_guard: [['ghost',1.9,true],['summoner',1.9,true]],
  tm_south_bog: [['ghost',1.9,true],['summoner',1.9,true]],
};
function run(campId, torment, mode, playerHp) {
  const { mgr, ctx } = makeWorld({ torment });
  const p = makePlayer(720, 470, { maxHp: playerHp });
  const spec = camps[campId];
  spec.forEach(([k, ls, el], i) => spawn(mgr, ctx, k, 820 + i * 30, 440 + i * 30, { levelScale: ls, elite: !!el }));
  for (const m of mgr.monsters) { m.maxHp = m.hp = 1e9; m.eliteShield = 0; }
  let t = 0, deathAt = null;
  const T = 60;
  let ang = Math.random() * 6.28;
  for (; t < T; t += DT) {
    p._t = t;
    let move = null;
    if (mode === 'stopgo') { const ph = t % 2.0; if (ph > 1.5) { if (ph - DT <= 1.5) ang = Math.random() * 6.28; move = { x: Math.cos(ang), z: Math.sin(ang) }; } }
    if (mode === 'strafe') { ang += DT * 0.9; move = { x: Math.cos(ang), z: Math.sin(ang) }; } if (mode === 'line') { const dir = Math.floor(t / 2) % 2 ? -1 : 1; move = { x: 0, z: dir }; }
    stepPlayer(p, DT, ctx, move);
    mgr.update(DT, p, ctx);
    if (deathAt === null && p.dmgTaken >= playerHp) deathAt = t;
  }
  const byKind = {};
  for (const h of p.hitLog) byKind[h.by] = (byKind[h.by] || 0) + h.dmg;
  const maxHit = Math.max(0, ...p.hitLog.map(h => h.dmg));
  return { campId, torment, mode, playerHp, dps: +(p.dmgTaken / T).toFixed(1), hits: p.hits, maxHit, ttd: deathAt === null ? '>60' : deathAt.toFixed(1), alive: mgr.monsters.length, byKind: JSON.stringify(byKind) };
}
const rows = [];
const hpFor = { ec_west_glade: 140, ec_island_ruins: 164, ao_mine_camp: 196, fr_ruin_village: 228, sc_west_guard: 260, tm_south_bog: 276 };
for (const c of Object.keys(camps)) for (const tor of [0, 3]) for (const mode of ['line']) {
  // average 5 seeds
  let agg = null; const runs = [];
  for (let s = 0; s < 5; s++) runs.push(run(c, tor, mode, hpFor[c]));
  const avg = (k) => +(runs.reduce((a, r) => a + Number(r[k]), 0) / runs.length).toFixed(1);
  const ttds = runs.map(r => r.ttd);
  rows.push({ camp: c, T: tor, mode, hp: hpFor[c], dps: avg('dps'), maxHit: Math.max(...runs.map(r=>r.maxHit)), ttd: ttds.join('/'), mobsEnd: avg('alive') });
}
console.table(rows);
