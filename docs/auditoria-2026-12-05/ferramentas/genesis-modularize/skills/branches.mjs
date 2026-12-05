import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree');
const code = readFileSync(process.argv[2], 'utf8');
const fnName = process.argv[3];
const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true });
let fn;
for (const st of ast.body) { const n = st.declaration || st; if (n.type === 'FunctionDeclaration' && n.id.name === fnName) fn = n; }
// does a statement always terminate (return/throw)?
function terminates(st) {
  if (!st) return false;
  switch (st.type) {
    case 'ReturnStatement': case 'ThrowStatement': return true;
    case 'BlockStatement': return st.body.some(terminates);
    case 'IfStatement': return !!st.alternate && terminates(st.consequent) && terminates(st.alternate);
    case 'TryStatement': return terminates(st.block) && (!st.handler || terminates(st.handler.body));
    default: return false;
  }
}
const src = (n) => code.slice(n.range[0], n.range[1]).replace(/\s+/g, ' ');
// collect ids and per-branch facts
const rows = [];
for (const st of fn.body.body) {
  if (st.type !== 'IfStatement') continue;
  const t = src(st.test);
  if (!/act\.id ===/.test(t)) continue;
  const body = src(st.consequent);
  const ids = [...t.matchAll(/'([^']+)'/g)].map(m => m[1]);
  rows.push({ ids: ids.join('|'), start: st.loc.start.line, end: st.loc.end.line, terminates: terminates(st.consequent), mutatesId: /act\.id\s*=[^=]/.test(body), setsAction: (body.match(/player\.action\s*=\s*(?!null)[^=;]+/g) || []).join(' ; '), elseBranch: !!st.alternate });
}
for (const r of rows) console.log(`${r.start}-${r.end}`.padEnd(11), r.ids.padEnd(42), 'term=' + r.terminates, r.mutatesId ? 'MUTATES-ID' : '', r.setsAction ? 'SETS:' + r.setsAction : '', r.elseBranch ? 'HAS-ELSE' : '');
