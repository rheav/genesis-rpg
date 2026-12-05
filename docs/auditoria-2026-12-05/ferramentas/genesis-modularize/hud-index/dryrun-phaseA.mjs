// Dry run of Phase A in scratch: split module-level decls of the hud.js snapshot into src/ui/hud/*.js per PLAN.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import * as acorn from '/Users/rheavictor/Code/jullias-place/node_modules/acorn/dist/acorn.mjs';

const HERE = dirname(new URL(import.meta.url).pathname);
const code = readFileSync(join(HERE, 'hud.snapshot.js'), 'utf8');
const inv = JSON.parse(readFileSync(join(HERE, 'inventory.json'), 'utf8'));
const { PLAN } = await import('./plan.mjs');
const OUT = join(HERE, 'dryrun');
rmSync(OUT, { recursive: true, force: true });

const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
const owner = {};
for (const [f, ns] of Object.entries(PLAN)) for (const n of ns) owner[n] = f;
const refsOf = {};
for (const t of inv.top) for (const n of t.names) refsOf[n] = t.moduleRefs;

const chunks = Object.fromEntries(Object.keys(PLAN).map((f) => [f, []]));
const needs = Object.fromEntries(Object.keys(PLAN).map((f) => [f, {}]));
for (const st of ast.body) {
  const d = st.declaration || st;
  const names = d.type === 'VariableDeclaration' ? d.declarations.map((x) => x.id.name) : [d.id.name];
  const f = owner[names[0]];
  const src = code.slice(st.start, st.end);
  chunks[f].push(f === 'hud.js' || src.startsWith('export ') ? src : 'export ' + src);
  for (const n of names) for (const r of refsOf[n] || []) if (owner[r] !== f) (needs[f][owner[r]] ||= new Set()).add(r);
}
for (const [f, parts] of Object.entries(chunks)) {
  const abs = join(OUT, 'src/ui', f);
  mkdirSync(dirname(abs), { recursive: true });
  const imports = Object.entries(needs[f]).map(([o, s]) => {
    let rel = relative(dirname(abs), join(OUT, 'src/ui', o));
    if (!rel.startsWith('.')) rel = './' + rel;
    return `import { ${[...s].join(', ')} } from '${rel}';`;
  });
  writeFileSync(abs, (imports.length ? imports.join('\n') + '\n\n' : '') + parts.join('\n\n') + '\n');
}
console.log('written to', OUT);
