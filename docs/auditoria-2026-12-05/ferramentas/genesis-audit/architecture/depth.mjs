import vm from 'node:vm'; import { readFileSync } from 'node:fs'; import { resolve, dirname } from 'node:path';
const entry = resolve(process.argv[2]); const depth = new Map([[entry, 0]]); const q = [entry]; let bytes = 0;
while (q.length) { const f = q.shift(); const src = readFileSync(f, 'utf8'); bytes += src.length; const m = new vm.SourceTextModule(src, { identifier: f });
  for (const s of m.dependencySpecifiers) { const t = resolve(dirname(f), s); if (!depth.has(t)) { depth.set(t, depth.get(f) + 1); q.push(t); } } }
const max = Math.max(...depth.values()); const per = {}; for (const d of depth.values()) per[d] = (per[d] || 0) + 1;
console.log('modules', depth.size, 'max import depth (request waterfall levels)', max, 'per level', JSON.stringify(per), 'total JS bytes', bytes);
