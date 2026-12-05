import { he, up, setRandom, makeTarget, makeWorld, stepWorld, makeInput, totalDamage } from './harness.mjs';
const DT = 1 / 60;
// 1) cooldownMult from upgrades
const p = he.createPlayer('necromancer', 500, 220);
const before = p.skills.map((s) => s.maxCooldown);
p.applyUpgrade('ossuary-synergy', {});
console.log('ossuary-synergy: mods.cooldownMult =', p.mods.cooldownMult, '| skill maxCooldown antes', before, 'depois', p.skills.map((s) => s.maxCooldown));
const c = he.createPlayer('cleric', 500, 220);
const cb = c.skills.map((s) => s.maxCooldown);
c.applyUpgrade('prism-devotion', {});
console.log('prism-devotion: mods.cooldownMult =', c.mods.cooldownMult, '| CD antes', cb, 'depois', c.skills.map((s) => s.maxCooldown));
// 2) stance multipliers
function dmgOf(h, stance, key) {
  setRandom('nocrit');
  const pl = he.createPlayer(h, 500, 220);
  pl.weaponStance = stance; pl.recomputeStats();
  const t = [makeTarget(540, 220)];
  const w = makeWorld(pl, t); const inp = makeInput(540, 220); const acc = { dot: 0 };
  pl.triggerAction(key, w.ctx, inp);
  for (let k = 0; k < 120; k++) stepWorld(w, pl, inp, DT, acc);
  return { direct: Math.round(totalDamage(t) - acc.dot), dmgMult: pl.dmgMult };
}
for (const [h, st, k] of [['cleric', 'holy_bow', '1'], ['cleric', 'censer', '1'], ['necromancer', 'scythe', '5'], ['necromancer', 'staff', '5'], ['necromancer', 'scythe', '1'], ['necromancer', 'staff', '1']]) {
  const r = dmgOf(h, st, k); console.log(`${h} stance=${st} key=${k}: dano direto ${r.direct} (player.dmgMult=${r.dmgMult})`);
}
// 3) DoT scaling with Plague Apothecary x2
function dot(h, ups, key) {
  setRandom('nocrit');
  const pl = he.createPlayer(h, 500, 220);
  for (const u of ups) pl.applyUpgrade(u, {});
  const t = [makeTarget(540, 220)];
  const w = makeWorld(pl, t); const inp = makeInput(540, 220); const acc = { dot: 0 };
  pl.triggerAction(key, w.ctx, inp);
  for (let k = 0; k < 360; k++) stepWorld(w, pl, inp, DT, acc);
  return { dot: Math.round(acc.dot), direct: Math.round(totalDamage(t) - acc.dot) };
}
console.log('Plague Miasma sem upgrades:', dot('necromancer', [], '4'), '| com 2x Plague Apothecary:', dot('necromancer', ['plague-apothecary', 'plague-apothecary'], '4'));
console.log('Skull Bolt sem upgrades:', dot('necromancer', [], '1'), '| com 2x Plague Apothecary:', dot('necromancer', ['plague-apothecary', 'plague-apothecary'], '1'));
