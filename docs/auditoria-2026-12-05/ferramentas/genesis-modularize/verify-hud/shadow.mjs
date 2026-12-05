// Any inner-scope declaration that shadows a createHUD-level or module-level name (would change meaning on rename/move)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/package.json');
const eslintScope = require('eslint-scope');
const code = readFileSync(process.argv[2], 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true, ranges: true });
const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
const modScope = sm.globalScope.childScopes[0];
const hudFn = ast.body.map((s) => s.declaration || s).find((d) => d.id?.name === 'createHUD');
const hudScope = sm.acquire(hudFn);
const outer = new Set([...modScope.variables, ...hudScope.variables].map((v) => v.name));
const hits = [];
for (const sc of sm.scopes) {
  if (sc === modScope || sc === hudScope || sc === sm.globalScope) continue;
  for (const v of sc.variables) if (outer.has(v.name) && v.defs.length) hits.push(`${v.name}@${v.defs[0].name.loc.start.line}`);
}
console.log(hits.join('\n') || 'no shadowing');
