import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree');
const eslintScope = require('eslint-scope');
const code = readFileSync(process.argv[2], 'utf8');
const fnName = process.argv[3];
const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true });
const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
let fn;
for (const st of ast.body) { const n = st.declaration || st; if (n.type === 'FunctionDeclaration' && n.id.name === fnName) fn = n; }
const fnScope = sm.acquire(fn);
const src = (n) => code.slice(n.range[0], n.range[1]).replace(/\s+/g, ' ').slice(0, 110);
// locals declared at the function top level
console.log('PARAMS:', fn.params.map(src).join(', '));
console.log('FUNCTION-SCOPE VARS:', fnScope.variables.map(v => v.name + '@' + (v.defs[0]?.name.loc.start.line)).join(' '));
// which fn-scope vars are referenced from where (line numbers) and written
for (const v of fnScope.variables) {
  if (v.name === 'arguments') continue;
  const reads = v.references.filter(r => r.isRead()).map(r => r.identifier.loc.start.line);
  const writes = v.references.filter(r => r.isWrite()).map(r => r.identifier.loc.start.line);
  console.log(`  ${v.name}: decl ${v.defs[0]?.name.loc.start.line} reads ${reads.length} [${reads.slice(0,3).join(',')}..${reads.slice(-2).join(',')}] writes ${writes.length} [${writes.join(',')}]`);
}
console.log('\nTOP STATEMENTS:');
function walkIf(st, depth) {
  const pad = '  '.repeat(depth);
  console.log(`${pad}${st.loc.start.line}-${st.loc.end.line} (${st.loc.end.line - st.loc.start.line + 1}) if ${src(st.test)}`);
  // print consequent's own size
  if (st.alternate) {
    if (st.alternate.type === 'IfStatement') walkIf(st.alternate, depth);
    else console.log(`${pad}${st.alternate.loc.start.line}-${st.alternate.loc.end.line} else`);
  }
}
for (const st of fn.body.body) {
  if (st.type === 'IfStatement') {
    const len = st.loc.end.line - st.loc.start.line + 1;
    if (len > 25) { console.log(`--IF-CHAIN ${st.loc.start.line}-${st.loc.end.line} (${len})`); walkIf(st, 1); continue; }
  }
  console.log(`${st.loc.start.line}-${st.loc.end.line} (${st.loc.end.line - st.loc.start.line + 1}) ${st.type} ${src(st)}`);
}
