// Move-only guard: every top-level decl of the OLD hud.js must exist byte-identical (minus `export `)
// exactly once across the NEW hud.js + src/ui/hud/**/*.js, and createHUD's returned API keys must match.
// usage: node verify-move.mjs <old-hud.js> <project-root>
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const [oldPath, root] = process.argv.slice(2);
const parse = (code) => acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });

function decls(code) {
  const out = new Map();
  for (const st of parse(code).body) {
    const d = st.type === 'ExportNamedDeclaration' ? st.declaration : st;
    if (!d) continue;
    const names = d.type === 'VariableDeclaration' ? d.declarations.map((x) => x.id.name) : d.id ? [d.id.name] : [];
    for (const n of names) out.set(n, code.slice(d.start, d.end));
  }
  return out;
}
function apiKeys(code) {
  const st = parse(code).body.map((s) => s.declaration || s).find((d) => d.id?.name === 'createHUD');
  const ret = st?.body.body.findLast((s) => s.type === 'ReturnStatement');
  return ret ? ret.argument.properties.map((p) => p.key.name).sort().join(',') : '';
}
function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const f = join(dir, e.name);
    if (e.isDirectory()) walk(f, out); else if (f.endsWith('.js')) out.push(f);
  }
  return out;
}

const oldCode = readFileSync(oldPath, 'utf8');
const newHud = join(root, 'src/ui/hud.js');
const files = [newHud, ...walk(join(root, 'src/ui/hud'))];
const found = new Map();
for (const f of files) for (const [n, src] of decls(readFileSync(f, 'utf8'))) (found.get(n) || found.set(n, []).get(n)).push({ f, src });

let bad = 0;
for (const [n, src] of decls(oldCode)) {
  if (n === 'createHUD') continue; // its body changes on purpose
  const hits = found.get(n) || [];
  if (hits.length === 0) { console.log('MISSING ', n); bad++; }
  else if (hits.length > 1) { console.log('DUPLICATE', n, hits.map((h) => h.f).join(' ')); bad++; }
  else if (hits[0].src !== src) { console.log('CHANGED ', n, '->', hits[0].f); bad++; }
}
const a = apiKeys(oldCode), b = apiKeys(readFileSync(newHud, 'utf8'));
if (a !== b) { console.log('API KEYS DIFFER\n old:', a, '\n new:', b); bad++; }
console.log(bad ? `FAIL (${bad})` : `OK: ${decls(oldCode).size - 1} decls moved byte-identical, API keys identical`);
process.exit(bad ? 1 : 0);
