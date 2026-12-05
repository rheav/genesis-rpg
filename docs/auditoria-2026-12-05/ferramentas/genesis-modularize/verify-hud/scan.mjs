// Independent scanner: top-level decls + createHUD direct body statements of the snapshot, with line ranges.
import { readFileSync, writeFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const file = process.argv[2];
const code = readFileSync(file, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true, ranges: true });
const L = (n) => `${n.loc.start.line}-${n.loc.end.line}`;
const out = { top: [], inner: [] };
for (const st of ast.body) {
  const d = st.type === 'ExportNamedDeclaration' ? st.declaration : st;
  let names = [];
  if (d?.type === 'VariableDeclaration') names = d.declarations.map((x) => x.id.name ?? '<pattern>');
  else if (d?.id) names = [d.id.name];
  else names = ['<' + st.type + '>'];
  out.top.push({ names, lines: L(st), kind: d?.type === 'VariableDeclaration' ? d.kind : d?.type });
}
const hud = ast.body.map((s) => s.declaration || s).find((d) => d.id?.name === 'createHUD');
for (const st of hud.body.body) {
  let label;
  if (st.type === 'VariableDeclaration') label = st.kind + ' ' + st.declarations.map((x) => x.id.name).join(',');
  else if (st.type === 'FunctionDeclaration') label = 'function ' + st.id.name;
  else label = st.type + ': ' + code.slice(st.start, Math.min(st.end, st.start + 70)).replace(/\s+/g, ' ');
  out.inner.push({ lines: L(st), label });
}
writeFileSync(process.argv[3], JSON.stringify(out, null, 1));
console.log('top', out.top.length, 'inner', out.inner.length);
for (const t of out.top) console.log('T', t.lines, t.kind, t.names.join(','));
for (const t of out.inner) console.log('I', t.lines, t.label);
