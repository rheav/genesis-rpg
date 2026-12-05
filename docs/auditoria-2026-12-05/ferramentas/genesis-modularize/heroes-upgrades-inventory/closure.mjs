// Inner inventory of a factory function: closure-level decls, their line ranges, and which
// closure vars each inner statement reads / writes (Identifier assignment or ++/--).
// Approximation: ignores shadowing by inner params/locals (flags names that are re-declared).
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const [file, fnName] = process.argv.slice(2);
const code = readFileSync(file, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });

let fn;
for (const n of ast.body) {
  const d = n.declaration || n;
  if (d.type === 'FunctionDeclaration' && d.id.name === fnName) fn = d;
}
const params = fn.params.map(p => code.slice(p.start, p.end));
const body = fn.body.body;

function patNames(p, out = []) {
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => patNames(q.value || q.argument, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach(e => patNames(e, out));
  else if (p.type === 'AssignmentPattern') patNames(p.left, out);
  else if (p.type === 'RestElement') patNames(p.argument, out);
  return out;
}

const closure = new Set();
fn.params.forEach(p => patNames(p, []).forEach(n => closure.add(n)));
const items = [];
for (const s of body) {
  let names = [], kind = s.type;
  if (s.type === 'FunctionDeclaration') names = [s.id.name];
  else if (s.type === 'VariableDeclaration') { s.declarations.forEach(d => patNames(d.id, names)); kind = s.kind; }
  names.forEach(n => closure.add(n));
  items.push({ s, names, kind });
}

function scan(node, reads, writes) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach(c => scan(c, reads, writes)); return; }
  if (node.type === 'Identifier') { if (closure.has(node.name)) reads.add(node.name); return; }
  if (node.type === 'AssignmentExpression' || node.type === 'UpdateExpression') {
    const tgt = node.left || node.argument;
    if (tgt.type === 'Identifier' && closure.has(tgt.name)) writes.add(tgt.name);
  }
  for (const k of Object.keys(node)) {
    if (k === 'loc' || k === 'start' || k === 'end') continue;
    if (node.type === 'MemberExpression' && k === 'property' && !node.computed) continue;
    if (node.type === 'Property' && k === 'key' && !node.computed && !node.shorthand) continue;
    scan(node[k], reads, writes);
  }
}

console.log(`# ${fnName} params: ${params.join(', ')}  lines ${fn.loc.start.line}-${fn.loc.end.line}`);
for (const it of items) {
  const r = new Set(), w = new Set();
  scan(it.s, r, w);
  it.names.forEach(n => r.delete(n));
  const a = it.s.loc.start.line, b = it.s.loc.end.line;
  const label = it.kind === 'ReturnStatement' ? 'RETURN' : `${it.kind} ${it.names.join(',')}`;
  console.log(`${a}-${b} (${b - a + 1}) ${label}${it.s.type !== 'FunctionDeclaration' && it.kind !== 'ReturnStatement' && it.kind !== 'const' && it.kind !== 'let' ? ' :: ' + code.slice(it.s.start, Math.min(it.s.end, it.s.start + 70)).replace(/\n/g, ' ') : ''}`);
  console.log(`    reads=[${[...r].join(',')}]`);
  if (w.size) console.log(`    WRITES=[${[...w].join(',')}]`);
  if (it.kind === 'ReturnStatement' && it.s.argument?.type === 'ObjectExpression') {
    console.log('    returned keys: ' + it.s.argument.properties.map(p => p.key ? (p.key.name || p.key.value) : '...' + code.slice(p.argument.start, p.argument.end)).join(', '));
  }
}
