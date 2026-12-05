// Move-only gate: every top-level declaration of the original skills.js and every act.id branch body of
// updatePlayerAction must reappear byte-identical (whitespace-normalized) in the new files.
// Usage: node verbatim.mjs <orig skills.js> <new file>...
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree');
const parse = (f) => { const code = readFileSync(f, 'utf8'); return { code, ast: espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', range: true, loc: true }) }; };
const norm = (s) => s.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();
const [origFile, ...newFiles] = process.argv.slice(2);
const o = parse(origFile);
const want = new Map(); // name -> normalized text
for (const st of o.ast.body) { const n = st.declaration || st;
  if (n.type === 'FunctionDeclaration') want.set(n.id.name, norm(o.code.slice(n.body.range[0], n.body.range[1])));
  else if (n.type === 'VariableDeclaration') for (const d of n.declarations) want.set(d.id.name, norm(o.code.slice(d.init.range[0], d.init.range[1])));
  if (n.type === 'FunctionDeclaration' && n.id.name === 'updatePlayerAction')
    for (const b of n.body.body) if (b.type === 'IfStatement' && /act\.id ===/.test(o.code.slice(b.test.range[0], b.test.range[1])))
      want.set('branch:' + b.loc.start.line, norm(o.code.slice(b.consequent.range[0], b.consequent.range[1])));
}
const have = new Set();
for (const f of newFiles) { const p = parse(f);
  const visit = (n) => { if (!n || typeof n.type !== 'string') return;
    if (n.type === 'FunctionDeclaration' || n.type === 'BlockStatement') have.add(norm(p.code.slice((n.body?.range ?? n.range)[0], (n.body?.range ?? n.range)[1])));
    if (n.type === 'VariableDeclarator' && n.init) have.add(norm(p.code.slice(n.init.range[0], n.init.range[1])));
    for (const k in n) { const v = n[k]; if (k === 'parent') continue; if (Array.isArray(v)) v.forEach(visit); else if (v && typeof v.type === 'string') visit(v); } };
  visit(p.ast); }
const skip = new Set(['startPlayerAction', 'updatePlayerAction']); // dispatchers are rewritten by design
const missing = [...want].filter(([k, v]) => !skip.has(k) && !have.has(v)).map(([k]) => k);
console.log(missing.length ? 'NOT VERBATIM / MISSING: ' + missing.join(', ') : `all ${want.size - skip.size} declarations + branches verbatim`);
process.exit(missing.length ? 1 : 0);
