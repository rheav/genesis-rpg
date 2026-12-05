import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = '/Users/rheavictor/Code/apps/genesis-rpg';
const { blocks } = JSON.parse(readFileSync(new URL('./blocks.json', import.meta.url), 'utf8'));
const css = readFileSync(join(ROOT, 'styles.css'), 'utf8').split('\n');
const walk = (d, o=[]) => { for (const e of readdirSync(d)) { const f=join(d,e); statSync(f).isDirectory()? walk(f,o) : f.endsWith('.js') && o.push(f);} return o; };
const srcFiles = [join(ROOT,'index.html'), ...walk(join(ROOT,'src'))];
const src = srcFiles.map(f => [f.replace(ROOT+'/',''), readFileSync(f,'utf8')]);
// 1) tokens
const classes = new Map();
for (const b of blocks) {
  if (b.prelude.startsWith('@')) continue;
  for (const m of b.prelude.matchAll(/([.#])(-?[_a-zA-Z][\w-]*)/g)) {
    const key = m[1]+m[2];
    if (!classes.has(key)) classes.set(key, []);
    classes.get(key).push(b.start);
  }
}
const unused = [], dynamicOnly = [];
for (const [key, lines] of classes) {
  const name = key.slice(1);
  const re = new RegExp('(^|[^\\w-])' + name.replace(/[-]/g,'\\-') + '(?![\\w-])');
  const hits = src.filter(([f, t]) => re.test(t)).map(([f]) => f);
  if (hits.length) continue;
  // dynamic: prefix followed by ${ or ' + or " +
  const parts = name.split('-'); let dyn = null;
  for (let k = parts.length - 1; k >= 1; k--) {
    const pre = parts.slice(0, k).join('-') + '-';
    const reDyn = new RegExp(pre.replace(/-/g,'\\-') + "(\\$\\{|['\"`]\\s*\\+)");
    const h = src.filter(([f,t]) => reDyn.test(t)).map(([f])=>f);
    if (h.length) { dyn = pre + '* in ' + [...new Set(h)].join(','); break; }
  }
  (dyn ? dynamicOnly : unused).push(`${key}  (css lines ${[...new Set(lines)].join(',')})${dyn ? '  dynamic: '+dyn : ''}`);
}
console.log('== tokens in selectors:', classes.size);
console.log('== NOT FOUND in index.html/src (not even as dynamic prefix):', unused.length); unused.forEach(x=>console.log('  ', x));
console.log('== only found as dynamic prefix:', dynamicOnly.length); dynamicOnly.forEach(x=>console.log('  ', x));
// 2) duplicate selectors and overridden declarations
const decls = (b) => { const body = css.slice(b.start-1, b.end).join('\n'); const inner = body.slice(body.indexOf('{')+1, body.lastIndexOf('}')).replace(/\/\*[\s\S]*?\*\//g,''); const out = {}; for (const d of inner.split(';')) { const i = d.indexOf(':'); if (i<0) continue; out[d.slice(0,i).trim()] = d.slice(i+1).trim().replace(/\s+/g,' '); } return out; };
const bySel = new Map();
for (const b of blocks) { if (b.prelude.startsWith('@')) continue; for (const s of b.prelude.split(',').map(x=>x.trim())) { if (!bySel.has(s)) bySel.set(s, []); bySel.get(s).push(b); } }
console.log('== selectors defined in more than one top-level rule:');
for (const [s, bs] of bySel) {
  if (bs.length < 2) continue;
  const info = bs.map(b => `${b.start}-${b.end}${b.prelude.includes(',')?'(grp)':''}`).join(' , ');
  // dead declarations: a prop set in earlier rule and again in a later rule with exact same selector
  const dead = [];
  for (let a = 0; a < bs.length; a++) for (let c = a+1; c < bs.length; c++) { const A = decls(bs[a]), C = decls(bs[c]); for (const p of Object.keys(A)) if (p in C) dead.push(`${p}@${bs[a].start}${A[p]===C[p]?'(same value)':''}`); }
  console.log(`  ${s}: ${info}${dead.length ? '  overridden: ' + dead.join(' ') : ''}`);
}
// 3) identical declaration blocks across distinct rules
const byBody = new Map();
for (const b of blocks) { if (b.prelude.startsWith('@')) continue; const d = decls(b); const k = JSON.stringify(Object.entries(d).sort()); if (Object.keys(d).length < 2) continue; if (!byBody.has(k)) byBody.set(k, []); byBody.get(k).push(`${b.prelude} @${b.start}`); }
console.log('== identical declaration blocks (>=2 props):');
for (const [k, v] of byBody) if (v.length > 1) console.log('  ', v.join('  ||  '));
