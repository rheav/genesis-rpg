import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree');
const eslintScope = require('eslint-scope');
const code = readFileSync(process.argv[2], 'utf8');
const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true });
const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
const mod = sm.scopes.find(s => s.type === 'module');
const refs = [];
for (const s of sm.scopes) for (const r of s.references) if (r.resolved && r.resolved.scope === mod) refs.push({ name: r.identifier.name, line: r.identifier.loc.start.line });
const ranges = JSON.parse(process.argv[3]);
const groups = {};
for (const [label, a, b, grp] of ranges) {
  const names = [...new Set(refs.filter(r => r.line >= a && r.line <= b).map(r => r.name))].sort();
  console.log(label.padEnd(34), `${a}-${b}`.padEnd(10), names.join(' '));
  if (grp) { groups[grp] ||= new Set(); names.forEach(n => groups[grp].add(n)); }
}
console.log('\nPER GROUP:');
for (const [g, s] of Object.entries(groups)) console.log(g.padEnd(10), [...s].sort().join(' '));
