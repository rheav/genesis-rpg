globalThis.localStorage = { _d:{}, getItem(k){return this._d[k]??null}, setItem(k,v){this._d[k]=String(v)}, removeItem(k){delete this._d[k]} };
const root = '/Users/rheavictor/Code/apps/genesis-rpg';
const { createSceneManager } = await import(root + '/src/world/sceneManager.js');
const { createCamera } = await import(root + '/src/engine/camera.js');
const { createPlayer } = await import(root + '/src/game/heroes.js');
const { createMonsterManager } = await import(root + '/src/game/monsters.js');
const { createFx } = await import(root + '/vendor/pixelfx/src/core/index.js');
const portalMod = await import(root + '/vendor/pixelfx/src/fx/arcane/portal.js');
const sm = createSceneManager(); const ow = sm.overworld;
const camera = createCamera(ow.worldWidth, 800, ow.worldHeight, 450);
const mm = createMonsterManager();
let player = createPlayer('knight', { wx: ow.spawnPoint.wx, wz: ow.spawnPoint.wz });
const noop=()=>{};
const ctx = { sceneManager: sm, get scene(){return sm.activeScene}, get arena(){return sm.activeScene}, camera, monsterManager: mm, mgr: mm, player,
  monsters: mm.monsters, projectiles: mm.projectiles, destructibles: mm.destructibles, pickups: mm.pickups, worldFx: mm.worldFx, floatingTexts: mm.floatingTexts,
  addHitstop:noop, addShake:noop, rumble:noop, playSfx:noop, showBanner:noop, onLevelUpDraft:noop, onMasteryDraft:noop, onDynamicEventCompleted:noop };
sm.reset(ctx, player, { unlockedTorment: 0, tormentLevel: 0 });
player.maxHp = player.hp = 1e9; // god mode so the sim runs
const dt = 1/60;
const log = [];
for (let ev = 0; ev < 6; ev++) {
  // let the event cooldown elapse
  let guard = 0;
  while (!sm.activeEvent && guard++ < 60*60) { sm.update(dt, player, ctx); mm.update(dt, player, ctx); }
  const e = ctx.sceneManager.activeEvent || sm.overworld.activeEvent;
  if (!e) { log.push('no event'); break; }
  // walk to event
  player.wx = e.wx; player.wz = e.wz + 40;
  for (let f=0; f<30; f++){ sm.update(dt, player, ctx); mm.update(dt, player, ctx); }
  const evMobs = mm.monsters.filter(m=>m.eventId===e.id).length; const wfAfterSpawn = mm.worldFx.filter(w=>w.fx?.meta?.loop).length;
  // kill event monsters
  for (const m of mm.monsters) if (m.eventId === e.id) m.hp = 0;
  for (let f=0; f<240; f++){ sm.update(dt, player, ctx); mm.update(dt, player, ctx); }
  const loops = mm.worldFx.filter(w => w.fx?.meta?.loop).length;
  log.push(`spawned=${e.spawned} evMobs=${evMobs} loopAfterSpawn=${wfAfterSpawn} pos=${Math.round(e.wx)},${Math.round(e.wz)} player=${Math.round(player.wx)},${Math.round(player.wz)} event#${ev+1} kind=${e.kind} completed=${e.completed} worldFx=${mm.worldFx.length} loopingFxLeft=${loops}`);
  player.wx = ow.spawnPoint.wx; player.wz = ow.spawnPoint.wz;
}
console.log(log.join('\n'));
const p = createFx(portalMod, { x:0, y:0, width:17, height:29 });
for (let i=0;i<200;i++) p.update(dt);
const t0 = performance.now(); for (let i=0;i<20000;i++) p.update(dt); console.log('portal fx update us/frame', ((performance.now()-t0)/20000*1000).toFixed(2));
