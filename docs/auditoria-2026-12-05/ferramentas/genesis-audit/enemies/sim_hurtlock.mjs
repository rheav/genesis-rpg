import { makeWorld, makePlayer, stepPlayer, spawn } from './harness.mjs';
import { applyDamageToMonster } from './snap/src/game/skills.js';
const DT = 1/60, T = 30;
function run(kind, interval, kb) {
  const { mgr, ctx } = makeWorld();
  const p = makePlayer(720, 470);
  const m = spawn(mgr, ctx, kind, 760, 470); m.hp = m.maxHp = 1e9; m.maxPosture = 0;
  let acc = 0, completed = 0, started = 0, last = null;
  for (let t = 0; t < T; t += DT) {
    p._t = t; stepPlayer(p, DT, ctx, null);
    acc += DT;
    const d = Math.hypot(m.wx - p.wx, m.wz - p.wz);
    if (acc >= interval && d < 70) { acc = 0; applyDamageToMonster(m, 10, { player: null, fromWx: p.wx, fromWz: p.wz, knockback: kb, critChance: 0 }, ctx); }
    mgr.update(DT, p, ctx);
    const st = m.attackState;
    if (st && st.phase === 'telegraph' && last !== st) started++;
    if (last && last.phase === 'telegraph' && st !== last) {} 
    last = st;
  }
  return { kind, hitEvery: interval, knockback: kb, telegraphsStarted: started, playerHitsTaken: p.hits };
}
console.table([run('skeleton', 99, 90), run('skeleton', 0.4, 90), run('skeleton', 0.4, 0), run('skeleton', 0.2, 0), run('slime', 0.4, 90), run('ghost', 0.4, 90), run('skull', 0.4, 90)]);
