import fs from 'fs';
const f = process.argv[2];
const p = JSON.parse(fs.readFileSync(f,'utf8'));
const self = new Map(); const byId = new Map(p.nodes.map(n=>[n.id,n]));
const dts = p.timeDeltas; const samples = p.samples;
const cnt = new Map();
for (let i=0;i<samples.length;i++){ cnt.set(samples[i], (cnt.get(samples[i])||0)+(dts[i]||0)); }
let total=0;
for (const [id,t] of cnt){ const n=byId.get(id); const cf=n.callFrame; const key=`${cf.functionName||'(anon)'} ${cf.url.split('/').slice(-2).join('/')}:${cf.lineNumber+1}`; self.set(key,(self.get(key)||0)+t); total+=t; }
const arr=[...self].sort((a,b)=>b[1]-a[1]).slice(0, +process.argv[3]||25);
for (const [k,t] of arr) console.log((t/total*100).toFixed(1).padStart(5)+'%', k);
