import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { PLAN } from './plan.mjs';
const require = createRequire('/Users/rheavictor/Code/jullias-place/node_modules/');
const espree = require('espree'); const eslintScope = require('eslint-scope');
const code = readFileSync('/Users/rheavictor/Code/apps/genesis-rpg/src/game/skills.js', 'utf8');
const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true });
const sm = eslintScope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
const modScope = sm.scopes.find(s => s.type === 'module');
// top-level decl ranges
const declRange = {};
for (const st of ast.body) { const n = st.declaration || st;
  if (n.type === 'FunctionDeclaration') declRange[n.id.name] = [st.loc.start.line, st.loc.end.line];
  else if (n.type === 'VariableDeclaration') for (const d of n.declarations) declRange[d.id.name] = [st.loc.start.line, st.loc.end.line]; }
// all module-scope refs: line -> name
const refs = [];
for (const s of sm.scopes) for (const r of s.references) { const v = r.resolved; if (v && v.scope === modScope) refs.push({ line: r.identifier.loc.start.line, name: v.name, write: r.isWrite() }); }
const all = new Set(Object.keys(declRange));
const owner = {}; // symbol -> module
for (const [m, p] of Object.entries(PLAN)) for (const d of p.defs) { if (owner[d]) console.log('DUP', d); owner[d] = m; }
const missingDefs = [...all].filter(d => !owner[d] && !['startPlayerAction','updatePlayerAction'].includes(d));
console.log('Top-level not assigned:', missingDefs);
const actionsExcl = (l) => (l >= 1833 && l <= 1965) || (l >= 1967 && l <= 2028);
for (const [m, p] of Object.entries(PLAN)) {
  const ranges = [...p.defs.map(d => declRange[d]).filter(Boolean), ...(p.ranges || [])];
  const used = new Map();
  for (const r of refs) if (ranges.some(([a, b]) => r.line >= a && r.line <= b) && !(m === 'actions' && actionsExcl(r.line))) { used.set(r.name, (used.get(r.name) || 0) + 1); if (r.write && !p.defs.includes(r.name)) console.log(m, 'WRITES non-local', r.name, r.line); }
  const imported = new Set(Object.values(p.imports).flat());
  const missing = [...used.keys()].filter(n => !p.defs.includes(n) && !imported.has(n) && !(m === 'actions' && /^start(Knight|Mage|Ranger|Paladin|Necro|Cleric)/.test(n)));
  const unused = [...imported].filter(n => n !== '*' && !used.has(n));
  console.log(`\n[${m}] missing:`, missing.map(n => `${n}(${owner[n] || 'import'})`).join(', ') || '-', '| unused imports:', unused.join(', ') || '-');
}
