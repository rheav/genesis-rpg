// Node harness mirroring main.js tick (playing branch) minus renderer/DOM.
globalThis.localStorage = { _d:{}, writes:0, bytes:0, reads:0,
  getItem(k){this.reads++; return this._d[k]??null},
  setItem(k,v){this.writes++; this.bytes+=String(v).length; this._d[k]=String(v)},
  removeItem(k){delete this._d[k]} };
const root = '/Users/rheavictor/Code/apps/genesis-rpg';
const { createSceneManager } = await import(root + '/src/world/sceneManager.js');
const { createCamera } = await import(root + '/src/engine/camera.js');
const { createPlayer } = await import(root + '/src/game/heroes.js');
const { createMonsterManager } = await import(root + '/src/game/monsters.js');
const storage = await import(root + '/src/game/storage.js');

const sm = createSceneManager();
const ow = sm.overworld;
const camera = createCamera(ow.worldWidth, 800, ow.worldHeight, 450);
const mm = createMonsterManager();
const heroId = process.argv[2] || 'knight';
let player = createPlayer(heroId, { wx: ow.spawnPoint.wx, wz: ow.spawnPoint.wz, visualStyle: 'hd_tactics' });
let hitstop = 0;
const ctx = {
  sceneManager: sm, get scene(){return sm.activeScene}, get arena(){return sm.activeScene},
  camera, monsterManager: mm, mgr: mm, player,
  monsters: mm.monsters, projectiles: mm.projectiles, destructibles: mm.destructibles, pickups: mm.pickups,
  worldFx: mm.worldFx, floatingTexts: mm.floatingTexts,
  addHitstop(d){hitstop=Math.max(hitstop,Math.min(0.065,d))}, addShake(){}, rumble(){}, playSfx(){}, showBanner(){},
  requestEnterDungeon(){}, requestEnterBossRush(){}, requestExitDungeon(){}, onMasteryDraft(){}, onLevelUpDraft(){},
  onDungeonCleared(){}, onBossRushCleared(){}, onWaveCleared(){}, onChestOpened(){}, onDynamicEventCompleted(){},
  onTormentUnlocked(){}, onTalkNpc(){}, openNpcModal(){}, openStashModal(){}, onOpenStash(){},
};
sm.reset(ctx, player, { unlockedTorment: 0, tormentLevel: 0 });
console.log('active', sm.activeScene.id, 'monsters', mm.monsters.length, 'pillars', (sm.activeScene.pillarColliders||sm.activeScene.pillars||[]).length);

const IDLE = { getMoveVector:()=>({moveX:0,moveZ:0}), consumeActions:()=>[], isDefendHeld:()=>false, isAimActive:()=>false, getAimWorld:()=>null };

function bench(label, fn, iters=3000) {
  for (let i=0;i<200;i++) fn();
  const t0 = performance.now();
  for (let i=0;i<iters;i++) fn();
  const ms = (performance.now()-t0)/iters;
  console.log(label.padEnd(48), (ms*1000).toFixed(1), 'us/call');
  return ms;
}
const dt = 1/60;
bench('monsterManager.update (idle camps, n='+mm.monsters.length+')', ()=>mm.update(dt, player, ctx));
bench('sceneManager.update', ()=>sm.update(dt, player, ctx));
bench('player.update(IDLE)', ()=>player.update(dt, IDLE, ctx));
bench('getMinimapData', ()=>sm.getMinimapData(player, mm.monsters));
bench('getNearbyInteractable', ()=>sm.getNearbyInteractable(player.wx, player.wz));
bench('player.getHudSnapshot', ()=>player.getHudSnapshot());
bench('getTargetEnemy', ()=>mm.getTargetEnemy(player));
bench('clampPos (overworld)', ()=>sm.clampPos(player.wx, player.wz, 10), 100000);
const cleared = sm.clearedDungeons;
bench('Array.from(clearedDungeons) (persistRunStats)', ()=>Array.from(cleared), 100000);

// Save path cost (what persistRunStats does on every kill/gold change)
function buildSnap(){
  const runData = player.exportRunData();
  const ws = sm.exportWorldState(player);
  const zone = sm.getZoneName(player.wx, player.wz);
  return { ...runData, zoneName: zone, regionName: zone, activeScene: ws.activeId, playerPos: ws.playerPos,
    clearedDungeons: ws.clearedDungeons, unlockedCampfires: ws.unlockedCampfires, openedChests: ws.openedChests,
    lastCampfire: ws.lastCampfire, unlockedTorment: ws.unlockedTorment, tormentLevel: ws.tormentLevel, worldState: ws, runTimeSec: 100 };
}
const recBench = bench('saveRunProgress (get+parse+stringify+set)', ()=>storage.saveRunProgress({killsDelta:1, goldDelta:0, clearedDungeons:[], bestTimeSec:10}), 2000);
const campBench = bench('saveCurrentCampaign (snapshot+sanitize+set)', ()=>storage.saveCampaignRun(buildSnap()), 2000);
localStorage.writes=0; localStorage.bytes=0;
storage.saveRunProgress({killsDelta:1}); storage.saveCampaignRun(buildSnap());
console.log('bytes per persist (records+campaign), fresh char:', localStorage.bytes);
// Fill backpack + equipment to max to see realistic late-game size
const inv = await import(root + '/src/game/inventory.js');
for (let i=0;i<16;i++){ const it = inv.rollLootItem('epic', heroId, 2); player.backpack.push(it); }
for (const slot of ['weapon','helm','ring','rune']) { const it = inv.rollLootItem('legendary', heroId, 2); it.slot = it.slot||slot; player.equipment[slot] = player.equipment[slot] || it; }
localStorage.bytes=0; storage.saveRunProgress({killsDelta:1}); storage.saveCampaignRun(buildSnap());
console.log('bytes per persist, full backpack(16)+4 gear:', localStorage.bytes);
bench('saveCurrentCampaign full bag', ()=>storage.saveCampaignRun(buildSnap()), 2000);
bench('getHudSnapshot full bag', ()=>player.getHudSnapshot());
