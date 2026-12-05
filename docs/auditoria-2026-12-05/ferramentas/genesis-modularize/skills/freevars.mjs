// For a line range inside function F: which of F's own scope variables (params/locals) are referenced, read or written.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree'); const eslintScope = require('eslint-scope');
const [file, fnName, a, b] = process.argv.slice(2);
const code = readFileSync(file, 'utf8');
const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true });
const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
let fn; for (const st of ast.body) { const n = st.declaration || st; if (n.type === 'FunctionDeclaration' && n.id.name === fnName) fn = n; }
const fnScope = sm.acquire(fn);
// collect all scopes nested in fn that are NOT inside the range; variables declared in fn scope or in block scopes enclosing the range
const out = {};
for (const s of sm.scopes) for (const r of s.references) {
  const l = r.identifier.loc.start.line; if (l < +a || l > +b) continue;
  const v = r.resolved; if (!v) continue;
  const declLine = v.defs[0]?.name.loc.start.line;
  if (v.scope.type === 'module' || v.scope.type === 'global') continue;
  if (declLine >= +a && declLine <= +b) continue; // declared inside range
  const e = out[v.name] ||= { decl: declLine, r: 0, w: 0 }; if (r.isRead()) e.r++; if (r.isWrite()) e.w++;
}
console.log(fnName, a + '-' + b, JSON.stringify(out));
