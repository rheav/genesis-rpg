import fs from 'fs'; import path from 'path';
const root=process.argv[2]; const start=path.resolve(root,process.argv[3]);
const re=/^\s*(?:import|export)\s[^;]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gms;
const seen=new Map(); 
function deps(f){ const s=fs.readFileSync(f,'utf8'); const out=[]; let m; re.lastIndex=0; while((m=re.exec(s))){ const sp=m[1]||m[2]; if(sp.startsWith('.')) out.push(path.resolve(path.dirname(f),sp)); } return out; }
const stack=[]; const cycles=new Set();
function dfs(f){ if(seen.get(f)==='done') return; if(seen.get(f)==='open'){ const i=stack.indexOf(f); cycles.add(stack.slice(i).concat(f).map(x=>path.relative(root,x)).join(' -> ')); return;} seen.set(f,'open'); stack.push(f); for(const d of deps(f)) if(fs.existsSync(d)) dfs(d); stack.pop(); seen.set(f,'done'); }
dfs(start);
for(const c of cycles) if(!c.includes('vendor')) console.log('CYCLE',c);
console.log('modules',seen.size);
