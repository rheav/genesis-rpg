// Lists methods/props (with line spans) of the object literal assigned to `varName` inside function `fnName`.
// Usage: node objmethods.mjs <file> <fnName> <varName>
import { readFileSync } from 'node:fs';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
const [file, fnName, varName] = process.argv.slice(2);
const ast = acorn.parse(readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true });
let found = null;
walk.full(ast, (n) => { if (!found && n.type === 'FunctionDeclaration' && n.id?.name === fnName) found = n; });
let obj = null;
walk.full(found, (n) => { if (!obj && n.type === 'VariableDeclarator' && n.id.name === varName && n.init?.type === 'ObjectExpression') obj = n.init; });
const rows = obj.properties.map((p) => ({ key: p.key?.name ?? p.type, kind: p.kind !== 'init' ? p.kind : (p.method || /Function/.test(p.value?.type)) ? 'fn' : 'data', line: p.loc.start.line, lines: p.loc.end.line - p.loc.start.line + 1 }));
const fns = rows.filter((r) => r.kind !== 'data');
console.log(`${fnName}.${varName}: ${rows.length} props, ${fns.length} methods; methods >40 lines:`);
for (const r of fns.filter((r) => r.lines > 40).sort((a, b) => b.lines - a.lines)) console.log(`  ${r.key} @${r.line} (${r.lines} lines)`);
