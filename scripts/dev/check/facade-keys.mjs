// Every module that existed at the baseline tag still exists and exports at least the same names
// (callers, and hud.js's import() fallbacks, rely on them). Computed live from git; nothing recorded.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, rel, readModule, parseModule, allExports } from '../lib/esm.mjs';

const TAG = 'v1.0.0';
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const atTag = (abs) => parseModule(git('show', `${TAG}:${rel(abs)}`), `${TAG}:${rel(abs)}`);

const paths = git('ls-tree', '-r', '--name-only', TAG, '--', 'src')
  .split('\n').filter((p) => /\.m?js$/.test(p)).map((p) => join(ROOT, p));
const bad = [];
for (const abs of paths) {
  if (!existsSync(abs)) { bad.push(`${rel(abs)}: module removed (it existed at ${TAG})`); continue; }
  const now = allExports(abs, readModule);
  const missing = [...allExports(abs, atTag)].filter((k) => !now.has(k));
  if (missing.length) bad.push(`${rel(abs)}: exports gone since ${TAG}: ${missing.join(', ')}`);
}
bad.forEach((b) => console.error(b));
console.log(`[facade-keys] ${bad.length ? 'FAIL' : 'PASS'}: ${paths.length} modules from ${TAG}, ${bad.length} lost exports`);
process.exit(bad.length ? 1 : 0);
