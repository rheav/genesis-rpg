// Every import in src/ (static, re-export and literal import()) points at a file that exists with the exact
// path case (macOS ignores case, the deploy server does not) and every imported name is exported there.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, listFiles, rel, readModule, allExports, isRelative, resolveSpec } from '../lib/esm.mjs';

function existsExact(abs) {
  const parts = rel(abs).split('/');
  if (parts[0] === '..') return false;
  let dir = ROOT;
  for (const p of parts) {
    let entries;
    try { entries = readdirSync(dir); } catch { return false; }
    if (!entries.includes(p)) return false;
    dir = join(dir, p);
  }
  return true;
}

const files = listFiles(join(ROOT, 'src'));
const bad = [];
let count = 0;
for (const file of files) {
  for (const imp of readModule(file).imports) {
    count++;
    const at = `${rel(file)}:${imp.line} "${imp.spec}"`;
    if (!isRelative(imp.spec)) { bad.push(`${at}: bare specifier, the browser cannot resolve it`); continue; }
    const target = resolveSpec(file, imp.spec);
    if (!existsExact(target)) { bad.push(`${at}: no file with this exact path (missing or wrong case)`); continue; }
    if (!imp.names.length || !/\.m?js$/.test(target)) continue;
    const exported = allExports(target, readModule);
    for (const name of imp.names) if (!exported.has(name)) bad.push(`${at}: "${name}" is not exported by ${rel(target)}`);
  }
}
bad.forEach((b) => console.error(b));
console.log(`[links] ${bad.length ? 'FAIL' : 'PASS'}: ${files.length} modules, ${count} imports, ${bad.length} broken`);
process.exit(bad.length ? 1 : 0);
