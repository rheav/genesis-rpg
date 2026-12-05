import { readFileSync, readdirSync } from 'node:fs';
const [dir, target] = process.argv.slice(2);
const src = readFileSync(target.replace('file://', ''), 'utf8');
const ls = [0]; for (let i = 0; i < src.length; i++) if (src[i] === '\n') ls.push(i + 1);
const lineOf = (o) => { let lo = 0, hi = ls.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ls[m] <= o) lo = m; else hi = m - 1; } return lo + 1; };
let fns; for (const f of readdirSync(dir)) { const j = JSON.parse(readFileSync(dir + '/' + f)); for (const r of j.result) if (r.url === target) fns = r.functions; }
const cnt = []; const rs = fns.flatMap(f => f.ranges).sort((a, b) => (a.startOffset - b.startOffset) || (b.endOffset - a.endOffset));
for (const r of rs) for (let l = lineOf(r.startOffset); l <= lineOf(Math.max(r.startOffset, r.endOffset - 1)); l++) cnt[l] = r.count;
const tl = readFileSync('toplevel.txt', 'utf8').trim().split('\n').map(l => { const [r, , n] = l.split('\t'); const [a, b] = r.split('-').map(Number); return { n, a, b }; });
const br = readFileSync('br.txt', 'utf8').trim().split('\n').map(l => { const [r, n] = l.split(' '); const [a, b] = r.split('-').map(Number); return { n: 'update:' + n, a, b }; });
const lines = src.split('\n'); const out = [];
for (const u of [...tl.filter(t => t.n !== 'updatePlayerAction'), ...br]) { let z = 0, c = 0; for (let l = u.a; l <= u.b; l++) { const t = lines[l - 1].trim(); if (!t || t.startsWith('//') || t.startsWith('*')) continue; c++; if (cnt[l] === 0) z++; } if (z) out.push([z, c, u.n]); }
out.sort((a, b) => b[0] - a[0]); for (const [z, c, n] of out.slice(0, 22)) console.log(String(z).padStart(4), '/', String(c).padEnd(4), n);
