import { createOverworld, OVERWORLD_COLS as C, OVERWORLD_ROWS as R } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js';
const ow = createOverworld();
const walk = new Uint8Array(C*R);
for (let r=0;r<R;r++) for (let c=0;c<C;c++) walk[r*C+c] = ow.isWalkBlocked(c*32+16, r*32+16, 6) ? 0 : 1;
const seen = new Uint8Array(C*R);
const sc=Math.floor(560/32), sr=Math.floor(1560/32);
const q=[sr*C+sc]; seen[q[0]]=1;
while(q.length){ const i=q.pop(); const c=i%C, r=(i-c)/C; for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){const nc=c+dc,nr=r+dr; if(nc<0||nr<0||nc>=C||nr>=R) continue; const j=nr*C+nc; if(!seen[j]&&walk[j]){seen[j]=1;q.push(j);} } }
let out='';
for (let r=0;r<R;r++){ let s=''; for(let c=0;c<C;c++){ const i=r*C+c; s += !walk[i] ? (ow.solidGrid[i]===1?' ':'#') : seen[i] ? '.' : 'o'; } out+=s+'\n'; }
console.log(out);
