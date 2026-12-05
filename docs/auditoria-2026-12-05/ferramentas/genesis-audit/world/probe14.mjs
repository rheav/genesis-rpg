import { createOverworld } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js';
import { createDungeonScene } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/dungeons.js';
function test(scene, label, N=100000, step=40){
  let seed=777; const rnd=()=>((seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff);
  let tried=0, bad=0, samples=[];
  while(tried<N){ const x=rnd()*scene.worldWidth, z=rnd()*scene.worldHeight; if (scene.isWalkBlocked(x,z,10)) continue; tried++;
    const a=rnd()*Math.PI*2, d=rnd()*step; const p=scene.clampPos(x+Math.cos(a)*d, z+Math.sin(a)*d, 10);
    if (scene.isWalkBlocked(p.wx,p.wz,9)) { bad++; if(samples.length<4) samples.push([Math.round(p.wx),Math.round(p.wz)]); } }
  console.log(label.padEnd(18), `step<=${step}px`, 'end inside solid:', bad, '/', N, `(${(100*bad/N).toFixed(3)}%)`, JSON.stringify(samples));
}
const ow=createOverworld();
test(ow,'overworld',100000,4); test(ow,'overworld',100000,40);
for (const id of ['crypt_courtyard','frozen_catacombs','storm_sanctum']) { const d=createDungeonScene(id); test(d,id,50000,4); test(d,id,50000,40); }
