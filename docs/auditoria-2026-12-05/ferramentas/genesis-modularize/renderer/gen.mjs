// Dry-run of the proposed top-level split, applied ONLY to the scratch copy. Generates render/* modules + facade.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, relative, resolve, join } from 'node:path';

const ENGINE = process.argv[2]; // .../copy/src/engine
const plan = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const src = readFileSync(join(ENGINE, 'renderer.js'), 'utf8').split('\n');
const FACADE = 'renderer.js (facade, createRenderer)';
const fileOf = (mod) => (mod === FACADE ? 'renderer.js' : mod);
const rel = (fromMod, toFile) => { let r = relative(dirname(join(ENGINE, fileOf(fromMod))), join(ENGINE, toFile)); if (!r.startsWith('.')) r = './' + r; return r; };
const extFile = (spec) => relative(ENGINE, resolve(ENGINE, spec)); // spec relative to engine dir

const exportSet = new Set(Object.values(plan.mods).flatMap((m) => m.exportsNeeded));
const lines = src.slice();
// prefix `export ` on declarations that are needed elsewhere
for (const t of plan.top) {
  if (t.exported) continue;
  if (t.names.some((n) => exportSet.has(n))) lines[t.declStart - 1] = 'export ' + lines[t.declStart - 1];
}
for (const [mod, m] of Object.entries(plan.mods)) {
  const out = [];
  for (const [spec, ids] of Object.entries(m.ext)) out.push(`import { ${ids.sort().join(', ')} } from '${rel(mod, extFile(spec))}';`);
  for (const [om, ids] of Object.entries(m.uses)) out.push(`import { ${ids.sort().join(', ')} } from '${rel(mod, fileOf(om))}';`);
  if (mod === FACADE) {
    out.push(`export { blitPosed } from './render/posedSprite.js';`);
    out.push(`export { drawMinimap } from './render/minimap.js';`);
  }
  out.push('');
  for (const [a, b] of m.spans) { out.push(...lines.slice(a - 1, b)); out.push(''); }
  const file = join(ENGINE, fileOf(mod));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, out.join('\n').replace(/\n+$/, '\n'));
  console.log(fileOf(mod), out.length);
}
