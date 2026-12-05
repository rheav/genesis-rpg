// Independent check of the modularization plan against the real (read-only) sources.
// usage: node scan.mjs <projectRoot>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const ROOT = process.argv[2];
const GLOBALS = new Set([...Object.getOwnPropertyNames(globalThis), 'undefined', 'window', 'document', 'performance', 'requestAnimationFrame', 'localStorage', 'navigator', 'Image', 'HTMLCanvasElement', 'ImageData', 'arguments', 'OffscreenCanvas']);

function parse(rel) {
  const code = readFileSync(join(ROOT, rel), 'utf8');
  return { code, ast: acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true }) };
}

// crude free-identifier collector: referenced minus declared-anywhere-inside
function freeVars(node) {
  const declared = new Set(), used = new Map();
  const pat = (p) => { if (!p) return; if (p.type === 'Identifier') declared.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => pat(q.value || q.argument)); else if (p.type === 'ArrayPattern') p.elements.forEach(pat); else if (p.type === 'AssignmentPattern') { pat(p.left); walk(p.right, p, 'right'); } else if (p.type === 'RestElement') pat(p.argument); };
  const walk = (n, parent, key) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach((c) => walk(c, parent, key));
    switch (n.type) {
      case 'VariableDeclarator': pat(n.id); walk(n.init, n, 'init'); return;
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression':
        if (n.id) declared.add(n.id.name); n.params.forEach(pat); walk(n.body, n, 'body'); return;
      case 'CatchClause': pat(n.param); walk(n.body, n, 'body'); return;
      case 'Identifier':
        if (parent && ((parent.type === 'MemberExpression' && key === 'property' && !parent.computed) || (parent.type === 'Property' && key === 'key' && !parent.computed && !parent.shorthand) || (parent.type === 'MethodDefinition' && key === 'key') || parent.type === 'LabeledStatement' || parent.type === 'BreakStatement' || parent.type === 'ContinueStatement')) return;
        if (!used.has(n.name)) used.set(n.name, n.loc.start.line);
        return;
      case 'ThisExpression': used.set('this', n.loc.start.line); return;
    }
    for (const k of Object.keys(n)) if (!['type', 'start', 'end', 'loc'].includes(k)) walk(n[k], n, k);
  };
  walk(node, null, null);
  const out = {};
  for (const [k, line] of used) if (!declared.has(k) && !GLOBALS.has(k)) out[k] = line;
  return out;
}

const FILES = { H: 'src/game/heroes.js', O: 'src/engine/organicSprites.js', U: 'src/game/upgrades.js', I: 'src/game/inventory.js' };
const report = {};
for (const [tag, rel] of Object.entries(FILES)) {
  const { ast } = parse(rel);
  const imports = new Set();
  const decls = [];
  for (const node of ast.body) {
    if (node.type === 'ImportDeclaration') { node.specifiers.forEach((s) => imports.add(s.local.name)); continue; }
    let n = node.declaration || node;
    if (node.type === 'ExportNamedDeclaration' && !node.declaration) { decls.push({ names: node.specifiers.map((s) => 'export-list:' + s.local.name), start: node.loc.start.line, end: node.loc.end.line, node }); continue; }
    const names = n.type === 'VariableDeclaration' ? n.declarations.map((d) => d.id.name) : n.id ? [n.id.name] : ['STMT:' + n.type];
    decls.push({ names, start: node.loc.start.line, end: node.loc.end.line, node, exported: node.type.startsWith('Export') });
  }
  report[tag] = { imports, decls };
}

// 1) all top-level decls
for (const [tag, r] of Object.entries(report)) {
  console.log(`\n## ${FILES[tag]} top-level`);
  for (const d of r.decls) console.log(`${d.start}-${d.end} ${d.exported ? 'export ' : ''}${d.names.join(',')}`);
}

// 2) createPlayer inner: closure bindings and player object members
const H = report.H;
const cp = H.decls.find((d) => d.names[0] === 'createPlayer').node.declaration;
const closureNames = new Set();
cp.params.forEach((p) => closureNames.add(p.left ? p.left.name : p.name));
let playerObj = null;
for (const st of cp.body.body) {
  if (st.type === 'VariableDeclaration') for (const d of st.declarations) { closureNames.add(d.id.name); if (d.id.name === 'player') playerObj = d.init; }
}
console.log('\n## createPlayer closure bindings:', [...closureNames].join(', '));
const topH = new Set([...H.imports, ...H.decls.flatMap((d) => d.names)]);
console.log('\n## player members (non-data) with closure / module free vars');
for (const p of playerObj.properties) {
  const isFn = p.value.type === 'FunctionExpression' || p.kind === 'get' || p.kind === 'set';
  if (!isFn) continue;
  const fv = freeVars(p.value);
  const clos = Object.keys(fv).filter((k) => closureNames.has(k) && k !== 'player');
  const mod = Object.keys(fv).filter((k) => topH.has(k));
  const other = Object.keys(fv).filter((k) => !closureNames.has(k) && !topH.has(k));
  const sig = p.value.params ? p.value.params.map((q) => readFileSync(join(ROOT, FILES.H), 'utf8').slice(q.start, q.end)).join(', ') : '';
  console.log(`${p.loc.start.line}-${p.loc.end.line} ${p.kind !== 'init' ? p.kind + ' ' : ''}${p.key.name}(${sig}) closure=[${clos.map((k) => k + '@' + fv[k]).join(',')}] module=[${mod.join(',')}]${other.length ? ' UNKNOWN=[' + other.join(',') + ']' : ''}${fv.this ? ' USES_THIS' : ''}`);
}

// 3) uses of `arguments` / `this` anywhere in moved code
const hcode = readFileSync(join(ROOT, FILES.H), 'utf8').split('\n');
hcode.forEach((l, i) => { if (/\barguments\b|\bthis\b/.test(l) && i + 1 >= 640) console.log('this/arguments at heroes.js:' + (i + 1) + ': ' + l.trim()); });

// export the structures for plan comparison
export { report };
