import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const [, , file, fname, objName] = process.argv;
const code = readFileSync(file, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const st = ast.body.find((s) => (s.declaration || s).id?.name === fname);
const fn = st.declaration || st;
const scope = new Set();
fn.params.forEach(p => { if (p.type==='Identifier') scope.add(p.name); else if (p.left) scope.add(p.left.name); });
for (const s of fn.body.body) {
  if (s.type === 'VariableDeclaration') s.declarations.forEach(d => d.id.type==='Identifier' ? scope.add(d.id.name) : d.id.properties?.forEach(p=>scope.add(p.value.name)));
  if (s.type === 'FunctionDeclaration') scope.add(s.id.name);
}
function walk(n, cb, p, k) { if (!n || typeof n.type !== 'string') return; cb(n, p, k); for (const key of Object.keys(n)) { if (['loc','start','end','type'].includes(key)) continue; const v = n[key]; if (Array.isArray(v)) v.forEach(c => c && walk(c, cb, n, key)); else if (v && typeof v.type === 'string') walk(v, cb, n, key); } }
const decl = fn.body.body.find(s => s.type === 'VariableDeclaration' && s.declarations[0].id.name === objName);
const obj = decl.declarations[0].init;
for (const prop of obj.properties) {
  const v = prop.value;
  if (!(v.type === 'FunctionExpression' || v.type === 'ArrowFunctionExpression' || prop.kind === 'get' || prop.method)) continue;
  const reads = new Set();
  walk(v, (n, p, k) => { if (n.type === 'Identifier' && scope.has(n.name) && !(p?.type === 'MemberExpression' && k === 'property' && !p.computed) && !(p?.type==='Property' && k==='key' && !p.shorthand)) reads.add(n.name); });
  console.log(`${prop.loc.start.line}-${prop.loc.end.line}\t${prop.kind==='get'?'get ':''}${prop.key.name}\t${[...reads].join(',')}`);
}
