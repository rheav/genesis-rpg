import { createOverworld, OVERWORLD_COLS as C, OVERWORLD_ROWS as R } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js';
const ow = createOverworld();
// tile walkable if center not walk-blocked with radius 10 (includes colliders)
const walk = new Uint8Array(C*R);
for (let r=0;r<R;r++) for (let c=0;c<C;c++) walk[r*C+c] = ow.isWalkBlocked(c*32+16, r*32+16, 6) ? 0 : 1;
function bfs(sx, sz){
  const sc=Math.floor(sx/32), sr=Math.floor(sz/32);
  const dist=new Float32Array(C*R).fill(Infinity);
  // Dijkstra-ish with 8-neighbors
  const q=[[sc,sr]]; dist[sr*C+sc]=0;
  const pq=[{c:sc,r:sr,d:0}];
  while(pq.length){
    pq.sort((a,b)=>a.d-b.d); const cur=pq.shift();
    if (cur.d>dist[cur.r*C+cur.c]) continue;
    for (const [dc,dr,w] of [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]]){
      const nc=cur.c+dc, nr=cur.r+dr; if(nc<0||nr<0||nc>=C||nr>=R) continue;
      if(!walk[nr*C+nc]) continue;
      if (dc&&dr && (!walk[cur.r*C+nc]||!walk[nr*C+cur.c])) continue;
      const nd=cur.d+w; if(nd<dist[nr*C+nc]){dist[nr*C+nc]=nd; pq.push({c:nc,r:nr,d:nd});}
    }
  }
  return dist;
}
const spawn = ow.spawnPoint;
const d = bfs(spawn.wx, spawn.wz);
const speed = 86; // knight
const report = (label, wx, wz, off=0) => { const c=Math.floor(wx/32), r=Math.floor((wz+off)/32); let best=Infinity; for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++){const i=(r+dr)*C+(c+dc); if(d[i]<best) best=d[i];} const px=best*32; console.log(label.padEnd(28), 'path px', Math.round(px), 'walk s', (px/speed).toFixed(0), 'sprint s', (px/(speed*1.25)).toFixed(0), 'region', ow.getRegionAt(wx,wz).name, ow.getRegionAt(wx,wz).levelRange); };
for (const e of ow.dungeonEntrances) report('DUNGEON '+e.dungeonId, e.wx, e.wz, 40);
report('SHRINE boss_rush', ow.bossShrine.wx, ow.bossShrine.wz, 40);
for (const cf of ow.campfires) report('CAMPFIRE '+cf.id, cf.wx, cf.wz, 42);
for (const ch of ow.chests) report('CHEST '+ch.id+(ch.kind==='mimic'?' (mimic)':''), ch.wx, ch.wz, 20);
// unreachable walkable tiles (islands)
let reach=0, tot=0; for(let i=0;i<C*R;i++){ if(walk[i]){tot++; if(d[i]<Infinity) reach++;} }
console.log('walkable tiles', tot, 'reachable from spawn', reach);
// farthest point
let far=0, fi=0; for(let i=0;i<C*R;i++) if(d[i]<Infinity && d[i]>far){far=d[i]; fi=i;}
console.log('farthest reachable tile', fi%C, Math.floor(fi/C), 'px', Math.round(far*32), 'walk s', (far*32/speed).toFixed(0));
