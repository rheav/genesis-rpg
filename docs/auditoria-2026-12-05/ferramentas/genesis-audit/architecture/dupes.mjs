// Detect duplicated 8-line windows (normalized: trimmed, identifiers kept, numbers/strings kept) across src/.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const ROOT = '/Users/rheavictor/Code/apps/genesis-rpg';
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : []; });
const W = 8;
const map = new Map(); let totalLines = 0;
const files = walk(join(ROOT, 'src'));
const dupLines = new Map(files.map((f) => [f, new Set()]));
for (const f of files) {
  const lines = readFileSync(f, 'utf8').split('\n').map((l) => l.trim());
  totalLines += lines.length;
  for (let i = 0; i + W <= lines.length; i++) {
    const win = lines.slice(i, i + W);
    const sig = win.filter((l) => l && !/^[\]\)\}];?,?$/.test(l) && !l.startsWith('//'));
    if (sig.length < 7) continue;
    const key = win.join('\n');
    if (!map.has(key)) map.set(key, []);
    map.get(key).push([f, i + 1]);
  }
}
const groups = [...map.values()].filter((v) => v.length > 1);
for (const g of groups) for (const [f, l] of g) for (let k = 0; k < W; k++) dupLines.get(f).add(l + k);
let dupTotal = 0;
for (const [f, s] of dupLines) { dupTotal += s.size; if (s.size > 30) console.log(relative(ROOT, f).padEnd(28), s.size, 'duplicated lines'); }
console.log('TOTAL duplicated lines (8-line exact windows):', dupTotal, 'of', totalLines, `(${(dupTotal * 100 / totalLines).toFixed(1)}%)`);
// print biggest cross-file and intra-file clusters by merging consecutive windows
const seen = new Set(); const clusters = [];
for (const g of groups) {
  const k = g.map(([f, l]) => relative(ROOT, f) + ':' + l).join(' & ');
  clusters.push([g.length, k]);
}
// collapse runs: report first window of runs
const runs = new Map();
for (const g of groups) {
  const sig = g.map(([f]) => relative(ROOT, f)).join('|');
  const starts = g.map(([, l]) => l);
  const key = sig + '#' + starts.map((s, i) => s - starts[0]).join(',');
  if (!runs.has(key)) runs.set(key, []);
  runs.get(key).push(g);
}
const out = [];
for (const [key, gs] of runs) {
  gs.sort((a, b) => a[0][1] - b[0][1]);
  let cur = null;
  for (const g of gs) {
    if (cur && g[0][1] === cur.last + 1) { cur.last++; cur.len++; }
    else { if (cur) out.push(cur); cur = { g, last: g[0][1], len: W }; }
  }
  if (cur) out.push(cur);
}
out.sort((a, b) => b.len - a.len);
for (const c of out.slice(0, 25)) console.log(c.len, 'lines x', c.g.length, ':', c.g.map(([f, l]) => relative(ROOT, f) + ':' + l).join('  '));
