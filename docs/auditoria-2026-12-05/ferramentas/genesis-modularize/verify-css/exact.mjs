import { readFileSync, readdirSync, statSync } from 'node:fs'; import { join } from 'node:path';
const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const walk=(d,o=[])=>{for(const e of readdirSync(d)){const f=join(d,e); statSync(f).isDirectory()?walk(f,o):(f.endsWith('.js')&&o.push(f));} return o;};
const attrs=[];
for(const f of [join(ROOT,'index.html'),...walk(join(ROOT,'src'))]){ const t=readFileSync(f,'utf8');
  for(const m of t.matchAll(/class(?:Name)?\s*=\s*(\\?["'`])([\s\S]*?)\1/g)) attrs.push({f,v:m[2]});
  for(const m of t.matchAll(/className\s*=\s*([^;\n]+)/g)) attrs.push({f,v:m[1]}); }
const groups=readFileSync(process.argv[2],'utf8').split('\n').filter(l=>l.startsWith('## ')).map(l=>l.slice(3).replace(/\s+\(\d+\)$/,'').split(' + '));
const has=(v,c)=>{ const re=new RegExp('(?<![\\w-])'+c+'(?![\\w-])'); if(re.test(v)) return 'lit'; const m=c.match(/^(.*-)[\w]+$/); if(m && v.includes(m[1]+'${')) return 'dyn'; return false; };
for(const g of groups){ const hits=attrs.filter(a=>g.every(c=>has(a.v,c))); if(hits.length) console.log('CO-OCCUR',g.join('+'),hits.map(h=>h.f.split('/').pop()+': '+h.v.slice(0,80)).join(' || ')); }
// attributes with a free-standing ${...} token (could inject any class)
const free=attrs.filter(a=>/(^|\s)\$\{[^}]*\}/.test(a.v));
console.log('free-token class attrs:',free.length); for(const a of free) console.log('  ',a.f.split('/').pop(),'|',a.v.replace(/\s+/g,' ').slice(0,110));
