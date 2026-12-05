import { he, up, setRandom, makeTarget, makeWorld, stepWorld, makeInput, totalDamage } from './harness.mjs';
const DT = 1 / 60;
const HEROES = ['knight', 'mage', 'ranger', 'paladin', 'necromancer', 'cleric'];
function packAt(cx, cz) { return [makeTarget(cx, cz), makeTarget(cx + 22, cz + 10), makeTarget(cx + 22, cz - 10), makeTarget(cx - 22, cz + 10), makeTarget(cx - 22, cz - 10)]; }
function runOnce(heroId, key, mastery, dist, pack, window = 6.0, pre = null) {
  setRandom('nocrit');
  const px = 500, pz = 220;
  const player = he.createPlayer(heroId, px, pz);
  if (mastery) { player.masteries = { [up.MASTERY_BY_ID[mastery].tier]: mastery }; player.syncSkillStats(); }
  const cx = px + dist, cz = pz;
  const targets = pack ? packAt(cx, cz) : [makeTarget(cx, cz)];
  const world = makeWorld(player, targets);
  const input = makeInput(cx, cz);
  const acc = { dot: 0 };
  for (let i = 0; i < 10; i++) stepWorld(world, player, input, DT, acc); // settle
  for (const t of targets) { t.hp = 1e7; t.statusesMap = {}; }
  acc.dot = 0;
  if (pre) pre(player, targets, world);
  player.resource = player.maxResource;
  const slot = player.skills.find((s) => s.key === key);
  const ok = player.triggerAction(key, world.ctx, input);
  const act = player.action ? { cancelAt: player.action.cancelAt, duration: player.action.duration } : null;
  const inv = player.invulnTimer;
  let ccTime = 0;
  for (let t = 0; t < window; t += DT) {
    stepWorld(world, player, input, DT, acc);
    const m = targets[0];
    if (m.statusesMap.stunned || (m.statusesMap.frozen && m.statusesMap.frozen.solidTimer > 0)) ccTime += DT;
  }
  const tot = totalDamage(targets);
  return { ok, tot, dot: acc.dot, direct: tot - acc.dot, cd: key === '1' ? null : slot?.maxCooldown, cost: key === '1' ? 0 : slot?.cost, name: key === '1' ? 'basic' : slot?.name, act, inv, ccTime, dist };
}
const results = [];
for (const h of HEROES) {
  const ms = up.MASTERY_BRANCHES[h];
  const list = [['1', null], ['3', null], ['4', null], ['5', null]];
  for (const tier of [5, 10]) for (const m of ms[tier]) list.push([m.skillKey, m.id]);
  for (const [key, mastery] of list) {
    let bestS = null, bestP = null;
    for (const d of [30, 50, 80, 120, 170]) {
      const s = runOnce(h, key, mastery, d, false); if (!bestS || s.tot > bestS.tot) bestS = s;
      const p = runOnce(h, key, mastery, d, true); if (!bestP || p.tot > bestP.tot) bestP = p;
    }
    results.push({ hero: h, key, mastery, name: bestS.name, cd: bestS.cd, cost: bestS.cost, single: Math.round(bestS.tot), singleDot: Math.round(bestS.dot), pack5: Math.round(bestP.tot), dS: bestS.dist, dP: bestP.dist, lock: bestS.act?.cancelAt, dur: bestS.act?.duration, inv: +bestS.inv.toFixed(2), cc: +bestS.ccTime.toFixed(2) });
  }
}
console.log(JSON.stringify(results));
