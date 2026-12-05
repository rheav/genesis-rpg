import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : []; });
for (const f of walk(process.argv[2])) {
  const code = readFileSync(f, 'utf8');
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  for (const st of ast.body) {
    const d = st.type.startsWith('Export') ? st.declaration : st;
    if (!d || ['ImportDeclaration', 'FunctionDeclaration', 'ClassDeclaration'].includes(d.type) || st.type === 'ExportAllDeclaration' || (st.type === 'ExportNamedDeclaration' && !st.declaration)) continue;
    if (d.type === 'VariableDeclaration') {
      for (const x of d.declarations) { const t = x.init?.type; if (!x.init || ['Literal','ArrowFunctionExpression','FunctionExpression','TemplateLiteral'].includes(t)) continue;
        const src = code.slice(x.init.start, x.init.end); if (/\b(window|document|localStorage|navigator|AudioContext|new Image|fetch|performance)\b/.test(src) || (t === 'CallExpression')) console.log(`${f}:${st.loc.start.line} ${d.kind} ${x.id.name || '{..}'} = ${src.slice(0, 70).replace(/\s+/g,' ')}`); }
      continue;
    }
    console.log(`${f}:${st.loc.start.line} ${d.type}: ${code.slice(d.start, d.start + 70).replace(/\s+/g, ' ')}`);
  }
}
