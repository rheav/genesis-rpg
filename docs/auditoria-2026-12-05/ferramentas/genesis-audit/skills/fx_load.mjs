import { he, up, setRandom, makeTarget, makeWorld, stepWorld, makeInput, totalDamage } from './harness.mjs';
const DT = 1 / 60;
function load(h, key, mast) {
  setRandom('seeded');
  const player = he.createPlayer(h, 400, 220);
  if (mast) { player.masteries = { [up.MASTERY_BY_ID[mast].tier]: mast }; player.syncSkillStats(); }
  const targets = []; for (let i = 0; i < 20; i++) targets.push(makeTarget(440 + (i % 5) * 22, 190 + Math.floor(i / 5) * 18));
  const world = makeWorld(player, targets);
  const input = makeInput(480, 220);
  const acc = { dot: 0 };
  let peakWorld = 0, peakMonFx = 0, spawned = 0, frames = 0, ms = 0, worst = 0;
  const origPush = world.mgr.worldFx.push.bind(world.mgr.worldFx);
  world.mgr.worldFx.push = (...a) => { spawned += a.length; return origPush(...a); };
  player.resource = 999;
  player.triggerAction(key, world.ctx, input);
  for (let t = 0; t < 3; t += DT) {
    const t0 = performance.now();
    stepWorld(world, player, input, DT, acc);
    const d = performance.now() - t0; ms += d; worst = Math.max(worst, d); frames++;
    peakWorld = Math.max(peakWorld, world.mgr.worldFx.length);
    peakMonFx = Math.max(peakMonFx, targets.reduce((s, m) => s + m.fxList.length, 0));
  }
  return { name: player.skills.find((s) => s.key === key).name, spawned, peakWorld, peakMonFx, avg: (ms / frames).toFixed(2), worst: worst.toFixed(1) };
}
for (const [h, k, m] of [['paladin', '4', null], ['paladin', '3', 'radiant-hammers'], ['necromancer', '3', 'orbiting-death-skulls'], ['necromancer', '4', null], ['mage', '3', 'fire-tornado'], ['cleric', '4', null], ['ranger', '5', 'piercing-nova']]) {
  const r = load(h, k, m);
  console.log(`${h.padEnd(11)} ${r.name.padEnd(22)} 20 alvos/3s: worldFx criados ${r.spawned}, pico worldFx ${r.peakWorld}, pico fx em monstros ${r.peakMonFx}, sim CPU média ${r.avg}ms pior ${r.worst}ms`);
}
