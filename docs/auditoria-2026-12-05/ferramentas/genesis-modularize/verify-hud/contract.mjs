// Contract check that unresolved.mjs cannot see (property-level):
//  (1) every `panel.method` used in src/ui/hud.js is a key of that factory's returned object;
//  (2) every key the factory destructures from its ctx param is passed by hud.js (and vice versa, warn).
// usage: node contract.mjs <project-root>
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';
const root = process.argv[2];
const hudPath = join(root, 'src/ui/hud.js');
const parse = (f) => acorn.parse(readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true });
const walk = (n, fn) => { if (!n || typeof n.type !== 'string') return; fn(n); for (const k in n) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach((x) => walk(x, fn)); else if (v && typeof v.type === 'string') walk(v, fn); } };
const hud = parse(hudPath);
const importOf = {}; // local name -> file
for (const st of hud.body) if (st.type === 'ImportDeclaration') for (const s of st.specifiers) importOf[s.local.name] = resolve(dirname(hudPath), st.source.value);
const panels = {}; // var -> { factory, file, ctxKeys }
walk(hud, (n) => {
  if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && n.init?.type === 'CallExpression' && n.init.callee.type === 'Identifier' && /^create\w+/.test(n.init.callee.name) && importOf[n.init.callee.name]) {
    const arg = n.init.arguments[0];
    panels[n.id.name] = { factory: n.init.callee.name, file: importOf[n.init.callee.name], ctxKeys: arg?.type === 'ObjectExpression' ? arg.properties.map((p) => p.key?.name).filter(Boolean) : null };
  }
});
const used = {};
walk(hud, (n) => { if (n.type === 'MemberExpression' && !n.computed && n.object.type === 'Identifier' && panels[n.object.name]) (used[n.object.name] ||= new Map()).set(n.property.name, n.loc.start.line); });
let bad = 0;
for (const [v, p] of Object.entries(panels)) {
  const mod = parse(p.file);
  let fn; walk(mod, (n) => { if (n.type === 'FunctionDeclaration' && n.id?.name === p.factory) fn = n; });
  if (!fn) { console.log(`MISSING factory ${p.factory} in ${p.file}`); bad++; continue; }
  const rets = []; walk(fn.body, (n) => { if (n.type === 'ReturnStatement' && n.argument?.type === 'ObjectExpression') rets.push(n); });
  const retKeys = new Set((rets.at(-1)?.argument.properties || []).map((q) => q.key?.name));
  for (const [m, line] of used[v] || []) if (!retKeys.has(m)) { console.log(`hud.js:${line} uses ${v}.${m} but ${p.factory} does not return it`); bad++; }
  const param = fn.params[0];
  if (param?.type === 'ObjectPattern' && p.ctxKeys) {
    for (const q of param.properties) { const k = q.key?.name; if (k && !p.ctxKeys.includes(k)) { console.log(`${p.factory} destructures ctx.${k} but hud.js does not pass it`); bad++; } }
  }
}
console.log(bad ? `FAIL (${bad})` : `OK: ${Object.keys(panels).length} factories, contracts consistent`);
process.exit(bad ? 1 : 0);
