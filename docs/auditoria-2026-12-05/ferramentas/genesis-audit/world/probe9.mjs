import { createOverworld } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js';
const ow = createOverworld();
for (const cf of ow.campfires){
  const near = ow.campSpawns.filter(s=>s.kind!=='dummy').map(s=>({id:s.id, elite:!!s.elite, ls:s.levelScale, d:Math.round(Math.hypot(s.wx-cf.wx,s.wz-cf.wz))})).filter(x=>x.d<=310+64).sort((a,b)=>a.d-b.d);
  console.log(cf.id.padEnd(14), 'camps whose leash (310) reaches the campfire E-radius (64):', near.map(n=>`${n.id}${n.elite?'(elite)':''}@${n.d}px`).join(', ')||'-');
}
// dynamic event spots vs campfires
