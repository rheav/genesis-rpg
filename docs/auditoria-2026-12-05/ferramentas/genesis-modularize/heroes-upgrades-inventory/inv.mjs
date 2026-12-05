// Inventory: top-level decls with line ranges, imports/exports, and intra-file deps per decl.
import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const file = process.argv[2];
const code = readFileSync(file, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });

const decls = [];
const imports = [];
for (const node of ast.body) {
  let n = node, exported = false;
  if (node.type === 'ImportDeclaration') {
    imports.push({ from: node.source.value, names: node.specifiers.map(s => s.local.name), line: node.loc.start.line });
    continue;
  }
  if (node.type === 'ExportNamedDeclaration' || node.type === 'ExportDefaultDeclaration') {
    exported = true;
    if (!node.declaration) { decls.push({ kind: 'export-list', names: node.specifiers.map(s => s.exported.name), start: node.loc.start.line, end: node.loc.end.line, node }); continue; }
    n = node.declaration;
  }
  let names = [];
  let kind = n.type;
  if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') names = [n.id.name];
  else if (n.type === 'VariableDeclaration') { names = n.declarations.map(d => d.id.name ?? JSON.stringify(d.id.type)); kind = n.kind + (n.declarations[0].init ? ':' + n.declarations[0].init.type : ''); }
  else kind = 'STMT:' + n.type;
  decls.push({ kind, names, exported, start: node.loc.start.line, end: node.loc.end.line, node });
}

const topNames = new Set(decls.flatMap(d => d.names || []));
for (const im of imports) for (const nm of im.names) topNames.add(nm);

function collectIds(node, out) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach(c => collectIds(c, out)); return; }
  if (node.type === 'Identifier') { if (topNames.has(node.name)) out.add(node.name); return; }
  for (const k of Object.keys(node)) {
    if (k === 'loc' || k === 'start' || k === 'end') continue;
    if (node.type === 'MemberExpression' && k === 'property' && !node.computed) continue;
    if (node.type === 'Property' && k === 'key' && !node.computed && !node.shorthand) continue;
    collectIds(node[k], out);
  }
}

console.log(`# ${file}  (${code.split('\n').length} lines)`);
console.log('## imports');
for (const im of imports) console.log(`L${im.line} from ${im.from}: ${im.names.join(', ')}`);
console.log('## top-level');
for (const d of decls) {
  const deps = new Set(); collectIds(d.node, deps); (d.names || []).forEach(n => deps.delete(n));
  console.log(`${d.start}-${d.end} (${d.end - d.start + 1}) ${d.exported ? 'export ' : ''}${d.kind} ${d.names.join(',')}  deps=[${[...deps].join(',')}]`);
}
