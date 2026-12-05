// List properties of `const player = {...}` inside createPlayer with line ranges, closure reads/writes,
// `this.` usage, module-level imports used.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const [file, fnName, varName] = process.argv.slice(2);
const code = readFileSync(file, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const top = new Set();
for (const n of ast.body) {
  if (n.type === 'ImportDeclaration') n.specifiers.forEach(s => top.add(s.local.name));
  const d = n.declaration || n;
  if (d.type === 'FunctionDeclaration') top.add(d.id.name);
  if (d.type === 'VariableDeclaration') d.declarations.forEach(x => top.add(x.id.name));
}
let fn;
for (const n of ast.body) { const d = n.declaration || n; if (d.type === 'FunctionDeclaration' && d.id.name === fnName) fn = d; }
const closure = new Set(['heroId', 'wxOrOpts', 'wzArg', 'optsArg']);
let obj;
for (const s of fn.body.body) {
  if (s.type === 'VariableDeclaration') for (const d of s.declarations) { if (d.id.type === 'Identifier') closure.add(d.id.name); if (d.id.name === varName) obj = d.init; }
  if (s.type === 'FunctionDeclaration') closure.add(s.id.name);
}
function scan(node, acc) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach(c => scan(c, acc)); return; }
  if (node.type === 'ThisExpression') acc.thisUse = true;
  if (node.type === 'Identifier') { if (closure.has(node.name)) acc.r.add(node.name); else if (top.has(node.name)) acc.m.add(node.name); return; }
  if (node.type === 'MemberExpression' && node.object.type === 'ThisExpression' && !node.computed) acc.thisProps.add(node.property.name);
  if (node.type === 'MemberExpression' && node.object.type === 'Identifier' && node.object.name === varName && !node.computed) acc.selfProps.add(node.property.name);
  if (node.type === 'AssignmentExpression' || node.type === 'UpdateExpression') {
    const t = node.left || node.argument;
    if (t.type === 'Identifier' && closure.has(t.name)) acc.w.add(t.name);
  }
  for (const k of Object.keys(node)) {
    if (k === 'loc' || k === 'start' || k === 'end') continue;
    if (node.type === 'MemberExpression' && k === 'property' && !node.computed) continue;
    if (node.type === 'Property' && k === 'key' && !node.computed && !node.shorthand) continue;
    scan(node[k], acc);
  }
}
let dataLines = 0;
for (const p of obj.properties) {
  const a = p.loc.start.line, b = p.loc.end.line;
  const key = p.key ? (p.key.name ?? p.key.value) : '...spread';
  const isFn = p.method || ['FunctionExpression', 'ArrowFunctionExpression'].includes(p.value?.type);
  const isAccessor = p.kind === 'get' || p.kind === 'set';
  const acc = { r: new Set(), w: new Set(), m: new Set(), thisProps: new Set(), selfProps: new Set(), thisUse: false };
  scan(p.value, acc);
  if (!isFn && !isAccessor) { dataLines += b - a + 1; if (b - a < 2 && !acc.r.size) continue; }
  console.log(`${a}-${b} (${b - a + 1}) ${isAccessor ? p.kind + ' ' : ''}${key}${isFn ? '()' : ''}` +
    (acc.r.size ? ` closure=[${[...acc.r]}]` : '') + (acc.w.size ? ` WRITES=[${[...acc.w]}]` : '') +
    (acc.m.size ? ` mod=[${[...acc.m]}]` : '') + (acc.thisUse ? ` this.[${[...acc.thisProps].length}]` : '') +
    (acc.selfProps.size ? ` ${varName}.[${[...acc.selfProps]}]` : ''));
}
console.log('data-ish prop lines', dataLines);
