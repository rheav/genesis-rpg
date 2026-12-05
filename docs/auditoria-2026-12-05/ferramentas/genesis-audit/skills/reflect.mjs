import { he, sk, setRandom, makeTarget, makeWorld } from './harness.mjs';
setRandom('nocrit');
for (const h of ['cleric', 'mage', 'ranger', 'necromancer', 'knight', 'paladin']) {
  const player = he.createPlayer(h, 500, 220);
  const archer = makeTarget(700, 220);
  const world = makeWorld(player, [archer]);
  player.defending = true; player.parryWindow = 0; // holding guard (parry window expired)
  const hp0 = player.hp, r0 = player.resource;
  let reflected = 0;
  for (let i = 0; i < 10; i++) {
    const pr = { owner: 'enemy', kind: 'enemy-arrow', damage: 16, wx: player.wx + 8, wz: player.wz, vx: -215, vz: 0, radius: 6, fxList: [] };
    player.invulnTimer = 0;
    const res = sk.resolveIncomingProjectileOnPlayer(pr, player, world.ctx);
    if (res.reflected) { reflected++; pr.onHit?.(archer, world.ctx); }
  }
  console.log(`${h.padEnd(11)} segurando defesa vs 10 flechas de 16: HP perdido ${Math.round(hp0 - player.hp)}, recurso gasto ${Math.round(r0 - player.resource)}, refletidas ${reflected}, dano devolvido ${Math.round(1e7 - archer.hp)}`);
}
