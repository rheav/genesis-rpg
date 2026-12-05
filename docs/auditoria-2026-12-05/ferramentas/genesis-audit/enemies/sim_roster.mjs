import { makeWorld, makePlayer, stepPlayer, spawn } from './harness.mjs';
const kinds = ['skull','skeleton','cultist','archer','summoner','slime','ghost'];
const DT = 1/60, T = 60;
function run(kind, mode) {
  const { mgr, ctx, scene } = makeWorld();
  const p = makePlayer(720, 470);
  const m = spawn(mgr, ctx, kind, 820, 470);
  m.hp = m.maxHp = 1e9; // immortal so we can observe cadence
  let attacks = 0, lastPhase = null, windups = [];
  let ang = 0;
  for (let t = 0; t < T; t += DT) {
    p._t = t;
    let move = null;
    if (mode === 'strafe') { ang += DT * 0.9; move = { x: Math.cos(ang), z: Math.sin(ang) }; }
    stepPlayer(p, DT, ctx, move);
    mgr.update(DT, p, ctx);
    // summoner minions: keep them dead so we measure the caster alone
    for (const o of mgr.monsters) if (o.isSummoned) o.hp = 0;
    const st = m.attackState;
    if (st && st.phase === 'telegraph' && lastPhase !== 'telegraph') { attacks++; windups.push(st.duration); }
    lastPhase = st?.phase || null;
  }
  return { kind, mode, attacks, perMin: attacks, hits: p.hits, dmg: Math.round(p.dmgTaken), dps: +(p.dmgTaken / T).toFixed(2), hitRate: attacks ? +(p.hits / attacks).toFixed(2) : 0, windup: windups[0], speed: m.speed, hp1: null };
}
const rows = [];
for (const k of kinds) for (const mode of ['still', 'strafe']) rows.push(run(k, mode));
console.table(rows);
