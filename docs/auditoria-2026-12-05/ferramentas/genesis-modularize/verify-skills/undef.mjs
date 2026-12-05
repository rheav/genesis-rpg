// Lists identifiers that resolve to no declaration/import in each ES module (= ReferenceError at runtime when reached).
// Usage: node undef.mjs file.js [file.js...]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree'); const eslintScope = require('eslint-scope');
const GLOBALS = new Set(Object.getOwnPropertyNames(globalThis).concat(['window','document','performance','requestAnimationFrame','cancelAnimationFrame','localStorage','navigator','HTMLCanvasElement','Image','AudioContext','location','undefined','console']));
let bad = 0;
for (const f of process.argv.slice(2)) {
  const ast = espree.parse(readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true });
  const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
  for (const r of sm.globalScope.through) if (!GLOBALS.has(r.identifier.name)) { bad++; console.log(`${f}:${r.identifier.loc.start.line} ${r.identifier.name}`); }
}
console.log(bad ? `${bad} unresolved` : 'no unresolved identifiers'); process.exit(bad ? 1 : 0);
