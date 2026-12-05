// Calls executed synchronously while createHUD runs (not inside nested functions), plus listen() pair uniqueness.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const code = readFileSync(process.argv[2], 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const hud = ast.body.map((s) => s.declaration || s).find((d) => d.id?.name === 'createHUD');
const calls = [];
const listens = [];
function visit(n, inFn) {
  if (!n || typeof n.type !== 'string') return;
  const isFn = /Function/.test(n.type);
  if (n.type === 'CallExpression') {
    const callee = code.slice(n.callee.start, n.callee.end);
    if (!inFn) calls.push(`${n.loc.start.line}: ${callee}`);
    if (callee === 'listen') listens.push({ line: n.loc.start.line, el: code.slice(n.arguments[0].start, n.arguments[0].end), type: code.slice(n.arguments[1].start, n.arguments[1].end), inFn });
  }
  for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach((x) => visit(x, inFn || isFn)); else if (v && typeof v.type === 'string') visit(v, inFn || isFn); }
}
for (const st of hud.body.body) if (st.type !== 'FunctionDeclaration') visit(st, false);
const filtered = calls.filter((c) => !/: listen$/.test(c));
console.log('construction-time calls (excluding listen):'); console.log(filtered.join('\n'));
console.log('listen calls:', listens.length, 'inside nested fns:', listens.filter((l) => l.inFn).length);
const pairs = new Map(); for (const l of listens) { const k = l.el + ' ' + l.type; pairs.set(k, [...(pairs.get(k) || []), l.line]); }
for (const [k, ls] of pairs) if (ls.length > 1) console.log('DUP pair', k, ls.join(','));
