// node --check on every .js/.mjs under src/ and scripts/, one file per call
// (`node --check a.js b.js` only checks a.js: the rest become argv).
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT, listFiles, rel } from '../lib/esm.mjs';

const files = [...listFiles(join(ROOT, 'src')), ...listFiles(join(ROOT, 'scripts'))];
const bad = [];
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) bad.push(`${rel(f)}\n${r.stderr.trim()}`);
}
bad.forEach((b) => console.error(b));
console.log(`[syntax] ${bad.length ? 'FAIL' : 'PASS'}: ${files.length} files, ${bad.length} with syntax errors`);
process.exit(bad.length ? 1 : 0);
