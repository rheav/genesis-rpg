// Reproduce: Necromancer curse contagion spreads `poisoned` with fx:null -> TypeError when it expires.
globalThis.localStorage = { _m:{}, getItem(k){return this._m[k]??null}, setItem(k,v){this._m[k]=String(v)}, removeItem(k){} };
const SRC = process.argv[2] || './snap/src/game/';
const mo = await import(new URL(SRC + 'monsters.js', import.meta.url).href);
const he = await import(new URL(SRC + 'heroes.js', import.meta.url).href);
const sk = await import(new URL(SRC + 'skills.js', import.meta.url).href);
const mgr = mo.createMonsterManager();
const player = he.createPlayer('necromancer', 300, 220);
const ctx = { monsterManager: mgr, mgr, player, camera: { zScale: 0.68 }, addHitstop() {}, addShake() {}, playSfx() {}, showBanner() {}, showBanner() {} };
mgr.spawnWave(1, ctx, player);
const mons = mgr.monsters.filter((m) => m.kind !== 'dummy');
console.log('spawned', mgr.monsters.map((m) => m.kind).join(','));
const [a, b] = mons;
// place b next to a, give a curse + poison, b has nothing
b.wx = a.wx + 30; b.wz = a.wz;
sk.applyStatusToMonster(a, 'cursed', 6, ctx);
sk.applyStatusToMonster(a, 'poisoned', 6, ctx);
console.log('b statuses before', Object.keys(b.statusesMap));
sk.applyDamageToMonster(a, 99999, { player, knockback: 0 }, ctx); // kill a (cursed) -> contagion on next update
let t = 0;
try {
  for (; t < 6; t += 1 / 60) {
    mgr.update(1 / 60, player, ctx);
    if (t < 0.02) console.log('b statuses after contagion', JSON.stringify(Object.fromEntries(Object.entries(b.statusesMap).map(([k, v]) => [k, { fx: v.fx === null ? null : typeof v.fx, timer: +v.timer.toFixed(2) }]))));
  }
  console.log('no crash in 6s');
} catch (e) {
  console.log('CRASH at t=' + t.toFixed(2) + 's:', e.constructor.name + ': ' + e.message);
  console.log(e.stack.split('\n').slice(0, 3).join('\n'));
}
