// Import cycles in src/ (static and literal import()). Existing cycles are recorded in
// scripts/dev/baselines/cycles.json as the import edges that close them; only a new such edge fails.
// Also fails when a file inside x/ imports its own facade x.js.
// Usage: node scripts/dev/check/cycles.mjs [--write-baseline]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, listFiles, rel, readModule, isRelative, resolveSpec } from '../lib/esm.mjs';

const BASELINE = join(ROOT, 'scripts/dev/baselines/cycles.json');
const files = listFiles(join(ROOT, 'src'));
const graph = new Map(files.map((f) => [f, new Set()]));
const bad = [];
for (const f of files) {
  for (const imp of readModule(f).imports) {
    if (!isRelative(imp.spec)) continue;
    const t = resolveSpec(f, imp.spec);
    if (!graph.has(t)) continue; // outside src/ or missing (links.mjs reports missing)
    graph.get(f).add(t);
    if (f.startsWith(t.replace(/\.m?js$/, '/'))) bad.push(`${rel(f)}:${imp.line}: imports its own facade ${rel(t)}`);
  }
}

// Tarjan: strongly connected components; an edge is part of a cycle iff both ends share a component.
const index = new Map(), low = new Map(), comp = new Map(), stack = [], onStack = new Set();
let next = 0;
function visit(v) {
  index.set(v, next); low.set(v, next); next++;
  stack.push(v); onStack.add(v);
  for (const w of graph.get(v)) {
    if (!index.has(w)) { visit(w); low.set(v, Math.min(low.get(v), low.get(w))); }
    else if (onStack.has(w)) low.set(v, Math.min(low.get(v), index.get(w)));
  }
  if (low.get(v) === index.get(v)) {
    let w;
    do { w = stack.pop(); onStack.delete(w); comp.set(w, v); } while (w !== v);
  }
}
files.forEach((f) => index.has(f) || visit(f));

const cycleEdges = [];
for (const [a, deps] of graph) for (const b of deps) if (comp.get(a) === comp.get(b)) cycleEdges.push(`${rel(a)} -> ${rel(b)}`);
cycleEdges.sort();
const groups = new Map();
for (const [f, c] of comp) if (cycleEdges.some((e) => e.startsWith(rel(f) + ' ->'))) groups.set(c, [...(groups.get(c) || []), rel(f)]);
for (const g of groups.values()) console.log(`[cycles] cycle group: ${g.sort().join(', ')}`);

if (process.argv.includes('--write-baseline')) {
  writeFileSync(BASELINE, JSON.stringify(cycleEdges, null, 2) + '\n');
  console.log(`[cycles] baseline written: ${cycleEdges.length} edges`);
  process.exit(0);
}
const known = new Set(JSON.parse(readFileSync(BASELINE, 'utf8')));
for (const e of cycleEdges) if (!known.has(e)) bad.push(`new import cycle edge: ${e}`);
bad.forEach((b) => console.error(b));
console.log(`[cycles] ${bad.length ? 'FAIL' : 'PASS'}: ${groups.size} cycle groups, ${cycleEdges.length} edges in cycles (${known.size} in baseline), ${bad.length} new problems`);
process.exit(bad.length ? 1 : 0);
