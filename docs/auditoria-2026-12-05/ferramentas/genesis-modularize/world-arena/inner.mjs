import { readFileSync } from 'node:fs';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const [, , file, fname, minLines = '1'] = process.argv;
const code = readFileSync(file, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const st = ast.body.find((s) => (s.declaration || s).id?.name === fname || ((s.declaration||s).declarations||[]).some(d=>d.id.name===fname));
const fn = st.declaration || st;
const body = fn.body.body;
for (const s of body) {
  const n = s.loc.end.line - s.loc.start.line + 1;
  if (n < +minLines && s.type === 'VariableDeclaration') continue;
  let label = s.type;
  if (s.type === 'VariableDeclaration') label = s.kind + ' ' + s.declarations.map((d) => code.slice(d.id.start, d.id.end)).join(',');
  else if (s.type === 'FunctionDeclaration') label = 'function ' + s.id.name + '(' + s.params.map(p=>code.slice(p.start,p.end)).join(', ') + ')';
  else label += ': ' + code.slice(s.start, Math.min(s.end, s.start + 90)).replace(/\s+/g, ' ');
  console.log(`${s.loc.start.line}-${s.loc.end.line}\t(${n})\t${label}`);
}
