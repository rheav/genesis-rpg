import { he, up, setRandom, makeTarget, makeWorld, stepWorld, makeInput, totalDamage } from './harness.mjs';
const DT = 1 / 60;
function reach(h, key, mast, stacks) {
  setRandom('nocrit');
  const player = he.createPlayer(h, 300, 220);
  for (let i = 0; i < stacks; i++) player.applyUpgrade('titan-aoe', {});
  if (mast) { player.masteries = { [up.MASTERY_BY_ID[mast].tier]: mast }; player.syncSkillStats(); }
  const aimX = 600, aimZ = 220;
  const targets = []; for (let dx = 0; dx <= 600; dx += 10) targets.push(makeTarget(aimX + dx, aimZ));
  const world = makeWorld(player, targets);
  const input = makeInput(aimX, aimZ);
  player.resource = 999;
  player.triggerAction(key, world.ctx, input);
  const acc = { dot: 0 };
  for (let t = 0; t < 3.2; t += DT) stepWorld(world, player, input, DT, acc);
  let maxDx = -1; for (const m of targets) if (m.hp < 1e7) maxDx = Math.max(maxDx, m.wx - aimX);
  return maxDx;
}
console.log('mods.aoeRadiusMult com 3x Titan AoE =', (1.25 ** 3).toFixed(3));
for (const [h, k, m, label] of [['paladin', '5', null, "Heaven's Wrath (raio pré-multiplicado + isAoe)"], ['cleric', '5', null, 'Judgement of Dawn (idem)'], ['mage', '5', null, 'Lightning Call (idem)']]) {
  const r0 = reach(h, k, m, 0), r3 = reach(h, k, m, 3);
  console.log(`${label.padEnd(48)} alcance horizontal do hit: ${r0}px -> ${r3}px com 3x Titan (x${(r3 / Math.max(1, r0)).toFixed(2)})`);
}
