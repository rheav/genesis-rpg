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
const ctx = { sceneManager: sm, get scene(){return sm.activeScene}, get arena(){return sm.activeScene}, camera, monsterManager: mm, mgr: mm, player,
  monsters: mm.monsters, projectiles: mm.projectiles, destructibles: mm.destructibles, pickups: mm.pickups, worldFx: mm.worldFx, floatingTexts: mm.floatingTexts,
  addHitstop(){}, addShake(){}, rumble(){}, playSfx(){}, showBanner(){}, onLevelUpDraft(){}, onMasteryDraft(){} };
for (let i=0;i<20;i++) ctx['cb'+i] = ()=>{}; // pad to ~30 keys like combatCtx
sm.reset(ctx, player, { unlockedTorment: 0, tormentLevel: 0 });
// per-kind fx counts
const kinds = {}; let fxTotal=0;
for (const m of mm.monsters){ kinds[m.kind]=(kinds[m.kind]||0)+1; fxTotal += (m.fxList?.length||0) + (m.bodyFx?1:0); }
console.log('kinds', kinds, 'attached fx', fxTotal);
// time per-monster pieces manually
const dt=1/60;
let t0=performance.now(); for(let i=0;i<5000;i++){ for (const m of mm.monsters){ for (const e of m.fxList) e.fx.update(dt); } } console.log('fxList updates per frame', ((performance.now()-t0)/5000*1000).toFixed(1),'us');
t0=performance.now(); for(let i=0;i<5000;i++){ for (const m of mm.monsters){ const c={...ctx, player}; } } console.log('{...ctx,player} x n per frame', ((performance.now()-t0)/5000*1000).toFixed(1),'us');
t0=performance.now(); for(let i=0;i<5000;i++){ for (const m of mm.monsters){ sm.clampPos(m.wx,m.wz,m.radius); } } console.log('clampPos x n per frame', ((performance.now()-t0)/5000*1000).toFixed(1),'us');
t0=performance.now(); for(let i=0;i<5000;i++){ mm.update(dt, player, ctx);} console.log('full update', ((performance.now()-t0)/5000*1000).toFixed(1),'us');
