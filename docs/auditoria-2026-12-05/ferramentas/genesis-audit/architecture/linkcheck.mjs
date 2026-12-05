// Link (without evaluating) the whole ESM graph from an entry, reporting missing named exports.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
const entry = resolve(process.argv[2]);
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file);
  const m = new vm.SourceTextModule(readFileSync(file, 'utf8'), { identifier: file });
  cache.set(file, m);
  return m;
}
const root = load(entry);
try {
  await root.link(async (spec, ref) => load(resolve(dirname(ref.identifier), spec)));
  console.log('LINK OK. modules in graph:', cache.size);
} catch (e) {
  console.log('LINK FAIL:', e.message);
}
const files = [...cache.keys()];
console.log('vendor modules in graph:', files.filter(f => f.includes('/vendor/')).length);
console.log('src modules in graph:', files.filter(f => f.includes('/src/') && !f.includes('/vendor/')).length);
import { writeFileSync } from 'node:fs';
writeFileSync(process.argv[3] || '/dev/null', files.join('\n'));
