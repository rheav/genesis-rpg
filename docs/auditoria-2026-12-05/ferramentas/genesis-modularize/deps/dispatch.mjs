// Lists the top-level dispatch blocks inside a big function: `if (x.id === '...') {...}` chains and switch cases.
// Usage: node dispatch.mjs <file> <functionName>
import { readFileSync } from 'node:fs';
import * as acorn from 'acorn';
const [file, fnName] = process.argv.slice(2);
const code = readFileSync(file, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const fn = ast.body.map((s) => (s.type === 'ExportNamedDeclaration' ? s.declaration : s)).find((s) => s?.type === 'FunctionDeclaration' && s.id.name === fnName);
if (!fn) throw new Error('function not found');
const ids = (test) => [...code.slice(test.start, test.end).matchAll(/===\s*'([^']+)'/g)].map((m) => m[1]);
const endsWithReturn = (b) => { const body = b.type === 'BlockStatement' ? b.body : [b]; const last = body[body.length - 1]; return last?.type === 'ReturnStatement'; };
let other = 0; const rows = [];
for (const st of fn.body.body) {
  if (st.type === 'IfStatement' && ids(st.test).length) rows.push({ line: st.loc.start.line, lines: st.loc.end.line - st.loc.start.line + 1, ids: ids(st.test).join('|'), returns: endsWithReturn(st.consequent), hasElse: !!st.alternate });
  else if (st.type === 'SwitchStatement') for (const c of st.cases) rows.push({ line: c.loc.start.line, lines: c.loc.end.line - c.loc.start.line + 1, ids: c.test ? code.slice(c.test.start, c.test.end) : 'default', returns: c.consequent.some((x) => x.type === 'ReturnStatement' || x.type === 'BreakStatement'), hasElse: false });
  else { other++; rows.push({ line: st.loc.start.line, lines: st.loc.end.line - st.loc.start.line + 1, ids: `(${st.type})`, returns: null }); }
}
console.log(JSON.stringify({ fn: fnName, span: fn.loc.end.line - fn.loc.start.line + 1, blocks: rows.length, nonDispatch: other, rows }, null, 0));
