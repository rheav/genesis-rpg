// Checks whether a proposed file split (load order + line ranges) can change the cascade.
// Usage: node reorder-check.mjs plan.json
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = '/Users/rheavictor/Code/apps/genesis-rpg';
const here = (p) => new URL(p, import.meta.url);
const { blocks } = JSON.parse(readFileSync(here('./blocks.json'), 'utf8'));
const plan = JSON.parse(readFileSync(process.argv[2], 'utf8')); // [{file, ranges:[[a,b],...]}]
const lines = readFileSync(join(ROOT, 'styles.css'), 'utf8').split('\n');
// coverage: every line 1..N in exactly one range, no overlaps
const owner = new Array(lines.length + 1).fill(null);
for (const f of plan) for (const [a, b] of f.ranges) for (let l = a; l <= b; l++) { if (owner[l]) throw new Error(`line ${l} in ${owner[l]} and ${f.file}`); owner[l] = f.file; }
const missing = []; for (let l = 1; l <= lines.length; l++) if (!owner[l] && lines[l-1].trim() !== '') missing.push(l);
if (missing.length) throw new Error('uncovered non-blank lines: ' + missing.slice(0, 20).join(','));
for (const b of blocks) { const set = new Set(); for (let l = b.start; l <= b.end; l++) set.add(owner[l]); if (set.size > 1) throw new Error(`block ${b.start}-${b.end} split across ${[...set]}`); }
// new order key = (file index, position inside file in range order)
const pos = new Map(); let k = 0;
for (const f of plan) for (const [a, b] of f.ranges) for (let l = a; l <= b; l++) pos.set(l, k++);
// markup class co-occurrence
const walk = (d, o=[]) => { for (const e of readdirSync(d)) { const f=join(d,e); statSync(f).isDirectory()? walk(f,o) : f.endsWith('.js') && o.push(f);} return o; };
const lists = [];
for (const f of [join(ROOT,'index.html'), ...walk(join(ROOT,'src'))]) {
  const t = readFileSync(f, 'utf8');
  for (const m of t.matchAll(/class(?:Name)?\s*=\s*(["'`])([\s\S]*?)\1/g)) lists.push(new Set(m[2].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/).filter(Boolean)));
}
const isState = (c) => /^is-|^has-/.test(c);
const coOccur = (A, B) => { const need = [...new Set([...A, ...B])].filter(c => !isState(c)); if (need.length <= 1) return true; return lists.some(L => need.every(c => L.has(c))) || [...A].some(c => B.has(c) && !isState(c)); };
const spec = (sel) => { const s = sel.replace(/::?[\w-]+\([^)]*\)/g, (m) => m.startsWith('::') ? '::x' : (m.startsWith(':not(') ? m.slice(5, -1) : ':x')); const ids = (s.match(/#[\w-]+/g)||[]).length; const cls = (s.match(/\.[\w-]+|\[[^\]]+\]|(?<!:):[\w-]+/g)||[]).length; const el = (s.replace(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|:[\w-]+/g,' ').match(/(^|[\s>+~])[a-zA-Z][\w-]*/g)||[]).length + (s.match(/::[\w-]+/g)||[]).length; return [ids, cls, el].join(','); };
const subject = (sel) => { const parts = sel.trim().split(/\s*[\s>+~]\s*/); const last = parts[parts.length-1]; return { classes: new Set((last.replace(/:not\([^)]*\)/g,'').match(/\.[\w-]+/g)||[]).map(x=>x.slice(1))), pseudoEl: (last.match(/::[\w-]+/)||[''])[0] }; };
const fam = (p) => { if (/^(top|left|right|bottom|inset)$/.test(p)) return 'inset'; if (/^(gap|row-gap|column-gap)$/.test(p)) return 'gap'; return p.split('-')[0]; };
const decls = (b) => { const body = lines.slice(b.start-1, b.end).join('\n'); const inner = body.slice(body.indexOf('{')+1, body.lastIndexOf('}')).replace(/\/\*[\s\S]*?\*\//g,''); const o = {}; for (const d of inner.split(';')) { const i = d.indexOf(':'); if (i>0) o[d.slice(0,i).trim()] = d.slice(i+1).trim(); } return o; };
const rules = blocks.filter(b => !b.prelude.startsWith('@')).map(b => ({ b, sels: b.prelude.split(',').map(s => s.trim()), d: decls(b), p: pos.get(b.start) }));
let flips = 0, conflicts = 0;
for (let i = 0; i < rules.length; i++) for (let j = i + 1; j < rules.length; j++) {
  const A = rules[i], B = rules[j]; // A originally before B
  if (A.p < B.p) continue; flips++;
  const famA = new Map(Object.keys(A.d).map(p => [fam(p), p])); const shared = Object.keys(B.d).filter(p => famA.has(fam(p)) && !(A.d[p] !== undefined && A.d[p] === B.d[p]));
  if (!shared.length) continue;
  for (const sa of A.sels) for (const sb of B.sels) {
    if (spec(sa) !== spec(sb)) continue; const xa = subject(sa), xb = subject(sb); if (xa.pseudoEl !== xb.pseudoEl) continue;
    if (!coOccur(xa.classes, xb.classes)) continue;
    conflicts++; console.log(`CONFLICT  ${A.b.start}:${sa}  [${owner[A.b.start]}]  <->  ${B.b.start}:${sb}  [${owner[B.b.start]}]  props: ${shared.join(',')}`);
  }
}
for (const f of plan) console.log(f.file.padEnd(26), f.ranges.map(r=>r.join('-')).join(' + ').padEnd(40), f.ranges.reduce((s,[a,b])=>s+b-a+1,0), 'lines');
console.log(`flipped rule pairs: ${flips}, possible cascade conflicts: ${conflicts}`);
