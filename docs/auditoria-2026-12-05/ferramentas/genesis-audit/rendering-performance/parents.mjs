import fs from 'fs';
const p = JSON.parse(fs.readFileSync(process.argv[2]));
const target = process.argv[3];
const agg = new Map();
(function walk(n, parent) { const cf = n.callFrame; if (cf.functionName === target) { const pf = parent.callFrame; const k = `${pf.functionName || '(anon)'} ${pf.url.split('/').slice(-2).join('/')}:${pf.lineNumber + 1}`; agg.set(k, (agg.get(k) || 0) + n.selfSize); } for (const c of n.children || []) walk(c, n); })(p.head, p.head);
[...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([k, t]) => console.log((t/1e6).toFixed(1).padStart(8)+'MB', k));
