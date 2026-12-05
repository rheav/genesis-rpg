globalThis.localStorage = { _d:{}, getItem(k){return this._d[k]??null}, setItem(k,v){this._d[k]=String(v)}, removeItem(k){delete this._d[k]} };
const root = '/Users/rheavictor/Code/apps/genesis-rpg';
const { createSceneManager } = await import(root + '/src/world/sceneManager.js');
const { createCamera } = await import(root + '/src/engine/camera.js');
const { createPlayer } = await import(root + '/src/game/heroes.js');
const { createMonsterManager } = await import(root + '/src/game/monsters.js');
const sm = createSceneManager(); const ow = sm.overworld;
const camera = createCamera(ow.worldWidth, 800, ow.worldHeight, 450);
const mm = createMonsterManager();
const hero = process.argv[2] || 'paladin'; const key = process.argv[3] || '4';
let player = createPlayer(hero, { wx: ow.spawnPoint.wx, wz: ow.spawnPoint.wz });
const noop=()=>{};
const ctx = { sceneManager: sm, get scene(){return sm.activeScene}, get arena(){return sm.activeScene}, camera, monsterManager: mm, mgr: mm, player,
  monsters: mm.monsters, projectiles: mm.projectiles, destructibles: mm.destructibles, pickups: mm.pickups, worldFx: mm.worldFx, floatingTexts: mm.floatingTexts,
  addHitstop:noop, addShake:noop, rumble:noop, playSfx:noop, showBanner:noop, onLevelUpDraft:noop, onMasteryDraft:noop };
sm.reset(ctx, player, { unlockedTorment: 0, tormentLevel: 0 });
const target = mm.monsters.find(m => m.kind === 'skeleton');
player.wx = target.wx - 30; player.wz = target.wz; player.resource = player.maxResource;
player.hp = player.maxHp * 0.5;
const input = { getMoveVector:()=>({moveX:0,moveZ:0}), consumeActions:()=>[], isDefendHeld:()=>false, isAimActive:()=>true, getAimWorld:()=>({wx:target.wx,wz:target.wz}) };
const dt = 1/60;
player.triggerAction(key, ctx, input);
for (let f=0; f<40 && mm.worldFx.length===0; f++) { player.update(dt, input, ctx); }
const hp0 = target.hp, php0 = player.hp, wf = mm.worldFx.length;
// emulate main.js mode!=='playing' branch (lines 1621-1640): only worldFx/floatingTexts advance
for (let f=0; f<180; f++) {
  for (let i = mm.worldFx.length - 1; i >= 0; i--) { const w = mm.worldFx[i]; w.fx?.update?.(dt); if (w.fx?.done?.()) mm.worldFx.splice(i, 1); }
}
console.log(JSON.stringify({hero, key, worldFxAtPause: wf, monsterHpBefore: Math.round(hp0), monsterHpAfter3sPaused: Math.round(target.hp), playerHpBefore: Math.round(php0), playerHpAfter: Math.round(player.hp), monsterMoved:false}));
