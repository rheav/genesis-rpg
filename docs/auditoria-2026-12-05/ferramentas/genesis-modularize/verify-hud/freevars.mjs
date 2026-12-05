// For each proposed module (set of snapshot line ranges), list identifiers referenced inside the ranges
// that resolve to createHUD-scope or module-scope declarations OUTSIDE those ranges.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/package.json');
const eslintScope = require('eslint-scope');

const code = readFileSync(process.argv[2], 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true, ranges: true });
const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
const moduleScope = sm.globalScope.childScopes[0];
const hudFn = ast.body.map((s) => s.declaration || s).find((d) => d.id?.name === 'createHUD');
const hudScope = sm.acquire(hudFn);

const MODS = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const parseR = (s) => s.split(',').map((x) => x.trim()).filter(Boolean).map((x) => { const [a, b] = x.split('-').map(Number); return [a, b ?? a]; });
const inR = (line, rs) => rs.some(([a, b]) => line >= a && line <= b);

// all refs in all scopes
const allRefs = [];
for (const sc of sm.scopes) for (const r of sc.references) allRefs.push(r);

for (const [mod, spec] of Object.entries(MODS)) {
  const rs = parseR(spec.ranges);
  const free = new Map();
  for (const r of allRefs) {
    const line = r.identifier.loc.start.line;
    if (!inR(line, rs)) continue;
    const v = r.resolved;
    if (!v) continue; // globals
    if (v.scope !== hudScope && v.scope !== moduleScope) continue;
    const defLine = v.defs[0]?.name.loc.start.line ?? v.identifiers[0]?.loc.start.line;
    if (inR(defLine, rs)) continue;
    const key = (v.scope === moduleScope ? 'M:' : 'H:') + v.name;
    const e = free.get(key) || { r: [], w: [] };
    (r.isWrite() ? e.w : e.r).push(line);
    free.set(key, e);
  }
  const given = new Set(spec.given || []);
  console.log(`\n=== ${mod}`);
  const rows = [...free.entries()].sort();
  for (const [k, e] of rows) {
    const name = k.slice(2);
    const ok = given.has(name) ? 'ok ' : 'MISSING';
    console.log(`  ${ok.padEnd(7)} ${k.padEnd(32)} ${e.w.length ? 'WRITE@' + e.w.join(',') + ' ' : ''}read@${e.r.slice(0, 8).join(',')}${e.r.length > 8 ? '…' : ''}`);
  }
}
