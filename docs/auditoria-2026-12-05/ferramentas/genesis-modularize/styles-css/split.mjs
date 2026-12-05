// Dry-run generator: writes partials + facade for a plan into an output dir (never into the project).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const [planPath, srcCss, outDir] = process.argv.slice(2);
const plan = JSON.parse(readFileSync(planPath, 'utf8'));
const lines = readFileSync(srcCss, 'utf8').split('\n'); // last element '' after final newline
mkdirSync(join(outDir, 'src/styles'), { recursive: true });
const facade = [];
for (const f of plan) {
  const body = f.ranges.map(([a, b]) => lines.slice(a - 1, b).join('\n').replace(/^\n+|\n+$/g, '')).join('\n\n') + '\n';
  writeFileSync(join(outDir, 'src/styles', f.file), body);
  facade.push(`@import url("./src/styles/${f.file}");`);
}
writeFileSync(join(outDir, 'styles.css'), facade.join('\n') + '\n');
// self-check: same multiset of non-blank lines
const norm = (t) => t.split('\n').filter((l) => l.trim()).sort().join('\n');
const joined = plan.map((f) => readFileSync(join(outDir, 'src/styles', f.file), 'utf8')).join('\n');
if (norm(joined) !== norm(lines.join('\n'))) throw new Error('line multiset differs');
console.log('ok: partials + facade written to', outDir);
