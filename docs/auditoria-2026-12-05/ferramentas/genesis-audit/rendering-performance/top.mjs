import fs from 'fs';
const dir = process.argv[2];
const f = fs.readdirSync(dir).filter(x => x.endsWith('.cpuprofile')).sort().pop();
const p = JSON.parse(fs.readFileSync(dir + '/' + f));
const self = new Map(); const byId = new Map(p.nodes.map(n => [n.id, n]));
const dt = p.timeDeltas; const samples = p.samples;
const cnt = new Map();
for (let i = 0; i < samples.length; i++) cnt.set(samples[i], (cnt.get(samples[i]) || 0) + (dt[i] || 0));
for (const [id, t] of cnt) { const n = byId.get(id); const cf = n.callFrame; const k = `${cf.functionName || '(anon)'} ${cf.url.split('/').slice(-2).join('/')}:${cf.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + t); }
const tot = [...self.values()].reduce((a, b) => a + b, 0);
[...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, Number(process.argv[3] || 25)).forEach(([k, t]) => console.log((100 * t / tot).toFixed(1).padStart(5) + '%', k));
