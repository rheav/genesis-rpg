// count references (incl. shorthand props) to each boot-level `let` binding, and shorthand occurrences
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const [file, fname] = process.argv.slice(2);
const ast = acorn.parse(readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true });
let fn = ast.body.find((s) => s.id?.name === fname || s.declaration?.id?.name === fname); fn = fn.declaration || fn;
const lets = new Map();
for (const st of fn.body.body) if (st.type === 'VariableDeclaration' && st.kind === 'let') for (const d of st.declarations) lets.set(d.id.name, { refs: 0, shorthand: [] });
(function walk(n, parent, key) {
  if (!n || typeof n.type !== 'string') return;
  if (n.type === 'Identifier' && lets.has(n.name)) {
    const skip = (parent?.type === 'MemberExpression' && key === 'property' && !parent.computed) || (parent?.type === 'Property' && key === 'key' && !parent.shorthand && !parent.computed) || (parent?.type === 'VariableDeclarator' && key === 'id');
    if (!skip) { const e = lets.get(n.name); e.refs++; if (parent?.type === 'Property' && parent.shorthand && key === 'value') e.shorthand.push(n.loc.start.line); }
  }
  for (const k of Object.keys(n)) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach((c) => walk(c, n, k)); else if (v && typeof v.type === 'string') walk(v, n, k); }
})(fn.body, fn, 'body');
let total = 0; for (const [k, v] of lets) { total += v.refs; console.log(k.padEnd(22), String(v.refs).padStart(4), v.shorthand.length ? 'shorthand@' + v.shorthand.join(',') : ''); }
console.log('TOTAL', total);
