import { createOverworld, OVERWORLD_COLS, OVERWORLD_ROWS } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js';
const t0 = performance.now();
const ow = createOverworld();
const t1 = performance.now();
console.log('createOverworld ms', (t1-t0).toFixed(1));
const t2 = performance.now();
ow.ensureBgBuffer();
const t3 = performance.now();
console.log('bake (fallback, no assets) ms', (t3-t2).toFixed(1), 'bytes', ow.bgBuffer.byteLength);
console.log('colliders', ow.colliders.length, 'circle', ow.colliders.filter(c=>c.type==='circle').length, 'rect', ow.colliders.filter(c=>c.type==='rect').length);
console.log('props', ow.props.length, 'camps', ow.campSpawns.length, 'chests', ow.chests.length, 'campfires', ow.campfires.length, 'dest', ow.destructibles.length, 'npcs', ow.npcs.length);
// walkable tiles per region
const regions = ow.regions;
const tiles = {}; const land={};
for (let r=0;r<OVERWORLD_ROWS;r++) for (let c=0;c<OVERWORLD_COLS;c++){
  const i=r*OVERWORLD_COLS+c; const wx=c*32+16, wz=r*32+16;
  const reg = ow.getRegionAt(wx,wz).id;
  if (ow.solidGrid[i]===0) tiles[reg]=(tiles[reg]||0)+1;
}
console.log('walkable tiles by region', tiles, 'total', Object.values(tiles).reduce((a,b)=>a+b,0), 'of', OVERWORLD_COLS*OVERWORLD_ROWS);
// count camps / chests per region
const per = {};
for (const s of ow.campSpawns){ const id=ow.getRegionAt(s.wx,s.wz).id; per[id]=per[id]||{mobs:0,chests:0,dest:0,cf:0}; per[id].mobs++; }
for (const s of ow.chests){ const id=ow.getRegionAt(s.wx,s.wz).id; per[id]=per[id]||{mobs:0,chests:0,dest:0,cf:0}; per[id].chests++; }
for (const s of ow.destructibles){ const id=ow.getRegionAt(s.wx,s.wz).id; per[id]=per[id]||{mobs:0,chests:0,dest:0,cf:0}; per[id].dest++; }
for (const s of ow.campfires){ const id=ow.getRegionAt(s.wx,s.wz).id; per[id]=per[id]||{mobs:0,chests:0,dest:0,cf:0}; per[id].cf++; if (id!==s.regionId) console.log('CAMPFIRE REGION MISMATCH', s.id, s.regionId, '->', id); }
console.log(per);
// check camp spawns / chests / campfires / entrances walkable
const check = (label, list, rad=10) => { for (const s of list){ const blocked = ow.isWalkBlocked(s.wx, s.wz, rad); const cp = ow.clampPos(s.wx,s.wz,rad); const moved = Math.hypot(cp.wx-s.wx, cp.wz-s.wz); if (blocked || moved>1) console.log(label, s.id, 'blocked', blocked, 'clampMoved', moved.toFixed(1)); } };
check('camp', ow.campSpawns, 12);
check('dest', ow.destructibles, 14);
// chests: check if reachable — chest itself not collider; check point below
check('chestPos', ow.chests, 10);
check('npc', ow.npcs, 10);
check('entrance', ow.dungeonEntrances, 10);
// clampPos perf
let N=200000; let x=0;
const t4=performance.now();
for (let i=0;i<N;i++){ const p=ow.clampPos(560+ (i%50), 1560+(i%30), 10); x+=p.wx; }
const t5=performance.now();
console.log('clampPos us/call (bastion)', ((t5-t4)*1000/N).toFixed(3));
const t6=performance.now();
for (let i=0;i<N;i++){ const p=ow.isWalkBlocked(560+ (i%50), 1560+(i%30), 10); }
const t7=performance.now();
console.log('isWalkBlocked us/call', ((t7-t6)*1000/N).toFixed(3));
