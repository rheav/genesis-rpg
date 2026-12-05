globalThis.localStorage = { _d:{}, getItem(k){return this._d[k]??null}, setItem(k,v){this._d[k]=String(v)}, removeItem(k){delete this._d[k]} };
const root = process.argv[2];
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
  addHitstop:noop, addShake:noop, rumble:noop, playSfx:noop, showBanner:noop, requestEnterDungeon:noop, requestEnterBossRush:noop, requestExitDungeon:noop,
  onMasteryDraft:noop, onLevelUpDraft:noop, onDungeonCleared:noop, onBossRushCleared:noop, onWaveCleared:noop, onChestOpened:noop, onDynamicEventCompleted:noop,
  onTormentUnlocked:noop, onTalkNpc:noop, openNpcModal:noop, openStashModal:noop, onOpenStash:noop };
console.log('ctx keys', Object.keys(ctx).length);
sm.reset(ctx, player, { unlockedTorment: 0, tormentLevel: 0 });
const dt=1/60;
for(let i=0;i<500;i++) mm.update(dt, player, ctx);
const N=5000; const t0=performance.now(); for(let i=0;i<N;i++) mm.update(dt, player, ctx);
console.log(root.split('/').pop(), 'monsterManager.update idle overworld n='+mm.monsters.length, ((performance.now()-t0)/N*1000).toFixed(1),'us/frame');
