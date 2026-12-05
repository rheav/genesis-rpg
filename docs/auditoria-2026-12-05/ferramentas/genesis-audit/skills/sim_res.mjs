import { he, up, setRandom, makeTarget, makeWorld, stepWorld, makeInput, totalDamage } from './harness.mjs';
const DT = 1 / 60;
const HEROES = ['knight', 'mage', 'ranger', 'paladin', 'necromancer', 'cleric'];
const cfgArg = process.argv[2] || 'base';
function packAt(cx, cz, boss) { const o = { boss }; return [makeTarget(cx, cz, o), makeTarget(cx + 22, cz + 10), makeTarget(cx + 22, cz - 10), makeTarget(cx - 22, cz + 10), makeTarget(cx - 22, cz - 10)]; }
function rot(heroId, masteries, dist, pack, T = 60) {
  setRandom('seeded');
  const px = 500, pz = 220;
  const player = he.createPlayer(heroId, px, pz);
  if (masteries) { player.masteries = masteries; player.syncSkillStats(); }
  const cx = px + dist, cz = pz;
  const targets = pack ? packAt(cx, cz, true) : [makeTarget(cx, cz, { boss: true })];
  const world = makeWorld(player, targets);
  const input = makeInput(cx, cz);
  let mv = { moveX: 0, moveZ: 0 };
  input.getMoveVector = () => mv;
  const acc = { dot: 0 };
  const casts = { '1': 0, '3': 0, '4': 0, '5': 0 };
  let cc = 0, starved = 0, minRes = 1e9, waitRes = 0;
  for (let t = 0; t < T; t += DT) {
    {
      let done = false;
      for (const k of ['5', '4', '3']) {
        const s = player.skills.find((x) => x.key === k);
        if (s.cooldown <= 0.01 && player.resource >= s.cost) { if (player.triggerAction(k, world.ctx, input)) { casts[k]++; done = true; break; } }
      }
      if (!done) { if (player.triggerAction('1', world.ctx, input)) casts['1']++; }
    }
    { const dx = cx - player.wx, dz = cz - player.wz, dd = Math.hypot(dx, dz); mv = (!player.action && dd > dist + 12) ? { moveX: dx / dd, moveZ: dz / dd } : { moveX: 0, moveZ: 0 }; }
    for (const k of ['3','4','5']) { const sl = player.skills.find((x) => x.key === k); if (sl.cooldown <= 0.01 && player.resource < sl.cost) waitRes += DT; }
    stepWorld(world, player, input, DT, acc);
    minRes = Math.min(minRes, player.resource);
    const m = targets[0];
    if (m.statusesMap.stunned || (m.statusesMap.frozen && m.statusesMap.frozen.solidTimer > 0)) cc += DT;
  }
  const tot = totalDamage(targets);
  return { minRes, waitRes, dps: tot / T, dotShare: acc.dot / Math.max(1, tot), casts, ccUptime: cc / T, starved: starved / T };
}
const combos = (h) => {
  const ms = up.MASTERY_BRANCHES[h];
  if (cfgArg === 'base') return [['base', null]];
  const out = [];
  for (const a of ms[5]) for (const b of ms[10]) out.push([a.id + '+' + b.id, { 5: a.id, 10: b.id }]);
  return out;
};
const res = [];
for (const h of HEROES) for (const [label, m] of combos(h)) {
  let bS = null, bP = null;
  for (const d of [30, 70, 140]) {
    const s = rot(h, m, d, false); if (!bS || s.dps > bS.dps) bS = { ...s, d };
    const p = rot(h, m, d, true); if (!bP || p.dps > bP.dps) bP = { ...p, d };
  }
  res.push({ minRes: Math.round(bS.minRes), waitRes: +bS.waitRes.toFixed(2), hero: h, label, single: +bS.dps.toFixed(1), dS: bS.d, dotS: +(bS.dotShare * 100).toFixed(0), pack: +bP.dps.toFixed(1), dP: bP.d, dotP: +(bP.dotShare * 100).toFixed(0), cc: +(bS.ccUptime * 100).toFixed(0), casts: bS.casts });
  console.error(h, label, 'done');
}
console.log(JSON.stringify(res));
