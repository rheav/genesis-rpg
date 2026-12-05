// For each proposed module: createHUD-level names declared inside its ranges and referenced OUTSIDE them
// (=> must be returned by the factory / exported, or the outside code breaks).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/package.json');
const eslintScope = require('eslint-scope');
const code = readFileSync(process.argv[2], 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true, ranges: true });
const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
const hudFn = ast.body.map((s) => s.declaration || s).find((d) => d.id?.name === 'createHUD');
const hudScope = sm.acquire(hudFn);
const MODS = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const parseR = (s) => s.split(',').map((x) => { const [a, b] = x.split('-').map(Number); return [a, b ?? a]; });
const inR = (l, rs) => rs.some(([a, b]) => l >= a && l <= b);
// owner of a line among modules (first match)
const ownerOf = (l) => Object.entries(MODS).filter(([, s]) => inR(l, parseR(s.ranges))).map(([m]) => m).join('|') || 'hud.js';
for (const [mod, spec] of Object.entries(MODS)) {
  const rs = parseR(spec.ranges);
  const rows = [];
  for (const v of hudScope.variables) {
    const d = v.defs[0]?.name.loc.start.line;
    if (!d || !inR(d, rs)) continue;
    const out = new Map();
    for (const r of v.references) { const l = r.identifier.loc.start.line; if (d === l) continue; if (!inR(l, rs)) { const k = ownerOf(l) + (r.isWrite() ? '(W)' : ''); out.set(k, [...(out.get(k) || []), l]); } }
    if (out.size) rows.push(`  ${v.name.padEnd(28)} <- ${[...out].map(([k, ls]) => `${k}@${ls.join(',')}`).join('; ')}`);
  }
  if (rows.length) console.log(`=== ${mod}\n${rows.join('\n')}`);
}
