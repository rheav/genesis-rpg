globalThis.localStorage = { _d:{}, getItem(k){return this._d[k]??null}, setItem(k,v){this._d[k]=String(v)}, removeItem(k){delete this._d[k]} };
const root = '/Users/rheavictor/Code/apps/genesis-rpg';
const { createSceneManager } = await import(root + '/src/world/sceneManager.js');
const { createCamera } = await import(root + '/src/engine/camera.js');
const { createPlayer } = await import(root + '/src/game/heroes.js');
const { createMonsterManager } = await import(root + '/src/game/monsters.js');
const sm = createSceneManager(); const ow = sm.overworld;
const camera = createCamera(ow.worldWidth, 800, ow.worldHeight, 450);
const mm = createMonsterManager();
let player = createPlayer('knight', { wx: ow.spawnPoint.wx, wz: ow.spawnPoint.wz });
const noop=()=>{};
const ctx = { sceneManager: sm, get scene(){return sm.activeScene}, get arena(){return sm.activeScene}, camera, monsterManager: mm, mgr: mm, player,
  monsters: mm.monsters, projectiles: mm.projectiles, destructibles: mm.destructibles, pickups: mm.pickups, worldFx: mm.worldFx, floatingTexts: mm.floatingTexts,
  addHitstop:noop, addShake:noop, rumble:noop, playSfx:noop, showBanner:noop, onLevelUpDraft:noop, onMasteryDraft:noop, onDynamicEventCompleted:noop };
sm.reset(ctx, player, { unlockedTorment: 0, tormentLevel: 0 });
const dt=1/60;
const e = sm.spawnDynamicEvent(ctx);
console.log('event', e.id, e.kind, 'worldFx loops before', mm.worldFx.filter(w=>w.fx.meta?.loop).length);
const spawned = mm.spawnDynamicEventEncounters(e, ctx, player);
console.log('spawned', spawned.length, 'worldFx loops after', mm.worldFx.filter(w=>w.fx.meta?.loop).map(w=>w.fx.meta?.name||'loop').length);
for (const m of spawned) m.hp = 0;
for (let f=0; f<600; f++){ sm.update(dt, null, ctx); mm.update(dt, null, ctx); }
console.log('after 10s, event completed?', e.completed, 'worldFx', mm.worldFx.length, 'loops', mm.worldFx.filter(w=>w.fx.meta?.loop).length, 'loop entry done()', mm.worldFx.filter(w=>w.fx.meta?.loop).map(w=>w.fx.done()));
for (let f=0; f<60*120; f++){ mm.update(dt, null, ctx); }
console.log('after +120s, loops still in worldFx:', mm.worldFx.filter(w=>w.fx.meta?.loop).length);
