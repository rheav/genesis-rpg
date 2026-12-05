// List top-level initializers that call functions / have side effects, with callee names.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
import * as walk from '/private/tmp/claude-501/s/584906860767/scratchpad/genesis-modularize/deps/node_modules/acorn-walk/dist/walk.mjs';
const code = readFileSync(process.argv[2], 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const callees = new Map();
for (const st of ast.body) {
  const n = st.declaration || st;
  if (n.type === 'FunctionDeclaration' || n.type === 'ImportDeclaration') continue;
  if (n.type !== 'VariableDeclaration') { console.log('NON-DECL top-level stmt', n.type, st.loc.start.line); continue; }
  for (const d of n.declarations) {
    walk.recursive(d.init, null, { Function() {}, ArrowFunctionExpression() {}, FunctionExpression() {},
      CallExpression(c, s, cb) { const nm = c.callee.type === 'Identifier' ? c.callee.name : c.callee.type === 'MemberExpression' ? (c.callee.object.name || '?') + '.' + (c.callee.property.name || '?') : '?'; const k = nm; if (!callees.has(k)) callees.set(k, []); callees.get(k).push(d.id.name + '@' + st.loc.start.line); cb(c.callee, s); for (const a of c.arguments) cb(a, s); },
      NewExpression(c, s, cb) { const k = 'new ' + (c.callee.name || '?'); if (!callees.has(k)) callees.set(k, []); callees.get(k).push(d.id.name + '@' + st.loc.start.line); for (const a of c.arguments) cb(a, s); } });
  }
}
for (const [k, v] of callees) console.log(k, v.length, [...new Set(v)].slice(0, 12).join(' '));
