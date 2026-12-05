import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree');
const code = readFileSync(process.argv[2], 'utf8');
const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true });
let fn; for (const st of ast.body) { const n = st.declaration || st; if (n.type === 'FunctionDeclaration' && n.id.name === process.argv[3]) fn = n; }
for (const st of fn.body.body) {
  const isBranch = st.type === 'IfStatement' && /act\.id ===/.test(code.slice(st.test.range[0], st.test.range[1]));
  if (!isBranch) { console.log('NONBRANCH', st.loc.start.line, st.loc.end.line, st.type, code.slice(st.range[0], st.range[1]).slice(0, 60).replace(/\s+/g,' ')); continue; }
  const body = st.consequent.body; const last = body[body.length - 1];
  if (last.type !== 'ReturnStatement') console.log('LAST-NOT-RETURN', st.loc.start.line, last.type);
  if (st.alternate) console.log('HAS-ELSE', st.loc.start.line);
  const src = code.slice(st.consequent.range[0], st.consequent.range[1]);
  if (/\barguments\b|\bthis\b/.test(src)) console.log('this/arguments', st.loc.start.line);
}
