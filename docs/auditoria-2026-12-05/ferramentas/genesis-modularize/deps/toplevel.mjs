// Per-file split of top-level code: data tables (const = object/array literal) vs functions, with spans.
// Usage: node toplevel.mjs <projectRoot> [minDataLines]
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as acorn from 'acorn';
const root = process.argv[2];
const minData = Number(process.argv[3] || 25);
const walk = (d, o = []) => { for (const e of readdirSync(d, { withFileTypes: true })) { const f = join(d, e.name); if (e.isDirectory()) walk(f, o); else if (f.endsWith('.js')) o.push(f); } return o; };
const isData = (init) => {
  if (!init) return false;
  if (init.type === 'ObjectExpression' || init.type === 'ArrayExpression') return true;
  if (init.type === 'CallExpression' && /freeze|fromEntries/.test(init.callee?.property?.name || '') && init.arguments[0] && /Object|Array/.test(init.arguments[0].type)) return true;
  return false;
};
for (const f of walk(join(root, 'src')).sort()) {
  const code = readFileSync(f, 'utf8');
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  let dataLines = 0; let fnLines = 0; const bigData = []; let fnCount = 0;
  for (const st of ast.body) {
    const s = st.type === 'ExportNamedDeclaration' && st.declaration ? st.declaration : st;
    const span = s.loc.end.line - s.loc.start.line + 1;
    if (s.type === 'VariableDeclaration' && s.declarations.length === 1 && isData(s.declarations[0].init)) {
      dataLines += span;
      if (span >= minData) bigData.push(`${s.declarations[0].id.name}@${s.loc.start.line}(${span})`);
    } else if (s.type === 'FunctionDeclaration') { fnLines += span; fnCount++; }
  }
  const total = code.split('\n').length;
  console.log(`${relative(root, f)}\t total=${total}\t dataTables=${dataLines}\t functions=${fnCount}/${fnLines} lines\t big tables: ${bigData.join(', ')}`);
}
