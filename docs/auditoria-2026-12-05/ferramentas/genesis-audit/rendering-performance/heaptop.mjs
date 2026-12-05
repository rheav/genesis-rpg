import fs from 'fs';
const p = JSON.parse(fs.readFileSync(process.argv[2]));
const agg = new Map();
(function walk(n) { const cf = n.callFrame; const k = `${cf.functionName || '(anon)'} ${cf.url.split('/').slice(-2).join('/')}:${cf.lineNumber + 1}`; agg.set(k, (agg.get(k) || 0) + (n.selfSize || 0)); for (const c of n.children || []) walk(c); })(p.head);
const tot = [...agg.values()].reduce((a, b) => a + b, 0);
console.log('total sampled MB', (tot / 1e6).toFixed(1));
[...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, Number(process.argv[3] || 25)).forEach(([k, t]) => console.log((100 * t / tot).toFixed(1).padStart(5) + '%', (t/1e6).toFixed(1).padStart(8)+'MB', k));
