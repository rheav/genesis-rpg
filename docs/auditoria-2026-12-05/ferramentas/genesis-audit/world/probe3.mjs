import { createOverworld, OVERWORLD_COLS as C } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js';
const ow = createOverworld();
for (let r=43;r<=50;r++){ let s=''; for(let c=36;c<=50;c++){ const i=r*C+c; s += ow.solidGrid[i] ? '#' : (ow.isWalkBlocked(c*32+16,r*32+16,6)?'x':'.'); } console.log(r, s); }
// which collider blocks?
for (const [c,r] of [[42,46],[43,46],[44,47],[45,46]]) { const wx=c*32+16, wz=r*32+16; for (const col of ow.colliders){ if(col.type==='circle'){ if (Math.hypot(wx-col.wx,wz-col.wz) < col.radius+6) console.log('tile',c,r,'blocked by',col.id); } else if (wx+6>col.x0&&wx-6<col.x1&&wz+6>col.z0&&wz-6<col.z1) console.log('tile',c,r,'blocked by rect',col.id); } }
