// Combat sim: emulates main.js tick 'playing' branch + persistRunStats exactly; counts localStorage I/O.
const LS = { _d:{}, writes:0, bytes:0, reads:0, perKey:{},
  getItem(k){this.reads++; return this._d[k]??null},
  setItem(k,v){this.writes++; v=String(v); this.bytes+=v.length; this.perKey[k]=(this.perKey[k]||0)+1; this._d[k]=v},
  removeItem(k){delete this._d[k]} };
globalThis.localStorage = LS;
const root = process.argv[2] || '/Users/rheavictor/Code/apps/genesis-rpg';
const heroId = process.argv[3] || 'mage';
const SIM_SEC = +(process.argv[4] || 240);
const { createSceneManager } = await import(root + '/src/world/sceneManager.js');
const { createCamera } = await import(root + '/src/engine/camera.js');
const { createPlayer } = await import(root + '/src/game/heroes.js');
const { createMonsterManager } = await import(root + '/src/game/monsters.js');
const S = await import(root + '/src/game/storage.js');
const sm = createSceneManager(); const ow = sm.overworld;
const camera = createCamera(ow.worldWidth, 800, ow.worldHeight, 450);
const mm = createMonsterManager();
let player = createPlayer(heroId, { wx: ow.spawnPoint.wx, wz: ow.spawnPoint.wz });
let hitstopTimer = 0; let drafts = 0;
const noop=()=>{};
const ctx = { sceneManager: sm, get scene(){return sm.activeScene}, get arena(){return sm.activeScene}, camera, monsterManager: mm, mgr: mm, player,
  monsters: mm.monsters, projectiles: mm.projectiles, destructibles: mm.destructibles, pickups: mm.pickups, worldFx: mm.worldFx, floatingTexts: mm.floatingTexts,
  addHitstop(d){ if(!d||d<=0) return; hitstopTimer=Math.max(hitstopTimer,Math.min(0.065,d)); }, addShake:noop, rumble:noop, playSfx:noop, showBanner:noop, requestEnterDungeon:noop, requestEnterBossRush:noop, requestExitDungeon:noop,
  onMasteryDraft(){drafts++; persistRunStats({force:true});}, onLevelUpDraft(){drafts++; persistRunStats({force:true});}, onDungeonCleared:noop, onBossRushCleared:noop, onWaveCleared:noop, onChestOpened:noop, onDynamicEventCompleted:noop,
  onTormentUnlocked:noop, onTalkNpc:noop, openNpcModal:noop, openStashModal:noop, onOpenStash:noop };
sm.reset(ctx, player, { unlockedTorment: 0, tormentLevel: 0 });
// ---- persistRunStats copy from main.js:198 ----
let records = S.loadRecords(); let runTimeSec=0, maxRunCombo=0, persistedRunKills=0, persistedRunGold=0, lastPersistedLevel=1, timePersistAcc=0;
const hasEnteredArena = true;
let persistCalls=0, persistWrites=0, campaignSaves=0; const reasons={};
function buildCampaignSnapshot(){ const runData=player.exportRunData(); const ws=sm.exportWorldState(player); const z=sm.getZoneName(player.wx,player.wz);
  return {...runData, zoneName:z, regionName:z, activeScene:ws.activeId, playerPos:ws.playerPos, clearedDungeons:ws.clearedDungeons, unlockedCampfires:ws.unlockedCampfires, openedChests:ws.openedChests, lastCampfire:ws.lastCampfire, unlockedTorment:ws.unlockedTorment??sm.unlockedTorment, tormentLevel:ws.tormentLevel??sm.tormentLevel, worldState:ws, runTimeSec:Math.floor(runTimeSec)}; }
