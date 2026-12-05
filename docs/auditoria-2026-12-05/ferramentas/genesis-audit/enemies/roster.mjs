import { makeWorld, spawn } from './harness.mjs';
const base = { skull: 14, ghost: 16, skeleton: 22, slime: 14, archer: 15, cultist: '16 bolt / 24 círculo', summoner: '17 bolt' };
for (const ls of [1.0, 1.9]) {
  const { mgr, ctx } = makeWorld({ torment: 0 });
  const out = [];
  for (const k of ['skull', 'skeleton', 'cultist', 'archer', 'summoner', 'slime', 'ghost']) { const m = spawn(mgr, ctx, k, 600, 400, { levelScale: ls }); out.push(`${k}: hp=${m.maxHp} spd=${m.speed} dmgMult=${m.damageMult} posture=${m.maxPosture}`); }
  console.log('levelScale', ls, '\n ', out.join('\n  '));
}
const { mgr, ctx } = makeWorld({ torment: 3 });
const v = spawn(mgr, ctx, 'ghost', 600, 400, { levelScale: 1.9, elite: true, affix: 'volatile' });
console.log('T3 elite volatile ghost ls1.9: hp', v.maxHp, 'dmgMult', v.damageMult, 'affixes', v.affixes, 'death blast =', Math.round(22 * v.damageMult), ' dash =', Math.round(16 * v.damageMult));
const { mgr: m0, ctx: c0 } = makeWorld({ torment: 0 });
const v0 = spawn(m0, c0, 'ghost', 600, 400, { levelScale: 1.9, elite: true, affix: 'volatile' });
console.log('T0 elite volatile ghost ls1.9: hp', v0.maxHp, 'dmgMult', v0.damageMult, 'death blast =', Math.round(22 * v0.damageMult));
