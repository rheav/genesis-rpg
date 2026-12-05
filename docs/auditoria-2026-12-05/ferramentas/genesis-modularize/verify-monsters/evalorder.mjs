// simulate ESM evaluation order (post-order DFS) from an entry; print position of given files
import fs from 'fs'; import path from 'path';
const root=process.argv[2]; const entry=path.resolve(root,process.argv[3]);
const re=/^\s*(?:import|export)\s[^;]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gms;
const seen=new Set(); const order=[];
function deps(f){const s=fs.readFileSync(f,'utf8');const o=[];let m;re.lastIndex=0;while((m=re.exec(s))){const sp=m[1]||m[2];if(sp.startsWith('.'))o.push(path.resolve(path.dirname(f),sp));}return o;}
function dfs(f){if(seen.has(f))return;seen.add(f);for(const d of deps(f))dfs(d);order.push(path.relative(root,f));}
dfs(entry);
const want=process.argv.slice(4);
console.log(order.filter(f=>!f.startsWith('vendor')).map((f,i)=>i+':'+f).filter(x=>want.length===0||want.some(w=>x.includes(w))).join('\n'));
