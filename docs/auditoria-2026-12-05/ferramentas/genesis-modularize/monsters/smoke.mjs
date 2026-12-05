// Golden-master smoke for monsters.js: seeded RNG, stub player/ctx, N frames, hash of state.
import { createHash } from 'node:crypto';
const target = process.argv[2] || '/Users/rheavictor/Code/apps/genesis-rpg/src/game/monsters.js';
let seed = 12345;
Math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const mod = await import(target);
const mm = mod.createMonsterManager();
const player = {
  id: 'knight', wx: 400, wz: 220, wy: 0, vx: 0, vz: 0, hp: 500, maxHp: 500, resource: 50, maxResource: 100,
  radius: 10, invulnTimer: 0, kills: 0,
  takeDamage(d) { this.hp = Math.max(1, this.hp - d); return true; },
};
const events = [];
const ctx = { showBanner: (t) => events.push('banner:' + t), onWaveCleared: (w) => events.push('cleared:' + w), playSfx() {}, addShake() {}, addHitstop() {} };
mm.spawnWave(Number(process.argv[3] || 3), ctx, player);
const frames = Number(process.argv[4] || 900);
for (let f = 0; f < frames; f++) {
  // player auto-attacks: chip damage nearest monster every 10 frames
  if (f % 10 === 0) { const m = mm.monsters.find((x) => x.kind !== 'dummy' && x.hp > 0); if (m) { m.hp -= 40; m.lastHitAge = 0; } }
  mm.update(1 / 60, player, ctx);
}
const snap = JSON.stringify({
  wave: mm.wave, kills: mm.kills, mode: mm.mode, biome: mm.biome, portal: !!mm.portal,
  monsters: mm.monsters.map((m) => [m.id, m.kind, Math.round(m.hp), +m.wx.toFixed(3), +m.wz.toFixed(3), m.isElite || false]),
  projectiles: mm.projectiles.length, pickups: mm.pickups.map((p) => [p.id, p.kind]), destructibles: mm.destructibles.map((d) => [d.id, d.hp]),
  playerHp: player.hp, events,
});
console.log(createHash('sha1').update(snap).digest('hex'), snap.length, `wave=${mm.wave} kills=${mm.kills} monsters=${mm.monsters.length} pickups=${mm.pickups.length} hp=${player.hp} events=${events.length}`);
