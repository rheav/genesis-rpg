import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree');
const code = readFileSync(process.argv[2], 'utf8');
const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true, comment: true });
for (const st of ast.body) {
  const n = st.declaration || st;
  let names = [];
  if (n.type === 'FunctionDeclaration') names = [n.id.name];
  else if (n.type === 'VariableDeclaration') names = n.declarations.map(d => d.id.name);
  else if (st.type === 'ImportDeclaration') continue;
  else if (st.type === 'ExportNamedDeclaration' && !st.declaration) names = ['export{' + st.specifiers.map(s => s.exported.name).join(',') + '}'];
  else names = [st.type];
  console.log(`${st.loc.start.line}-${st.loc.end.line}\t${st.type === 'ExportNamedDeclaration' ? 'export ' : ''}${n.kind || n.type}\t${names.join(',')}`);
}
