import { makeWorld, makePlayer, stepPlayer } from './harness.mjs';
const DT = 1/60;
// reach makeBoss through syncWithScene on a dungeon scene
import { createDungeonScene } from './snap/src/world/dungeons.js';
function run(dungeon, mode, T = 90) {
  const { mgr, ctx, scene } = makeWorld({ dungeon });
  scene.vanguardSpawns = []; scene.gateUnlocked = true;
  mgr.syncWithScene(scene, ctx, null);
  mgr.timedEvents.length = 0;
  const boss = mgr.monsters.find(m => m.isBoss);
  boss.aggroed = true; boss.lastHitAge = 0;
  const p = makePlayer(boss.wx - 120, boss.wz + 120);
  const counts = {}; let last = null; const enrageAt = T / 2;
  let ang = 0;
  for (let t = 0; t < T; t += DT) {
    p._t = t; boss.lastHitAge = 0;
    if (t >= enrageAt && !boss.enraged) boss.hp = boss.maxHp * 0.49; else if (!boss.enraged) boss.hp = boss.maxHp;
    let move = null;
    const dx = p.wx - boss.wx, dz = p.wz - boss.wz, d = Math.hypot(dx, dz);
    if (mode === 'kite') { // keep 160-220 from boss, circling
      ang += DT * 0.7; const want = 190; const rx = dx / d, rz = dz / d;
      const radial = d < want - 20 ? 1 : d > want + 20 ? -1 : 0;
      move = { x: rx * radial + -rz * 0.9, z: rz * radial + rx * 0.9 }; const mm = Math.hypot(move.x, move.z) || 1; move.x /= mm; move.z /= mm;
    } else if (mode === 'melee') { // stay ~40 from boss, still when in range
      if (d > 45) move = { x: -dx / d, z: -dz / d };
    }
    stepPlayer(p, DT, ctx, move);
    mgr.update(DT, p, ctx);
    const st = boss.attackState;
    if (st && st.phase === 'telegraph' && last !== st) { const key = (t >= enrageAt ? 'P2:' : 'P1:') + st.pattern; counts[key] = (counts[key] || 0) + 1; }
    last = st;
  }
  const byPat = {}; for (const h of p.hitLog) byPat[h.by] = (byPat[h.by] || 0) + h.dmg;
  return { boss: boss.kind, mode, hp: boss.maxHp, dmgMult: boss.damageMult, dps: +(p.dmgTaken / T).toFixed(1), hits: p.hits, maxHit: Math.max(0, ...p.hitLog.map(h => h.dmg)), patterns: JSON.stringify(counts) };
}
const rows = [];
for (const dg of ['crypt_courtyard', 'frozen_catacombs', 'storm_sanctum']) for (const mode of ['melee', 'kite', 'still']) rows.push(run(dg, mode));
for (const r of rows) console.log(JSON.stringify(r));
