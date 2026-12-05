import { createOverworld, OVERWORLD_WIDTH as W, OVERWORLD_HEIGHT as H } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js';
import { createDungeonScene } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/dungeons.js';
function test(scene, label, N=200000){
  let bad=0, samples=[]; let seed=12345; const rnd=()=>((seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff);
  for(let i=0;i<N;i++){ const x=rnd()*scene.worldWidth, z=rnd()*scene.worldHeight; const p=scene.clampPos(x,z,10);
    // residual overlap with solid tiles (radius 9 to allow epsilon)
    if (scene.isWalkBlocked(p.wx,p.wz,9)) { bad++; if(samples.length<5) samples.push([Math.round(p.wx),Math.round(p.wz)]); } }
  console.log(label.padEnd(18), 'clampPos outputs still overlapping solids:', bad, '/', N, `(${(100*bad/N).toFixed(2)}%)`, 'e.g.', JSON.stringify(samples));
}
test(createOverworld(), 'overworld');
for (const id of ['crypt_courtyard','frozen_catacombs','storm_sanctum','boss_rush']) test(createDungeonScene(id), id, 50000);