function saveCurrentCampaign(){ campaignSaves++; return S.saveCampaignRun(buildCampaignSnapshot()); }
let persistMs=0;
function persistRunStats({ force=false, runIncrement=0 }={}){
  persistCalls++;
  const kills=mm.kills||0, gold=player?.gold||0, level=player?.level||1; const clearedList=Array.from(sm.clearedDungeons);
  maxRunCombo=Math.max(maxRunCombo, player?.combo||0);
  const killsDelta=Math.max(0,kills-persistedRunKills), goldDelta=Math.max(0,gold-persistedRunGold);
  const why = force?'force':runIncrement>0?'run':killsDelta>0?'kill':goldDelta>0?'gold':level>lastPersistedLevel?'level':maxRunCombo>records.maxCombo?'combo':clearedList.length>(records.dungeonsCleared||0)?'dungeon':null;
  if(!why) return; reasons[why]=(reasons[why]||0)+1; persistWrites++;
  const t0=performance.now();
  persistedRunKills+=killsDelta; persistedRunGold+=goldDelta; lastPersistedLevel=Math.max(lastPersistedLevel,level);
  records=S.saveRunProgress({bestWave:Math.max(records.bestWave||0,clearedList.length+1), bestLevel:level, maxCombo:maxRunCombo, killsDelta, goldDelta, bestTimeSec:Math.floor(runTimeSec), dungeonsCleared:clearedList, clearedDungeons:clearedList, unlockedTorment:Math.max(records.unlockedTorment||0, sm.unlockedTorment||0), tormentLevel:sm.tormentLevel||0, runIncrement});
  if(hasEnteredArena) saveCurrentCampaign();
  persistMs+=performance.now()-t0;
}
persistRunStats({force:true, runIncrement:1});
// ---- bot input: walk to nearest live monster, aim at it, spam skills ----
let target=null;
const input = {
  getMoveVector(){ if(!target) return {moveX:0,moveZ:0}; const dx=target.wx-player.wx, dz=target.wz-player.wz; const d=Math.hypot(dx,dz); if(d<70) return {moveX:0,moveZ:0}; return {moveX:dx/d, moveZ:dz/d}; },
  consumeActions:()=>[], isDefendHeld:()=>false, isAimActive:()=>Boolean(target), getAimWorld:()=> target?{wx:target.wx,wz:target.wz}:null,
};
function pickTarget(){ let best=null, bd=1e9; for(const m of mm.monsters){ if(m.hp<=0||m.kind==='dummy') continue; const d=Math.hypot(m.wx-player.wx,m.wz-player.wz); if(d<bd){bd=d;best=m;} } target=best; }
const dt=1/60; let frames=0; const tSim={mm:0, pl:0, sm:0, hud:0, tot:0}; let maxMonsters=0, maxProj=0, maxFx=0, maxPickups=0, maxFT=0;
let actT=0, lsWritesAt60=0, killsAt=[];
const keys=['1','3','4','5','1','1'];
let ki=0; let teleports=0;
for (let f=0; f< SIM_SEC*60; f++){
  const tf0=performance.now();
  if (player.hp<=0){ player.revive?.(); }
  pickTarget();
  if (target && Math.hypot(target.wx-player.wx,target.wz-player.wz)>220){ const c=sm.clampPos(target.wx-60,target.wz,10); player.wx=c.wx; player.wz=c.wz; teleports++; }
  if (hitstopTimer>0){ hitstopTimer=Math.max(0,hitstopTimer-dt); sm.update(dt*0.25,null,ctx); continue; }
  runTimeSec+=dt; timePersistAcc+=dt;
  actT-=dt; if(actT<=0 && target){ actT=0.22; player.triggerAction(keys[ki++%keys.length], ctx, input); }
  let t0=performance.now(); sm.update(dt, player, ctx); tSim.sm+=performance.now()-t0;
  t0=performance.now(); player.update(dt, input, ctx); tSim.pl+=performance.now()-t0;
  t0=performance.now(); mm.update(dt, player, ctx); tSim.mm+=performance.now()-t0;
  if (timePersistAcc>=3.0){ timePersistAcc=0; persistRunStats({force: Math.floor(runTimeSec) > records.bestTimeSec}); saveCurrentCampaign(); } else persistRunStats();
  // HUD data building (main.js updateHud) w/o DOM
  t0=performance.now(); const md=sm.getMinimapData(player, mm.monsters); sm.getNearbyInteractable(player.wx,player.wz); sm.getNearbyInteractable(player.wx,player.wz); mm.getTargetEnemy(player); mm.getBossSnapshot(); const snap={...player.getHudSnapshot(), minimapData: md}; tSim.hud+=performance.now()-t0;
  tSim.tot+=performance.now()-tf0;
  frames++;
  maxMonsters=Math.max(maxMonsters,mm.monsters.length); maxProj=Math.max(maxProj,mm.projectiles.length); maxFx=Math.max(maxFx,mm.worldFx.length); maxPickups=Math.max(maxPickups,mm.pickups.length); maxFT=Math.max(maxFT,mm.floatingTexts.length);
}
const min = SIM_SEC/60;
console.log(JSON.stringify({hero:heroId, simSec:SIM_SEC, frames, kills:mm.kills, level:player.level, gold:player.gold, drafts, teleports,
  usPerFrame:{monsterUpdate:(tSim.mm/frames*1000).toFixed(1), player:(tSim.pl/frames*1000).toFixed(1), scene:(tSim.sm/frames*1000).toFixed(1), hudData:(tSim.hud/frames*1000).toFixed(1), totalSimNoDom:(tSim.tot/frames*1000).toFixed(1)},
  persist:{calls:persistCalls, writesTriggered:persistWrites, reasons, campaignSaves, lsSetItem:LS.writes, lsGetItem:LS.reads, lsKB:(LS.bytes/1024).toFixed(0), setItemPerMin:(LS.writes/min).toFixed(0), KBperMin:(LS.bytes/1024/min).toFixed(0), persistMsTotal:persistMs.toFixed(1), perKey:LS.perKey},
  leftover: mm.worldFx.map(w=>({tags:(w.fx.meta?.tags||[]).slice(0,3).join("|"), loop:!!w.fx.meta?.loop, t:Math.round(w.fx.t||0)})), peaks:{monsters:maxMonsters, projectiles:maxProj, worldFx:maxFx, pickups:maxPickups, floatingTexts:maxFT, worldFxNow:mm.worldFx.length}}, null, 1));
