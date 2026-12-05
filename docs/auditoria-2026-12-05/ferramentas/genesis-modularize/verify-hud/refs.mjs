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
for (const name of process.argv.slice(3)) {
  const v = hudScope.set.get(name) || sm.globalScope.childScopes[0].set.get(name);
  if (!v) { console.log(name, 'NOT FOUND'); continue; }
  console.log(name.padEnd(24), v.references.map((r) => r.identifier.loc.start.line + (r.isWrite() ? 'W' : '')).join(','));
}
