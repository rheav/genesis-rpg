import { readFileSync, readdirSync, statSync } from 'node:fs'; import { join } from 'node:path';
const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const walk=(d,o=[])=>{for(const e of readdirSync(d)){const f=join(d,e); statSync(f).isDirectory()?walk(f,o):(f.endsWith('.js')&&o.push(f));} return o;};
const srcs=[join(ROOT,'index.html'),...walk(join(ROOT,'src'))].map(f=>({f,t:readFileSync(f,'utf8')}));
const lines=readFileSync(process.env.F||'flips.txt','utf8').trim().split('\n').filter(l=>l.includes('<->'));
const subj=(sel)=>{const parts=sel.trim().split(/\s*[\s>+~]\s*/); const last=parts[parts.length-1]; return (last.replace(/:not\([^)]*\)/g,'').match(/\.[\w-]+/g)||[]).map(x=>x.slice(1));};
const idx=(name)=>{const re=new RegExp('(?<![\\w-])'+name.replace(/[-]/g,'\\-')+'(?![\\w-])','g'); const hits=[]; for(const s of srcs){ for(const m of s.t.matchAll(re)) hits.push([s.f,m.index]); } return hits;};
// dynamic prefixes like `rarity-${x}` : treat class "item-rarity-epic" as matching prefix "item-rarity-"
const idxDyn=(name)=>{ let h=idx(name); const m=name.match(/^(.*-)[a-z]+$/); if(m){ const re=new RegExp(m[1].replace(/-/g,'\\-')+'\\$\\{','g'); for(const s of srcs) for(const mm of s.t.matchAll(re)) h.push([s.f,mm.index]); } return h; };
const near=(a,b,W=Number(process.env.W||400))=>{const ha=idxDyn(a), hb=idxDyn(b); return ha.some(([f,i])=>hb.some(([g,j])=>f===g&&Math.abs(i-j)<W));};
const groups=new Map();
for(const l of lines){ const [lhs,rhs]=l.split('  <->  '); const sa=lhs.replace(/^\d+\[[^\]]+\] /,''); const sb=rhs.replace(/^\d+\[[^\]]+\] /,'').replace(/  spec=.*/,'');
  const A=subj(sa), B=subj(sb); const need=[...new Set([...A,...B])].filter(c=>!/^is-|^has-/.test(c)); 
  const key=need.sort().join(' + ')||'(no class subject) '+sa+' | '+sb; (groups.get(key)||groups.set(key,[]).get(key)).push(l); }
const keep=[];
for(const [key,ls] of groups){ const need=key.startsWith('(')?[]:key.split(' + ');
  let possible = need.length<=1 || need.every((c,i)=>need.every((d,j)=> i===j || near(c,d)));
  if(possible) keep.push([key,ls]); }
for(const [key,ls] of keep){ console.log('## '+key+'  ('+ls.length+')'); for(const l of ls.slice(0,4)) console.log('   '+l); }
console.log('groups',groups.size,'kept',keep.length);
