import { createOverworld } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js';
import { createDungeonScene } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/dungeons.js';
const xpReq = (l)=>100+(l-1)*65+Math.floor((l-1)*(l-1)*4);
const cum = (L)=>{let s=0; for(let l=1;l<L;l++) s+=xpReq(l); return s;};
const mobXp = (kind, scale, elite)=>Math.round((kind==='skeleton'||kind==='summoner'?15:kind==='cultist'?14:10)*scale*(elite?1.85:1));
const ow = createOverworld();
const byRegion = {};
for (const s of ow.campSpawns){ if(s.kind==='dummy') continue; const reg=ow.getRegionAt(s.wx,s.wz); const k=reg.name+' '+reg.levelRange; byRegion[k]=byRegion[k]||{mobs:0,mobXp:0,chestXp:0,respawnAvg:0}; byRegion[k].mobs++; byRegion[k].mobXp+=mobXp(s.kind,s.levelScale,s.elite); byRegion[k].respawnAvg+=s.campRespawnSec; }
for (const c of ow.chests){ const reg=ow.getRegionAt(c.wx,c.wz); const k=reg.name+' '+reg.levelRange; byRegion[k].chestXp += c.kind==='mimic'? Math.round(c.loot.xp*0.55) : c.loot.xp; }
for (const k in byRegion) byRegion[k].respawnAvg = Math.round(byRegion[k].respawnAvg/byRegion[k].mobs);
console.table(byRegion);
let owMob=0, owChest=0; for (const k in byRegion){owMob+=byRegion[k].mobXp; owChest+=byRegion[k].chestXp;}
console.log('overworld one-pass mob XP', owMob, 'chest XP (one-time)', owChest);
for (const id of ['crypt_courtyard','frozen_catacombs','storm_sanctum']){
  const d=createDungeonScene(id); let vx=0; for(const v of d.vanguardSpawns) vx+=mobXp(v.kind, v.levelScale, false);
  let cx=0; for (const c of d.chests) cx += c.kind==='mimic'? Math.round(c.loot.xp*0.55) : c.loot.xp;
  console.log(id, 'rec lvl', d.recommendedLevel, 'vanguards', d.vanguardSpawns.length, 'vanguard XP', vx, 'chest XP', cx, 'boss XP 78', 'total', vx+cx+78, '| cum XP to reach rec lvl', cum(d.recommendedLevel));
}
for (const L of [2,4,6,8,10,12,14,16,18]) console.log('cum XP to level', L, cum(L));
