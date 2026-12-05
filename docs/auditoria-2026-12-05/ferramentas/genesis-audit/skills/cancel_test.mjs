import { he, up, setRandom, makeTarget, makeWorld, stepWorld, makeInput, totalDamage } from './harness.mjs';
const DT = 1 / 60;
function run(h, key, mast, cancelAt, how) {
  setRandom('nocrit');
  const player = he.createPlayer(h, 500, 220);
  if (mast) { player.masteries = { [up.MASTERY_BY_ID[mast].tier]: mast }; player.syncSkillStats(); }
  const targets = [makeTarget(540, 220)];
  const world = makeWorld(player, targets);
  const input = makeInput(540, 220);
  const acc = { dot: 0 };
  const r0 = player.resource;
  player.triggerAction(key, world.ctx, input);
  const slot = player.skills.find((s) => s.key === key);
  let t = 0, did = false;
  while (t < 4) {
    if (!did && t >= cancelAt) {
      did = true;
      if (how === 'blink') { const mv = { getMoveVector: () => ({ moveX: 0, moveZ: 1 }) }; player.triggerAction('2', world.ctx, { ...input, ...mv }); }
      if (how === 'hit') player.takeDamage(10, 560, 220, world.ctx, null);
    }
    stepWorld(world, player, input, DT, acc); t += DT;
  }
  return { name: slot.name, dmg: Math.round(totalDamage(targets)), spent: r0 - player.resource, cd: slot.cooldown.toFixed(1), fx: player.fxList.filter((e) => e.tag === 'cast-charge').length };
}
for (const [h, k, m, at, how] of [['mage','3',null,0.1,'blink'],['mage','3','meteor-call',0.1,'blink'],['ranger','5',null,0.1,'blink'],['necromancer','5',null,0.1,'blink'],['cleric','3',null,0.2,'blink'],['knight','3',null,0.3,'hit'],['knight','3',null,0.9,'hit'],['paladin','5',null,0.2,'hit'],['mage','4',null,0.2,'hit']]) {
  const ref = run(h, k, m, 99, 'none');
  const c = run(h, k, m, at, how);
  console.log(`${h.padEnd(11)} ${c.name.padEnd(16)} cancel=${how}@${at}s  dano ${c.dmg}/${ref.dmg} (${Math.round(100*c.dmg/Math.max(1,ref.dmg))}%)  recurso gasto ~${Math.round(c.spent)} (ref ~${Math.round(ref.spent)}) CD restante ${c.cd}s`);
}
