// Check each original top-level statement appears verbatim (export-stripped) in exactly one copy file.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const [orig, copyRoot] = process.argv.slice(2);
const parse = (c) => acorn.parse(c, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const strip = (s) => s.replace(/^export\s+/, '');
const oc = readFileSync(orig, 'utf8');
const files = [];
(function walk(d) { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })(copyRoot);
const where = new Map();
for (const f of files) {
  if (/organicSprites|arena\.js|assets\.js|camera\.js/.test(f)) continue;
  const c = readFileSync(f, 'utf8');
  for (const st of parse(c).body) {
    if (st.type === 'ImportDeclaration') continue;
    const t = strip(c.slice(st.start, st.end));
    if (!where.has(t)) where.set(t, []);
    where.get(t).push(f.replace(copyRoot, ''));
  }
}
let miss = 0;
for (const st of parse(oc).body) {
  if (st.type === 'ImportDeclaration') continue;
  const t = strip(oc.slice(st.start, st.end));
  const w = where.get(t);
  const name = (st.declaration || st).id?.name || (st.declaration || st).declarations?.map((d) => d.id.name).join(',');
  if (!w) { miss++; console.log('NOT VERBATIM', st.loc.start.line + '-' + st.loc.end.line, name); }
  else if (w.length > 1) console.log('DUP', name, w);
}
console.log('top-level stmts', parse(oc).body.length, 'not-verbatim', miss);
