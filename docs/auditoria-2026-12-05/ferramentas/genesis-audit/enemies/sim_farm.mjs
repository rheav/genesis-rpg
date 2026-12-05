import { makeWorld, makePlayer, stepPlayer, spawn } from './harness.mjs';
import { xpRequiredForLevel } from './snap/src/game/upgrades.js';
const DT = 1/60, T = 300;
function run(ls, elite, torment) {
  const { mgr, ctx } = makeWorld({ torment });
  const p = makePlayer(600, 470);
  const s = spawn(mgr, ctx, 'summoner', 760, 470, { levelScale: ls, elite });
  s.hp = s.maxHp = 1e9; s.eliteShield = 0;
  let xp = 0, gold = 0, hearts = 0, kills = 0, gear = 0;
  for (let t = 0; t < T; t += DT) {
    p._t = t; stepPlayer(p, DT, ctx, null); p.invulnTimer = 99; // player ignores damage, just farms
    mgr.update(DT, p, ctx);
    for (const m of mgr.monsters) if (m.isSummoned && m.hp > 0) { m.hp = 0; kills++; }
    for (let i = mgr.pickups.length - 1; i >= 0; i--) { const pk = mgr.pickups[i]; if (pk.kind === 'xp') xp += pk.value; else if (pk.kind === 'coin') gold += pk.value; else if (pk.kind === 'heart') hearts++; else if (pk.kind === 'gear') gear++; mgr.pickups.splice(i, 1); }
  }
  return { summoner: `ls${ls}${elite ? ' elite' : ''} T${torment}`, killsPerMin: +(kills / (T / 60)).toFixed(1), xpPerMin: Math.round(xp / (T / 60)), goldPerMin: Math.round(gold / (T / 60)), heartsPerMin: +(hearts / (T / 60)).toFixed(1), gearPerMin: +(gear / (T / 60)).toFixed(2) };
}
console.table([run(1.4, true, 0), run(1.9, true, 0), run(1.9, true, 3)]);
console.log('xp to next level at L5/L10/L15:', xpRequiredForLevel(5), xpRequiredForLevel(10), xpRequiredForLevel(15));
