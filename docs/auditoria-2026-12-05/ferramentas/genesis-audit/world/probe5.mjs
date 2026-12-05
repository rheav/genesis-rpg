import { createOverworld, OVERWORLD_COLS as C, OVERWORLD_ROWS as R } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js';
const ow = createOverworld();
const walk = new Uint8Array(C*R);
for (let r=0;r<R;r++) for (let c=0;c<C;c++) walk[r*C+c] = ow.isWalkBlocked(c*32+16, r*32+16, 6) ? 0 : 1;
function dijkstra(sx,sz){
  const dist=new Float64Array(C*R).fill(Infinity);
  const s=Math.floor(sz/32)*C+Math.floor(sx/32); dist[s]=0;
  const heap=[[0,s]];
  const push=(e)=>{heap.push(e); let i=heap.length-1; while(i>0){const p=(i-1)>>1; if(heap[p][0]<=heap[i][0]) break; [heap[p],heap[i]]=[heap[i],heap[p]]; i=p;}};
  const pop=()=>{const top=heap[0]; const last=heap.pop(); if(heap.length){heap[0]=last; let i=0; for(;;){const l=2*i+1,r=l+1; let m=i; if(l<heap.length&&heap[l][0]<heap[m][0]) m=l; if(r<heap.length&&heap[r][0]<heap[m][0]) m=r; if(m===i) break; [heap[m],heap[i]]=[heap[i],heap[m]]; i=m;}} return top;};
  while(heap.length){ const [d,i]=pop(); if(d>dist[i]) continue; const c=i%C, r=(i-c)/C;
    for (const [dc,dr,w] of [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]]){
      const nc=c+dc, nr=r+dr; if(nc<0||nr<0||nc>=C||nr>=R) continue; const j=nr*C+nc; if(!walk[j]) continue;
      if(dc&&dr&&(!walk[r*C+nc]||!walk[nr*C+c])) continue;
      const nd=d+w; if(nd<dist[j]){dist[j]=nd; push([nd,j]);}
    }}
  return dist;
}
const d = dijkstra(560,1560);
const speed=86;
const near=(wx,wz)=>{const c=Math.floor(wx/32), r=Math.floor(wz/32); let best=Infinity; for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++){const i=(r+dr)*C+(c+dc); if(i>=0&&d[i]<best) best=d[i];} return best*32;};
const rows=[];
const add=(label,wx,wz)=>{const px=near(wx,wz); const reg=ow.getRegionAt(wx,wz); rows.push([label, Math.round(px), Math.round(px/speed), Math.round(px/(speed*1.25)), reg.name, reg.levelRange]);};
for (const e of ow.dungeonEntrances) add('DUNGEON '+e.dungeonId, e.wx, e.wz+40);
add('SHRINE boss_rush', ow.bossShrine.wx, ow.bossShrine.wz+40);
for (const cf of ow.campfires) add('CAMPFIRE '+cf.id, cf.wx, cf.wz+42);
for (const ch of ow.chests) add('CHEST '+ch.id+(ch.kind==='mimic'?'*':''), ch.wx, ch.wz+20);
rows.sort((a,b)=>a[1]-b[1]);
for (const r of rows) console.log(r[0].padEnd(28), String(r[1]).padStart(5),'px', String(r[2]).padStart(4),'s walk', String(r[3]).padStart(4),'s sprint ', r[4], r[5]);
let far=0; for(let i=0;i<C*R;i++) if(d[i]<Infinity&&d[i]>far) far=d[i];
console.log('farthest reachable px', Math.round(far*32), 'walk s', Math.round(far*32/speed));
// straight-line vs path for crypt & storm
