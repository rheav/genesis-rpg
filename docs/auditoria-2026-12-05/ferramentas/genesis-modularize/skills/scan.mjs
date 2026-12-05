import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree');
const eslintScope = require('eslint-scope');
const file = process.argv[2];
const code = readFileSync(file, 'utf8');
const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true });
const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
const moduleScope = sm.scopes.find(s => s.type === 'module');
// top-level statements
const decls = [];
for (const st of ast.body) {
  let node = st, exported = false;
  if (st.type === 'ExportNamedDeclaration' && st.declaration) { node = st.declaration; exported = true; }
  if (st.type === 'ExportDefaultDeclaration') { node = st.declaration; exported = 'default'; }
  let names = [];
  let kind = node.type;
  if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') names = [node.id?.name];
  else if (node.type === 'VariableDeclaration') { kind = node.kind; names = node.declarations.map(d => d.id.type === 'Identifier' ? d.id.name : '<pattern>'); }
  else if (node.type === 'ImportDeclaration') { kind = 'import'; names = node.specifiers.map(s => s.local.name); }
  else if (st.type === 'ExportNamedDeclaration') { kind = 'export-list'; names = st.specifiers.map(s => s.local.name + (s.exported.name !== s.local.name ? '->' + s.exported.name : '')); }
  else kind = 'stmt:' + node.type;
  decls.push({ start: st.loc.start.line, end: st.loc.end.line, range: st.range, kind, names, exported, async: !!node.async });
}
const exportedNames = new Set();
for (const d of decls) { if (d.exported) d.names.forEach(n => exportedNames.add(n)); if (d.kind === 'export-list') d.names.forEach(n => exportedNames.add(n.split('->')[0])); }
function ownerOf(pos) { return decls.find(d => d.range[0] <= pos && pos < d.range[1]); }
// deps: for every reference anywhere resolving to a module-scope var
const deps = new Map(); // declIndex -> Map(name -> {r,w})
for (const scope of sm.scopes) {
  for (const ref of scope.references) {
    if (!ref.resolved || ref.resolved.scope !== moduleScope) continue;
    const owner = ownerOf(ref.identifier.range[0]);
    if (!owner) continue;
    const key = decls.indexOf(owner);
    if (!deps.has(key)) deps.set(key, new Map());
    const m = deps.get(key);
    const n = ref.identifier.name;
    if (owner.names.includes(n) && owner.kind !== 'let' && owner.kind !== 'var') continue; // self
    const e = m.get(n) || { r: 0, w: 0 };
    if (ref.isWrite()) e.w++; if (ref.isRead()) e.r++;
    m.set(n, e);
  }
}
const nameToDecl = new Map();
decls.forEach((d, i) => d.names.forEach(n => nameToDecl.set(n.split('->')[0], i)));
const out = decls.map((d, i) => ({ ...d, lines: d.end - d.start + 1, deps: Object.fromEntries([...(deps.get(i) || new Map())].map(([k, v]) => [k, v])) }));
// usedBy
for (const [i, m] of deps) for (const n of m.keys()) { const j = nameToDecl.get(n); if (j !== undefined && j !== i) { (out[j].usedBy ||= []).push(decls[i].names.join(',')); } }
writeFileSync(process.argv[3], JSON.stringify(out, null, 1));
// human table
const lines = out.filter(d => d.kind !== 'import').map(d => {
  const dep = Object.entries(d.deps).filter(([k]) => decls[nameToDecl.get(k)]?.kind !== 'import').map(([k, v]) => k + (v.w ? '(W' + v.w + ')' : '')).join(' ');
  const imp = Object.entries(d.deps).filter(([k]) => decls[nameToDecl.get(k)]?.kind === 'import').map(([k]) => k).join(' ');
  return `${String(d.start).padStart(5)}-${String(d.end).padEnd(5)} ${String(d.lines).padStart(4)} ${d.exported ? 'E' : ' '} ${d.kind.padEnd(19)} ${d.names.join(',')}\n      deps: ${dep}\n      imports: ${imp}\n      usedBy: ${(d.usedBy || []).join(' ')}`;
});
writeFileSync(process.argv[4], lines.join('\n'));
console.log('decls', decls.length, 'imports', decls.filter(d => d.kind === 'import').length);
