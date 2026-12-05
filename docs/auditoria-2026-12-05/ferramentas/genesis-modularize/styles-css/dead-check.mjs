// Pre-existing dead declarations: earlier simple-compound rule overridden by a later one with same specificity on co-occurring classes.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = '/Users/rheavictor/Code/apps/genesis-rpg';
const { blocks } = JSON.parse(readFileSync(new URL('./blocks.json', import.meta.url), 'utf8'));
const lines = readFileSync(join(ROOT, 'styles.css'), 'utf8').split('\n');
const walk = (d, o=[]) => { for (const e of readdirSync(d)) { const f=join(d,e); statSync(f).isDirectory()? walk(f,o) : f.endsWith('.js') && o.push(f);} return o; };
const lists = [];
for (const f of [join(ROOT,'index.html'), ...walk(join(ROOT,'src'))]) { const t = readFileSync(f,'utf8'); for (const m of t.matchAll(/class(?:Name)?\s*=\s*(["'`])([\s\S]*?)\1/g)) lists.push(new Set(m[2].replace(/\$\{[^}]*\}/g,' ').split(/\s+/).filter(Boolean))); }
const decls = (b) => { const body = lines.slice(b.start-1, b.end).join('\n'); const inner = body.slice(body.indexOf('{')+1, body.lastIndexOf('}')); const o = {}; for (const d of inner.split(';')) { const i = d.indexOf(':'); if (i>0) o[d.slice(0,i).trim()] = d.slice(i+1).trim(); } return o; };
const simple = [];
for (const b of blocks) { if (b.prelude.startsWith('@')) continue; for (const s of b.prelude.split(',').map(x=>x.trim())) if (/^(\.[\w-]+)+$/.test(s)) simple.push({ s, cls: s.slice(1).split('.'), b, d: decls(b) }); }
const covers = (p, q) => p === q || q.startsWith(p + '-') && ['border','background','padding','margin','font','outline','grid','flex','overflow','transition'].includes(p);
for (let i = 0; i < simple.length; i++) for (let j = i+1; j < simple.length; j++) {
  const A = simple[i], B = simple[j]; if (A.b === B.b || A.b.start > B.b.start) continue; if (A.cls.length !== B.cls.length) continue;
  if (A.s === B.s) continue; // same selector handled by analyze.mjs
  const need = [...new Set([...A.cls, ...B.cls])];
  if (!lists.some(L => need.every(c => L.has(c)))) continue;
  const dead = Object.keys(A.d).filter(p => Object.keys(B.d).some(q => covers(q, p)));
  if (dead.length) console.log(`${A.s} @${A.b.start}  overridden by  ${B.s} @${B.b.start}: ${dead.join(', ')}`);
}
