import { createOverworld } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js';
const ow = createOverworld();
// replicate updateMonsterAI returningHome branch (zScale=1) + per-frame clampPos
function simReturn(m, maxSec=60, dt=1/60){
  let t=0; while(t<maxSec){ const hdx=m.homeWx-m.wx, hdz=m.homeWz-m.wz; const d=Math.hypot(hdx,hdz); if(d<=20) return {reached:true, t:+t.toFixed(1)}; m.wx += hdx/d*m.speed*1.35*dt; m.wz += hdz/d*m.speed*1.35*dt; const c=ow.clampPos(m.wx,m.wz,m.radius); m.wx=c.wx; m.wz=c.wz; t+=dt; }
  return {reached:false, stuckAt:[Math.round(m.wx),Math.round(m.wz)], distHome: Math.round(Math.hypot(m.homeWx-m.wx,m.homeWz-m.wz))};
}
const cases = [
  // island camp ghost lured north over bridge 3 onto mainland, leash 310 broken
  {label:'ec_4a ghost (island) leashed at mainland NW of bridge', wx:2060, wz:1560, homeWx:2285, homeWz:1920, speed:64, radius:11},
  {label:'ec_4c cultist (island) leashed at mainland', wx:2100, wz:1590, homeWx:2385, homeWz:1900, speed:41, radius:11},
  {label:'ec_1a slime chased west over bridge 1', wx:1425, wz:1500, homeWx:1740, homeWz:1420, speed:46, radius:11},
  {label:'fr_1a ghost chased down Frostwatch ramp to Emerald road', wx:2400, wz:1000, homeWx:2330, homeWz:660, speed:64, radius:11},
  {label:'sd_3a ghost (mesa) leashed below mesa wall', wx:3250, wz:700, homeWx:3320, homeWz:380, speed:64, radius:11},
  {label:'ao_2a summoner chased down Ashen ramp', wx:600, wz:1000, homeWx:765, homeWz:550, speed:38, radius:11},
  {label:'sc_2a ghost chased down Storm ramp to bridge 2', wx:1530, wz:900, homeWx:1350, homeWz:485, speed:64, radius:11},
];
for (const c of cases){ const r = simReturn({...c}); console.log(c.label.padEnd(58), JSON.stringify(r)); }
