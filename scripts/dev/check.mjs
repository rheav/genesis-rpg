// npm run check: the gate before every commit. Runs each check in order and stops at the first failure.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/esm.mjs';

const node = (script, ...args) => [script, process.execPath, [join(ROOT, script), ...args]];
const steps = [
  node('scripts/dev/check/syntax.mjs'),
  // --quiet: errors only (no-unused-vars warnings show with a plain `npx eslint src/`)
  node('node_modules/eslint/bin/eslint.js', 'src/', '--quiet'),
  node('scripts/dev/check/links.mjs'),
  node('scripts/dev/check/cycles.mjs'),
  node('scripts/dev/check/verbatim.mjs'),
  node('scripts/dev/check/facade-keys.mjs'),
  node('scripts/dev/check/appKeys.mjs'),
  node('scripts/dev/check/ctxShape.mjs'),
  ...(existsSync(join(ROOT, 'scripts/dev/golden/run.mjs')) ? [node('scripts/dev/golden/run.mjs')] : []),
  ['npm run build', 'npm', ['run', 'build', '--silent']],
];

const t0 = Date.now();
for (const [name, cmd, args] of steps) {
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0) {
    console.log(`[check] FAIL at ${name} (exit ${r.status ?? r.signal})`);
    process.exit(1);
  }
  console.log(`[check] ok: ${name}`);
}
console.log(`[check] PASS: ${steps.length} steps in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
